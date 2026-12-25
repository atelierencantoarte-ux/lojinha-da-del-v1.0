(function(){
  "use strict";
  const M=window.DelModel, $=id=>document.getElementById(id);
  const C=window.DelCloud;
  let cloudId=null, cloudStores=[], cloudEmail="", busy=false, stale=false, generation=0;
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
    if(cloudId)throw Error("Dados da nuvem não são armazenados localmente.");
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
    const steps=[1,2,3].map((stage)=>'<label class="step"><input type="checkbox" data-order="'+escape(o.id)+'" data-stage="'+stage+'" aria-label="'+escape(M.STAGES[stage]+' — '+o.id)+'" '+(o.stage>=stage?'checked':'')+' '+(stage>o.stage+1||busy||stale?'disabled':'')+'><span>'+["","Produção","Embalagem","Envio"][stage]+'</span></label>').join("");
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
    $("data-info").textContent=cloudId?"Dados privados do Supabase; Shopee não conectada.":(demos?demos+" pedido"+(demos===1?"":"s")+" fictício"+(demos===1?"":"s")+" na demonstração. ":"")+"Dados locais; Shopee não conectada.";
    $("storage-status").textContent=storageIssue||(cloudId?"Dados carregados do banco privado.":"Alterações salvas neste navegador. Faça backups regularmente.");
    $("storage-status").classList.toggle("error",!!storageIssue);
    renderOrders();renderPieces();renderHistory();renderCloud();
  }
  function renderCloud(){
    const online=Boolean(cloudId);
    $("connection-mode").textContent=online?(stale?"Nuvem · desatualizado":"Modo nuvem"):"Modo local";
    $("cloud-title").textContent=online?(cloudStores.find(x=>x.id===cloudId)?.name||"Banco privado"):"Demonstração local";
    $("cloud-description").textContent=online?(busy?"Consultando banco…":stale?"Não foi possível atualizar. Atualize antes de editar.":"Sessão autenticada. Pedidos não são enviados à Shopee."):"Entre para acessar a base privada. A demonstração não é enviada ao banco.";
    $("cloud-login").hidden=online;
    $("cloud-login").disabled=busy||!C;
    $("cloud-logout").hidden=!online;
    $("cloud-refresh").hidden=!online;
    $("cloud-refresh").disabled=busy;
    $("cloud-logout").disabled=busy;
    $("store-wrap").hidden=!online||cloudStores.length<=1;
    $("cloud-store").replaceChildren(...cloudStores.map(x=>{const o=document.createElement("option");o.value=x.id;o.textContent=x.name;return o;}));
    if(online)$("cloud-store").value=cloudId;
    $("cloud-store").disabled=busy;
    $("add-order").disabled=busy||stale;
    $("order-form").querySelector('button[type="submit"]').disabled=busy||stale;
    for(const id of ["backup-export","backup-import","reset-demo","clear-data"])$(id).disabled=online||busy;
    $("footer-mode").textContent=online?"Banco privado · Shopee não conectada":"Armazenamento local · Shopee não conectada";
  }
  function enterLocal(){
    generation++;
    cloudId=null;cloudStores=[];cloudEmail="";busy=false;stale=false;storageIssue="";
    state=readLocal();
    if($("order-dialog").open)$("order-dialog").close();
    render();
  }
  async function refreshCloud(){
    if(!cloudId)return;
    const rev=generation,id=cloudId;
    try{
      const loaded=await C.load(id);
      if(rev!==generation||id!==cloudId)return;
      state=loaded;stale=false;storageIssue="";
    }catch(err){
      if(rev===generation&&id===cloudId){stale=true;storageIssue="Falha ao ler banco privado: "+err.message;}
      throw err;
    }finally{if(rev===generation)render();}
  }
  async function connectCloud(session){
    const rev=generation;
    cloudEmail=session?.user?.email||"";
    cloudStores=await C.stores();
    if(rev!==generation)return;
    if(!cloudStores.length)throw Error("Seu usuário ainda não está vinculado a uma loja. Solicite a liberação ao administrador.");
    cloudId=cloudStores[0].id;state=M.empty();storageIssue="";stale=true;
    render();
    await refreshCloud();
  }
  $("cloud-login").addEventListener("click",()=>{$("cloud-error").textContent="";$("cloud-form").reset();$("cloud-dialog").showModal();});
  $("cloud-close").addEventListener("click",()=>{$("cloud-dialog").close();});
  $("cloud-form").addEventListener("submit",async e=>{
    e.preventDefault();if(busy||!C)return;
    busy=true;renderCloud();$("cloud-submit").disabled=true;
    try{
      const session=await C.signIn(e.target.elements.email.value,e.target.elements.password.value);
      e.target.elements.password.value="";
      await connectCloud(session);
      $("cloud-dialog").close();notify("Conectado ao banco privado.");
    }catch(err){
      $("cloud-error").textContent=err.message;
      try{await C.signOut();}catch{}
      enterLocal();
    }finally{busy=false;$("cloud-submit").disabled=false;render();}
  });
  $("cloud-logout").addEventListener("click",async()=>{
    if(!C||busy)return;busy=true;render();
    try{await C.signOut();enterLocal();notify("Sessão encerrada.");}catch(err){notify("Não foi possível encerrar a sessão: "+err.message,true);}
    finally{busy=false;render();}
  });
  $("cloud-refresh").addEventListener("click",async()=>{
    if(busy)return;busy=true;render();
    try{await refreshCloud();notify("Dados atualizados.");}catch(err){notify(err.message,true);}
    finally{busy=false;render();}
  });
  $("cloud-store").addEventListener("change",async e=>{
    if(busy||!cloudStores.some(x=>x.id===e.target.value))return;
    generation++;cloudId=e.target.value;state=M.empty();stale=true;busy=true;render();
    try{await refreshCloud();}catch(err){notify(err.message,true);}
    finally{busy=false;render();}
  });
  if(C){
    C.onSignOut(()=>enterLocal());
    (async()=>{
      busy=true;render();
      try{const session=await C.session();if(session)await connectCloud(session);}
      catch(err){if(cloudId){stale=true;storageIssue=err.message;}else notify(err.message,true);}
      finally{busy=false;render();}
    })();
  }
  $("shopee-link").href=window.DelShopee.sellerUrl;
  for(const id of ["search","priority-filter","stage-filter"])$(id).addEventListener(id==="search"?"input":"change",renderOrders);
  $("clear-filters").addEventListener("click",()=>{$("search").value="";$("priority-filter").value="all";$("stage-filter").value="all";renderOrders();});
  document.addEventListener("change",async event=>{
    const input=event.target;
    if(!input.matches("input[data-order][data-stage]"))return;
    if(busy||stale){render();return;}
    try{
      const id=input.dataset.order,stage=Number(input.dataset.stage),checked=input.checked;
      if(cloudId){
        const rev=generation,expected=state.orders.find(o=>o.id===id)?.stage;
        busy=true;render();
        try{await C.stage(cloudId,id,expected,stage,checked);}
        catch(err){if(rev===generation){stale=true;storageIssue="Alteração não confirmada. Atualize antes de editar.";notify(err.message,true);}return;}
        finally{if(rev===generation){busy=false;render();}}
        if(rev!==generation)return;
        busy=true;render();
        try{await refreshCloud();notify("Etapa salva no banco.");}catch{notify("Etapa salva; falha ao atualizar a lista.",true);}
        finally{busy=false;render();}
        return;
      }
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
  $("order-form").addEventListener("submit",async e=>{
    e.preventDefault();if(busy||stale)return;
    const form=e.currentTarget,items=[...$("item-list").children].map(r=>({name:r.querySelector(".item-name").value,variant:r.querySelector(".item-variant").value,qty:Number(r.querySelector(".item-qty").value)}));
    try{
      const candidate={id:form.elements.orderId.value.trim(),deadline:form.elements.deadline.value,items,stage:0,source:"manual"};
      if(cloudId){
        const o=M.checkOrder(candidate),rev=generation;
        busy=true;render();
        try{
          await C.add(cloudId,o);
          if(rev!==generation)return;
          $("order-dialog").close();$("clear-filters").click();
          try{await refreshCloud();notify("Pedido cadastrado no banco.");}catch{notify("Pedido salvo; falha ao atualizar a lista.",true);}
        }catch(err){if(rev===generation){$("form-error").textContent=err.message;stale=true;storageIssue="Alteração não confirmada. Atualize antes de editar.";}}
        finally{busy=false;render();}
        return;
      }
      const o=M.addOrder(state,candidate);
      $("order-dialog").close();$("clear-filters").click();persist("Pedido #"+o.id+" cadastrado.");
    }catch(err){$("form-error").textContent=err.message;}
  });
  $("backup-export").addEventListener("click",()=>{
    if(cloudId||busy)return;
    const data=new Blob([JSON.stringify(state,null,2)],{type:"application/json"}),url=URL.createObjectURL(data),a=document.createElement("a");
    a.href=url;a.download="lojinha-da-del-backup-"+M.today()+".json";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);notify("Backup exportado.");
  });
  $("backup-import").addEventListener("click",()=>$("backup-file").click());
  $("backup-file").addEventListener("change",async e=>{
    if(cloudId||busy)return;
    const file=e.target.files[0];e.target.value="";if(!file)return;
    try{
      if(file.size>25*1024*1024)throw Error("O arquivo excede 25 MB.");
      const imported=M.validate(JSON.parse(await file.text()));
      if(!confirm("Importar "+imported.orders.length+" pedido(s)? Isso substituirá os dados e o histórico atuais. Exporte um backup antes se necessário."))return;
      state=imported;$("clear-filters").click();persist("Backup importado.");
    }catch(err){notify("Backup não importado: "+err.message,true);}
  });
  $("reset-demo").addEventListener("click",()=>{
    if(cloudId||busy)return;
    if(!confirm("Restaurar pedidos de exemplo? Isso substituirá todos os dados atuais e o histórico. Exporte um backup antes se necessário."))return;
    state=M.getDemo();$("clear-filters").click();persist("Demonstração restaurada.");
  });
  $("clear-data").addEventListener("click",()=>{
    if(cloudId||busy)return;
    if(!confirm("Apagar todos os pedidos e o histórico deste navegador? Exporte um backup antes se necessário."))return;
    state=M.empty();$("clear-filters").click();persist("Dados limpos. Cadastre seus pedidos manualmente.");
  });
  window.addEventListener("storage",e=>{if(!cloudId&&e.key===M.STORAGE_KEY){storageIssue="";state=readLocal();render();}});
  setInterval(async()=>{if(M.today()!==currentDay)render();
    if(cloudId&&!busy){busy=true;render();try{await refreshCloud();}catch{}finally{busy=false;render();}}
  },60000);
  render();
})();
