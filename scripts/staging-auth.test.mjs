import test from 'node:test';
import assert from 'node:assert/strict';
import {stagingAccess,headerName} from './staging-auth.mjs';
const origins=['https://app.example','https://python.example','https://web.example','https://data.example'];
const keys=['APP','PYTHON','WEB','DATA'];
const env=Object.fromEntries(keys.map((k,i)=>['ARH_STAGING_'+k+'_BYPASS','synthetic_only_fixture_'+i]));
test('staging credentials are exact-origin scoped and redirects are not followed',async()=>{
  const access=stagingAccess(origins,env);
  for(let i=0;i<4;i++){
    await access.request(origins[i]+'/asset',{headers:{authorization:'discard',cookie:'discard',[headerName]:'wrong'},redirect:'follow'},async(url,opts)=>{
      assert.equal(opts.headers.get(headerName),env['ARH_STAGING_'+keys[i]+'_BYPASS']);
      assert.equal(opts.headers.has('cookie'),false);assert.equal(opts.headers.has('authorization'),false);
      assert.equal(opts.redirect,'manual');assert.equal(opts.credentials,'omit');
      return new Response(null,{status:302,headers:{location:'https://unapproved.example'}});
    });
  }
  for(const url of ['https://unapproved.example','https://app.example.evil.example','http://app.example','https://user@app.example'])assert.throws(()=>access.headersFor(url),/Unapproved/);
  assert.equal(access.redact('error '+env.ARH_STAGING_APP_BYPASS),'error [redacted]');
});
test('partial secrets fail closed; public mode sends no authentication',()=>{
  assert.throws(()=>stagingAccess(origins,{ARH_STAGING_APP_BYPASS:'synthetic_only_fixture_0'}),/all four/);
  const access=stagingAccess(origins,{});
  assert.equal(access.protected,false);
  assert.equal(access.headersFor(origins[0],{[headerName]:'discard'}).has(headerName),false);
});

test('protected browser gate rejects incomplete, duplicated, unregistered and failed reports',async()=>{
  const {requiredCases,checkCoverage}=await import('./staging-cases.mjs');
  const passed=requiredCases.map(name=>({name,status:'passed'}));
  assert.ok(requiredCases.some(name=>name.includes('QuickJS')));
  assert.doesNotThrow(()=>checkCoverage(passed));
  assert.throws(()=>checkCoverage(passed.slice(1)),/Missing/);
  assert.throws(()=>checkCoverage([passed[1],...passed.slice(1)]),/Duplicate/);
  assert.throws(()=>checkCoverage([...passed,{name:'unknown',status:'passed'}]),/unregistered/);
  assert.throws(()=>checkCoverage([{...passed[0],status:'failed'},...passed.slice(1)]),/did not pass/);
});
