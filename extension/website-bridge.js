(() => {
  if (window.__fbtqExtensionBridgeLoaded) return;
  window.__fbtqExtensionBridgeLoaded = true;
  window.addEventListener('message', event => {
    if (event.source !== window || event.origin !== location.origin) return;
    if (event.data?.type === 'FBTQ_ASSISTANT_META_START') {
      const id=event.data.id;
      if(typeof id!=='string'||!/^[a-f0-9-]{36}$/.test(id))return;
      chrome.runtime.sendMessage({type:'FBTQ_ASSISTANT_META_START',id}).then(result=>{
        window.postMessage({type:'FBTQ_ASSISTANT_META_STATUS',id,status:result?.ok?'started':'error',error:result?.error},location.origin);
      }).catch(()=>window.postMessage({type:'FBTQ_ASSISTANT_META_STATUS',id,status:'error',error:'Hãy cập nhật Meta Helper và tải lại trang.'},location.origin));
    }
    if (event.data?.type === 'FBTQ_APP_READY') chrome.runtime.sendMessage({ type: 'FBTQ_WEBSITE_READY' }).catch(() => {});
    if (event.data?.type === 'FBTQ_EXTENSION_IMPORT_RESULT') chrome.runtime.sendMessage({ type: 'FBTQ_IMPORT_RESULT', deliveryId: event.data.deliveryId, ok: !!event.data.ok }).catch(() => {});
  });
  chrome.runtime.onMessage.addListener(message => {
    if(message?.type==='FBTQ_ASSISTANT_META_STATUS'){
      window.postMessage(message,location.origin);return;
    }
    if (message?.type !== 'FBTQ_DELIVER_TO_SITE' || !message.payload) return;
    window.postMessage({ type: 'FBTQ_EXTENSION_IMPORT', payload: message.payload }, location.origin);
  });
})();
