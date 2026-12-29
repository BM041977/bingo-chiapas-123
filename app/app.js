/* Escáner Bingo — app instalable (PWA)
   Los datos van al Padrón de cada municipio a través de la API de Apps Script (config.js → API_URL).
   Sin señal: lee con el OCR del teléfono y deja las capturas en cola; se envían solas al volver la señal. */
'use strict';
const $ = (id) => document.getElementById(id);
const S = { cargo: null, rol: '', claveSec: '', secClave: '', soy: [], reg: null, mun: '', cod: '', op: '', yo: '', misSecs: [], secs: [], img: null, rot: 0, worker: null, enviando: false, gps: null, sin: false, ine: null };
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};

// ---------- API
async function api(accion, datos, limite) {
  const r = await fetch(API_URL, {
    method: 'POST',
    signal: limite && window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(limite) : undefined,
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },   // sin preflight CORS
    body: JSON.stringify(Object.assign({ accion, mun: S.mun, codigo: S.cod }, datos || {}))
  });
  let j;
  try { j = await r.json(); }
  catch (_) { const e = new Error('El servidor no respondió bien. Avisa a tu coordinador seccional.'); e.caido = true; throw e; }
  if (!j.ok) { const e = new Error(j.error || 'Error'); e.servidor = true; throw e; }
  return j.data;
}
const enLinea = () => navigator.onLine !== false;

// ---------- utilidades de pantalla
function msg(el, txt, cls) { $(el).innerHTML = ''; if (!txt) return; const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = txt; $(el).appendChild(d);
  if (el === 'm-acceso' && (cls === 'bad' || cls === 'warn') && !$('v-cargo').classList.contains('hide')) { S.cargo = S.cargo || 'otro'; tituloAcceso(); show('v-acceso'); }   // un aviso del acceso se tiene que ver
  return d; }
const CARGOS = { cand: 'Candidato', coord: 'Coordinador seccional', pro: 'Promotor', rep: 'Representante de casilla', sop: 'Soporte' };
function tituloAcceso() {
  $('ac-tit').textContent = CARGOS[S.cargo] || 'Acceso';
  { const sv = document.querySelector('#v-cargo .cg[data-c="' + S.cargo + '"] svg'); $('ac-ico').innerHTML = sv ? sv.outerHTML : ''; }   /* el dibujo del cargo, para distinguirlos */
  const c = S.cargo, repMan = c === 'rep' && S.repMan, manual = c === 'sop' || repMan, conQR = c === 'coord' || c === 'pro' || c === 'cand' || (c === 'rep' && !repMan), pideTel = (c === 'rep' && S.repQR) || repMan;
  const ver = (id, on) => $(id).classList.toggle('hide', !on), lab = f => document.querySelector('label[for="' + f + '"]');
  $('b-qr').textContent = c === 'cand' ? 'Escanear mi QR' : c === 'rep' ? 'Escanear mi QR de representante' : 'Escanear QR de mi sección';   /* el candidato y el representante no tienen «sección» */
  ver('b-qr', conQR && !pideTel); ver('ac-o', false); ver('ac-man', c === 'rep' && !S.repQR && !repMan);   // «No puedo escanear»: respaldo solo para el representante
  ver('sel-mun', manual); lab('sel-mun').classList.toggle('hide', !manual);   // la lista de municipios solo la ve Soporte
  ver('ac-clave', manual); lab('ac-clave').classList.toggle('hide', !manual);
  ver('ac-tel', pideTel); lab('ac-tel').classList.toggle('hide', !pideTel);
  ver('ac-ok', manual || pideTel);
  $('ac-info').textContent = { coord: 'Escanea el QR de tu sección y escribe tu teléfono.', pro: 'Escanea el QR de tu sección y escribe tu teléfono.', cand: 'Escanea tu QR para entrar.', rep: repMan ? 'Escribe el municipio, tu clave y tu teléfono.' : pideTel ? 'Ya leímos tu QR. Escribe tu teléfono para entrar.' : 'Escanea tu QR de representante.', sop: 'Escribe la clave general y elige el municipio.' }[c] || '';
}
function show(v) { if (v === 'v-acceso' && !S.cargo) v = 'v-cargo'; const hoja = v === 'v-acceso';   // el acceso es una ventanita encima de los cargos
  document.body.classList.toggle('en-cargo', v === 'v-cargo' || hoja); document.body.classList.toggle('con-hoja', hoja);
  ['v-cargo', 'v-acceso', 'v-foto', 'v-form', 'v-soy', 'v-reg', 'v-pen', 'v-est', 'v-cas', 'v-vot', 'v-res', 'v-pan'].forEach(x => $(x).classList.toggle('hide', x !== v && !(hoja && x === 'v-cargo'))); if (!hoja) window.scrollTo(0, 0); pintarNav(v); $('aviso-foto').classList.toggle('hide', !/^v-(acceso|foto|form)$/.test(v)); }
// Barra de pestañas de abajo: coordinador = Promotor · Promovidos · Representantes de casilla · Día D; promotor = Promovidos · Día D
const NAV_VISTA = { 'v-foto': 'cap', 'v-est': 'pro', 'v-cas': 'cas', 'v-vot': 'dia', 'v-res': 'res' };
function pintarNav(v) {
  const nav = $('nav'), t = v === 'v-pan' ? S.panTab : NAV_VISTA[v];
  const ve = { cap: S.rol !== 'REPRESENTANTE' && S.rol !== 'MANDO', pro: S.rol === 'COORDINADOR', cas: S.rol === 'COORDINADOR', dia: /^(SEC|REP|MAN)\|/.test(S.cod || ''), res: S.rol === 'REPRESENTANTE', pav: S.rol === 'MANDO', peq: S.rol === 'MANDO', pca: S.rol === 'MANDO', pre: S.rol === 'MANDO' };
  const hay = !!t && Object.keys(ve).filter(k => ve[k]).length > 1;
  const nt = nav.querySelector('.nt'); if (nt) nt.textContent = S.rol === 'REPRESENTANTE' ? 'Votantes' : 'Día D';
  nav.classList.toggle('hide', !hay); document.body.classList.toggle('con-nav', hay);
  nav.querySelectorAll('button').forEach(b => { b.classList.toggle('hide', !ve[b.dataset.t]); b.classList.toggle('on', b.dataset.t === t); });
}
$('nav').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-t]'); if (!b) return;
  const t = b.dataset.t;
  if (t === 'cap') show('v-foto'); else if (t === 'pro') abrirEstructura(); else if (t === 'cas') abrirCasillas(); else if (t === 'dia') $('b-vot').click(); else if (t === 'res') window.abrirResultados(); else if (t === 'pav' || t === 'peq' || t === 'pca' || t === 'pre') abrirPanel(t);
});
// Panel del municipio dentro de la App (candidato y Soporte): el Panel se muestra en un marco; la barra de abajo es la de la App
const PAN_TAB = { pav: 'avance', peq: 'equipo', pca: 'casillas', pre: 'resultados' };
function abrirPanel(t) {
  S.panTab = t; const fr = $('pan-fr'), k = String(S.cod || '').replace(/^MAN\|/, '');
  if (!fr.dataset.k || fr.dataset.k !== k + '|' + S.mun) {   // primera vez (o cambió la sesión): entra con la clave de la sesión
    fr.dataset.k = k + '|' + S.mun; fr.src = '../panel/?emb=1&r=' + Date.now() + '&t=' + PAN_TAB[t] + '&m=' + encodeURIComponent(String(S.mun).replace(/_/g, ' ')) + '&k=' + encodeURIComponent(k);
  } else { try { fr.contentWindow.postMessage({ bingo: 'tab', t: PAN_TAB[t] }, location.origin); } catch (e) {} }
  $('v-pan').classList.toggle('ancho', t === 'peq' || t === 'pca'); $('v-pan').classList.toggle('gira', t === 'pre');   // Estructura y Casillas llevan tablas: se ven con el formato del Panel (ancho de compu) y se deslizan de lado; Resultados usa su propia tabla con columnas fijas y avisa que se gire el teléfono
  show('v-pan');
}
window.addEventListener('message', e => {
  if (e.origin === location.origin && e.data && e.data.bingo === 'alto' && e.data.h > 100) $('pan-fr').style.height = e.data.h + 'px';
});
window.addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.bingo === 'ver') $('pan-ver').textContent = 'App 77 · ' + e.data.v; });
window.addEventListener('message', e => {   // el Panel avisa cuando cambia de pantalla por dentro (p. ej. «Ver estructura ›»)
  if (e.origin !== location.origin || !e.data || e.data.bingo !== 'sync' || S.rol !== 'MANDO') return;
  const t = Object.keys(PAN_TAB).find(k => PAN_TAB[k] === e.data.t);
  if (t) { S.panTab = t; pintarNav('v-pan'); } else if (e.data.t === 'dia') $('b-vot').click();
});
function cerrarPanel() { const fr = $('pan-fr'); fr.dataset.k = ''; fr.src = 'about:blank'; }
function flash(t, cls, ms) { const d = msg('m-flash', t, cls || 'ok'); setTimeout(() => { if (d && d.parentNode) d.remove(); }, ms || 5000); }
function red() { const on = enLinea(); $('red').textContent = on ? 'En línea' : 'Sin señal'; $('red').classList.toggle('off', !on); }
window.addEventListener('online', () => { red(); enviarCola(); });
window.addEventListener('offline', red);

// ---------- 1. Acceso
const q = new URLSearchParams(location.search);
if (q.get('m')) LS.set('mun', q.get('m').trim().replace(/ /g, '_'));
S.mun = LS.get('mun', '');
$('sel-mun').innerHTML += MUNICIPIOS.map(m => '<option value="' + m + '">' + m.replace(/_/g, ' ') + '</option>').join('');
$('sel-mun').value = MUNICIPIOS.includes(S.mun) ? S.mun : '';
$('sel-mun').onchange = () => { S.mun = $('sel-mun').value; $('cod').value = ''; msg('m-acceso', ''); };
$('cod').value = '';   // la clave guardada no se muestra en la pantalla de acceso
$('op').value = LS.get('op', '');
if (LS.get('pedir_nombre_' + S.mun, false)) $('z-op').classList.remove('hide');   // solo quien entra con el código del municipio escribe su nombre

async function entrar(auto) {
  S.mun = $('sel-mun').value;
  if (!S.mun) return msg('m-acceso', 'Elige tu municipio.', 'bad');
  LS.set('mun', S.mun);
  const cod = $('cod').value.trim().toUpperCase(), op = $('op').value.trim();
  if (!cod) return auto ? null : msg('m-acceso', 'Escribe tu clave.', 'bad');
  if (!auto && /^[A-Z0-9]{6}$/.test(cod) && !LS.get('viejo_' + S.mun + '_' + cod, false)) return entrarSeccion(cod);
  S.cod = cod; S.op = op; S.yo = ''; S.misSecs = [];
  const mun = S.mun, guardado = LS.get('cod_' + mun, '') === cod ? LS.get('ini_' + mun, null) : null;
  const sinNombre = !op && !(guardado && guardado.yo);   // con la clave del municipio hace falta el nombre; con la propia, no
  if (guardado && !sinNombre) { S.yo = guardado.yo || ''; S.misSecs = guardado.misSecciones || []; abrirMunicipio(guardado); }   // ya entró antes: se abre de inmediato y se confirma por detrás
  else { $('b-entrar').disabled = true; msg('m-acceso', 'Entrando…', 'warn'); }
  const vigente = () => S.mun === mun && S.cod === cod;   // no pisar si mientras tanto salió o cambió de municipio
  try {
    const r = await api('iniciar');
    if (!vigente()) return;
    if (!r.yo && !op) {   // clave del municipio: pide el nombre del capturista
      LS.set('pedir_nombre_' + mun, true); $('z-op').classList.remove('hide'); S.cod = ''; show('v-acceso');
      msg('m-acceso', 'Esa es la clave del municipio. Escribe tu nombre de capturista y vuelve a entrar.', 'warn'); $('op').focus(); return;
    }
    S.yo = r.yo || ''; S.misSecs = r.misSecciones || [];
    if (S.yo) { S.op = S.yo; $('z-op').classList.add('hide'); LS.set('pedir_nombre_' + mun, false); }
    LS.set('cod_' + mun, cod); if (!S.yo) LS.set('op', op);
    LS.set('ini_' + mun, { municipio: r.municipio, secciones: r.secciones, capturados: r.capturados, promotores: r.promotores || [], yo: S.yo, misSecciones: S.misSecs, mios: r.mios || 0, ref: r.ref || 0 });
    if (guardado && !sinNombre) { ponerDatos(r); enviarCola(); } else { abrirMunicipio(r); enviarCola(); }
  } catch (e) {
    if (!vigente()) return;
    if (!guardado) msg('m-acceso', (e.servidor || e.caido) ? e.message : 'Sin conexión. La primera vez necesitas internet.', 'bad');
    else if (e.servidor && /c[óo]digo|clave|dado de baja|demasiados intentos|municipio no/i.test(e.message)) rechazado(mun, e.message);
    else if (!e.servidor) flash('Sin señal: trabajando sin conexión.', 'warn');
  } finally { $('b-entrar').disabled = false; }
}
function rechazado(mun, texto) {
  if (/c[óo]digo|clave|dado de baja|acceso|d[íi]gitos/i.test(texto)) { LS.set('cod_' + mun, ''); LS.set('ini_' + mun, null); LS.set('ses_' + mun, ''); $('cod').value = ''; }
  S.cod = ''; show('v-acceso'); msg('m-acceso', texto, 'bad');
}
const tipIi = (t, r) => '<span class="ii' + (r ? ' r' : '') + '" tabindex="0" data-t="' + lindo(t) + '">i</span>';
function pintarLlevas() {
  const el = $('m-llevas'); if (!el) return;
  if (!S.ref) { el.classList.add('hide'); return; }
  const p = Math.min(100, (S.mios || 0) * 100 / S.ref);
  el.innerHTML = 'Llevas <b>' + (S.mios || 0) + '</b> de ' + S.ref + ' promovidos' + tipIi('La meta de cada promotor es de referencia: cuántos se espera que registre. La meta real es la de la sección y la del municipio.') + '<div class="bar"><i style="width:' + p + '%"></i></div>';
  el.classList.remove('hide');
}
function ponerDatos(r) {
  S.secs = r.secciones || [];
  $('m-mun').textContent = r.municipio; $('m-cap').textContent = r.capturados || 0;
  S.mios = r.mios || 0; S.ref = r.ref || 0; pintarLlevas();
  S.rol = r.rol || S.rol || ''; if (r.miSeccion) S.misSecs = [String(r.miSeccion)];
  const yo = $('m-yo'); yo.classList.toggle('hide', !S.yo);
  yo.textContent = S.yo ? 'Hola, ' + S.yo + ' · ' + (S.misSecs.length ? (S.misSecs.length === 1 ? 'Sección ' : 'Secciones ') + S.misSecs.join(', ') : 'Aún no tienes secciones asignadas') : '';
  $('secs').innerHTML = S.secs.map(s => '<option value="' + s + '">').join('');
  $('proms').innerHTML = (r.promotores || []).map(p => '<option value="' + p.replace(/"/g, '&quot;') + '">').join('');
}
function abrirMunicipio(r) {
  ponerDatos(r);
  msg('m-acceso', ''); show('v-foto'); pintarCola(); cartografia();
}
$('b-entrar').onclick = () => entrar(false);
$('b-salir').onclick = () => { S.cargo = null; $('cod').value = ''; $('op').value = ''; S.cod = ''; S.yo = ''; S.misSecs = []; S.rol = ''; LS.set('ses_' + S.mun, ''); LS.set('cod_' + S.mun, ''); LS.set('ini_' + S.mun, null); LS.set('rep_ses', null); LS.set('man_ses', null); cerrarPanel(); show('v-acceso'); msg('m-acceso', 'Sesión cerrada.', 'ok'); };

// ---------- Entrada por clave de sección + número de celular completo
const hoyMenos = (txt) => { const m = /^(\d{4})-(\d\d)-(\d\d)/.exec(txt || ''); return m ? Math.floor((Date.now() - new Date(+m[1], +m[2] - 1, +m[3]).getTime()) / 864e5) : null; };
const lindo = (t) => String(t || '').replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const rolTxt = (x) => x === 'COORDINADOR' ? 'Coordinador Seccional' : 'Promotor';
async function entrarSeccion(clave) {
  const mun = S.mun;
  $('b-entrar').disabled = true; msg('m-acceso', 'Buscando tu sección…', 'warn');
  try {
    const r = await api('seccion_info', { claveSeccion: clave });
    if (S.mun !== mun) return;
    if (CARGOS[S.cargo] && S.cargo !== 'coord' && S.cargo !== 'pro') return msg('m-acceso', 'Ese QR o clave es de una sección. Entra como Coordinador seccional o Promotor.', 'bad');
    S.claveSec = clave; S.secClave = r.seccion;
    LS.set('cod_' + mun, clave);
    pintarSoy(r);
  } catch (e) {
    if (/Clave de secci[óo]n incorrecta/i.test(e.message)) {   // no es de sección: puede ser una clave personal de versiones anteriores
      LS.set('viejo_' + mun + '_' + clave, true); $('b-entrar').disabled = false; return entrar(false);
    }
    msg('m-acceso', (e.servidor || e.caido) ? e.message : 'Sin conexión. La primera vez necesitas internet.', 'bad');
  } finally { $('b-entrar').disabled = false; }
}
function pintarSoy(r) {
  $('soy-t').textContent = (r.municipio || S.mun.replace(/_/g, ' ')) + ' · Sección ' + r.seccion;
  $('soy-tel').value = LS.get('tel_' + S.mun, '') || ''; $('soy-cargos').innerHTML = ''; $('soy-cargos').classList.add('hide');
  $('soy-tel').classList.remove('hide'); $('soy-ok').classList.remove('hide'); $('soy-s').textContent = 'Escribe tu número de celular (10 dígitos).';
  msg('m-soy', ''); show('v-soy');
}
$('soy-atras').onclick = () => { S.cod = ''; show('v-acceso'); msg('m-acceso', ''); };
async function entrarTel(id) {
  const tel = $('soy-tel').value.replace(/\D/g, '').slice(-10);
  if (tel.length !== 10) return msg('m-soy', 'Escribe tu número de celular de 10 dígitos.', 'bad');
  $('soy-ok').disabled = true; msg('m-soy', 'Entrando…', 'warn');
  try {
    const r = await api('seccion_entrar_tel', { claveSeccion: S.claveSec, tel, id: id || '' });
    const rolCargo = { coord: 'COORDINADOR', pro: 'PROMOTOR' }[S.cargo], noEs = () => msg('m-soy', 'Con ese celular no estás registrado como ' + CARGOS[S.cargo] + ' en esta sección. Regresa y revisa tu cargo.', 'bad');
    if (r.estado === 'ELEGIR' && rolCargo) {   // dos cargos con el mismo celular: entra con el que tocó
      const o = r.opciones.find(x => x.rol === rolCargo); if (!o) return noEs();
      return entrarTel(o.id);
    }
    if (rolCargo && r.rol && r.rol !== rolCargo) return noEs();
    if (r.estado === 'ELEGIR') {   // el mismo celular está registrado con dos cargos
      $('soy-s').textContent = 'Hola, ' + r.yo + '. Estás registrado con dos cargos. ¿Con cuál entras?';
      $('soy-cargos').innerHTML = r.opciones.map(o => '<button class="btn" data-id="' + lindo(o.id) + '">' + (o.rol === 'COORDINADOR' ? 'Coordinador seccional' : 'Promotor') + '</button>').join('');
      $('soy-cargos').classList.remove('hide'); $('soy-tel').classList.add('hide'); $('soy-ok').classList.add('hide'); msg('m-soy', '');
      $('soy-cargos').querySelectorAll('button').forEach(b => b.onclick = () => entrarTel(b.dataset.id));
      return;
    }
    if (r.estado === 'PENDIENTE') { $('pen-t').textContent = 'Tu registro sigue pendiente. Cuando te aprueben, vuelve a entrar.'; msg('m-pen', ''); show('v-pen'); return; }
    LS.set('tel_' + S.mun, tel);
    S.cod = r.sesion; S.yo = r.yo; S.op = r.yo; S.rol = r.rol; S.misSecs = [r.seccion];
    LS.set('ses_' + S.mun, r.sesion); LS.set('pedir_nombre_' + S.mun, false);
    msg('m-soy', 'Cargando…', 'warn');
    const ini = await api('iniciar');
    LS.set('ini_' + S.mun, { municipio: ini.municipio, secciones: ini.secciones, capturados: ini.capturados, promotores: ini.promotores || [], yo: S.yo, misSecciones: S.misSecs, rol: S.rol, miSeccion: r.seccion, mios: ini.mios || 0, ref: ini.ref || 0 });
    ini.rol = ini.rol || S.rol; ini.miSeccion = ini.miSeccion || r.seccion;
    abrirMunicipio(ini); enviarCola();
  } catch (e) { msg('m-soy', e.message, 'bad'); }
  finally { $('soy-ok').disabled = false; }
}
$('soy-ok').onclick = () => entrarTel('');
/** Ya había entrado antes: abre de inmediato con lo guardado y confirma por detrás. */
async function reabrirSeccion(ses, ini) {
  const mun = S.mun;
  S.cod = ses; S.yo = ini.yo; S.op = ini.yo; S.misSecs = ini.misSecciones || []; S.rol = ini.rol || '';
  abrirMunicipio(Object.assign({}, ini, { rol: ini.rol, miSeccion: ini.miSeccion }));
  try {
    const r = await api('iniciar');
    if (S.mun !== mun) return;
    S.rol = r.rol || S.rol; ponerDatos(Object.assign({}, r, { rol: S.rol, miSeccion: r.miSeccion || ini.miSeccion, mios: ini.mios, ref: ini.ref }));
    LS.set('ini_' + mun, Object.assign({}, ini, { capturados: r.capturados, secciones: r.secciones, promotores: r.promotores || [], rol: S.rol }));
    enviarCola();
  } catch (e) {
    if (S.mun !== mun) return;
    if (e.servidor && /clave|acceso|baja|d[íi]gitos|c[óo]digo|pendiente|demasiados/i.test(e.message)) rechazado(mun, e.message);
    else if (!e.servidor) flash('Sin señal: trabajando sin conexión.', 'warn');
  }
}

// ---------- Registrarme (y dar de alta a un promotor desde Mi estructura)
function abrirRegistro(modo) {
  S.reg = { modo, img: null };
  S.casa = null; $('r-casa-caja').innerHTML = ''; $('r-casa-b').textContent = modo === 'alta' ? '📍 Marcar su casa en el mapa' : '📍 Marcar mi casa en el mapa';
  ['r-nom', 'r-dir', 'r-sec', 'r-tel', 'r-rol'].forEach(x => $(x).value = ''); $('r-aviso').textContent = ''; msg('m-reg', ''); $('reg-lect').classList.add('hide'); $('reg-campos').classList.add('hide');
  const alta = modo === 'alta';
  $('reg-t').textContent = alta ? 'Dar de alta a un promotor' : 'Registrarme en la estructura';
  $('reg-s').textContent = alta ? 'Toma foto de su credencial: de ahí salen nombre, dirección y sección. La foto no se guarda.' : 'Toma foto de tu credencial: de ahí salen tu nombre, dirección y sección. La foto no se guarda.';
  $('z-rol').classList.toggle('hide', alta); $('r-ok').textContent = alta ? 'Registrar promotor' : 'Enviar mi registro';
  $('reg-intro').textContent = alta ? 'Aquí das de alta a un promotor de tu estructura. Son 2 pasos y queda activo al momento.' : 'Aquí te registras en la estructura. Son 3 pasos.';
  $('pn-dat').textContent = alta ? '1' : '2'; $('pn-env').textContent = alta ? '2' : '3';
  $('reg-pd').textContent = alta ? 'Sus datos' : 'Tus datos';
  $('reg-pe').textContent = alta ? 'Registrar al promotor' : 'Enviar tu registro';
  $('reg-fin').textContent = alta ? 'Revisa sus datos y registra. Al terminar se muestra su clave.' : 'Revisa tus datos y envíalos. Tu candidato te aprueba y después entras con tu nombre.';
  tituloReg(); show('v-reg');
}
// El cargo va en el encabezado, para saber qué registro se está llenando.
function tituloReg() {
  const alta = S.reg && S.reg.modo === 'alta', nom = ({ COORDINADOR: 'Coordinador Seccional', PROMOTOR: 'Promotor' })[$('r-rol').value] || '';
  $('reg-t').textContent = alta ? 'Dar de alta a un promotor' : (nom ? 'Registrarme como ' + nom : 'Registrarme en la estructura');
  $('reg-pd').textContent = (alta ? 'Sus datos' : 'Tus datos') + (nom && !alta ? ' · ' + nom : '');
}
$('r-rol').addEventListener('change', tituloReg);
$('r-casa-b').onclick = () => {
  if (!window.Casa) return;
  Casa.abrir({ caja: $('r-casa-caja'), mun: S.mun, urlIne: '../panel/ine/', secs: S.secs && S.secs.length ? S.secs : null, dom: $('r-dir').value.trim().toUpperCase(), punto: S.casa,
    alElegir: r => {
      S.casa = r; $('r-casa-b').textContent = '✔ Casa marcada' + (r.sec ? ' · sección ' + r.sec : '') + ' (tocar para cambiar)';
      // Sin credencial: la sección se pone sola con el pin (igual que cuando se lee la credencial).
      if (r.sec && !$('r-sec').value.trim()) { $('r-sec').value = String(r.sec); avisoSec(); if (!$('r-aviso').textContent) $('r-aviso').textContent = 'La sección ' + (+r.sec) + ' se puso sola a partir del pin. Corrígela si no coincide con tu credencial.'; }
    } });
};
const secClaveActual = () => String(S.reg && S.reg.modo === 'alta' ? (S.misSecs[0] || '') : S.secClave);
function avisoSec() {
  const v = $('r-sec').value.trim(), mia = secClaveActual();
  $('r-aviso').textContent = v && mia && String(+v) !== String(+mia) ? 'La credencial es de la sección ' + (+v) + ' y esta clave es de la sección ' + (+mia) + '. Se registra igual: tu candidato lo verá.' : '';
}
$('r-sec').addEventListener('input', avisoSec);
$('soy-reg').onclick = () => abrirRegistro('self');
$('r-atras').onclick = () => { if (S.reg && S.reg.modo === 'alta') abrirEstructura(); else show('v-soy'); };
$('reg-cam').onclick = () => $('reg-f1').click();
$('reg-gal').onclick = () => $('reg-f2').click();
$('reg-man').onclick = () => { $('reg-campos').classList.remove('hide'); const n = $('r-nom'); n.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => n.focus(), 350); };
$('reg-f1').onchange = $('reg-f2').onchange = (ev) => {
  const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
  const img = new Image();
  img.onload = () => { leerRegistro(img); };
  img.src = URL.createObjectURL(f);
};
async function leerRegistro(img) {
  $('reg-campos').classList.remove('hide'); $('reg-lect').classList.remove('hide'); $('reg-pg').style.width = '20%'; $('reg-ocr').textContent = 'Leyendo la credencial…';
  const c = lienzo(img, 0, 2000); let texto = '';
  if (enLinea() && (S.reg.modo === 'alta' || S.claveSec)) {   // lector de Google: con sesión («alta») o con la clave de la sección («Registrarme»); si falla, el del teléfono
    const b64 = c.toDataURL('image/jpeg', .9).split(',')[1];
    try { texto = (await (S.reg.modo === 'alta' ? api('leer', { b64 }) : api('seccion_leer', { claveSeccion: S.claveSec, b64 }))).texto || ''; } catch (e) { texto = ''; }
  }
  if (texto.replace(/\s/g, '').length < 30) { $('reg-ocr').textContent = 'Leyendo con el lector del teléfono…'; texto = await ocrTelefono(c); }
  $('reg-pg').style.width = '100%';
  if (!texto) { $('reg-ocr').textContent = 'No se pudo leer. Toma otra foto o escribe los datos a mano.'; return; }
  const a = analizar(texto);
  if (a.nombre) $('r-nom').value = a.nombre; if (a.domicilio) $('r-dir').value = a.domicilio; if (a.seccion) $('r-sec').value = a.seccion;
  avisoSec(); $('reg-ocr').textContent = 'Revisa los datos y corrige lo que no se haya leído bien.';
}
$('r-ok').onclick = async () => {
  const alta = S.reg && S.reg.modo === 'alta';
  const nombre = $('r-nom').value.trim().toUpperCase().replace(/\s+/g, ' '), tel = $('r-tel').value.replace(/\D/g, ''), rol = alta ? 'PROMOTOR' : $('r-rol').value;
  if (nombre.length < 5 || !/\s/.test(nombre)) return msg('m-reg', 'Escribe el nombre completo.', 'bad');
  if (tel.length !== 10) return msg('m-reg', 'Escribe el teléfono de 10 dígitos.', 'bad');
  if (!rol) return msg('m-reg', 'Elige si eres promotor o coordinador seccional.', 'bad');
  const registro = { nombre, direccion: $('r-dir').value.trim().toUpperCase(), seccionCred: $('r-sec').value.trim(), telefono: tel, rol, lat: S.casa ? S.casa.lat : '', lng: S.casa ? S.casa.lng : '' };
  $('r-ok').disabled = true; msg('m-reg', 'Enviando…', 'warn');
  try {
    if (alta) { await api('mi_alta', { registro }); LS.set('est_aviso', 'Promotor dado de alta.'); await abrirEstructura(); return; }
    const x = await api('seccion_registrar', { claveSeccion: S.claveSec, registro });
    $('pen-t').textContent = (x.yaRegistrado ? 'Ya estás registrado, falta que te aprueben.' : 'Registro enviado. Cuando te aprueben, vuelve a entrar y elige tu nombre.') + (x.avisoSeccion ? ' ' + x.avisoSeccion : '');
    msg('m-pen', ''); show('v-pen');
  } catch (e) { msg('m-reg', e.message, 'bad'); }
  finally { $('r-ok').disabled = false; }
};
$('pen-ok').onclick = () => { if (S.claveSec) entrarSeccion(S.claveSec).then(() => {}); else show('v-acceso'); };
$('pen-atras').onclick = () => { show('v-acceso'); };

// ---------- Mi estructura (solo coordinadores)
async function abrirEstructura() {
  show('v-est'); $('e-pers').innerHTML = ''; $('e-pend').innerHTML = ''; $('e-sec').innerHTML = '';
  const av = LS.get('est_aviso', ''); LS.set('est_aviso', ''); msg('m-est', av || 'Cargando…', av ? 'ok' : 'warn');
  try { pintarEstructura(await api('mi_estructura')); if (!av) msg('m-est', ''); }
  catch (e) { msg('m-est', e.message, 'bad'); }
}
function abrirCasillas() { show('v-cas'); msg('m-cas', ''); cargarRep(); }
function pintarEstructura(r) {
  $('e-t').textContent = 'Mi estructura · Sección ' + r.seccion;
  // v39: el coordinador también promueve, así que cuenta como uno más de los necesarios
  const tot = r.activos != null ? r.activos : r.equipo;
  $('e-n').innerHTML = '';
  const nec = r.necesarios || 0, faltan = Math.max(0, nec - tot);
  $('e-tj').innerHTML = '<div><b>' + (r.meta || 0).toLocaleString('es-MX') + '</b><span>Meta de promovidos de tu sección</span></div><div><b>' + (r.ref || 0) + '</b><span>Promovidos por promotor</span></div><div><b>' + nec + '</b><span>Promotores necesarios</span></div>' +
    '<div class="arm' + (nec && !faltan ? ' ok' : '') + '"><b>' + tot + ' <small>de ' + nec + '</small></b><span>Estructura armada' + (faltan ? ' · faltan ' + faltan : '') + '</span></div>';
  const tel = (t) => t ? ' · ' + lindo(t) : '';
  $('e-pend').innerHTML = r.pendientes.length ? '<h2 style="margin-top:6px">Pendientes de aprobar (' + r.pendientes.length + ')</h2>' + r.pendientes.map(p =>
    '<div class="pers"><b>' + lindo(p.nombre) + '</b><div class="sub">' + rolTxt(p.rol) + tel(p.telefono) + '</div>' +
    (p.rol === 'COORDINADOR' ? '<div class="sub">Al coordinador seccional lo aprueba el candidato.</div>' :
      '<div class="acc"><button class="btn gold" data-a="mi_aprobar" data-id="' + lindo(p.id) + '">Aprobar</button><button class="btn ghost" data-a="mi_rechazar" data-id="' + lindo(p.id) + '">Rechazar</button></div>') + '</div>').join('') : '';
  const fila = (p) => {
    const d = hoyMenos(p.ultima), cls = d === null ? 'mal' : d <= 2 ? 'ok' : d <= 6 ? 'med' : 'mal';
    const ult = p.estado === 'BAJA' ? '' : '<div class="ult ' + cls + '">' + (d === null ? 'Aún sin capturas' : d === 0 ? 'Última captura: hoy' : 'Última captura: hace ' + d + (d === 1 ? ' día' : ' días')) + '</div>';
    const refTxt = r.ref && p.estado === 'ACTIVO' ? ' de ' + r.ref : '', barra = r.ref && p.estado === 'ACTIVO' ? '<div class="bar"><i style="width:' + Math.min(100, p.capturados * 100 / r.ref) + '%"></i></div>' : '';
    return '<div class="pers"><b>' + lindo(p.nombre) + '</b>' + (p.estado === 'BAJA' ? ' <span class="sub">(de baja)</span>' : '') +
      '<div class="sub">' + rolTxt(p.rol) + tel(p.telefono) + ' · Capturas: ' + p.capturados + refTxt + (p.fuera ? ' (' + p.fuera + ' fuera de su sección)' : '') + '</div>' + barra + ult +
      (p.estado === 'ACTIVO' && p.rol === 'PROMOTOR' ? '<div class="acc"><button class="btn ghost" data-a="mi_baja" data-id="' + lindo(p.id) + '" data-n="' + lindo(p.nombre) + '">Dar de baja</button></div>' : '') + '</div>';
  };
  const act = r.personas.filter(p => p.estado === 'ACTIVO').sort((x, y) => ((y.rol === 'COORDINADOR') - (x.rol === 'COORDINADOR')) || (y.capturados - x.capturados)), baj = r.personas.filter(p => p.estado === 'BAJA');
  const secTxt = r.meta ? '<div class="sub" style="margin-top:2px">Sección ' + lindo(r.seccion) + ': ' + (r.capturadosSeccion || 0) + ' de ' + r.meta + ' · ' + Math.round((r.capturadosSeccion || 0) * 100 / r.meta) + '%' + tipIi('Los promovidos capturados en tu sección contra la meta de la sección.') + '</div>' : '';
  $('e-sec').innerHTML = secTxt;
  $('e-pers').innerHTML = '<h2 style="margin-top:14px">Mi estructura (' + act.length + ')</h2>' + (act.map(fila).join('') || '<p class="aviso">Aún no hay personas activas.</p>') +
    (baj.length ? '<h2 style="margin-top:14px">De baja (' + baj.length + ')</h2>' + baj.map(fila).join('') : '');
}
document.addEventListener('click', async (ev) => {
  const b = ev.target.closest && ev.target.closest('#v-est button[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id; let motivo = '';
  if (a === 'mi_baja') { motivo = (prompt('Motivo de la baja de ' + (b.dataset.n || '') + ':') || '').trim(); if (!motivo) return; }
  b.disabled = true; msg('m-est', 'Procesando… puede tardar unos segundos.', 'warn');
  try { pintarEstructura(await api(a, { id, motivo })); msg('m-est', a === 'mi_aprobar' ? 'Aprobado.' : a === 'mi_rechazar' ? 'Rechazado.' : 'Dado de baja.', 'ok'); }
  catch (e) { msg('m-est', e.message, 'bad'); b.disabled = false; }
});
$('b-est').onclick = () => abrirEstructura();
$('e-alta').onclick = () => abrirRegistro('alta');
$('e-atras').onclick = () => show('v-foto');

// ---------- 2. Foto + lectura
$('b-cam').onclick = () => $('foto').click();
$('b-gal').onclick = () => $('foto2').click();
// GPS: solo con "Tomar foto". Si el teléfono no lo da, la captura sigue igual, sin GPS.
function pedirGps() {
  const h = { v: null };
  h.listo = new Promise(fin => {
    if (!navigator.geolocation) return fin();
    navigator.geolocation.getCurrentPosition(
      p => { h.v = { lat: +p.coords.latitude.toFixed(6), lng: +p.coords.longitude.toFixed(6), pr: Math.round(p.coords.accuracy), t: Date.now() }; fin(); },
      () => fin(), { enableHighAccuracy: true, timeout: 30000, maximumAge: 30000 });
  });
  return h;
}
$('b-manual').onclick = () => { S.gps = null; llenar({}, '', true); };
$('foto').onchange = $('foto2').onchange = (ev) => {
  const f = ev.target.files[0]; ev.target.value = '';
  if (!f) return;
  S.gps = ev.target.id === 'foto' ? pedirGps() : null;
  const img = new Image();
  img.onload = () => { S.img = img; S.rot = 0; leer(); };
  img.src = URL.createObjectURL(f);
};
$('b-girar').onclick = () => { S.rot = (S.rot + 90) % 360; leer(); };
$('b-releer').onclick = () => leer();

function lienzo(img, rot, max) {
  const w0 = img.naturalWidth, h0 = img.naturalHeight, k = Math.min(1, max / Math.max(w0, h0));
  const w = Math.round(w0 * k), h = Math.round(h0 * k), c = document.createElement('canvas');
  const sw = rot % 180 ? h : w, sh = rot % 180 ? w : h;
  c.width = sw; c.height = sh;
  const x = c.getContext('2d');
  x.fillStyle = '#fff'; x.fillRect(0, 0, sw, sh);
  x.translate(sw / 2, sh / 2); x.rotate(rot * Math.PI / 180); x.drawImage(img, -w / 2, -h / 2, w, h);
  return c;
}
function contraste(c0) {   // grises + contraste para el OCR del teléfono
  const c = document.createElement('canvas'); c.width = c0.width; c.height = c0.height;
  const x = c.getContext('2d'); x.drawImage(c0, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height), p = d.data, hist = new Array(256).fill(0);
  for (let i = 0; i < p.length; i += 4) { const g = (p[i] * .3 + p[i + 1] * .59 + p[i + 2] * .11) | 0; p[i] = g; hist[g]++; }
  let lo = 0, hi = 255, acc = 0; const n = p.length / 4;
  for (; lo < 255; lo++) { acc += hist[lo]; if (acc > n * .02) break; }
  acc = 0; for (; hi > 0; hi--) { acc += hist[hi]; if (acc > n * .02) break; }
  const span = Math.max(1, hi - lo);
  for (let i = 0; i < p.length; i += 4) { const v = Math.max(0, Math.min(255, (p[i] - lo) * 255 / span)); p[i] = p[i + 1] = p[i + 2] = v; }
  x.putImageData(d, 0, 0); return c;
}
async function ocrTelefono(c) {
  if (!window.Tesseract) return '';
  if (!S.worker) {
    try { S.worker = await Tesseract.createWorker('spa', 1, { logger: m => { if (m.status === 'recognizing text') $('pg').style.width = (40 + Math.round(m.progress * 60)) + '%'; } }); }
    catch (e) { S.worker = null; return ''; }
  }
  try { return (await S.worker.recognize(contraste(c))).data.text || ''; } catch (e) { return ''; }
}
async function leer() {
  $('lectura').classList.remove('hide');
  const c = lienzo(S.img, S.rot, 2000);
  $('prev').src = c.toDataURL('image/jpeg', .7);
  $('pg').style.width = '20%'; $('m-ocr').textContent = 'Leyendo la credencial…';
  let texto = '';
  if (enLinea()) {
    try { texto = (await api('leer', { b64: c.toDataURL('image/jpeg', .9).split(',')[1] })).texto || ''; } catch (e) { texto = ''; }
  }
  if (texto.replace(/\s/g, '').length < 30) {
    $('m-ocr').textContent = enLinea() ? 'Leyendo con el lector del teléfono…' : 'Sin señal: leyendo con el lector del teléfono…';
    texto = await ocrTelefono(c);
  }
  $('pg').style.width = '100%';
  if (!texto) { $('m-ocr').textContent = 'No se pudo leer. Toma otra foto o captura a mano.'; return llenar({}, ''); }
  $('m-ocr').textContent = '';
  llenar(analizar(texto), texto);
}

// ---------- Interpretar el texto de la credencial
function analizar(txt) {
  const lineas = txt.split(/\n+/).map(l => l.replace(/[|_~«»"“”{}\[\]>]/g, ' ').replace(/\s+/g, ' ').trim()).filter(Boolean);
  const U = lineas.map(l => l.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g, ''));
  const conector = /^(DE|LA|DEL|LAS|LOS|Y|MC|VDA|VON|SAN)$/;
  const encabezado = /ESTADOS UNIDOS MEXICANOS|INSTITUTO (FEDERAL|NACIONAL) ELECTORAL|REGISTRO FEDERAL DE ELECTORES|CREDENCIAL PARA VOTAR|\b(MEXICANOS|UNIDOS|ESTADOS|INSTITUTO|ELECTORAL|ELECTORES|CREDENCIAL|VOTAR|FEDERAL|REGISTRO|NACIONAL|DOMICILIO|EDAD|FOLIO)\b/g;
  const cabeza = ['MEXICANOS', 'UNIDOS', 'ESTADOS', 'INSTITUTO', 'ELECTORAL', 'ELECTORES', 'CREDENCIAL', 'FEDERAL', 'REGISTRO', 'NACIONAL', 'DOMICILIO'];
  const palabras = (l) => l.toUpperCase().replace(encabezado, ' ').replace(/[^A-ZÑÁÉÍÓÚÜ ]/g, ' ').split(/\s+/)
    .filter(w => w && (w.length > 2 || conector.test(w)) && !/^SEXO/.test(w) && !/^NOMBRE/.test(w) && !(w.length >= 5 && cabeza.some(h => h.startsWith(w))));   // también el encabezado cortado («MEXIC»)

  // Nombre: primero el renglón de lectura mecánica del reverso (MAZA<LEON<<BALDEMAR<<<)
  let nombre = '';
  const mrz = U.map(l => l.replace(/\s/g, '')).find(l => /^[A-Z]+(<[A-Z]+)*<<[A-Z]+(<[A-Z]+)*<*$/.test(l));
  if (mrz) {
    const frente = new Set(U.filter(l => !l.includes('<')).join(' ').replace(/[^A-Z ]/g, ' ').split(/\s+/).filter(w => w.length > 1));
    const partir = (t) => (t.includes('K') && t.split('K').every(p => p.length > 1 && frente.has(p))) ? t.split('K') : [t];   // "<" leído como "K"
    const [ap, nom] = mrz.split('<<');
    // relleno "<<<" mal leído (p. ej. "LEL"): un nombre de pila extra solo se acepta si también aparece en el frente
    const hayFrente = U.some(l => /\bNOMBRE\b/.test(l));
    const pila = nom.split('<').filter(Boolean).flatMap(partir).filter((t, i) => i === 0 || !hayFrente || frente.has(t));
    nombre = ap.split('<').filter(Boolean).flatMap(partir).concat(pila).join(' ');
  }
  const iNom = U.findIndex(l => /\bNOMBRE\b/.test(l));
  const iDom = U.findIndex(l => /DOMICI|D0MICI/.test(l));
  if (!nombre && iNom >= 0) {
    const hasta = iDom > iNom ? iDom : Math.min(lineas.length, iNom + 4);
    nombre = lineas.slice(iNom, hasta).map(l => palabras(l).join(' ')).filter(Boolean).join(' ');
  }
  // Domicilio: entre DOMICILIO y CLAVE DE ELECTOR
  let domicilio = '';
  if (iDom >= 0) {
    const iFin = U.findIndex((l, i) => i > iDom && /CLAVE|ELECTOR|CURP|REGISTRO|NACIMIENTO|SECCI|VIGENCIA/.test(l));
    const hasta = iFin > iDom ? iFin : Math.min(lineas.length, iDom + 4);
    domicilio = lineas.slice(iDom, hasta)
      .map(l => l.replace(/.*DOMICI\w*/i, '').replace(/[^0-9A-Za-zÑñÁÉÍÓÚáéíóúÜü#.,\- ]/g, ' ')
        .split(/\s+/).filter(w => w.length > 1 || /\d/.test(w)).join(' '))
      .filter(Boolean).join(' ')
      .replace(/(CHIS|CHIAPAS)\.?.*/i, '$1.').trim();
  }
  // Sección: el número que pertenezca al municipio
  const todo = U.join(' ');
  const hayLista = S.secs && S.secs.length;   // en «Registrarme» aún no hay lista de secciones del municipio
  let seccion = (todo.match(/SECC\w{0,3}N?\s*[:.]?\s*(\d{3,4})/) || [])[1] || '';
  if (hayLista && (!seccion || !S.secs.includes(String(+seccion)))) {
    const cand = [...new Set((todo.match(/\b\d{3,4}\b/g) || []).map(n => String(+n)))].filter(n => S.secs.includes(n));
    seccion = cand.length === 1 ? cand[0] : (seccion ? String(+seccion) : '');
  } else if (seccion) seccion = String(+seccion);
  if (!seccion && S.secClave && new RegExp('\\b' + String(+S.secClave).padStart(4, '0') + '\\b').test(todo)) seccion = String(+S.secClave);   // el número de la sección de la clave aparece en la credencial
  return { nombre: nombre.toUpperCase(), domicilio: domicilio.toUpperCase(), seccion };
}

// ---------- Sin credencial: la sección la pone el sistema a partir del domicilio
const CAJA_INE = 'bingo-ine';   // cartografía guardada en el teléfono para cuando no haya señal
function cartografia() {
  const mun = S.mun;
  if (S.ine && S.ine.mun === mun) return S.ine.listo;
  const url = '../panel/ine/' + encodeURIComponent(mun) + '.json';
  const caja = () => window.caches ? caches.open(CAJA_INE) : Promise.reject(new Error('sin caché'));
  const h = { mun };
  h.listo = (async () => {
    let r = null;
    try { r = await fetch(url, { cache: 'no-cache' }); if (!r.ok) r = null; else { const c = r.clone(); caja().then(x => x.put(url, c)).catch(() => {}); } } catch (e) { r = null; }
    try { if (!r) r = await (await caja()).match(url); const D = await r.json(); return { D, L: localizadorINE(D, mun.replace(/_/g, ' ')) }; }
    catch (e) { if (S.ine === h) S.ine = null; return null; }   // se reintenta la próxima vez
  })();
  S.ine = h;
  return h.listo;
}
/** La sección solo se pone si el domicilio existe en una sola; si no, queda pendiente. */
async function seccionPorDomicilio(dom) {
  try {
    const c = dom && window.localizadorINE ? await cartografia() : null;
    if (!c) return '';
    const hay = Object.keys(c.D.sec).filter(s => S.secs.includes(s) && ['ok', 'var'].includes(c.L.buscar(s, dom).t));
    return hay.length === 1 ? hay[0] : '';
  } catch (e) { return ''; }
}
/** "5 SUR" o "5TA SUR" → "5A SUR", como viene en la credencial. */
const letraCalle = d => d.replace(/(^|\b(?:AV|AVE|AVENIDA|CALLE|C|PRIV|PRIVADA|PROL|PROLONGACION|PROLONGACIÓN|AND|ANDADOR)\.?\s+)([1-9]|[12]\d|30)\s?(?:ERA|RA|DA|TA|VA|NA|MA|A|ª)?\.?(?=\s+(?:NORTE|SUR|ORIENTE|PONIENTE|NTE|OTE|PTE|PNTE)\b)/i, '$1$2A');
function corregirCalle() { if (S.sin) $('f-dom').value = letraCalle($('f-dom').value.trim()); }
$('f-dom').addEventListener('blur', corregirCalle);

// ---------- Sin credencial y sin sección: marcar la casa en el mapa (opcional)
const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';
const TXT_MARCAR = 'Marcar la casa en el mapa';
let LEAF = null;
function cargarLeaflet() {   // solo se descarga cuando alguien abre el mapa: no frena la app
  if (window.L) return Promise.resolve();
  if (!LEAF) LEAF = new Promise((listo, falla) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = LEAFLET + '.css';
    css.integrity = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H'; css.crossOrigin = 'anonymous';
    const s = document.createElement('script'); s.src = LEAFLET + '.js';
    s.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH'; s.crossOrigin = 'anonymous';
    s.onload = () => listo(); s.onerror = () => { s.remove(); css.remove(); LEAF = null; falla(new Error('sin mapa')); };
    document.head.appendChild(css); document.head.appendChild(s);
  });
  return LEAF;
}
function quitarPunto() {
  if (S.punto) { S.punto = null; $('f-sec').value = ''; }
  $('b-mapa').textContent = TXT_MARCAR; $('b-punto').disabled = true;
  $('c-mapa').classList.add('hide'); msg('m-mapa', '');
}
function reiniciarMapa() { quitarPunto(); S.domRevisado = ''; S.secDom = null; $('z-mapa').classList.add('hide'); $('w-mapa').textContent = ''; }
/** Sin credencial: con el domicilio escrito siempre se ofrece el mapa (es opcional; el punto manda la sección). */
async function revisarMapa() {
  const dom = $('f-dom').value.trim().toUpperCase();
  if (!S.sin || dom === S.domRevisado) return;
  reiniciarMapa(); S.domRevisado = dom;
  if (!dom) return;
  const c = window.localizadorINE ? await cartografia() : null;
  if (!c || !S.sin || S.domRevisado !== dom) return;
  if (enLinea()) {
    seccionPorDomicilio(dom).then(sec => { if (S.domRevisado === dom) S.secDom = { dom, sec }; });   // se calcula mientras escribe: al guardar ya está lista
    $('z-mapa').classList.remove('hide'); abrirMapa(); return;
  }   // el mapa se abre solo al terminar de escribir el domicilio   // el botón sale al instante; la búsqueda de sección ya no se espera
  const porDom = await seccionPorDomicilio(dom);
  if (!S.sin || S.domRevisado !== dom) return;
  $('w-mapa').textContent = 'Sin señal: no se puede abrir el mapa.' + (porDom ? '' : ' Se guarda con la sección pendiente.');
}
$('f-dom').addEventListener('blur', revisarMapa);
function seccionDelPunto(c, ll) {
  const xy = aXY(ll.lat, ll.lng);
  return Object.keys(c.D.sec).find(k => S.secs.includes(k) && c.L.dentro(xy, c.D.sec[k])) || '';
}
function puntoPuesto() {
  const sec = seccionDelPunto(S.carta, S.pin.getLatLng());
  $('b-punto').disabled = !sec;
  if (!sec) return msg('m-mapa', 'Este punto está fuera de ' + S.mun.replace(/_/g, ' ') + '. No se puede usar.', 'bad');
  msg('m-mapa', 'Este punto está en la sección ' + sec + '.', 'warn');
}
function centroDe(c, dom) {
  for (const k of Object.keys(c.D.sec)) { const r = c.L.buscar(k, dom); if (r.pts && r.pts[0]) return { ll: aLatLng(r.pts[0]), z: 17 }; }
  // Sin domicilio que ubicar: el centro de las manzanas (la mediana, para que las secciones lejanas no lo jalen fuera del pueblo)
  const xs = c.D.mz.map(r => (r[0][0] + r[Math.floor(r.length / 2)][0]) / 2).sort((a, b) => a - b), ys = c.D.mz.map(r => (r[0][1] + r[Math.floor(r.length / 2)][1]) / 2).sort((a, b) => a - b);
  if (xs.length) return { ll: aLatLng([xs[xs.length >> 1], ys[ys.length >> 1]]), z: 15 };
  const l = Object.values(c.D.lab), n = l.length;
  return { ll: aLatLng([l.reduce((t, p) => t + p[0], 0) / n, l.reduce((t, p) => t + p[1], 0) / n]), z: 13 };
}
/** Manzanas, calles y nombres del INE que se ven en pantalla. Lo calculado se guarda: al mover el mapa solo se agrega o quita lo que cambia. */
function rotularCalles() { clearTimeout(S.rt); S.rt = setTimeout(rotularYa, 60); }
function rotularYa() {
  const m = S.mapa, c = S.carta;
  if (!m || !c || !S.nombres) return;
  const caja = r => r.reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], [1e12, 1e12, -1e12, -1e12]);
  if (S.memo && S.memo.D !== c.D) S.memo = null;
  if (!S.memo) {
    const largo = l => l.reduce((t, p, i) => i ? t + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
    S.manzanas.clearLayers(); S.calles.clearLayers();
    S.memo = { D: c.D, mz: c.D.mz.map(r => ({ r, c: caja(r), l: null, on: false })), via: c.D.via.map(v => ({ v, c: caja(v[1]), l: null, on: false, n: largo(v[1]) })) };
    S.memo.nom = S.memo.via.filter(x => x.v[0] !== 'SIN NOMBRE').sort((x, y) => y.n - x.n);
  }
  const z = m.getZoom(), b = m.getBounds().pad(.1);
  const sw = aXY(b.getSouth(), b.getWest()), ne = aXY(b.getNorth(), b.getEast());
  const ve = x => x.c[2] >= sw[0] && x.c[0] <= ne[0] && x.c[3] >= sw[1] && x.c[1] <= ne[1];
  const dibujar = (lista, grupo, hacer) => lista.forEach(x => {
    const ver = z >= 13 && ve(x);
    if (ver && !x.on) { if (!x.l) x.l = hacer(x); grupo.addLayer(x.l); x.on = true; }
    else if (!ver && x.on) { grupo.removeLayer(x.l); x.on = false; }
  });
  dibujar(S.memo.mz, S.manzanas, x => L.polygon(x.r.map(aLatLng), { color: '#b9b2a2', weight: 1, fillColor: '#dcd6c7', fillOpacity: 1, interactive: false }));
  dibujar(S.memo.via, S.calles, x => L.polyline(x.v[1].map(aLatLng), { color: '#ffffff', weight: 6, opacity: 1, interactive: false }));
  S.nombres.clearLayers();
  if (z < 15) return;   // los nombres más lejos no cabrían
  // Los nombres no se encima: primero las calles largas; un nombre se omite si taparía a otro o al pin
  const tam = z >= 17 ? 11 : z === 16 ? 10 : 9, ocupadas = [], hechos = new Set();
  const pin = S.pin ? m.latLngToContainerPoint(S.pin.getLatLng()) : null;
  if (pin) ocupadas.push([pin.x - 16, pin.y - 36, pin.x + 16, pin.y + 6]);
  S.memo.nom.forEach(x => {
    if (!ve(x)) return;
    const v = x.v, clave = v[0] + '|' + Math.round(v[1][0][0] / 300);
    if (hechos.has(clave)) return;
    for (const f of [.5, .3, .7, .15, .85]) {
      const p = c.L.en(v[1], f), q = c.L.en(v[1], Math.min(1, f + .02)), a = aLatLng(p);
      if (!b.contains(a)) continue;
      const pp = m.latLngToContainerPoint(a), qq = m.latLngToContainerPoint(aLatLng(q));
      let g = Math.atan2(qq.y - pp.y, qq.x - pp.x) * 180 / Math.PI; if (g > 90) g -= 180; if (g < -90) g += 180;
      const r = g * Math.PI / 180, w = v[0].length * tam * .62 + 6, h = tam + 4;
      const bw = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r)), bh = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r));
      const cj = [pp.x - bw / 2, pp.y - bh / 2, pp.x + bw / 2, pp.y + bh / 2];
      if (ocupadas.some(o => cj[0] < o[2] + 3 && cj[2] > o[0] - 3 && cj[1] < o[3] + 3 && cj[3] > o[1] - 3)) continue;
      ocupadas.push(cj); hechos.add(clave);
      const d = document.createElement('div'); d.textContent = v[0];
      d.style.cssText = 'transform:translate(-50%,-50%) rotate(' + g.toFixed(1) + 'deg);white-space:nowrap;font:600 ' + tam + 'px sans-serif;color:#17130F;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;pointer-events:none';
      S.nombres.addLayer(L.marker(a, { interactive: false, keyboard: false, icon: L.divIcon({ className: '', html: d.outerHTML, iconSize: [0, 0] }) }));
      break;
    }
  });
}
async function abrirMapa() {
  const dom = S.domRevisado;
  $('b-mapa').disabled = true; msg('m-mapa', 'Abriendo el mapa…', 'warn');
  try {
    await cargarLeaflet();
    S.carta = await cartografia();
    if (!S.carta) throw new Error('sin cartografía');
    if (S.domRevisado !== dom) return;
    const centro = centroDe(S.carta, dom);
    $('c-mapa').classList.remove('hide'); $('b-punto').disabled = true;
    if (!S.mapa) {
      S.mapa = L.map('mapa', { maxZoom: 19, minZoom: 12, attributionControl: false, preferCanvas: true });
      $('mapa').style.background = '#f3efe6';
      // Sin fondo de internet: el mapa se dibuja con las manzanas y calles del INE (los nombres de OpenStreetMap confunden y Carto pide clave)
      S.manzanas = L.layerGroup().addTo(S.mapa);
      S.calles = L.layerGroup().addTo(S.mapa);
      S.nombres = L.layerGroup().addTo(S.mapa);
      S.mapa.on('moveend zoomend', rotularCalles);
      S.pin = L.marker(centro.ll, { draggable: true, icon: L.divIcon({ className: '', html: '<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#C23B2B;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 1px 5px #0008"></div>', iconSize: [26, 26], iconAnchor: [13, 31] }) }).addTo(S.mapa);
      S.pin.on('dragend', puntoPuesto);
      S.mapa.on('click', e => { S.pin.setLatLng(e.latlng); puntoPuesto(); });
    }
    S.mapa.invalidateSize(); S.mapa.setView(centro.ll, centro.z, { animate: false }); S.pin.setLatLng(centro.ll); rotularCalles();
    msg('m-mapa', 'Toca la casa en el mapa.', 'warn');
  } catch (e) { msg('m-mapa', 'No se pudo abrir el mapa. Puedes guardar: la sección queda pendiente.', 'bad'); }
  finally { $('b-mapa').disabled = false; }
}
$('b-mapa').onclick = abrirMapa;
$('b-punto').onclick = () => {
  const ll = S.pin.getLatLng(), sec = seccionDelPunto(S.carta, ll);
  if (!sec) return;
  S.punto = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6) };
  $('f-sec').value = sec; $('c-mapa').classList.add('hide'); msg('m-mapa', '');
  $('b-mapa').textContent = '✔ Casa marcada · sección ' + sec + ' (tocar para cambiar)';
};

// ---------- 3. Revisión
function llenar(r, raw, sin) {
  S.sin = !!sin;
  reiniciarMapa();
  if (S.sin) { cartografia(); if (enLinea()) cargarLeaflet().catch(() => {}); }   // se prepara mientras escribe
  $('n-sin').classList.toggle('hide', !S.sin);
  $('f-sec').disabled = S.sin; $('f-sec').placeholder = S.sin ? 'Asignado automáticamente por el sistema' : '';
  document.querySelector('label[for=f-dom]').textContent = S.sin ? 'Calle y número, colonia o barrio' : 'Domicilio / referencia';
  $('f-sec').value = r.seccion || ''; $('f-nom').value = r.nombre || ''; $('f-dom').value = r.domicilio || '';
  $('f-tel').value = ''; $('f-op').value = S.op; $('f-prom').value = S.yo || LS.get('prom_' + S.mun, '');
  $('f-op').readOnly = $('f-prom').readOnly = !!S.yo;   // con clave propia, el promotor y el capturista son quien entró $('raw').textContent = raw || '(sin foto)';
  mayusculas();
  revisar(); msg('m-form', ''); show('v-form');
  setTimeout(() => $(S.sin ? 'f-nom' : r.seccion ? 'f-tel' : 'f-sec').focus(), 200);
}
// Todo el texto de "Revisa y completa" va en mayúsculas. En pantalla lo muestra el estilo; el valor se convierte
// al salir del campo (no mientras se escribe, porque el teclado del celular puede duplicar letras).
const EN_MAYUSCULAS = ['f-nom', 'f-dom', 'f-prom', 'f-op'];
function mayusculas() { EN_MAYUSCULAS.forEach(id => { $(id).value = $(id).value.toUpperCase(); }); }
EN_MAYUSCULAS.forEach(id => $(id).addEventListener('change', mayusculas));
function revisar() {
  const s = $('f-sec').value.replace(/\D/g, '');
  $('w-sec').textContent = S.sin ? '' : !s ? 'Escribe la sección.' : (S.secs.includes(String(+s)) ? '' : 'Esta sección no es de este municipio.');
  const tel = $('f-tel').value.replace(/\D/g, '');
  $('w-tel').textContent = !tel ? 'Sin teléfono será difícil ubicarlo después. Pide el suyo o el de un familiar que viva en la misma casa.' : (tel.length !== 10 ? 'Revisa: son 10 dígitos (o déjalo vacío).' : '');
  $('w-nom').textContent = $('f-nom').value.trim().split(/\s+/).length < 3 ? 'Escribe primero los apellidos y luego el nombre.' : '';
}
$('f-tel').addEventListener('input', () => {
  let t = $('f-tel').value.replace(/\D/g, '');
  if (t.length === 12 && t.startsWith('52')) t = t.slice(2);   // pegado con la clave del país
  $('f-tel').value = t.slice(0, 10);
});
['f-sec', 'f-nom', 'f-tel'].forEach(id => $(id).addEventListener('input', revisar));
$('b-cancelar').onclick = () => show('v-foto');

function registro(forzar) {
  mayusculas(); corregirCalle();
  const r = { sinCredencial: S.sin, seccion: String(+$('f-sec').value.replace(/\D/g, '') || ''), nombre: $('f-nom').value.trim(),
           domicilio: $('f-dom').value.trim(), telefono: $('f-tel').value.replace(/\D/g, ''),
           operador: $('f-op').value.trim() || S.yo || S.op, promotor: $('f-prom').value.trim(), forzar: !!forzar, capturado: Date.now() };
  if (S.sin && S.punto) r.mapa = S.punto;
  return r;
}
function validar(r) {
  if (!r.sinCredencial && (!r.seccion || !S.secs.includes(r.seccion))) return 'Revisa la sección: no es de este municipio.';
  if (r.nombre.length < 5) return 'Falta el nombre completo.';
  if (r.telefono && r.telefono.length !== 10) return 'El teléfono debe tener 10 dígitos (o déjalo vacío).';
  if (!r.operador) return 'Falta el nombre del capturista.';
  return '';
}
// Guardar no espera al servidor: la captura queda en el teléfono y se envía por detrás, para poder seguir con la siguiente.
function guardarAhora() {
  const r = registro(false), err = validar(r);
  if (err) return msg('m-form', err, 'bad');
  S.op = r.operador; LS.set('op', S.op); LS.set('prom_' + S.mun, r.promotor || '');
  const gps = S.gps;
  if (gps && gps.v) r.gps = gps.v;
  if (S.sin && !r.seccion && S.secDom && S.secDom.dom === r.domicilio.toUpperCase()) { r.seccion = S.secDom.sec; r.secCalc = true; }   // ya calculada: el envío no espera
  const it = encolar(r);
  if (!it) return msg('m-form', 'El teléfono no pudo guardar la captura. Libera espacio y vuelve a tocar Guardar.', 'bad');
  if (gps && !gps.v) esperarGps(it.id, gps);
  if (enLinea()) terminar('✔ Guardado. Enviando al Padrón…', 'ok');
  else terminar('Sin señal: guardado en el teléfono. Se enviará solo al volver la señal.', 'warn');
  enviarCola();
}
$('b-guardar').onclick = guardarAhora;
function terminar(t, cls) { $('lectura').classList.add('hide'); show('v-foto'); flash(t, cls); }

// ---------- Cola sin señal
const claveCola = () => 'cola_' + S.mun;
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const GPS_PEND = {};   // id → promesa del GPS que aún no llega
function encolar(r) {
  const it = { id: nuevoId(), r, t: Date.now() }, c = LS.get(claveCola(), []);
  c.push(it); LS.set(claveCola(), c);
  if (!LS.get(claveCola(), []).some(x => x.id === it.id)) return null;
  pintarCola(); return it;
}
// La cola se vuelve a leer antes de cada cambio: así no se pisa lo que se capturó mientras se enviaba.
function cambiarCola(clave, id, cambio) {
  const c = LS.get(clave, []), i = c.findIndex(x => x.id === id);
  if (i < 0) return;
  if (cambio) cambio(c[i]); else c.splice(i, 1);
  LS.set(clave, c);
}
function esperarGps(id, gps) {
  const clave = claveCola();
  GPS_PEND[id] = Promise.race([gps.listo, new Promise(fin => setTimeout(fin, 5000))])
    .then(() => { if (gps.v) cambiarCola(clave, id, x => { x.r.gps = gps.v; }); delete GPS_PEND[id]; });
}
function pintarCola() {
  const c = LS.get(claveCola(), []), x = LS.get('conf_' + S.mun, []);
  const el = $('pend'); el.innerHTML = '';
  if (!c.length && !x.length) return el.classList.add('hide');
  el.classList.remove('hide');
  if (c.length) { const p = document.createElement('div'); p.textContent = c.length + ' captura(s) guardadas en el teléfono, pendientes de enviar.'; el.appendChild(p); }
  c.filter(it => it.err).forEach(it => { const d = document.createElement('div'); d.className = 'conf'; d.textContent = 'No se pudo enviar ' + it.r.nombre + ': ' + it.err + ' Se volverá a intentar.'; el.appendChild(d); });
  x.forEach((it, i) => {
    const d = document.createElement('div'); d.className = 'conf';
    d.textContent = 'Posible repetido: ' + it.r.nombre + ' (sección ' + (it.r.seccion || 'pendiente') + ', ya está en la fila ' + it.fila + '). ';
    const a = document.createElement('button'); a.className = 'btn ghost small'; a.textContent = 'Es otra persona: guardar';
    a.onclick = () => { const l = LS.get('conf_' + S.mun, []); const [q] = l.splice(i, 1); LS.set('conf_' + S.mun, l); q.r.forzar = true; encolar(q.r); enviarCola(); };
    const b = document.createElement('button'); b.className = 'btn ghost small'; b.textContent = 'Es la misma: descartar';
    b.onclick = () => { const l = LS.get('conf_' + S.mun, []); l.splice(i, 1); LS.set('conf_' + S.mun, l); pintarCola(); };
    d.appendChild(a); d.appendChild(b); el.appendChild(d);
  });
}
function avisarGuardado(r, res) {
  if (res.actualizado) flash('✔ Registro actualizado con su credencial (fila ' + res.fila + ').', 'ok');
  else if (!r.sinCredencial) flash('✔ Guardado en la fila ' + res.fila, 'ok');
  else flash('✔ Guardado en la fila ' + res.fila + '. Sin credencial · poco confiable.' + (r.seccion ? '' : ' Sección pendiente. Ubícala en el mapa.'), r.seccion ? 'ok' : 'warn');
}
// Cuando el servidor está lleno (muchos capturistas a la vez) no se espera un minuto: se reintenta en pocos segundos,
// con una pausa al azar y cada vez un poco mayor, para que los teléfonos no vuelvan todos en el mismo instante.
let REINT = 0, REINT_T = null;
function reintentarPronto() {
  if (REINT_T) return;
  const ms = Math.min(5000, 2000 * Math.pow(1.5, REINT)) * (0.6 + Math.random() * 0.8);
  REINT++;
  REINT_T = setTimeout(() => { REINT_T = null; enviarCola(); }, ms);
}
const SATURADO = /lock|muchas capturas|too many|simult|timed out|tiempo/i;
async function enviarCola() {
  if (S.enviando || !S.cod || !enLinea()) return;
  S.enviando = true;
  const mun = S.mun, clave = claveCola(), vistos = new Set();
  try {
    const previas = LS.get(clave, []);
    if (previas.some(x => !x.id)) LS.set(clave, previas.map(x => x.id ? x : Object.assign(x, { id: nuevoId() })));
    while (S.mun === mun && S.cod) {
      let it = LS.get(clave, []).find(x => !vistos.has(x.id));
      if (!it) break;
      const id = it.id; vistos.add(id);
      if (GPS_PEND[id]) await GPS_PEND[id];
      it = LS.get(clave, []).find(x => x.id === id);
      if (!it) continue;
      const r = it.r;
      if (r.sinCredencial && !r.seccion && !r.secCalc) r.seccion = await seccionPorDomicilio(r.domicilio);
      try {
        const res = await api('guardar', { registro: r }, 60000);
        cambiarCola(clave, id);
        REINT = 0;
        if (res.duplicado) {
          const x = LS.get('conf_' + mun, []); x.push({ r, fila: res.fila }); LS.set('conf_' + mun, x);
          flash(r.nombre + ' ya está registrada (fila ' + res.fila + ').', 'warn');
        } else { $('m-cap').textContent = res.capturados; if (S.ref && !res.actualizado) { S.mios = (S.mios || 0) + 1; pintarLlevas(); } avisarGuardado(r, res); }
      } catch (e) {
        if (!e.servidor) { reintentarPronto(); break; }   // sin señal o servidor lleno: se reintenta en pocos segundos
        if (/c[óo]digo|demasiados intentos|municipio no/i.test(e.message)) { rechazado(mun, e.message); break; }
        cambiarCola(clave, id, x => { x.err = e.message; });   // no se borra: se reintenta
        if (SATURADO.test(e.message)) { reintentarPronto(); break; }   // municipio con muchas capturas a la vez: esperar un poco y seguir con esta
      }
      pintarCola();
    }
  } finally { S.enviando = false; pintarCola(); }
}
setInterval(enviarCola, 60000);

function entrarQR(k) {
  if (S.cargo === 'cand') { $('ac-clave').value = k; return entrarAuto(); }   // el QR del candidato entra directo
  if (S.cargo === 'rep') { $('ac-clave').value = k; S.repQR = true; tituloAcceso(); setTimeout(() => $('ac-tel').focus(), 50); return; }   // el del representante pide su teléfono
  return entrarSeccion(k);   // el de la sección va a «Soy»
}   // el QR del candidato entra directo (sin teléfono); el de la sección, a «Soy»
// ---------- Escanear el QR de la sección desde la App (cámara dentro de la App)
let qrFlujo = null;
function qrCerrar() { if (qrFlujo) { qrFlujo.stop = true; try { qrFlujo.stream.getTracks().forEach(t => t.stop()); } catch (e) {} qrFlujo = null; } $('qr-vid').srcObject = null; $('qr-ov').classList.add('hide'); }
$('qr-x').onclick = qrCerrar;
$('b-qr').onclick = async () => {
  if (!('BarcodeDetector' in window)) return msg('m-acceso', 'Este teléfono no puede leer el QR dentro de la app. Usa la cámara normal del teléfono y apunta al QR.', 'warn');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false }); }
  catch (e) { return msg('m-acceso', 'No pude abrir la cámara. Permite el permiso de cámara de la app y vuelve a intentar.', 'bad'); }
  msg('m-acceso', '');
  const det = new BarcodeDetector({ formats: ['qr_code'] }), vid = $('qr-vid');
  qrFlujo = { stream, stop: false }; const flujo = qrFlujo;
  vid.srcObject = stream; $('qr-t').textContent = 'Apunta la cámara a tu QR.'; $('qr-ov').classList.remove('hide');
  vid.play().catch(() => {});
  while (!flujo.stop) {
    try {
      const r = await det.detect(vid);
      for (const x of r) {
        let m = '', k = '';
        try { const u = new URL(x.rawValue); m = (u.searchParams.get('m') || '').trim().replace(/ /g, '_'); k = (u.searchParams.get('k') || '').trim().toUpperCase(); } catch (e) {}
        if (MUNICIPIOS.includes(m) && /^[A-Z0-9]{6}$/.test(k)) {
          qrCerrar(); S.mun = m; LS.set('mun', m); $('sel-mun').value = m; $('cod').value = k; return entrarQR(k);
        }
        $('qr-t').textContent = 'Ese QR no es de Escáner Bingo. Prueba con tu QR.';
      }
    } catch (e) {}
    await new Promise(ok => setTimeout(ok, 250));
  }
};

// ---------- Acceso único: municipio + clave + teléfono. La App reconoce sola si eres coordinador, promotor o representante de casilla
$('ac-clave').oninput = () => { $('ac-clave').value = $('ac-clave').value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6); };
$('ac-tel').oninput = () => { $('ac-tel').value = $('ac-tel').value.replace(/\D/g, '').slice(0, 10); };
$('b-viejo').onclick = (e) => { e.preventDefault(); $('z-viejo').classList.toggle('hide'); };
function abrirDiaRep(r) {
  S.rol = 'REPRESENTANTE'; S.yo = r.nombre; S.misSecs = [r.seccion]; $('m-mun').textContent = S.mun.replace(/_/g, ' ');
  msg('m-acceso', ''); $('b-vot').click();
}
async function entrarRep(clave, tel, auto) {
  S.cod = 'REP|' + clave + '|' + tel;
  try {
    const r = await api('voto_rep_entrar');
    LS.set('mun', S.mun); LS.set('rep_ses', { mun: S.mun, cod: S.cod, r });
    abrirDiaRep(r);
  } catch (e) {
    if (auto && !e.servidor) { const g = LS.get('rep_ses', null); if (g) { abrirDiaRep(g.r); flash('Sin señal: trabajando sin conexión.', 'warn'); return; } }
    S.cod = ''; if (e.servidor) LS.set('rep_ses', null);
    show('v-acceso'); msg('m-acceso', (e.servidor || e.caido) ? e.message : 'Sin conexión. La primera vez necesitas internet.', 'bad');
  }
}
async function entrarAuto() {
  S.mun = $('sel-mun').value;
  if (!S.mun) return msg('m-acceso', 'Elige tu municipio.', 'bad');
  const clave = $('ac-clave').value.trim().toUpperCase(), tel = $('ac-tel').value.replace(/\D/g, '');
  if (!/^[A-Z0-9]{6}$/.test(clave)) return msg('m-acceso', 'Escribe tu clave (6 letras o números).', 'bad');
  LS.set('mun', S.mun);
  $('ac-ok').disabled = true; msg('m-acceso', 'Entrando…', 'warn');
  try {
    const r = await api('seccion_quien', { claveSeccion: clave });   // dice si la clave es de una sección (coordinador o promotor), de un representante, o del candidato / de Baldemar
    const cg = CARGOS[S.cargo], tipoOk = { cand: r.tipo === 'MANDO' && r.quien === 'Candidato', sop: r.tipo === 'MANDO' && r.quien === 'Baldemar', rep: r.tipo === 'REP', coord: r.tipo === 'SECCION', pro: r.tipo === 'SECCION' };
    if (cg && !tipoOk[S.cargo]) return msg('m-acceso', 'Esa clave no es de ' + cg + '. Revisa tu clave o cambia de cargo.', 'bad');   // entra solo con el cargo que tocó
    if (r.tipo === 'MANDO') {   // Baldemar (clave general) o el candidato (clave de su municipio): Día D de todo el municipio
      S.cod = 'MAN|' + clave; S.rol = 'MANDO'; S.yo = r.quien; S.misSecs = []; $('m-mun').textContent = S.mun.replace(/_/g, ' ');
      LS.set('man_ses', { mun: S.mun, cod: S.cod, quien: r.quien });   // para volver solo al reabrir
      msg('m-acceso', ''); abrirPanel('pav'); return;
    }
    if (tel.length !== 10) return msg('m-acceso', 'Escribe tu teléfono (10 dígitos).', 'bad');
    if (r.tipo === 'REP') await entrarRep(clave, tel, false);
    else { S.claveSec = clave; S.secClave = r.seccion; LS.set('cod_' + S.mun, clave); pintarSoy(r); $('soy-tel').value = tel; await entrarTel(''); }
  } catch (e) { msg('m-acceso', (e.servidor || e.caido) ? e.message : 'Sin conexión. La primera vez necesitas internet.', 'bad'); }
  finally { $('ac-ok').disabled = false; }
}
$('ac-ok').onclick = entrarAuto;
$('v-cargo').addEventListener('click', ev => { const b = ev.target.closest('[data-c]'); if (!b) return; S.cargo = b.dataset.c; tituloAcceso(); msg('m-acceso', ''); show('v-acceso');
  if (S.pendQR && (S.cargo === 'coord' || S.cargo === 'pro' || S.cargo === 'cand' || S.cargo === 'rep')) { const k = S.pendQR; S.pendQR = ''; entrarQR(k); } });   // venía de un QR de sección: sigue con ese QR
$('ac-man').onclick = () => { S.repMan = true; tituloAcceso(); };
$('ac-cargo').onclick = () => { S.cargo = null; S.repQR = false; S.repMan = false; $('ac-clave').value = ''; $('ac-tel').value = ''; msg('m-acceso', ''); show('v-acceso'); };
document.addEventListener('click', ev => { if (document.body.classList.contains('con-hoja') && !ev.target.closest('#v-acceso') && !ev.target.closest('#v-cargo') && !ev.target.closest('#qr-ov')) $('ac-cargo').onclick(); });   // tocar afuera de la ventanita la cierra

// ---------- Arranque
red();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
{ const gr = LS.get('rep_ses', null), gm = LS.get('man_ses', null), ini = LS.get('ini_' + S.mun, null), ses = LS.get('ses_' + S.mun, '');
  const kQR = (q.get('k') || '').trim().toUpperCase();   // viene del QR de la sección: entra directo a «Soy» de esa sección
  if (kQR && /^[A-Z0-9]{6}$/.test(kQR) && MUNICIPIOS.includes(S.mun)) {
    history.replaceState(null, '', location.pathname + '?m=' + encodeURIComponent(S.mun));   // la clave no se queda en la barra de direcciones
    $('cod').value = kQR; S.pendQR = kQR; show('v-acceso'); }   // con el QR también se elige primero el cargo
  else if (gr && gr.cod && /^REP\|/.test(gr.cod)) { S.mun = gr.mun; const p = gr.cod.split('|'); entrarRep(p[1], p[2], true); }   // representante: vuelve a su Día D
  else if (gm && gm.cod && /^MAN\|/.test(gm.cod)) { S.mun = gm.mun; S.cod = gm.cod; S.rol = 'MANDO'; S.yo = gm.quien; S.misSecs = []; $('m-mun').textContent = S.mun.replace(/_/g, ' '); setTimeout(() => abrirPanel('pav'), 0); }   // Baldemar / candidato (voto.js se carga después): vuelve a su Día D
  else if (S.mun && ses && ini && ini.yo) reabrirSeccion(ses, ini);
  else if (S.mun && LS.get('cod_' + S.mun, '') && ($('op').value || (ini && ini.yo))) { $('cod').value = LS.get('cod_' + S.mun, ''); entrar(true); }   // reabre solo si ya entró antes
  else { $('cod').value = ''; $('sel-mun').value = ''; show('v-acceso'); } }   // acceso limpio: sin municipio ni clave de una vez anterior   // reabre solo si ya entró antes


// ---------- Botón Atrás del teléfono y botón «Salir»
// Atrás nunca saca de golpe: en las pantallas de adentro regresa a la principal; en la principal pregunta qué hacer.
(function () {
  const VISTAS = ['v-acceso', 'v-cargo', 'v-foto', 'v-form', 'v-soy', 'v-reg', 'v-pen', 'v-est', 'v-cas', 'v-vot', 'v-pan'];
  const actual = () => VISTAS.find(x => !$(x).classList.contains('hide')) || 'v-acceso';
  const guardia = () => { try { history.pushState({ guardia: 1 }, '', location.href); } catch (e) { /* sin historial */ } };
  const ov = document.createElement('div');
  ov.className = 'hide';
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(23,19,15,.6);z-index:70;display:flex;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML = '<div class="card" style="width:100%;max-width:420px;margin:0;background:#17130F;border:0;box-shadow:none">' +
    '<button class="btn" id="sa-cerrar" style="margin-top:0;background:#17130F;color:#fff;border:0;font-size:26px;font-weight:700;padding:34px 12px;letter-spacing:.3px">Cerrar sesión</button></div>';
  document.body.appendChild(ov);
  const abierto = () => !ov.classList.contains('hide');
  const cerrarDialogo = () => ov.classList.add('hide');
  const preguntar = () => ov.classList.remove('hide');
  ov.onclick = e => { if (e.target === ov) cerrarDialogo(); };   // tocar afuera = quedarme
  $('sa-cerrar').onclick = () => { cerrarDialogo(); $('b-salir').onclick(); };

  // Botón «Salir» arriba, junto a «En línea», cuando ya se entró
  const bs = document.createElement('button');
  bs.id = 'b-salir-top'; bs.className = 'hide'; bs.textContent = 'Salir';
  bs.style.cssText = 'font-size:13px;padding:5px 12px;border-radius:20px;border:1px solid rgba(255,255,255,.4);background:transparent;color:#fff;white-space:nowrap';
  $('red').style.marginLeft = 'auto'; $('red').after(bs);
  bs.onclick = preguntar;
  const verSalir = () => bs.classList.toggle('hide', actual() === 'v-acceso' || actual() === 'v-cargo');
  new MutationObserver(verSalir).observe(document.querySelector('main'), { attributes: true, subtree: true, attributeFilter: ['class'] });
  verSalir();

  guardia();
  window.addEventListener('popstate', () => {
    const v = actual();
    if (v === 'v-acceso' && S.cargo && !abierto()) { S.cargo = null; msg('m-acceso', ''); show('v-acceso'); guardia(); return; }   // del acceso regresa a elegir cargo
    if ((v === 'v-acceso' || v === 'v-cargo') && !abierto()) { history.back(); return; }   // sin sesión: salir normal
    guardia();
    if (abierto()) { cerrarDialogo(); return; }
    if (v === 'v-foto') preguntar();
    else if (v === 'v-est') $('e-atras').click();
    else if (v === 'v-cas') show('v-foto');
    else if (v === 'v-vot') $('vt-atras').click();
    else if (v === 'v-pan') $('b-salir-top').click();
    else if (v === 'v-form') $('b-cancelar').click();
    else if (v === 'v-reg') $('r-atras').click();
    else if (v === 'v-soy') $('soy-atras').click();
    else if (v === 'v-pen') $('pen-atras').click();
  });
})();

// ---------- Representantes de casilla (el coordinador registra el propietario y el suplente de cada casilla de su sección)
let REP = null;
async function cargarRep() {
  $('e-rep').innerHTML = '<p class="aviso">Cargando…</p>'; $('e-repform').classList.add('hide'); $('e-repnueva').classList.remove('hide');
  try { REP = await api('mi_rep_listar'); pintarRep(); }
  catch (e) { $('e-rep').innerHTML = ''; msg('m-cas', e.message, 'bad'); }
}
// v58: la lista de casillas de la sección sale del catálogo de 2024 (REP.catalogo) más las que el coordinador haya agregado a mano
function casillasSec() {
  const reg = (REP && REP.casillas) || [], sec = REP && REP.secciones ? REP.secciones[0] : '', cat = ((REP && REP.catalogo) || {})[sec] || [];
  const L = cat.map(n => reg.find(c => c.casilla === n) || { casilla: n, propietario: null, suplente: null, delCatalogo: true });
  reg.forEach(c => { if (!cat.includes(c.casilla)) L.push(c); });
  return L;
}
function pintarRep() {
  const L = casillasSec(), ok = L.filter(c => c.propietario && c.suplente).length;
  const etq = p => p.estado === 'ACTIVO' ? '<span class="et ok">Aprobado</span>' : '<span class="et pa">Por aprobar</span>';
  const quien = (p, rol) => p ? '<div class="pr"><div><b>' + lindo(p.nombre) + '</b><div class="sub">' + rol + ' · ' + lindo(p.telefono) + '</div></div>' + etq(p) + '</div>' : '<div class="sub" style="color:#C23B2B;margin-top:8px">Falta ' + rol.toLowerCase() + '</div>';
  const hay = L.reduce((n, c) => n + (c.propietario ? 1 : 0) + (c.suplente ? 1 : 0), 0), por = (REP && REP.porCasilla) || 2, nec = L.length * por, fal = Math.max(0, nec - hay);
  $('c-tj').innerHTML = '<div><b>' + L.length + '</b><span>Casillas de tu sección</span></div><div><b>' + por + '</b><span>Representantes por casilla</span></div><div><b>' + nec + '</b><span>Representantes necesarios</span></div>' +
    '<div class="arm' + (nec && !fal ? ' ok' : '') + '"><b>' + hay + ' <small>de ' + nec + '</small></b><span>Estructura armada' + (fal ? ' · faltan ' + fal : '') + '</span></div>';
  $('e-rep').innerHTML = (L.length ? '<h2 style="margin:4px 0 0">Casillas de la sección ' + lindo(REP.secciones[0]) + '</h2><div class="sub cas-comp">Completas: ' + ok + ' de ' + L.length + '</div>' : '<p class="aviso">Tu sección no tiene casillas en la lista de 2024. Usa «+ Agregar casilla».</p>') +
    L.map(c => '<div class="pers"><b>Casilla ' + lindo(c.casilla) + '</b>' + quien(c.propietario, 'Propietario') + quien(c.suplente, 'Suplente') +
      '<div class="acc"><button class="btn ghost" style="min-height:48px" data-rep="' + lindo(c.casilla) + '">' + (c.propietario || c.suplente ? 'Editar' : 'Registrar') + '</button></div></div>').join('');
}
function abrirRepForm(c) {
  $('rp-t').textContent = c ? 'Casilla ' + c.casilla + ' · Sección ' + REP.secciones[0] : 'Agregar casilla · Sección ' + REP.secciones[0];
  $('rp-tipo').value = c ? c.casilla : ''; $('rp-tipo').readOnly = !!c;
  $('rp-tipos').innerHTML = (REP.tipos || []).map(t => '<option value="' + lindo(t) + '">').join('');
  $('rp-pn').value = c && c.propietario ? c.propietario.nombre : ''; $('rp-pt').value = c && c.propietario ? c.propietario.telefono : '';
  $('rp-sn').value = c && c.suplente ? c.suplente.nombre : ''; $('rp-st').value = c && c.suplente ? c.suplente.telefono : '';
  $('rpp-lect').classList.add('hide'); repTab('p');
  msg('m-rep', ''); $('e-repform').classList.remove('hide'); $('e-repnueva').classList.add('hide'); $('rp-tipo').focus();
  $('e-repform').scrollIntoView({ behavior: 'smooth', block: 'center' });
}
$('e-repnueva').onclick = () => abrirRepForm(null);
$('rp-cancelar').onclick = () => { $('e-repform').classList.add('hide'); $('e-repnueva').classList.remove('hide'); };
// Casillas: la credencial del propietario y del suplente se lee igual que la del promotor (la foto no se guarda); si no se puede, se escribe a mano
// Una sola caja de captura para los dos cargos: las pestañas Propietario | Suplente cambian a quién se capturan los datos
let REPQ = 'p';
function repTab(q) {
  REPQ = q; $('rp-tp').classList.toggle('on', q === 'p'); $('rp-ts').classList.toggle('on', q === 's');
  $('rp-bp').classList.toggle('hide', q !== 'p'); $('rp-bs').classList.toggle('hide', q !== 's');
  $('rp-qt').textContent = q === 'p' ? 'Propietario de la casilla' : 'Suplente de la casilla'; $('rpp-lect').classList.add('hide');
}
$('rp-tp').onclick = () => repTab('p'); $('rp-ts').onclick = () => repTab('s');
{
  const p = 'rpp', campoAct = () => REPQ === 'p' ? 'rp-pn' : 'rp-sn';
  $(p + '-cam').onclick = () => $(p + '-f1').click();
  $(p + '-gal').onclick = () => $(p + '-f2').click();
  $(p + '-man').onclick = () => { const n = $(campoAct()); n.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => n.focus(), 350); };
  $(p + '-f1').onchange = $(p + '-f2').onchange = (ev) => {
    const f = ev.target.files[0]; ev.target.value = ''; if (!f) return;
    const campo = campoAct(), img = new Image();
    img.onload = () => { leerCredRep(img, p, campo); };
    img.src = URL.createObjectURL(f);
  };
}
async function leerCredRep(img, p, campo) {
  $(p + '-lect').classList.remove('hide'); $(p + '-pg').style.width = '20%'; $(p + '-ocr').textContent = 'Leyendo la credencial…';
  const c = lienzo(img, 0, 2000); let texto = '';
  if (enLinea()) {
    const b64 = c.toDataURL('image/jpeg', .9).split(',')[1];
    try { texto = (await api('leer', { b64 })).texto || ''; } catch (e) { texto = ''; }
  }
  if (texto.replace(/\s/g, '').length < 30) { $(p + '-ocr').textContent = 'Leyendo con el lector del teléfono…'; texto = await ocrTelefono(c); }
  $(p + '-pg').style.width = '100%';
  if (!texto) { $(p + '-ocr').textContent = 'No se pudo leer. Toma otra foto o escribe el nombre a mano.'; return; }
  const a = analizar(texto);
  if (a.nombre) $(campo).value = a.nombre;
  $(p + '-ocr').textContent = a.nombre ? 'Revisa el nombre y corrige lo que no se haya leído bien.' : 'No se encontró el nombre. Escríbelo a mano.';
}
['rp-pt', 'rp-st'].forEach(id => $(id).oninput = () => { $(id).value = $(id).value.replace(/\D/g, '').slice(0, 10); });
$('e-rep').addEventListener('click', ev => {
  const b = ev.target.closest('button[data-rep]'); if (!b) return;
  abrirRepForm(casillasSec().find(c => c.casilla === b.dataset.rep) || null);
});
$('rp-guardar').onclick = async () => {
  const b = $('rp-guardar'); b.disabled = true; msg('m-rep', 'Guardando… puede tardar unos segundos.', 'warn');
  try {
    REP = await api('mi_rep_guardar', { casilla: { seccion: REP.secciones[0], casilla: $('rp-tipo').value, propietario: $('rp-pn').value, telPropietario: $('rp-pt').value, suplente: $('rp-sn').value, telSuplente: $('rp-st').value } });
    msg('m-rep', ''); pintarRep(); $('e-repform').classList.add('hide'); $('e-repnueva').classList.remove('hide'); msg('m-cas', 'Casilla guardada.', 'ok');
  } catch (e) { msg('m-rep', e.message, 'bad'); }
  b.disabled = false;
};
