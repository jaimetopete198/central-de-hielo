'use strict';
/* ===== Panel: producción y finanzas, precios y equipo ===== */
PANELS.produccion=function(el){
  const sod=startOfDay(Date.now()),idx=dayIndex(),t=todayISO(),dem=statsOf(idx[t]||[]).by,prod=productionBy(t);
  const msg=ADM.msg.prod||'';delete ADM.msg.prod;
  const wk=ADM.range==='semana',rows=[],K=OWNER()?'profit':'rev';let rev=0,cost=0;
  if(wk){for(let i=6;i>=0;i--){const d=addDays(sod,-i),st=statsOf((idx[localISO(d)]||[]).filter(o=>o.status==='entregado'));rev+=st.rev;cost+=st.cost;rows.push({l:i?shortDay(d):'Hoy',v:st[K],now:!i});}}
  else{ /* 4 semanas iguales de 7 días, de la más vieja (Sem 1) a la más reciente (Sem 4) */
    const fd=t=>new Date(t).toLocaleDateString('es-MX',{day:'numeric',month:'short'}).replace('.','');
    for(let w=3;w>=0;w--){let p=0;for(let i=0;i<7;i++){const d=addDays(sod,-(w*7+i)),st=statsOf((idx[localISO(d)]||[]).filter(o=>o.status==='entregado'));rev+=st.rev;cost+=st.cost;p+=st[K];}
      const a=addDays(sod,-(w*7+6)),b=addDays(sod,-w*7),same=new Date(a).getMonth()===new Date(b).getMonth();
      rows.push({l:'Sem '+(4-w),sub:same?new Date(a).getDate()+'–'+fd(b):fd(a)+' – '+fd(b),v:p,wk:true});}}
  const mx=Math.max(1,...rows.map(r=>r.v)),profit=rev-cost;
  el.innerHTML='<div class="grid-2"><div class="section">'+
      '<div class="sec-h"><h2>Producción de hoy</h2></div>'+
      '<div class="form4">'+SIZES.map(s=>'<div class="fg"><label for="prod-'+s+'">Bolsas de '+s+' kg</label><input type="number" min="0" inputmode="numeric" id="prod-'+s+'" placeholder="0"></div>').join('')+'</div>'+
      '<button class="btn block" id="save-prod">Guardar producción</button><div class="save-msg" id="prod-msg" role="status">'+esc(msg)+'</div>'+
      '<div class="tbl" style="margin-top:12px"><table><thead><tr><th>Bolsa</th><th class="num">Pedido</th><th class="num">Producido</th><th class="num">Diferencia</th></tr></thead><tbody>'+
        SIZES.map(s=>{const d=prod[s]-dem[s];return '<tr><td>'+s+' kg</td><td class="num">'+dem[s]+'</td><td class="num">'+prod[s]+'</td><td class="num'+(d<0?' short':'')+'">'+(d<0?'Faltan '+(-d):d>0?'+'+d:'Justo')+'</td></tr>';}).join('')+
      '</tbody></table></div></div>'+
    '<div class="section"><div class="sec-h"><h2>Finanzas</h2></div>'+
      '<div class="seg sm" style="margin-top:10px"><button data-r="semana" class="'+(wk?'active':'')+'">Esta semana</button><button data-r="mes" class="'+(wk?'':'active')+'">Último mes</button></div>'+
      (OWNER()?'<div class="fin"><div><span>Ventas</span><b>'+money(rev)+'</b></div><div><span>Costo</span><b>'+money(cost)+'</b></div><div><span>Ganancia</span><b>'+money(profit)+'</b></div></div>'
        :'<div class="fin"><div><span>Ventas</span><b>'+money(rev)+'</b></div></div>')+
      '<div class="sub-title">'+(OWNER()?'Ganancia':'Ventas')+' '+(wk?'por día':'por semana')+'</div>'+
      rows.map(r=>'<div class="brow'+(r.now?' now':'')+(r.wk?' wk':'')+'"><div class="nm">'+esc(r.l)+(r.sub?'<small>'+esc(r.sub)+'</small>':'')+'</div><div class="bar"><i style="width:'+(Math.max(0,r.v)/mx*100).toFixed(1)+'%"></i></div><div class="v">'+money(r.v)+'</div></div>').join('')+
      '<p class="cal-note" style="margin:12px 0 0">Cuenta solo lo entregado. Venta menos costo, con los precios de cada pedido.</p></div></div>';
  el.querySelectorAll('[data-r]').forEach(b=>b.onclick=()=>{ADM.range=b.dataset.r;renderAdmin();});
  document.getElementById('save-prod').onclick=()=>{
    const bags={};SIZES.forEach(s=>bags[s]=Math.max(0,parseInt(document.getElementById('prod-'+s).value,10)||0));
    const n=itemsBags(bags);
    if(!n){document.getElementById('prod-msg').textContent='Escribe cuántas bolsas produjiste.';return;}
    state.production.push({ts:Date.now(),bags});save();
    ADM.msg.prod='Guardado: '+plural(n,'bolsa','bolsas')+' ('+SIZES.reduce((a,s)=>a+s*bags[s],0)+' kg).';
    renderAdmin();
  };
};

PANELS.administrar=function(el){
  const me=ADM.msg.emp||'';delete ADM.msg.emp;
  const row=s=>{const p=state.prices[s];
    return '<tr><td><div class="nm"><span class="hide-m">Bolsa de </span>'+s+' kg</div></td>'+
      '<td class="num"><input class="price-in" type="number" min="0" step="0.5" id="price-'+s+'-venta" data-sz="'+s+'" data-k="venta" value="'+p.venta+'" aria-label="Precio de venta, bolsa de '+s+' kg"></td>'+
      '<td class="num"><input class="price-in" type="number" min="0" step="0.5" id="price-'+s+'-costo" data-sz="'+s+'" data-k="costo" value="'+p.costo+'" aria-label="Costo, bolsa de '+s+' kg"></td>'+
      '<td class="num" id="mg-'+s+'">'+money(p.venta-p.costo)+'</td></tr>';};
  el.innerHTML='<div class="grid-2"><div class="section"><div class="sec-h"><h2>Precios</h2></div>'+
      '<div class="tbl" style="margin-top:10px"><table><thead><tr><th>Bolsa</th><th class="num">Venta</th><th class="num">Costo</th><th class="num">Ganas</th></tr></thead><tbody>'+SIZES.map(row).join('')+'</tbody></table></div>'+
      '<div class="save-msg" id="price-msg" role="status">Se guardan solos y aplican a pedidos nuevos.</div></div>'+
    '<div class="section"><div class="sec-h"><h2>Equipo</h2><span>Cada quien entra con su código</span></div>'+
      state.employees.map((e,i)=>empRow(e,i)).join('')+
      (me?'<div class="save-msg" role="status" style="margin-top:12px">'+esc(me)+'</div>':'')+
      '<details class="mini" id="add-box"'+(ADM.openAdd?' open':'')+'><summary>Agregar a alguien al equipo</summary><div class="mini-body">'+
      '<div class="form-grid"><label class="field" for="ne-name"><span>Nombre</span><input id="ne-name" type="text" placeholder="Ej. Rosa"></label>'+
      '<label class="field" for="ne-last"><span>Primer apellido</span><input id="ne-last" type="text" placeholder="Ej. Jiménez"></label>'+
      '<label class="field" for="ne-role"><span>Puesto</span><select id="ne-role"><option>Producción</option><option>Administrador</option></select></label></div>'+
      '<button class="btn block" id="add-emp">Agregar al equipo</button></div></details></div></div>'+dataSection()+linksNote();
  el.querySelectorAll('.price-in').forEach(inp=>inp.oninput=()=>{
    const s=inp.dataset.sz,v=parseFloat(inp.value);if(isNaN(v)||v<0)return;
    state.prices[s][inp.dataset.k]=v;save();
    document.getElementById('mg-'+s).textContent=money(state.prices[s].venta-state.prices[s].costo);
    document.getElementById('price-msg').textContent='Guardado.';});
  const ab=document.getElementById('add-box'),db=document.getElementById('data-box');
  if(ab)ab.ontoggle=()=>{ADM.openAdd=ab.open;};if(db)db.ontoggle=()=>{ADM.openData=db.open;};
  document.getElementById('add-emp').onclick=()=>{
    const first=document.getElementById('ne-name').value.trim(),last=document.getElementById('ne-last').value.trim();
    if(!first){document.getElementById('ne-name').focus();return;}
    const role=document.getElementById('ne-role').value,code=empCode(role==='Producción'?'PRO':'ADM',first,last),name=first+(last?' '+last:'');
    state.employees.push({name,role,code,surname:last});save();ADM.openAdd=false;
    ADM.msg.emp=name+' ya está en el equipo. Su código es '+code+'.'+(CLOUD?(role==='Administrador'?' Que entre a admin.'+DOMAIN+', toque «Crea tu cuenta» y escriba ese código.':' Entra en equipo.'+DOMAIN+' con ese código.'):'');renderAdmin();};
  el.querySelectorAll('[data-emp-edit]').forEach(b=>b.onclick=()=>{ADM.empEdit=+b.dataset.empEdit;ADM.armEmp=null;renderAdmin();});
  el.querySelectorAll('[data-emp-cancel]').forEach(b=>b.onclick=()=>{ADM.empEdit=null;renderAdmin();});
  el.querySelectorAll('[data-emp-save]').forEach(b=>b.onclick=()=>{
    const e=state.employees[+b.dataset.empSave],n=document.getElementById('ee-name').value.trim(),r=document.getElementById('ee-role');
    if(!n)return;e.name=n;if(r&&r.value!==e.role){e.role=r.value;const pre=e.role==='Producción'?'PRO':'ADM';e.code=pre+e.code.slice(3);}
    save();ADM.empEdit=null;ADM.msg.emp='Guardado: '+n+'.';renderAdmin();});
  el.querySelectorAll('[data-emp-del]').forEach(b=>b.onclick=()=>{
    const i=+b.dataset.empDel;if(ADM.armEmp!==i){ADM.armEmp=i;renderAdmin();return;}
    const e=state.employees.splice(i,1)[0];save();ADM.armEmp=null;ADM.msg.emp=e.name+' ya no tiene acceso. Su código '+e.code+' dejó de funcionar.';renderAdmin();});
  bindDataSection(el);
};
function empRow(e,i){
  const desc=e.role==='Producción'?'Ve los pedidos de hoy, sin precios':e.role==='Administrador'?'Ve todo menos precios, costos y equipo':'Ve todo';
  if(ADM.empEdit===i)return '<div class="new-client" style="margin:10px 0"><div class="form-grid">'+
    '<label class="field" for="ee-name"><span>Nombre</span><input id="ee-name" type="text" value="'+esc(e.name)+'"></label>'+
    (e.role==='Dueño'?'':'<label class="field" for="ee-role"><span>Puesto</span><select id="ee-role">'+['Producción','Administrador'].map(r=>'<option'+(r===e.role?' selected':'')+'>'+r+'</option>').join('')+'</select></label>')+'</div>'+
    '<div class="row-btns"><button class="btn sm" data-emp-save="'+i+'">Guardar</button><button class="btn sm ghost" data-emp-cancel>Cancelar</button>'+
    (e.role==='Dueño'?'':'<button class="link-btn" data-emp-del="'+i+'" style="margin-left:auto;color:var(--ink-soft)">'+(ADM.armEmp===i?'¿Seguro? Toca otra vez':'Quitar del equipo')+'</button>')+'</div></div>';
  return '<div class="orow"><div class="who"><b>'+esc(e.name)+'</b><div class="meta2">'+esc(e.role)+' · '+desc+'</div></div>'+
    (e.code?'<span class="p-code">'+esc(e.code)+'</span>':'')+'<button class="link-btn" data-emp-edit="'+i+'">Editar</button></div>';
}

/* ===== Respaldo y descarga de datos ===== */
function csvCell(v){v=v==null?'':String(v);return /[",\n;]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;}
function toCSV(head,rows){return '\ufeff'+[head].concat(rows).map(r=>r.map(csvCell).join(',')).join('\r\n');}
function download(name,text,type){
  const blob=new Blob([text],{type:type||'text/csv;charset=utf-8'}),a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);
}
function stamp(){return todayISO();}
function exportOrders(){
  const zone={};state.clients.forEach(c=>zone[c.code]=c.zone||'');
  const rows=state.orders.slice().sort((a,b)=>a.ts-b.ts).map(o=>{const q=need(o),cost=costOf(o);
    return [o.id,localISO(o.ts),fmtTime(o.ts),orderDay(o),o.window||'',o.name,o.code,zone[o.code]||'',q[5],q[3],q[2],q[1],bagsOf(o),SIZES.reduce((a,s)=>a+s*q[s],0),
      o.items[5].tiene,o.items[3].tiene,o.items[2].tiene,o.items[1].tiene,o.total,cost,o.total-cost,STATUS_TXT[statusOf(o)],o.source==='auto'?'Automático':'App',o.note||''];});
  download('pedidos_'+stamp()+'.csv',toCSV(['Folio','Fecha del pedido','Hora','Día de entrega','Horario','Cliente','Código','Zona','Bolsas 5 kg','Bolsas 3 kg','Bolsas 2 kg','Bolsas 1 kg','Total bolsas','Total kg','Tenía 5 kg','Tenía 3 kg','Tenía 2 kg','Tenía 1 kg','Venta','Costo','Ganancia','Estado','Origen','Nota'],rows));
}
function exportClients(){
  const rows=state.clients.map(c=>{const w=clientWeekly(c),ad=autoDays(c.auto).map(i=>DOW[i]).join(' ');
    return [c.code,c.name,c.zone||'',c.location||'',c.phone||'',c.hasSensor?'Sí':'No',c.hasSensor?c.sensorPct:'',w.bags.toFixed(1),Math.round(w.income),ad];});
  download('clientes_'+stamp()+'.csv',toCSV(['Código','Nombre','Zona','Dirección','Teléfono','Congelador con sensor','Nivel congelador %','Bolsas por semana','Venta por semana','Pedido automático'],rows));
}
function exportProduction(){
  const rows=state.production.slice().sort((a,b)=>a.ts-b.ts).map(p=>[localISO(p.ts),fmtTime(p.ts),p.bags[5]||0,p.bags[3]||0,p.bags[2]||0,p.bags[1]||0,SIZES.reduce((a,s)=>a+s*(p.bags[s]||0),0)]);
  download('produccion_'+stamp()+'.csv',toCSV(['Fecha','Hora','Bolsas 5 kg','Bolsas 3 kg','Bolsas 2 kg','Bolsas 1 kg','Total kg'],rows));
}
function dataSection(){
  const m=ADM.msg.data||'';delete ADM.msg.data;
  return '<details class="mini mini-data" id="data-box"'+(ADM.openData||m||ADM.armWipe?' open':'')+'><summary>Respaldos y datos <span>'+plural(state.orders.length,'pedido','pedidos')+', '+plural(state.clients.length,'cliente','clientes')+'</span></summary><div class="mini-body">'+
    '<p class="cal-note" style="margin:0 0 14px">Descarga tus tablas para abrirlas en Excel o guárdalas como respaldo. Conviene bajar un respaldo cada semana.</p>'+
    '<div class="dl-grid"><button class="btn ghost" data-dl="orders">Pedidos (Excel)</button><button class="btn ghost" data-dl="clients">Clientes (Excel)</button>'+
    '<button class="btn ghost" data-dl="prod">Producción (Excel)</button><button class="btn" data-dl="json">Respaldo completo</button></div>'+
    '<div class="row-btns" style="margin-top:14px"><label class="link-btn" for="restore-file" style="cursor:pointer">Restaurar un respaldo</label><input type="file" id="restore-file" accept=".json,application/json" hidden>'+
    '<button class="link-btn" id="wipe" style="color:var(--ink-soft)">'+(ADM.armWipe==='wipe'?'¿Seguro? Se borran clientes, pedidos y producción. Toca otra vez':'Empezar en limpio (sin datos de ejemplo)')+'</button>'+
    '<button class="link-btn" id="demo" style="color:var(--ink-soft)">'+(ADM.armWipe==='demo'?'¿Seguro? Se reemplaza todo. Toca otra vez':'Volver a los datos de ejemplo')+'</button></div>'+
    '<div class="save-msg" id="data-msg" role="status">'+esc(m)+'</div></div></details>';
}
/* enlaces de cada entrada, en chiquito, por si se olvidan */
function linksNote(){
  const L=[['Administradores','admin.'+DOMAIN,'correo y contraseña'],['Producción','equipo.'+DOMAIN,'con su código'],['Clientes','cliente.'+DOMAIN,'cada cliente tiene su enlace en Clientes → Copiar enlace']];
  return '<div class="links-note"><div class="ln-h">Enlaces</div>'+L.map(l=>'<div class="ln-r"><span>'+l[0]+'</span><a href="https://'+l[1]+'" target="_blank" rel="noopener">'+l[1]+'</a><em>'+l[2]+'</em></div>').join('')+'</div>';
}
function bindDataSection(el){
  const msg=t=>{document.getElementById('data-msg').textContent=t;};
  el.querySelectorAll('[data-dl]').forEach(b=>b.onclick=()=>{
    const k=b.dataset.dl;
    try{if(k==='orders')exportOrders();else if(k==='clients')exportClients();else if(k==='prod')exportProduction();
      else download('central-de-hielo_respaldo_'+stamp()+'.json',JSON.stringify({app:'central-de-hielo',version:STORE_KEY,exportado:new Date().toISOString(),datos:state},null,1),'application/json');
      msg('Descargado. Búscalo en tu carpeta de Descargas.');}catch(e){msg('No se pudo descargar aquí. Ábrelo desde la página web.');}});
  document.getElementById('restore-file').onchange=e=>{
    const f=e.target.files[0];if(!f)return;const r=new FileReader();
    r.onload=()=>{try{const j=JSON.parse(r.result),d=j.datos||j;
      if(!d||!Array.isArray(d.orders)||!Array.isArray(d.clients)||!d.prices)throw 0;
      state=d;save();ADM.msg.data='Respaldo restaurado: '+plural(d.orders.length,'pedido','pedidos')+'.';renderAdmin();}
      catch(err){msg('Ese archivo no es un respaldo de Central de Hielo.');}};
    r.readAsText(f);};
  const arm=(k,fn)=>()=>{if(ADM.armWipe!==k){ADM.armWipe=k;renderAdmin();return;}ADM.armWipe=null;fn();renderAdmin();};
  document.getElementById('wipe').onclick=arm('wipe',()=>{
    Object.assign(state,{clients:[],orders:[],production:[],seq:1000,employees:state.employees.filter(e=>e.role==='Dueño')});save();
    ADM.msg.data='Listo, empezaste en limpio. Da de alta tus clientes en la pestaña Clientes.';});
  document.getElementById('demo').onclick=arm('demo',()=>{state=seed();save();ADM.msg.data='Volvieron los datos de ejemplo.';});
}

/* Código del empleado: puesto + nombre + dos primeras letras del apellido (ej. PRO-ROSAJI, ADM-CARLOSRU).
   Si ya existe, se agrega la siguiente letra del apellido; si se acaban, un número. */
function codePart(t){return String(t||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^A-Za-z]/g,'').toUpperCase();}
function empCode(pre,first,last){
  const f=codePart(first.split(/\s+/)[0])||'EMP',l=codePart(last),taken=c=>state.employees.some(e=>e.code===c);
  for(let n=Math.min(2,l.length);n<=l.length;n++){const c=pre+'-'+f+l.slice(0,n);if((pre!=='ADM'||c.length>=9)&&!taken(c))return c;}
  let i=2,c;do{c=pre+'-'+f+l+i++;}while(taken(c));return c;
}
