const crypto=require('node:crypto'),core=require('./chatbot-core'),policy=require('./ai-policy'),logic=require('./messenger-broadcast-core'),{messageKey}=require('./messenger-history');
const campaigns='messengerBroadcasts';
function registerBroadcasts({db,onCall,onSchedule,HttpsError,signedIn,owner,graph,send,graphUrl,decryptToken,META_TOKEN_ENCRYPTION_KEY,FieldValue}){
 const out={},fail=(code,message)=>{throw new HttpsError(code,message);};
 const validId=id=>{if(typeof id!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(id))fail('invalid-argument','Mã chiến dịch không hợp lệ.');return id;};
 async function owned(req){const auth=await signedIn(req),ref=db.doc(campaigns+'/'+validId(req.data?.id)),snap=await ref.get();if(!snap.exists||snap.data().ownerUid!==auth.uid)fail('permission-denied','Không có quyền xem chiến dịch.');return {auth,ref,data:snap.data()};}
 async function readThreads(page){const snap=await db.collection('workspaces/fbtq/inbox').where('ownerUid','==',page.ownerUid).where('pageId','==',page.pageId).limit(5000).get();return snap.docs.map(d=>({...d.data(),id:d.id}));}
 async function listUtilityTemplates(page,name){
  const token=decryptToken(page,META_TOKEN_ENCRYPTION_KEY.value()),templates=[];
  const params=new URLSearchParams({fields:'name,language,category,status,components',limit:'100'});
  if(name)params.set('name',name);
  for(let batch=0;batch<5;batch++){
   let result;
   try{result=await graph(page.pageId+'/message_templates?'+params,token);}
   catch(error){
    if(error.code==='permission-denied')fail('permission-denied','Meta chưa cấp quyền đọc mẫu Utility cho kết nối Fanpage này.');
    throw error;
   }
   templates.push(...(result.data||[]).map(logic.approvedUtilityTemplate).filter(Boolean));
   const after=result.paging?.cursors?.after;
   if(!result.paging?.next||!after||after===params.get('after'))break;
   params.set('after',after);
  }
  return templates;
 }
 async function requireUtilityTemplate(page,campaign){
  if(campaign.window!=='utility')return null;
  const {name,language}=campaign.utility;
  const template=(await listUtilityTemplates(page,name)).find(t=>t.name===name&&t.language===language);
  if(!template)fail('failed-precondition','Meta chưa trả về mẫu Utility còn hiệu lực cho Fanpage này. Chọn lại mẫu.');
  return template;
 }
 function requestedTime(value=0){
  if(!Number.isSafeInteger(value)||value<0)fail('invalid-argument','Thời gian gửi không hợp lệ.');
  const now=Date.now();
  if(value&&(value<now+30000||value>now+30*86400000))fail('invalid-argument','Lịch gửi cần sau ít nhất 30 giây và trong vòng 30 ngày.');
  return value||now;
 }
 function canSend(thread,page,campaign){
  return thread?.ownerUid===page.ownerUid&&thread?.pageId===page.pageId&&logic.eligible(thread,campaign);
 }
 out.listMessengerBroadcasts=onCall({timeoutSeconds:30},async req=>{const auth=await signedIn(req),snap=await db.collection(campaigns).where('ownerUid','==',auth.uid).orderBy('updatedAtMs','desc').limit(100).select('name','pageId','pageName','status','updatedAtMs','scheduledAtMs','authorName','results','targets').get();return {campaigns:snap.docs.map(d=>{const c=d.data();return {id:d.id,name:c.name,pageId:c.pageId,pageName:c.pageName,status:c.status,updatedAtMs:c.updatedAtMs,scheduledAtMs:c.scheduledAtMs||0,authorName:c.authorName||'',sent:c.results?.filter(r=>r.status==='sent').length||0,failed:c.results?.filter(r=>['failed','unconfirmed'].includes(r.status)).length||0,skipped:c.results?.filter(r=>r.status==='skipped').length||0,total:c.targets?.length||0};}),limit:100};});
 out.getMessengerBroadcast=onCall({},async req=>{const {data,ref}=await owned(req);return {campaign:{...data,id:ref.id}};});
 out.saveMessengerBroadcast=onCall({timeoutSeconds:30},async req=>{const {auth,page}=await owner(req,req.data?.pageId);let content;try{content=logic.validateCampaign(req.data,{draft:true});}catch(e){fail('invalid-argument',e.message);}const id=req.data?.id?validId(req.data.id):crypto.randomUUID(),ref=db.doc(campaigns+'/'+id);let revision;
  await db.runTransaction(async tx=>{const s=await tx.get(ref),old=s.data();if(old&&(old.ownerUid!==auth.uid||old.status!=='draft'))fail('failed-precondition','Chỉ sửa được bản nháp thuộc tài khoản. Sao chép để tạo chiến dịch mới.');if(old&&old.revision!==req.data.revision)fail('aborted','Bản nháp đã thay đổi ở nơi khác. Mở lại trước khi lưu.');revision=(old?.revision||0)+1;tx.set(ref,{...content,schemaVersion:1,pageId:page.pageId,pageName:page.pageName,ownerUid:auth.uid,authorName:String(auth.profile?.name||auth.token?.name||'Nhân viên').slice(0,120),status:'draft',revision,updatedAtMs:Date.now(),createdAtMs:old?.createdAtMs||Date.now()},{merge:true});});return {id,revision};
 });
 out.listMessengerUtilityTemplates=onCall({secrets:[META_TOKEN_ENCRYPTION_KEY],timeoutSeconds:120},async req=>{
  const {page}=await owner(req,req.data?.pageId);
  return {templates:await listUtilityTemplates(page)};
 });
 out.previewMessengerBroadcast=onCall({secrets:[META_TOKEN_ENCRYPTION_KEY],timeoutSeconds:120},async req=>{
  const {data}=await owned(req),{page}=await owner(req,data.pageId);
  try{logic.validateCampaign(data);}catch(e){fail('invalid-argument',e.message);}
  const at=data.window==='utility'?requestedTime(req.data?.scheduledAtMs):Date.now();
  const template=await requireUtilityTemplate(page,data);
  return {...logic.audience(await readThreads(page),data,at),template,revision:data.revision,scanLimit:5000};
 });
 out.cancelMessengerBroadcast=onCall({},async req=>{const {ref}=await owned(req);await db.runTransaction(async tx=>{const s=await tx.get(ref),c=s.data();if(c.status==='processing')fail('failed-precondition','Đang xử lý lượt gửi; đợi lượt này kết thúc trước khi hủy.');tx.update(ref,{status:c.status==='draft'?'archived':'cancelled',updatedAtMs:Date.now()});});return {ok:true};});
 out.startMessengerBroadcast=onCall({secrets:[META_TOKEN_ENCRYPTION_KEY],timeoutSeconds:540,memory:'512MiB'},async req=>{const {auth,ref,data}=await owned(req),{page}=await owner(req,data.pageId),ids=req.data?.recipientIds,scheduledAtMs=Object.hasOwn(req.data||{},'scheduledAtMs')?req.data.scheduledAtMs:0;
  const at=requestedTime(scheduledAtMs);
  try{logic.validateCampaign(data);}catch(e){fail('invalid-argument',e.message);}if(!page.active)fail('failed-precondition','Fanpage đang tạm dừng.');if(!Array.isArray(ids)||!ids.length||ids.length>200||ids.some(id=>typeof id!=='string'||!/^\d{5,30}$/.test(id)))fail('invalid-argument','Chọn 1–200 người nhận hợp lệ.');
  const template=await requireUtilityTemplate(page,data);
  if(template&&req.data.utilityText!==template.text)fail('failed-precondition','Nội dung mẫu Utility đã thay đổi. Xem trước lại trước khi gửi.');
  const eligible=logic.audience(await readThreads(page),data,data.window==='utility'?at:Date.now()).recipients,allowed=new Set(eligible.map(r=>r.id)),targets=[...new Set(ids)];if(targets.some(id=>!allowed.has(id)))fail('failed-precondition','Một số khách không còn đủ điều kiện. Xem trước lại đối tượng.');
  await db.runTransaction(async tx=>{const s=await tx.get(ref),c=s.data();if(c.ownerUid!==auth.uid||c.status!=='draft'||c.revision!==data.revision||c.revision!==req.data.revision)fail('failed-precondition','Chiến dịch đã thay đổi hoặc đã được gửi/lên lịch.');tx.update(ref,{status:scheduledAtMs?'scheduled':'queued',scheduledAtMs:scheduledAtMs||Date.now(),...(template?{utilityText:template.text}:{}),targets,results:[],nextRecipient:0,updatedAtMs:Date.now(),revision:c.revision+1});});
  if(!scheduledAtMs)await runCampaign(ref);return {ok:true,id:ref.id,scheduled:!!scheduledAtMs};
 });
 async function record(page,recipientId,message,result,block){const conversationId=core.key(page.pageId,recipientId),id=result.message_id;if(!id)throw Error('Meta chưa xác nhận mã tin nhắn.');const content=message.text||block.text||'['+block.type+']';await db.doc('workspaces/fbtq/messages/'+messageKey(conversationId,id)).set({pageId:page.pageId,pageName:page.pageName,ownerUid:page.ownerUid,senderId:recipientId,conversationId,direction:'outgoing',message:content,attachments:['video','audio'].includes(block.type)?[{type:block.type,url:block.url}]:[],metaMessageId:id,source:'broadcast',createdAt:FieldValue.serverTimestamp()},{merge:true});await db.doc('workspaces/fbtq/inbox/'+conversationId).set({message:content,direction:'outgoing',needsReply:false,lastMessageAtMs:Date.now(),receivedAt:FieldValue.serverTimestamp()},{merge:true});}
 async function runCampaign(ref){
  const runId=crypto.randomUUID(),began=Date.now();let campaign;
  await db.runTransaction(async tx=>{const s=await tx.get(ref),c=s.data();if(!c||c.schemaVersion!==1||!['scheduled','queued','processing'].includes(c.status)||c.scheduledAtMs>Date.now()||c.lockUntil>Date.now())return;campaign=c;tx.update(ref,{status:'processing',lockUntil:Date.now()+600000,runId,updatedAtMs:Date.now()});});if(!campaign)return;
  const results=[...(campaign.results||[])];let next=campaign.nextRecipient||0,halted=false;
  try{const [p,u]=await Promise.all([db.doc('workspaces/fbtq/pages/'+campaign.pageId).get(),db.doc('users/'+campaign.ownerUid).get()]),page=p.data();policy.requireAIAccount({uid:campaign.ownerUid,profile:u.data()},HttpsError);if(!page?.active||page.ownerUid!==campaign.ownerUid)throw Error('Kết nối Fanpage hoặc quyền chủ sở hữu đã thay đổi.');
   const template=await requireUtilityTemplate(page,campaign);
   if(template&&template.text!==campaign.utilityText)fail('failed-precondition','Nội dung mẫu Utility đã thay đổi sau khi xác nhận.');
   for(let batch=0;next<campaign.targets.length&&batch<20&&Date.now()-began<90000;batch++,next++){
    const recipientId=campaign.targets[next],thread=(await db.doc('workspaces/fbtq/inbox/'+core.key(page.pageId,recipientId)).get()).data();if(!canSend(thread,page,campaign)){results.push({id:recipientId,status:'skipped',reason:template?'Hội thoại ngoài khoảng đã chọn, STOP hoặc chuyển nhân viên.':'Không còn trong 24 giờ, STOP hoặc chuyển nhân viên.'});await ref.update({results,nextRecipient:next+1,updatedAtMs:Date.now()});continue;}
    let sentParts=0;
    for(const [index,block]of campaign.blocks.entries()){
     const job=db.doc('messengerBroadcastJobs/'+ref.id+'_'+recipientId+'_'+index);let existed=false;try{await job.create({status:'sending',ownerUid:campaign.ownerUid,campaignId:ref.id,createdAtMs:Date.now()});}catch{existed=true;}
     if(existed){const old=(await job.get()).data();if(old?.status==='sent'){sentParts++;continue;}results.push({id:recipientId,status:'unconfirmed',sentParts,reason:'Lượt trước chưa xác nhận. Kiểm tra hội thoại; không tự gửi lại.'});halted=true;break;}
     try{const current=(await db.doc('workspaces/fbtq/inbox/'+core.key(page.pageId,recipientId)).get()).data();if(!canSend(current,page,campaign))throw new HttpsError('failed-precondition','Khách không còn đủ điều kiện nhận tin.');
      if(template){
       const message={template:{name:template.name,language:{code:template.language}}};
       const result=await graph(page.pageId+'/messages',decryptToken(page,META_TOKEN_ENCRYPTION_KEY.value()),{recipient:{id:recipientId},messaging_type:'UTILITY',message});
       await record(page,recipientId,message,result,{...block,text:template.text});
      }
      else if(block.type==='image'){const media=require('./messenger-image');await media.sendPreparedImage({db,page,recipientId,bytes:media.decodeImage(block.image.slice(23),'image/jpeg',150000),mimeType:'image/jpeg',preview:block.imagePreview||'',source:'broadcast',token:decryptToken(page,META_TOKEN_ENCRYPTION_KEY.value()),graphUrl,HttpsError,FieldValue});}
      else if(block.type==='text'&&!block.quickReplies?.length)await send(page,recipientId,logic.personalize(block.text,thread),'broadcast');
      else{const message=logic.payload(block,thread),result=await graph(page.pageId+'/messages',decryptToken(page,META_TOKEN_ENCRYPTION_KEY.value()),{recipient:{id:recipientId},messaging_type:'RESPONSE',message});await record(page,recipientId,message,result,block);}
      await job.update({status:'sent',sentAtMs:Date.now()});sentParts++;
     }catch(e){await job.update({status:'unconfirmed'});results.push({id:recipientId,status:'unconfirmed',sentParts,reason:e instanceof HttpsError?e.message:'Chưa xác nhận lượt gửi. Kiểm tra hội thoại trước khi gửi lại.'});halted=true;break;}
    }
    if(halted)break;results.push({id:recipientId,status:'sent',sentParts});await ref.update({results,nextRecipient:next+1,updatedAtMs:Date.now()});
   }
   await ref.update({results,nextRecipient:next,status:halted?'needs_review':next>=campaign.targets.length?'completed':'queued',lockUntil:0,updatedAtMs:Date.now()});
  }catch(error){await ref.update({results,status:'needs_review',lastError:error instanceof HttpsError?error.message:'Không tiếp tục được chiến dịch. Kiểm tra quyền tài khoản và kết nối Trang.',lockUntil:0,updatedAtMs:Date.now()});}
 }
 out.runMessengerBroadcasts=onSchedule({schedule:'every 1 minutes',timeZone:'Asia/Ho_Chi_Minh',secrets:[META_TOKEN_ENCRYPTION_KEY],timeoutSeconds:540,memory:'512MiB',maxInstances:1,retryCount:0},async()=>{const snap=await db.collection(campaigns).where('status','in',['scheduled','queued','processing']).where('scheduledAtMs','<=',Date.now()).orderBy('scheduledAtMs','asc').limit(20).get();for(const doc of snap.docs){if(doc.data().schemaVersion!==1||(doc.data().lockUntil||0)>Date.now())continue;await runCampaign(db.doc(campaigns+'/'+doc.id));break;}});
 return out;
}
module.exports={registerBroadcasts};
