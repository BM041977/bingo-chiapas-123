/* Ubicar en el mapa: pantalla opcional, con internet, para los promovidos que entraron sin GPS.
   El domicilio se busca en el propio teléfono con la cartografía del INE; no se manda a ningún buscador. */
'use strict';
const $ = (id) => document.getElementById(id);
const S = { mun: '', cod: '', op: '', lista: [], ine: null, geo: null, loc: null, mapa: null, pin: null, per: null };
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
};
async function api(accion, datos) {
  let r;
  try {
    r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(Object.assign({ accion, mun: S.mun, codigo: S.cod }, datos || {})) });
  } catch (e) { throw new Error('Sin conexión. Esta pantalla necesita internet.'); }
  const j = await r.json().catch(() => null);
  if (!j) throw new Error('El servidor no respondió bien. Avisa al coordinador.');
  if (!j.ok) throw new Error(j.error || 'Error');
  return j.data;
}
function msg(el, txt, cls) { $(el).textContent = ''; if (!txt) return; const d = document.createElement('div'); d.className = 'msg ' + cls; d.textContent = txt; $(el).appendChild(d); }
function show(v) { ['v-acceso', 'v-lista', 'v-mapa'].forEach(x => $(x).classList.toggle('hide', x !== v)); window.scrollTo(0, 0); }

// UTM zona 15 norte (WGS84) → latitud y longitud. La cartografía del INE está en metros desde (440000, 1830000).
function aLatLng(p) {
  const a = 6378137, f = 1 / 298.257223563, k0 = .9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const x = p[0] + 440000 - 500000, y = p[1] + 1830000;
  const mu = y / k0 / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const f1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const s = Math.sin(f1), c = Math.cos(f1), t = Math.tan(f1), C = ep2 * c * c, T = t * t;
  const N = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = x / (N * k0);
  const lat = f1 - (N * t / R) * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * ep2 - 3 * C * C) * D ** 6 / 720);
  const lng = (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * ep2 + 24 * T * T) * D ** 5 / 120) / c;
  return [lat * 180 / Math.PI, -93 + lng * 180 / Math.PI];
}

const nombreMun = () => S.mun.replace(/_/g, ' ');
const secTxt = p => p.s ? 'Sección ' + p.s : 'Sección pendiente';
/** Al poner el punto: no se acepta fuera del municipio; a quien no tiene credencial el punto le pone la sección. */
function marcado() {
  const ll = S.pin.getLatLng(), p = S.per;
  S.secPin = '';
  if (!S.ine) { $('b-ok').disabled = false; return; }   // sin cartografía del municipio no se puede comprobar
  const xy = aXY(ll.lat, ll.lng), sec = Object.keys(S.ine.sec).find(k => S.loc.dentro(xy, S.ine.sec[k]));
  $('b-ok').disabled = !sec;
  if (!sec) return msg('m-mapa', 'Este punto está fuera de ' + nombreMun() + '. No se puede guardar.', 'bad');
  if (compañeros(p).some(x => x.sc)) S.secPin = sec;   // el servidor solo la cambia a quien no tiene credencial
  if (!p.sc) return msg('m-mapa', '', '');
  msg('m-mapa', 'Este punto está en la sección ' + sec + '. Anotada: ' + (p.s || 'pendiente') + '. Al confirmar se guarda ' + sec + '.', 'warn');
}

// Dónde centrar el mapa según el domicilio
function centro(per) {
  const s = String(parseInt(per.s, 10));
  if (!per.s && S.ine && per.d) {   // sección pendiente: se muestra la primera donde aparezca el domicilio
    for (const k of Object.keys(S.ine.sec)) { const r = S.loc.buscar(k, per.d); if (r.pts && r.pts[0]) return { ll: aLatLng(r.pts[0]), z: 17, ref: 'Sección pendiente. Punto inicial aproximado: busca la casa.' }; }
  }
  if (S.ine && S.ine.sec[s]) {
    const r = per.d ? S.loc.buscar(s, per.d) : {};
    if (r.pts && r.pts[0]) return { ll: aLatLng(r.pts[0]), z: 18, ref: r.t === 'calle' ? 'Se encontró la calle, no el número.' : 'Punto inicial aproximado por calle y número.' };
    if (S.ine.lab[s]) return { ll: aLatLng(S.ine.lab[s]), z: 16, ref: 'No se encontró el domicilio: se muestra su sección ' + s + '.' };
  }
  const todos = Object.values(S.geo || {}), g = S.geo && S.geo[s] && S.geo[s].g.length ? [S.geo[s]] : todos;
  const pts = g.flatMap(x => x.g.flat());
  if (pts.length) return { ll: [pts.reduce((t, p) => t + p[1], 0) / pts.length, pts.reduce((t, p) => t + p[0], 0) / pts.length], z: g === todos ? 12 : 15, ref: 'No se encontró el domicilio: busca la casa en el mapa.' };
  return { ll: [16.75, -93.12], z: 9, ref: 'No hay mapa de referencia de este municipio.' };
}

async function entrar(auto) {
  S.mun = $('sel-mun').value; S.cod = $('cod').value.trim(); S.op = $('op').value.trim();
  if (!S.mun || !S.cod || !S.op) return auto ? null : msg('m-acceso', 'Elige municipio y escribe el código y tu nombre.', 'bad');
  $('b-entrar').disabled = true; msg('m-acceso', 'Cargando…', 'warn');
  try {
    const d = await api('ubicar_lista');
    LS.set('mun', S.mun); LS.set('cod_' + S.mun, S.cod); LS.set('op', S.op);
    const arch = encodeURIComponent(S.mun) + '.json', traer = u => fetch(u).then(r => r.ok ? r.json() : null).catch(() => null);
    [S.ine, S.geo] = await Promise.all([traer('../panel/ine/' + arch), traer('../panel/geo/' + arch)]);
    S.loc = S.ine ? localizadorINE(S.ine, S.mun.replace(/_/g, ' ')) : null;
    S.lista = d.pendientes; msg('m-acceso', ''); msg('m-lista', ''); show('v-lista'); pintar();
  } catch (e) { msg('m-acceso', e.message, 'bad'); }
  $('b-entrar').disabled = false;
}

function pintar() {
  const q = $('q').value.trim().toUpperCase();
  const l = S.lista.filter(p => !q || (p.n + ' ' + p.d + ' ' + (p.s || 'pendiente')).toUpperCase().includes(q));
  $('t-lista').textContent = 'Sin ubicación: ' + S.lista.length;
  const el = $('lista'); el.textContent = '';
  l.slice(0, 100).forEach(p => {
    const b = document.createElement('button'); b.className = 'persona';
    const n = document.createElement('b'); n.textContent = p.n;
    const d = document.createElement('div'); d.className = 'sub'; d.textContent = secTxt(p) + ' · ' + (p.d || 'sin domicilio') + (p.sc ? ' · Sin credencial' : '');
    b.appendChild(n); b.appendChild(d); b.onclick = () => abrir(p); el.appendChild(b);
  });
  if (l.length > 100) { const d = document.createElement('p'); d.className = 'sub'; d.textContent = 'Se muestran 100 de ' + l.length + '. Usa el buscador.'; el.appendChild(d); }
  if (!l.length) { const d = document.createElement('p'); d.className = 'sub'; d.textContent = S.lista.length ? 'Nada coincide con la búsqueda.' : 'Todos tienen ubicación.'; el.appendChild(d); }
}

const compañeros = p => p.c ? S.lista.filter(x => x.c === p.c) : [p];

function abrir(p) {
  S.per = p; S.secPin = ''; const c = centro(p), n = compañeros(p).length;
  $('p-nom').textContent = p.n; $('p-dom').textContent = secTxt(p) + ' · ' + (p.d || 'sin domicilio') + (p.sc ? ' · Sin credencial' : ''); $('p-ref').textContent = c.ref;
  $('l-casa').classList.toggle('hide', n < 2); $('casa').checked = true; $('t-casa').textContent = 'Aplicar a las ' + n + ' personas de esta casa';
  $('b-ok').disabled = true; msg('m-mapa', ''); show('v-mapa');
  if (!S.mapa) {
    S.mapa = L.map('mapa');
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap · Cartografía INE' }).addTo(S.mapa);
    S.pin = L.marker(c.ll, { draggable: true, icon: L.divIcon({ className: '', html: '<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#c0392b;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 1px 5px #0008"></div>', iconSize: [26, 26], iconAnchor: [13, 31] }) }).addTo(S.mapa);
    S.pin.on('dragend', marcado);   // solo se confirma un punto que la persona haya puesto
    S.mapa.on('click', e => { S.pin.setLatLng(e.latlng); marcado(); });
  }
  S.mapa.invalidateSize(); S.mapa.setView(c.ll, c.z, { animate: false }); S.pin.setLatLng(c.ll);
}

$('b-ok').onclick = async () => {
  const p = S.per, ll = S.pin.getLatLng();
  $('b-ok').disabled = true; $('b-volver').disabled = true; msg('m-mapa', 'Guardando…', 'warn');
  try {
    const r = await api('ubicar_guardar', { punto: { fila: p.fila, s: p.s, n: p.n, lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6), quien: S.op, seccionPin: S.secPin, todos: !$('l-casa').classList.contains('hide') && $('casa').checked } });
    S.lista = S.lista.filter(x => !r.filas.includes(x.fila));
    show('v-lista'); pintar(); msg('m-lista', 'Ubicación guardada (' + r.filas.length + ' persona(s)).', 'ok');
  } catch (e) { msg('m-mapa', e.message, 'bad'); $('b-ok').disabled = false; }
  $('b-volver').disabled = false;
};
$('b-volver').onclick = () => show('v-lista');
$('q').oninput = pintar;
$('b-entrar').onclick = () => entrar(false);

const qs = new URLSearchParams(location.search);
const inicial = qs.get('m') || LS.get('mun', '');
$('sel-mun').innerHTML += MUNICIPIOS.map(m => '<option value="' + m + '">' + m.replace(/_/g, ' ') + '</option>').join('');
$('sel-mun').value = MUNICIPIOS.includes(inicial) ? inicial : '';
$('sel-mun').onchange = () => { $('cod').value = LS.get('cod_' + $('sel-mun').value, ''); };
$('cod').value = LS.get('cod_' + $('sel-mun').value, '');
$('op').value = LS.get('op', '');
if ($('sel-mun').value && $('cod').value && $('op').value) entrar(true);
