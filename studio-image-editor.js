import {designAssets,designSources,designAssetUrl,designLicenseUrl,designOriginalUrl} from './studio-design-catalog.js?v=20261201-design-png';
import {HERBAL_TEMPLATES,BOTANICAL_ELEMENTS} from './studio-free-catalog.js?v=20261109-free-resources';
import {STUDIO_FONT_FAMILIES} from './studio-fonts.js?v=20261109-free-resources';
import {botanicalPath} from './studio-botanical-render.js?v=20261109-free-resources';
import {imageAdjustments, layerBlendModes, layerStyleDefaults, layerStyles, strokePositions} from './studio-layer-styles.js?v=20261201-psd';
const botanicalThumbs=new Map();
function botanicalThumb(id){if(!botanicalThumbs.has(id)){const c=document.createElement('canvas');c.width=120;c.height=100;const ctx=c.getContext('2d');ctx.translate(60,50);botanicalPath(ctx,id,90,75,'#739567');botanicalThumbs.set(id,c.toDataURL('image/png'));}return botanicalThumbs.get(id);}
import {editorIcon} from './studio-editor-chrome.js?v=20261201-design-png';
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function initImageEditor(root,{getState,change,add,background,replaceImage,moveLayer,changeGroup,addDesignAsset}){
 const q=s=>root.querySelector(s),workspace=q('.cs-workspace'),library=q('.cs-library'),stage=q('#csStage');let section='uploads',zoom=100,lastSelection='',lastMode='',search='';
 const icon=(name,label)=>`<span>${editorIcon(name)}</span><small>${label}</small>`;
 const nav=document.createElement('nav');nav.className='ci-nav';nav.setAttribute('aria-label','Danh mục thiết kế');nav.innerHTML=[['templates','grid','Mẫu'],['elements','plus','Thành phần'],['design','image','Kho PNG'],['text','text','Văn bản'],['uploads','upload','Tải lên'],['projects','folder','Dự án'],['background','crop','Nền'],['layers','layers','Lớp']].map(([id,i,label])=>`<button type="button" data-ci-section="${id}" aria-label="${label}" title="${label}">${icon(i,label)}</button>`).join('');workspace.prepend(nav);
 let designCategory='all',designSearch='';
 const panel=document.createElement('div');panel.className='ci-panel';library.prepend(panel);
 const toolbar=document.createElement('div');toolbar.className='ci-contextbar';toolbar.setAttribute('aria-label','Công cụ thiết kế');q('.cs-stage-column').prepend(toolbar);
 const quick=document.createElement('div');quick.className='ci-quick';quick.innerHTML='<button type="button" data-ci-action="lock" title="Khoá / mở khoá lớp" aria-label="Khoá / mở khoá lớp">'+editorIcon('panel')+'</button><button type="button" data-ci-action="duplicate" title="Nhân đôi" aria-label="Nhân đôi">'+editorIcon('duplicate')+'</button><button type="button" data-ci-action="delete" title="Xoá" aria-label="Xoá">'+editorIcon('trash')+'</button>';stage.append(quick);
 const footer=document.createElement('div');footer.className='ci-footer';footer.innerHTML='<span>Thiết kế một trang</span><div><label>Thu phóng <input id="ciZoom" type="range" min="25" max="200" step="5" value="100"></label><output id="ciZoomValue">100%</output><button type="button" data-ci-action="fit" title="Vừa không gian">'+editorIcon('fit')+'</button><button type="button" data-ci-action="expand" title="Mở rộng không gian">'+editorIcon('fullscreen')+'</button></div>';workspace.append(footer);
 const replacement=document.createElement('input');replacement.type='file';replacement.accept='image/png,image/jpeg,image/webp';replacement.hidden=true;replacement.id='ciReplaceFile';root.append(replacement);replacement.onchange=()=>{const file=replacement.files[0];replacement.value='';if(file)replaceImage(file);};
 const button=(action,label,content=label)=>`<button type="button" data-ci-action="${action}" title="${label}" aria-label="${label}">${content}</button>`;
 const select=(key,values,value)=>`<select data-ci-prop="${key}" aria-label="${key==='fontFamily'?'Phông chữ':'Căn chữ'}">${values.map(([id,label])=>`<option value="${id}" ${value===id?'selected':''}>${label}</option>`).join('')}</select>`;
 function renderToolbar(c){
  if(!c){toolbar.innerHTML='<span class="ci-context-empty">Chọn đối tượng để chỉnh sửa</span>'+button('undo','Hoàn tác',editorIcon('undo'))+button('redo','Làm lại',editorIcon('redo'));quick.hidden=true;return;}
  quick.hidden=false;
  const text=c.type==='text',shape=c.type==='shape',image=c.type==='image';
  let html=text?select('fontFamily',STUDIO_FONT_FAMILIES.map(x=>[x,x]),c.fontFamily||'Arial')+`<label class="ci-font-size"><input data-ci-prop="fontSize" type="number" min="1" max="2000" step="1" aria-label="Cỡ chữ" value="${Math.round((c.fontSize||56)*getState().frame[0]/1280)}"></label>`:'';
  if(text||shape)html+=`<label class="ci-color" title="Màu sắc"><input data-ci-prop="color" type="color" value="${esc(c.color||'#ffffff')}" aria-label="Màu sắc"></label>`;
  if(text){html+=['bold','italic','underline','strike'].map((k,i)=>`<button type="button" data-ci-toggle="${k}" aria-label="${['In đậm','In nghiêng','Gạch chân','Gạch ngang'][i]}" title="${['In đậm','In nghiêng','Gạch chân','Gạch ngang'][i]}" aria-pressed="${k==='bold'?c.bold!==false:!!c[k]}"><${i===0?'b':i===1?'i':i===2?'u':'s'}>${['B','I','U','S'][i]}</${i===0?'b':i===1?'i':i===2?'u':'s'}></button>`).join('');html+=select('textAlign',[['left','Trái'],['center','Giữa'],['right','Phải']],c.textAlign||'left');}
  if(image)html+=button('replace','Thay thế')+button('flip','Lật ảnh')+button('contain','Vừa khung')+button('cover','Lấp đầy');
  html+=`<label class="ci-opacity" title="Độ trong suốt">${editorIcon('eye')}<input data-ci-prop="opacity" type="range" min="0" max="1" step=".05" value="${c.opacity??1}" aria-label="Độ đậm"></label>`+button('rotate','Xoay 90',editorIcon('rotate'))+button('effects','Hiệu ứng')+button('position','Vị trí')+button('layers','Lớp',editorIcon('layers'));
  html+=button('undo','Hoàn tác',editorIcon('undo'))+button('redo','Làm lại',editorIcon('redo'));toolbar.innerHTML=html;toolbar.dataset.locked=String(!!c.locked);const lock=quick.querySelector('[data-ci-action="lock"]');lock.setAttribute('aria-pressed',String(!!c.locked));lock.innerHTML=editorIcon(c.locked?'lock':'unlock');
 }
 function renderPanel(){const st=getState();nav.querySelectorAll('[data-ci-section]').forEach(b=>{b.classList.toggle('selected',b.dataset.ciSection===section);b.setAttribute('aria-pressed',String(b.dataset.ciSection===section));});root.dataset.imageSection=section;
  let html='';
  if(section==='text')html='<h3>Văn bản</h3><p>Thêm chữ và chỉnh trực tiếp trên thanh công cụ.</p><button type="button" data-ci-add="heading" class="ci-primary">＋ Thêm tiêu đề</button><button type="button" data-ci-add="subtitle">Thêm tiêu đề phụ</button><button type="button" data-ci-add="body">Thêm nội dung văn bản</button><label>Nội dung<textarea id="ciText" rows="5" placeholder="Chọn lớp chữ để nhập nội dung">'+esc(st.current?.type==='text'?st.current.text:'')+'</textarea></label>';
  if(section==='elements')html='<h3>Thành phần</h3><p>Hình dạng có thể đổi màu, kéo và thay đổi kích thước.</p><div class="ci-shapes">'+['rect','roundrect','ellipse','triangle'].map((shape,i)=>`<button type="button" data-ci-add="${shape}" title="${['Hình chữ nhật','Bo góc','Hình tròn','Tam giác'][i]}"><span class="ci-shape-${shape}"></span><small>${['Chữ nhật','Bo góc','Hình tròn','Tam giác'][i]}</small></button>`).join('')+'</div>';
  if(section==='elements')html+='<h3 class="ci-subheading">'+String.fromCodePoint(0x110,0xF4,0x6E,0x67,0x20,0x79)+' / Botanical</h3><div class="ci-shapes">'+BOTANICAL_ELEMENTS.map(el=>'<button type="button" data-ci-add="'+el.id+'"><img src="'+botanicalThumb(el.id)+'" alt=""><small>'+esc(el.name)+'</small></button>').join('')+'</div>';
  if(section==='background')html='<h3>Nền thiết kế</h3><p>Thêm một lớp nền vào dưới cùng.</p><div class="ci-swatches">'+['#ffffff','#000000','#eef2f7','#19264a','#6439ef','#1b93ad','#ffe4bc','#f8dfe7'].map(color=>`<button type="button" data-ci-background="${color}" style="background:${color}" aria-label="Nền ${color}"></button>`).join('')+'</div><label>Màu tuỳ chọn<input id="ciBackgroundColor" type="color" value="#ffffff"></label>';
  if(section==='templates')html='<h3>Mẫu bố cục</h3><p>Thêm bố cục vào thiết kế hiện tại, giữ các lớp để chỉnh tiếp.</p>'+[['poster','Poster','Tiêu đề lớn · nền tối'],['quote','Trích dẫn','Chữ serif · nền sáng'],['social','Bài đăng','Màu nổi bật · hình khối']].map(([id,name,sub])=>`<button type="button" class="ci-template ci-template-${id}" data-ci-template="${id}"><b>${name}</b><small>${sub}</small></button>`).join('');
  if(section==='templates')html+='<h3 class="ci-subheading">Social '+String.fromCodePoint(0x110,0xF4,0x6E,0x67,0x20,0x79)+'</h3><p>FBTQ Free Collection</p>'+HERBAL_TEMPLATES.map(t=>'<button type="button" class="ci-herbal-template" data-ci-template="herbal:'+t.id+'" style="--template-bg:'+t.bg+';--template-color:'+t.color+'"><span class="ci-template-preview"><i></i><b>'+esc(t.tag)+'</b></span><strong>'+esc(t.name)+'</strong><small>'+t.format+' px</small></button>').join('');
  if(section==='projects')html='<h3>Dự án đã lưu</h3><p>'+ (st.cloud?'Dự án Firebase theo tài khoản. Bản cũ trên máy có thể đồng bộ từ thanh công cụ.':'Lưu riêng theo tài khoản trên trình duyệt này.') +'</p>'+button('save','Lưu thiết kế',editorIcon('duplicate')+' Lưu thiết kế')+`<div class="ci-project-list">${[...q('#csProjects').options].filter(o=>o.value).map(o=>`<button type="button" data-ci-project="${esc(o.value)}">${editorIcon('layers')}<span>${esc(o.textContent)}</span></button>`).join('')||'<p>Chưa có thiết kế đã lưu.</p>'}</div>`;
  if(section==='design'){
   if(panel.querySelector('#ciDesignSearch'))return;
   html=designPanel();
  }
  if(section==='layers')html=layerPanel(st);
  if(section==='uploads')html='<h3>Tải lên</h3><p>Mở một file PSD RGB 8 bit để chỉnh riêng từng layer.</p><label class="ci-search-label">Tìm tư liệu<input id="ciSearch" type="search" value="'+esc(search)+'" placeholder="Tìm theo tên tư liệu"></label>';
  if(section==='effects')html=effectsPanel(st.current);
  panel.innerHTML=html;filterLibrary();
 }
 const categories=[['all','Tất cả'],['2d','Minh họa 2D'],['poster','Poster'],['banner','Banner']];
 const normalize=value=>value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu,'').replaceAll('đ','d');
 function designCards(){
  const term=normalize(designSearch.trim());
  const visible=designAssets.filter(item=>(designCategory==='all'||item.category===designCategory)&&
   normalize(item.name+' '+designSources[item.pack].name+' '+item.sourcePath).includes(term));
  if(!visible.length)return '<p>Không tìm thấy ảnh phù hợp.</p>';
  return visible.map(item=>`<article class="ci-design-card">
   <button type="button" data-ci-design="${esc(item.id)}" aria-label="Chèn ${esc(item.name)}" title="Chèn ${esc(item.name)}">
    <span class="ci-design-thumb"><img src="${esc(designAssetUrl(item))}" alt="" loading="lazy" decoding="async"></span>
    <strong>${esc(item.name)}</strong>
   </button>
   <a href="${esc(designOriginalUrl(item))}" target="_blank" rel="noopener noreferrer" aria-label="Ảnh gốc trên GitHub · ${esc(item.name)}">Ảnh gốc ↗</a>
  </article>`).join('');
 }
 function designPanel(){
  const filters=categories.map(([id,label])=>`<button type="button" data-ci-design-filter="${id}" aria-pressed="${designCategory===id}">${label}</button>`).join('');
  const sources=Object.entries(designSources).map(([key,source])=>`<li><a href="${source.url}" target="_blank" rel="noopener noreferrer">${source.name} ↗</a> · <a href="${designLicenseUrl(key)}" target="_blank" rel="noopener noreferrer">${source.license}</a></li>`).join('');
  return `<h3>Kho PNG GitHub</h3>
   <p>Chọn ảnh để chèn thành một layer riêng.</p>
   <label>Tìm ảnh<input id="ciDesignSearch" type="search" value="${esc(designSearch)}" placeholder="Ví dụ: cây, công nghệ"></label>
   <div class="ci-design-filters" role="group" aria-label="Loại tài nguyên">${filters}</div>
   <div class="ci-design-grid" id="ciDesignGrid" aria-live="polite">${designCards()}</div>
   <details class="ci-design-sources"><summary>Nguồn &amp; giấy phép</summary><ul>${sources}</ul></details>`;
 }
 function layerPanel(st){
  const seen=new Set(), rows=[];
  for(const layer of [...st.layers].reverse()){
   const groups=layer.groups||[];
   let collapsed=false;
   for(const [depth,group] of groups.entries()){
    if(!seen.has(group.id)){
     rows.push(`<div class="ci-layer-group" data-ci-layer="${esc(group.id)}" data-ci-parent="${esc(groups[depth-1]?.id||'')}" draggable="${!group.locked}" style="--layer-depth:${depth}"><button type="button" data-ci-group="${esc(group.id)}" aria-expanded="${!group.collapsed}"><span>${group.collapsed?'▸':'▾'} ${esc(group.name)}</span></button><button type="button" data-ci-group-visibility="${esc(group.id)}" aria-label="${group.hidden?'Hiện nhóm':'Ẩn nhóm'}">${editorIcon(group.hidden?'eyeOff':'eye')}</button></div>`);
     seen.add(group.id);
    }
    if(group.collapsed){collapsed=true;break;}
   }
   if(collapsed)continue;
   const fx=layerStyles.some(([key])=>layer[key]);
   const label=layer.type==='text'?'Chữ':layer.type==='image'?'Ảnh':'Hình dạng';
   rows.push(`<div data-ci-layer="${esc(layer.id)}" data-ci-parent="${esc(groups.at(-1)?.id||'')}" draggable="${!layer.locked}" class="${layer.id===st.current?.id?'selected':''}" style="--layer-depth:${groups.length}"><button type="button" data-pick="${esc(layer.id)}"><span>${esc(layer.name||layer.type)}</span><small>${layer.locked?'Khoá · ':''}${label}${fx?' · fx':''}</small></button><button type="button" data-layer-visibility="${esc(layer.id)}" aria-label="${layer.hidden?'Hiện layer':'Ẩn layer'}">${editorIcon(layer.hidden?'eyeOff':'eye')}</button></div>`);
  }
  return '<h3>Vị trí & lớp</h3><p>Kéo hoặc dùng nút lên/xuống để đổi thứ tự trong cùng nhóm.</p><div class="ci-position-actions">'+button('front','Đưa lên')+button('back','Đưa xuống')+button('center','Căn giữa')+button('lock','Khoá / mở khoá')+'</div><div class="ci-layer-list">'+(rows.join('')||'<p>Chưa có layer.</p>')+'</div>';
 }
 function effectsPanel(layer){
  if(!layer)return '<h3>Hiệu ứng layer</h3><p>Chọn một layer để thêm hiệu ứng.</p>';
  const state={...layerStyleDefaults,...layer};
  const disabled=layer.locked?' disabled':'';
  const options=(key,label,values)=>`<label>${label}<select data-ci-prop="${key}"${disabled}>${Object.entries(values).map(([value,title])=>`<option value="${value}" ${value===state[key]?'selected':''}>${title}</option>`).join('')}</select></label>`;
  const slider=([key,label,min,max,step])=>`<label><span>${label} <output>${Math.round(state[key]*100)/100}</output></span><input data-ci-prop="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${state[key]}"${disabled}></label>`;
  return '<h3>Hiệu ứng layer</h3>'+options('blendMode','Chế độ hòa trộn',layerBlendModes)+
   layerStyles.map(([key,label,,ranges])=>`<fieldset class="ci-layer-style"><legend><label><input data-ci-prop="${key}" type="checkbox" ${state[key]?'checked':''}${disabled}> ${label}</label></legend>${state[key]?`<label>Màu<input type="color" data-ci-prop="${key}Color" value="${esc(state[key+'Color'])}"${disabled}></label>${ranges.map(slider).join('')}${key==='stroke'?options('strokePosition','Vị trí viền',strokePositions):''}`:''}</fieldset>`).join('')+
   (layer.type==='image'?'<h3 class="ci-subheading">Điều chỉnh ảnh</h3>'+imageAdjustments.map(slider).join(''):'');
 }
 let dragging=null;
 function clearLayerDrag(){dragging=null;panel.querySelectorAll('.ci-layer-drop').forEach(row=>row.classList.remove('ci-layer-drop'));}
 panel.addEventListener('dragstart',e=>{
  const row=e.target.closest('[data-ci-layer][draggable="true"]');
  if(!row)return;
  dragging={id:row.dataset.ciLayer,parent:row.dataset.ciParent};
  e.dataTransfer.setData('application/x-fbtq-image-layer',dragging.id);
  e.dataTransfer.effectAllowed='move';
 });
 panel.addEventListener('dragover',e=>{
  const row=e.target.closest('[data-ci-layer]');
  if(!dragging||!row||row.dataset.ciParent!==dragging.parent)return;
  e.preventDefault();e.dataTransfer.dropEffect='move';
  panel.querySelector('.ci-layer-drop')?.classList.remove('ci-layer-drop');
  row.classList.add('ci-layer-drop');
 });
 panel.addEventListener('drop',e=>{
  const row=e.target.closest('[data-ci-layer]');
  if(!dragging)return;
  const from=dragging;
  clearLayerDrag();
  if(!row||row.dataset.ciParent!==from.parent)return;
  e.preventDefault();
  const box=row.getBoundingClientRect();
  moveLayer(from.id,row.dataset.ciLayer,e.clientY<box.top+box.height/2);
 });
 panel.addEventListener('dragend',clearLayerDrag);
 function filterLibrary(){q('#csMedia').querySelectorAll('[data-resource]').forEach(el=>{el.hidden=!!search&&!el.textContent.toLocaleLowerCase('vi').includes(search.toLocaleLowerCase('vi'));});}
 function showSection(next){section=next;root.classList.remove('cs-library-collapsed');q('#csToggleLibrary').setAttribute('aria-expanded','true');renderPanel();}
 root.addEventListener('click',e=>{if(root.dataset.mode!=='image')return;const b=e.target.closest('button');if(!b)return;
  if(b.dataset.ciGroup){changeGroup(b.dataset.ciGroup,'collapsed');return;}
  if(b.dataset.ciGroupVisibility){changeGroup(b.dataset.ciGroupVisibility,'hidden');return;}
  if(b.dataset.ciSection){showSection(b.dataset.ciSection);return;}
  if(b.dataset.ciDesignFilter){
   designCategory=b.dataset.ciDesignFilter;
   panel.querySelectorAll('[data-ci-design-filter]').forEach(filter=>filter.setAttribute('aria-pressed',String(filter===b)));
   q('#ciDesignGrid').innerHTML=designCards();
   return;
  }
  if(b.dataset.ciDesign){
   b.disabled=true;
   addDesignAsset(b.dataset.ciDesign).finally(()=>{b.disabled=false;});
   return;
  }
  if(b.dataset.ciAdd){add(b.dataset.ciAdd);return;}
  if(b.dataset.ciTemplate){add(b.dataset.ciTemplate.startsWith('herbal:')?b.dataset.ciTemplate:'template:'+b.dataset.ciTemplate);return;}
  if(b.dataset.ciBackground){background(b.dataset.ciBackground);return;}
  if(b.dataset.ciToggle){const c=getState().current;if(c)change({[b.dataset.ciToggle]:b.dataset.ciToggle==='bold'?c.bold===false:!c[b.dataset.ciToggle]});return;}
  if(b.dataset.ciProject){q('#csProjects').value=b.dataset.ciProject;q('#csProjects').dispatchEvent(new Event('change',{bubbles:true}));return;}
  const a=b.dataset.ciAction;if(!a)return;const c=getState().current;
  const proxy={undo:'csUndo',redo:'csRedo',save:'csSave',duplicate:'csDuplicate',delete:'csDelete',front:'csForward',back:'csBackward',expand:'csExpand'};if(proxy[a]){q('#'+proxy[a]).click();return;}
  if(a==='position'){root.classList.toggle('ci-inspector-open');return;}if(a==='layers'||a==='effects'){showSection(a);return;}if(a==='replace'){if(c&&!c.locked)replacement.click();return;}
  if(a==='fit'){zoom=100;q('#ciZoom').value=100;resize();return;}if(!c)return;
  if(a==='lock')change({locked:!c.locked});if(a==='rotate')change({rotation:((c.rotation||0)+90)%360});if(a==='flip')change({flipX:!c.flipX});if(a==='center')change({x:(1-c.w)/2,y:(1-c.h)/2});if(a==='contain'||a==='cover')change({fit:a});
 });
 root.addEventListener('change',e=>{if(root.dataset.mode!=='image')return;const el=e.target;if(el.dataset.ciProp){let value=el.type==='checkbox'?el.checked:el.type==='color'||el.tagName==='SELECT'?el.value:Number(el.value);if(el.dataset.ciProp==='fontSize')value=value*1280/getState().frame[0];change({[el.dataset.ciProp]:value});}else if(el.id==='ciText')change({text:el.value});else if(el.id==='ciBackgroundColor')background(el.value);});
 root.addEventListener('input',e=>{if(e.target.id==='ciDesignSearch'){designSearch=e.target.value;q('#ciDesignGrid').innerHTML=designCards();}if(e.target.id==='ciSearch'){search=e.target.value;filterLibrary();}if(e.target.id==='ciZoom'){zoom=Number(e.target.value);resize();}});
 function resize(){if(getState().mode!=='image'){q('#csCanvas').style.width='';q('#csCanvas').style.height='';return;}const [w,h]=getState().frame,scale=Math.max(.05,Math.min((stage.clientWidth-64)/w,(stage.clientHeight-72)/h))*zoom/100;const canvas=q('#csCanvas');canvas.style.width=Math.round(w*scale)+'px';canvas.style.height=Math.round(h*scale)+'px';q('#ciZoomValue').value=zoom+'%';}
 function sync(){const st=getState(),image=st.mode==='image';if(lastMode!==st.mode){lastMode=st.mode;lastSelection='';zoom=100;q('#ciZoom').value=100;if(image)root.classList.remove('cs-library-collapsed');}if(!image){resize();return;}if(lastSelection!==st.current?.id){lastSelection=st.current?.id||'';if(st.current?.type==='text'&&section!=='design')section='text';}renderToolbar(st.current);renderPanel();resize();}
 new ResizeObserver(resize).observe(stage);
 return {sync,resize,showLayers(){showSection('layers');},editText(){showSection('text');q('#ciText')?.focus();},reset(){search='';designCategory='all';designSearch='';lastSelection='';section='uploads';zoom=100;root.classList.remove('ci-inspector-open');sync();}};
}
