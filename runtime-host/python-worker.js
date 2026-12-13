// Single-use worker. Pyodide assets must be served locally; no CDN or PyPI fallback.
const MAX_LOG = 65536;
const MAX_FILE = 10 * 1024 * 1024;
const MAX_TOTAL = 25 * 1024 * 1024;
const CWD = '/home/pyodide/arh';
const send = self.postMessage.bind(self);
let started = false;

self.onmessage = async ({data}) => {
  if (started) return;
  started = true;
  let stdout = '', stderr = '';
  try {
    if (typeof data?.code !== 'string' || data.code.length > 100000) throw Error('Invalid Python code.');
    send({type:'STATUS',message:'Loading local Python runtime…'});
    const {loadPyodide} = await import('./pyodide/pyodide.mjs');
    const py = await loadPyodide({indexURL:new URL('./pyodide/',self.location.href).href});
    py.FS.mkdirTree(CWD);
    py.FS.chdir(CWD);
    py.setStdout({batched: msg => { stdout = (stdout + msg + '\n').slice(0,MAX_LOG); }});
    py.setStderr({batched: msg => { stderr = (stderr + msg + '\n').slice(0,MAX_LOG); }});
    send({type:'STATUS',message:'Loading bundled packages…'});
    await py.loadPackagesFromImports(data.code);
    send({type:'STATUS',message:'Executing Python…'});
    await py.runPythonAsync(data.code);
    const files = [];
    let total = 0;
    for (const name of py.FS.readdir(CWD)) {
      if (name.startsWith('.') || /[\\/\x00-\x1f\x7f]/.test(name) || name.length > 160) continue;
      const path = CWD + '/' + name;
      const stat = py.FS.lstat(path);
      if (!py.FS.isFile(stat.mode)) continue;
      if (files.length >= 50 || stat.size > MAX_FILE || total + stat.size > MAX_TOTAL) {
        stderr = (stderr + '\nSkipped oversized or excess output: ' + name).slice(0,MAX_LOG); continue;
      }
      const bytes = py.FS.readFile(path, {encoding:'binary'});
      const buffer = new Uint8Array(bytes).buffer;
      if (buffer.byteLength > MAX_FILE || total + buffer.byteLength > MAX_TOTAL) continue;
      total += buffer.byteLength;
      files.push({name,data:buffer});
    }
    send({type:'SUCCESS',stdout,stderr,files},files.map(f=>f.data));
  } catch (error) {
    send({type:'ERROR',error:String(error?.message || error).slice(0,MAX_LOG),stdout,stderr});
  }
};
