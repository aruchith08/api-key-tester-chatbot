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
  writeFileSync(path,JSON.stringify(pkg,null,2)+'\n');
  const result=spawnSync('npm',['install','--package-lock-only','--ignore-scripts','--no-audit','--no-fund'],{cwd:dir,stdio:'inherit'});
  if(result.error||result.status!==0)throw Error('Lockfile resolution failed: '+dir);
}
// Only public package manifests and lockfiles are emitted for connector review.
for(const path of ['package.json','package-lock.json','workbench/package.json','workbench/package-lock.json']){
  const content=readFileSync(join(root,path),'utf8');
  console.log('ARH_CANDIDATE_SHA256 '+path+' '+createHash('sha256').update(content).digest('hex'));
  for(let i=0;i<content.length;i+=2000)console.log('ARH_CANDIDATE '+path+' '+i+' '+JSON.stringify(content.slice(i,i+2000)));
}
