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
      const url='https://registry.npmjs.org/'+encodeURIComponent(name);
      const stable=v=>typeof v==='string'&&/^\d+\.\d+\.\d+(?:\+[0-9A-Za-z.-]+)?$/.test(v);
      const response=await fetch(url+'/latest',{signal:AbortSignal.timeout(30000)});
      if(!response.ok)throw Error('Registry HTTP '+response.status);
      const data=await response.json();
      if(stable(data.version)){versions.set(name,{latest:data.version,latestTag:data.version});return;}
      // Some packages use a prerelease as the latest tag. Report it separately
      // and choose the highest published non-deprecated stable version.
      const metadata=await fetch(url,{headers:{Accept:'application/vnd.npm.install-v1+json'},signal:AbortSignal.timeout(30000)});
      if(!metadata.ok)throw Error('Registry metadata HTTP '+metadata.status);
      const pack=await metadata.json();
      const candidates=Object.entries(pack.versions||{}).filter(([v,m])=>stable(v)&&!m.deprecated).map(([v])=>v);
      candidates.sort((a,b)=>{const x=a.split('.').map(Number),y=b.split('.').map(Number);return y[0]-x[0]||y[1]-x[1]||y[2]-x[2];});
      if(!candidates.length)throw Error('No published non-deprecated stable release found');
      versions.set(name,{latest:candidates[0],latestTag:typeof data.version==='string'?data.version:null,selection:'stable fallback'});
    }catch(e){versions.set(name,{error:String(e.message||e)});}
  }));
}
for(const row of rows){
  Object.assign(row,versions.get(row.name));
  if(row.error){row.status='unknown';continue;}
  const a=row.installed.split('.').map(Number),b=row.latest.split('.').map(Number);
  const first=b.findIndex((v,i)=>v!==a[i]);
  row.status=first===-1?'current':b[first]<a[first]?'ahead-of-latest-tag':first===0?'major-update':first===1&&a[0]===0?'pre-1.0-breaking-review':first===1?'minor-update':'patch-update';
}
const report={checkedAt:new Date().toISOString(),source:'npm registry latest dist-tags; non-deprecated stable fallback when latest is prerelease',dependencies:rows};
mkdirSync(new URL('../.arh-verification/',import.meta.url),{recursive:true});
writeFileSync(new URL('../.arh-verification/dependency-freshness.json',import.meta.url),JSON.stringify(report,null,2));
console.table(rows.map(({scope,name,installed,latest,status})=>({scope,name,installed,latest,status})));
for(const row of rows)console.log('ARH_VERSION '+JSON.stringify(row));
if(rows.some(r=>r.status==='unknown'))process.exitCode=1;
