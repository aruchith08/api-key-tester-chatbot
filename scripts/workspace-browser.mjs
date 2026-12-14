import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';

export async function verifyWorkspace(page,web,app){
  await page.goto(web);
  const button=name=>page.getByRole('button',{name,exact:true});
  const source=page.locator('#project-source');
  const files={'App.jsx':'export default function App(){return <p>first</p>}', 'lib/data.json':'"hidden fixture"'};
  await source.fill(JSON.stringify({version:1,kind:'react',files}));
  await page.getByLabel('Search project').fill('hidden');
  await button('lib/data.json:1').click();
  assert.equal(await page.getByLabel('File contents').inputValue(),files['lib/data.json']);
  await page.getByText('Git history and bundle',{exact:true}).click();
  const commit=async title=>{
    await page.getByLabel('Commit message').fill(title);
    await button('Record local commit').click();
    await page.getByText(title,{exact:true}).waitFor();
  };
  await commit('Initial fixture');
  await page.getByText('Review changes and export Git patch',{exact:true}).click();
  await page.getByLabel('Task instructions').fill('Replace first with second');
  await page.getByLabel('Include App.jsx').check();
  await button('Prepare task').click();
  const context=JSON.parse(await page.getByLabel('Selected context').textContent());
  assert.deepEqual(Object.keys(context.files),['App.jsx']);
  assert.ok(!JSON.stringify(context).includes('hidden fixture'));
  const taskDownload=page.waitForEvent('download');
  await button('Export selected context').click();
  const taskFile=await taskDownload;
  assert.equal(taskFile.suggestedFilename(),'agent-task.json');
  const chunks=[];
  for await(const chunk of await taskFile.createReadStream())chunks.push(chunk);
  const buffer=Buffer.concat(chunks);
  assert.deepEqual(JSON.parse(buffer.toString()),context);
  const chat=await page.context().newPage();
  try{
    await chat.goto(app);
    const draft=chat.getByRole('textbox',{name:'Chat message',exact:true});
    await draft.fill('Review draft');
    await chat.getByRole('button',{name:'Tools',exact:true}).click();
    const upload=chat.getByLabel('Import agent task');
    await upload.setInputFiles({name:'agent-task.json',mimeType:'application/json',buffer});
    const preview=chat.getByLabel('Review task context');
    await preview.waitFor();
    assert.deepEqual(JSON.parse(await preview.textContent()),context);
    assert.equal(await draft.inputValue(),'Review draft');
    await chat.getByRole('button',{name:'Add reviewed task to draft'}).click();
    assert.equal(await draft.inputValue(),'Review draft\n'+buffer.toString());
    assert.equal(await chat.locator('[data-arh-message]').count(),0);
    assert.equal(await chat.getByRole('button',{name:'Agent off',exact:true}).getAttribute('aria-pressed'),'false');
    await chat.getByRole('button',{name:'Tools',exact:true}).click();
    assert.equal(await preview.count(),0);
  }finally{await chat.close();}
  const propose=async(path,after)=>{
    await page.getByLabel('Change proposal').fill(JSON.stringify({version:1,kind:'react',changes:[{path,before:files[path],after}]}));
    await button('Review proposal').click();
  };
  await propose('lib/data.json',null);
  await page.getByRole('status').filter({hasText:'exceeds the selected file permissions'}).waitFor();
  assert.equal(await button('Apply reviewed changes').count(),0);
  const updated=files['App.jsx'].replace('first','second');
  await propose('App.jsx',updated);
  page.once('dialog',dialog=>dialog.accept());
  await button('Apply reviewed changes').click();
  assert.equal(JSON.parse(await source.inputValue()).files['App.jsx'],updated);
  await page.getByText('Modified · App.jsx',{exact:true}).waitFor();
  await commit('Reviewed fixture');
  const downloaded=page.waitForEvent('download');
  page.once('dialog',dialog=>dialog.accept());
  await button('Export Git bundle').click();
  const download=await downloaded;
  assert.equal(download.suggestedFilename(),'arh-workspace.bundle');
  const dir=mkdtempSync(join(tmpdir(),'arh-browser-git-'));
  try{
    await download.saveAs(join(dir,'test.bundle'));
    const git=(...args)=>execFileSync('git',args,{cwd:dir,env:{PATH:process.env.PATH,HOME:dir,GIT_CONFIG_NOSYSTEM:'1',GIT_ALLOW_PROTOCOL:'file'},timeout:10000,encoding:'utf8',stdio:['ignore','pipe','pipe']});
    git('init','-q','--object-format=sha1');
    git('bundle','verify','test.bundle');
    git('fetch','-q','test.bundle','refs/heads/arh/workspace:refs/heads/review');
    git('fsck','--strict','--no-dangling');
    assert.equal(git('show','review:App.jsx'),updated);
    assert.equal(git('show','review^:App.jsx'),files['App.jsx']);
  }finally{rmSync(dir,{recursive:true,force:true});}
  page.once('dialog',dialog=>dialog.accept());
  await button('Undo last proposal').click();
  assert.deepEqual(JSON.parse(await source.inputValue()).files,files);
  assert.equal(await page.locator('iframe').count(),0);
}
