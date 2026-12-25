(function(root,factory){
  const api=factory();
  if(typeof module==="object" && module.exports) module.exports=api;
  else root.DelModel=api;
})(typeof globalThis!=="undefined"?globalThis:this,function(){
  "use strict";
  const VERSION=1, STORAGE_KEY="lojinha-da-del:v1", ZONE="America/Sao_Paulo";
  const STAGES=["A produzir","Produzido","Embalado","Enviado"];
  const dateFmt=new Intl.DateTimeFormat("en-CA",{timeZone:ZONE,year:"numeric",month:"2-digit",day:"2-digit"});
  function today(now=new Date()){
    const p=Object.fromEntries(dateFmt.formatToParts(now).map(x=>[x.type,x.value]));
    return [p.year,p.month,p.day].join("-");
  }
  function validDate(d){
    if(typeof d!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(d))return false;
    const n=Date.parse(d+"T00:00:00Z");
    return Number.isFinite(n)&&new Date(n).toISOString().slice(0,10)===d;
  }
  function dayDiff(d,base=today()){
    if(!validDate(d)||!validDate(base))throw Error("Data inválida.");
    return Math.round((Date.parse(d+"T00:00:00Z")-Date.parse(base+"T00:00:00Z"))/86400000);
  }
  function plusDays(base,n){
    return new Date(Date.parse(base+"T00:00:00Z")+n*86400000).toISOString().slice(0,10);
  }
  function priority(deadline,base=today()){
    const n=dayDiff(deadline,base);
    if(n<0)return {key:"overdue",label:"Vencido",days:n};
    if(n===0)return {key:"today",label:"Hoje",days:n};
    if(n===1)return {key:"tomorrow",label:"Amanhã",days:n};
    if(n<=3)return {key:"soon",label:"Em "+n+" dias",days:n};
    return {key:"later",label:"Em "+n+" dias",days:n};
  }
  const clean=s=>String(s??"").trim();
  const norm=s=>clean(s).normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("pt-BR").replace(/\s+/g," ");
  const idKey=s=>clean(s).toUpperCase();
  const isText=(s,max,optional=false)=>typeof s==="string"&&s.length<=max&&(optional||s.trim().length>0);
  function checkOrder(o){
    if(!o||!isText(o.id,80)||!validDate(o.deadline)||!Number.isInteger(o.stage)||o.stage<0||o.stage>3||!["demo","manual","shopee"].includes(o.source)||!Array.isArray(o.items)||!o.items.length||o.items.length>100)throw Error("Pedido inválido.");
    for(const i of o.items){if(!i||!isText(i.name,180)||!isText(i.variant,180,true)||!Number.isInteger(i.qty)||i.qty<1||i.qty>9999)throw Error("Peça inválida no pedido "+o.id+".");}
    return {id:clean(o.id),deadline:o.deadline,stage:o.stage,source:o.source,items:o.items.map(i=>({name:clean(i.name),variant:clean(i.variant),qty:i.qty}))};
  }
  function validate(raw){
    if(!raw||raw.version!==VERSION||!Array.isArray(raw.orders)||!Array.isArray(raw.history)||raw.orders.length>10000||raw.history.length>20000)throw Error("Arquivo incompatível com a versão 1.0.");
    const orders=raw.orders.map(checkOrder), seen=new Set();
    for(const o of orders){const key=idKey(o.id);if(seen.has(key))throw Error("Código de pedido duplicado: "+o.id);seen.add(key);}
    const history=raw.history.map(h=>{
      if(!h||!isText(h.orderId,80)||!isText(h.action,260)||typeof h.at!=="string"||!Number.isFinite(Date.parse(h.at)))throw Error("Registro de histórico inválido.");
      return {orderId:h.orderId,action:h.action,at:new Date(h.at).toISOString()};
    });
    return {version:VERSION,orders,history};
  }
  function empty(){return {version:VERSION,orders:[],history:[]};}
  function getDemo(base=today()){
    const demo=[
      ["DEL-001",-1,0,[["Kit Anjinho + Bandeja","Pearl",2]]],
      ["DEL-002",0,0,[["Porta-velas Lotus","Off-white",4],["Bandeja Oval","Off-white",2]]],
      ["DEL-003",1,0,[["Anjinho Mel","Rosé",3]]],
      ["DEL-004",2,0,[["Porta-velas Lotus","Off-white",3],["Bandeja Oval","Golden Charm",2]]],
      ["DEL-005",3,0,[["Porta-lápis Floral","Sálvia",2]]],
      ["DEL-006",5,0,[["Anjinho Mel","Rosé",4],["Bandeja Oval","Off-white",1]]],
      ["DEL-007",0,1,[["Bandeja Oval","Golden Charm",1]]],
      ["DEL-008",1,2,[["Porta-lápis Floral","Fendi",2]]],
      ["DEL-009",-2,3,[["Porta-velas Lotus","Pearl",2]]]
    ];
    return {version:VERSION,orders:demo.map(([id,days,stage,items])=>({id,deadline:plusDays(base,days),stage,source:"demo",items:items.map(([name,variant,qty])=>({name,variant,qty}))})),history:[]};
  }
  function addHistory(state,orderId,action,at=new Date().toISOString()){
    state.history.unshift({orderId,action,at});
    if(state.history.length>20000)state.history.length=20000;
  }
  function addOrder(state,order){
    const o=checkOrder(order);
    if(state.orders.length>=10000)throw Error("Limite local de pedidos atingido.");
    if(state.orders.some(x=>idKey(x.id)===idKey(o.id)))throw Error("Já existe um pedido com esse código.");
    state.orders.push(o);addHistory(state,o.id,"Pedido cadastrado manualmente");return o;
  }
  function setStage(state,id,stage,checked){
    const o=state.orders.find(x=>x.id===id);
    if(!o||!Number.isInteger(stage)||stage<1||stage>3)throw Error("Etapa inválida.");
    if(checked&&stage!==o.stage+1)throw Error("Complete a etapa anterior primeiro.");
    if(!checked&&stage>o.stage)throw Error("Etapa não concluída.");
    const previous=o.stage, next=checked?stage:stage-1;
    if(previous===next)return o;
    o.stage=next;
    addHistory(state,id,checked?"Etapa concluída: "+STAGES[next]:"Correção: "+STAGES[previous]+" → "+STAGES[next]);return o;
  }
  function sorted(orders){return [...orders].sort((a,b)=>a.deadline.localeCompare(b.deadline)||a.id.localeCompare(b.id,"pt-BR",{numeric:true}));}
  function filtered(orders,{query="",prio="all",stage="all",base=today()}={}){
    const q=norm(query);
    return sorted(orders.filter(o=>(!q||norm([o.id,...o.items.flatMap(i=>[i.name,i.variant])].join(" ")).includes(q))&&(prio==="all"||(o.stage<3&&priority(o.deadline,base).key===prio))&&(stage==="all"||String(o.stage)===stage)));
  }
  function consolidate(orders){
    const map=new Map();
    for(const o of orders.filter(x=>x.stage===0)){for(const i of o.items){
      const k=JSON.stringify([norm(i.name),norm(i.variant)]);
      let g=map.get(k);
      if(!g){g={name:i.name,variant:i.variant,qty:0,deadline:o.deadline,orderIds:new Set()};map.set(k,g);}
      g.qty+=i.qty;g.orderIds.add(o.id);
      if(o.deadline<g.deadline)g.deadline=o.deadline;
    }}
    return [...map.values()].map(g=>({...g,orderCount:g.orderIds.size,orderIds:[...g.orderIds]})).sort((a,b)=>a.deadline.localeCompare(b.deadline)||b.qty-a.qty||a.name.localeCompare(b.name,"pt-BR"));
  }
  function metrics(orders,base=today()){
    const pending=orders.filter(o=>o.stage===0);
    return {pending:pending.length,pieces:pending.reduce((n,o)=>n+o.items.reduce((sum,i)=>sum+i.qty,0),0),urgent:orders.filter(o=>o.stage<3&&dayDiff(o.deadline,base)<=1).length,ready:orders.filter(o=>o.stage===1||o.stage===2).length,sent:orders.filter(o=>o.stage===3).length};
  }
  return Object.freeze({VERSION,STORAGE_KEY,ZONE,STAGES,today,validDate,dayDiff,plusDays,priority,checkOrder,validate,empty,getDemo,addOrder,setStage,sorted,filtered,consolidate,metrics,idKey});
});
