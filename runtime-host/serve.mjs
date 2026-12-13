// Dedicated static runtime host for local integration tests, not a public deployment.
import {createServer} from 'node:http';
import {readFile, realpath} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, extname, sep} from 'node:path';
const root = await realpath(fileURLToPath(new URL('.', import.meta.url)));
const parent = new URL(process.env.ARH_PARENT_ORIGIN || 'http://localhost:5173');
if (!['http:','https:'].includes(parent.protocol) || parent.origin !== parent.href.slice(0,-1)) throw Error('ARH_PARENT_ORIGIN must be an exact origin.');
const port = Number(process.env.ARH_RUNTIME_PORT || 8788);
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.json':'application/json','.wasm':'application/wasm','.whl':'application/octet-stream','.zip':'application/zip','.data':'application/octet-stream'};
const csp = "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; ";
const server = createServer(async (req,res)=>{
  let pathname;
  try {
    const target = new URL(req.url, 'http://localhost');
    if (target.search || target.hash || !req.url.startsWith('/')) throw Error('Invalid request target');
    pathname = target.pathname;
  } catch {
    res.writeHead(400,{'Content-Type':'text/plain; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store'});
    res.end('Invalid request target');return;
  }
  const name = pathname === '/' ? '/index.html' : pathname;
  const worker = name === '/python-worker.js';
  const headers = {
    'Content-Security-Policy': csp + (worker ? "worker-src 'none'; frame-ancestors 'none'" : "worker-src 'self'; frame-ancestors " + parent.origin),
    'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), usb=(), payment=(), clipboard-read=(), clipboard-write=()',
    'Cache-Control':'no-store'
  };
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405,headers);res.end();return; }
  try {
    if (!/^\/(?:index\.html|bridge\.js|python-worker\.js|pyodide\/[a-zA-Z0-9_.+/-]+)$/.test(name)) throw Error('Not found');
    const file = await realpath(resolve(root,'.'+name));
    if (!file.startsWith(root+sep) || name.startsWith('/pyodide/') && !file.startsWith(resolve(root,'pyodide')+sep)) throw Error('Not found');
    const data = await readFile(file);
    res.writeHead(200,{...headers,'Content-Type':types[extname(file)]||'application/octet-stream'});
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch {res.writeHead(404,headers);res.end('Not found');}
});
server.listen(port,'127.0.0.1',()=>console.log('ARH runtime listening on http://127.0.0.1:'+server.address().port+'; parent '+parent.origin));
