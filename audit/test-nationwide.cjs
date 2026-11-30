'use strict';
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const html=fs.readFileSync(path.join(root,'nationwide.html'),'utf8');
const source=fs.readFileSync(path.join(root,'nationwide.js'),'utf8');
const ledger=JSON.parse(fs.readFileSync(path.join(root,'audit/public-records-ledger.json'),'utf8'));
const names=[...html.matchAll(/<option>([^<]+)<\/option>/g)].map(m=>m[1]);
assert.equal(names.length,50);assert.equal(new Set(names).size,50);
assert.deepEqual([...names].sort(),Object.keys(ledger.states).sort());
function node(){return {children:[],style:{},events:{},hidden:false,textContent:'',value:'',addEventListener(k,f){this.events[k]=f},setAttribute(){},insertBefore(n){this.children.push(n)},appendChild(n){this.children.push(n)},replaceChildren(){this.children=[]},scrollIntoView(){}}}
const ids=Object.fromEntries(['state','state-note','state-resources','state-heading','state-intro','request-template','download-template','print-template','guide-link'].map(k=>[k,node()]));
const document={getElementById:k=>ids[k],createElement:node};
new vm.Script(source,{filename:'nationwide.js'}).runInNewContext({document});
const state=ids.state,panel=ids['state-resources'],verified=panel.children[0];
assert.equal(typeof state.events.change,'function');
for(const name of names){state.value=name;state.events.change();assert.equal(panel.hidden,false,name);assert.ok(ids['state-heading'].textContent.startsWith(name+' —'),name);assert.ok(ids['request-template'].textContent.includes(name.toUpperCase()),name);assert.equal(ids['guide-link'].href,'https://www.rcfp.org/open-government-guide/'+name.toLowerCase().replace(/\s+/g,'-')+'/',name);assert.equal(verified.hidden,false,name);assert.ok(verified.children.length>=4,name);}
state.value='';state.events.change();assert.equal(panel.hidden,true);
console.log('PASS: syntax, 50 state change handlers, profile rendering, guide links, templates, reset; DOM stub, not browser E2E.');
