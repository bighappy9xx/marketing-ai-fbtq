export const layerBlendModes = {
 'source-over': 'Bình thường', multiply: 'Nhân màu', screen: 'Màn hình', overlay: 'Phủ',
 darken: 'Tối hơn', lighten: 'Sáng hơn', 'color-dodge': 'Làm sáng màu', 'color-burn': 'Đốt màu',
 'hard-light': 'Ánh sáng mạnh', 'soft-light': 'Ánh sáng dịu', difference: 'Hiệu số',
 exclusion: 'Loại trừ', hue: 'Sắc độ', saturation: 'Độ bão hòa', color: 'Màu', luminosity: 'Độ chói',
 lighter: 'Cộng màu'
};

export const imageAdjustments = [
 ['brightness', 'Độ sáng', 0, 2, .05, 1], ['contrast', 'Tương phản', 0, 2, .05, 1],
 ['saturation', 'Bão hòa', 0, 3, .05, 1], ['hue', 'Đổi sắc độ (°)', -180, 180, 1, 0],
 ['grayscale', 'Đen trắng', 0, 1, .05, 0], ['sepia', 'Tông nâu', 0, 1, .05, 0],
 ['invert', 'Đảo màu', 0, 1, .05, 0], ['blur', 'Làm mờ (px)', 0, 24, .5, 0]
];

export const layerStyles = [
 ['shadow', 'Bóng đổ', '#000000', [
  ['shadowOpacity', 'Độ đậm', 0, 1, .05, .55], ['shadowBlur', 'Độ mềm (px)', 0, 150, 1, 12],
  ['shadowDistance', 'Khoảng cách (px)', 0, 150, 1, 8], ['shadowAngle', 'Góc (°)', -360, 360, 1, 120]
 ]],
 ['glow', 'Hào quang ngoài', '#81c4ff', [
  ['glowOpacity', 'Độ đậm', 0, 1, .05, .75], ['glowSize', 'Độ lan (px)', 0, 150, 1, 16]
 ]],
 ['stroke', 'Viền', '#172643', [
  ['strokeOpacity', 'Độ đậm', 0, 1, .05, 1], ['strokeSize', 'Độ dày (px)', 0, 64, 1, 3]
 ]],
 ['overlay', 'Phủ màu', '#3585ff', [['overlayOpacity', 'Độ đậm', 0, 1, .05, .4]]]
];

const styleRanges = new Map([...imageAdjustments, ...layerStyles.flatMap(([, , , ranges]) => ranges)].map(range => [range[0], range]));
const styleColors = new Map(layerStyles.map(([key, , color]) => [key + 'Color', color]));
const styleToggles = new Set(layerStyles.map(([key]) => key));
export const strokePositions = {outside: 'Ngoài', center: 'Giữa', inside: 'Trong'};
export const layerStyleDefaults = Object.fromEntries([
 ...Array.from(styleRanges, ([key, [, , , , , value]]) => [key, value]),
 ...styleColors, ...Array.from(styleToggles, key => [key, false]),
 ['blendMode', 'source-over'], ['strokePosition', 'outside']
]);

export function applyLayerStyle(layer, key, value) {
 const range = styleRanges.get(key);
 if (range && Number.isFinite(value)) layer[key] = Math.max(range[2], Math.min(range[3], value));
 if (styleColors.has(key) && /^#[0-9a-f]{6}$/i.test(value)) layer[key] = value;
 if (styleToggles.has(key)) layer[key] = !!value;
 if (key === 'blendMode' && Object.hasOwn(layerBlendModes, value)) layer[key] = value;
 if (key === 'strokePosition' && Object.hasOwn(strokePositions, value)) layer[key] = value;
}

const rgba = (hex, alpha) => {
 const rgb = Number.parseInt(hex.slice(1), 16);
 return 'rgba(' + [rgb >> 16, (rgb >> 8) & 255, rgb & 255, alpha].join(',') + ')';
};

function surface(canvas, width, height) {
 if (canvas.width !== width || canvas.height !== height) {
  canvas.width = width;
  canvas.height = height;
 }
 const ctx = canvas.getContext('2d');
 ctx.clearRect(0, 0, width, height);
 return ctx;
}

export function createLayerPainter() {
 const sprite = document.createElement('canvas');
 const mask = document.createElement('canvas');
 const shaded = document.createElement('canvas');
 const stroke = document.createElement('canvas');
 const groupSurfaces = [];

 function drawLayer(target, layer, w, h, drawContent) {
  const c = {...layerStyleDefaults, ...layer};
  const styled = c.shadow || c.glow || c.stroke || c.overlay;
  const cw = c.w * w;
  const ch = c.h * h;
  target.save();
  target.globalAlpha = c.opacity ?? 1;
  target.globalCompositeOperation = Object.hasOwn(layerBlendModes, c.blendMode) ? c.blendMode : 'source-over';
  target.translate((c.x + c.w / 2) * w, (c.y + c.h / 2) * h);
  target.rotate((c.rotation || 0) * Math.PI / 180);
  if (!styled) {
   drawContent(target, layer, cw, ch, w);
   target.restore();
   return;
  }

  const pad = Math.ceil(Math.max(2, c.blur * 2, c.stroke ? c.strokeSize + 2 : 0,
   c.shadow ? c.shadowBlur * 2 + c.shadowDistance : 0, c.glow ? c.glowSize * 2 : 0));
  const extentX = cw + pad * 2;
  const extentY = ch + pad * 2;
  const scale = Math.min(1, 4096 / Math.max(extentX, extentY), Math.sqrt(8_000_000 / (extentX * extentY)));
  const sw = Math.max(1, Math.ceil(extentX * scale));
  const sh = Math.max(1, Math.ceil(extentY * scale));
  const content = surface(sprite, sw, sh);
  content.save();
  content.translate(sw / 2, sh / 2);
  content.scale(scale, scale);
  drawContent(content, layer, cw, ch, w);
  content.restore();

  const result = surface(shaded, sw, sh);
  function shadow(color, alpha, blur, dx, dy) {
   if (!(alpha > 0)) return;
   // Offset the source outside the buffer and cast only its shadow back into view.
   result.save();
   result.shadowColor = rgba(color, alpha);
   result.shadowBlur = blur * scale;
   result.shadowOffsetX = sw * 2 + dx * scale;
   result.shadowOffsetY = dy * scale;
   result.drawImage(sprite, -sw * 2, 0);
   result.restore();
  }
  if (c.shadow) {
   const angle = c.shadowAngle * Math.PI / 180;
   shadow(c.shadowColor, c.shadowOpacity, c.shadowBlur, -Math.cos(angle) * c.shadowDistance, Math.sin(angle) * c.shadowDistance);
  }
  if (c.glow) shadow(c.glowColor, c.glowOpacity, c.glowSize, 0, 0);

  if (c.overlay) {
   content.save();
   content.globalCompositeOperation = 'source-atop';
   content.fillStyle = rgba(c.overlayColor, c.overlayOpacity);
   content.fillRect(0, 0, sw, sh);
   content.restore();
  }
  result.drawImage(sprite, 0, 0);
  if (c.stroke && c.strokeSize > 0 && c.strokeOpacity > 0) {
   const border = surface(stroke, sw, sh);
   const radius = c.strokeSize * scale * (c.strokePosition === 'center' ? .5 : 1);
   if (c.strokePosition === 'inside' || c.strokePosition === 'center') {
    border.drawImage(sprite, 0, 0);
    border.globalCompositeOperation = 'destination-out';
    const intersection = surface(mask, sw, sh);
    intersection.drawImage(sprite, 0, 0);
    intersection.globalCompositeOperation = 'destination-in';
    for (let i = 0; i < 16; i++) intersection.drawImage(sprite, radius * Math.cos(i * Math.PI / 8), radius * Math.sin(i * Math.PI / 8));
    intersection.globalCompositeOperation = 'source-over';
    border.drawImage(mask, 0, 0);
   }
   if (c.strokePosition !== 'inside') {
    const ring = surface(mask, sw, sh);
    for (let i = 0; i < 16; i++) ring.drawImage(sprite, radius * Math.cos(i * Math.PI / 8), radius * Math.sin(i * Math.PI / 8));
    ring.globalCompositeOperation = 'destination-out';
    ring.drawImage(sprite, 0, 0);
    ring.globalCompositeOperation = 'source-over';
    border.globalCompositeOperation = 'source-over';
    border.drawImage(mask, 0, 0);
   }
   border.globalCompositeOperation = 'source-in';
   border.fillStyle = rgba(c.strokeColor, c.strokeOpacity);
   border.fillRect(0, 0, sw, sh);
   border.globalCompositeOperation = 'source-over';
   result.drawImage(stroke, 0, 0);
  }
  target.drawImage(shaded, -sw / scale / 2, -sh / scale / 2, sw / scale, sh / scale);
  target.restore();
 }

 function drawGroup(target, layers, w, h, drawContent, depth = 0, surfaceIndex = 0) {
  for (let i = 0; i < layers.length;) {
   const layer = layers[i];
   const group = layer.groups?.[depth];
   if (!group) {
    if (!layer.hidden) drawLayer(target, layer, w, h, drawContent);
    i++;
    continue;
   }
   let end = i + 1;
   while (end < layers.length && layers[end].groups?.[depth]?.id === group.id) end++;
   if (!group.hidden) {
    const children = layers.slice(i, end);
    const blend = Object.hasOwn(layerBlendModes, group.blendMode) ? group.blendMode : 'source-over';
    if (group.blendMode === 'pass-through' && group.opacity === 1) drawGroup(target, children, w, h, drawContent, depth + 1, surfaceIndex);
    else {
     const canvas = groupSurfaces[surfaceIndex] ||= document.createElement('canvas');
     drawGroup(surface(canvas, w, h), children, w, h, drawContent, depth + 1, surfaceIndex + 1);
     target.save();
     target.globalAlpha = group.opacity ?? 1;
     target.globalCompositeOperation = blend;
     target.drawImage(canvas, 0, 0);
     target.restore();
    }
   }
   i = end;
  }
 }
 return drawGroup;
}
