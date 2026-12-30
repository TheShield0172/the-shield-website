// Run: node --test tests/nationwide.test.cjs (Node 18+; no dependencies)
const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const root=path.join(__dirname,'..');
const js=fs.readFileSync(path.join(root,'nationwide.js'),'utf8');
const html=fs.readFileSync(path.join(root,'nationwide.html'),'utf8');
const expected='Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming'.split('|');
function element(){return {children:[],style:{},listeners:{},value:'',textContent:'',hidden:false,setAttribute(k,v){this[k]=v},appendChild(n){this.children.push(n);return n},insertBefore(n){return this.appendChild(n)},replaceChildren(){this.children=[]},addEventListener(k,f){this.listeners[k]=f},scrollIntoView(){},dispatch(k){this.listeners[k]()}}}
test('syntax and all 50 real selection handlers',()=>{
 const script=new vm.Script(js);
 const select=html.match(/<select\b[^>]*id="state"[^>]*>([\s\S]*?)<\/select>/);
 assert.ok(select,'state select missing');
 const options=[...select[1].matchAll(/<option(?:\s[^>]*)?>([^<]*)<\/option>/g)].map(m=>m[1]).filter(x=>expected.includes(x));
 assert.deepEqual(options,expected);
 const ids=Object.fromEntries(['state','state-note','state-resources','state-heading','state-intro','request-template','download-template','print-template','guide-link'].map(k=>[k,element()]));
 script.runInNewContext({document:{getElementById:k=>ids[k],createElement:element}});
 const panel=ids['state-resources'], verified=panel.children.find(n=>n.id==='verified-state');
 assert.ok(verified);
 for(const name of options){
  ids.state.value=name;ids.state.dispatch('change');
  assert.equal(panel.hidden,false,name);
  assert.ok(ids['state-heading'].textContent.startsWith(name+' —'),name);
  assert.ok(ids['request-template'].textContent.includes(name.toUpperCase()),name);
  assert.equal(ids['guide-link'].href,'https://www.rcfp.org/open-government-guide/'+name.toLowerCase().replace(/\s+/g,'-')+'/');
  assert.equal(verified.hidden,false,name+' missing profile');
  assert.ok(verified.children.some(n=>typeof n.href==='string'&&n.href.startsWith('https://')),name+' missing links');
 }
 ids.state.value='';ids.state.dispatch('change');assert.equal(panel.hidden,true);
});

test('all 50 blank letters download and print the selected draft, and reset blocks stale output',async()=>{
 const ids=Object.fromEntries(['state','state-note','state-resources','state-heading','state-intro','request-template','download-template','print-template','guide-link','nationwide-print-letter'].map(k=>[k,element()]));
 const body=element(), files=[], printed=[], revoked=[], blobs=[];
 const doc={getElementById:k=>ids[k],body,createElement(tag){const n=element();if(tag==='a'){n.click=()=>files.push({filename:n.download,url:n.href});n.remove=()=>{};}return n;}};
 const context={document:doc,Blob,URL:{createObjectURL(blob){blobs.push(blob);return 'blob:letter-'+blobs.length;},revokeObjectURL(url){revoked.push(url);}},setTimeout(fn){fn();},window:{print(){printed.push(ids['nationwide-print-letter'].textContent);}}};
 new vm.Script(js).runInNewContext(context);
 assert.match(html,/<pre id="nationwide-print-letter" aria-hidden="true"><\/pre>/);
 assert.doesNotMatch(html,/\sstyle="/,'CSP blocks inline HTML styles');
 const css=fs.readFileSync(path.join(root,'styles.css'),'utf8');
 assert.match(css,/@media print\{body:has\(#nationwide-print-letter\)>\*:not\(#nationwide-print-letter\)\{display:none!important\}/);
 for(const name of expected){
  ids.state.value=name;ids.state.dispatch('change');
  const letter=ids['request-template'].textContent;
  assert.match(letter,/GENERAL STARTING DRAFT; NOT LEGALLY REVIEWED/);
  assert.ok(ids['state-resources'].children[0].children.some(n=>n.textContent.includes('state as a whole has not passed the full audit')));
  ids['download-template'].dispatch('click');ids['print-template'].dispatch('click');
  assert.equal(files.at(-1).filename,'the-shield-'+name.toLowerCase().replace(/\s+/g,'-')+'-public-records-request.txt');
  assert.equal(await blobs.at(-1).text(),letter);
  assert.equal(printed.at(-1),letter);
 }
 assert.equal(files.length,50);assert.equal(printed.length,50);assert.equal(revoked.length,50);
 ids.state.value='';ids.state.dispatch('change');
 assert.equal(ids['nationwide-print-letter'].textContent,'');assert.equal(ids['request-template'].textContent,'');
 ids['download-template'].dispatch('click');ids['print-template'].dispatch('click');
 assert.equal(files.length,50);assert.equal(printed.length,50);
});
