import {designAssets,designAssetUrl} from './studio-design-catalog.js?v=20261201-design-png';
import {assembleHighlights} from './studio-highlight-assembly.js?v=20261117-auto-timeline';
import {createExportProgress} from './studio-export-progress.js?v=20261116-export-progress';
import {initExportSettings} from './studio-export-settings.js?v=20261116-export-progress';
import {splitHighlight as splitHighlightClips} from './studio-highlights-core.js?v=20261112-wide-studio';
import {prepareExportDestination} from './studio-export-destination.js?v=20261110-export-flows';
import {exportHardware} from './studio-hardware-export.js?v=20261116-export-progress';
import {initFreeResources} from './studio-free-resources.js?v=20261109-free-resources';
import {ensureStudioFont,ensureProjectFonts} from './studio-fonts.js?v=20261109-free-resources';
import {HERBAL_TEMPLATES} from './studio-free-catalog.js?v=20261109-free-resources';
import {initStudioAI} from './studio-ai.js?v=20261117-auto-timeline';
import {rippleRemove,splitDialogue} from './studio-ai-core.js?v=20261109-free-resources';
import {initWorkspaceResize} from './studio-workspace-resize.js?v=20261109-free-resources';
import {initImageEditor} from './studio-image-editor.js?v=20261201-firebase';
import {applyLayerStyle, createLayerPainter} from './studio-layer-styles.js?v=20261201-psd';
import {drawStyledText,drawStyledShape,imageFilter} from './studio-image-render.js?v=20261201-psd';
import {initEditorChrome,editorIcon} from './studio-editor-chrome.js?v=20261201-design-png';
import {chooseAdaptiveTrack,occupiedTracks,dropSide,timelineStep,rulerTime,finalSignature} from './studio-adaptive-tracks.js?v=20261109-free-resources';
import {createTimelineView,framePresets,frameSize,spatialPixels,spatialNormalized,zoomAnchor} from './studio-timeline-view.js?v=20261113-timeline-fit';
import {mediaKind,parseEffect,effectPresets,chooseDropTrack,shortcutAction,shortcutList,rippleDelete} from './studio-interactions.js?v=20261110-merge-fix';
import { webmDuration } from './studio-webm.js?v=20261109-free-resources';
import {bounded,uid,defaultTracks,endOf,durationOf,activeAt,compatible,placeClip,splitAt,trimClip,opacityAt,fit,hitClip,migrateVideo,outputMime} from './studio-timeline-core.js?v=20261109-free-resources';
const escape=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $=(s,r=document)=>r.querySelector(s);
function waitFor(el,event,limit=20000){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>finish(Error('Không đọc được tư liệu. Hãy thử định dạng khác.')),limit);const ok=()=>finish(),bad=()=>finish(Error('Trình duyệt không giải mã được tư liệu.'));function finish(error){clearTimeout(timer);el.removeEventListener(event,ok);el.removeEventListener('error',bad);error?reject(error):resolve();}el.addEventListener(event,ok,{once:true});el.addEventListener('error',bad,{once:true});});}
function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function store(){return new Promise((resolve,reject)=>{const r=indexedDB.open('fbtq-creative-studio',2);r.onupgradeneeded=()=>{for(const name of ['assets','projects','edits'])if(!r.result.objectStoreNames.contains(name))r.result.createObjectStore(name,{keyPath:'key'});};r.onsuccess=()=>{r.result.onversionchange=()=>r.result.close();resolve(r.result);};r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Đóng các tab FBTQ khác rồi tải lại để nâng cấp kho Studio.'));});}
async function record(name,method,value){const db=await store();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(name,method==='getAll'?'readonly':'readwrite'),r=tx.objectStore(name)[method](value);let result;r.onsuccess=()=>result=r.result;tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Không thể lưu dự án.'));});}finally{db.close();}}
function inspectorField(label,key,type='number',extra=''){return `<label>${label}<input type="${type}" data-prop="${key}" ${extra}></label>`;}
function markup(){return `
 <div class="page-heading"><div><div class="eyebrow">CREATIVE WORKSPACE</div><h1>Studio Sáng Tạo</h1><p class="muted">Tư liệu, khung hình và timeline nhiều lớp trong một không gian.</p></div><div class="cs-heading-actions"><button type="button" class="btn btn-secondary" id="csShortcuts">⌨ Phím tắt</button><button type="button" class="btn btn-secondary" id="csExpand">⛶ Mở rộng không gian</button></div></div>
 <div class="cs-topbar"><div class="cs-tabs" role="tablist" aria-label="Loại dự án"><button type="button" role="tab" aria-selected="true" data-studio-tab="video">▷ Chỉnh sửa Video</button><button type="button" role="tab" aria-selected="false" data-studio-tab="image">▧ Chỉnh Sửa Hình ảnh</button></div><input id="csName" aria-label="Tên dự án" placeholder="Tên dự án mới" maxlength="160"><select id="csProjects" aria-label="Mở dự án đã lưu"><option value="">Mở dự án…</option></select><button type="button" class="btn btn-secondary" id="csNew">Tạo mới</button><button type="button" class="btn btn-secondary" id="csSave">Lưu dự án</button><button type="button" class="btn btn-secondary" id="csCloudSync" hidden>Đồng bộ Firebase</button><select id="csExportEngine" aria-label="Chế độ xuất video"><option value="auto">MP4 · Tự động phần cứng / CPU</option><option value="hardware">Ưu tiên phần cứng</option><option value="software">Ưu tiên CPU</option><option value="realtime">Xuất tương thích · thời gian thực</option></select><button type="button" class="btn btn-secondary" id="csExport">Xuất video</button><button type="button" class="btn btn-primary" id="csSendFinal">Xuất Final → Kiểm duyệt</button><button type="button" class="btn btn-secondary" id="csCancel" hidden>Huỷ xuất</button><a id="csExportDownload" class="btn btn-secondary" hidden download>↓ Tải video đã xuất</a></div>
 <div class="cs-workspace">
 <aside class="cs-library"><div class="cs-library-heading"><strong>Kho tư liệu</strong><span id="csMediaCount">0 file</span></div><label class="cs-upload">☁<strong>Tải tư liệu lên</strong><span>Kéo thả video, ảnh, PSD, âm thanh hoặc preset</span><input type="file" id="csUpload" accept="video/*,audio/*,image/png,image/jpeg,image/webp,.psd,.fbtq-effect.json" multiple hidden></label><div class="cs-library-filters"><button type="button" data-media-filter="all" class="selected">Tất cả</button><button type="button" data-media-filter="video">Video</button><button type="button" data-media-filter="image">Ảnh</button><button type="button" data-media-filter="audio">Âm thanh</button><button type="button" data-media-filter="effect">Hiệu ứng</button></div><label class="cs-target-label" hidden>Lớp đang chọn<select id="csTarget"></select></label><div id="csMedia" class="cs-media-grid"></div><div id="csDropHint" role="status" hidden></div><p class="cs-local-note">Lưu trên trình duyệt này, riêng theo tài khoản. Chọn Lưu dự án trước khi đóng trang.</p></aside>
 <main class="cs-stage-column"><div class="cs-stage-toolbar"><label>Khung hình<select id="csRatio"><option value="16:9">1280 × 720 px · 16:9</option><option value="9:16">720 × 1280 px · 9:16</option><option value="1:1">1080 × 1080 px · 1:1</option><option value="4:5">864 × 1080 px · 4:5</option><option value="1920x1080">1920 × 1080 px · 16:9</option><option value="1080x1920">1080 × 1920 px · 9:16</option><option value="custom">Kích thước tuỳ chỉnh (px)</option></select></label><div class="cs-frame-size" id="csFrameSize"><label>Rộng<input id="csFrameWidth" type="number" min="64" max="3840" step="1" aria-label="Chiều rộng khung hình (px)"></label><span>×</span><label>Cao<input id="csFrameHeight" type="number" min="64" max="3840" step="1" aria-label="Chiều cao khung hình (px)"></label><small>px</small></div><span id="csStageLabel">Xem trước · 1280 × 720</span><button type="button" id="csAddText">T＋ Thêm chữ</button><button type="button" id="csAddShape">▣ Khối màu</button><button type="button" id="csAddEffect">✦ Hiệu ứng</button></div><div class="cs-stage" id="csStage"><div class="cs-preview-viewport"><div class="cs-preview-scroll"><canvas id="csCanvas" width="1280" height="720" tabindex="0" aria-label="Khung xem trước nhiều layer. Chọn và kéo đối tượng để di chuyển."></canvas></div></div><span class="cs-stage-empty" id="csEmpty">Thêm video, ảnh hoặc chữ để bắt đầu</span></div><div class="cs-transport"><button type="button" id="csPlay" aria-label="Phát hoặc dừng">▶</button><span id="csClock">00:00.0 / 00:00.0</span><input type="range" id="csScrub" min="0" max="1" step=".01" value="0" aria-label="Vị trí đầu phát"><button type="button" id="csSplit">✂ Tách đoạn</button><button type="button" id="csDelete">⌫ Xoá</button></div></main>
 <aside class="cs-inspector"><div class="cs-library-heading"><strong>Thuộc tính</strong><span id="csClipType">Layer</span></div><p class="muted" id="csNoSelection">Chọn một đối tượng trên khung hình hoặc timeline.</p><div id="csProperties" hidden><label>Tên layer<input id="csClipName" data-prop="name" type="text" maxlength="160"></label><div class="cs-fields"><label>Bắt đầu (s)<input id="csStart" data-prop="start" type="number" min="0" step=".1"></label><label>Thời lượng (s)<input id="csDuration" data-prop="duration" type="number" min=".1" step=".1"></label></div><label id="csSourceLabel">Điểm vào file gốc (s)<input id="csSourceIn" data-prop="in" type="number" min="0" step=".1"></label><label>Lớp trên timeline<select id="csTrackSelect"></select></label><div id="csVisualProps"><div class="cs-fields">${inspectorField('X (px)','x','number','step="1"')}${inspectorField('Y (px)','y','number','step="1"')}${inspectorField('Rộng (px)','w','number','min="1" step="1"')}${inspectorField('Cao (px)','h','number','min="1" step="1"')}${inspectorField('Xoay (°)','rotation','number','step="1"')}${inspectorField('Độ đậm','opacity','range','min="0" max="1" step=".05"')}</div><label>Hiển thị<select data-prop="fit"><option value="contain">Vừa khung</option><option value="cover">Lấp đầy</option></select></label></div><div id="csTextProps"><label>Nội dung<textarea data-prop="text" rows="3"></textarea></label>${inspectorField('Cỡ chữ (px)','fontSize','number','min="1" max="2000"')}${inspectorField('Màu chữ / khối màu','color','color')}<label>Nền chữ<input data-prop="textBackground" type="color"></label><label class="cs-checkbox"><input data-prop="backgroundOn" type="checkbox">Bật nền chữ</label></div><div id="csEffectProps"><label>Hiệu ứng<select data-prop="effect"><option value="warm">Tông ấm</option><option value="grayscale">Đen trắng</option><option value="sepia">Hoài cổ</option><option value="blur">Làm mờ</option><option value="bright">Tăng sáng</option></select></label>${inspectorField('Cường độ','strength','range','min="0" max="1" step=".05"')}</div><div id="csVolumeProps">${inspectorField('Âm lượng','volume','range','min="0" max="1" step=".05"')}</div><div class="cs-fields">${inspectorField('Hiện dần (s)','fadeIn','number','min="0" step=".1"')}${inspectorField('Mờ dần (s)','fadeOut','number','min="0" step=".1"')}</div><div class="cs-inspector-actions"><button type="button" id="csDuplicate">Nhân đôi</button><button type="button" id="csForward">↑ Đưa lên</button><button type="button" id="csBackward">↓ Đưa xuống</button></div></div><p class="cs-local-note" id="csStatus" role="status">Sẵn sàng.</p></aside>
 <section class="cs-timeline-panel"><div class="cs-timeline-toolbar"><strong>Timeline nhiều lớp</strong><button type="button" id="csAddSmartTrack">＋ Lớp</button><button type="button" id="csSelectTool" class="selected" title="Chọn (A)">↖</button><button type="button" id="csSplitTool" title="Tách bằng chuột (B)">✂</button><button type="button" id="csPanTool" title="Kéo trượt timeline (H)" aria-pressed="false">✋ Trượt</button><button type="button" id="csUndo">↶</button><button type="button" id="csRedo">↷</button><label>Thu phóng<input id="csZoom" type="range" min="6" max="100" value="28" aria-label="Thu phóng timeline"></label></div><div class="cs-timeline-scroll" id="csTimelineScroll" tabindex="0" role="region" aria-label="Timeline video"><div class="cs-timeline" id="csTimeline"><div class="cs-ruler" id="csRuler"></div><div id="csTracks"></div><div class="cs-drop-new-track">＋ Thả tư liệu ở đây để tạo lớp phù hợp</div><div class="cs-playhead" id="csPlayhead"><span></span></div></div></div><p class="cs-timeline-hint">Kéo vùng trống / H để trượt ngang · Shift + cuộn chuột để trượt · Kéo thước để tua · Kéo hai mép đoạn để cắt · Các lớp phía trên che lên lớp phía dưới · Chọn đoạn rồi Tách tại đầu phát</p></section>
 </div>`;}
export function initCreativeStudio({state,showToast,onFinal,aiCall,cloud}){
 const root=$('#page-creative-studio');if(!root)return;root.innerHTML=markup();const q=s=>$(s,root),canvas=q('#csCanvas'),ctx=canvas.getContext('2d');
 q('#csCloudSync').hidden=!cloud;
 q('[data-prop=effect]').innerHTML=effectPresets.map(e=>'<option value="'+e.id+'">'+escape(e.name)+'</option>').join('');
 let transparentImage=false,imageFrame=null;
 const cloudEntries=new Map(),cloudRevisions=new Map();
 const drawImageLayers=createLayerPainter();
 let owner='',epoch=0,mode='video',tracks=defaultTracks(),clips=[],imageLayers=[],selected='',target='base',time=0,zoom=28,playing=false,recording=false,busy=false,abort=false,session=0,projectKey='',imageKey='',outputUrl='',filter='all',history=[],future=[],dirty=false;
 let freeResources=null,studioAI=null,workspaceResize=null,imageEditor=null,editorChrome=null,completedFinal=null,exportOutcome=null,timelineView=null,customFrame=[1280,720],clipboard=null,tool='select',resources=new Map(),players=new Map(),audioContext=null,destination=null,monitor=null,recorder=null;const scratch=document.createElement('canvas'),grainCanvas=document.createElement('canvas');let grainFrame=-1;
 const exportProgress=createExportProgress({onCancel:()=>{abort=true;stop();}});
 const exportSettings=initExportSettings(root,{dimensions,disabled:()=>busy||recording});
 const who=()=>{if(!state.user?.uid)throw Error('Vui lòng đăng nhập.');return state.user.uid;};const guard=(u,g=epoch)=>{if(who()!==u||g!==epoch)throw Error('Phiên người dùng đã thay đổi.');};
 const status=(message,error=false)=>{q('#csStatus').textContent=message;if(error)showToast(message,'error');};
 const model=()=>mode==='video'?clips:imageLayers;const current=()=>model().find(c=>c.id===selected);const total=()=>durationOf(clips);const imageTracks=()=>[{id:'image',kind:'visual'}];
 function undoState(){return{clips,tracks,imageLayers,transparentImage,frame:{ratio:q('#csRatio').value,custom:customFrame}};}
 function remember(){history.push(structuredClone(undoState()));if(history.length>40)history.shift();future=[];dirty=true;}
 async function action(fn,propagate=false){if(busy||recording){if(propagate)throw Error('Studio dang xu ly thao tac khac.');return;}busy=true;root.classList.add('cs-busy');try{const u=who();if(owner!==u)reset(u);await fn(u,epoch);}catch(e){status(e.message||'Không thể xử lý.',true);if(propagate)throw e;}finally{busy=false;root.classList.remove('cs-busy');}}
 function setModel(next){if(mode==='video')clips=next;else imageLayers=next;}
 function dimensions(){return framePresets[q('#csRatio').value]||customFrame;}
 function persistable(){const ids=new Set(model().filter(c=>c.mediaId).map(c=>c.mediaId));return [...ids].map(key=>{const r=resources.get(key);if(!r)throw Error('Thiếu tư liệu.');return {key,blob:r.blob,name:r.name,type:r.type,width:r.width,height:r.height,duration:r.duration};});}
 async function ingest(file,name,u,g,key=uid(),hint=''){
  if(resources.has(key))return key;const type=hint||mediaKind(file);if(!type)throw Error('Chọn PNG, JPG, WebP, video hoặc âm thanh được trình duyệt hỗ trợ.');if(file.size>(type==='image'?15:8192)*1024*1024)throw Error('Ảnh tối đa 15 MB; video/âm thanh tối đa 8 GB mỗi file.');if([...resources.values()].reduce((n,r)=>n+r.blob.size,0)+file.size>16384*1024*1024)throw Error('Tổng tư liệu vượt 16 GB. Hãy chia dự án.');
  const url=URL.createObjectURL(file);let element;try{let width=0,height=0,duration=0,thumbnail='';if(type==='image'){element=await createImageBitmap(file);width=element.width;height=element.height;if(width*height>40000000)throw Error('Ảnh vượt 40 megapixel.');thumbnail=url;}else{element=document.createElement(type==='video'?'video':'audio');element.preload='auto';element.muted=true;element.playsInline=true;const loaded=waitFor(element,'loadeddata');element.src=url;await loaded;duration=element.duration;if(!Number.isFinite(duration)&&/webm/.test(file.type))duration=webmDuration(await file.arrayBuffer());if(!Number.isFinite(duration)||duration<=0)throw Error('Không xác định được thời lượng tư liệu.');width=element.videoWidth||0;height=element.videoHeight||0;if(type==='video'){const c=document.createElement('canvas');c.width=160;c.height=90;c.getContext('2d').drawImage(element,0,0,160,90);thumbnail=c.toDataURL('image/jpeg',.65);}}
   guard(u,g);resources.set(key,{key,blob:file,name:name||'Tư liệu',type,url,element,width,height,duration,thumbnail,frames:thumbnail?[thumbnail]:[]});if(type==='video')setTimeout(()=>sampleFrames(key,u,g),0);return key;
  }catch(e){element?.close?.();if(element?.pause){element.pause();element.removeAttribute('src');element.load();}URL.revokeObjectURL(url);throw e;}
 }
 async function sampleFrames(key,u,g){const r=resources.get(key);if(!r||r.type!=='video')return;const frames=[],c=document.createElement('canvas');c.width=144;c.height=81;try{const count=Math.min(10,Math.max(4,Math.ceil(r.duration/5)));for(let i=0;i<count;i++){if(owner!==u||epoch!==g||!resources.has(key))return;const at=i/(count-1)*Math.max(0,r.duration-.08);if(Math.abs(r.element.currentTime-at)>.015){const ready=waitFor(r.element,'seeked',4000);r.element.currentTime=at;await ready;}if(owner!==u||epoch!==g)return;c.getContext('2d').drawImage(r.element,0,0,144,81);frames.push(c.toDataURL('image/jpeg',.65));}r.frames=frames;root.querySelectorAll('[data-clip]').forEach(el=>{const clip=clips.find(c=>c.id===el.dataset.clip);if(clip?.mediaId===key){const old=el.querySelector('.cs-filmstrip');if(old)old.outerHTML=filmstrip(clip);}});}catch{/* Keep the first frame if a codec cannot seek efficiently. */}}
 function newClip(resource,trackId,start){return {id:uid(),mediaId:resource.key,name:resource.name,type:resource.type,trackId,start,duration:resource.type==='image'?3:resource.duration,sourceDuration:resource.duration||0,in:0,x:0,y:0,w:1,h:1,fit:'contain',rotation:0,opacity:1,volume:1,fadeIn:0,fadeOut:0};}
 function placeNew(c,options={}){const result=chooseAdaptiveTrack(tracks,clips,c,options,uid);tracks=result.tracks;c.trackId=result.track.id;clips.push(c);selected=c.id;target=c.trackId;return c;}
 function addResource(key,imageBounds=null){const r=resources.get(key);if(!r)return;remember();if(mode==='image'){if(r.type!=='image')throw Error('Tab ảnh chỉ nhận hình ảnh.');const c=newClip(r,'image',0);c.duration=600;if(imageBounds)Object.assign(c,imageBounds);imageLayers.push(c);selected=c.id;}else{const rows=occupiedTracks(tracks,clips),main=rows.find(t=>clips.some(c=>c.trackId===t.id&&c.type!=='audio')),start=r.type==='video'&&main?Math.max(time,...clips.filter(c=>c.trackId===main.id).map(endOf)):time,c=newClip(r,'',start);placeNew(c,{requestedId:r.type==='video'?main?.id:'',side:r.type==='audio'?'bottom':r.type==='video'?'append':'auto'});}render();preview().catch(e=>status(e.message,true));}
 async function ensurePlayer(c){if(!['video','audio'].includes(c.type)||players.has(c.id))return;const u=owner,g=epoch,r=resources.get(c.mediaId);if(!r)throw Error('Thiếu tư liệu gốc.');const el=document.createElement(c.type==='video'?'video':'audio');el.preload='auto';el.playsInline=true;el.muted=true;const ready=waitFor(el,'loadeddata');el.src=r.url;await ready;if(u!==owner||g!==epoch){el.removeAttribute('src');el.load();return;}players.set(c.id,{element:el,mediaId:c.mediaId,gain:null,node:null});}
 async function seek(c,t){if(!['video','audio'].includes(c.type))return;await ensurePlayer(c);const el=players.get(c.id).element,pos=bounded((c.in||0)+t-c.start,0,Math.max(0,c.sourceDuration-.015));if(Math.abs(el.currentTime-pos)>.035){const done=waitFor(el,'seeked');el.currentTime=pos;await done;}}
 function active(){return mode==='image'?imageLayers.filter(c=>!c.hidden&&!c.groups?.some(group=>group.hidden)):activeAt(clips,tracks,time);}
 function effect(target,c,opacity,w,h){const power=bounded(c.strength??.5,0,1)*opacity;if(c.effect==='warm'||c.effect==='cool'){target.save();target.globalAlpha=power*.22;target.fillStyle=c.effect==='cool'?'#48b3ff':'#ff9f43';target.fillRect(0,0,w,h);target.restore();return;}if(c.effect==='vignette'){const gradient=target.createRadialGradient(w/2,h/2,Math.min(w,h)*.15,w/2,h/2,Math.max(w,h)*.7);gradient.addColorStop(0,'rgba(0,0,0,0)');gradient.addColorStop(1,'rgba(0,0,0,'+(power*.9)+')');target.save();target.fillStyle=gradient;target.fillRect(0,0,w,h);target.restore();return;}if(c.effect==='flash'){target.save();target.globalAlpha=power*Math.max(0,1-(time-c.start)/Math.max(.1,c.duration));target.fillStyle='#ffffff';target.fillRect(0,0,w,h);target.restore();return;}if(c.effect==='grain'){const frame=Math.floor(time*12);if(grainFrame!==frame){grainFrame=frame;grainCanvas.width=128;grainCanvas.height=72;const g=grainCanvas.getContext('2d'),image=g.createImageData(128,72);let seed=(frame+1)*1987;for(let i=0;i<image.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)|0;const value=(seed>>>16)&255;image.data[i]=image.data[i+1]=image.data[i+2]=value;image.data[i+3]=255;}g.putImageData(image,0,0);}target.save();target.globalAlpha=power*.18;target.globalCompositeOperation='overlay';target.drawImage(grainCanvas,0,0,w,h);target.restore();return;}scratch.width=w;scratch.height=h;scratch.getContext('2d').drawImage(target.canvas,0,0);target.save();target.filter=c.effect==='contrast'?`contrast(${1+power*1.2})`:c.effect==='grayscale'?`grayscale(${power})`:c.effect==='sepia'?`sepia(${power})`:c.effect==='blur'?`blur(${power*12}px)`:`brightness(${1+power*.6})`;target.clearRect(0,0,w,h);target.drawImage(scratch,0,0);target.restore();}
 function paintLayerContent(target,c,cw,ch,w,frames=null){
  if(['video','image'].includes(c.type)){
   const r=resources.get(c.mediaId);
   const el=c.type==='image'?r?.element:frames?frames.get(c.id):players.get(c.id)?.element;
   if(!el||!r)return;
   const rect=fit(r.width,r.height,cw,ch,c.fit==='cover');
   target.save();
   target.beginPath();
   target.rect(-cw/2,-ch/2,cw,ch);
   target.clip();
   if('filter' in target)target.filter=imageFilter(c);
   if(c.flipX)target.scale(-1,1);
   target.drawImage(el,rect.x-cw/2,rect.y-ch/2,rect.w,rect.h);
   target.restore();
  }else if(c.type==='shape')drawStyledShape(target,c,cw,ch);
  else if(c.type==='text'){
   if(c.backgroundOn){target.fillStyle=c.textBackground||'#121827';target.fillRect(-cw/2,-ch/2,cw,ch);}
   drawStyledText(target,c,cw,ch,w);
  }
 }
 function paint(target,selection=false,frames=null){
  const [w,h]=dimensions();
  if(target.canvas.width!==w||target.canvas.height!==h){target.canvas.width=w;target.canvas.height=h;}
  target.clearRect(0,0,w,h);
  if(mode==='image'){
   if(!transparentImage){target.fillStyle='#ffffff';target.fillRect(0,0,w,h);}
   drawImageLayers(target,imageLayers,w,h,paintLayerContent);
  }else{
   target.fillStyle='#0b0e14';target.fillRect(0,0,w,h);
   for(const c of active()){
    if(c.type==='audio')continue;
    const opacity=opacityAt(c,time);
    if(c.type==='effect'){effect(target,c,opacity,w,h);continue;}
    target.save();target.globalAlpha=opacity;
    target.translate((c.x+c.w/2)*w,(c.y+c.h/2)*h);
    target.rotate((c.rotation||0)*Math.PI/180);
    paintLayerContent(target,c,c.w*w,c.h*h,w,frames);
    target.restore();
   }
  }
  const c=current();if(selection&&c&&active().some(x=>x.id===c.id)&&['video','image','text','shape'].includes(c.type)){target.save();target.translate((c.x+c.w/2)*w,(c.y+c.h/2)*h);target.rotate((c.rotation||0)*Math.PI/180);target.strokeStyle=mode==='image'?'#9146ff':'#41cbef';target.lineWidth=w/500;target.setLineDash([]);target.strokeRect(-c.w*w/2,-c.h*h/2,c.w*w,c.h*h);const radius=5*w/Math.max(1,canvas.getBoundingClientRect().width);if(!c.locked)for(const [sx,sy] of (mode==='image'?[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]:[[-1,-1],[-1,1],[1,-1],[1,1]])){target.beginPath();target.arc(sx*c.w*w/2,sy*c.h*h/2,radius,0,Math.PI*2);target.fillStyle='#ffffff';target.fill();target.strokeStyle='#82909a';target.lineWidth=radius/5;target.stroke();}target.restore();}q('#csEmpty').hidden=!!model().length;if(target===ctx)editorChrome?.updateSelection(selection&&!!c&&active().some(x=>x.id===c.id)&&['video','image','text','shape'].includes(c.type)&&!recording);if(target===ctx)imageEditor?.sync();
 }
 let previewVersion=0;
 async function preview(){const v=++previewVersion,u=owner,g=epoch;const list=active();await ensureProjectFonts(list);await Promise.all(list.filter(c=>['video','audio'].includes(c.type)).map(c=>seek(c,time)));if(v!==previewVersion||g!==epoch||u!==owner)return;paint(ctx,true);renderClock();}
 function renderLibrary(){q('#csMediaCount').textContent=resources.size+' file';if(filter==='effect'){q('#csMedia').innerHTML=effectPresets.map(p=>'<button type="button" draggable="true" class="cs-effect-card" data-effect-preset="'+p.id+'"><b>✦</b><span>'+escape(p.name)+'</span><small>Kéo vào timeline</small></button>').join('');return;}q('#csMedia').innerHTML=[...resources.values()].filter(r=>filter==='all'||r.type===filter).map(r=>`<button type="button" class="cs-media-card" data-resource="${r.key}" draggable="true" title="Thêm vào ${escape(tracks.find(t=>t.id===target)?.name||'thiết kế')}">${r.thumbnail?`<img src="${escape(r.thumbnail)}" alt="">`:'<span class="cs-audio-icon">♫</span>'}<small>${escape(r.name)}</small><em>${r.type==='image'?'Ảnh':r.duration.toFixed(1)+'s'} ＋</em></button>`).join('')||'<p class="cs-library-empty">Tải tư liệu để bắt đầu.<br>Chọn một file để thêm vào lớp đang chọn.</p>';}
 function renderClock(){q('#csClock').textContent=clock(time)+' / '+clock(total());q('#csScrub').max=total()||1;q('#csScrub').value=time;q('#csPlayhead').style.transform='translate3d('+(56+time*zoom)+'px,0,0)';if(playing)timelineView?.follow();if(recording&&recorder)exportProgress.update({progress:time/Math.max(.001,total())});studioAI?.clock();}
 function clock(n){return String(Math.floor(n/60)).padStart(2,'0')+':'+(n%60).toFixed(1).padStart(4,'0');}
 function filmstrip(c){const r=resources.get(c.mediaId);if(!r?.thumbnail||!['video','image'].includes(c.type))return '';const frames=r.frames?.length?r.frames:[r.thumbnail],count=Math.min(30,Math.max(1,Math.ceil(c.duration*zoom/64)));return '<b class="cs-filmstrip">'+Array.from({length:count},(_,i)=>{const t=(c.in||0)+c.duration*(i+.5)/count,index=Math.min(frames.length-1,Math.max(0,Math.round(t/Math.max(.1,r.duration||c.duration)*(frames.length-1))));return '<img src="'+escape(frames[index])+'" alt="" draggable="false">';}).join('')+'</b>';}
 function renderTimeline(animate=true){const before=animate?timelineView?.capture():null,length=Math.max(total()+10,60),pixels=Math.max(600,length*zoom),step=timelineStep(zoom);q('#csTimeline').style.width=(pixels+56)+'px';q('#csRuler').innerHTML='<div class="cs-ruler-label"></div>'+Array.from({length:Math.min(2000,Math.floor(length/step)+1)},(_,i)=>'<span style="left:'+(56+i*step*zoom)+'px">'+rulerTime(i*step)+'</span>').join('');q('#csRuler').style.setProperty('--cs-tick',step*zoom/5+'px');
  const rows=mode==='image'?[...imageLayers].reverse():[...occupiedTracks(tracks,clips)].reverse();q('#csTracks').innerHTML=rows.map((row,index)=>{const layerClips=mode==='image'?[row]:clips.filter(c=>c.trackId===row.id),id=row.id;return '<div class="cs-track" data-track="'+id+'"><div class="cs-track-header '+(id===target?'selected':'')+'"><button type="button" class="cs-track-name" '+(mode==='image'?'data-pick':'data-target')+'="'+id+'" title="Lớp '+(rows.length-index)+'">'+(rows.length-index)+'</button><div><button type="button" '+(mode==='image'?'data-layer-visibility':'data-track-visibility')+'="'+id+'" aria-label="Ẩn hiện lớp '+(rows.length-index)+'">'+editorIcon(row.hidden?'eyeOff':'eye')+'</button>'+(mode==='video'?'<button type="button" data-track-mute="'+id+'" aria-label="Tắt tiếng lớp '+(rows.length-index)+'">'+editorIcon(row.muted?'speakerOff':'speaker')+'</button>':'')+'</div></div><div class="cs-track-lane" data-lane="'+id+'" style="width:'+pixels+'px">'+layerClips.map(c=>'<div tabindex="0" role="button" aria-label="'+escape(c.name)+', bắt đầu '+c.start.toFixed(1)+' giây, dài '+c.duration.toFixed(1)+' giây" class="cs-clip cs-kind-'+c.type+' '+(c.id===selected?'selected':'')+'" '+(mode==='image'?'data-pick':'data-clip')+'="'+c.id+'" style="left:'+(mode==='image'?0:c.start*zoom)+'px;width:'+(mode==='image'?220:Math.max(10,c.duration*zoom))+'px"><i data-trim="left"></i>'+filmstrip(c)+'<span>'+escape(c.type==='text'?c.text:c.name)+'</span><small>'+c.duration.toFixed(1)+'s</small><i data-trim="right"></i></div>').join('')+'</div></div>';}).join('');root.dataset.emptyTimeline=String(!rows.length);studioAI?.sync();renderClock();timelineView?.refresh();if(animate)timelineView?.animate(before);}
 function renderInspector(){studioAI?.sync();const c=current();q('#csProperties').hidden=!c;q('#csNoSelection').hidden=!!c;if(!c)return;q('#csClipType').textContent=({video:'Video',image:'Ảnh',text:'Chữ',effect:'Hiệu ứng',audio:'Âm thanh',shape:'Khối màu'})[c.type];const fields=q('#csProperties').querySelectorAll('[data-prop]');fields.forEach(el=>{const k=el.dataset.prop;let value=c[k]??(k==='color'?'#ffffff':k==='textBackground'?'#121827':k==='fit'?'contain':k==='effect'?'warm':0);if(['x','y','w','h'].includes(k))value=spatialPixels(k,value,dimensions());if(k==='fontSize')value=Math.round(value*dimensions()[0]/1280);el.type==='checkbox'?el.checked=!!value:el.value=value;});q('#csClipName').value=c.name;q('#csSourceLabel').hidden=!['video','audio'].includes(c.type);q('#csVisualProps').hidden=['audio','effect'].includes(c.type);q('#csTextProps').hidden=!['text','shape'].includes(c.type);q('#csEffectProps').hidden=c.type!=='effect';q('#csVolumeProps').hidden=!['audio','video'].includes(c.type);q('#csTrackSelect').innerHTML=occupiedTracks(tracks,clips).map((t,i)=>`<option value="${t.id}">Lớp ${i+1}</option>`).join('');q('#csTrackSelect').value=c.trackId;q('#csTrackSelect').disabled=mode==='image';}
 function render(){renderLibrary();renderTimeline();renderInspector();q('#csTarget').innerHTML=occupiedTracks(tracks,clips).map((t,i)=>`<option value="${t.id}">Lớp ${i+1}</option>`).join('');q('#csTarget').value=target;q('#csExport').textContent=mode==='video'?'Xuất video':'Lưu PNG vào kho';q('#csPlay').hidden=q('#csSplit').hidden=q('#csScrub').hidden=mode==='image';q('#csAddEffect').hidden=mode==='image';q('#csStageLabel').textContent='Xem trước · '+dimensions().join(' × ')+' px';q('#csFrameWidth').value=dimensions()[0];q('#csFrameHeight').value=dimensions()[1];q('#csUndo').disabled=!history.length;q('#csRedo').disabled=!future.length;root.dataset.mode=mode;root.classList.toggle('cs-transparent-image',mode==='image'&&transparentImage);q('#csExportEngine').hidden=mode!=='video';q('#csExportSettings').hidden=mode!=='video';q('#csSendFinal').hidden=mode!=='video';q('#csSendFinal').disabled=!clips.length||recording;q('#csSendFinal').title=completedFinal&&completedFinal.signature===projectSignature()?'Chuyển đúng video đã xuất sang biểu mẫu kiểm duyệt':'Dựng bản Final mới rồi chuyển sang kiểm duyệt';}
 function stop(){playing=false;session++;for(const p of players.values()){p.element.pause();if(p.gain)p.gain.gain.value=0;}q('#csPlay').innerHTML=editorIcon('play');}
 async function audio(){if(!audioContext){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)throw Error('Trình duyệt thiếu Web Audio. Hãy dùng Chrome/Edge mới.');audioContext=new AC();destination=audioContext.createMediaStreamDestination();monitor=audioContext.createGain();monitor.connect(audioContext.destination);}await audioContext.resume();}
 function route(c){const p=players.get(c.id);if(!p.node){p.node=audioContext.createMediaElementSource(p.element);p.gain=audioContext.createGain();p.node.connect(p.gain);p.gain.connect(destination);p.gain.connect(monitor);p.element.muted=false;}p.gain.gain.value=(c.trackMuted?0:(c.volume??1))*opacityAt(c,time);}
 async function playback(isExport=false){if(!clips.length)throw Error('Thêm đoạn vào timeline trước.');await audio();const u=who(),g=epoch,token=++session;for(const c of clips)await ensurePlayer(c);guard(u,g);if(token!==session)return;playing=true;q('#csPlay').innerHTML=editorIcon('pause');let previous=new Set(),base=time,started=performance.now(),bufferingSince=0;
  try{while(playing&&session===token&&time<total()-.006){guard(u,g);if(abort&&isExport)break;const list=activeAt(clips,tracks,time),av=list.filter(c=>['video','audio'].includes(c.type)),currentIds=new Set(av.map(c=>c.id));const changed=av.some(c=>!previous.has(c.id))||[...previous].some(id=>!currentIds.has(id));if(changed){if(isExport&&recorder?.state==='recording')recorder.pause();for(const [id,p] of players)if(!currentIds.has(id)){p.element.pause();if(p.gain)p.gain.gain.value=0;}await Promise.all(av.filter(c=>!previous.has(c.id)).map(c=>seek(c,time)));if(token!==session)break;await Promise.all(av.map(async c=>{route(c);const el=players.get(c.id).element;if(el.paused)await el.play();}));base=time;started=performance.now();previous=currentIds;}
    const buffering=av.find(c=>players.get(c.id).element.readyState<3&&!players.get(c.id).element.ended);if(buffering){if(!bufferingSince)bufferingSince=performance.now();if(performance.now()-bufferingSince>15000)throw Error('Tư liệu không tải tiếp được. Hãy kiểm tra file gốc và xuất lại.');if(isExport&&recorder?.state==='recording')recorder.pause();await new Promise(r=>setTimeout(r,60));base=time;started=performance.now();continue;}
    bufferingSince=0;av.forEach(route);paint(ctx,false);renderClock();if(isExport&&recorder?.state==='inactive')recorder.start(500);else if(isExport&&recorder?.state==='paused')recorder.resume();const nextBoundary=Math.min(total(),...clips.flatMap(c=>[c.start,endOf(c)]).filter(n=>n>time+.006));await new Promise(requestAnimationFrame);time=Math.min(nextBoundary,base+(performance.now()-started)/1000);if(Math.abs(time-nextBoundary)<.006)time=nextBoundary;}
  }finally{if(token===session){stop();renderClock();paint(ctx,!isExport);}}
 }
 async function exportRealtimeMovie(destinationKind='download'){if(busy||recording)return;exportOutcome=null;abort=false;const signature=projectSignature();const u=who(),g=epoch,mime=outputMime(window.MediaRecorder);if(!mime||!canvas.captureStream)throw Error('Trình duyệt chưa hỗ trợ xuất video. Dùng Chrome/Edge mới.');if(!clips.length||total()>600)throw Error('Xuất tương thích giới hạn 10 phút. Chọn MP4 · Tự động phần cứng / CPU cho video dài.');let savedHandle;if(destinationKind==='download'){if(!window.showSaveFilePicker)throw Error('Dùng Chrome/Edge máy tính để chọn thư mục lưu.');const ext=mime.includes('mp4')?'mp4':'webm';savedHandle=await window.showSaveFilePicker({suggestedName:(q('#csName').value.trim()||'FBTQ-video')+'.'+ext});}stop();time=0;busy=true;status('Đang chuẩn bị tư liệu…');try{await ensureProjectFonts(clips);for(const c of clips){if(abort)throw new DOMException('Đã hủy xuất.','AbortError');await ensurePlayer(c);}await audio();await preview();guard(u,g);if(abort)throw new DOMException('Đã hủy xuất.','AbortError');}finally{busy=false;}const stream=canvas.captureStream(30);if(clips.some(c=>['video','audio'].includes(c.type)))destination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));const chunks=[];let failure;recording=true;root.classList.add('cs-recording');q('#csCancel').hidden=false;const disabledControls=[...root.querySelectorAll('button,input,select,textarea')].filter(el=>el.id!=='csCancel').map(el=>[el,el.disabled]);disabledControls.forEach(([el])=>el.disabled=true);monitor.gain.value=0;
  try{recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:6000000,audioBitsPerSecond:128000});const done=new Promise(resolve=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};recorder.onstop=resolve;recorder.onerror=()=>{failure=Error('Lỗi mã hoá video. Thử dự án ngắn hơn.');abort=true;stop();resolve();};});try{await playback(true);}catch(e){failure=e;}finally{if(recorder.state!=='inactive'){recorder.stop();await done;}}guard(u,g);if(failure)throw failure;if(!abort){exportProgress.update({phase:'finalizing',progress:1});const blob=new Blob(chunks,{type:recorder.mimeType||mime});if(!blob.size)throw Error('Không có dữ liệu video được xuất.');
   // Keep the previous export intact until the destination has accepted the new file.
   if(savedHandle){
    await blob.stream().pipeTo(await savedHandle.createWritable());
    guard(u,g);
    if(abort)return;
   }
   if(outputUrl)URL.revokeObjectURL(outputUrl);outputUrl=URL.createObjectURL(blob);const link=q('#csExportDownload');link.href=outputUrl;link.download=(q('#csName').value.trim()||'FBTQ-video')+(blob.type.includes('mp4')?'.mp4':'.webm');link.hidden=false;completedFinal={id:uid(),ownerUid:u,blob,name:link.download,title:q('#csName').value.trim()||'Video Final',caption:[...new Set(clips.filter(c=>c.type==='text'&&!c.hidden&&!tracks.find(t=>t.id===c.trackId)?.hidden).map(c=>c.text).filter(Boolean))].join('\n').slice(0,8000),frame:dimensions(),duration:total(),projectKey,exportedAt:new Date().toISOString(),signature};exportOutcome=completedFinal;if(savedHandle){status('Đã lưu video vào thư mục bạn chọn.');}else{link.hidden=true;status('Bản Final đã sẵn sàng chuyển sang mục Kiểm duyệt.');}}else status('Đã huỷ xuất.');}
  finally{recording=false;recorder=null;disabledControls.forEach(([el,disabled])=>el.disabled=disabled);stream.getVideoTracks().forEach(t=>t.stop());if(monitor)monitor.gain.value=1;stop();root.classList.remove('cs-recording');q('#csCancel').hidden=true;render();}
 }
 async function exportMovie(destinationKind='download'){
  if(busy||recording)return;
  exportOutcome=null;
  exportProgress.start({name:(q('#csName').value.trim()||'FBTQ-video'),review:destinationKind==='review'});
  try{
   await (q('#csExportEngine').value==='realtime'?exportRealtimeMovie(destinationKind):exportOfflineMovie(destinationKind));
   exportProgress.finish(exportOutcome?{state:'success',message:destinationKind==='review'?'Xuất xong 100%. Video Final đã sẵn sàng chuyển sang kiểm duyệt.':'Xuất xong 100%. File đã được lưu vào nơi bạn chọn.'}:{state:'cancelled'});
  }catch(error){
   if(error.name==='AbortError'){status('Đã hủy xuất.');exportProgress.finish({state:'cancelled'});return;}
   exportProgress.finish({state:'error',message:error.message||'Không xuất được video. Hãy thử lại.'});throw error;
  }
 }
 async function exportOfflineMovie(destinationKind='download'){
  if(exportSettings.isChecking())throw Error('Đợi kiểm tra bộ mã hóa hoàn tất rồi xuất video.');
  if(busy||recording)return;exportOutcome=null;
  if(!clips.length)throw Error('Thêm nội dung vào timeline trước khi xuất.');
  if(!window.VideoEncoder)throw Error('Xuất nhanh cần Chrome/Edge máy tính có WebCodecs, qua HTTPS.');
  const u=who(),g=epoch,signature=projectSignature(),previousTime=time,exportId=uid();
  const name=(q('#csName').value.trim()||'FBTQ-video').replace(/[\\/:*?"<>|]/g,'-')+'.mp4';
  const destinationPromise=prepareExportDestination({kind:destinationKind,name,id:exportId,pickFile:window.showSaveFilePicker?.bind(window),getDirectory:navigator.storage?.getDirectory?.bind(navigator.storage)});
  stop();recording=true;abort=false;root.classList.add('cs-recording');q('#csCancel').hidden=false;
  const controls=[...root.querySelectorAll('button,input,select,textarea')].filter(el=>el.id!=='csCancel').map(el=>[el,el.disabled]);controls.forEach(([el])=>el.disabled=true);
  let wakeLock,destination,produced=false,encoderLabel='Đang chọn bộ mã hoá';
  try{
   destination=await destinationPromise;guard(u,g);if(abort)throw new DOMException('Đã huỷ xuất.','AbortError');
   status('Đang kiểm tra bộ mã hoá và tư liệu…');exportProgress.update({phase:'prepare'});
   try{wakeLock=await navigator.wakeLock?.request('screen');}catch{}
   await ensureProjectFonts(clips);guard(u,g);
   const [width,height]=dimensions(),output=document.createElement('canvas');output.width=width;output.height=height;
   const blob=await exportHardware({clips:structuredClone(clips),tracks:structuredClone(tracks),resources,canvas:output,fileHandle:destination.handle,mode:q('#csExportEngine').value,maxBytes:destinationKind==='review'?2*1024**3:Infinity,
    check:()=>{guard(u,g);if(abort)throw new DOMException('Đã huỷ xuất.','AbortError');},
    paintFrame:(at,frames)=>{time=at;paint(output.getContext('2d'),false,frames);},
    onEncoderSelected:preference=>{encoderLabel=preference==='prefer-hardware'?'Ưu tiên phần cứng':'Ưu tiên CPU';},
    onProgress:({progress,speed,phase})=>{exportProgress.update({progress,speed,phase});status((destinationKind==='review'?'Dựng Final':'Lưu video')+' · '+encoderLabel+': '+(phase==='prepare'?0:phase==='finalizing'||phase==='complete'?99:Math.min(98,Math.floor(progress*98)))+'%'+(Number.isFinite(speed)?' · '+speed.toFixed(1)+'×':'')+' · Giữ tab mở.');}});
   guard(u,g);if(abort)return;
   if(outputUrl)URL.revokeObjectURL(outputUrl);outputUrl=destinationKind==='download'?URL.createObjectURL(blob):'';
   const link=q('#csExportDownload');link.href=outputUrl;link.download=name;link.hidden=destinationKind!=='download';
   completedFinal={id:exportId,ownerUid:u,blob,name,title:q('#csName').value.trim()||'Video Final',caption:[...new Set(clips.filter(c=>c.type==='text'&&!c.hidden&&!tracks.find(t=>t.id===c.trackId)?.hidden).map(c=>c.text).filter(Boolean))].join('\n').slice(0,8000),frame:dimensions(),duration:total(),projectKey,exportedAt:new Date().toISOString(),signature,release:destinationKind==='review'?destination.cleanup:null};
   produced=true;exportOutcome=completedFinal;
   status(destinationKind==='review'?'Bản Final đã sẵn sàng chuyển sang mục Kiểm duyệt.':'Đã lưu MP4 vào thư mục bạn chọn.');
  }catch(e){if(e.name==='AbortError')status('Đã huỷ xuất.');else if(e.name==='QuotaExceededError')throw Error('Không đủ dung lượng tạm để dựng Final. Giải phóng dung lượng trình duyệt hoặc xuất video ra ổ đĩa.');else throw e;}
  finally{if(!produced)try{await destination?.cleanup();}catch{}try{await wakeLock?.release();}catch{}recording=false;controls.forEach(([el,disabled])=>el.disabled=disabled);root.classList.remove('cs-recording');q('#csCancel').hidden=true;if(owner===u&&epoch===g){time=previousTime;render();await preview();}}
 }
 function projectSignature(){return finalSignature(clips,tracks,dimensions());}
 async function localRows(storeName,u){
  return (await record(storeName,'getAll')).filter(row=>row.uid===u);
 }
 function cloudProgress(name){
  return (index,total,percent)=>status('Đang tải lên Firebase · '+name+' · tệp '+index+'/'+total+' ('+percent+'%)');
 }
 async function refreshCloud(u,g){
  const entries=await cloud.list(u);guard(u,g);
  cloudEntries.clear();
  for(const entry of entries)cloudEntries.set(entry.key,entry);
 }
 async function putOnCloud(row,u,g,options){
  const result=await cloud.save(row,u,options);
  guard(u,g);
  cloudEntries.set(row.key,{...result,key:row.key});
  return result;
 }
 async function storeAsset(asset,u,g){
  await record('assets','put',asset);
  guard(u,g);
  if(!cloud)return;
  const {key,uid,name,blob,createdAt}=asset;
  await putOnCloud({key,uid,name,kind:'asset',updatedAt:createdAt,value:null,
   resources:[{key,name,blob,type:'image'}]},u,g,{migrate:true,progress:cloudProgress(name)});
 }
 async function save(u,g){
  const value={tracks:structuredClone(tracks),clips:structuredClone(model()),ratio:q('#csRatio').value,
   frameWidth:dimensions()[0],frameHeight:dimensions()[1],transparentImage:mode==='image'&&transparentImage,version:3};
  const key=(mode==='image'?imageKey:projectKey)||uid();
  const row={key,uid:u,kind:mode,name:q('#csName').value.trim()||'Dự án mới',value,resources:persistable(),updatedAt:new Date().toISOString()};
  const expected=cloudRevisions.get(key)||'';
  if(cloud){
   const result=await putOnCloud(row,u,g,{expected,progress:cloudProgress(row.name)});
   cloudRevisions.set(key,result.revision);
   if(mode==='image')imageKey=key;else projectKey=key;
   dirty=false;
   try{await record('edits','put',{...row,cloudRevision:result.revision});}catch{/* Firebase is authoritative. */}
   guard(u,g);
  }else{
   await record('edits','put',row);guard(u,g);
   if(mode==='image')imageKey=key;else projectKey=key;
   dirty=false;
  }
  await projectOptions();
  status(cloud?'Đã lưu dự án và tư liệu lên Firebase.':'Đã lưu dự án và tư liệu trên trình duyệt này.');
 }
 async function projectOptions(){
  const u=who(),g=epoch;
  const locals=await localRows('edits',u).catch(error=>{if(!cloud)throw error;return [];});
  const entries=new Map(locals.map(row=>[row.key,row]));
  guard(u,g);
  for(const row of cloudEntries.values())entries.set(row.key,row);
  const list=[...entries.values()].filter(p=>p.kind===mode).sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt));
  const select=q('#csProjects'),currentKey=mode==='image'?imageKey:projectKey;
  select.innerHTML='<option value="">Mở dự án…</option>'+list.map(p=>`<option value="${escape(p.key)}">${escape(p.name)}${cloud&&!p.revision?' · Trên máy':''}</option>`).join('');
  select.value=list.some(p=>p.key===currentKey)?currentKey:'';
 }
 async function open(key,u,g){
  if(!key)return;
  if(dirty&&!confirm('Mở dự án khác? Các thay đổi chưa lưu sẽ được thay thế.'))return;
  const local=(await localRows('edits',u).catch(error=>{if(!cloud)throw error;return [];})).find(p=>p.key===key&&p.kind===mode);
  if(cloud){
   try{await refreshCloud(u,g);}
   catch(error){if(!local)throw error;}
  }
  const entry=cloudEntries.get(key);
  const p=entry&&entry.revision!==local?.cloudRevision?await cloud.open(u,key,mode):local;
  guard(u,g);
  if(!p)throw Error('Không tìm thấy dự án thuộc tài khoản này.');
  stop();
  const resourceIds=new Map();
  for(const r of p.resources||[]){
   guard(u,g);
   const cached=resources.get(r.key);
   const resourceKey=cached&&cached.blob!==r.blob?uid():r.key;
   resourceIds.set(r.key,await ingest(r.blob,r.name,u,g,resourceKey,r.type));
  }
  guard(u,g);
  remember();
  if(mode==='video'){
   const data=migrateVideo(p);
   tracks=data.tracks;clips=data.clips;projectKey=p.key;
  }else{
   imageLayers=p.value.clips||((p.value.layers||[]).map(l=>({...l,trackId:'image',start:0,duration:600,x:l.x/p.value.width,y:l.y/p.value.height,w:l.w/p.value.width,h:l.h/p.value.height})));
   imageKey=p.key;transparentImage=!!p.value.transparentImage;
  }
  for(const layer of model())if(resourceIds.has(layer.mediaId))layer.mediaId=resourceIds.get(layer.mediaId);
  cloudRevisions.set(key,p.revision||p.cloudRevision||'');
  customFrame=transparentImage&&mode==='image'?[p.value.frameWidth,p.value.frameHeight].map(n=>Math.max(1,Math.min(3840,Number(n)||1280))):frameSize(p.value.frameWidth||1280,p.value.frameHeight||720);
  q('#csRatio').value=(p.value.ratio==='custom'||framePresets[p.value.ratio])?p.value.ratio:'16:9';
  q('#csName').value=p.name;time=0;selected=model()[0]?.id||'';dirty=false;
  render();await preview();
  status(entry?'Đã mở dự án từ Firebase.':'Đã mở bản lưu trên máy.');
 }
 async function syncCloud(u,g){
  await refreshCloud(u,g);
  const failures=[];
  let migrated=0;
  for(const row of await localRows('edits',u)){
   guard(u,g);
   if(cloudEntries.has(row.key))continue;
   try{
    const result=await putOnCloud(row,u,g,{migrate:true,progress:cloudProgress(row.name)});
    if(result.updatedAt===row.updatedAt){
     if(!cloudRevisions.has(row.key))cloudRevisions.set(row.key,result.revision);
     try{await record('edits','put',{...row,cloudRevision:result.revision});}catch{/* Firebase is authoritative. */}
    }
    migrated++;
   }catch(error){guard(u,g);failures.push(row.name+': '+error.message);}
  }
  for(const asset of await localRows('assets',u)){
   guard(u,g);
   if(cloudEntries.has(asset.key))continue;
   try{await storeAsset(asset,u,g);migrated++;}
   catch(error){guard(u,g);failures.push(asset.name+': '+error.message);}
  }
  for(const item of cloudEntries.values()){
   if(item.kind!=='asset'||resources.has(item.key))continue;
   try{
    const asset=await cloud.open(u,item.key,'asset');guard(u,g);
    const source=asset.resources[0];
    await ingest(source.blob,asset.name,u,g,asset.key,'image');
   }catch(error){guard(u,g);failures.push(item.name+': '+error.message);}
  }
  await projectOptions();render();await preview();
  status(failures.length?'Chưa đồng bộ '+failures.length+' mục. '+failures[0]:
   migrated?'Đã chuyển '+migrated+' dự án hoặc ảnh lên Firebase.':'Đã cập nhật danh sách từ Firebase.',!!failures.length);
 }
 async function load(){
  const u=who();if(owner!==u)reset(u);const g=epoch;
  for(const a of await localRows('assets',u))await ingest(a.blob,a.name,u,g,a.key,'image');
  guard(u,g);await projectOptions();render();await preview();
  if(cloud)await syncCloud(u,g);
 }
 function reset(next=''){exportProgress.dismiss();epoch++;freeResources?.reset();studioAI?.reset();abort=true;stop();timelineView?.reset();editorChrome?.resetPreviewZoom();workspaceResize?.reset();customFrame=[1280,720];transparentImage=false;imageFrame=null;previewVersion++;owner=next;cloudEntries.clear();cloudRevisions.clear();completedFinal?.release?.().catch(()=>{});completedFinal=null;exportOutcome=null;if(outputUrl)URL.revokeObjectURL(outputUrl);outputUrl='';q('#csExportDownload').hidden=true;for(const p of players.values()){p.element.pause();p.element.removeAttribute('src');p.element.load();p.node?.disconnect();p.gain?.disconnect();}players.clear();for(const r of resources.values()){r.element?.close?.();r.element?.pause?.();URL.revokeObjectURL(r.url);}resources.clear();tracks=defaultTracks();clips=[];imageLayers=[];time=0;selected='';target='base';history=[];future=[];dirty=false;clipboard=null;setTool('select');projectKey='';imageKey='';q('#csProjects').innerHTML='';q('#csName').value='';render();paint(ctx);imageEditor?.reset();}
 function addGenerated(type){if(mode==='image'&&type==='effect')return;remember();const c={id:uid(),type,name:type==='text'?'Chữ mới':type==='effect'?'Hiệu ứng':'Khối màu',trackId:'image',start:mode==='image'?0:time,duration:mode==='image'?600:3,in:0,x:type==='text'?.12:.2,y:type==='text'?.72:.2,w:type==='text'?.76:.4,h:type==='text'?.18:.4,opacity:1,rotation:0,text:'Nhập nội dung của bạn',fontSize:56,color:type==='shape'?'#347cff':'#ffffff',textBackground:'#121827',backgroundOn:type==='text',effect:'warm',strength:.5,volume:1};if(mode==='image'){imageLayers.push(c);selected=c.id;}else placeNew(c,{forceNew:true,side:'above'});render();paint(ctx,true);}
 function moveTrack(id,offset){const i=tracks.findIndex(t=>t.id===id),j=bounded(i+offset,0,tracks.length-1);remember();[tracks[i],tracks[j]]=[tracks[j],tracks[i]];render();paint(ctx,true);}
 root.addEventListener('click',event=>{const b=event.target.closest('button');if(!b)return;if(b.id==='csCancel'){abort=true;stop();return;}if(recording)return;if(b.dataset.studioTab){action(async()=>{if(dirty&&!confirm('Đổi tab? Hãy lưu dự án hiện tại nếu cần.'))return;if(mode===b.dataset.studioTab)return;stop();if(mode==='image')imageFrame={ratio:q('#csRatio').value,custom:customFrame};mode=b.dataset.studioTab;selected='';time=0;history=[];future=[];dirty=false;q('#csName').value='';if(mode==='image'&&imageFrame)customFrame=imageFrame.custom;q('#csRatio').value=mode==='image'?(imageFrame?.ratio||'1:1'):'16:9';root.querySelectorAll('[data-studio-tab]').forEach(x=>x.setAttribute('aria-selected',String(x===b)));await projectOptions();render();await preview();});return;}if(b.dataset.mediaFilter){filter=b.dataset.mediaFilter;root.querySelectorAll('[data-media-filter]').forEach(x=>x.classList.toggle('selected',x===b));renderLibrary();return;}if(b.id==='csSendFinal'){(async()=>{try{if(busy||recording||!clips.length)return;const u=who(),g=epoch;if(!onFinal)throw Error('Chưa kết nối mục Kiểm duyệt.');if(!completedFinal||completedFinal.signature!==projectSignature()){await exportMovie('review');if(!exportOutcome)return;}guard(u,g);const final=completedFinal;if(!final||final.signature!==projectSignature()||!onFinal){if(!onFinal)throw Error('Chưa khởi tạo luồng kiểm duyệt Final.');return;}root.classList.remove('cs-expanded');q('#csExpand').textContent='⛶ Mở rộng không gian';await onFinal({...final,title:q('#csName').value.trim()||final.title});if(final.release){completedFinal=null;exportOutcome=null;}}catch(e){if(completedFinal?.release){try{await completedFinal.release();}catch{}completedFinal=null;exportOutcome=null;}status(e.message||'Không chuyển được Final.','error');}})();return;}if(b.id==='csShortcuts'){showShortcuts();return;}if(b.id==='csSelectTool'||b.id==='csSplitTool'||b.id==='csPanTool'){setTool(b.id==='csSplitTool'?'split':b.id==='csPanTool'?'pan':'select');return;}if(b.dataset.effectPreset){action(async()=>{stop();insertEffect({effect:b.dataset.effectPreset,name:effectPresets.find(p=>p.id===b.dataset.effectPreset).name,duration:3,strength:.5,opacity:1},target,time);render();await preview();});return;}if(b.dataset.resource){action(()=>{stop();addResource(b.dataset.resource);});return;}if(b.dataset.target){target=b.dataset.target;render();return;}if(b.dataset.pick){selected=b.dataset.pick;renderInspector();paint(ctx,true);return;}if(b.dataset.trackVisibility||b.dataset.trackMute){action(async()=>{stop();remember();const t=tracks.find(t=>t.id===(b.dataset.trackVisibility||b.dataset.trackMute));if(b.dataset.trackVisibility)t.hidden=!t.hidden;else t.muted=!t.muted;render();await preview();});return;}if(b.dataset.trackUp||b.dataset.trackDown){action(()=>moveTrack(b.dataset.trackUp||b.dataset.trackDown,b.dataset.trackUp?1:-1));return;}if(b.dataset.layerVisibility){action(()=>{const c=imageLayers.find(c=>c.id===b.dataset.layerVisibility);if(!c)return;remember();c.hidden=!c.hidden;render();paint(ctx,true);});return;}
  const actions={csExpand:()=>{root.classList.toggle('cs-expanded');q('#csExpand').textContent=root.classList.contains('cs-expanded')?'⛶ Thu gọn không gian':'⛶ Mở rộng không gian';},csAddText:()=>addGenerated('text'),csAddShape:()=>addGenerated('shape'),csAddEffect:()=>addGenerated('effect'),csSave:save,csCloudSync:syncCloud,csDelete:async()=>{if(!selected||current()?.locked)return;stop();remember();setModel(model().filter(c=>c.id!==selected));selected='';render();await preview();},csDuplicate:async()=>{const c=current();if(!c)return;remember();const next={...structuredClone(c),locked:false,id:uid(),start:mode==='video'?endOf(c):c.start,x:c.x+(mode==='image'?.02:0),y:c.y+(mode==='image'?.02:0)};if(mode==='video'){const routed=chooseAdaptiveTrack(tracks,clips,next,{requestedId:c.trackId,side:'inside'},uid);tracks=routed.tracks;next.trackId=routed.track.id;}if(mode==='image'&&c&&nameOfGroup(c)===nameOfGroup(next))imageLayers.splice(imageLayers.indexOf(c)+1,0,next);else{delete next.groups;model().push(next);}selected=next.id;render();await preview();},csSplit:()=>{stop();remember();clips=splitAt(clips,selected,time,uid());render();},csForward:()=>{const c=current();if(!c)return;if(mode==='video')moveTrack(c.trackId,1);else stepImageLayer(c,1);},csBackward:()=>{const c=current();if(!c)return;if(mode==='video')moveTrack(c.trackId,-1);else stepImageLayer(c,-1);},csUndo:async()=>{if(!history.length)return;stop();future.push(structuredClone(undoState()));const old=history.pop();({clips,tracks,imageLayers,transparentImage}=old);if(old.frame){customFrame=old.frame.custom;q('#csRatio').value=old.frame.ratio;}dirty=true;render();await preview();},csRedo:async()=>{if(!future.length)return;stop();history.push(structuredClone(undoState()));const next=future.pop();({clips,tracks,imageLayers,transparentImage}=next);if(next.frame){customFrame=next.frame.custom;q('#csRatio').value=next.frame.ratio;}dirty=true;render();await preview();},csAddSmartTrack:()=>addTrack('auto'),csAddTrack:()=>addTrack('visual'),csAddTextTrack:()=>addTrack('text'),csAddAudioTrack:()=>addTrack('audio'),csNew:()=>{if(dirty&&!confirm('Tạo dự án mới và bỏ thay đổi chưa lưu?'))return;stop();remember();setModel([]);if(mode==='video')projectKey='';else{imageKey='';transparentImage=false;}selected='';time=0;q('#csName').value='';render();paint(ctx,true);}};
  if(b.id==='csPlay'){if(playing)stop();else playback().catch(e=>{stop();status(e.message,true);});return;}if(b.id==='csExport'){if(mode==='video')exportMovie().catch(e=>status(e.message,true));else action(async(u,g)=>{await ensureProjectFonts(imageLayers);guard(u,g);const c=document.createElement('canvas');paint(c.getContext('2d'));const blob=await new Promise(r=>c.toBlob(r,'image/png'));guard(u,g);if(!blob)throw Error('Không xuất được ảnh.');const key=uid(),name=(q('#csName').value||'FBTQ-thiet-ke')+'.png';await storeAsset({key,uid:u,name,blob,createdAt:new Date().toISOString()},u,g);guard(u,g);await ingest(blob,name,u,g,key,'image');download(blob,name);renderLibrary();status(cloud?'Đã lưu PNG vào kho tư liệu Firebase.':'Đã lưu PNG vào kho tư liệu. Chuyển sang tab video để thêm vào timeline.');});return;}if(actions[b.id])action(actions[b.id]);
 });
 function addTrack(kind){remember();const t={id:uid(),name:'',kind:'mixed',keepEmpty:true,hidden:false,muted:false};tracks.push(t);target=t.id;render();}
 q('#csUpload').onchange=e=>{const files=[...e.target.files];e.target.value='';action((u,g)=>importFiles(files,{requestedId:'',start:time,append:true},u,g));};q('#csProjects').onchange=e=>action((u,g)=>open(e.target.value,u,g));q('#csTarget').onchange=e=>{target=e.target.value;renderTimeline();};q('#csRatio').onchange=()=>action(async()=>{if(q('#csRatio').value==='custom')customFrame=frameSize(q('#csFrameWidth').value,q('#csFrameHeight').value);stop();dirty=true;render();await preview();});q('#csZoom').oninput=e=>zoomTo(Number(e.target.value));q('#csScrub').oninput=e=>{if(recording)return;stop();time=Number(e.target.value);preview().catch(err=>status(err.message,true));};q('#csTrackSelect').onchange=e=>action(async()=>{const c=current();if(!c)return;stop();remember();const result=chooseAdaptiveTrack(tracks,clips,c,{requestedId:e.target.value,side:'inside'},uid);tracks=result.tracks;c.trackId=result.track.id;target=c.trackId;render();await preview();});
 q('#csProperties').addEventListener('focusin',e=>{if(e.target.dataset.prop&&!recording&&!busy)remember();});q('#csProperties').addEventListener('change',e=>action(async()=>{const el=e.target,c=current(),k=el.dataset.prop;if(!c||!k||c.locked)return;stop();let value=el.type==='checkbox'?el.checked:['text','name','color','textBackground','fit','effect'].includes(k)?el.value:Number(el.value);if(['start','duration','in'].includes(k)){try{Object.assign(c,trimClip(c,k==='start'?value:c.start,k==='in'?value:c.in,k==='duration'?value:k==='in'&&['video','audio'].includes(c.type)?Math.min(c.duration,c.sourceDuration-value):c.duration));}catch(err){renderInspector();throw err;}}else if(['x','y','w','h'].includes(k))c[k]=spatialNormalized(k,value,dimensions());else if(['opacity','volume','strength'].includes(k))c[k]=bounded(value,0,1);else if(k==='fontSize')c[k]=bounded(value*1280/dimensions()[0],1,2000);else if(['rotation','fadeIn','fadeOut'].includes(k))c[k]=bounded(value,k==='rotation'?-360:0,k==='rotation'?360:k==='fontSize'?400:600);else c[k]=value;renderTimeline();renderInspector();await preview();}));
 // Pointer gestures use seconds on the same ruler for every track. Pointer capture keeps trimming stable while scrolling.
 let gesture=null;const scroll=q('#csTimelineScroll');function atPointer(e){const rect=q('#csTimeline').getBoundingClientRect();return Math.max(0,(e.clientX-rect.left-56)/zoom);}q('#csTimeline').onpointerdown=e=>{if(recording||busy||mode!=='video'||e.target.closest('.cs-track-header'))return;const el=e.target.closest('[data-clip]');stop();if(!el){time=bounded(atPointer(e),0,Math.max(total(),atPointer(e)));preview().catch(err=>status(err.message,true));return;}selected=el.dataset.clip;if(tool==='split'){time=atPointer(e);action(async()=>{const next=splitAt(clips,selected,time,uid());remember();clips=next;render();await preview();});return;}remember();const c=current();gesture={id:c.id,initial:structuredClone(c),x:e.clientX,y:e.clientY,trim:e.target.dataset.trim,element:el};el.setPointerCapture(e.pointerId);renderInspector();paint(ctx,true);};
 q('#csTimeline').onpointermove=e=>{if(!gesture)return;const c=clips.find(c=>c.id===gesture.id),delta=(e.clientX-gesture.x)/zoom,initial=gesture.initial;let updated;if(gesture.trim==='left'){const d=bounded(delta,-Math.min(initial.start,['video','audio'].includes(c.type)?initial.in:initial.start),initial.duration-.1);updated={...c,start:initial.start+d,duration:initial.duration-d,in:initial.in+(['video','audio'].includes(c.type)?d:0)};}else if(gesture.trim==='right'){updated={...c,duration:bounded(initial.duration+delta,.1,['video','audio'].includes(c.type)?c.sourceDuration-c.in:Math.max(600,total()))};}else{updated={...c,start:Math.max(0,initial.start+delta)};const lane=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-lane]'),track=tracks.find(t=>t.id===lane?.dataset.lane);if(track){updated.trackId=track.id;gesture.dropSide=dropSide(lane,e.clientY);}}if(!gesture.trim)gesture.forceNew=!!document.elementFromPoint(e.clientX,e.clientY)?.closest('.cs-drop-new-track');Object.assign(c,updated);gesture.element.style.left=c.start*zoom+'px';gesture.element.style.width=Math.max(10,c.duration*zoom)+'px';q('#csStatus').textContent='Bắt đầu '+c.start.toFixed(2)+'s · dài '+c.duration.toFixed(2)+'s';};
 const finishGesture=()=>{if(!gesture)return;const moved=clips.find(c=>c.id===gesture.id);if(moved&&!gesture.trim){const result=chooseAdaptiveTrack(tracks,clips,moved,{requestedId:moved.trackId,side:gesture.forceNew?'bottom':gesture.dropSide||'inside',forceNew:gesture.forceNew},uid);tracks=result.tracks;moved.trackId=result.track.id;target=moved.trackId;}gesture=null;render();preview().catch(err=>status(err.message,true));};q('#csTimeline').onpointerup=finishGesture;q('#csTimeline').onpointercancel=finishGesture;


 let stageGesture=null;
 function stageCorner(c,x,y,rect){if(!c||c.locked||!active().some(k=>k.id===c.id)||!['video','image','text','shape'].includes(c.type))return null;const [w,h]=dimensions(),angle=(c.rotation||0)*Math.PI/180,dx=(x-c.x-c.w/2)*w,dy=(y-c.y-c.h/2)*h,lx=dx*Math.cos(angle)+dy*Math.sin(angle),ly=-dx*Math.sin(angle)+dy*Math.cos(angle),radius=12*w/Math.max(1,rect.width);for(const [sx,sy] of (mode==='image'?[[-1,-1],[0,-1],[1,-1],[-1,0],[1,0],[-1,1],[0,1],[1,1]]:[[-1,-1],[-1,1],[1,-1],[1,1]]))if(Math.hypot(lx-sx*c.w*w/2,ly-sy*c.h*h/2)<radius)return{sx,sy};return null;}
 canvas.onpointerdown=e=>{if(busy||recording)return;stop();const rect=canvas.getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width,y=(e.clientY-rect.top)/rect.height,handle=stageCorner(current(),x,y,rect);if(!handle)selected=hitClip(mode==='image'?imageLayers:clips,mode==='image'?imageTracks():tracks,mode==='image'?0:time,x,y)||'';const c=current();if(c&&!c.locked){remember();stageGesture={x,y,handle,original:structuredClone(c)};canvas.setPointerCapture(e.pointerId);}renderInspector();paint(ctx,true);};
 canvas.onpointermove=e=>{const r=canvas.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;if(!stageGesture){canvas.style.cursor=stageCorner(current(),x,y,r)?'nwse-resize':'move';return;}const c=current();if(!c)return;const o=stageGesture.original,dx=x-stageGesture.x,dy=y-stageGesture.y;if(stageGesture.handle){const [w,h]=dimensions(),a=(o.rotation||0)*Math.PI/180,cos=Math.cos(a),sin=Math.sin(a),{sx,sy}=stageGesture.handle,localX=dx*w*cos+dy*h*sin,localY=-dx*w*sin+dy*h*cos,nw=Math.max(8/w,o.w+sx*localX/w),nh=Math.max(8/h,o.h+sy*localY/h),cx=sx*(nw-o.w)*w/2,cy=sy*(nh-o.h)*h/2;c.w=nw;c.h=nh;c.x=o.x+o.w/2+(cx*cos-cy*sin)/w-nw/2;c.y=o.y+o.h/2+(cx*sin+cy*cos)/h-nh/2;}else{c.x=o.x+dx;c.y=o.y+dy;}paint(ctx,true);};canvas.ondblclick=()=>{if(mode==='image'&&current()?.type==='text')imageEditor?.editText();};const finishStage=()=>{stageGesture=null;renderInspector();};canvas.onpointerup=finishStage;canvas.onpointercancel=finishStage;
 root.addEventListener('click',e=>{if(recording&&e.target.closest('button')?.id!=='csCancel'){e.preventDefault();e.stopImmediatePropagation();}},true);
 function setTool(value){tool=value;root.dataset.tool=value;q('#csSelectTool').classList.toggle('selected',value==='select');q('#csSplitTool').classList.toggle('selected',value==='split');q('#csSelectTool').setAttribute('aria-pressed',String(value==='select'));q('#csSplitTool').setAttribute('aria-pressed',String(value==='split'));q('#csPanTool').classList.toggle('selected',value==='pan');q('#csPanTool').setAttribute('aria-pressed',String(value==='pan'));}
 function resolveTrack(type,requestedId,forceNew=false){const result=chooseAdaptiveTrack(tracks,clips,{id:uid(),type,start:time,duration:3},{requestedId,forceNew},uid);tracks=result.tracks;return result.track;}
 function insertEffect(preset,requestedId,start,forceNew=false,side='auto'){if(mode!=='video')throw Error('Hiệu ứng timeline chỉ dùng ở tab video.');remember();return placeNew({id:uid(),type:'effect',name:preset.name,in:0,start:Math.max(0,start),opacity:1,...preset,fadeIn:0,fadeOut:0},{requestedId,forceNew,side});}
 async function importPsd(file,u,g){
  if(mode!=='image')throw Error('Chuyển sang tab Hình ảnh để mở file PSD.');
  if(imageLayers.length&&!confirm('Mở PSD thay cho thiết kế hiện tại? Bạn có thể dùng Hoàn tác để khôi phục các layer.'))return null;
  status('Đang đọc layer và hiệu ứng PSD…');
  const {readStudioPsd}=await import('./studio-psd.js?v=20261201-psd');
  const doc=await readStudioPsd(file);
  guard(u,g);
  const prepared=[];
  const addedKeys=[];
  try{
   for(const {blob,props} of doc.layers){
    const key=await ingest(blob,props.name,u,g,uid(),'image');
    addedKeys.push(key);
    prepared.push({...newClip(resources.get(key),'image',0),duration:600,...props});
   }
   guard(u,g);
  }catch(error){
   for(const key of addedKeys){
    const entry=resources.get(key);
    if(!entry)continue;
    entry.element.close();URL.revokeObjectURL(entry.url);resources.delete(key);
   }
   throw error;
  }
  remember();imageLayers=prepared;imageKey='';transparentImage=true;
  selected=prepared.findLast(layer=>!layer.hidden&&!layer.groups?.some(group=>group.hidden))?.id||prepared.at(-1).id;
  customFrame=[doc.width,doc.height];q('#csRatio').value='custom';
  q('#csName').value=file.name.replace(/\.psd$/i,'');
  render();imageEditor?.showLayers();
  return doc;
 }
 async function importFiles(files,options,u,g){stop();if(!files.length)return;const psd=files.find(file=>/\.psd$/i.test(file.name));if(psd){if(files.length!==1)throw Error('Chọn riêng một file PSD để mở toàn bộ layer.');const doc=await importPsd(psd,u,g);if(!doc){status('Đã hủy mở PSD.');return;}await preview();const message='Đã mở '+doc.layers.length+' layer PSD'+(doc.warnings.length?'. Giới hạn: '+doc.warnings.join(', ')+'.':'.');status(message);if(doc.warnings.length)showToast?.(message);return;}status('Đang nhận diện '+files.length+' file…');let count=0,errors=[];const cursors=new Map(),destinations=new Map();for(const file of files){try{guard(u,g);const kind=mediaKind(file);if(!kind)throw Error('Định dạng không hỗ trợ: '+file.name);if(mode==='image'&&kind!=='image')throw Error('Tab ảnh chỉ nhận PNG, JPG hoặc WebP.');let start=cursors.get(kind)??(Number(options.start)||0),requestedId=destinations.get(kind)||options.requestedId||'',side=options.side||'auto',c;if(kind==='effect'){if(file.size>32768)throw Error('File preset hiệu ứng tối đa 32 KB.');const preset=parseEffect(JSON.parse(await file.text()));guard(u,g);c=insertEffect(preset,requestedId,start,options.forceNew&&!destinations.has(kind),side);}else{const key=await ingest(file,file.name,u,g,uid(),kind);guard(u,g);const r=resources.get(key);if(mode==='image'){addResource(key);count++;continue;}if(options.append&&kind==='video'&&!destinations.has(kind)){const main=occupiedTracks(tracks,clips).find(t=>clips.some(c=>c.trackId===t.id&&c.type==='video'));if(main){requestedId=main.id;start=Math.max(time,...clips.filter(c=>c.trackId===main.id).map(endOf));side='append';}}remember();c=newClip(r,'',start);placeNew(c,{requestedId,side,forceNew:options.forceNew&&!destinations.has(kind)});}destinations.set(kind,c.trackId);cursors.set(kind,endOf(c));count++;render();}catch(e){if(u!==owner||g!==epoch)throw e;errors.push(e.message);}}await preview();status('Đã nhập '+count+'/'+files.length+' file'+(errors.length?'. '+errors.join(' · '):' và tự sắp lớp.'),count===0&&!!errors.length);}
 function dropInfo(e){const lane=e.target.closest('[data-lane]'),inside=!!e.target.closest('#csTimelineScroll'),ruler=e.target.closest('#csRuler');return{requestedId:lane?.dataset.lane||'',start:inside?atPointer(e):time,side:lane?dropSide(lane,e.clientY):inside?'bottom':'auto',forceNew:inside&&!lane&&!ruler,append:false};}
 function isOurDrag(dt){return [...(dt?.types||[])].some(t=>['Files','application/x-fbtq-resource','application/x-fbtq-effect'].includes(t));}
 function clearDrop(){root.classList.remove('cs-drop-active');root.querySelectorAll('.cs-drop-target').forEach(el=>el.classList.remove('cs-drop-target','cs-drop-insert-top','cs-drop-insert-bottom'));q('#csDropHint').hidden=true;}
 q('#csMedia').ondragstart=e=>{const card=e.target.closest('[data-resource]'),preset=e.target.closest('[data-effect-preset]');if(card)e.dataTransfer.setData('application/x-fbtq-resource',card.dataset.resource);if(preset)e.dataTransfer.setData('application/x-fbtq-effect',preset.dataset.effectPreset);e.dataTransfer.effectAllowed='copy';};
 root.addEventListener('dragover',e=>{if(!isOurDrag(e.dataTransfer))return;e.preventDefault();if(busy||recording){e.dataTransfer.dropEffect='none';return;}e.dataTransfer.dropEffect='copy';root.classList.add('cs-drop-active');root.querySelectorAll('.cs-drop-target').forEach(el=>el.classList.remove('cs-drop-target'));const lane=e.target.closest('[data-lane]');if(lane){lane.classList.add('cs-drop-target');const side=dropSide(lane,e.clientY);if(side==='above')lane.classList.add('cs-drop-insert-top');if(side==='below')lane.classList.add('cs-drop-insert-bottom');}const types=[...e.dataTransfer.items||[]].filter(i=>i.kind==='file').map(i=>i.type.startsWith('audio/')?'âm thanh':i.type.startsWith('image/')?'ảnh':i.type.startsWith('video/')?'video':'file / preset');q('#csDropHint').textContent='Thả để thêm '+([...new Set(types)].join(', ')||'tư liệu / hiệu ứng')+' · Tự chọn lớp phù hợp';q('#csDropHint').hidden=false;});
 root.addEventListener('dragleave',e=>{if(!e.relatedTarget||!root.contains(e.relatedTarget))clearDrop();});
 root.addEventListener('drop',e=>{if(!isOurDrag(e.dataTransfer))return;e.preventDefault();e.stopPropagation();clearDrop();if(recording||busy){status('Chờ xử lý hiện tại hoàn tất rồi thả lại file.');return;}const options=dropInfo(e),files=[...e.dataTransfer.files],key=e.dataTransfer.getData('application/x-fbtq-resource'),fx=e.dataTransfer.getData('application/x-fbtq-effect');action(async(u,g)=>{if(files.length)return importFiles(files,options,u,g);stop();if(fx){const preset=effectPresets.find(p=>p.id===fx);if(!preset)throw Error('Hiệu ứng không hợp lệ.');insertEffect({effect:preset.id,name:preset.name,duration:3,strength:.5,opacity:1},options.requestedId,options.start,options.forceNew,options.side);}else{const r=resources.get(key);if(!r)throw Error('Tư liệu không tồn tại trong tài khoản hiện tại.');if(mode==='image'){addResource(key);return;}remember();const c=newClip(r,'',options.start);placeNew(c,{requestedId:options.requestedId,forceNew:options.forceNew,side:options.side});}render();await preview();status('Đã nhận diện tư liệu và đặt vào lớp tại vị trí thả.');});});
 // Dropping outside Studio must never navigate the application away from unsaved work.
 document.addEventListener('dragover',e=>{if(root.classList.contains('active')&&[...e.dataTransfer?.types||[]].includes('Files'))e.preventDefault();});document.addEventListener('drop',e=>{if(root.classList.contains('active')&&[...e.dataTransfer?.types||[]].includes('Files')&&!root.contains(e.target)){e.preventDefault();status('Thả file vào kho tư liệu, khung hình hoặc timeline của Studio.');}});
 function showShortcuts(){let dialog=q('#csShortcutDialog');if(!dialog){dialog=document.createElement('dialog');dialog.id='csShortcutDialog';dialog.setAttribute('aria-label','Phím tắt Studio');dialog.innerHTML='<div class="cs-shortcut-heading"><h2>Phím tắt Studio</h2><button type="button" id="csCloseShortcuts" aria-label="Đóng bảng phím tắt">×</button></div><p>Thao tác quen thuộc kiểu CapCut · Dùng ⌘ thay Ctrl trên macOS. Không kích hoạt khi đang nhập chữ hoặc chỉnh trường thông tin.</p><dl>'+shortcutList.map(([keys,label])=>'<div><dt><kbd>'+escape(keys)+'</kbd></dt><dd>'+escape(label)+'</dd></div>').join('')+'</dl><small>Phím tắt có thể khác giữa các phiên bản CapCut. Bảng này là cấu hình đang hoạt động trong Studio FBTQ.</small>';root.append(dialog);q('#csCloseShortcuts').onclick=()=>dialog.close();dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});}dialog.showModal();}
 async function runShortcut(name,u,g){const buttons={undo:'csUndo',redo:'csRedo',save:'csSave',import:'csUpload',export:'csExport',play:'csPlay',delete:'csDelete'};if(buttons[name]){q('#'+buttons[name]).click();return;}const c=current();if(mode==='image'&&c?.locked&&['cut','delete','trimLeft','trimRight','rippleDelete'].includes(name))return;if(name==='copy'||name==='cut'){if(!c)throw Error('Chọn một đoạn để sao chép.');clipboard={owner:u,mode,clip:structuredClone(c)};if(name==='cut'){stop();remember();setModel(model().filter(x=>x.id!==c.id));selected='';render();await preview();}status(name==='copy'?'Đã sao chép đoạn trong Studio.':'Đã cắt đoạn. Dán tại đầu phát bằng Ctrl/⌘+V.');return;}if(name==='paste'||name==='duplicate'){const source=name==='duplicate'?c:clipboard?.owner===u&&clipboard.mode===mode?clipboard.clip:null;if(!source)throw Error('Chưa có đoạn để dán hoặc nhân đôi trong dự án này.');if(source.mediaId&&!resources.has(source.mediaId))throw Error('Tư liệu nguồn không còn được nạp.');stop();remember();const next={...structuredClone(source),id:uid(),start:mode==='image'?0:name==='duplicate'?endOf(source):time};if(mode==='video'){const result=chooseAdaptiveTrack(tracks,clips,next,{requestedId:name==='paste'?target:source.trackId,side:'inside'},uid);tracks=result.tracks;next.trackId=result.track.id;target=next.trackId;}else{next.x+=.02;next.y+=.02;}if(mode==='image'&&c&&nameOfGroup(c)===nameOfGroup(next))imageLayers.splice(imageLayers.indexOf(c)+1,0,next);else{delete next.groups;model().push(next);}selected=next.id;render();await preview();return;}
  if(['split','splitAll','trimLeft','trimRight','rippleDelete'].includes(name)){if(mode!=='video')return;stop();if(name==='rippleDelete'){if(!c)return;remember();clips=rippleDelete(clips,c.id);selected='';}else if(name==='splitAll'){const ids=clips.filter(x=>time-x.start>=.1&&endOf(x)-time>=.1).map(x=>x.id);if(!ids.length)throw Error('Không có đoạn nào đủ khoảng cách để tách tại đầu phát.');remember();for(const id of ids)clips=splitAt(clips,id,time,uid());}else{if(!c)throw Error('Chọn đoạn cần cắt / tách.');const pieces=splitAt([c],c.id,time,uid());remember();if(name==='split')clips=splitAt(clips,c.id,time,uid());else{const kept=name==='trimLeft'?pieces[1]:pieces[0];kept.id=c.id;clips=clips.map(x=>x.id===c.id?kept:x);}}render();await preview();return;}
  if(['backFrame','forwardFrame','backSecond','forwardSecond','home','end'].includes(name)){stop();const step=name.endsWith('Second')?1:1/30;time=name==='home'?0:name==='end'?total():bounded(time+(name.startsWith('back')?-step:step),0,total());await preview();return;}if(name==='zoomIn'||name==='zoomOut'){zoomTo(bounded(zoom+(name==='zoomIn'?6:-6),6,100));return;}if(name==='selectTool'||name==='splitTool'||name==='panTool'){setTool(name==='splitTool'?'split':name==='panTool'?'pan':'select');return;}if(name==='escape'){selected='';setTool('select');root.classList.remove('cs-expanded');q('#csExpand').textContent='⛶ Mở rộng không gian';renderInspector();paint(ctx,true);}if(name==='help')showShortcuts();
 }
 document.addEventListener('keydown',e=>{if(e.target.closest?.('.cs-ai-panel')||!state.user?.uid||$('#app').classList.contains('hidden')||!root.classList.contains('active')||q('#csShortcutDialog')?.open||document.querySelector('[aria-modal="true"]')||e.target.closest?.('input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="textbox"]'))return;const name=shortcutAction(e);if(!name)return;if(recording||busy){if(['save','export','import','play','delete'].includes(name))e.preventDefault();return;}if(mode==='image'&&['play','split','splitAll','trimLeft','trimRight','rippleDelete','splitTool'].includes(name))return;e.preventDefault();if(['undo','redo','save','import','export','play','delete'].includes(name))runShortcut(name,who(),epoch).catch(err=>status(err.message,true));else action((u,g)=>runShortcut(name,u,g));});

 function zoomTo(value){const before=timelineView?.capture(),next=bounded(value,6,100),offset=zoomAnchor(scroll.scrollLeft,scroll.clientWidth,zoom,next);zoom=next;q('#csZoom').value=zoom;renderTimeline(false);timelineView?.scrollTo(offset,false);timelineView?.animate(before);}

 const nameOfGroup=layer=>layer.groups?.at(-1)?.id||'';
 function layerBlock(id){
  const direct=imageLayers.find(layer=>layer.id===id);
  if(direct)return {items:[direct],parent:nameOfGroup(direct),locked:direct.locked};
  const items=imageLayers.filter(layer=>layer.groups?.some(group=>group.id===id));
  if(!items.length)return null;
  const path=items[0].groups;
  const index=path.findIndex(group=>group.id===id);
  return {items,parent:path[index-1]?.id||'',locked:path[index].locked};
 }
 function moveImageLayer(id,toId,above){
  if(mode!=='image'||id===toId)return;
  const source=layerBlock(id),destination=layerBlock(toId);
  if(!source||!destination||source.locked||source.parent!==destination.parent)return;
  remember();
  const moving=new Set(source.items);
  imageLayers=imageLayers.filter(layer=>!moving.has(layer));
  const anchor=above?destination.items.at(-1):destination.items[0];
  imageLayers.splice(imageLayers.indexOf(anchor)+(above?1:0),0,...source.items);
  if(source.items[0].id===id)selected=id;
  render();paint(ctx,true);
 }
 function stepImageLayer(layer,offset){
  const parent=nameOfGroup(layer),depth=layer.groups?.length||0;
  const adjacent=imageLayers[imageLayers.indexOf(layer)+offset];
  if(!adjacent)return;
  const group=adjacent.groups?.[depth];
  const targetId=group&&(adjacent.groups?.[depth-1]?.id||'')===parent?group.id:adjacent.id;
  moveImageLayer(layer.id,targetId,offset>0);
 }
 function changeImageGroup(id,field){
  const entries=imageLayers.flatMap(layer=>layer.groups||[]).filter(group=>group.id===id);
  if(!entries.length)return;
  if(field==='hidden')remember();
  const value=!entries[0][field];
  for(const entry of entries)entry[field]=value;
  paint(ctx,true);
 }
 function imageChange(values){
  return action(async()=>{
   const c=current();
   if(mode!=='image'||!c||c.locked&&!Object.hasOwn(values,'locked'))return;
   if(values.fontFamily)await ensureStudioFont(values.fontFamily);
   remember();
   const ranges={fontSize:[0,2000],opacity:[0,1],x:[-2,4],y:[-2,4],rotation:[0,360]};
   const controls=['locked','flipX','color','fontFamily','bold','italic','underline','strike','textAlign','fit'];
   for(const [key,value] of Object.entries(values)){
    if(Object.hasOwn(ranges,key)&&Number.isFinite(value))c[key]=bounded(value,...ranges[key]);
    else if(key==='text')c.text=String(value).slice(0,10000);
    else if(controls.includes(key))c[key]=value;
    else applyLayerStyle(c,key,value);
   }
   render();await preview();
  });
 }
 function imageBackground(color){remember();const layer={id:uid(),type:'shape',shape:'rect',name:'Background',trackId:'image',start:0,duration:600,x:0,y:0,w:1,h:1,color,opacity:1,rotation:0,locked:true};imageLayers.unshift(layer);selected=layer.id;}
 function addDesignAsset(id){
  return action(async(u,g)=>{
   if(mode!=='image')return;
   const item=designAssets.find(asset=>asset.id===id);
   if(!item)return;
   const key='design-png:'+item.pack+':'+item.id;
   if(!resources.has(key)){
    const response=await fetch(designAssetUrl(item));
    if(!response.ok)throw Error('Không thể tải ảnh PNG. Hãy thử lại.');
    const blob=await response.blob();
    guard(u,g);
    await ingest(blob,item.name,u,g,key,'image');
   }
   const [width,height]=dimensions();
   const image=resources.get(key);
   const size=fit(image.width,image.height,width*.6,height*.6);
   addResource(key,{x:(1-size.w/width)/2,y:(1-size.h/height)/2,w:size.w/width,h:size.h/height});
   status('Đã chèn '+item.name+' thành một layer ảnh.');
  });
 }
 function imageAdd(kind){return action(async()=>{if(mode!=='image')return;if(kind.startsWith('herbal:')){const template=HERBAL_TEMPLATES.find(t=>t.id===kind.slice(7));if(!template)return;if(imageLayers.length&&!confirm('Ap dung mau moi? Hay luu thiet ke hien tai truoc neu can.'))return;await ensureProjectFonts(template.layers());remember();customFrame=[...template.size];q('#csRatio').value='custom';imageLayers=template.layers().map(layer=>({id:uid(),trackId:'image',start:0,duration:600,in:0,fit:'contain',name:layer.type==='text'?layer.text:layer.shape,...layer}));selected='';render();await preview();return;}if(kind.startsWith('template:')){const style=kind.split(':')[1];imageBackground(style==='poster'?'#151628':style==='quote'?'#f5ead8':'#713be2');addGenerated('text');Object.assign(current(),{text:style==='quote'?'Your inspiration starts here':'YOUR CREATIVE STORY',name:'Heading',x:.08,y:.18,w:.84,h:.4,fontSize:style==='quote'?68:88,fontFamily:style==='quote'?'Georgia':'Arial',color:style==='quote'?'#433322':'#ffffff',backgroundOn:false,textAlign:'center'});addGenerated('text');Object.assign(current(),{text:'FBTQ CREATIVE STUDIO',name:'Subtitle',x:.12,y:.7,w:.76,h:.15,fontSize:28,bold:false,backgroundOn:false,textAlign:'center',color:style==='quote'?'#73634f':'#e6dfff'});}else{const text=['heading','subtitle','body'].includes(kind);addGenerated(text?'text':'shape');if(text)Object.assign(current(),{name:kind,text:'Nhập nội dung của bạn',x:.1,y:.32,w:.8,h:.25,fontSize:kind==='heading'?80:kind==='subtitle'?48:30,backgroundOn:false,bold:kind!=='body',color:'#202536',fontFamily:'Arial'});else Object.assign(current(),{shape:kind,color:'#a984ef'});}render();await preview();});}
 function updateFrame(){action(async()=>{stop();customFrame=frameSize(q('#csFrameWidth').value,q('#csFrameHeight').value);q('#csRatio').value='custom';dirty=true;render();await preview();});}q('#csFrameWidth').onchange=updateFrame;q('#csFrameHeight').onchange=updateFrame;
 document.addEventListener('visibilitychange',()=>{if(document.hidden){if(recording){abort=true;status('Đã huỷ xuất vì tab bị ẩn. Giữ tab hiển thị khi xuất.');}stop();}});window.addEventListener('beforeunload',e=>{if(dirty||recording){e.preventDefault();e.returnValue='';}});document.addEventListener('fbtq:creative-open',()=>action(load));new MutationObserver(()=>{if(!root.classList.contains('active')){if(recording)abort=true;stop();}}).observe(root,{attributes:true,attributeFilter:['class']});new MutationObserver(()=>{if(owner&&state.user?.uid!==owner)reset();}).observe($('#app'),{attributes:true,attributeFilter:['class']});timelineView=createTimelineView({root,scroll,timeline:q('#csTimeline'),getZoom:()=>zoom,getTime:()=>time,getDuration:total,onSeek:value=>{if(recording)return;stop();time=value;preview().catch(e=>status(e.message,true));},onStop:stop,getTool:()=>tool,disabled:()=>busy||recording||mode!=='video'});editorChrome=initEditorChrome(root,{zoomBy:delta=>zoomTo(zoom+delta),onVisualAction:kind=>action(async()=>{const c=current();if(!c||['audio','effect'].includes(c.type))return;stop();remember();if(kind==='rotate')c.rotation=((c.rotation||0)+90)%360;else{c.fit=kind;c.x=0;c.y=0;c.w=1;c.h=1;}render();await preview();})});imageEditor=initImageEditor(root,{getState:()=>({mode,cloud:!!cloud,current:current(),layers:imageLayers,frame:dimensions()}),change:imageChange,addDesignAsset,moveLayer:(...args)=>action(()=>moveImageLayer(...args)),changeGroup:(...args)=>action(()=>changeImageGroup(...args)),add:imageAdd,background:color=>action(async()=>{if(mode!=='image')return;imageBackground(color);render();await preview();}),replaceImage:file=>action(async(u,g)=>{const c=current();if(mode!=='image'||c?.type!=='image'||c.locked)return;const id=c.id,key=await ingest(file,file.name,u,g);guard(u,g);if(current()?.id!==id)return;remember();Object.assign(c,{mediaId:key,name:file.name});render();await preview();})});workspaceResize=initWorkspaceResize(root,{disabled:()=>busy||recording});studioAI=initStudioAI(root,{getState:()=>({uid:state.user?.uid||'',mode,current:current(),clips,tracks,resources,time,zoom,disabled:busy||recording}),call:(name,data)=>{if(!aiCall)throw Error('Studio AI chua ket noi.');return aiCall(name,data);},seek:value=>{if(recording)return;stop();time=bounded(value,0,total());preview().catch(e=>status(e.message,true));},attachTranscript:(source,transcript)=>action(async()=>{const c=clips.find(x=>x.id===source.id);if(mode!=='video'||!c||c.mediaId!==source.mediaId||c.in!==source.in||c.duration!==source.duration)throw Error('Doan da thay doi. Hay phan tich lai.');remember();c.aiTranscript=transcript;render();await preview();},true),applyCut:plan=>action(async()=>{if(mode!=='video'||JSON.stringify(clips)!==plan.signature)throw Error('Timeline da thay doi. Tao lai ban xem truoc cat.');const c=clips.find(x=>x.id===plan.clipId);if(!c||c.locked)throw Error('Chon doan hop le va mo khoa truoc.');if(plan.kind==='silence'&&clips.some(x=>x.locked&&plan.ranges.some(r=>r.start<x.start+x.duration&&r.end>x.start)))throw Error('Co lop dang khoa nam trong khoang cat. Mo khoa truoc khi ap dung.');stop();remember();clips=plan.kind==='silence'?rippleRemove(clips,plan.ranges,uid):splitDialogue(clips,c.id,uid);selected=clips.find(x=>x.id===c.id)?.id||'';time=Math.min(time,total());render();await preview();},true),splitMoment:plan=>action(async()=>{if(mode!=='video'||JSON.stringify(clips)!==plan.signature)throw Error('Timeline đã thay đổi. Hãy tạo lại đề xuất cắt.');const next=splitHighlightClips(clips,plan.clipId,plan.moment,uid);stop();remember();clips=next.clips;selected=next.selectedId;time=current()?.start||0;render();await preview();},true),assembleTimeline:plan=>action(async()=>{if(mode!=='video'||state.user?.uid!==plan.ownerUid||JSON.stringify({clips,tracks})!==plan.signature)throw Error('Timeline đã thay đổi. Mở lại bản xem trước ghép để cập nhật.');const resource=resources.get(plan.mediaId);if(!resource||resource.type!=='video'||resource.duration!==plan.sourceDuration)throw Error('Video nguồn đã thay đổi. Phân tích lại trước khi ghép.');const next=assembleHighlights({clips,tracks,mediaId:plan.mediaId,sourceDuration:resource.duration,templateId:plan.templateId,moments:plan.moments,keepLayers:plan.keepLayers,newId:uid});stop();remember();clips=next.clips;tracks=next.tracks;selected=next.selectedId;target=next.trackId;time=0;render();zoomTo((scroll.clientWidth-80)/Math.max(next.duration,1));timelineView?.scrollTo(0,false);await preview();status('Đã tự cắt & ghép '+next.segments.length+' đoạn thành timeline '+next.duration.toFixed(1)+' giây. Dùng Hoàn tác để khôi phục.');showToast?.('Đã tạo timeline từ '+next.segments.length+' đoạn AI.');},true),addImage:blob=>action(async(u,g)=>{if(mode!=='image')throw Error('Chuyen sang tab hinh anh de them anh AI.');const key=uid(),name='AI-'+new Date().toISOString().replace(/[:.]/g,'-')+(blob.type==='image/png'?'.png':'.jpg');await ingest(blob,name,u,g,key,'image');guard(u,g);await storeAsset({key,uid:u,name,blob,createdAt:new Date().toISOString()},u,g);guard(u,g);addResource(key);},true)});freeResources=initFreeResources(root,{showToast,addAudio:item=>action(async(u,g)=>{if(mode!=='video')throw Error('Chon tab video de them am thanh.');const response=await fetch(new URL('./assets/studio-free/audio/'+item.file,import.meta.url));if(!response.ok)throw Error('Khong tai duoc file am thanh.');const blob=await response.blob();guard(u,g);if(blob.size>20*1024*1024)throw Error('File am thanh qua lon.');const file=new File([blob],item.name+(item.file.endsWith('.ogg')?'.ogg':'.wav'),{type:item.file.endsWith('.ogg')?'audio/ogg':'audio/wav'});const key=await ingest(file,file.name,u,g,'free-'+item.id,'audio');guard(u,g);addResource(key);if(current())current().volume=item.category==='music'?.25:.7;render();await preview();},true)});reset();
 return {load:()=>action(load),getSnapshot:()=>structuredClone({owner,mode,tracks,clips,imageLayers,time,frame:dimensions(),zoom,scrollLeft:scroll.scrollLeft}),reset};
}
