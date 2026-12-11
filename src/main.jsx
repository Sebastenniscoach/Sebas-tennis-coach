import React,{useEffect,useState} from 'react';
import{createRoot}from'react-dom/client';
import{createClient}from'@supabase/supabase-js';
import './style.css';
import{Academia,MiProgreso}from'./academia.jsx';
import{NoticiasPublic,NoticiasAdmin}from'./noticias.jsx';
import{BolaS,Insignia}from'./logo.jsx';
import{Registro,useCategories}from'./registro.jsx';
import{Tips,TipsAdmin}from'./tips.jsx';
import{Retos,CampeonReto}from'./retos.jsx';
import{MiZona,Liga,MotivacionAdmin}from'./motivacion.jsx';
import{SebasDice}from'./avatar.jsx';
import{useFamilia,ElegirReserva,MiFamilia,CreditosAviso,CalendarioClase,useMercadoPago,PagarBoton,etiquetaPago,AvisosCelular,guardarReferido,aplicarReferido,InvitaAmigo,OpinionesInicio,OpinionForm,OpinionesAdmin,Diplomas,IngresosCoach,HORAS_CANCELAR,horasPara,WA_SEBAS}from'./mejoras8.jsx';
import{ServiciosAdmin,CoachExtras,Encuesta,Privacidad,WaitButton,useUsage,useWaitlist,CalendarioCoach}from'./extras.jsx';
const url=import.meta.env.VITE_SUPABASE_URL;
const key=import.meta.env.VITE_SUPABASE_ANON_KEY;
const db=url&&key?createClient(url,key):null;
guardarReferido();
const money=n=>new Intl.NumberFormat('es-MX',{style:'currency',currency:'MXN',maximumFractionDigits:0}).format(n||0);
const when=v=>new Date(v).toLocaleString('es-MX',{timeZone:'America/Mexico_City',dateStyle:'medium',timeStyle:'short'});
const TABS=['Inicio','Noticias','Academia','Registro','Reservar','Mis reservas','Contacto'];
const REG0={age:'',played_before:'',played_time:'',medical_conditions:'',membership_number:'',gender:'',guardian_name:'',phone:'',category:''};
const REGKEYS=Object.keys(REG0);
// Estados que ocupan cupo (una reserva cancelada libera el lugar).
const ACTIVE=['pending','confirmed'];
const STATUS={pending:'Pendiente de confirmación',confirmed:'Confirmada',cancelled:'Cancelada'};
// Traduce los mensajes más comunes de Supabase Auth / PostgREST al español.
const es=m=>{if(!m)return '';const t={'Invalid login credentials':'Correo o contraseña incorrectos.','Email not confirmed':'Tu correo aún no está confirmado. Revisa tu bandeja de entrada (y spam).','User already registered':'Este correo ya tiene una cuenta. Inicia sesión o recupera tu contraseña.','Password should be at least 6 characters':'La contraseña debe tener al menos 6 caracteres.','Failed to fetch':'Sin conexión con el servidor. Intenta de nuevo en unos minutos.'};const k=Object.keys(t).find(x=>m.includes(x));return k?t[k]:m};
// Si la función RPC todavía no existe en Supabase (migración no aplicada), PostgREST responde PGRST202 / 42883.
const missingFn=e=>e&&(e.code==='PGRST202'||e.code==='42883');
function App(){
const[tab,setTab]=useState('Inicio'),[session,setSession]=useState(null),[coach,setCoach]=useState(false),[services,setServices]=useState([]),[slots,setSlots]=useState([]),[bookings,setBookings]=useState([]),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[fullName,setFullName]=useState(''),
[tennisLevel,setTennisLevel]=useState('Principiante'),[mode,setMode]=useState('login'),[admin,setAdmin]=useState(false),[profiles,setProfiles]=useState([]),[bookedSlots,setBookedSlots]=useState([]),[adminTab,setAdminTab]=useState('Reservas'),[reg,setReg]=useState(REG0),[myProfile,setMyProfile]=useState(null),[payEdit,setPayEdit]=useState({}),
  [form,setForm]=useState({service_id:'',starts_at:'',ends_at:'',location:'',weeks:'1'});
const[usage,reloadUsage]=useUsage(db),[waits,reloadWaits]=useWaitlist(db,session);
const familia=useFamilia(db,session),mp=useMercadoPago(),[elegir,setElegir]=useState(null),[familias,setFamilias]=useState([]);
useEffect(()=>{if(new URLSearchParams(location.search).get('tab')==='reservas'){setTab('Mis reservas');history.replaceState(null,'',location.pathname)}},[]);
useEffect(()=>{const q=new URLSearchParams(location.search).get('pago');if(q){setTab('Mis reservas');setNotice(q==='ok'?'¡Pago recibido! En unos segundos tu clase aparecerá como pagada.':q==='pendiente'?'Tu pago está en proceso. Te avisaremos cuando se acredite.':'El pago no se completó. Puedes intentarlo de nuevo.');history.replaceState(null,'',location.pathname)}},[]);
useEffect(()=>{reloadUsage()},[bookings.length,slots.length]);
useEffect(()=>{if((location.hash||'').startsWith('#reto-'))setTab('Academia')},[]);
async function load(){if(!db)return;let[s,a]=await Promise.all([db.from('services').select('*').eq('active',true).order('id'),db.from('availability').select('id,service_id,starts_at,ends_at,location,is_available').eq('is_available',true).gte('starts_at',new Date().toISOString()).order('starts_at')]);if(s.error&&/payment_url/.test(s.error.message||''))s=await db.from('services').select('id,name,duration_minutes,price_mxn,capacity,active').eq('active',true).order('id');if(s.error)setNotice('No se pudieron leer los servicios: '+s.error.message);else setServices(s.data||[]);if(a.error)setNotice('No se pudieron leer los horarios: '+a.error.message);else setSlots(a.data||[])}

async function authRefresh(user) {
  setSession(user || null);

  if (!db || !user) {
    setCoach(false);
    setAdmin(false);
    setBookings([]);
    setProfiles([]);
    setMyProfile(null);
    return;
  }

  // Perfil propio. Si se registró con correo por confirmar, sus datos quedaron en la cuenta: se copian al perfil.
  const me = await db.from('profiles').select('*').eq('id', user.id).maybeSingle();
  if (!me.error && me.data) {
    const meta = user.user_metadata || {}, patch = {};
    for (const k of REGKEYS) if ((me.data[k] === null || me.data[k] === undefined || me.data[k] === '') && meta[k] !== undefined && meta[k] !== '' && k in me.data) patch[k] = meta[k];
    if (Object.keys(patch).length) { const u = await db.from('profiles').update(patch).eq('id', user.id); if (!u.error) Object.assign(me.data, patch); }
    setMyProfile(me.data);
  } else setMyProfile(null);

  const r = await db
    .from('coach_admins')
    .select('user_id')
    .eq('user_id', user.id)
    .maybeSingle();

  const isCoach = !r.error && !!r.data;
  setCoach(isCoach);

  aplicarReferido(db, user);
  let b = await db
    .from('bookings')
    .select('id,player_id,availability_id,status,created_at,family_member_id,paid_at,paid_method,paid_amount')
    .order('created_at', { ascending: false });
  if (b.error && /column|family_member_id|paid_/i.test(b.error.message || ''))
    b = await db.from('bookings').select('id,player_id,availability_id,status,created_at').order('created_at', { ascending: false });

  if (!b.error) {
    const list = b.data || [];
    setBookings(list);
    // Datos del horario de cada reserva (aunque ya haya pasado o el coach lo haya retirado).
    // Antes se buscaban solo entre los horarios futuros disponibles y aparecía "Invalid Date".
    const ids = [...new Set(list.map(x => x.availability_id).filter(Boolean))];
    if (ids.length) {
      const a = await db
        .from('availability')
        .select('id,service_id,starts_at,ends_at,location,is_available')
        .in('id', ids);
      if (!a.error) setBookedSlots(a.data || []);
    } else setBookedSlots([]);
  } else setNotice('No se pudieron leer las reservas: ' + es(b.error.message));

  if (isCoach) {
    const p = await db
      .from('profiles')
      .select('*');

    if (!p.error) setProfiles(p.data || []);
    else setNotice('Error al cargar alumnos: ' + p.error.message);
    const fm = await db.from('family_members').select('id,name,parent_id');
    setFamilias(fm.error ? [] : fm.data || []);
  } else {
    setProfiles([]);
  }
}

// onAuthStateChange ya emite INITIAL_SESSION al cargar, así que no hace falta una llamada extra a getUser()
// (antes authRefresh corría dos veces en paralelo). Las consultas a Supabase se difieren con setTimeout
// porque ejecutarlas dentro del callback puede bloquear el cliente de auth (advertencia de supabase-js v2).
useEffect(()=>{if(!db)return;load();const{data:{subscription}}=db.auth.onAuthStateChange((event,s)=>{if(event==='PASSWORD_RECOVERY'){setMode('reset');setTab('Contacto');setAdmin(false)}setTimeout(()=>authRefresh(s?.user),0)});return()=>subscription.unsubscribe()},[]);
async function forgot(){if(!db)return;if(!email){setNotice('Escribe tu correo y vuelve a pulsar "Olvidé mi contraseña".');return}setBusy(true);const r=await db.auth.resetPasswordForEmail(email,{redirectTo:window.location.origin});setBusy(false);setNotice(r.error?es(r.error.message):'Te enviamos un correo para restablecer tu contraseña.')}
async function login(e){e.preventDefault();if(!db)return;if(mode==='reset'){setBusy(true);const r=await db.auth.updateUser({password});setBusy(false);setNotice(r.error?es(r.error.message):'Contraseña actualizada.');if(!r.error){setPassword('');setMode('login')}return}setBusy(true);setNotice('');const r=mode==='login'?await db.auth.signInWithPassword({email,password}):await db.auth.signUp({
  email,
  password,
  options: {
    emailRedirectTo: window.location.origin,
    data: {
      full_name: fullName.trim(),
      tennis_level: tennisLevel,
      ...Object.fromEntries(Object.entries(reg).filter(([k, v]) => v !== '').map(([k, v]) => [k, k === 'age' ? Number(v) : k === 'played_before' ? v === 'si' : v]))
    }
  }
});setBusy(false);setNotice(r.error?es(r.error.message):mode==='login'?'Sesión iniciada.':r.data?.session?'Cuenta creada. ¡Bienvenido!':'Cuenta registrada. Revisa tu correo (y spam) para confirmarla antes de iniciar sesión.');if(!r.error)setPassword('')}
async function reserve(id){if(!session){setNotice('Inicia sesión para solicitar una clase.');setTab('Contacto');return}if(coach){setNotice('El coach administra los horarios desde su panel.');return}
  if(familia.fam.length||familia.credits){setElegir({id});return}
  doReserve(id,null,false)}
async function bookOne(id,member,credit){
  // Preferente: función v8 (familia y créditos). Respaldo: función anterior o inserción directa.
  let r=await db.rpc('request_booking_v2',{p_availability_id:id,p_family_member_id:member,p_use_credit:!!credit});
  if(missingFn(r.error)){if(member||credit)return{error:{message:'Primero hay que ejecutar el SQL 6-mejoras_v8 en Supabase.'}};r=await db.rpc('request_booking',{p_availability_id:id});if(missingFn(r.error))r=await db.from('bookings').insert({availability_id:id,player_id:session.id,status:'pending'})}
  return r}
async function doReserve(id,member,credit){
  if(!member&&bookings.some(b=>b.player_id===session.id&&String(b.availability_id)===String(id)&&ACTIVE.includes(b.status)&&!b.family_member_id)){setNotice('Ya tienes una solicitud para este horario. Revísala en "Mis reservas".');return}
  setBusy(true);const r=await bookOne(id,member,credit);setBusy(false);
  setNotice(r.error?'No se pudo solicitar: '+es(r.error.message):credit?'Solicitud enviada y pagada con tu clase a favor. Sebastián la confirmará.':'Solicitud enviada. El coach deberá confirmarla; después puedes pagarla en "Mis reservas".');if(!r.error){familia.reload();reloadUsage();authRefresh(session)}}
async function cancelMine(id){const b=bookings.find(x=>x.id===id),sl=b&&slotOf(b.availability_id);
  if(sl?.starts_at&&horasPara(sl.starts_at)<HORAS_CANCELAR){setNotice(`Faltan menos de ${HORAS_CANCELAR} horas para la clase, ya no se puede cancelar desde la app. Escríbele a Sebastián por WhatsApp al ${WA_SEBAS.slice(2)}.`);return}
  if(!window.confirm('¿Cancelar esta clase?'+(b?.paid_at?'\n\nComo ya está pagada, te quedará como clase a favor para usarla en otro horario.':'')))return;
  setBusy(true);let r=await db.rpc('cancel_booking_v2',{p_booking_id:id});
  if(missingFn(r.error)){r=await db.rpc('cancel_my_booking',{p_booking_id:id});if(missingFn(r.error))r=await db.from('bookings').update({status:'cancelled'}).eq('id',id).eq('player_id',session.id).select('id')}
  setBusy(false);
  if(!r.error&&Array.isArray(r.data)&&!r.data.length){setNotice('No se pudo cancelar: la base de datos no permite que el alumno modifique su reserva. Escríbele a Sebastián por WhatsApp.');return}
  setNotice(r.error?'No se pudo cancelar: '+es(r.error.message):r.data==='credito'?'Clase cancelada. Te quedó 1 clase a favor 🎟️':'Solicitud cancelada.');if(!r.error){familia.reload();authRefresh(session)}}
// Clase fija semanal: mismo servicio, lugar, día de la semana y hora (en hora de México).
const fixedKey=sl=>sl?[sl.service_id,(sl.location||'').trim().toLowerCase(),new Date(sl.starts_at).toLocaleString('es-MX',{timeZone:'America/Mexico_City',weekday:'long',hour:'2-digit',minute:'2-digit'})].join('|'):'';
const bookable=x=>!mine.some(b=>String(b.availability_id)===String(x.id)&&ACTIVE.includes(b.status))&&(usage[String(x.id)]||0)<(service(x.service_id)?.capacity||1);
const weekly=sl=>{const k=fixedKey(sl);return slots.filter(x=>fixedKey(x)===k&&new Date(x.starts_at)>=new Date(sl.starts_at)&&bookable(x))};
const firstOfSeries=sl=>slots.find(x=>fixedKey(x)===fixedKey(sl)&&bookable(x))?.id===sl.id;
const dayTime=sl=>{const d=new Date(sl.starts_at),w=d.toLocaleString('es-MX',{timeZone:'America/Mexico_City',weekday:'long'});return (/s$/.test(w)?w:w+'s')+' '+d.toLocaleString('es-MX',{timeZone:'America/Mexico_City',hour:'numeric',minute:'2-digit'})};
async function reserveWeekly(sl){if(!session){setNotice('Inicia sesión para solicitar una clase.');setTab('Contacto');return}if(coach){setNotice('El coach administra los horarios desde su panel.');return}
  const list=weekly(sl);if(!list.length)return;
  if(!(familia.fam.length&&!('_member' in sl))&&!window.confirm(`¿Apartar tu clase fija de los ${dayTime(sl)}?\n\nSe enviarán ${list.length} solicitudes, una por semana:\n`+list.map(x=>'• '+when(x.starts_at)).join('\n')+'\n\nCada clase la confirma Sebastián y se paga por separado.'))return;
  if(familia.fam.length&&!('_member' in sl)){setElegir({id:sl.id,weekly:true});return}
  setBusy(true);let ok=0,fail=0;
  for(const x of list){const r=await bookOne(x.id,sl._member||null,false);r.error?fail++:ok++}
  setBusy(false);setNotice(`Clase fija: se enviaron ${ok} solicitud(es)`+(fail?` y ${fail} no se pudieron apartar (quizá se llenaron).`:'.')+' Revísalas en "Mis reservas".');reloadUsage();authRefresh(session)}
async function createSlot(e){e.preventDefault();if(!coach)return;const start=new Date(form.starts_at),end=new Date(form.ends_at);if(!(end>start)){setNotice('La hora final debe ser posterior a la inicial.');return}
  // Clases fijas: el mismo horario se publica varias semanas seguidas (México no cambia de horario en verano).
  const weeks=Math.max(1,Math.min(16,Number(form.weeks)||1)),WEEK=7*24*3600*1000;
  const rows=Array.from({length:weeks},(_,i)=>({service_id:Number(form.service_id),starts_at:new Date(start.getTime()+i*WEEK).toISOString(),ends_at:new Date(end.getTime()+i*WEEK).toISOString(),location:form.location,is_available:true}));
  setBusy(true);const r=await db.from('availability').insert(rows);setBusy(false);setNotice(r.error?'No se pudo crear el horario: '+r.error.message:weeks>1?`Horario fijo publicado: ${weeks} semanas seguidas.`:'Horario publicado.');if(!r.error){setForm({service_id:'',starts_at:'',ends_at:'',location:'',weeks:'1'});load()}}
async function updateBooking(id,status){if(status==='cancelled'&&!window.confirm('¿Cancelar esta reservación?'+(bookings.find(x=>x.id===id)?.paid_at?'\n\nYa estaba pagada: el alumno recibirá 1 clase a favor.':'')))return;setBusy(true);
  let r;
  if(status==='cancelled'){r=await db.rpc('coach_cancel_booking',{p_booking_id:id});if(missingFn(r.error))r=await db.from('bookings').update({status}).eq('id',id).select('id');else if(!r.error)r={data:[{id}],extra:r.data}}
  else r=await db.from('bookings').update({status}).eq('id',id).select('id');
  setBusy(false);
  // Si RLS bloquea el UPDATE, Supabase no devuelve error sino 0 filas: avisarlo en vez de decir "actualizada".
  if(!r.error&&!r.data?.length){setNotice('No se aplicó el cambio: revisa la política RLS de UPDATE en bookings para el coach.');return}
  setNotice(r.error?es(r.error.message):status==='confirmed'?'Reservación confirmada.':r.extra==='credito'?'Reservación cancelada. El alumno recibió 1 clase a favor.':'Reservación cancelada.');if(!r.error)authRefresh(session)}
async function markPaid(b,undo){if(undo&&!window.confirm('¿Quitar la marca de pagada?'))return;setBusy(true);const r=await db.rpc('coach_mark_paid',{p_booking_id:b.id,p_method:'transferencia',p_undo:!!undo});setBusy(false);
  setNotice(r.error?(missingFn(r.error)?'Primero ejecuta el SQL 6-mejoras_v8 en Supabase.':es(r.error.message)):undo?'Marca de pago quitada.':'Clase marcada como pagada.');if(!r.error)authRefresh(session)}
const famName=id=>familias.find(f=>String(f.id)===String(id))?.name||familia.fam.find(f=>String(f.id)===String(id))?.name;
const alumnoDe=b=>(b.family_member_id&&famName(b.family_member_id)?famName(b.family_member_id)+' (hijo/a de '+(profiles.find(p=>p.id===b.player_id)?.full_name||'su papá/mamá')+')':profiles.find(p=>p.id===b.player_id)?.full_name||'Alumno');
async function closeSlot(id){const sl=slots.find(x=>String(x.id)===String(id));const n=used(id);if(!window.confirm(`¿Retirar el horario ${sl?service(sl.service_id)?.name+' del '+when(sl.starts_at)+' en '+(sl.location||'lugar por definir'):''}?`+(n?`\n\n⚠️ Este horario ya tiene ${n} alumno(s) apartado(s). Su solicitud se conserva, pero el horario dejará de mostrarse para reservar.`:'')))return;setBusy(true);const r=await db.from('availability').update({is_available:false}).eq('id',id);setBusy(false);setNotice(r.error?r.error.message:'Horario retirado.');if(!r.error)load()}
const service=id=>services.find(x=>String(x.id)===String(id));
async function savePay(sv){const v=(payEdit[sv.id]??sv.payment_url??'').trim();if(v&&!/^https:\/\//.test(v)){setNotice('El link debe empezar con https://');return}setBusy(true);const r=await db.from('services').update({payment_url:v||null}).eq('id',sv.id).select('id');setBusy(false);setNotice(r.error?(/payment_url/.test(r.error.message)?'Primero ejecuta el SQL de mejoras v3 en Supabase.':'No se pudo guardar: '+r.error.message):!r.data?.length?'No se aplicó el cambio (permisos).':'Link de pago guardado para '+sv.name+'.');if(!r.error)load()}
const cats=useCategories(db);
const slotOf=id=>bookedSlots.find(s=>String(s.id)===String(id))||slots.find(s=>String(s.id)===String(id));
const whenSafe=v=>v?when(v):'Horario no disponible';
const used=id=>bookings.filter(b=>String(b.availability_id)===String(id)&&ACTIVE.includes(b.status)).length;
const mine=session?bookings.filter(b=>b.player_id===session.id):[];
return <><header><div className="header"><div className="brand" onClick={()=>{setTab('Inicio');setAdmin(false)}}><span className="ball"><BolaS size={42} id="logo-header" title="Logo SEBT Tennis Coach"/></span><div><strong>SEBT</strong><small>TENNIS COACH</small></div></div><button className="outline tiny" onClick={()=>{setTab('Contacto');setAdmin(false)}}>{session?'Mi cuenta':'Ingresar'}</button></div><nav>{TABS.map(t=><button key={t} className={tab===t&&!admin?'selected':''} onClick={()=>{setTab(t);setAdmin(false)}}>{t}</button>)}{coach&&<button className={admin?'selected':''} onClick={()=>setAdmin(true)}>Panel coach</button>}</nav></header>
{elegir&&<ElegirReserva titulo={elegir.weekly?'Clase fija semanal':'Solicitar clase'} fam={familia.fam} credits={familia.credits} permitirCredito={!elegir.weekly} onClose={()=>setElegir(null)} onConfirm={(member,credit)=>{const e=elegir;setElegir(null);if(e.weekly){const sl=slots.find(x=>x.id===e.id);if(sl)reserveWeekly({...sl,_member:member})}else doReserve(e.id,member,credit)}}/>}{notice&&<div className="toast" role="status">{notice}<button onClick={()=>setNotice('')}>×</button></div>}
{admin&&coach?<main><div className="sectionhead"><span className="eyebrow">ADMINISTRACIÓN</span><h1>Panel del coach</h1><p>Publica horarios, responde solicitudes y lleva el seguimiento de tus jugadores.</p></div><SebasDice id="panel" titulo="Panel del coach"><strong>Reservas:</strong> horarios, solicitudes, servicios y precios, pagos, recordatorios. <strong>Academia:</strong> jugadores, asistencia, planes, torneos, grupos y categorías. <strong>Noticias:</strong> publicaciones y consejos. <strong>Motivación:</strong> misiones, recompensas y puntos. El manual del coach tiene cada paso.</SebasDice><div className="subtabs">{['Reservas','Academia','Noticias','Motivación'].map(t=><button key={t} className={adminTab===t?'selected':''} onClick={()=>setAdminTab(t)}>{t}</button>)}</div>{adminTab==='Motivación'?<MotivacionAdmin db={db} notify={setNotice} profiles={profiles}/>:adminTab==='Academia'?<Academia db={db} notify={setNotice}/>:adminTab==='Noticias'?<><NoticiasAdmin db={db} notify={setNotice}/><TipsAdmin db={db} notify={setNotice}/><OpinionesAdmin db={db} notify={setNotice}/></>:<><div className="cols"><section className="panel"><h2>Nuevo horario</h2><form onSubmit={createSlot}><label>Servicio<select required value={form.service_id} onChange={e=>setForm({...form,service_id:e.target.value})}><option value="">Selecciona</option>{services.map(s=><option key={s.id} value={s.id}>{s.name} · {money(s.price_mxn)}</option>)}</select></label><label>Inicio<input required type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>Fin<input required type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label><label>Lugar<input required value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="Club o cancha"/></label><label>Repetir<select value={form.weeks} onChange={e=>setForm({...form,weeks:e.target.value})}><option value="1">Solo esta vez</option><option value="4">Cada semana · 4 semanas</option><option value="8">Cada semana · 8 semanas</option><option value="12">Cada semana · 12 semanas</option></select></label><button disabled={busy} className="primary">{Number(form.weeks)>1?`Publicar ${form.weeks} semanas`:'Publicar horario'}</button></form></section><section className="panel"><h2>Horarios publicados</h2>{slots.length?slots.map(s=><div className="entry" key={s.id}><strong>{service(s.service_id)?.name||'Clase'}</strong><p>{when(s.starts_at)} · {s.location||'Por definir'} · Ocupados: {used(s.id)}/{service(s.service_id)?.capacity||1}{used(s.id)>=(service(s.service_id)?.capacity||1)?' · CUPO LLENO':''}</p><button className="textbtn" disabled={busy} onClick={()=>closeSlot(s.id)}>Retirar disponibilidad</button></div>):<p>Sin horarios disponibles.</p>}</section></div><section className="panel"><h2>Solicitudes</h2>{bookings.length? [...bookings].sort((a,b)=>
  (a.status==='pending'?0:1)-
  (b.status==='pending'?0:1)
).map(b=><div className="entry" key={b.id}><strong>Reserva #{b.id} · {b.status==='pending'?'Pendiente':
 b.status==='confirmed'?'Confirmada':
 b.status==='cancelled'?'Cancelada':b.status}</strong><p> {service(slotOf(b.availability_id)?.service_id)?.name||'Clase'} · Horario: {whenSafe(slotOf(b.availability_id)?.starts_at)} · {slotOf(b.availability_id)?.location||''} · Alumno: {alumnoDe(b)} · Nivel: {profiles.find(p=>p.id===b.player_id)?.tennis_level || 'No especificado'}{profiles.find(p=>p.id===b.player_id)?.category?' · Cat. '+profiles.find(p=>p.id===b.player_id).category:''}{profiles.find(p=>p.id===b.player_id)?.phone?' · Tel. '+profiles.find(p=>p.id===b.player_id).phone:''}{profiles.find(p=>p.id===b.player_id)?.medical_conditions&&!/^ninguna?$/i.test(profiles.find(p=>p.id===b.player_id).medical_conditions)?' · ⚠️ '+profiles.find(p=>p.id===b.player_id).medical_conditions:''}</p><div className="actions">{b.status==='pending'&&<button disabled={busy} onClick={()=>updateBooking(b.id,'confirmed')}>Confirmar</button>}{ACTIVE.includes(b.status)&&<button disabled={busy} className="outline" onClick={()=>updateBooking(b.id,'cancelled')}>Cancelar</button>}{b.status==='confirmed'&&!b.paid_at&&'paid_at' in b&&<button disabled={busy} className="outline" onClick={()=>markPaid(b)}>💵 Marcar pagada</button>}{b.paid_at&&<span className="eyebrow paidtag">{etiquetaPago(b)}{b.paid_method!=='credito'&&b.paid_method!=='en_linea'&&<button className="inlinelink" disabled={busy} onClick={()=>markPaid(b,true)}>quitar</button>}</span>}</div></div>):<p>No hay solicitudes visibles.</p>}</section><ServiciosAdmin db={db} notify={setNotice} onChange={load}/><section className="panel" style={{marginTop:24}}><h2>💳 Pagos en línea</h2><p className="small">Pega aquí el link de cobro de cada servicio (Mercado Pago, tu banco, PayPal…). Cuando confirmes una clase, el alumno verá el botón “Pagar en línea”. Si lo dejas vacío, se mantiene el pago por transferencia.</p>{services.map(sv=><div className="entry pickrow" key={sv.id}><label style={{flex:1}}>{sv.name} · {money(sv.price_mxn)}<input type="url" placeholder="https://mpago.la/..." value={payEdit[sv.id]??sv.payment_url??''} onChange={e=>setPayEdit({...payEdit,[sv.id]:e.target.value})}/></label><button className="primary" disabled={busy} onClick={()=>savePay(sv)}>Guardar</button></div>)}</section><IngresosCoach db={db} bookings={bookings} slotOf={slotOf} service={service} nombre={alumnoDe}/><CalendarioCoach db={db} notify={setNotice}/><CoachExtras db={db} slots={slots} bookings={bookings} profiles={profiles} service={service} when={when}/></>}</main>:<main>{tab==='Inicio'&&<><SebasDice id="inicio" titulo="¡Hola! Soy el Coach Sebas">Bienvenido a la app de SEBT. Arriba están las pestañas: en <strong>Registro</strong> eliges tu categoría y creas tu cuenta, en <strong>Reservar</strong> pides tus clases, en <strong>Mis reservas</strong> ves tu avance y tus puntos, y en <strong>Academia</strong> juegas los retos. ¡Nos vemos en la cancha!</SebasDice><section className="hero"><div className="heroinner"><span className="eyebrow">ENTRENA · MEJORA · DISFRUTA</span><h1>Tu mejor tenis<br/><em>comienza aquí.</em></h1><p>Clases personalizadas y clínicas para disfrutar cada punto. Entrena con Sebastián y lleva tu juego al siguiente nivel.</p><button className="lightbtn" onClick={()=>setTab('Reservar')}>Ver clases disponibles ↗</button></div><div className="court" aria-hidden="true"><div className="courtline"/><div className="courtbadge"><Insignia size={210} id="logo-hero" title="Insignia SEBT Tennis Coach"/></div></div></section><section className="sectionhead"><span className="eyebrow">TU ENTRENAMIENTO</span><h2>Una experiencia a tu medida</h2><p>Entrenamientos enfocados en técnica, confianza y constancia.</p></section><div className="cards"><article className="panel"><span className="num">01</span><h3>Clases particulares</h3><p>Atención individual para perfeccionar golpes, desplazamiento y estrategia.</p></article><article className="panel"><span className="num">02</span><h3>Clínicas grupales</h3><p>Practica con otros jugadores en sesiones dinámicas y divertidas.</p></article><article className="panel"><span className="num">03</span><h3>Consejos de tenis</h3><p>Aprende fundamentos, reglas y hábitos para mejorar tu juego.</p></article></div><OpinionesInicio db={db}/>
<section className="panel" style={{marginTop:32,padding:24}}>
  <span className="eyebrow">CONOCE A TU ENTRENADOR</span>
  <h2>Sebastián Suárez</h2>
  

<div style={{
  display: 'flex',
  gap: '16px',
  overflowX: 'auto',
  scrollSnapType: 'x mandatory',
  padding: '12px 0',
  WebkitOverflowScrolling: 'touch'
}}>
  {[
    '/321ECACF-38AC-4CFB-94D9-4C0220184C8C.png',
'/2D7197A4-3AFC-4797-9C13-25268B752FF3.png',
'/6862F353-1FE0-4A49-823B-26E1A0C9EFDA.png',
'/E2244B43-886B-416C-8A91-A0887B2DF891.png',
'/3532A00D-2EBB-4E07-97D0-85AAB9735E9E.png'
  ].map((foto, i) => (
    // Versión WebP ligera (en public/, mismo nombre); si el navegador no la soporta, usa la PNG original.
    <picture key={i} style={{flexShrink:0,width:'100%',maxWidth:'480px',scrollSnapAlign:'center'}}>
    <source srcSet={foto.replace('.png', '.webp')} type="image/webp" />
    <img
      src={foto}
      alt={`Sebastián Suárez - fotografía ${i + 1}`}
      loading={i ? 'lazy' : 'eager'}
      decoding="async"
      style={{
        width: '100%',
        maxWidth: '480px',
        flexShrink: 0,
        borderRadius: '18px',
        scrollSnapAlign: 'center',
        objectFit: 'contain',
        background: '#f4f1e6',
        display: 'block'
      }}
    />
    </picture>
  ))}
</div>


  <h3>Tenis con ciencia, técnica y desarrollo humano</h3>

  <p>
    Sebastián Suárez es Licenciado en Entrenamiento Deportivo,
    entrenador certificado ITF Nivel III y GPTCA Level B.
  </p>

  <p>
    Su filosofía de enseñanza integra el desarrollo técnico del tenis
    con la formación humana y la conciencia deportiva de cada jugador.
  </p>

  <p>
    <em>
      "Acompaño el desarrollo humano del tenista, transformando
      su conciencia deportiva en cada etapa de su evolución".
    </em>
  </p>

  <h3>Formación y certificaciones</h3>
  <ul>
    <li>Licenciado en Entrenamiento Deportivo</li>
    <li>Coach ITF Nivel III</li>
    <li>GPTCA Level B</li>
    <li>Director del Club de Golf San Gil</li>
  </ul>

  <div style={{display:'flex',gap:12,flexWrap:'wrap',marginTop:20}}>
    <a
      href="https://www.instagram.com/sebas_tenis_coach/"
      target="_blank"
      rel="noopener noreferrer"
    >
      Instagram de Sebastián
    </a>

    <a
      href="https://wa.me/524272455402"
      target="_blank"
      rel="noopener noreferrer"
    >
      WhatsApp de Sebastián
    </a>
  </div>
</section>
</>}
{tab==='Privacidad'&&<Privacidad/>}{tab==='Noticias'&&<><div className="sectionhead"><span className="eyebrow">EN LA CANCHA</span><h1>Noticias y eventos</h1><p>Espacio preparado para publicar torneos, clínicas especiales y novedades.</p></div><SebasDice id="noticias" titulo="Coach Sebas te explica">Aquí van los avisos, el <strong>calendario de torneos</strong> (cada color es un tipo de torneo) y los cumpleañeros del mes. En torneos internos toca <strong>Inscribirme</strong>; en externos dime si <strong>asistirás</strong>.</SebasDice><CampeonReto db={db}/><NoticiasPublic db={db} session={session} coach={coach} notify={setNotice} fallback={<div className="panel"><h2>Próximamente</h2><p>El coach podrá compartir aquí anuncios y fotografías. Todavía no hay publicaciones conectadas a la base de datos.</p></div>}/></>}
{tab==='Academia'&&<><div className="sectionhead"><span className="eyebrow">APRENDE TENIS</span><h1>Academia y tips</h1><p>Consejos de Sebastián para jugar con confianza: técnica, mente, temporada y ejercicios en casa. Y la Zona de retos para practicar jugando.</p></div><Retos db={db} session={session} profile={myProfile} coach={coach} notify={setNotice}/><Liga db={db}/><Tips db={db}/></>}
{tab==='Registro'&&<SebasDice id="registro" titulo="Coach Sebas te explica">Abre cada categoría para ver sus requisitos y toca <strong>Registrarme en esta categoría</strong> en la que mejor te describa. Si no estás seguro, no pasa nada: yo la confirmo en tu primera clase.</SebasDice>}{tab==='Registro'&&<Registro db={db} session={session} profileCat={myProfile?.category} notify={setNotice} choose={code=>{setReg({...reg,category:code});setMode('signup');setTab('Contacto');setNotice('Completa tu registro: ya elegimos tu categoría.')}}/>}
{tab==='Reservar'&&<><div className="sectionhead"><span className="eyebrow">TU PRÓXIMA CLASE</span><h1>Reserva tu entrenamiento</h1><p>Consulta precios y horarios publicados por Sebastián. Las solicitudes requieren confirmación.</p></div><SebasDice id="reservar" titulo="Coach Sebas te explica">Elige un horario y toca <strong>Solicitar clase</strong>. Yo reviso tu solicitud y la confirmo; después puedes pagar en <strong>Mis reservas</strong>. Si un horario está lleno, únete a la <strong>lista de espera</strong> y te aviso por WhatsApp si se libera un lugar.</SebasDice><h2>Servicios</h2><div className="cards">{services.length?services.map(s=><article className="panel" key={s.id}><span className="eyebrow">{s.duration_minutes} MINUTOS</span><h3>{s.name}</h3><div className="price">{money(s.price_mxn)}</div><p>{s.capacity>1?`Hasta ${s.capacity} jugadores`:'Sesión personalizada'}</p>{s.description&&<p className="small">{s.description}</p>}</article>):<div className="panel"><p>Aún no se muestran servicios. Comprueba la conexión y las políticas de lectura en Supabase.</p></div>}</div><h2>Horarios disponibles</h2><div className="slotgrid">{slots.length?slots.map(s=><article className="panel" key={s.id}><strong>{service(s.service_id)?.name||'Entrenamiento'}</strong><p>{when(s.starts_at)}</p><p>{s.location||'Lugar por confirmar'}</p><div className="slotbottom"><strong>{money(service(s.service_id)?.price_mxn)}</strong>{mine.some(b=>String(b.availability_id)===String(s.id)&&ACTIVE.includes(b.status))?<span className="eyebrow">Ya solicitada</span>:(usage[String(s.id)]||0)>=(service(s.service_id)?.capacity||1)?<WaitButton db={db} session={session} slotId={s.id} waits={waits} reload={reloadWaits} notify={setNotice} goLogin={()=>{setNotice('Inicia sesión para unirte a la lista de espera.');setTab('Contacto')}}/>:<button disabled={busy} onClick={()=>reserve(s.id)}>Solicitar clase</button>}</div>{!coach&&firstOfSeries(s)&&weekly(s).length>1&&<button disabled={busy} className="outline fixedbtn" onClick={()=>reserveWeekly(s)}>📅 Clase fija: todos los {dayTime(s)} ({weekly(s).length} semanas)</button>}</article>):<div className="panel"><p>Por el momento no hay horarios publicados.</p></div>}</div></>}
{tab==='Mis reservas'&&<><div className="sectionhead"><span className="eyebrow">MIS ENTRENAMIENTOS</span><h1>Mis reservas</h1><p>Consulta el estado de tus solicitudes, tu grupo y tu avance. Cuando Sebastián confirme tu clase podrás pagar en línea o por transferencia.</p></div><SebasDice id="misreservas" titulo="Coach Sebas te explica">Aquí ves el estado de tus clases y puedes pagarlas o cancelarlas. Más abajo está <strong>Mi Zona SEBT</strong> con tus puntos, tu avatar y tus misiones, y <strong>Mi progreso</strong> con tus evaluaciones, clases del paquete y logros.</SebasDice>{!session?<p>Inicia sesión para consultar tus reservas.</p>:mine.length?<div className="slotgrid">{mine.map(b=>{const s=slotOf(b.availability_id);return <article className="panel" key={b.id}><h3>{service(s?.service_id)?.name||'Reserva'} #{b.id}</h3>{b.family_member_id&&famName(b.family_member_id)&&<p>Para: <strong>{famName(b.family_member_id)}</strong></p>}<p>Horario: {whenSafe(s?.starts_at)}{s?.location?' · '+s.location:''}</p><p>Estado: <strong>{STATUS[b.status]||b.status}</strong>{b.paid_at&&<span className="eyebrow paidtag"> {etiquetaPago(b)}</span>}</p>{b.status==='confirmed'&&!b.paid_at&&s?.starts_at&&<PagarBoton db={db} booking={b} servicio={service(s.service_id)} mp={mp} notify={setNotice}/>}{ACTIVE.includes(b.status)&&s?.starts_at&&new Date(s.starts_at)>new Date()&&<CalendarioClase titulo={(service(s.service_id)?.name||'Clase de tenis')+' · SEBT'} inicio={s.starts_at} fin={s.ends_at} lugar={s.location}/>}{ACTIVE.includes(b.status)&&s?.starts_at&&new Date(s.starts_at)>new Date()&&(horasPara(s.starts_at)>=HORAS_CANCELAR?<button disabled={busy} className="outline" onClick={()=>cancelMine(b.id)}>Cancelar solicitud</button>:<p className="small">Faltan menos de {HORAS_CANCELAR} h: para cancelar escribe a <a className="inlinelink" href={'https://wa.me/'+WA_SEBAS} target="_blank" rel="noopener noreferrer">Sebastián por WhatsApp</a>.</p>)}</article>})}</div>:<p>Todavía no tienes reservas registradas.</p>}{session&&!coach&&<CreditosAviso credits={familia.credits}/>}{session&&!coach&&<MiFamilia db={db} session={session} fam={familia.fam} ok={familia.ok} reload={familia.reload} notify={setNotice}/>}{session&&!coach&&<AvisosCelular db={db} session={session} notify={setNotice}/>}{session&&!coach&&<Encuesta db={db} session={session} notify={setNotice}/>}{session&&!coach&&<MiZona db={db} session={session} profile={myProfile} notify={setNotice}/>}{session&&!coach&&<MiProgreso db={db} session={session} profile={myProfile}/>}{session&&!coach&&<Diplomas db={db} session={session} profile={myProfile}/>}{session&&!coach&&<InvitaAmigo db={db} session={session} notify={setNotice}/>}{session&&!coach&&<OpinionForm db={db} session={session} profile={myProfile} notify={setNotice}/>}</>}
  {tab==='Contacto'&&<><div className="sectionhead"><span className="eyebrow">HABLEMOS DE TENIS</span><h1>Contacto y acceso</h1><p>Consulta las redes oficiales del coach cuando se publiquen. Accede para solicitar y gestionar tus clases.</p></div><SebasDice id="contacto" titulo="Coach Sebas te explica">Si eres nuevo toca <strong>¿Nuevo alumno? Crear cuenta</strong>. Usa una contraseña de al menos 6 caracteres. Si la olvidas, escribe tu correo y toca <strong>Olvidé mi contraseña</strong>. ¿Dudas? Escríbeme por WhatsApp.</SebasDice><div className="cols"><section className="panel"><h2>{mode==='reset'?'Nueva contraseña':session?'Tu cuenta':mode==='login'?'Iniciar sesión':'Crear cuenta'}</h2>{mode==='reset'?<form onSubmit={login}><label>Nueva contraseña<input required type="password" autoComplete="new-password" minLength={6} value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy||!db} className="primary">Guardar contraseña</button></form>:session?<><p>Sesión activa: {session.email}</p>{!coach&&<button className="outline" onClick={()=>setTab('Mis reservas')}>Ver mi perfil, grupo y avance</button>}{coach&&<button onClick={()=>setAdmin(true)}>Abrir panel del coach</button>}<button className="outline" onClick={()=>db.auth.signOut()}>Cerrar sesión</button><button className="textbtn" onClick={()=>setTab('Privacidad')}>Aviso de privacidad · eliminar mi cuenta</button></>:<><form onSubmit={login}>{mode==='signup'&&<>
  <label>
    Nombre completo
    <input
      required
      type="text"
      value={fullName}
      onChange={e=>setFullName(e.target.value)}
      placeholder="Nombre y apellidos"
    />
  </label>

  <label>
    Nivel de tenis
    <select
      value={tennisLevel}
      onChange={e=>setTennisLevel(e.target.value)}
    >
      <option value="Principiante">Principiante</option>
      <option value="Intermedio">Intermedio</option>
      <option value="Avanzado">Avanzado</option>
    </select>
  </label>
  <div className="grid2">
    <label>Edad<input required type="number" min="3" max="99" inputMode="numeric" value={reg.age} onChange={e=>setReg({...reg,age:e.target.value})}/></label>
    <label>Género<select value={reg.gender} onChange={e=>setReg({...reg,gender:e.target.value})}><option value="">—</option><option>Femenino</option><option>Masculino</option><option>Prefiero no decir</option></select></label>
  </div>
  <div className="grid2">
    <label>¿Has jugado tenis antes?<select required value={reg.played_before} onChange={e=>setReg({...reg,played_before:e.target.value})}><option value="">Selecciona</option><option value="si">Sí</option><option value="no">No</option></select></label>
    {reg.played_before==='si'&&<label>¿Cuánto tiempo?<select value={reg.played_time} onChange={e=>setReg({...reg,played_time:e.target.value})}><option value="">Selecciona</option><option>Menos de 6 meses</option><option>6 a 12 meses</option><option>1 a 2 años</option><option>2 a 5 años</option><option>Más de 5 años</option></select></label>}
  </div>
  <label>Condición médica, lesiones o alergias<input value={reg.medical_conditions} onChange={e=>setReg({...reg,medical_conditions:e.target.value})} placeholder="Escribe “Ninguna” si no aplica"/></label>
  <div className="grid2">
    <label>Número de membresía<input value={reg.membership_number} onChange={e=>setReg({...reg,membership_number:e.target.value})} placeholder="Si eres socio del club"/></label>
    <label>Número celular<input required type="tel" inputMode="tel" autoComplete="tel" value={reg.phone} onChange={e=>setReg({...reg,phone:e.target.value})} placeholder="10 dígitos"/></label>
  </div>
  <label>Madre, padre o tutor{Number(reg.age)>0&&Number(reg.age)<18?' (obligatorio para menores)':''}<input required={Number(reg.age)>0&&Number(reg.age)<18} value={reg.guardian_name} onChange={e=>setReg({...reg,guardian_name:e.target.value})}/></label>
  <label>Categoría que te interesa<select value={reg.category} onChange={e=>setReg({...reg,category:e.target.value})}><option value="">Aún no sé</option>{cats.map(c=><option key={c.code} value={c.code}>{c.name}</option>)}</select></label>
</>}<label>Correo<input required type="email" autoComplete="email" autoCapitalize="none" inputMode="email" value={email} onChange={e=>setEmail(e.target.value.trim())}/></label><label>Contraseña<input required type="password" autoComplete={mode==='login'?'current-password':'new-password'} minLength={6} value={password} onChange={e=>setPassword(e.target.value)}/></label><button disabled={busy||!db} className="primary">{mode==='login'?'Entrar':'Registrarme'}</button></form><button className="textbtn" onClick={()=>setMode(mode==='login'?'signup':'login')}>{mode==='login'?'¿Nuevo alumno? Crear cuenta':'Ya tengo cuenta'}</button>{mode==='login'&&<button className="textbtn" disabled={busy} onClick={forgot}>Olvidé mi contraseña</button>}</>}</section><section className="panel"><h2>Conecta con Sebastián</h2><p>Próximamente: WhatsApp, Instagram, ubicación y datos de contacto oficiales.</p><p>Los datos de contacto no se publicarán hasta que el coach los confirme.</p></section><div style={{display:'flex',gap:'12px',flexWrap:'wrap',justifyContent:'center',padding:'24px'}}>
  <a href="https://wa.me/524272455402" target="_blank" rel="noopener noreferrer" className="btn">
    WhatsApp Sebastián Suárez
  </a>
  <a href="https://wa.me/524272438914" target="_blank" rel="noopener noreferrer" className="btn">
    WhatsApp Sebastián Tenis Oficial
  </a>
</div></div></>}
</main>}



  <footer><strong>SEBT TENNIS COACH</strong><span>Entrena con propósito. Juega con pasión.</span><button className="textbtn footlink" onClick={()=>{setAdmin(false);setTab('Privacidad');window.scrollTo(0,0)}}>Aviso de privacidad</button><small>© {new Date().getFullYear()} SEBT Tennis Coach</small></footer>{!db&&<div className="setup">Faltan las variables VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en Vercel.</div>}</>}
createRoot(document.getElementById('root')).render(<App/>);
