const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const base=path.join(__dirname,'..');
const read=f=>fs.readFileSync(path.join(base,f),'utf8');
const tick=()=>new Promise(r=>setTimeout(r,30));
test('dashboard preserves local demo and isolates authenticated cloud mode (mock)',async()=>{
 const dom=new JSDOM(read('index.html'),{url:'http://localhost:8000',runScripts:'outside-only'});
 const w=dom.window;
 try{
  w.eval(read('js/model.js'));w.eval(read('js/shopee.js'));
  const $=id=>w.document.getElementById(id);
  let logged=false, signout, current={version:1,orders:[{id:'PRIVATE-001',source:'manual',deadline:'2026-12-28',stage:0,items:[{name:'Bandeja',variant:'Off-white',qty:3}]}],history:[]};
  w.DelCloud={
   session:async()=>null, onSignOut:fn=>{signout=fn;},
   signIn:async()=>{logged=true;return {user:{email:'teste@example.test'}};},
   signOut:async()=>{logged=false;signout();},
   stores:async()=>[{id:'test-store',name:'Ateliê teste'}],
   load:async()=>JSON.parse(JSON.stringify(current)),
   stage:async(store,id,expected,step,checked)=>{assert.equal(store,'test-store');assert.equal(expected,current.orders[0].stage);w.DelModel.setStage(current,id,step,checked);}
  };
  w.HTMLDialogElement.prototype.showModal=function(){this.open=true;};
  w.HTMLDialogElement.prototype.close=function(){this.open=false;};
  w.eval(read('js/app.js'));await tick();
  assert.equal($('metric-pending').textContent,'6');
  const before=w.localStorage.getItem(w.DelModel.STORAGE_KEY);
  $('cloud-login').click();
  $('cloud-form').elements.email.value='teste@example.test';
  $('cloud-form').elements.password.value='fake-test-password';
  $('cloud-form').dispatchEvent(new w.Event('submit',{bubbles:true,cancelable:true}));await tick();
  assert.equal(logged,true);assert.equal($('connection-mode').textContent,'Modo nuvem');
  assert.equal($('metric-pending').textContent,'1');assert.equal($('backup-export').disabled,true);
  const box=w.document.querySelector('input[data-order="PRIVATE-001"][data-stage="1"]');
  box.checked=true;box.dispatchEvent(new w.Event('change',{bubbles:true}));await tick();
  assert.equal($('metric-pending').textContent,'0');
  assert.equal(w.localStorage.getItem(w.DelModel.STORAGE_KEY),before);
  $('cloud-logout').click();await tick();
  assert.equal(logged,false);assert.equal($('metric-pending').textContent,'6');
  assert.equal($('backup-export').disabled,false);
  assert.ok(!w.document.body.textContent.includes('PRIVATE-001'));
 }finally{w.close();}
});
