import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
const versions=JSON.parse(readFileSync(new URL('./runtime-versions.json',import.meta.url),'utf8'));
const prefix=process.argv[2];
if(!prefix)throw Error('Provide a temporary installation directory.');
const packages=Object.entries(versions).map(([name,version])=>{
  if(!/^(?:@[a-z0-9.-]+\/)?[a-z0-9.-]+$/.test(name)||!/^\d+\.\d+\.\d+$/.test(version))throw Error('Expected exact stable package versions.');
  return name+'@'+version;
});
const result=spawnSync('npm',['install','--prefix',prefix,'--no-save','--ignore-scripts','--no-audit','--no-fund',...packages],{stdio:'inherit'});
if(result.error)throw result.error;
process.exitCode=result.status??1;
