// Read-only inventory. Compare actual lockfile versions to npm's stable latest tags.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
const json=path=>JSON.parse(readFileSync(new URL(path,import.meta.url),'utf8'));
const rows=[];
for(const [scope,dir] of [['app','../'],['workbench','../workbench/']]){
  const pkg=json(dir+'package.json'),lock=json(dir+'package-lock.json');
  for(const [name,range] of Object.entries({...pkg.dependencies,...pkg.devDependencies})){
    const installed=lock.packages['node_modules/'+name]?.version;
    if(!installed)throw Error('Missing locked dependency '+scope+': '+name);
    rows.push({scope,name,range,installed});
  }
}
for(const [name,installed] of Object.entries(json('./runtime-versions.json')))rows.push({scope:'runtime-ci',name,range:installed,installed});
const names=[...new Set(rows.map(r=>r.name))];
const versions=new Map();
for(let i=0;i<names.length;i+=5){
  await Promise.all(names.slice(i,i+5).map(async name=>{
    try{
      const response=await fetch('https://registry.npmjs.org/'+encodeURIComponent(name)+'/latest',{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('Registry HTTP '+response.status);
      const data=await response.json();
      if(typeof data.version!=='string'||!/^\d+\.\d+\.\d+(?:\+[0-9A-Za-z.-]+)?$/.test(data.version))throw Error('Latest tag does not point to a stable semantic version');
      versions.set(name,{latest:data.version});
    }catch(e){versions.set(name,{error:String(e.message||e)});}
  }));
}
for(const row of rows){
  Object.assign(row,versions.get(row.name));
  if(row.error){row.status='unknown';continue;}
  const a=row.installed.split('.').map(Number),b=row.latest.split('.').map(Number);
  const first=b.findIndex((v,i)=>v!==a[i]);
  row.status=first===-1?'current':b[first]<a[first]?'ahead-of-latest-tag':first===0?'major-update':first===1?'minor-update':'patch-update';
}
const report={checkedAt:new Date().toISOString(),source:'npm registry latest dist-tags',dependencies:rows};
mkdirSync(new URL('../.arh-verification/',import.meta.url),{recursive:true});
writeFileSync(new URL('../.arh-verification/dependency-freshness.json',import.meta.url),JSON.stringify(report,null,2));
console.table(rows.map(({scope,name,installed,latest,status})=>({scope,name,installed,latest,status})));
for(const row of rows)console.log('ARH_VERSION '+JSON.stringify(row));
if(rows.some(r=>r.status==='unknown'))process.exitCode=1;
