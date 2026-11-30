const {test}=require('node:test'),assert=require('node:assert/strict'),{validateCampaign,audience,payload}=require('../functions/messenger-broadcast-core'),{registerBroadcasts}=require('../functions/messenger-broadcast'),core=require('../functions/chatbot-core');
class HttpsError extends Error{constructor(code,message){super(message);this.code=code;}}
function fixture(){const data=new Map(),effects=[],page={pageId:'123456',pageName:'Trang thử',ownerUid:'owner',active:true};let chain=Promise.resolve();const snap=path=>({exists:data.has(path),id:path.split('/').at(-1),data:()=>structuredClone(data.get(path))});const ref=path=>({path,id:path.split('/').at(-1),get:async()=>snap(path),create:async v=>{if(data.has(path))throw Error('exists');data.set(path,structuredClone(v));},set:async(v,opts)=>data.set(path,opts?.merge?{...data.get(path),...structuredClone(v)}:structuredClone(v)),update:async v=>{if(!data.has(path))throw Error('missing');data.set(path,{...data.get(path),...structuredClone(v)});}});
 const query=(path,filters=[],order=null,max=Infinity,fields=null)=>({where:(f,op,v)=>query(path,[...filters,[f,op,v]],order,max,fields),orderBy:(field,direction)=>query(path,filters,[field,direction],max,fields),limit:n=>query(path,filters,order,n,fields),select:(...keys)=>query(path,filters,order,max,keys),get:async()=>{let rows=[...data.entries()].filter(([key,v])=>key.startsWith(path+'/')&&!key.slice(path.length+1).includes('/')&&filters.every(([f,op,x])=>op==='=='?v[f]===x:op==='in'?x.includes(v[f]):op==='<='?v[f]<=x:false));if(order)rows.sort((a,b)=>(a[1][order[0]]-b[1][order[0]])*(order[1]==='desc'?-1:1));return {docs:rows.slice(0,max).map(([key,v])=>({...snap(key),data:()=>structuredClone(fields?Object.fromEntries(fields.filter(f=>v[f]!==undefined).map(f=>[f,v[f]])):v)}))};}});
 const db={doc:ref,collection:path=>query(path),runTransaction:fn=>{const work=chain.then(()=>fn({get:r=>r.get(),set:(r,v,o)=>r.set(v,o),update:(r,v)=>r.update(v)}));chain=work.catch(()=>{});return work;}};data.set('workspaces/fbtq/pages/'+page.pageId,page);data.set('users/owner',{approved:true,role:'employee'});
 const signedIn=async req=>{if(req.auth?.uid!=='owner')throw new HttpsError('permission-denied','owner');return {uid:'owner',profile:{approved:true,role:'employee',name:'Người thử'}};};
 const api=registerBroadcasts({db,onCall:(_,fn)=>fn,onSchedule:(_,fn)=>fn,HttpsError,signedIn,owner:async(req,pageId)=>{const auth=await signedIn(req);if(pageId!==page.pageId)throw new HttpsError('permission-denied','page');return {auth,page};},graph:async(path,token,body)=>{if(path.includes('/message_templates?'))return {data:api.templates||[]};effects.push({path,body});if(api.fail)throw new HttpsError('unavailable','Chưa xác nhận từ Meta');return {message_id:'m_'+effects.length};},send:async(p,id,text,source)=>{effects.push({id,text,source});if(api.fail)throw new HttpsError('unavailable','Chưa xác nhận từ Meta');return {messageId:'m_'+effects.length};},graphUrl:p=>'https://graph.test/'+p,decryptToken:()=> 'private-token',META_TOKEN_ENCRYPTION_KEY:{value:()=> 'key'},FieldValue:{serverTimestamp:()=>Date.now()}});
 const req=(value={},uid='owner')=>({auth:{uid},data:value});const thread=(id,extra={})=>data.set('workspaces/fbtq/inbox/'+core.key(page.pageId,id),{pageId:page.pageId,pageName:page.pageName,ownerUid:'owner',senderId:id,senderName:'Khách '+id,lastIncomingAtMs:Date.now()-1000,direction:'incoming',...extra});
 const draft=extra=>api.saveMessengerBroadcast(req({pageId:page.pageId,name:'Chiến dịch thử',blocks:[{type:'text',text:'Xin chào {{ten}}'}],...extra}));return {data,db,page,api,req,thread,draft,effects};}
test('content, URL and audience validation enforce 24h, filters, scoped IDs and honest payloads',()=>{assert.throws(()=>validateCampaign({window:'outside',blocks:[{type:'text',text:'hi'}]}),/24/);assert.throws(()=>validateCampaign({blocks:[{type:'audio',url:'javascript:alert(1)'}]}),/HTTPS/);assert.throws(()=>validateCampaign({blocks:[{type:'video',url:'https://example.test/a?access_token=secret'}]}),/HTTPS/);assert.throws(()=>validateCampaign({blocks:[{type:'text',text:''}]}));assert.equal(validateCampaign({blocks:[{type:'text',text:''}]},{draft:true}).blocks[0].text,'');const c=validateCampaign({name:'A',blocks:[{type:'text',text:'Chào {{ten}}',quickReplies:[{content_type:'user_email'},{title:'Giá'}]}],rules:[{field:'color',op:'eq',value:'blue'},{field:'contains',op:'contains',value:'tư vấn'}],matchMode:'all'});const now=Date.now(),rows=[{senderId:'111111',tagColor:'blue',message:'Tư vấn giá',lastIncomingAtMs:now-1},{senderId:'222222',tagColor:'red',message:'Tư vấn',lastIncomingAtMs:now-1},{senderId:'333333',tagColor:'blue',message:'Tư vấn',lastIncomingAtMs:now-86400001},{senderId:'444444',tagColor:'blue',message:'Tư vấn',lastIncomingAtMs:now-1,optedOut:true}];assert.equal(audience(rows,c,now).recipients.length,1);assert.equal(audience(rows,{...c,matchMode:'any'},now).recipients.length,2);assert.equal(audience(rows,{...c,psids:['222222']},now).recipients.length,0);assert.equal(payload(c.blocks[0],{senderName:'An'}).text,'Chào An');assert.equal(payload(c.blocks[0],{}).quick_replies[0].content_type,'user_email');});
test('draft CRUD rejects foreign owners and stale revisions; incomplete drafts cannot start',async()=>{const q=fixture(),d=await q.draft();assert.equal(d.revision,1);await assert.rejects(q.api.getMessengerBroadcast(q.req({id:d.id},'other')),{code:'permission-denied'});await assert.rejects(q.draft({id:d.id,revision:0}),{code:'aborted'});const r=await q.draft({id:d.id,revision:1,name:'Đã sửa'});assert.equal(r.revision,2);const list=await q.api.listMessengerBroadcasts(q.req());assert.equal(list.campaigns[0].name,'Đã sửa');assert.equal(list.campaigns[0].blocks,undefined);const empty=await q.draft({blocks:[{type:'text',text:''}]});await assert.rejects(q.api.previewMessengerBroadcast(q.req({id:empty.id})),{code:'invalid-argument'});assert.equal(q.effects.length,0);});
test('immediate campaign sends each part once and refuses unknown/expired targets',async()=>{const q=fixture();q.thread('111111');q.thread('222222');q.thread('333333',{lastIncomingAtMs:Date.now()-90000000});const d=await q.draft({blocks:[{type:'text',text:'Chào'},{type:'text',text:'Tư vấn'}]});await assert.rejects(q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:['999999']})),{code:'failed-precondition'});await assert.rejects(q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:['111111'],scheduledAtMs:'invalid'})),{code:'invalid-argument'});await q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:['111111','222222']}));assert.equal(q.effects.length,4);assert.equal(q.data.get('messengerBroadcasts/'+d.id).status,'completed');await assert.rejects(q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:['111111']})));await q.api.runMessengerBroadcasts();assert.equal(q.effects.length,4);assert.equal(q.data.get('messengerBroadcasts/'+d.id).results.filter(r=>r.status==='sent').length,2);});
test('scheduled campaign rechecks STOP/window and cancellation; no send while only saving/scheduling',async()=>{const q=fixture();q.thread('111111');const d=await q.draft();await q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:['111111'],scheduledAtMs:Date.now()+120000}));assert.equal(q.effects.length,0);q.thread('111111',{optedOut:true});q.data.get('messengerBroadcasts/'+d.id).scheduledAtMs=Date.now()-1;await q.api.runMessengerBroadcasts();assert.equal(q.effects.length,0);assert.equal(q.data.get('messengerBroadcasts/'+d.id).results[0].status,'skipped');const other=await q.draft();q.thread('111111');await q.api.startMessengerBroadcast(q.req({id:other.id,revision:1,recipientIds:['111111'],scheduledAtMs:Date.now()+120000}));await q.api.cancelMessengerBroadcast(q.req({id:other.id}));await q.api.runMessengerBroadcasts();assert.equal(q.effects.length,0);});
test('partial/unconfirmed sends stop safely and never retry an ambiguous part',async()=>{const q=fixture();q.thread('111111');q.thread('222222');const d=await q.draft();q.api.fail=true;await q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:['111111','222222']}));assert.equal(q.effects.length,1);assert.equal(q.data.get('messengerBroadcasts/'+d.id).status,'needs_review');await q.api.runMessengerBroadcasts();assert.equal(q.effects.length,1);});
test('queued work continues server side in batches and revalidates account approval',async()=>{const q=fixture(),ids=Array.from({length:25},(_,i)=>String(100000+i));ids.forEach(id=>q.thread(id));const d=await q.draft();await q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:ids}));assert.equal(q.effects.length,20);assert.equal(q.data.get('messengerBroadcasts/'+d.id).status,'queued');await q.api.runMessengerBroadcasts();assert.equal(q.effects.length,25);assert.equal(q.data.get('messengerBroadcasts/'+d.id).status,'completed');const d2=await q.draft();await q.api.startMessengerBroadcast(q.req({id:d2.id,revision:1,recipientIds:[ids[0]],scheduledAtMs:Date.now()+120000}));q.data.get('messengerBroadcasts/'+d2.id).scheduledAtMs=Date.now()-1;q.data.set('users/owner',{approved:false,role:'employee'});await q.api.runMessengerBroadcasts();assert.equal(q.effects.length,25);assert.equal(q.data.get('messengerBroadcasts/'+d2.id).status,'needs_review');});

const utilityRow={name:'nhac_lich',language:'vi',status:'APPROVED',category:'UTILITY',components:[{type:'BODY',text:'Lịch hẹn của bạn đã được xác nhận.'}]};
const utility={name:utilityRow.name,language:utilityRow.language,maxAgeDays:7};
const day=86400000;

test('Utility requires explicit PSIDs and enforces both time boundaries',()=>{
 const now=Date.now(),id='111111';
 const campaign=validateCampaign({window:'utility',utility,psids:[id],blocks:[{type:'text',text:'Ignored'}]});
 assert.deepEqual(campaign.blocks,[{type:'utility'}]);
 for(const [age,eligible] of [[day-1,0],[day,1],[7*day,1],[7*day+1,0]]){
  assert.equal(audience([{senderId:id,lastIncomingAtMs:now-age}],campaign,now).eligible,eligible);
 }
 assert.equal(audience([{senderId:id,lastIncomingAtMs:now-day,optedOut:true}],campaign,now).eligible,0);
 assert.equal(audience([{senderId:id,lastIncomingAtMs:now-day,humanPaused:true}],campaign,now).eligible,0);
 assert.equal(audience([{senderId:id,lastIncomingAtMs:now-day}],{...campaign,psids:[]},now).eligible,0);
 assert.throws(()=>validateCampaign({window:'utility',utility:{...utility,maxAgeDays:31}}),/30 ngày/);
});

test('Utility sends only the current approved template and records its content',async()=>{
 const q=fixture(),id='111111',text=utilityRow.components[0].text;
 q.thread(id,{lastIncomingAtMs:Date.now()-2*day});
 q.api.templates=[utilityRow,{...utilityRow,name:'pending',status:'PENDING'},{...utilityRow,name:'variable',components:[{type:'BODY',text:'Xin chào {{1}}'}]}];
 const {templates}=await q.api.listMessengerUtilityTemplates(q.req({pageId:q.page.pageId}));
 assert.deepEqual(templates,[{name:utility.name,language:utility.language,text}]);
 await assert.rejects(q.api.listMessengerUtilityTemplates(q.req({pageId:q.page.pageId},'other')),{code:'permission-denied'});
 const d=await q.draft({window:'utility',utility,psids:[id]});
 const preview=await q.api.previewMessengerBroadcast(q.req({id:d.id}));
 assert.deepEqual(preview.recipients.map(r=>r.id),[id]);
 const request={id:d.id,revision:1,recipientIds:[id]};
 await assert.rejects(q.api.startMessengerBroadcast(q.req({...request,utilityText:'Nội dung khác'})),/đã thay đổi/);
 assert.equal(q.effects.length,0);
 await q.api.startMessengerBroadcast(q.req({...request,utilityText:text}));
 assert.deepEqual(q.effects,[{path:q.page.pageId+'/messages',body:{recipient:{id},messaging_type:'UTILITY',message:{template:{name:utility.name,language:{code:utility.language}}}}}]);
 assert.ok([...q.data].some(([key,value])=>key.startsWith('workspaces/fbtq/messages/')&&value.message===text));
});

test('Utility previews a scheduled audience at send time and refuses a revoked template',async()=>{
 const q=fixture(),id='111111',scheduledAtMs=Date.now()+120000;
 q.thread(id,{lastIncomingAtMs:Date.now()-day+60000});
 q.api.templates=[utilityRow];
 const d=await q.draft({window:'utility',utility,psids:[id]});
 assert.equal((await q.api.previewMessengerBroadcast(q.req({id:d.id}))).eligible,0);
 assert.equal((await q.api.previewMessengerBroadcast(q.req({id:d.id,scheduledAtMs}))).eligible,1);
 await q.api.startMessengerBroadcast(q.req({id:d.id,revision:1,recipientIds:[id],scheduledAtMs,utilityText:utilityRow.components[0].text}));
 q.api.templates=[{...utilityRow,status:'REJECTED'}];
 q.data.get('messengerBroadcasts/'+d.id).scheduledAtMs=Date.now()-1;
 await q.api.runMessengerBroadcasts();
 assert.equal(q.effects.length,0);
 assert.equal(q.data.get('messengerBroadcasts/'+d.id).status,'needs_review');
});
