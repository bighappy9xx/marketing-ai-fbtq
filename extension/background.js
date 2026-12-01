const SITE_URL = 'https://bighappy9xx.github.io/marketing-ai-fbtq/';
const FIREBASE_SITE='https://mediafbtq-6e1bb.web.app/workspace';
const SITE_ORIGINS=['https://mediafbtq-6e1bb.web.app','https://mediafbtq-6e1bb.firebaseapp.com'];
const ADS_PATTERNS=['https://adsmanager.facebook.com/adsmanager/*','https://business.facebook.com/adsmanager/*','https://www.facebook.com/adsmanager/*'];
const scanKey=tabId=>'fbtqAssistantScan:'+tabId;
const validId=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/.test(id);
function isWebsite(raw){
  try{return String(raw).startsWith(SITE_URL)||SITE_ORIGINS.includes(new URL(raw).origin);}catch{return false;}
}
function isAdsManager(raw){
  try{const u=new URL(raw);return u.protocol==='https:'&&['adsmanager.facebook.com','business.facebook.com','www.facebook.com'].includes(u.hostname)&&u.pathname.startsWith('/adsmanager/');}catch{return false;}
}
async function scanJob(tabId){
  const key=scanKey(tabId),stored=(await chrome.storage.session.get(key))[key];
  if(stored&&stored.expires>Date.now())return stored;
  if(stored)await chrome.storage.session.remove(key);
  return null;
}
async function scanStatus(job,status,error){
  await chrome.tabs.sendMessage(job.siteTab,{type:'FBTQ_ASSISTANT_META_STATUS',id:job.id,status,error}).catch(()=>{});
}
async function launchScan(message,sender){
  const siteTab=sender.tab.id;
  const tabs=await chrome.tabs.query({url:ADS_PATTERNS,windowId:sender.tab.windowId});
  const candidates=tabs.filter(tab=>isAdsManager(tab.url)&&!/billing|payment/i.test(tab.url));
  const tab=candidates.length===1?candidates[0]:await chrome.tabs.create({url:'https://adsmanager.facebook.com/adsmanager/',windowId:sender.tab.windowId,active:true});
  if(await scanJob(tab.id))throw Error('Tab Meta đang quét cho một yêu cầu khác.');
  const job={id:message.id,siteTab,expires:Date.now()+10*60*1000};
  await chrome.storage.session.set({[scanKey(tab.id)]:job});
  await chrome.tabs.update(tab.id,{active:true});
  void chrome.tabs.sendMessage(tab.id,{type:'FBTQ_ASSISTANT_SCAN',id:job.id}).catch(()=>{});
  return {ok:true};
}
async function receiveScan(message,sender){
  const tabId=sender.tab.id,job=await scanJob(tabId);
  if(!job||job.id!==message.id)return {ok:false};
  if(!Array.isArray(message.campaigns)||!message.campaigns.length){
    await scanStatus(job,'selection');
    return {ok:true};
  }
  if(message.campaigns.length>500)throw Error('Chỉ quét tối đa 500 chiến dịch mỗi lần.');
  const tab=await chrome.tabs.get(job.siteTab);
  if(!isWebsite(tab.url))throw Error('Tab website nhận báo cáo đã thay đổi.');
  await chrome.tabs.sendMessage(tab.id,{type:'FBTQ_DELIVER_TO_SITE',payload:{kind:'metrics',assistantId:job.id,campaigns:message.campaigns}});
  await chrome.storage.session.remove(scanKey(tabId));
  await chrome.tabs.update(tab.id,{active:true});
  await chrome.windows.update(tab.windowId,{focused:true});
  return {ok:true,delivered:true};
}

const PENDING_KEY = 'fbtqPendingWebsitePayload';
const MAX_PDF_BYTES = 5 * 1024 * 1024;

function isMetaUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' && (url.hostname === 'facebook.com' || url.hostname.endsWith('.facebook.com') || url.hostname.endsWith('.fbcdn.net') || url.hostname.endsWith('.fbsbx.com'));
  } catch { return false; }
}
function bytesToBase64(bytes) {
  let output = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    output += String.fromCharCode(...bytes.subarray(offset, Math.min(offset + 0x8000, bytes.length)));
  }
  return btoa(output);
}
function filenameFromResponse(response, url) {
  const disposition = response.headers.get('content-disposition') || '';
  const encoded = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const plain = disposition.match(/filename="?([^";]+)"?/i)?.[1];
  let name = encoded ? decodeURIComponent(encoded) : plain || decodeURIComponent(new URL(url).pathname.split('/').pop() || 'meta-receipt.pdf');
  name = name.replace(/[\\/:*?"<>|]/g, '_');
  return name.toLowerCase().endsWith('.pdf') ? name : `${name || 'meta-receipt'}.pdf`;
}
async function ensureWebsiteOpen(kind) {
  const tabs = await chrome.tabs.query({url:[`${SITE_URL}*`,...SITE_ORIGINS.map(origin=>origin+'/*')]});
  if (tabs.length) {
    await chrome.tabs.update(tabs[0].id, { active: true });
    if (tabs[0].windowId !== undefined) await chrome.windows.update(tabs[0].windowId, { focused: true });
    return tabs[0].id;
  }
  const tab = await chrome.tabs.create({ url: FIREBASE_SITE+(kind==='invoice-pdf'?'#automation':'#analytics'), active: true });
  return tab.id;
}
async function queueForWebsite(payload) {
  const { [PENDING_KEY]: pending } = await chrome.storage.local.get(PENDING_KEY);
  if (pending) return { ok: false, error: 'Một mục khác đang chờ gửi. Hãy hoàn tất mục đó trên website trước.' };
  await chrome.storage.local.set({ [PENDING_KEY]: payload });
  const tabId = await ensureWebsiteOpen(payload.kind);
  try { await deliverPending(tabId); } catch {}
  return { ok: true, queued: true };
}
async function deliverPending(tabId) {
  const { [PENDING_KEY]: payload } = await chrome.storage.local.get(PENDING_KEY);
  if (!payload || payload.deliveryId) return { ok: true, empty: !payload, waitingForApp: !!payload };
  payload.deliveryId = crypto.randomUUID();
  await chrome.storage.local.set({ [PENDING_KEY]: payload });
  try { await chrome.tabs.sendMessage(tabId, { type: 'FBTQ_DELIVER_TO_SITE', payload }); }
  catch (error) { payload.deliveryId = ''; await chrome.storage.local.set({ [PENDING_KEY]: payload }); throw error; }
  return { ok: true, delivered: true };
}
async function fetchMetaPdf(url) {
  if (!isMetaUrl(url)) throw new Error('Chỉ tải PDF từ trang Meta/Facebook đang đăng nhập.');
  const response = await fetch(url, { credentials: 'include', redirect: 'follow' });
  if (!response.ok) throw new Error(`Meta không trả được tệp PDF (HTTP ${response.status}).`);
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (!bytes.length || bytes.length > MAX_PDF_BYTES) throw new Error('PDF trống hoặc vượt giới hạn 5 MB của website.');
  if (String.fromCharCode(...bytes.subarray(0, 5)) !== '%PDF-') throw new Error('Liên kết này không trả về PDF. Hãy mở biên lai PDF hoặc chọn tệp đã tải xuống.');
  return { ok: true, filename: filenameFromResponse(response, url), mimeType: 'application/pdf', base64: bytesToBase64(bytes) };
}
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if(message?.type==='FBTQ_ASSISTANT_META_START'&&sender.tab?.id&&isWebsite(sender.url)&&validId(message.id)){
    launchScan(message,sender).then(sendResponse).catch(error=>sendResponse({ok:false,error:error.message}));return true;
  }
  if(message?.type==='FBTQ_ASSISTANT_META_READY'&&sender.tab?.id&&isAdsManager(sender.url)){
    scanJob(sender.tab.id).then(job=>sendResponse({ok:true,id:job?.id})).catch(()=>sendResponse({ok:false}));return true;
  }
  if(message?.type==='FBTQ_ASSISTANT_META_RESULT'&&sender.tab?.id&&isAdsManager(sender.url)&&validId(message.id)){
    receiveScan(message,sender).then(sendResponse).catch(async error=>{
      const job=await scanJob(sender.tab.id).catch(()=>null);
      if(job?.id===message.id){
        await scanStatus(job,'error',error.message);
        await chrome.storage.session.remove(scanKey(sender.tab.id));
      }
      sendResponse({ok:false,error:error.message});
    });return true;
  }
  if (message?.type === 'FBTQ_QUEUE_TO_WEBSITE') {
    if (!isMetaUrl(sender.url || '')) { sendResponse({ ok: false, error: 'Nguồn gửi không phải trang Meta.' }); return; }
    queueForWebsite(message.payload).then(sendResponse).catch(error => sendResponse({ ok: false, error: error.message || 'Không mở được website.' }));
    return true;
  }
  if (message?.type === 'FBTQ_FETCH_META_PDF') {
    if (!isMetaUrl(sender.url || '')) { sendResponse({ ok: false, error: 'Nguồn gửi không phải trang Meta.' }); return; }
    fetchMetaPdf(message.url).then(sendResponse).catch(error => sendResponse({ ok: false, error: error.message || 'Không tải được PDF.' }));
    return true;
  }
  if (message?.type === 'FBTQ_WEBSITE_READY') {
    if (!sender.tab?.id || !isWebsite(sender.url)) { sendResponse({ ok: false }); return; }
    deliverPending(sender.tab.id).then(sendResponse).catch(error => sendResponse({ ok: false, error: error.message || 'Không chuyển được dữ liệu.' }));
    return true;
  }
  if (message?.type === 'FBTQ_IMPORT_RESULT') {
    if (!isWebsite(sender.url)) { sendResponse({ ok: false }); return; }
    chrome.storage.local.get(PENDING_KEY).then(async result => {
      const pending = result[PENDING_KEY];
      if (pending?.deliveryId === message.deliveryId) {
        if (message.ok) await chrome.storage.local.remove(PENDING_KEY);
        else { pending.deliveryId = ''; await chrome.storage.local.set({ [PENDING_KEY]: pending }); }
      }
      sendResponse({ ok: true });
    }).catch(error => sendResponse({ ok: false, error: error.message }));
    return true;
  }
  return false;
});
