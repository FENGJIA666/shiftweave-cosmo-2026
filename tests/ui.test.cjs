'use strict';
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL}=require('node:url');
const {chromium}=require('playwright');
const url=pathToFileURL(path.resolve(__dirname,'..','index.html')).href+'?demo=1';
async function run(browser, width, touch) {
  const context=await browser.newContext({offline:true,acceptDownloads:true,hasTouch:touch,isMobile:touch,viewport:{width,height:760}});
  const page=await context.newPage();
  const errors=[], network=[];
  page.on('request',r=>{if(/^https?:/.test(r.url()))network.push(r.url());});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('dialog',d=>d.accept());
  page.setDefaultTimeout(3000);
  await page.addInitScript(()=>{window.print=()=>{window.printRequested=true;};});
  await page.goto(url);
  const element=id=>page.locator('#'+id);
  const has=id=>element(id).count();
  const text=id=>element(id).innerText();
  async function tabTo(id) {
    for(let i=0;i<100;i++){
      if(await page.evaluate(()=>document.activeElement.id)===id)return;
      await page.keyboard.press('Tab');
    }
    throw Error('Tab could not reach '+id);
  }
  const click=async id=>{
    if(touch)await element(id).tap();
    else {await tabTo(id);await page.keyboard.press('Enter');}
  };
  const fit=async()=>assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  await fit();await click('edit');
  if(touch)await element('name').fill('Club night');
  else {await tabTo('name');await page.keyboard.press('ControlOrMeta+A');await page.keyboard.type('Club night');}
  await click('update');assert.equal(await text('title'),'Club night');
  await click('absent-0');await click('find');await fit();
  assert.match(await text('repair'),/2 \/ 3/);assert.match(await text('repair'),/3 \/ 3/);
  assert.equal(await text('number'),'2 / 3');
  await click('lock-1');assert.equal(await has('apply'),0);
  await click('find');assert.match(await text('repair'),/Door stays open/);assert.equal(await has('apply'),0);
  await click('lock-1');await click('find');await click('apply');assert.equal(await text('number'),'3 / 3');
  await click('undo');assert.equal(await text('number'),'2 / 3');
  await click('find');await click('apply');
  await click('save');
  await click('print');assert.equal(await page.evaluate(()=>window.printRequested),true);
  await page.emulateMedia({media:'print'});
  assert.match(await text('handoff'),/Casey/);assert.ok(await element('handoff').isVisible());
  assert.ok(!(await element('posts').isVisible()));await page.emulateMedia({media:'screen'});
  const ready=page.waitForEvent('download');await click('export');const file=await ready;
  const exported=JSON.parse(require('node:fs').readFileSync(await file.path(),'utf8'));
  assert.deepEqual(exported.owners,[1,2,3]);assert.equal(exported.name,'Club night');
  await click('reset');await click('open');await click('local');assert.equal(await text('title'),'Club night');
  await click('reset');await click('open');
  await element('import').setInputFiles({name:'shift.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(exported))});
  await element('files').waitFor({state:'hidden'});assert.equal(await text('number'),'3 / 3');
  await click('reset');await click('absent-0');await click('find');await click('edit');
  await element('skill-3-0').check();await click('update');assert.equal(await has('apply'),0);
  await click('find');assert.match(await text('repair'),/No improvement over direct cover/);
  await click('edit');await element('owner-0').selectOption('1');await click('update');
  assert.match(await text('error'),/cannot hold two/);await click('cancel');
  await click('reset');await click('absent-0');await click('absent-2');await click('find');
  assert.match(await text('repair'),/1 post still open/);await click('apply');assert.match(await text('repair'),/1 still open/);
  await click('edit');await click('addrole');await element('role-3').fill('Lighting');
  await click('addperson');await element('alias-4').fill('Kit');await element('skill-4-3').check();await click('update');
  await fit();assert.match(await text('posts'),/Lighting/);
  assert.deepEqual(errors,[]);assert.deepEqual(network,[]);
  console.log(width,touch?'touch':'keyboard','passed, no HTTP requests');
  await context.close();
}
(async()=>{
  const browser=await chromium.launch({channel:process.env.BROWSER_CHANNEL||'chrome',args:['--disable-background-networking']});
  try{for(const width of [1366,360,320,390])await run(browser,width,width===320||width===390);}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
