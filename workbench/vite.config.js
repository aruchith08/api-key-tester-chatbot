import {webCSP} from './web-policy.js';
import {defineConfig,loadEnv} from 'vite';
import {fileURLToPath} from 'node:url';
export default defineConfig(({mode})=>{
  const env=loadEnv(mode,process.cwd(),'VITE_');
  const headers={
    'Cross-Origin-Opener-Policy':'same-origin',
    'Cross-Origin-Embedder-Policy':'require-corp',
    'Referrer-Policy':'no-referrer',
    'X-Content-Type-Options':'nosniff',
    'Permissions-Policy':'camera=(), microphone=(), geolocation=(), usb=(), payment=()'
  };
  // Credentialless is a loopback-only POC, never the hosted runtime policy.
  const localCandidate=env.VITE_ARH_WEB_CANDIDATE_COEP==='credentialless';
  if(localCandidate&&env.VITE_ARH_WORKBENCH_MODE!=='web')throw Error('Candidate COEP is only for the web workbench.');
  if(localCandidate)headers['Cross-Origin-Embedder-Policy']='credentialless';
  if(env.VITE_ARH_WORKBENCH_MODE==='data')headers['Content-Security-Policy']="default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; connect-src 'self'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
  if(env.VITE_ARH_WORKBENCH_MODE==='web'&&!localCandidate&&!env.VITE_ARH_SANDPACK_BUNDLER_URL&&env.VITE_ARH_WEBCONTAINER_ENABLED!=='true')headers['Content-Security-Policy']=webCSP;
  // Vite HMR needs additional privileges: verify enforcing headers using vite preview, not dev.
  const devHeaders={...headers};
  delete devHeaders['Content-Security-Policy'];
  return {resolve:{alias:{'@arh-mode-tools':fileURLToPath(new URL(env.VITE_ARH_WORKBENCH_MODE==='web'?'./src/WebTools.jsx':'./src/DataTools.jsx',import.meta.url))}},publicDir:env.VITE_ARH_WORKBENCH_MODE==='web'?false:'public',server:{headers:devHeaders},preview:{headers,...(localCandidate?{host:'127.0.0.1',strictPort:true}:{})},worker:{format:'es'}};
});
