const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const M=require(fs.existsSync(path.join(__dirname,'../js/model.js'))?'../js/model.js':'../dist/js/model.js');
const BASE='2026-12-25';
test('prioridades e fuso horário',()=>{
  assert.equal(M.today(new Date('2026-12-26T01:00:00Z')),BASE);
  assert.deepEqual([-1,0,1,2,3,4].map(n=>M.priority(M.plusDays(BASE,n),BASE).key),['overdue','today','tomorrow','soon','soon','later']);
  assert.equal(M.validDate('2026-02-30'),false);
});
test('ordena e filtra por prazo, busca e etapa',()=>{
  const data=M.getDemo(BASE);
  assert.deepEqual(M.filtered(data.orders,{stage:'0',base:BASE}).map(x=>x.id),['DEL-001','DEL-002','DEL-003','DEL-004','DEL-005','DEL-006']);
  assert.equal(M.filtered(data.orders,{query:'LOTUS',base:BASE}).length,3);
  assert.equal(M.filtered(data.orders,{prio:'today',base:BASE}).length,2);
  assert.equal(M.filtered(data.orders,{stage:'3',base:BASE}).length,1);
});
test('consolidação agrupa variações e conserva quantidades',()=>{
  const s=M.getDemo(BASE);
  const g=M.consolidate(s.orders);
  assert.equal(g.find(x=>x.name==='Porta-velas Lotus'&&x.variant==='Off-white').qty,7);
  assert.equal(g.find(x=>x.name==='Porta-velas Lotus'&&x.variant==='Off-white').deadline,BASE);
  assert.equal(g.reduce((sum,x)=>sum+x.qty,0),23);
  assert.deepEqual(M.metrics(s.orders,BASE),{pending:6,pieces:23,urgent:5,ready:2,sent:1});
});
test('etapas devem seguir sequência; correção reverte subsequentes',()=>{
  const s=M.getDemo(BASE);
  assert.throws(()=>M.setStage(s,'DEL-001',3,true));
  M.setStage(s,'DEL-001',1,true);
  assert.equal(M.metrics(s.orders,BASE).pending,5);
  assert.equal(M.metrics(s.orders,BASE).pieces,21);
  M.setStage(s,'DEL-001',2,true);
  M.setStage(s,'DEL-001',3,true);
  assert.equal(M.metrics(s.orders,BASE).sent,2);
  M.setStage(s,'DEL-001',1,false);
  assert.equal(s.orders.find(x=>x.id==='DEL-001').stage,0);
  assert.equal(s.history.length,4);
});
test('cadastro manual, duplicatas e backup válido',()=>{
  const s=M.empty(), o={id:'X-1',deadline:BASE,stage:0,source:'manual',items:[{name:'Bandeja',variant:'Rosé',qty:2}]};
  M.addOrder(s,o);
  assert.throws(()=>M.addOrder(s,{...o,id:' x-1 '}),/existe/);
  assert.throws(()=>M.addOrder(s,{...o,id:'x2',items:[{name:'A',variant:'',qty:0}]}));
  assert.deepEqual(M.validate(JSON.parse(JSON.stringify(s))),s);
  assert.throws(()=>M.validate({...s,orders:[o,o]}));
  assert.throws(()=>M.validate({version:2,orders:[],history:[]}));
});
