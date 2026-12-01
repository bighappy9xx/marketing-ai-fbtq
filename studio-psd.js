import './vendor/ag-psd/ag-psd-34.2.3.js';
import {layerBlendModes, layerStyleDefaults} from './studio-layer-styles.js';

const limit = (value, min, max) => Math.max(min, Math.min(max, value));
const pixels = (value, max) => limit(Number(value?.value) || 0, 0, max);
const opacity = value => limit(value ?? 1, 0, 1);
const first = values => values?.find(value => value.enabled !== false);
const isEnabled = value => Array.isArray(value) ? !!first(value) : !!value && value.enabled !== false;
const blend = value => value === 'linear dodge' ? 'lighter' : value === 'normal' ? 'source-over' : value?.replaceAll(' ', '-');

function colorHex(color, fallback) {
 if (!color) return fallback;
 const channels = 'r' in color ? [color.r, color.g, color.b] :
  'fr' in color ? [color.fr * 255, color.fg * 255, color.fb * 255] : [];
 return channels.length ? '#' + channels.map(n => Math.round(limit(n, 0, 255)).toString(16).padStart(2, '0')).join('') : fallback;
}

function readStyles(effects, globalAngle, warnings) {
 if (!effects || effects.disabled) return {};
 const result = {};
 const scale = effects.scale ?? 1;
 const size = (value, max) => limit(pixels(value, max * 10) * scale, 0, max);
 const shadow = first(effects.dropShadow);
 if (shadow) {
  result.shadow = true;
  result.shadowColor = colorHex(shadow.color, layerStyleDefaults.shadowColor);
  result.shadowOpacity = opacity(shadow.opacity);
  result.shadowBlur = size(shadow.size, 150);
  result.shadowDistance = size(shadow.distance, 150);
  result.shadowAngle = ((shadow.useGlobalLight ? globalAngle : shadow.angle) ?? 120) % 360;
 }
 const glow = effects.outerGlow;
 if (isEnabled(glow)) {
  result.glow = true;
  result.glowColor = colorHex(glow.color, layerStyleDefaults.glowColor);
  result.glowOpacity = opacity(glow.opacity);
  result.glowSize = size(glow.size, 150);
  if (glow.gradient) warnings.add('chuyển sắc của hào quang');
 }
 const stroke = first(effects.stroke);
 if (stroke?.color && (!stroke.fillType || stroke.fillType === 'color')) {
  result.stroke = true;
  result.strokeColor = colorHex(stroke.color, layerStyleDefaults.strokeColor);
  result.strokeOpacity = opacity(stroke.opacity);
  result.strokeSize = size(stroke.size, 64);
  result.strokePosition = stroke.position || 'outside';
 } else if (stroke) warnings.add('viền chuyển sắc hoặc họa tiết');
 const overlay = first(effects.solidFill);
 if (overlay?.color) {
  result.overlay = true;
  result.overlayColor = colorHex(overlay.color, layerStyleDefaults.overlayColor);
  result.overlayOpacity = opacity(overlay.opacity);
 }
 if (['bevel', 'satin', 'gradientOverlay', 'patternOverlay', 'innerShadow', 'innerGlow'].some(key => isEnabled(effects[key]))) {
  warnings.add('hiệu ứng layer nâng cao');
 }
 if (['dropShadow', 'solidFill', 'stroke'].some(key => effects[key]?.filter(isEnabled).length > 1)) {
  warnings.add('nhiều hiệu ứng cùng loại trên một layer');
 }
 return result;
}

const toBlob = canvas => new Promise((resolve, reject) => canvas.toBlob(result => {
 if (result) resolve(result);
 else reject(Error('Không thể chuyển layer PSD thành ảnh.'));
}, 'image/png'));

function applyMask(layer, source) {
 const mask = layer.mask;
 if (!mask?.canvas || mask.disabled) return;
 const alpha = mask.canvas.getContext('2d').getImageData(0, 0, mask.canvas.width, mask.canvas.height);
 const density = mask.userMaskDensity ?? 1;
 for (let i = 0; i < alpha.data.length; i += 4) alpha.data[i + 3] = 255 - (255 - alpha.data[i]) * density;
 const matte = document.createElement('canvas');
 matte.width = source.width;
 matte.height = source.height;
 const ctx = matte.getContext('2d');
 ctx.fillStyle = 'rgba(0,0,0,' + (1 - (1 - (mask.defaultColor ?? 0) / 255) * density) + ')';
 ctx.fillRect(0, 0, matte.width, matte.height);
 ctx.putImageData(alpha, (mask.left ?? 0) - (mask.positionRelativeToLayer ? 0 : layer.left ?? 0),
  (mask.top ?? 0) - (mask.positionRelativeToLayer ? 0 : layer.top ?? 0));
 const target = source.getContext('2d');
 target.globalCompositeOperation = 'destination-in';
 target.drawImage(matte, 0, 0);
 target.globalCompositeOperation = 'source-over';
}

export async function readStudioPsd(file) {
 if (file.size > 60 * 1024 * 1024) throw Error('File PSD tối đa 60 MB.');
 const buffer = await file.arrayBuffer();
 const view = new DataView(buffer);
 if (view.byteLength < 26 || view.getUint32(0) !== 0x38425053 || view.getUint16(4) !== 1) {
  throw Error('File không phải PSD hợp lệ hoặc là PSB.');
 }
 const height = view.getUint32(14);
 const width = view.getUint32(18);
 if (!width || !height || width > 3840 || height > 3840) throw Error('Kích thước PSD tối đa 3840 × 3840 px.');
 if (view.getUint16(22) !== 8 || view.getUint16(24) !== 3) {
  throw Error('Hãy lưu PSD ở chế độ RGB, 8 bit/kênh rồi nhập lại.');
 }
 const read = globalThis.agPsd.readPsd;
 const metadata = read(buffer, {skipLayerImageData: true, skipCompositeImageData: true, skipThumbnail: true, skipLinkedFilesData: true});
 let totalPixels = 0;
 let count = 0;
 function preflight(children, depth) {
  if (depth > 10) throw Error('PSD hỗ trợ tối đa 10 cấp nhóm layer.');
  for (const layer of children || []) {
   count++;
   for (const area of [layer, layer.mask, layer.realMask]) {
    if (!area) continue;
    const w = (area.right ?? 0) - (area.left ?? 0);
    const h = (area.bottom ?? 0) - (area.top ?? 0);
    if (w > 8192 || h > 8192) throw Error('Vùng ảnh hoặc mask của một layer quá lớn.');
    totalPixels += Math.max(0, w) * Math.max(0, h);
   }
   if (count > 160 || totalPixels > 40_000_000) throw Error('PSD vượt giới hạn 160 layer hoặc 40 triệu pixel layer.');
   if (layer.children?.length) preflight(layer.children, depth + 1);
  }
 }
 preflight(metadata.children, 0);

 const psd = read(buffer, {skipCompositeImageData: true, skipThumbnail: true, skipLinkedFilesData: true});
 const warnings = new Set();
 const layers = [];
 const globalAngle = metadata.imageResources?.globalAngle;
 const composite = (!psd.children?.length ? psd.canvas : null);
 async function extract(children, groups) {
  // ag-psd returns the paint order, from the bottom layer to the top layer.
  for (const source of children) {
   const name = source.name || 'Layer PSD';
   const blendMode = blend(source.blendMode);
   if (source.blendMode && source.blendMode !== 'pass through' && !Object.hasOwn(layerBlendModes, blendMode)) warnings.add('chế độ hòa trộn nâng cao');
   if (source.clipping) warnings.add('clipping mask');
   if (source.vectorMask || source.realMask || source.mask?.userMaskFeather) warnings.add('mask nâng cao');
   if (source.adjustment) warnings.add('layer hiệu chỉnh');
   if (source.text || source.placedLayer || source.vectorOrigination || source.vectorFill) warnings.add('chữ, hình vector hoặc Smart Object được mở dưới dạng pixel');
   const common = {name, hidden: !!source.hidden, locked: !!source.protected?.composite, opacity: opacity(source.opacity)};
   if (source.children) {
    if (source.mask || source.effects) warnings.add('mask hoặc hiệu ứng cấp nhóm');
    if (source.children.length) await extract(source.children, [...groups, {...common, id: crypto.randomUUID(),
     blendMode: source.blendMode === 'pass through' ? 'pass-through' : blendMode || 'source-over', collapsed: source.opened === false}]);
    continue;
   }
   if (!source.canvas?.width || !source.canvas.height) continue;
   applyMask(source, source.canvas);
   const blob = await toBlob(source.canvas);
   const w = source.canvas.width;
   const h = source.canvas.height;
   layers.push({blob, props: {...common, groups, blendMode, ...readStyles(source.effects, globalAngle, warnings),
    x: (source.left ?? 0) / width, y: (source.top ?? 0) / height, w: w / width, h: h / height}});
  }
 }
 await extract(psd.children || [], []);
 if (!layers.length) {
  const merged = composite || read(buffer, {skipLayerImageData: true, skipThumbnail: true, skipLinkedFilesData: true}).canvas;
  if (!merged) throw Error('Không tìm thấy dữ liệu hình ảnh trong file PSD.');
  layers.push({blob: await toBlob(merged), props: {name: 'Ảnh tổng hợp', x: 0, y: 0, w: 1, h: 1}});
  warnings.add('tệp chỉ mở được dưới dạng ảnh tổng hợp');
 }
 return {width, height, layers, warnings: [...warnings]};
}
