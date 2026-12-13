// Compare baseline and candidate screenshots in the same CI browser; no keys or provider calls.
import {spawn} from 'node:child_process';
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));
const phase=process.argv[2];if(!['baseline','candidate'].includes(phase))throw Error('Expected baseline or candidate');
const {chromium}=await import(pathToFileURL(join(process.env.ARH_BROWSER_DEPS,'node_modules/playwright/index.mjs')).href);
const dir=join(root,'.arh-verification','visual');mkdirSync(dir,{recursive:true});
const origin='http://localhost:5190';
const child=spawn(process.execPath,['node_modules/vite/bin/vite.js','--host','localhost','--port','5190','--strictPort'],{cwd:root,stdio:'inherit'});
let browser;
try{
  let ready=false;for(let i=0;i<100;i++){try{if((await fetch(origin)).ok){ready=true;break;}}catch{}await new Promise(r=>setTimeout(r,300));}if(!ready)throw Error('Visual server unavailable');
  browser=await chromium.launch({headless:true});
  const ctx=await browser.newContext({viewport:{width:1280,height:800},deviceScaleFactor:1,reducedMotion:'reduce'});
  await ctx.route('**/*',r=>{const u=new URL(r.request().url());return ['localhost','127.0.0.1'].includes(u.hostname)?r.continue():r.abort();});
  const page=await ctx.newPage();
  const report=[];
  for(const view of [{name:'desktop-chat',path:'/',width:1280,height:800},{name:'desktop-dual',path:'/dual',width:1280,height:800},{name:'mobile-chat',path:'/',width:390,height:844},{name:'mobile-dual',path:'/dual',width:390,height:844}]){
    await page.setViewportSize({width:view.width,height:view.height});
    await page.goto(origin+view.path);await page.getByRole('tab',{name:view.path==='/dual'?'Dual':'Chat',exact:true}).first().waitFor();
    await page.addStyleTag({content:'*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important}'});
    await page.evaluate(()=>document.fonts.ready);
    const image=await page.screenshot({animations:'disabled',caret:'hide'});
    writeFileSync(join(dir,view.name+'-'+phase+'.png'),image);
    const layout=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,body:getComputedStyle(document.body).backgroundColor,controls:[...document.querySelectorAll('button,textarea,[role=tab]')].filter(e=>e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0).map(e=>{const r=e.getBoundingClientRect(),s=getComputedStyle(e);return{label:(e.getAttribute('aria-label')||e.textContent||e.getAttribute('placeholder')||'').trim().slice(0,70),x:r.x,y:r.y,w:r.width,h:r.height,background:s.backgroundColor,border:s.borderRadius,font:s.fontSize};})}));
    writeFileSync(join(dir,view.name+'-'+phase+'.json'),JSON.stringify(layout,null,2));
    if(phase==='candidate'){
      const before=readFileSync(join(dir,view.name+'-baseline.png')).toString('base64');
      const after=image.toString('base64');
      const diff=await page.evaluate(async({before,after})=>{
        async function load(data){const img=new Image();img.src='data:image/png;base64,'+data;await img.decode();const c=document.createElement('canvas');c.width=img.width;c.height=img.height;const x=c.getContext('2d');x.drawImage(img,0,0);return x.getImageData(0,0,c.width,c.height).data;}
        const a=await load(before),b=await load(after);if(a.length!==b.length)throw Error('Screenshot size differs');let changed=0,delta=0;
        for(let i=0;i<a.length;i+=4){const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]));if(d>12)changed++;delta+=d;}
        return {changedPercent:changed/(a.length/4)*100,meanChannelDelta:delta/(a.length/4)};
      },{before,after});
      const previous=JSON.parse(readFileSync(join(dir,view.name+'-baseline.json'),'utf8'));
      report.push({view:view.name,...diff,baselineOverflow:previous.width>view.width+1,candidateOverflow:layout.width>view.width+1,baselineControls:previous.controls.length,candidateControls:layout.controls.length});
    }
  }
  if(phase==='candidate'){
    writeFileSync(join(dir,'comparison.json'),JSON.stringify(report,null,2));console.table(report);
    if(report.some(r=>r.candidateOverflow&&!r.baselineOverflow||r.baselineControls!==r.candidateControls))throw Error('Layout overflow or visible-control regression.');
    if(report.some(r=>r.changedPercent>2))console.warn('Cosmetic differences exceed 2%; recorded for planned frontend redesign (advisory only).');
  }
}finally{await browser?.close();child.kill();}
