const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {PGlite}=require('@electric-sql/pglite');
const A='11111111-1111-4111-8111-111111111111', B='22222222-2222-4222-8222-222222222222', SA='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', SB='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
test('migration, access isolation, atomic order creation and concurrency',async()=>{
 const db=new PGlite();
 try{
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema auth to anon,authenticated,service_role;
    insert into auth.users values ('${A}'),('${B}');
  `);
  const files=fs.readdirSync(path.join(__dirname,'../supabase/migrations')).filter(x=>x.endsWith('.sql'));
  for(const f of files) await db.exec(fs.readFileSync(path.join(__dirname,'../supabase/migrations',f),'utf8'));
  await db.exec(`insert into public.stores(id,name) values ('${SA}','Loja A'),('${SB}','Loja B'); insert into public.store_members values ('${SA}','${A}','owner'),('${SB}','${B}','operator');`);
  await db.exec("set role anon");
  await assert.rejects(db.query('select * from public.orders'),/permission denied/);
  await db.exec(`reset role; set role authenticated; set request.jwt.claim.sub='${A}'`);
  assert.equal((await db.query('select name from public.stores')).rows[0].name,'Loja A');
  const items=JSON.stringify([{name:'Bandeja',variant:'Rosé',qty:3}]);
  const create=(store,code,itemsJson=items)=>db.query('select public.del_create_order($1,$2,$3,$4)',[store,code,'2026-12-28',itemsJson]);
  await assert.rejects(create(SB,'X'),/Acesso negado/);
  await assert.rejects(create(SA,'BAD',JSON.stringify([{name:'OK',variant:'',qty:2},{name:'Invalid',variant:'',qty:0}])));
  assert.equal((await db.query('select * from public.orders')).rows.length,0);
  await create(SA,'DEL-001');
  await assert.rejects(create(SA,' del-001 '),/duplicate key/);
  await assert.rejects(db.query("update public.orders set stage=3"),/permission denied/);
  const stage=(expected,step,checked)=>db.query('select public.del_set_stage($1,$2,$3::smallint,$4::smallint,$5)',[SA,'DEL-001',expected,step,checked]);
  await assert.rejects(stage(0,2,true),/etapa anterior/);
  await stage(0,1,true);await assert.rejects(stage(0,1,true),/outro dispositivo/);
  await stage(1,2,true);await stage(2,3,true);await stage(3,1,false);
  assert.equal((await db.query('select stage from public.orders')).rows[0].stage,0);
  assert.equal((await db.query('select * from public.order_history')).rows.length,5);
  assert.equal((await db.query('select qty from public.order_items')).rows[0].qty,3);
  await db.exec(`set request.jwt.claim.sub='${B}'`);
  for(const table of ['orders','order_items','order_history']) assert.equal((await db.query('select * from public.'+table)).rows.length,0);
  await assert.rejects(stage(0,1,true),/Acesso negado/);
 }finally{await db.close();}
});
