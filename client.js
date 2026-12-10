'use strict';
/* ===== Vista del cliente: entrar, pedir y confirmar ===== */
const cs={code:null,left:false,view:'pedir',draft:null,confirmed:null,error:'',typed:'',when:'hoy',note:'',noteOpen:false,flash:'',autoDraft:null,autoMsg:'',armed:null};
function clientEl(){return document.getElementById('client-view');}
function newDraft(){const d={};SIZES.forEach(s=>d[s]={tiene:0,necesita:0});return d;}
function draftNeed(){const q={};SIZES.forEach(s=>q[s]=cs.draft[s].necesita);return q;}
function draftBags(){return itemsBags(draftNeed());}
function sliderBg(v,max,nec){const p=max?Math.min(100,v/max*100):0;return 'background:linear-gradient(to right,'+(nec?'var(--blue)':'var(--ink-faint)')+' '+p+'%,var(--surface-3) '+p+'%)';}
function payLabel(){const b=draftBags();return b?plural(b,'bolsa','bolsas'):'Total a pagar';}
function scrollTop(){try{window.scrollTo({top:0,behavior:'smooth'});}catch(e){}}
function lateToday(){return new Date().getHours()>=19;}

function renderClient(){
  const el=clientEl();if(!el||!state)return;
  const urlCode=new URLSearchParams(location.search).get('code');
  if(urlCode&&!cs.code&&!cs.left&&findClient(urlCode))cs.code=findClient(urlCode).code;
  const c=cs.code?findClient(cs.code):null;
  if(!c){renderLookup(el);return;}
  if(!cs.draft)cs.draft=newDraft();
  if(cs.confirmed){renderConfirm(el,c);return;}
  if(cs.view==='hist'){renderHist(el,c);return;}
  if(cs.view==='auto'){renderAuto(el,c);return;}
  renderPedir(el,c);
}

function renderLookup(el){
  el.innerHTML='<div class="cw"><div class="brand"><div class="mark">H</div><div><h1>Central de Hielo</h1><span>Pide tu hielo en 10 segundos</span></div></div>'+
    '<div class="card lookup"><label for="code-input">Tu código de cliente</label>'+
    '<div class="row"><input id="code-input" type="text" placeholder="Ej. MAR-482" autocomplete="off" autocapitalize="characters" spellcheck="false" value="'+esc(cs.typed)+'"><button class="btn" id="lookup-btn">Entrar</button></div>'+
    (cs.error?'<div class="error" role="alert">'+esc(cs.error)+'</div>':'')+
    (CLOUD?'<div class="hint">¿Llegaste por QR? Entras solo.</div>':'<div class="hint">¿Llegaste por QR? Entras solo. Para probar, toca un código: '+state.clients.map(c=>'<button class="code-chip" data-code="'+esc(c.code)+'">'+esc(c.code)+'</button>').join('')+'</div>')+'</div></div>';
  const inp=document.getElementById('code-input');
  const go=async v=>{cs.typed=v;let c=null;
    if(CLOUD){const b=document.getElementById('lookup-btn');b.disabled=true;b.textContent='Buscando…';
      try{c=await clientEnter(v);}catch(e){cs.error='Sin conexión. Revisa tu internet.';renderClient();return;}}
    else c=findClient(v);
    if(c)Object.assign(cs,{code:c.code,error:'',view:'pedir',draft:null,confirmed:null,flash:'',autoDraft:null,autoMsg:'',armed:null});
    else cs.error='No encontramos ese código. Revisa tu QR o pregunta en mostrador.';
    renderClient();};
  document.getElementById('lookup-btn').onclick=()=>go(inp.value);
  inp.onkeydown=e=>{if(e.key==='Enter')go(inp.value);};
  el.querySelectorAll('.code-chip').forEach(b=>b.onclick=()=>go(b.dataset.code));
}

function clientHeader(c){
  const v=cs.view,autoOn=autoDays(c.auto).length>0;
  return '<div class="mini-brand">Central de Hielo</div>'+
    '<div class="greet"><div><h2>Hola, '+esc(greetName(c))+'</h2><div class="code">Código '+esc(c.code)+'</div></div><button class="link-out" id="switch-client">Cambiar código</button></div>'+
    '<div class="seg" role="tablist" aria-label="Menú">'+[['pedir','Pedir'],['hist','Mis pedidos'],['auto','Automático']].map(t=>
      '<button role="tab" aria-selected="'+(v===t[0])+'" data-view="'+t[0]+'" class="'+(v===t[0]?'active':'')+'">'+t[1]+(t[0]==='auto'&&autoOn?'<span class="seg-dot"></span>':'')+'</button>').join('')+'</div>';
}
function bindHeader(el){
  document.getElementById('switch-client').onclick=()=>{
    Object.assign(cs,{code:null,left:true,draft:null,error:'',typed:'',view:'pedir',confirmed:null,autoDraft:null,autoMsg:'',flash:'',note:'',noteOpen:false,when:'hoy',armed:null});
    try{history.replaceState(null,'',location.pathname);}catch(e){}
    renderClient();};
  el.querySelectorAll('.seg [data-view]').forEach(b=>b.onclick=()=>{
    if(cs.view!==b.dataset.view){cs.view=b.dataset.view;cs.flash='';cs.armed=null;if(cs.view==='auto'){cs.autoDraft=null;cs.autoMsg='';}}
    renderClient();});
}

function qtyRow(s,k,label,v){
  const nec=k==='necesita',max=Math.max(120,v);
  return '<div class="qty-row"><label class="qty-label" for="num-'+s+'-'+k+'">'+label+'</label>'+
    '<input type="range" id="rng-'+s+'-'+k+'" min="0" max="'+max+'" value="'+v+'" style="'+sliderBg(v,max,nec)+'" aria-label="'+label+', bolsa de '+s+' kg">'+
    '<input type="number" inputmode="numeric" class="qty-num'+(nec?' necesita-num':'')+'" id="num-'+s+'-'+k+'" min="0" value="'+v+'"></div>';
}
function syncQty(s,k,v){
  v=Math.max(0,Math.round(v)||0);cs.draft[s][k]=v;
  const max=Math.max(120,v),r=document.getElementById('rng-'+s+'-'+k),n=document.getElementById('num-'+s+'-'+k);
  r.max=max;r.value=v;r.setAttribute('style',sliderBg(v,max,k==='necesita'));
  if(document.activeElement!==n)n.value=v;
  if(k==='necesita'){const sub=v*state.prices[s].venta;document.getElementById('sub-'+s).textContent=sub>0?money(sub):'—';}
  document.getElementById('grand-total').textContent=money(itemsTotal(draftNeed()));
  document.getElementById('tot-sub').textContent=payLabel();
  document.getElementById('confirm-btn').disabled=!draftBags();
}

function renderPedir(el,c){
  const d=cs.draft,last=lastOrder(c.code),late=lateToday();
  if(late)cs.when='manana';
  const rows=SIZES.map(s=>{const x=d[s],sub=x.necesita*state.prices[s].venta;
    return '<div class="bag-row"><div class="top"><div class="size"><div class="bag-icon">'+s+'</div><div><div class="lbl">Bolsa de '+s+' kg</div><div class="sub">'+money(state.prices[s].venta)+' c/u</div></div></div>'+
      '<div class="subtotal" id="sub-'+s+'">'+(sub>0?money(sub):'—')+'</div></div>'+qtyRow(s,'tiene','Tienes',x.tiene)+qtyRow(s,'necesita','Necesitas',x.necesita)+'</div>';}).join('');
  el.innerHTML='<div class="cw">'+clientHeader(c)+
    (cs.flash?'<div class="flash" role="status">'+esc(cs.flash)+'</div>':'')+
    (last&&!draftBags()?'<button class="repeat" id="rep-last">'+svgIcon('repeat')+'<span><b>Repetir mi último pedido</b><small>'+esc(bagsText(need(last)))+'</small></span></button>':'')+
    '<div class="bag-list">'+rows+'</div>'+
    '<section class="opt" aria-label="Entrega"><h3 class="opt-h">¿Cuándo te lo llevamos?</h3>'+
      '<div class="seg sm"><button data-when="hoy" class="'+(cs.when==='hoy'?'active':'')+'"'+(late?' disabled title="Ya cerramos por hoy"':'')+'>Hoy</button><button data-when="manana" class="'+(cs.when==='manana'?'active':'')+'">Mañana</button></div>'+
      (cs.noteOpen||cs.note?'<label class="field" for="note"><span>Nota para el repartidor</span><textarea id="note" rows="2" maxlength="140" placeholder="Ej. dejar en la puerta de atrás">'+esc(cs.note)+'</textarea></label>'
        :'<button class="link-btn" id="note-open">Agregar una nota</button>')+
    '</section>'+
    '<div class="paybar"><div><div class="totlabel" id="tot-sub">'+payLabel()+'</div><div class="totval" id="grand-total">'+money(itemsTotal(draftNeed()))+'</div></div>'+
    '<button class="btn primary" id="confirm-btn"'+(draftBags()?'':' disabled')+'>Confirmar pedido</button></div></div>';
  bindHeader(el);
  SIZES.forEach(s=>['tiene','necesita'].forEach(k=>{
    const r=document.getElementById('rng-'+s+'-'+k),n=document.getElementById('num-'+s+'-'+k);
    r.oninput=()=>syncQty(s,k,+r.value);n.oninput=()=>syncQty(s,k,parseInt(n.value,10));n.onblur=()=>{n.value=cs.draft[s][k];};}));
  const rl=document.getElementById('rep-last');
  if(rl)rl.onclick=()=>{SIZES.forEach(s=>cs.draft[s].necesita=last.items[s].necesita);cs.flash='Listo, cargamos tu último pedido. Cámbialo si quieres y confirma.';renderClient();};
  el.querySelectorAll('[data-when]').forEach(b=>b.onclick=()=>{cs.when=b.dataset.when;renderClient();});
  const no=document.getElementById('note-open');if(no)no.onclick=()=>{cs.noteOpen=true;renderClient();document.getElementById('note').focus();};
  const nt=document.getElementById('note');if(nt)nt.oninput=e=>{cs.note=e.target.value;};
  document.getElementById('confirm-btn').onclick=()=>{
    if(!draftBags())return;
    const tiene={};SIZES.forEach(s=>tiene[s]=cs.draft[s].tiene);
    const o=makeOrder(c,draftNeed(),{tiene,deliverAt:cs.when==='manana'?addDays(startOfDay(Date.now()),1):null,note:cs.note.trim()});
    state.orders.push(o);save();
    Object.assign(cs,{confirmed:o,note:'',noteOpen:false,flash:''});
    renderClient();renderAdmin();scrollTop();
  };
}

function renderConfirm(el,c){
  const o=cs.confirmed,di=dowIdx(o.deliverAt||Date.now());
  const lines=SIZES.filter(s=>o.items[s].necesita>0).map(s=>'<div class="line"><span>'+o.items[s].necesita+' × '+s+' kg</span><span class="num">'+money(o.items[s].necesita*state.prices[s].venta)+'</span></div>').join('');
  el.innerHTML='<div class="cw"><div class="mini-brand">Central de Hielo</div><div class="card confirm">'+
    '<div class="stamp">'+svgIcon('check')+'</div><h2>¡Pedido recibido!</h2>'+
    '<p>Te lo llevamos '+(o.deliverAt?'mañana':'hoy')+'. Folio <b class="mono">'+esc(o.id)+'</b>.</p>'+
    '<div class="receipt">'+lines+(o.note?'<div class="line"><span>Nota</span><span>'+esc(o.note)+'</span></div>':'')+
      '<div class="line tot"><span>Total a pagar</span><span class="num">'+money(o.total)+'</span></div></div>'+
    '<button class="btn block" id="another-btn">Listo</button>'+
    '<div class="confirm-more"><button class="btn ghost" id="hist-btn">Mis pedidos</button><button class="btn ghost" id="rep-btn">Repetir cada '+DOW_LONG[di]+'</button></div>'+
  '</div></div>';
  const reset=v=>Object.assign(cs,{confirmed:null,draft:newDraft(),view:v,flash:'',armed:null});
  document.getElementById('another-btn').onclick=()=>{reset('pedir');renderClient();};
  document.getElementById('hist-btn').onclick=()=>{reset('hist');renderClient();};
  document.getElementById('rep-btn').onclick=()=>{
    const a=cloneAuto(c.auto);a[di]={on:true,items:need(o)};
    cs.autoDraft=a;cs.autoMsg='Activamos el '+DOW_LONG[di]+' con este pedido. Toca Guardar para confirmarlo.';
    reset('auto');renderClient();};
}
