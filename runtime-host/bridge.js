// Trusted bridge; generated code runs only in the dedicated worker.
const params = new URLSearchParams(location.hash.slice(1));
const id = params.get('id');
const parentOrigin = params.get('parent');
const protocol = 'arh-runtime-v1';
let worker;
let started = false;
const send = (type, data = {}, transfers = []) => parent.postMessage({ ...data, protocol, id, type }, parentOrigin, transfers);
const stop = () => { worker?.terminate(); worker = undefined; };
function validParent() {
  try {
    const url = new URL(parentOrigin);
    return parent !== window && url.origin === parentOrigin && url.origin !== location.origin &&
      ['https:', 'http:'].includes(url.protocol) && /^[0-9a-f-]{36}$/i.test(id || '');
  } catch { return false; }
}
if (validParent()) {
  window.addEventListener('pagehide', stop);
  window.addEventListener('message', event => {
    const data = event.data;
    if (event.source !== parent || event.origin !== parentOrigin || data?.protocol !== protocol || data.id !== id) return;
    if (data.type === 'CANCEL') { stop(); return; }
    if (data.type !== 'RUN' || started) return;
    started = true;
    if (typeof data.code !== 'string' || !data.code.trim() || data.code.length > 100_000) { send('ERROR', {error:'Invalid code.'}); return; }
    try {
      worker = new Worker('./python-worker.js', {type:'module'});
      worker.onerror = () => { stop(); send('ERROR', {error:'Python worker failed.'}); };
      worker.onmessageerror = () => { stop(); send('ERROR', {error:'Invalid worker response.'}); };
      worker.onmessage = ({data: result}) => {
        if (!worker || !result || typeof result !== 'object') return;
        const clip = v => typeof v === 'string' ? v.slice(0, 65536) : '';
        if (result.type === 'STATUS') { send('STATUS', {message:clip(result.message).slice(0,200)}); return; }
        if (result.type === 'ERROR') { stop(); send('ERROR', {error:clip(result.error), stdout:clip(result.stdout), stderr:clip(result.stderr)}); return; }
        if (result.type !== 'SUCCESS') return;
        const files = result.files;
        let total = 0;
        if (!Array.isArray(files) || files.length > 50 || files.some(f => !f || typeof f.name !== 'string' || f.name.length > 160 || !(f.data instanceof ArrayBuffer) || f.data.byteLength > 10485760 || (total += f.data.byteLength) > 26214400)) {
          stop(); send('ERROR', {error:'Worker returned invalid files.'}); return;
        }
        stop();
        send('SUCCESS', {stdout:clip(result.stdout), stderr:clip(result.stderr), files:files.map(f => ({name:f.name,data:f.data}))}, [...new Set(files.map(f=>f.data))]);
      };
      worker.postMessage({code:data.code});
    } catch { stop(); send('ERROR', {error:'Could not start Python worker.'}); }
  });
  send('READY');
}
