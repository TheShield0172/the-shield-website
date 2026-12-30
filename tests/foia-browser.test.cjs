'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const http=require('node:http');
const {chromium}=require('playwright');

test('free FOIA MVP: mobile and desktop selections, download, printable PDF, Michigan draft',async()=>{
 const root=path.resolve(__dirname,'..');
 const mime={'.html':'text/html','.js':'text/javascript','.css':'text/css','.svg':'image/svg+xml','.webp':'image/webp'};
 const server=http.createServer((req,res)=>{
  const name=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  if(!/^(?:assets\/)?[\w.-]+$/.test(name)){res.writeHead(404);return res.end();}
  try{res.setHeader('Content-Type',mime[path.extname(name)]||'application/octet-stream');res.setHeader('Content-Security-Policy',"default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self' https://formspree.io; form-action 'none'; base-uri 'none'; object-src 'none'");res.end(fs.readFileSync(path.join(root,name)));}catch{res.writeHead(404);res.end();}
 });
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 let browser;
 try{
  browser=await chromium.launch({headless:true});
  const page=await browser.newPage({viewport:{width:390,height:844},acceptDownloads:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const origin='http://127.0.0.1:'+server.address().port;
  await page.goto(origin+'/nationwide.html');
  const names=await page.locator('#state option').allTextContents();
  assert.equal(names.length,51);
  for(const width of [390,1280]){
   await page.setViewportSize({width,height:844});
   for(const name of names.slice(1)){
    await page.locator('#state').selectOption({label:name});
    assert.ok((await page.locator('#state-heading').innerText()).startsWith(name+' —'),name);
    assert.ok((await page.locator('#request-template').innerText()).includes(name.toUpperCase()),name);
    const overflow=await page.evaluate(()=>({actual:document.documentElement.scrollWidth,width:window.innerWidth,offenders:[...document.querySelectorAll('body *')].filter(e=>e.getBoundingClientRect().right>window.innerWidth+1).slice(0,8).map(e=>e.tagName+'#'+e.id+'.'+e.className)}));
    assert.ok(overflow.actual<=overflow.width,name+' overflow at '+width+': '+JSON.stringify(overflow));
   }
  }
  await page.locator('#state').selectOption({label:'Georgia'});
  const letter=await page.locator('#request-template').innerText();
  const download=page.waitForEvent('download');
  await page.locator('#download-template').click();
  const file=await download;assert.equal(file.suggestedFilename(),'the-shield-georgia-public-records-request.txt');assert.equal(fs.readFileSync(await file.path(),'utf8'),letter);
  await page.evaluate(()=>window.print=()=>{});
  await page.locator('#print-template').click();
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('main').isVisible(),false);
  assert.equal(await page.locator('#nationwide-print-letter').isVisible(),true);
  assert.equal(await page.locator('#nationwide-print-letter').innerText(),letter);
  const pdf=await page.pdf({format:'Letter',margin:{top:'0.5in',bottom:'0.5in',left:'0.5in',right:'0.5in'}});
  assert.equal(pdf.subarray(0,4).toString(),'%PDF');assert.ok(pdf.length>1000);
  await page.emulateMedia({media:'screen'});
  await page.locator('#state').selectOption('');
  assert.equal(await page.locator('#state-resources').isVisible(),false);
  await page.goto(origin+'/desk.html');
  for(const [id,value] of Object.entries({agency:'Fictional agency',name:'Fictional Tester',contact:'tester@example.invalid',address:'123 Example Road, Example City MI',records:'Fictional meeting records'})) await page.locator('#'+id).fill(value);
  await page.getByRole('button',{name:'Generate my draft'}).click();
  const draft=await page.locator('#draft').inputValue();assert.match(draft,/Fictional meeting records/);
  await page.evaluate(()=>window.print=()=>{});
  await page.locator('#print').click();
  await page.emulateMedia({media:'print'});
  assert.equal(await page.locator('#print-only').innerText(),draft);
  assert.equal(await page.locator('#print-only').isVisible(),true);
  const deskPdf=await page.pdf({format:'Letter'});assert.equal(deskPdf.subarray(0,4).toString(),'%PDF');assert.ok(deskPdf.length>1000);
  assert.deepEqual(errors,[]);
 }finally{if(browser)await browser.close();await new Promise(resolve=>server.close(resolve));}
});
