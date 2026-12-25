(function(){
  "use strict";
  const cfg=window.DelSupabaseConfig, SDK=window.DelSupabaseSDK;
  if(!SDK||!cfg){window.DelCloud=null;return;}
  const client=SDK.createClient(cfg.url,cfg.publishableKey,{auth:{storage:sessionStorage,persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
  const M=window.DelModel;
  const unwrap=({data,error})=>{if(error)throw new Error(error.message);return data;};
  async function pageAll(queryFactory, limit=10000){
    const result=[];
    while(result.length<=limit){
      const start=result.length;
      const page=unwrap(await queryFactory().range(start,start+499));
      result.push(...page);
      if(page.length<500)break;
    }
    if(result.length>limit)throw Error("Limite de leitura atingido. Nenhum dado parcial foi carregado.");
    return result;
  }
  async function stores(){
    return unwrap(await client.from("stores").select("id,name").order("name").order("id"));
  }
  async function load(storeId){
    const orders=await pageAll(()=>client.from("orders").select("id,code,deadline,stage,source").eq("store_id",storeId).order("deadline").order("id"));
    // Limit embedded result sets per order via a separate paginated read.
    const items=await pageAll(()=>client.from("order_items").select("order_id,name,variant,qty,orders!inner(store_id)").eq("orders.store_id",storeId).order("id"),100000);
    const history=await pageAll(()=>client.from("order_history").select("action,at,orders!inner(code,store_id)").eq("orders.store_id",storeId).order("at",{ascending:false}).order("id",{ascending:false}),20000);
    const byOrder=new Map();
    for(const i of items){if(!byOrder.has(i.order_id))byOrder.set(i.order_id,[]);byOrder.get(i.order_id).push({name:i.name,variant:i.variant,qty:i.qty});}
    return M.validate({version:1,orders:orders.map(o=>({id:o.code,deadline:o.deadline,stage:o.stage,source:o.source,items:byOrder.get(o.id)||[]})),history:history.map(h=>({orderId:h.orders.code,action:h.action,at:h.at}))});
  }
  window.DelCloud=Object.freeze({
    signIn:async(email,password)=>unwrap(await client.auth.signInWithPassword({email,password})),
    signOut:async()=>unwrap(await client.auth.signOut({scope:"local"})),
    session:async()=>unwrap(await client.auth.getSession()).session,
    onSignOut:fn=>client.auth.onAuthStateChange(event=>{if(event==="SIGNED_OUT")fn();}),
    stores, load,
    add:async(storeId,order)=>unwrap(await client.rpc("del_create_order",{p_store:storeId,p_code:order.id,p_deadline:order.deadline,p_items:order.items})),
    stage:async(storeId,id,expected,step,checked)=>unwrap(await client.rpc("del_set_stage",{p_store:storeId,p_code:id,p_expected:expected,p_step:step,p_checked:checked}))
  });
})();
