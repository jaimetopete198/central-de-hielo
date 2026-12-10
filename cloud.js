'use strict';
/* ===== Nube (Supabase) =====
   En centralice.app los datos viven en Supabase; en cualquier otra dirección (demo) siguen en el navegador.
   El resto de la app no cambia: sigue usando `state` y `save()`. Aquí `save()` sube solo lo que cambió. */
const CLOUD=MODE!=='demo'&&!!(window.SUPA&&SUPA.url&&SUPA.key)&&(location.hostname.endsWith(DOMAIN)||new URLSearchParams(location.search).has('cloud'));
const CL={sb:null,role:null,email:'',snap:{},timer:null,busy:false,again:false,err:'',later:false,auth:'in',msg:'',authErr:'',ch:null};
const ZERO_PRICES=()=>{const p={};SIZES.forEach(s=>p[s]={venta:0,costo:0});return p;};
const CODE_ABC='ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function rndCode(n){let s='';const a=new Uint32Array(n);crypto.getRandomValues(a);a.forEach(x=>s+=CODE_ABC[x%CODE_ABC.length]);return s;}

/* --- qué fila es cada cosa --- */
const TBL={
  clients:{get:()=>state.clients||[],key:c=>c.code},
  orders:{get:()=>state.orders||[],key:o=>o.id},
  production:{get:()=>state.production||[],key:p=>'PR-'+p.ts},
  employees:{get:()=>state.employees||[],key:e=>e.code||'DUENO'},
  settings:{get:()=>[{k:'prices',v:state.prices},{k:'zones',v:state.zones||ZONES.slice()}],key:x=>x.k,val:x=>x.v}
};
function rowsOf(t){const d=TBL[t],m={};d.get().forEach(x=>{m[d.key(x)]=d.val?d.val(x):x;});return m;}
function snapAll(){CL.snap={};for(const t in TBL){const m=rowsOf(t),s={};for(const k in m)s[k]=JSON.stringify(m[k]);CL.snap[t]=s;}}
function diff(t){const m=rowsOf(t),s=CL.snap[t]||{},up=[],del=[];
  for(const k in m){const j=JSON.stringify(m[k]);if(s[k]!==j)up.push({k,data:m[k],j});}
  for(const k in s)if(!(k in m))del.push(k);return {up,del};}
function mark(t,up,del){const s=CL.snap[t]=CL.snap[t]||{};up.forEach(r=>s[r.k]=r.j);del.forEach(k=>delete s[k]);}
function chunks(a,n){const o=[];for(let i=0;i<a.length;i+=n)o.push(a.slice(i,i+n));return o;}

/* --- guardar: solo lo que cambió --- */
function cloudSave(){clearTimeout(CL.timer);CL.timer=setTimeout(cloudPush,250);}
async function cloudPush(){
  if(CL.busy){CL.again=true;return;}
  CL.busy=true;CL.again=false;
  try{
    if(MODE==='admin')await pushAdmin();
    else if(MODE==='cliente')await pushClient();
    else if(MODE==='equipo')await pushStaff();
    if(CL.err){CL.err='';cloudStatus();}
  }catch(e){console.warn('No se guardó',e);CL.err='Sin conexión. Lo intentamos de nuevo…';cloudStatus();setTimeout(cloudSave,5000);}
  CL.busy=false;if(CL.again)cloudSave();
}
async function pushAdmin(){
  if(!CL.role)return;
  if(CL.role==='Dueño'){ // nunca perder la fila del dueño (p. ej. al restaurar un respaldo)
    if(!state.employees.some(e=>e.role==='Dueño'))state.employees.unshift({name:'Dueño',role:'Dueño',code:''});
  }
  for(const t of ['settings','employees','clients','production','orders']){
    if(CL.role!=='Dueño'&&t==='employees')continue;
    const {up,del}=diff(t);
    const ups=t==='settings'&&CL.role!=='Dueño'?up.filter(r=>r.k==='zones'):up;
    for(const c of chunks(ups,400)){const {error}=await CL.sb.from(t).upsert(c.map(r=>({k:r.k,data:r.data})));if(error)throw error;}
    for(const c of chunks(t==='settings'?[]:del,200)){const {error}=await CL.sb.from(t).delete().in('k',c);if(error)throw error;}
    mark(t,ups,t==='settings'?[]:del);
  }
}
async function pushClient(){
  if(!cs.code)return;
  const o=diff('orders'),c=diff('clients');
  if(!o.up.length&&!o.del.length&&!c.up.length)return;
  const me=c.up.find(r=>r.k===cs.code);
  const {error}=await CL.sb.rpc('client_sync',{p_code:cs.code,p_orders:o.up.map(r=>r.data),p_deleted:o.del,
    p_client:me?{auto:me.data.auto||null,favs:me.data.favs||null}:null});
  if(error)throw error;
  mark('orders',o.up,o.del);mark('clients',c.up,[]);
}
async function pushStaff(){
  if(!ss.code)return;
  const o=diff('orders');if(!o.up.length)return;
  const {error}=await CL.sb.rpc('staff_sync',{p_code:ss.code,p_orders:o.up.map(r=>({id:r.k,prepared:!!r.data.prepared,status:r.data.status}))});
  if(error)throw error;
  mark('orders',o.up,[]);
}

/* --- leer --- */
async function loadAll(){
  const out={};
  for(const t of ['clients','orders','production','employees','settings']){
    let all=[],from=0;
    for(;;){const {data,error}=await CL.sb.from(t).select('k,data').range(from,from+999);if(error)throw error;
      all=all.concat(data);if(data.length<1000)break;from+=1000;}
    out[t]=all;
  }
  const set={};out.settings.forEach(r=>set[r.k]=r.data);
  state={clients:out.clients.map(r=>r.data),orders:out.orders.map(r=>r.data),production:out.production.map(r=>r.data),
    employees:out.employees.map(r=>r.data),prices:set.prices||ZERO_PRICES(),zones:set.zones||ZONES.slice(),seq:1000,autoRun:todayISO()};
  snapAll();
}
function emptyState(){return {clients:[],orders:[],production:[],employees:[],prices:ZERO_PRICES(),zones:[],seq:1000,autoRun:todayISO()};}
async function clientEnter(code){
  const {data,error}=await CL.sb.rpc('client_load',{p_code:String(code||'').trim()});
  if(error)throw error;if(!data)return null;
  state={clients:[data.client],orders:data.orders||[],prices:data.prices,production:[],employees:[],zones:[],seq:1000,autoRun:todayISO()};
  snapAll();return data.client;
}
async function staffEnter(code){
  const {data,error}=await CL.sb.rpc('staff_load',{p_code:String(code||'').trim()});
  if(error)throw error;if(!data)return null;
  if(data.employee.role!=='Producción')return data.employee;
  state={clients:[],orders:data.orders||[],prices:ZERO_PRICES(),production:[],employees:[data.employee],zones:[],seq:1000,autoRun:todayISO()};
  snapAll();return data.employee;
}

/* --- cambios de otros aparatos --- */
function applyRemote(p){
  const t=p.table,d=TBL[t];if(!d||!state)return;
  if(p.eventType==='DELETE'){const k=p.old&&p.old.k;if(!k||t==='settings')return;
    const arr=d.get(),i=arr.findIndex(x=>d.key(x)===k);if(i>=0)arr.splice(i,1);delete (CL.snap[t]||{})[k];return redraw();}
  const r=p.new;if(!r||!r.k)return;const j=JSON.stringify(r.data);
  if((CL.snap[t]||{})[r.k]===j)return;
  if(t==='settings'){if(r.k==='prices')state.prices=r.data;else if(r.k==='zones')state.zones=r.data;else return;}
  else{const arr=d.get(),i=arr.findIndex(x=>d.key(x)===r.k);if(i>=0)arr[i]=r.data;else arr.push(r.data);}
  (CL.snap[t]=CL.snap[t]||{})[r.k]=j;redraw();
}
function typing(){const a=document.activeElement;return a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&a.type!=='range'&&a.type!=='file';}
function redraw(){
  clearTimeout(CL.rd);CL.rd=setTimeout(()=>{if(typing()){CL.later=true;return;}CL.later=false;
    if(MODE==='cliente')renderClient();else renderAdmin();},150);
}
document.addEventListener('focusout',()=>{if(CL.later)setTimeout(()=>{if(!typing())redraw();},200);});
async function refresh(){
  if(!CLOUD||!CL.sb||CL.busy||CL.timer&&diffPending())return;
  try{
    if(MODE==='admin'&&CL.role){await loadAll();}
    else if(MODE==='cliente'&&cs.code){await clientEnter(cs.code);}
    else if(MODE==='equipo'&&ss.code){await staffEnter(ss.code);}
    else return;
    redraw();
  }catch(e){console.warn(e);}
}
function diffPending(){for(const t in TBL){const d=diff(t);if(d.up.length||d.del.length)return true;}return false;}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')refresh();});
function subscribe(){
  if(CL.ch)CL.sb.removeChannel(CL.ch);
  CL.ch=CL.sb.channel('cambios');
  ['clients','orders','production','settings'].forEach(t=>CL.ch.on('postgres_changes',{event:'*',schema:'public',table:t},applyRemote));
  CL.ch.subscribe();
}

/* --- aviso pequeño de guardado --- */
function cloudStatus(){
  let b=document.getElementById('cloud-status');
  if(!b){b=document.createElement('div');b.id='cloud-status';b.setAttribute('role','status');document.body.appendChild(b);}
  b.textContent=CL.err;b.hidden=!CL.err;
}

/* --- entrada del dueño y administradores --- */
async function afterLogin(session){
  CL.email=(session.user.email||'').toLowerCase();
  let {data:role}=await CL.sb.rpc('my_role');
  if(!role&&CL.invite){const r=await CL.sb.rpc('claim_invite',{p_code:CL.invite});role=r.data&&['Dueño','Administrador'].includes(r.data)?r.data:null;CL.invite='';}
  CL.role=role||null;
  if(!CL.role){CL.auth='nobody';state=emptyState();renderAdmin();return;}
  await CL.sb.rpc('run_auto');
  await loadAll();subscribe();CL.auth='in';renderAdmin();
}
function renderLogin(el){
  const m=CL.auth,f=(id,lbl,type,ac,ph)=>'<label for="'+id+'">'+lbl+'</label><input id="'+id+'" type="'+type+'" autocomplete="'+ac+'"'+(ph?' placeholder="'+ph+'"':'')+' style="width:100%;margin:6px 0 14px">';
  let body;
  if(m==='nobody')body='<p class="login-p">Entraste como <b>'+esc(CL.email)+'</b>, pero esa cuenta todavía no tiene acceso al panel. Si eres administrador, escribe el código que te dio el dueño.</p>'+
    f('li-code','Código de invitación','text','off','Ej. ADM-CARLOSRU')+'<button class="btn block" id="li-go">Usar código</button><div class="login-links"><button class="link-btn" id="li-out">Salir</button></div>';
  else if(m==='reset')body=f('li-pass','Contraseña nueva','password','new-password','Mínimo 8 caracteres')+'<button class="btn block" id="li-go">Guardar contraseña</button>';
  else body=f('li-email','Correo','email','username','tu@correo.com')+
    (m==='forgot'?'':f('li-pass','Contraseña','password',m==='up'?'new-password':'current-password',m==='up'?'Mínimo 8 caracteres':''))+
    (m==='up'?f('li-code','Código de invitación (si eres administrador)','text','off','Ej. ADM-CARLOSRU'):'')+
    '<button class="btn block" id="li-go">'+({in:'Entrar',up:'Crear cuenta',forgot:'Mandarme el enlace'})[m]+'</button>';
  const links=m==='in'?'<button class="link-btn" data-m="up">¿Primera vez? Crea tu cuenta</button><button class="link-btn" data-m="forgot">Olvidé mi contraseña</button>':
    (m==='up'||m==='forgot')?'<button class="link-btn" data-m="in">Ya tengo cuenta</button>':'';
  el.innerHTML='<div class="cw"><div class="brand"><div class="mark">H</div><div><h1>Central de Hielo</h1><span>Panel</span></div></div>'+
    '<div class="card lookup login">'+body+
    (CL.authErr?'<div class="error" role="alert">'+esc(CL.authErr)+'</div>':'')+(CL.msg?'<div class="hint" role="status">'+esc(CL.msg)+'</div>':'')+
    (links?'<div class="login-links">'+links+'</div>':'')+'</div></div>';
  el.querySelectorAll('[data-m]').forEach(b=>b.onclick=()=>{CL.auth=b.dataset.m;CL.authErr='';CL.msg='';renderAdmin();});
  const out=document.getElementById('li-out');if(out)out.onclick=cloudSignOut;
  const go=document.getElementById('li-go');if(!go)return;
  const val=id=>{const x=document.getElementById(id);return x?x.value.trim():'';};
  const run=async()=>{
    CL.authErr='';CL.msg='';go.disabled=true;go.textContent='Un momento…';
    const email=val('li-email'),pass=document.getElementById('li-pass')?document.getElementById('li-pass').value:'';
    try{
      if(m==='nobody'){const r=await CL.sb.rpc('claim_invite',{p_code:val('li-code')});if(r.error)throw r.error;
        if(!r.data||!['Dueño','Administrador'].includes(r.data))throw new Error('Ese código no es válido o ya se usó.');
        const {data}=await CL.sb.auth.getSession();await afterLogin(data.session);return;}
      if(m==='in'){const {data,error}=await CL.sb.auth.signInWithPassword({email,password:pass});if(error)throw error;await afterLogin(data.session);return;}
      if(m==='up'){if(pass.length<8)throw new Error('La contraseña debe tener al menos 8 caracteres.');
        CL.invite=val('li-code');const {data,error}=await CL.sb.auth.signUp({email,password:pass,options:{emailRedirectTo:location.origin}});if(error)throw error;
        if(data.session){await afterLogin(data.session);return;}
        CL.auth='in';CL.msg='Te mandamos un correo para confirmar tu cuenta. Ábrelo desde este mismo aparato y entrarás solo.';}
      if(m==='forgot'){const {error}=await CL.sb.auth.resetPasswordForEmail(email,{redirectTo:location.origin});if(error)throw error;
        CL.auth='in';CL.msg='Si ese correo tiene cuenta, te llegó un enlace para poner una contraseña nueva.';}
      if(m==='reset'){if(pass.length<8)throw new Error('La contraseña debe tener al menos 8 caracteres.');
        const {error}=await CL.sb.auth.updateUser({password:pass});if(error)throw error;
        const {data}=await CL.sb.auth.getSession();CL.msg='';await afterLogin(data.session);return;}
    }catch(e){CL.authErr=authMsg(e);}
    renderAdmin();
  };
  go.onclick=run;el.querySelectorAll('input').forEach(i=>i.onkeydown=e=>{if(e.key==='Enter')run();});
  const first=el.querySelector('input');if(first)first.focus();
}
function authMsg(e){const t=String(e&&e.message||e);
  if(/Invalid login/i.test(t))return 'Correo o contraseña incorrectos.';
  if(/already registered|already exists/i.test(t))return 'Ese correo ya tiene cuenta. Entra con tu contraseña.';
  if(/Email not confirmed/i.test(t))return 'Primero confirma tu correo con el enlace que te mandamos.';
  if(/valid email|invalid.*email/i.test(t))return 'Escribe un correo válido.';
  if(/rate limit|too many/i.test(t))return 'Demasiados intentos. Espera un minuto.';
  if(/Failed to fetch|NetworkError/i.test(t))return 'Sin conexión. Revisa tu internet.';
  return t;}
async function cloudSignOut(){try{await CL.sb.auth.signOut();}catch(e){}if(CL.ch){CL.sb.removeChannel(CL.ch);CL.ch=null;}
  Object.assign(CL,{role:null,email:'',auth:'in',msg:'',authErr:''});state=emptyState();snapAll();renderAdmin();}

/* --- arranque --- */
function loadScript(src){return new Promise((ok,ko)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=ko;document.head.appendChild(s);});}
async function start(){
  if(!CLOUD){boot();return;}
  save=cloudSave;
  nextId=()=>{let id;do{id='P-'+rndCode(5);}while(state.orders.some(o=>o.id===id));return id;};
  runAuto=()=>{};
  state=emptyState();snapAll();
  document.querySelector('.proto-bar').hidden=true;
  document.title='Central de Hielo'+({admin:' · Panel',equipo:' · Equipo',cliente:''})[MODE];
  const view={cliente:'client',admin:'admin',equipo:'staff'}[MODE];
  const box=document.getElementById(view+'-view');
  ['client','admin','staff'].forEach(k=>document.getElementById(k+'-view').hidden=k!==view);VIEW=view;
  box.innerHTML='<div class="cw"><div class="loading">Cargando…</div></div>';
  try{await loadScript('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js');}
  catch(e){box.innerHTML='<div class="cw"><div class="error">No se pudo conectar. Revisa tu internet y vuelve a abrir la página.</div></div>';return;}
  CL.sb=supabase.createClient(SUPA.url,SUPA.key,{auth:{persistSession:MODE==='admin',detectSessionInUrl:MODE==='admin'}});
  if(MODE==='admin'){
    CL.sb.auth.onAuthStateChange((ev)=>{if(ev==='PASSWORD_RECOVERY'){CL.auth='reset';CL.role=null;renderAdmin();}});
    const {data}=await CL.sb.auth.getSession();
    if(data.session&&CL.auth!=='reset'){try{await afterLogin(data.session);}catch(e){console.warn(e);CL.authErr=authMsg(e);renderAdmin();}}
    else renderAdmin();
  }else if(MODE==='cliente'){
    const code=new URLSearchParams(location.search).get('code');
    if(code){try{const c=await clientEnter(code);if(c)cs.code=c.code;else{cs.typed=code;cs.error='No encontramos ese código. Revisa tu QR o pregunta en mostrador.';}}catch(e){cs.error='Sin conexión. Revisa tu internet.';}}
    renderClient();
  }else renderAdmin();
}
setInterval(()=>{if(CLOUD&&document.visibilityState==='visible'&&(MODE==='equipo'&&ss.code||MODE==='cliente'&&cs.code))refresh();},30000);
