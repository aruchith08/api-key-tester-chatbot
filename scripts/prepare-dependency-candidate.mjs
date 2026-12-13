// CI scratch checkout only. Prepare a reviewed upgrade candidate without changing the PR lockfiles.
import {readFileSync,writeFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
const root=fileURLToPath(new URL('../',import.meta.url));
if(process.env.CI!=='true')throw Error('Run only in a disposable CI checkout.');
const plan=JSON.parse(readFileSync(new URL('./dependency-upgrade-batch.json',import.meta.url),'utf8'));
for(const [dir,updates] of [[root,plan.app],[join(root,'workbench'),plan.workbench]]){
  const path=join(dir,'package.json');
  const pkg=JSON.parse(readFileSync(path,'utf8'));
  for(const [name,version] of Object.entries(updates)){
    if(!/^\d+\.\d+\.\d+$/.test(version))throw Error('Not an exact stable version: '+name);
    const section=Object.hasOwn(pkg.dependencies||{},name)?'dependencies':Object.hasOwn(pkg.devDependencies||{},name)?'devDependencies':null;
    if(!section)throw Error('Unknown direct dependency: '+name);
    pkg[section][name]=version;
  }
  if(dir===root)for(const [name,version] of Object.entries(plan.addAppDev||{})){
    if(!/^\d+\.\d+\.\d+$/.test(version)||Object.hasOwn(pkg.dependencies||{},name)||Object.hasOwn(pkg.devDependencies||{},name))throw Error('Invalid added dependency '+name);
    pkg.devDependencies??={};pkg.devDependencies[name]=version;
  }
  writeFileSync(path,JSON.stringify(pkg,null,2)+'\n');
  const result=spawnSync('npm',['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund'],{cwd:dir,stdio:'inherit'});
  if(result.error||result.status!==0)throw Error('Lockfile resolution failed: '+dir);
}
if(plan.batch==='02b-tailwind4-visual-migration'){
  const css=join(root,'src/index.css');
  const original=readFileSync(css,'utf8');
  const header='@tailwind base;\n@tailwind components;\n@tailwind utilities;';
  if(!original.includes(header))throw Error('Unexpected Tailwind source.');
  writeFileSync(css,original.replace(header,[
    '@import "tailwindcss" source(none);',
    '@config "../tailwind.config.js";',
    '@source "../index.html";',
    '@source "./";',
    '',
    '/* Keep the v3 border, ring and preflight defaults during migration. */',
    '@theme { --default-ring-width: 3px; --default-ring-color: #3b82f6; }',
    '@layer base {',
    '  *, ::after, ::before, ::backdrop, ::file-selector-button { border-color: #e5e7eb; }',
    '  input::placeholder, textarea::placeholder { color: #9ca3af; }',
    '  button, [role="button"] { cursor: pointer; }',
    '}',
    '',
    '/* Retain the v3 visual scales for existing class names. */',
    '@theme {',
    '  --shadow-sm: 0 1px 2px 0 rgb(0 0 0 / 0.05);',
    '  --radius-sm: 0.125rem;',
    '  --blur-sm: 4px;',
    '}',
    '@utility shadow { box-shadow: 0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1); }',
    '@utility rounded { border-radius: 0.25rem; }',
    '@utility blur { filter: blur(8px); }',
    '@utility outline-none { outline: 2px solid transparent; outline-offset: 2px; }',
    '@utility backdrop-blur-sm { backdrop-filter: blur(4px); }',
    '',
  ].join('\n')));
  writeFileSync(join(root,'postcss.config.js'),'export default { plugins: { "@tailwindcss/postcss": {} } };\n');
}
// Only public package manifests and lockfiles are emitted for connector review.
for(const path of ['package.json','package-lock.json','workbench/package.json','workbench/package-lock.json',...(plan.batch==='02b-tailwind4-visual-migration'?['src/index.css','postcss.config.js']:[])]){
  const content=readFileSync(join(root,path),'utf8');
  console.log('ARH_CANDIDATE_SHA256 '+path+' '+createHash('sha256').update(content).digest('hex'));
  for(let i=0;i<content.length;i+=2000)console.log('ARH_CANDIDATE '+path+' '+i+' '+JSON.stringify(content.slice(i,i+2000)));
}
