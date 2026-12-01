const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE_PATH || 'playwright');

const root = path.resolve(__dirname, '..');

(async () => {
 const browser = await chromium.launch({headless: true, channel: 'chrome'});
 try {
  const page = await browser.newPage({viewport: {width: 1440, height: 950}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.route('https://**/*', route => route.abort());
  await page.route('https://fbtq.test/**', route => {
   const {pathname} = new URL(route.request().url());
   const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
   if (pathname === '/firebase-config.js') {
    return route.fulfill({contentType: 'text/javascript', body: 'window.FBTQ_FIREBASE_CONFIG={};'});
   }
   if (!file.startsWith(root + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) {
    return route.fulfill({status: 404});
   }
   const contentType = ({'.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css',
    '.svg': 'image/svg+xml', '.png': 'image/png'})[path.extname(file)] || 'application/octet-stream';
   const body = pathname === '/app.js' ? fs.readFileSync(file, 'utf8') +
    '\nwindow.studioPsdQA={state,creativeStudio,navigate};' : fs.readFileSync(file);
   return route.fulfill({contentType, body});
  });
  await page.goto('https://fbtq.test/');
  await page.waitForFunction(() => window.studioPsdQA);
  await page.evaluate(() => {
   const {state, navigate} = window.studioPsdQA;
   state.user = {uid: 'psd-qa', name: 'PSD QA'};
   document.querySelector('#authScreen').classList.add('hidden');
   document.querySelector('#app').classList.remove('hidden');
   navigate('creative-studio');
  });
  const el = selector => page.locator(selector);
  const ready = () => page.waitForFunction(() => !document.querySelector('#page-creative-studio').classList.contains('cs-busy'));
  const snap = () => page.evaluate(() => window.studioPsdQA.creativeStudio.getSnapshot());
  const pixel = (x, y) => el('#csCanvas').evaluate((canvas, [x, y]) =>
   [...canvas.getContext('2d').getImageData(x, y, 1, 1).data], [x, y]);
  await ready();
  await el('[data-studio-tab=image]').click();
  await ready();

  const bytes = await page.evaluate(async () => {
   await import('/vendor/ag-psd/ag-psd-34.2.3.js');
   const make = (width, height, color) => {
    const canvas = document.createElement('canvas');
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = color; ctx.fillRect(0, 0, width, height);
    return canvas;
   };
   const width = 160, height = 112;
   const mask = make(92, 84, '#ffffff');
   mask.getContext('2d').fillStyle = '#000000';
   mask.getContext('2d').fillRect(0, 0, 8, 84);
   const children = [{name: 'Base', top: 10, left: 10, canvas: make(92, 84, '#d91b36'),
    mask: {top: 10, left: 10, defaultColor: 0, canvas: mask}},
    {name: 'Màu', opened: true, blendMode: 'pass through', children: [
     {name: 'Xanh', top: 20, left: 30, canvas: make(55, 64, '#1577ff')},
     {name: 'Lục', top: 25, left: 40, canvas: make(52, 58, '#0ea451'), effects: {
      dropShadow: [{enabled: true, opacity: .85, color: {r: 0, g: 0, b: 0},
       size: {units: 'Pixels', value: 2}, angle: 180, distance: {units: 'Pixels', value: 19}}],
      stroke: [{enabled: true, opacity: 1, fillType: 'color', position: 'outside',
       color: {r: 255, g: 217, b: 20}, size: {units: 'Pixels', value: 3}}]
     }}
    ]}];
   return [...new Uint8Array(window.agPsd.writePsd({width, height, canvas: make(width, height, '#ffffff'), children}))];
  });
  await el('#csUpload').setInputFiles({name: 'Layer QA.psd', mimeType: 'image/vnd.adobe.photoshop', buffer: Buffer.from(bytes)});
  await ready();
  let project = await snap();
  assert.deepEqual(project.frame, [160, 112]);
  assert.deepEqual(project.imageLayers.map(layer => layer.name), ['Base', 'Xanh', 'Lục']);
  const [base, blue, green] = project.imageLayers;
  assert.equal(green.groups[0].name, 'Màu');
  assert.equal(green.stroke, true);
  assert.equal(green.shadowDistance, 19);
  assert.deepEqual(await pixel(0, 0), [0, 0, 0, 0]);
  assert.deepEqual(await pixel(12, 35), [0, 0, 0, 0]);
  assert.deepEqual(await pixel(20, 35), [217, 27, 54, 255]);
  assert.deepEqual(await pixel(55, 50), [14, 164, 81, 255]);
  const shadow = await pixel(105, 54);
  assert.ok(shadow[3] > 60 && shadow[0] < 25, 'render shadow outside the layer ' + shadow);

  await el('.ci-layer-group [data-ci-group-visibility]').click();
  await ready();
  assert.deepEqual(await pixel(55, 50), [217, 27, 54, 255]);
  await el('.ci-layer-group [data-ci-group-visibility]').click();
  await ready();
  const sourceRow = el('[data-ci-layer="' + green.id + '"]');
  const destinationRow = el('[data-ci-layer="' + blue.id + '"]');
  const box = await destinationRow.boundingBox();
  await sourceRow.dragTo(destinationRow, {targetPosition: {x: 20, y: box.height - 4}});
  await ready();
  assert.deepEqual((await snap()).imageLayers.map(layer => layer.id), [base.id, green.id, blue.id]);
  await el('.ci-position-actions [data-ci-action=front]').click();
  await ready();
  assert.equal((await snap()).imageLayers.at(-1).id, green.id);
  await el('.ci-position-actions [data-ci-action=back]').click();
  await ready();
  assert.deepEqual(await pixel(55, 50), [21, 119, 255, 255]);

  await el('.ci-layer-list [data-pick="' + blue.id + '"]').click();
  await el('[data-ci-action=effects]').click();
  await el('[data-ci-prop=overlay]').check();
  await ready();
  await el('[data-ci-prop=overlayColor]').fill('#ff00ff');
  await el('[data-ci-prop=overlayColor]').dispatchEvent('change');
  await ready();
  assert.ok((await pixel(55, 50))[0] > 80);
  await el('#csSave').click();
  await ready();
  await el('#csNew').click();
  await ready();
  await el('#csProjects').selectOption({label: 'Layer QA'});
  await ready();
  assert.equal((await snap()).imageLayers.at(-1).overlayColor, '#ff00ff');
  assert.deepEqual((await snap()).frame, [160, 112]);
  assert.deepEqual(await pixel(0, 0), [0, 0, 0, 0]);
  await el('#csExport').click();
  await ready();
  assert.match(await el('#csStatus').textContent(), /PNG/i);
  const png = await page.evaluate(async () => {
   const db = await new Promise(resolve => {
    const request = indexedDB.open('fbtq-creative-studio', 2);
    request.onsuccess = () => resolve(request.result);
   });
   const assets = await new Promise(resolve => {
    const request = db.transaction('assets').objectStore('assets').getAll();
    request.onsuccess = () => resolve(request.result);
   });
   db.close();
   const image = await createImageBitmap(assets.find(asset => asset.name === 'Layer QA.png').blob);
   const canvas = document.createElement('canvas');
   canvas.width = image.width; canvas.height = image.height;
   const ctx = canvas.getContext('2d');
   ctx.drawImage(image, 0, 0);
   image.close();
   return {size: [canvas.width, canvas.height], alpha: ctx.getImageData(0, 0, 1, 1).data[3]};
  });
  assert.deepEqual(png, {size: [160, 112], alpha: 0});
  await el('#csUpload').setInputFiles({name: 'broken.psd', mimeType: 'application/octet-stream', buffer: Buffer.from('broken')});
  await ready();
  assert.match(await el('#csStatus').textContent(), /PSD/);
  assert.equal((await snap()).imageLayers.length, 3);
  assert.deepEqual(errors, []);
  console.log('PASS PSD layer order, groups, visibility, raster pixels, transparency, effects, save/reopen, PNG export, invalid-file isolation');
 } finally {
  await browser.close();
 }
})().catch(error => {console.error(error); process.exitCode = 1;});
