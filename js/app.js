(function(){
  "use strict";
  const M=window.DelModel, $=id=>document.getElementById(id);
  let state, storageIssue="", toastTimer, historyExpanded=false, currentDay=M.today();
  function readLocal(){
    try{
      const raw=localStorage.getItem(M.STORAGE_KEY);
      if(raw===null) return M.getDemo();
      return M.validate(JSON.parse(raw));
    }catch(err){storageIssue="Não foi possível ler os dados locais. Importe um backup ou restaure a demonstração. Os dados antigos não foram sobrescritos.";return M.empty();}
  }
  state=readLocal();
  function save(){
    try{localStorage.setItem(M.STORAGE_KEY,JSON.stringify(state));storageIssue="";return true;}
    catch(err){storageIssue="Não foi possível salvar. As alterações estão apenas em memória; exporte um backup antes de fechar.";return false;}
  }
  if(!storageIssue) save();
  function escape(value){return String(value??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
  function notify(msg,error=false){
    const t=$("toast");t.textContent=msg;t.classList.toggle("error",error);t.hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>{t.hidden=true;},4200);
  }
  function persist(message){const ok=save();render();notify(ok?message:storageIssue,!ok);}
  function fmtDate(date){return date.split("-").reverse().join("/");}
  function priorityMarkup(o){
    if(o.stage===3)return '<span class="sent-label">Enviado</span><span class="deadline-date">Prazo: '+fmtDate(o.deadline)+'</span>';
    const p=M.priority(o.deadline,currentDay);
    return '<span class="priority '+p.key+'">'+escape(p.label)+'</span><span class="deadline-date">'+fmtDate(o.deadline)+'</span>';
  }
  function orderRow(o){
    const items=o.items.map(i=>'<div class="order-item"><span class="qty">'+i.qty+'×</span><div><strong>'+escape(i.name)+'</strong>'+(i.variant?'<span class="variation">'+escape(i.variant)+'</span>':'')+'</div></div>').join("");
    const steps=[1,2,3].map((stage)=>'<label class="step"><input type="checkbox" data-order="'+escape(o.id)+'" data-stage="'+stage+'" aria-label="'+escape(M.STAGES[stage]+' — '+o.id)+'" '+(o.stage>=stage?'checked':'')+' '+(stage>o.stage+1?'disabled':'')+'><span>'+["","Produção","Embalagem","Envio"][stage]+'</span></label>').join("");
    return '<tr><td><div class="order-id">#'+escape(o.id)+(o.source==="demo"?'<span class="sample">Exemplo</span>':'')+'</div>'+items+'</td><td>'+priorityMarkup(o)+'</td><td><div class="steps">'+steps+'</div></td></tr>';
  }
  function renderOrders(){
    const orders=M.filtered(state.orders,{query:$("search").value,prio:$("priority-filter").value,stage:$("stage-filter").value,base:currentDay});
    const pending=orders.filter(o=>o.stage===0),complete=orders.filter(o=>o.stage>0).sort((a,b)=>Number(a.stage===3)-Number(b.stage===3));
    $("queue-body").innerHTML=pending.map(orderRow).join("");
    $("complete-body").innerHTML=complete.map(orderRow).join("");
    $("queue-count").textContent=pending.length;
    $("complete-count").textContent=complete.length;
    $("queue-empty").hidden=!!pending.length;
    $("queue-empty").textContent=state.orders.some(o=>o.stage===0)?"Nenhum pedido a produzir corresponde aos filtros.":"Não há pedidos a produzir. Adicione um pedido para começar.";
    $("complete-empty").hidden=!!complete.length;
    $("complete-empty").textContent=state.orders.some(o=>o.stage>0)?"Nenhum pedido concluído corresponde aos filtros.":"Os pedidos aparecem aqui quando a produção é marcada.";
  }
  function renderPieces(){
    const pieces=M.consolidate(state.orders),max=Math.max(1,...pieces.map(p=>p.qty));
    $("pieces-list").innerHTML=pieces.length?pieces.map(p=>{
      const pr=M.priority(p.deadline,currentDay);
      return '<div class="piece-row"><div class="piece-name"><strong>'+escape(p.name)+'</strong><span class="piece-number">'+p.qty+'</span></div><div class="piece-info"><span>'+escape(p.variant||"Sem variação")+' · '+p.orderCount+' pedido'+(p.orderCount===1?"":"s")+'</span><span class="priority '+pr.key+'">'+escape(pr.label)+'</span></div><div class="bar" aria-hidden="true"><div style="width:'+100*p.qty/max+'%"></div></div></div>';
    }).join(""):'<div class="empty">Nenhuma peça pendente.</div>';
  }
  function renderHistory(){
    const list=historyExpanded?state.history:state.history.slice(0,5);
    const fmt=new Intl.DateTimeFormat("pt-BR",{dateStyle:"short",timeStyle:"short",timeZone:M.ZONE});
    $("history-list").innerHTML=list.length?list.map(h=>'<div class="history-row"><span><strong>#'+escape(h.orderId)+'</strong> · '+escape(h.action)+'</span><time datetime="'+escape(h.at)+'">'+fmt.format(new Date(h.at))+'</time></div>').join(""):'<p class="empty">Nenhuma alteração registrada ainda.</p>';
    $("toggle-history").textContent=historyExpanded?"Mostrar recentes":"Ver histórico completo";
    $("toggle-history").setAttribute("aria-expanded",String(historyExpanded));
    $("toggle-history").disabled=state.history.length<=5;
  }
  function render(){
    currentDay=M.today();
    $("today").textContent=new Intl.DateTimeFormat("pt-BR",{dateStyle:"full",timeZone:M.ZONE}).format(new Date());
    const m=M.metrics(state.orders,currentDay);
    $("metric-pending").textContent=m.pending;$("metric-pieces").textContent=m.pieces+" peça"+(m.pieces===1?"":"s")+" pendente"+(m.pieces===1?"":"s");$("metric-urgent").textContent=m.urgent;$("metric-ready").textContent=m.ready;$("metric-sent").textContent=m.sent;$("pieces-total").textContent=m.pieces;
    const demos=state.orders.filter(o=>o.source==="demo").length;
    $("data-info").textContent=(demos?demos+" pedido"+(demos===1?"":"s")+" fictício"+(demos===1?"":"s")+" na demonstração. ":"")+"Dados locais; Shopee não conectada.";
    $("storage-status").textContent=storageIssue||"Alterações salvas neste navegador. Faça backups regularmente.";
    $("storage-status").classList.toggle("error",!!storageIssue);
    renderOrders();renderPieces();renderHistory();
  }
  $("shopee-link").href=window.DelShopee.sellerUrl;
  for(const id of ["search","priority-filter","stage-filter"])$(id).addEventListener(id==="search"?"input":"change",renderOrders);
  $("clear-filters").addEventListener("click",()=>{$("search").value="";$("priority-filter").value="all";$("stage-filter").value="all";renderOrders();});
  document.addEventListener("change",event=>{
    const input=event.target;
    if(!input.matches("input[data-order][data-stage]"))return;
    try{
      const id=input.dataset.order,stage=Number(input.dataset.stage),checked=input.checked;
      M.setStage(state,id,stage,checked);
      persist(checked?M.STAGES[stage]+" · #"+id:"Etapa corrigida · #"+id);
      const rowInput=[...document.querySelectorAll("input[data-order]")].find(n=>n.dataset.order===id&&Number(n.dataset.stage)===stage);
      if(rowInput&&event.isTrusted)rowInput.focus({preventScroll:true});
    }catch(err){notify(err.message,true);render();}
  });
  $("toggle-history").addEventListener("click",()=>{historyExpanded=!historyExpanded;renderHistory();});
  function addItem(){
    if($("item-list").children.length>=100){notify("Limite de 100 tipos de peças por pedido.",true);return;}
    const row=document.createElement("div");row.className="item-fields";
    row.innerHTML='<label>Produto<input class="item-name" maxlength="180" required placeholder="Nome da peça"></label><label>Variação<input class="item-variant" maxlength="180" placeholder="Cor / modelo"></label><label>Qtd.<input class="item-qty" type="number" min="1" max="9999" step="1" value="1" required></label><button class="remove-item" type="button" aria-label="Remover peça">×</button>';
    row.querySelector("button").addEventListener("click",()=>{if($("item-list").children.length>1)row.remove();else notify("Mantenha ao menos uma peça no pedido.",true);});
    $("item-list").append(row);
  }
  $("add-order").addEventListener("click",()=>{
    $("order-form").reset();$("item-list").replaceChildren();addItem();$("form-error").textContent="";$("order-form").elements.deadline.value=M.today();$("order-dialog").showModal();
  });
  $("add-item").addEventListener("click",addItem);
  for(const id of ["cancel-dialog","close-dialog"])$(id).addEventListener("click",()=>$("order-dialog").close());
  $("order-form").addEventListener("submit",e=>{
    e.preventDefault();
    const form=e.currentTarget,items=[...$("item-list").children].map(r=>({name:r.querySelector(".item-name").value,variant:r.querySelector(".item-variant").value,qty:Number(r.querySelector(".item-qty").value)}));
    try{
      const o=M.addOrder(state,{id:form.elements.orderId.value,deadline:form.elements.deadline.value,items,stage:0,source:"manual"});
      $("order-dialog").close();$("clear-filters").click();persist("Pedido #"+o.id+" cadastrado.");
    }catch(err){$("form-error").textContent=err.message;}
  });
  $("backup-export").addEventListener("click",()=>{
    const data=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(data),a=document.createElement("a");
    a.href=url;a.download="lojinha-da-del-backup-"+M.today()+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify("Backup exportado.");
  });
  $("backup-import").addEventListener("click",()=>$("backup-file").click());
  $("backup-file").addEventListener("change",async e=>{
    const file=e.target.files[0];e.target.value="";if(!file)return;
    try{
      if(file.size>25*1024*1024)throw Error("O arquivo excede 25 MB.");
      const imported=M.validate(JSON.parse(await file.text()));
      if(!confirm("Importar "+imported.orders.length+" pedido(s)? Isso substituirá os dados e o histórico atuais. Exporte um backup antes se necessário."))return;
      state=imported;$("clear-filters").click();persist("Backup importado.");
    }catch(err){notify("Backup não importado: "+err.message,true);}
  });
  $("reset-demo").addEventListener("click",()=>{
    if(!confirm("Restaurar pedidos de exemplo? Isso substituirá todos os dados atuais e o histórico. Exporte um backup antes se necessário."))return;
    state=M.getDemo();$("clear-filters").click();persist("Demonstração restaurada.");
  });
  $("clear-data").addEventListener("click",()=>{
    if(!confirm("Apagar todos os pedidos e o histórico deste navegador? Exporte um backup antes se necessário."))return;
    state=M.empty();$("clear-filters").click();persist("Dados limpos. Cadastre seus pedidos manualmente.");
  });
  window.addEventListener("storage",e=>{if(e.key===M.STORAGE_KEY){storageIssue="";state=readLocal();render();}});
  setInterval(()=>{if(M.today()!==currentDay)render();},60000);
  render();
})();
