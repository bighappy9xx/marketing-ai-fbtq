const core=require('./chatbot-core');
const dayMs=86400000;
const templateName=/^[a-z0-9_]{1,512}$/;
const templateLanguage=/^[a-z]{2,3}(?:_[a-zA-Z]{2,4}){0,2}$/;
const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase();
const https=v=>{try{const u=new URL(v);if(u.protocol==='https:'&&!u.username&&!u.password&&!u.searchParams.has('access_token')&&u.href.length<=2000)return u.href;}catch{}throw Error('Liên kết cần là URL HTTPS công khai, không kèm token.');};
const text=(v,max,required=true)=>{if(typeof v!=='string'||v.length>max||required&&!v.trim())throw Error('Nội dung trống hoặc vượt giới hạn '+max+' ký tự.');return v.trim();};
function buttons(rows,draft){if(!Array.isArray(rows)||rows.length<1||rows.length>3)throw Error('Mỗi nội dung có từ 1 đến 3 nút.');return rows.map(b=>({type:'web_url',title:text(b.title,20,!draft),url:draft&&!b.url?'':https(b.url)}));}
function utilityConfig(input,draft){
 const {name='',language='',maxAgeDays=7}=input||{};
 if(!Number.isInteger(maxAgeDays)||maxAgeDays<2||maxAgeDays>30)throw Error('Chọn giới hạn tương tác từ 2 đến 30 ngày.');
 if(!(draft&&name===''&&language==='')&&(typeof name!=='string'||!templateName.test(name)||typeof language!=='string'||!templateLanguage.test(language)))throw Error('Chọn mẫu Utility đã được Meta phê duyệt.');
 return {name,language,maxAgeDays};
}
function approvedUtilityTemplate(row){
 const body=row?.components?.[0];
 if(row?.category!=='UTILITY'||row.status!=='APPROVED'||typeof row.name!=='string'||!templateName.test(row.name)||typeof row.language!=='string'||!templateLanguage.test(row.language))return null;
 if(!Array.isArray(row.components)||row.components.length!==1||body?.type!=='BODY'||typeof body.text!=='string'||!body.text.trim()||/\{\{|\}\}/.test(body.text))return null;
 return {name:row.name,language:row.language,text:body.text};
}
function validateCampaign(input,{draft=false}={}){
 if(input.window&& !['24h','utility'].includes(input.window))throw Error('Chọn gửi trong 24 giờ hoặc dùng mẫu Utility.');
 const utility=input.window==='utility'?utilityConfig(input.utility,draft):null;
 if(!utility&&(!Array.isArray(input.blocks)||!input.blocks.length||input.blocks.length>8))throw Error('Luồng tin nhắn cần từ 1 đến 8 nội dung.');
 const blocks=utility?[{type:'utility'}]:input.blocks.map(b=>{if(b.type==='text'){const out={type:'text',text:text(b.text||'',2000,!draft)};if(b.quickReplies?.length){if(b.quickReplies.length>13)throw Error('Tối đa 13 trả lời nhanh.');out.quickReplies=b.quickReplies.map((q,i)=>{if(['user_email','user_phone_number'].includes(q.content_type))return {content_type:q.content_type};return {content_type:'text',title:text(q.title,20),payload:'REPLY_'+i};});}return out;}
 if(b.type==='image'){const s=core.settings({mode:'off',scripts:[{image:b.image,imagePreview:b.imagePreview||''}]});if(!draft&&!s.scripts[0].image)throw Error('Chọn ảnh trước khi lưu.');return {type:'image',image:s.scripts[0].image,imagePreview:s.scripts[0].imagePreview};}
 if(['video','audio'].includes(b.type))return {type:b.type,url:draft&&!b.url?'':https(b.url)};
 if(b.type==='buttons')return {type:'buttons',text:text(b.text,640,!draft),buttons:buttons(b.buttons,draft)};
 if(b.type==='gallery'){if(!Array.isArray(b.cards)||!b.cards.length||b.cards.length>5)throw Error('Bộ sưu tập cần từ 1 đến 5 thẻ.');return {type:'gallery',cards:b.cards.map(c=>({title:text(c.title,80,!draft),subtitle:text(c.subtitle||'',80,false),image_url:c.image_url?https(c.image_url):'',buttons:buttons(c.buttons,draft)}))};}
 throw Error('Loại nội dung chưa được hỗ trợ.');});
 if(JSON.stringify(blocks).length>550000)throw Error('Tổng ảnh/nội dung quá lớn. Giảm ảnh hoặc số bước.');
 const rules=(input.rules||[]);if(!Array.isArray(rules)||rules.length>10)throw Error('Tối đa 10 điều kiện lọc.');
 const allowed={color:['eq','neq'],reply:['eq'],contains:['contains','not_contains'],phone:['eq'],date:['after','before']};
 const cleanRules=rules.map(r=>{if(!allowed[r.field]?.includes(r.op)||typeof r.value!=='string'||r.value.length>200)throw Error('Điều kiện lọc không hợp lệ.');if(r.field==='color'&&!['','red','orange','yellow','green','blue','purple'].includes(r.value)||r.field==='reply'&&!['incoming','outgoing'].includes(r.value)||r.field==='phone'&&!['yes','no'].includes(r.value)||r.field==='contains'&&!r.value.trim()||r.field==='date'&&(!/^\d{4}-\d{2}-\d{2}$/.test(r.value)||!Number.isFinite(Date.parse(r.value+'T00:00:00+07:00'))))throw Error('Giá trị lọc không hợp lệ.');return {field:r.field,op:r.op,value:r.value};});
 const psids=input.psids||[];if(!Array.isArray(psids)||psids.length>2000||psids.some(id=>typeof id!=='string'||!/^\d{5,30}$/.test(id)))throw Error('Tệp PSID cần tối đa 2.000 ID số hợp lệ.');
 return {name:text(input.name||'Gửi tin nhắn',120),sendWhen:input.sendWhen==='later'?'later':'now',sendDate:typeof input.sendDate==='string'?input.sendDate.slice(0,19):'',window:utility?'utility':'24h',utility,blocks,rules:cleanRules,matchMode:input.matchMode==='any'?'any':'all',psids:[...new Set(psids)],maxRecipients:Math.min(200,Math.max(1,Math.floor(Number(input.maxRecipients))||200))};
}
function matches(thread,campaign){if(campaign.psids.length&&!campaign.psids.includes(thread.senderId))return false;const tests=campaign.rules.map(r=>{if(r.field==='color')return r.op==='eq'?(thread.tagColor||'')===r.value:(thread.tagColor||'')!==r.value;if(r.field==='reply')return thread.direction===r.value;if(r.field==='contains'){const has=norm(thread.message).includes(norm(r.value));return r.op==='contains'?has:!has;}if(r.field==='phone'){const has=!!thread.phone||/(?:\+84|0)(?:[\s().-]?\d){8,10}/.test(thread.message||'');return r.value==='yes'?has:!has;}if(r.field==='date'){const at=Number(thread.lastIncomingAtMs)||0,day=Date.parse(r.value+'T00:00:00+07:00');return r.op==='after'?at>=day:at<day+86400000;}return false;});return !tests.length||(campaign.matchMode==='any'?tests.some(Boolean):tests.every(Boolean));}
function eligible(thread,campaign,now=Date.now()){
 if(campaign.window!=='utility')return core.eligible(thread,now);
 const last=Number(thread?.lastIncomingAtMs),age=now-last;
 return last>0&&age>=dayMs&&age<=campaign.utility.maxAgeDays*dayMs&&!thread.optedOut&&!thread.humanPaused&&campaign.psids.includes(thread.senderId);
}
function audience(threads,campaign,now=Date.now()){const scoped=campaign.window==='utility'&&!campaign.psids.length?[]:threads.filter(t=>matches(t,campaign)),allowed=scoped.filter(t=>eligible(t,campaign,now));return {matched:scoped.length,eligible:allowed.length,excluded:scoped.length-allowed.length,recipients:allowed.slice(0,campaign.maxRecipients).map(t=>({id:t.senderId,name:t.senderName||t.senderId}))};}
const personalize=(s,t)=>String(s||'').replace(/\{\{ten\}\}/g,t.senderName||'bạn').replace(/\{\{fanpage\}\}/g,t.pageName||'Trang');
function payload(block,thread){if(block.type==='text'){const value=personalize(block.text,thread);if(value.length>2000)throw Error('Tin sau khi điền tên vượt 2.000 ký tự.');return {text:value,...(block.quickReplies?{quick_replies:block.quickReplies}:{})};}if(['audio','video'].includes(block.type))return {attachment:{type:block.type,payload:{url:block.url,is_reusable:true}}};if(block.type==='buttons')return {attachment:{type:'template',payload:{template_type:'button',text:personalize(block.text,thread),buttons:block.buttons}}};if(block.type==='gallery')return {attachment:{type:'template',payload:{template_type:'generic',elements:block.cards.map(c=>({title:c.title,subtitle:c.subtitle,buttons:c.buttons,...(c.image_url?{image_url:c.image_url}:{})}))}}};throw Error('Ảnh cần tải bằng luồng gửi ảnh.');}
module.exports={validateCampaign,matches,audience,eligible,payload,personalize,approvedUtilityTemplate};
