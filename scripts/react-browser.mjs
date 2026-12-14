import assert from 'node:assert/strict';

// Run the same interactive fixture locally and against the authenticated host.
export async function verifyReact(page,web){
  await page.goto(web);
  const button=name=>page.getByRole('button',{name,exact:true});
  const project=page.locator('#project-source');
  const editor=page.getByLabel('File contents');
  const iframe=page.locator('iframe[title="Interactive React output"]');
  const preview=page.frameLocator('iframe[title="Interactive React output"]');
  const review=()=>button('Review and run React').click();
  const approve=()=>button('Run reviewed React').click();
  const code="import Counter from './ui/Counter';export default function App(){return <Counter initial={6}/>}";
  await project.fill(JSON.stringify({version:1,kind:'react',files:{
    'App.jsx':code,
    'ui/Counter.tsx':"import {useState} from 'react';export default function Counter({initial}:{initial:number}){const [n,set]=useState(initial);console.log(typeof fetch,typeof document,typeof indexedDB,typeof process);return <button onClick={()=>set(n*7)}>{n}</button>}"
  }}));
  await review();
  const modal=page.getByRole('dialog',{name:'Review React',exact:true});
  await modal.getByText('ui/Counter.tsx',{exact:true}).waitFor();
  assert.equal(await modal.getByRole('checkbox').isChecked(),false);
  await modal.getByRole('button',{name:'Cancel'}).click();
  assert.equal(await iframe.count(),0);
  await review();
  await modal.getByRole('checkbox').check();
  await approve();
  await preview.getByRole('button',{name:'6',exact:true}).click();
  await preview.getByRole('button',{name:'42',exact:true}).waitFor();
  assert.equal(await iframe.getAttribute('sandbox'),'allow-same-origin');
  assert.match(await page.getByLabel('React console').textContent(),/undefined undefined undefined undefined/);
  await editor.fill(code.replace('{6}','{9}'));
  await preview.getByRole('button',{name:'9',exact:true}).waitFor();
  await button('Stop interactive preview').click();
  assert.equal(await iframe.count(),0);
  await review();await approve();
  await preview.getByRole('button',{name:'9',exact:true}).waitFor();
  await editor.fill(code);
  assert.equal(await iframe.count(),0);
  await page.getByText('Offline packages',{exact:true}).click();
  await button('Enable Day.js').click();
  const lock=JSON.parse(await project.inputValue()).files['arh.dependencies.json'];
  assert.deepEqual(JSON.parse(lock),{dayjs:'1.11.23'});
  await page.getByLabel('Active file').selectOption('App.jsx');
  await editor.fill("import dayjs from 'dayjs';export default function App(){return <p>{dayjs('2026-03-24').year()}</p>}");
  await review();await approve();
  await preview.getByText('2026',{exact:true}).waitFor();
  await button('Stop interactive preview').click();
  page.once('dialog',dialog=>dialog.accept());
  await button('Remove Day.js').click();
  assert.equal(Object.hasOwn(JSON.parse(await project.inputValue()).files,'arh.dependencies.json'),false);
}
