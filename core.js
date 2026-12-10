'use strict';
/* ===== Central de Hielo: datos, utilidades y arranque ===== */
const SIZES=[5,3,2,1];
const STORE_KEY='centralHielo_v7';
let VIEW='admin',ROLE='Dueño';

/* ---- un dominio, tres entradas ----
   cliente.centralice.app (y el dominio solo) -> clientes
   admin.centralice.app -> dueño
   equipo.centralice.app -> empleados
   En cualquier otra dirección (GitHub, tu Mac) se ve el prototipo con los tres botones.
   Para probar una entrada sin dominio: ?app=cliente, ?app=admin o ?app=equipo */
const DOMAIN='centralice.app';
function appMode(){
  const p=new URLSearchParams(location.search).get('app');if(['cliente','admin','equipo'].includes(p))return p;
  const h=location.hostname;
  if(h.startsWith('admin.'))return 'admin';
  if(h.startsWith('equipo.'))return 'equipo';
  if(h.startsWith('cliente.')||h===DOMAIN||h==='www.'+DOMAIN)return 'cliente';
  return 'demo';
}
const MODE=appMode();
function clientLink(code){
  if(location.hostname.endsWith(DOMAIN))return 'https://cliente.'+DOMAIN+'/?code='+encodeURIComponent(code);
  return location.href.split('#')[0].split('?')[0]+'?app=cliente&code='+encodeURIComponent(code);
}
const MXN=new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',minimumFractionDigits:0,maximumFractionDigits:0});
const DOW=['Lun','Mar','Mié','Jue','Vie','Sáb','Dom'];
const DOW_LONG=['lunes','martes','miércoles','jueves','viernes','sábado','domingo'];
const ZONES=['Centro','Brisas','Miramar','Elias Zamora'];
const FRIDGE_CAPACITY=60; // bolsas de 5 kg que caben en el congelador principal
const ALERT_THRESHOLD=30; // % en el que se dispara la alerta
const WINDOWS=['08:00–11:00','11:00–14:00','14:00–17:00','17:00–20:00'];
const WIN_END=[11,14,17,20];
const HOUR=36e5;
const STATUS_TXT={entregado:'Entregado',pendiente:'Pendiente',programado:'Programado'};
let state=null;

const IC={
  grid:'<rect x="3.5" y="3.5" width="7" height="7" rx="2"/><rect x="13.5" y="3.5" width="7" height="7" rx="2"/><rect x="3.5" y="13.5" width="7" height="7" rx="2"/><rect x="13.5" y="13.5" width="7" height="7" rx="2"/>',
  list:'<path d="M9 6.5h11M9 12h11M9 17.5h11"/><circle cx="4.75" cy="6.5" r="1.1"/><circle cx="4.75" cy="12" r="1.1"/><circle cx="4.75" cy="17.5" r="1.1"/>',
  cal:'<rect x="3.5" y="5" width="17" height="15.5" rx="3"/><path d="M3.5 10h17M8.5 3v4M15.5 3v4"/>',
  pin:'<path d="M12 21s-6.5-5.8-6.5-11a6.5 6.5 0 0 1 13 0c0 5.2-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>',
  box:'<path d="M20.5 7.5 12 3 3.5 7.5 12 12l8.5-4.5z"/><path d="M3.5 7.5v9L12 21l8.5-4.5v-9M12 12v9"/>',
  tag:'<path d="M20 13.2 13.2 20a1.9 1.9 0 0 1-2.7 0L3.5 13V3.5H13l7 7a1.9 1.9 0 0 1 0 2.7z"/><circle cx="8" cy="8" r="1.4"/>',
  team:'<circle cx="9" cy="8" r="3.3"/><path d="M3 19.5a6 6 0 0 1 12 0"/><path d="M15.5 4.8a3.3 3.3 0 0 1 0 6.4M21 19.5a6 6 0 0 0-3.6-5.5"/>',
  plus:'<path d="M12 5v14M5 12h14"/>',
  check:'<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  repeat:'<path d="M17 3l3.5 3.5L17 10"/><path d="M3.5 12v-1.5a4 4 0 0 1 4-4h13M7 21l-3.5-3.5L7 14"/><path d="M20.5 12v1.5a4 4 0 0 1-4 4h-13"/>',
  search:'<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'
};
function svgIcon(n){return '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">'+IC[n]+'</svg>';}

/* ---- utilidades ---- */
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);}
function cap(s){s=String(s);return s.charAt(0).toUpperCase()+s.slice(1);}
function money(n){return MXN.format(Math.round(n||0));}
function moneyShort(n){n=Math.round(n||0);return Math.abs(n)>=1000?'$'+(n/1000).toFixed(1).replace('.0','')+'k':money(n);}
function startOfDay(t){const d=new Date(t);d.setHours(0,0,0,0);return d.getTime();}
function addDays(t,n){const d=new Date(t);d.setDate(d.getDate()+n);return d.getTime();}
function localISO(t){const d=new Date(t);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function parseISO(s){const p=s.split('-');return new Date(+p[0],+p[1]-1,+p[2]).getTime();}
function todayISO(){return localISO(Date.now());}
function dowIdx(t){return (new Date(t).getDay()+6)%7;}
function weekStart(t){const s=startOfDay(t);return addDays(s,-dowIdx(s));}
function fmtTime(t){return new Date(t).toLocaleTimeString('es-MX',{hour:'2-digit',minute:'2-digit'});}
function shortDay(t){return DOW[dowIdx(t)]+' '+new Date(t).getDate();}
function dayLabel(iso){const n=Date.now();if(iso===localISO(n))return 'Hoy';if(iso===localISO(addDays(n,-1)))return 'Ayer';if(iso===localISO(addDays(n,1)))return 'Mañana';return cap(new Date(parseISO(iso)).toLocaleDateString('es-MX',{weekday:'long',day:'numeric',month:'short'}));}
function rng(seed){let s=seed>>>0;return()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function plural(n,a,b){return n+' '+(n===1?a:b);}

/* ---- bolsas y pedidos ---- */
function qtys(o){o=o||{};return {5:o[5]||0,3:o[3]||0,2:o[2]||0,1:o[1]||0};}
function itemsBags(q){return SIZES.reduce((a,s)=>a+(q[s]||0),0);}
function itemsTotal(q){return SIZES.reduce((a,s)=>a+(q[s]||0)*state.prices[s].venta,0);}
function bagsText(q){const p=SIZES.filter(s=>(q[s]||0)>0).map(s=>q[s]+' × '+s+' kg');return p.length?p.join(', '):'Sin bolsas';}
function need(o){const q={};SIZES.forEach(s=>q[s]=o.items[s].necesita);return q;}
function bagsOf(o){return SIZES.reduce((a,s)=>a+o.items[s].necesita,0);}
function costOf(o){return SIZES.reduce((a,s)=>a+o.items[s].necesita*state.prices[s].costo,0);}
function orderDay(o){return localISO(o.deliverAt||o.ts);}
function isFuture(o){return orderDay(o)>todayISO();}
function statusOf(o){return o.status==='entregado'?'entregado':(isFuture(o)?'programado':'pendiente');}
function deliveryText(o){return o.deliverAt?dayLabel(orderDay(o))+(o.window?', '+o.window:''):'Lo antes posible';}
function nextId(){state.seq=(state.seq||1000)+1;return 'P-'+state.seq;}
function makeOrder(c,q,opt){
  opt=opt||{};const P=opt.prices||state.prices,it={};
  SIZES.forEach(s=>it[s]={tiene:(opt.tiene&&opt.tiene[s])||0,necesita:q[s]||0});
  return {id:opt.id||nextId(),code:c.code,name:c.name,items:it,total:SIZES.reduce((a,s)=>a+(q[s]||0)*P[s].venta,0),
    status:opt.status||'pendiente',ts:opt.ts||Date.now(),deliverAt:opt.deliverAt||null,window:opt.window||'',note:opt.note||'',source:opt.source||'app'};
}
function findClient(code){code=String(code||'').trim().toUpperCase();return state.clients.find(c=>c.code.toUpperCase()===code)||null;}
function clientOrders(code){return state.orders.filter(o=>o.code===code).sort((a,b)=>(b.deliverAt||b.ts)-(a.deliverAt||a.ts)||b.ts-a.ts);}
function lastOrder(code){return state.orders.filter(o=>o.code===code).sort((a,b)=>b.ts-a.ts)[0]||null;}
function lastReport(code){return state.orders.filter(o=>o.code===code&&o.source!=='auto').sort((a,b)=>b.ts-a.ts)[0]||null;}
function cloneAuto(a){const o={};for(let i=0;i<7;i++){const s=a&&a[i];o[i]={on:!!(s&&s.on),items:qtys(s&&s.items)};}return o;}
function autoFrom(sp){const a={};for(let i=0;i<7;i++)a[i]={on:!!sp[i],items:qtys(sp[i])};return a;}
function autoDays(a){const d=[];if(!a)return d;for(let i=0;i<7;i++)if(a[i]&&a[i].on)d.push(i);return d;}
function greetName(c){const w=c.name.split(' · ')[0].split(' ');return /^(Don|Doña)$/i.test(w[0])&&w[1]?w[0]+' '+w[1]:w[0];}

/* ---- agregados ---- */
function dayIndex(){const m={};state.orders.forEach(o=>{const d=orderDay(o);(m[d]=m[d]||[]).push(o);});return m;}
function statsOf(os){
  const r={n:os.length,rev:0,cost:0,bags:0,kg:0,done:0,by:qtys(),pendBy:qtys(),pendBags:0};
  os.forEach(o=>{r.rev+=o.total;r.cost+=costOf(o);if(o.status==='entregado')r.done++;
    SIZES.forEach(s=>{const n=o.items[s].necesita;r.by[s]+=n;r.bags+=n;r.kg+=n*s;if(o.status!=='entregado'){r.pendBy[s]+=n;r.pendBags+=n;}});});
  r.profit=r.rev-r.cost;r.pend=r.n-r.done;return r;
}
function seriesDays(n,idx){idx=idx||dayIndex();const out=[],sod=startOfDay(Date.now());for(let i=n-1;i>=0;i--){const t=addDays(sod,-i),iso=localISO(t);out.push(Object.assign({t,iso},statsOf(idx[iso]||[])));}return out;}
function autoFor(t){const di=dowIdx(t),iso=localISO(t);
  return state.clients.filter(c=>c.auto&&c.auto[di]&&c.auto[di].on&&itemsBags(c.auto[di].items)>0&&!state.orders.some(o=>o.code===c.code&&o.source==='auto'&&orderDay(o)===iso)).map(c=>({c,items:c.auto[di].items}));}
function productionBy(iso){const q=qtys();state.production.forEach(p=>{if(localISO(p.ts)===iso)SIZES.forEach(s=>q[s]+=p.bags[s]||0);});return q;}
function clientWeekly(c){
  const ws=weekStart(Date.now()),since=addDays(ws,-56),weeks=[0,0,0,0,0,0,0,0],by=qtys();let inc=0,first=Infinity;
  state.orders.forEach(o=>{if(o.code!==c.code)return;const t=o.deliverAt||o.ts;if(t<since||t>=ws)return;
    SIZES.forEach(s=>by[s]+=o.items[s].necesita);inc+=o.total;first=Math.min(first,t);
    const w=Math.min(7,Math.floor((t-since)/(7*864e5)));weeks[w]+=bagsOf(o);});
  const tot=itemsBags(by),nW=tot?Math.max(1,Math.min(8,Math.ceil((ws-first)/(7*864e5)))):1;
  return {bags:tot/nW,income:inc/nW,by,weeks,top:SIZES.slice().sort((a,b)=>by[b]-by[a])[0]};
}
function clientStock(c){const r=lastReport(c.code),q=qtys();if(r)SIZES.forEach(s=>q[s]=r.items[s].tiene);return {q,when:r?r.ts:null};}

/* ---- datos de ejemplo ---- */
function seed(){
  const now=Date.now(),sod=startOfDay(now),el=now-sod,R=rng(4821);
  const tAgo=m=>sod+Math.max(0,el-m*6e4);
  const prices={5:{venta:35,costo:18},3:{venta:22,costo:12},2:{venta:16,costo:9},1:{venta:9,costo:5}};
  const clients=[
    {code:'MAR-482',name:'María Torres',zone:'Centro',location:'Av. Vallarta 1450, Centro',phone:'33 1234 5678',hasSensor:true,sensorType:'peso',sensorPct:62,
      auto:autoFrom({0:{5:10},3:{5:8,3:2},5:{5:12,2:2}}),favs:[{name:'Diario',items:qtys({5:6,3:2})},{name:'Fin de semana',items:qtys({5:12,3:4,2:2})}]},
    {code:'TAQ-115',name:'Taquería El Compa',zone:'Centro',location:'Calle Morelos 210, Centro',phone:'33 4410 2298',hasSensor:false},
    {code:'LUIS-901',name:'Luis Hernández',zone:'Centro',location:'Calle Reforma 88, Centro',phone:'33 9988 7766',hasSensor:false},
    {code:'DON-CHU',name:'Don Chucho · Tienda La Esquina',zone:'Centro',location:'Calzada Independencia 220, Centro',phone:'33 5566 4433',hasSensor:true,sensorType:'altura',sensorPct:21,
      auto:autoFrom({0:{5:6},2:{5:6},4:{5:6}})},
    {code:'NEV-330',name:'Nevería Brisas Fresh',zone:'Brisas',location:'Blvd. Brisas 340, Brisas',phone:'33 2201 7743',hasSensor:true,sensorType:'peso',sensorPct:8,
      auto:autoFrom({0:{5:6},1:{5:6},2:{5:6},3:{5:6},4:{5:6},5:{5:6},6:{5:6}})},
    {code:'ANC-712',name:'Mariscos El Ancla',zone:'Miramar',location:'Paseo Miramar 55, Miramar',phone:'33 7712 9034',hasSensor:true,sensorType:'peso',sensorPct:88},
    {code:'ABA-540',name:'Abarrotes Zamora',zone:'Elias Zamora',location:'Av. Elías Zamora 118',phone:'33 3345 6621',hasSensor:false},
    {code:'COSTA-269',name:'Restaurante Costa Azul',zone:'Elias Zamora',location:'Av. Elías Zamora 402',phone:'33 8890 1145',hasSensor:true,sensorType:'altura',sensorPct:45}
  ];
  const gen={'MAR-482':[[1],{5:4,3:2,2:1}],'TAQ-115':[[1,3,5],{5:3,3:1.5,2:1,1:.4}],'LUIS-901':[[2,5],{5:1,3:1,2:2,1:3}],'DON-CHU':[[5],{5:3,1:2}],
    'ANC-712':[[1,3,5],{5:6.5,3:1,2:.4,1:.3}],'ABA-540':[[1,4],{5:3,3:1.5,2:1,1:.6}],'COSTA-269':[[0,2,4,5],{5:6,3:1,2:.4,1:.3}]};
  const notes=['Dejar en mostrador','Tocar el timbre','Entrar por la puerta de atrás'];
  const orders=[];let seq=1000;
  const add=(c,q,opt)=>{opt.prices=prices;opt.id='P-'+(++seq);orders.push(makeOrder(c,q,opt));};
  for(let d=56;d>=1;d--){
    const day=addDays(sod,-d),di=dowIdx(day);
    clients.forEach(c=>{
      if(c.auto&&c.auto[di].on)add(c,c.auto[di].items,{status:'entregado',ts:day+(360+(R()*25|0))*6e4,source:'auto'});
      const g=gen[c.code];
      if(g&&g[0].includes(di)&&R()<.9){
        const q={},t={};SIZES.forEach(s=>{q[s]=Math.round((g[1][s]||0)*(.55+R()*.9));t[s]=Math.round((g[1][s]||0)*R()*.7);});
        if(!itemsBags(q))q[5]=2;
        add(c,q,{status:'entregado',ts:day+(420+(R()*360|0))*6e4,tiene:t,note:R()<.1?notes[R()*3|0]:''});
      }
    });
  }
  const C=k=>clients.find(c=>c.code===k);
  add(C('NEV-330'),{5:4,3:2},{status:'entregado',ts:addDays(sod,-3)+15*HOUR,tiene:{5:3,3:1}});
  const di0=dowIdx(sod);let first=true;
  clients.forEach(c=>{if(c.auto&&c.auto[di0].on){add(c,c.auto[di0].items,{status:first?'entregado':'pendiente',ts:Math.min(now,sod+6*HOUR),source:'auto'});first=false;}});
  add(C('ANC-712'),{5:9,3:1},{status:'entregado',ts:tAgo(240),tiene:{5:15,3:2}});
  add(C('TAQ-115'),{5:4,3:2,2:1},{ts:sod-3*HOUR,deliverAt:sod,window:WINDOWS[1],tiene:{5:2,3:1},note:'Tocar el timbre del local'});
  add(C('LUIS-901'),{5:1,2:2,1:4},{ts:tAgo(120),tiene:{3:1,1:3},note:'Dejar en la puerta de atrás'});
  add(C('COSTA-269'),{5:7,3:1},{ts:tAgo(75),deliverAt:sod,window:WINDOWS[2],tiene:{5:9,3:1}});
  add(C('MAR-482'),{5:15,3:4},{ts:tAgo(20),deliverAt:addDays(sod,1),window:WINDOWS[0],tiene:{5:34,3:2},note:'Evento: llegar antes de las 10'});
  add(C('ABA-540'),{5:4,3:2,2:2,1:1},{ts:tAgo(10),deliverAt:addDays(sod,2),window:WINDOWS[3],tiene:{5:1,3:1,2:1}});
  const idx={};orders.forEach(o=>{const k=localISO(o.deliverAt||o.ts);(idx[k]=idx[k]||[]).push(o);});
  const production=[];
  for(let d=14;d>=0;d--){
    const day=addDays(sod,-d),dem=qtys(),b={};
    (idx[localISO(day)]||[]).forEach(o=>SIZES.forEach(s=>dem[s]+=o.items[s].necesita));
    SIZES.forEach(s=>b[s]=Math.round(dem[s]*(d?1.04+R()*.14:.85)));
    production.push({ts:d?day+5*HOUR:Math.min(now,sod+5*HOUR),bags:b});
  }
  const employees=[{name:'Jaime Topete',role:'Dueño',code:''},{name:'Rosa Jiménez',role:'Producción',code:'PRO-ROSAJI-201',surname:'Jiménez'},{name:'Carlos Ruiz',role:'Administrador',code:'ADM-CARLOSRU-3108',surname:'Ruiz'}];
  return {clients,employees,prices,orders,production,seq,autoRun:localISO(sod)};
}

/* ---- guardar, pedidos automáticos y arranque ---- */
function load(){try{const r=localStorage.getItem(STORE_KEY);if(r)return JSON.parse(r);}catch(e){}return seed();}
function save(){try{localStorage.setItem(STORE_KEY,JSON.stringify(state));}catch(e){}}
function runAuto(){
  const t=todayISO();if(state.autoRun===t)return;
  const now=Date.now(),sod=startOfDay(now);
  autoFor(sod).forEach(x=>state.orders.push(makeOrder(x.c,x.items,{ts:Math.min(now,sod+6*HOUR),source:'auto'})));
  state.autoRun=t;
}
function setView(v){
  VIEW=v;
  ['client','admin','staff'].forEach(k=>{document.getElementById(k+'-view').hidden=v!==k;document.getElementById('btn-view-'+k).classList.toggle('active',v===k);});
  if(v==='client')renderClient();else renderAdmin();
}
function boot(){
  state=load();runAuto();save();
  if(MODE!=='demo'){
    document.querySelector('.proto-bar').hidden=true;
    document.title='Central de Hielo'+({admin:' · Panel',equipo:' · Equipo',cliente:''})[MODE];
    setView({cliente:'client',admin:'admin',equipo:'staff'}[MODE]);return;
  }
  ['client','admin','staff'].forEach(k=>document.getElementById('btn-view-'+k).onclick=()=>setView(k));
  renderClient();
  setView(new URLSearchParams(location.search).get('code')?'client':'admin');
}
