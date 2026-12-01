const fileLimit = 8 * 1024 ** 3;
const manifestLimit = 16 * 1024 ** 2;
const isId = value => /^[a-zA-Z0-9_-]{1,100}$/.test(value || '');
const isObjectId = value => /^[a-f0-9-]{36}$/.test(value || '');

export function createStudioCloud(getFirebase, loadStorage = () =>
 import('https://www.gstatic.com/firebasejs/13.2.0/firebase-storage.js')) {
 let sdkPromise;
 const uploaded = new WeakMap();

 function session(uid) {
  const firebase = getFirebase();
  if (!firebase?.app || firebase.auth?.currentUser?.uid !== uid) {
   throw Error('Cần đăng nhập Firebase để đồng bộ Studio.');
  }
  return firebase;
 }
 const collection = (f, uid) => f.storeMod.collection(f.db, 'users', uid, 'studioProjects');
 const document = (f, uid, key) => f.storeMod.doc(collection(f, uid), key);
 async function storageContext(uid) {
  session(uid);
  sdkPromise ||= loadStorage().catch(error => { sdkPromise = null; throw error; });
  const sdk = await sdkPromise;
  const storage = sdk.getStorage(session(uid).app);
  return {sdk, ref: (kind, id) => sdk.ref(storage, 'studioPrivate/' + uid + '/' + kind + '/' + id)};
 }

 async function list(uid) {
  const f = session(uid);
  const snapshot = await f.storeMod.getDocsFromServer(collection(f, uid));
  session(uid);
  return snapshot.docs.map(doc => ({...doc.data(), key: doc.id}));
 }

 async function upload(uid, kind, file, id, progress) {
  if (!file.size || file.size > (kind === 'media' ? fileLimit : manifestLimit)) {
   throw Error(kind === 'media' ? 'Tư liệu Studio tối đa 8 GB mỗi tệp.' : 'Dữ liệu dự án vượt 16 MB.');
  }
  const {sdk,ref} = await storageContext(uid);
  const task = sdk.uploadBytesResumable(ref(kind,id),file,{
   contentType: kind === 'media' ? 'application/octet-stream' : 'application/json',
   cacheControl: 'private, no-store'
  });
  await new Promise((resolve,reject) => task.on('state_changed', snapshot => {
   try {
    session(uid);
    progress?.(Math.round(snapshot.bytesTransferred * 100 / snapshot.totalBytes));
   } catch { task.cancel(); }
  },reject,resolve));
  session(uid);
 }

 async function readFile(uid, resource) {
  if (!isObjectId(resource.objectId) || !Number.isSafeInteger(resource.size) ||
      resource.size < 1 || resource.size > fileLimit) throw Error('Tệp dự án Firebase không hợp lệ.');
  const {sdk,ref} = await storageContext(uid);
  const blob = await sdk.getBlob(ref('media',resource.objectId),resource.size);
  session(uid);
  if (blob.size !== resource.size) throw Error('Tư liệu tải về chưa đầy đủ.');
  // Restore the original MIME type because private Storage objects use a generic content type.
  const typed = new Blob([blob], {type:resource.mime || 'application/octet-stream'});
  uploaded.set(typed,{uid,id:resource.objectId});
  return typed;
 }

 async function save(row, uid, {expected = '', migrate = false, progress} = {}) {
  const f = session(uid);
  if (!isId(row.key) || row.uid !== uid || !['video','image','asset'].includes(row.kind)) {
   throw Error('Dự án Studio không hợp lệ.');
  }
  const handle = document(f,uid,row.key);
  const first = await f.storeMod.getDocFromServer(handle);
  const before = first.data()?.revision || '';
  if (migrate && before) return first.data();
  if (before !== expected) throw Error('Dự án đã thay đổi trên thiết bị khác. Hãy mở bản Firebase mới nhất hoặc lưu thành dự án mới.');

  const files = [];
  for (const [index, resource] of row.resources.entries()) {
   const {blob,...data} = resource;
   let cached = uploaded.get(blob);
   if (cached?.uid !== uid) {
    cached = {uid,id:crypto.randomUUID()};
    await upload(uid,'media',blob,cached.id,percent => progress?.(index+1,row.resources.length,percent));
    uploaded.set(blob,cached);
   }
   files.push({...data,objectId:cached.id,size:blob.size,mime:blob.type});
  }
  const revision = crypto.randomUUID();
  const manifest = new Blob([JSON.stringify({value:row.value,resources:files})], {type:'application/json'});
  await upload(uid,'manifests',manifest,revision);
  const entry = {name:row.name.slice(0,160),kind:row.kind,revision,manifestSize:manifest.size,
   updatedAt:row.updatedAt,committedAt:f.storeMod.serverTimestamp()};
  return f.storeMod.runTransaction(f.db,async transaction => {
   session(uid);
   const current = (await transaction.get(handle)).data();
   if (migrate && current) return current;
   if ((current?.revision || '') !== expected) {
    throw Error('Dự án đã thay đổi trên thiết bị khác. Hãy mở bản Firebase mới nhất hoặc lưu thành dự án mới.');
   }
   transaction.set(handle,entry);
   return entry;
  });
 }

 async function open(uid, key, kind) {
  const f = session(uid);
  if (!isId(key)) throw Error('Mã dự án không hợp lệ.');
  const data = (await f.storeMod.getDocFromServer(document(f,uid,key))).data();
  if (data?.kind !== kind || !isObjectId(data.revision) || !Number.isSafeInteger(data.manifestSize)
      || data.manifestSize < 1 || data.manifestSize > manifestLimit) throw Error('Không tìm thấy dự án Firebase.');
  const {sdk,ref} = await storageContext(uid);
  const blob = await sdk.getBlob(ref('manifests',data.revision),data.manifestSize);
  if (blob.size !== data.manifestSize) throw Error('Dữ liệu dự án tải về chưa đầy đủ.');
  const manifest = JSON.parse(await blob.text());
  const resources = [];
  for (const resource of manifest.resources || []) {
   resources.push({...resource,blob:await readFile(uid,resource)});
  }
  session(uid);
  return {...data,uid,key,value:manifest.value,resources};
 }

 return {list,save,open};
}
