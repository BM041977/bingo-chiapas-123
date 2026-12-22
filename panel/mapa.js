'use strict';
/* Mapa de promovidos por sección. Usa las funciones del Panel (api, esc, aviso, NF, sinAcento). */
let MP = null;
const MP_COL = ['#CFC9BD', '#cfe0f3', '#9fc1e6', '#6698d0', '#3568ab', '#1F3F6E'];

// ---------- El mapa se actualiza solo: cada 5 s mira si el municipio tiene algo nuevo (consulta ligera)
let MPV = null, MGEN = 0, MEN = 0, MSEQ = 0, MAPL = 0;   // MGEN: cambia al salir; MEN: consultas en camino; MSEQ/MAPL: orden de las consultas
function pararMapa() { clearTimeout(MPV); MPV = null; MGEN++; }
function seguirMapa() { clearTimeout(MPV); MPV = setTimeout(revisarMapaVivo, ROL === 'admin' ? 1000 : 3000); }   // la siguiente consulta sale sin esperar a que termine la anterior
// Solo se pausa mientras se escribe; un selector que ya quedó elegido no debe frenar la actualización
const mpEscribiendo = () => { const a = document.activeElement; return !!a && $('p-mapa').contains(a) && a.tagName === 'INPUT'; };
async function revisarMapaVivo() {
  const gen = MGEN, yo = MP;
  seguirMapa();
  if (yo && !document.hidden && !mpEscribiendo() && MEN < (ROL === 'admin' ? 3 : 2)) {
    const seq = ++MSEQ; MEN++;
    try {
      // Un solo viaje a Google: se pide la lista y se redibuja solo si cambió
      const x = await api('promovidos_panel', { clave: CLAVE, mun: yo.mun });
      if (gen === MGEN && MP === yo && seq > MAPL && !mpEscribiendo()) {   // una respuesta vieja no pisa a una más nueva
        MAPL = seq;
        if (JSON.stringify(x.promovidos) !== JSON.stringify(yo.todos)) redibujarMapa(x.promovidos);
      }
    } catch (e) {
      if (/clave|intentos/i.test(e.message)) { if (gen === MGEN) pararMapa(); }
    } finally { MEN--; }   // sin señal: se queda lo que hay y se vuelve a intentar
  }
}
function agrupar(geo, gente) {
  const porSec = {}, fuera = [];
  gente.forEach(p => { const s = String(p.s); if (geo[s]) (porSec[s] = porSec[s] || []).push(p); else fuera.push(p); });
  return { porSec, fuera };
}
function ponerPuntos(ine, mun, gente) {
  const caja = document.createElement('div'); $('mp-cuerpo').appendChild(caja); puntosINE(ine, mun.replace(/_/g, ' '), gente, caja);
}
// Vuelve a dibujar con los datos nuevos sin perder lo que la persona estaba viendo
function redibujarMapa(gente) {
  const y = window.scrollY, m = MP, p = PT, q = $('mp-q').value, conFicha = !!$('mp-ficha').innerHTML;
  const info = $('pt-info') ? $('pt-info').innerHTML : '';
  MP = Object.assign({}, m, agrupar(m.geo, gente), { todos: gente });
  PT = null; reporteQuitar(); armarMapa();
  if (m.modo !== 'n') { MP.modo = m.modo; $('mp-modo').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.m === m.modo)); }
  if (conFicha && MP.geo[m.sel]) ficha(m.sel); else pintarColores();
  if (m.vb && $('mp-svg')) ponerVB(m.vb);
  if (q) { $('mp-q').value = q; buscarMapa(); }
  if (m.ine) {
    ponerPuntos(m.ine, m.mun, gente);
    if (p) { ptSeccion(p.sel); PT.vb = p.vb.slice(); ptPintar(); if (info) $('pt-info').innerHTML = info; }
  }
  window.scrollTo(0, y);
}

function mapaReset() { MP = null; PT = null; reporteQuitar(); const el = $('p-mapa'); el.innerHTML = ''; delete el.dataset.listo; }

function vistaMapa() {
  const el = $('p-mapa');
  if (el.dataset.listo) return;
  el.dataset.listo = '1';
  // Mismo encabezado que el Avance: rótulo, nombre grande y selector azul
  el.innerHTML = '<div class="nv-hd"><div><div class="nv-k">Mapa</div><h1>' + (ROL === 'admin' ? 'Municipios de Chiapas' : esc(MUN)) + '</h1><div class="nv-s">Promovidos por sección electoral</div>' +
    (ROL === 'admin' ? '<div class="nv-ver-sel">Ver: <select id="mp-mun" aria-label="Municipio"><option value="">Elige un municipio…</option>' + LISTA.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') + '</select></div>' : '') + '</div>' +
    '<div class="fila" style="flex-wrap:wrap;align-self:flex-start"><button class="btn sm sec" id="mp-act">Actualizar</button><span id="mp-ubicar"></span></div></div><div id="mp-msg"></div><div id="mp-cuerpo"></div>';
  const cargarSel = () => cargarMapa(ROL === 'admin' ? $('mp-mun').value : MUN);
  if (ROL === 'admin') $('mp-mun').onchange = cargarSel;
  $('mp-act').onclick = cargarSel;
  cargarSel();
}

async function cargarMapa(mun) {
  const cuerpo = $('mp-cuerpo'); cuerpo.innerHTML = ''; MP = null; PT = null; reporteQuitar(); aviso($('mp-msg'), '');
  // Solo el administrador: pantalla para poner en el mapa a quienes no tienen punto (pide el código del municipio)
  $('mp-ubicar').innerHTML = ROL === 'admin' && mun ? '<a class="btn sm sec" style="text-decoration:none" target="_blank" rel="noopener" href="../escaner/ubicar.html?m=' + encodeURIComponent(mun.replace(/ /g, '_')) + '">Ubicar en el mapa</a>' : '';
  if (!mun) return;
  const turno = cargarMapa.turno = (cargarMapa.turno || 0) + 1;
  aviso($('mp-msg'), 'Cargando…', 'warn');
  try {
    const archivo = encodeURIComponent(mun.replace(/ /g, '_')) + '.json';
    const [geo, d, ine] = await Promise.all([
      fetch('geo/' + encodeURIComponent(mun.replace(/ /g, '_')) + '.json').then(r => { if (!r.ok) throw new Error('No encontré el mapa de este municipio.'); return r.json(); }),
      api('promovidos_panel', { clave: CLAVE, mun }),
      fetch('ine/' + archivo).then(r => r.ok ? r.json() : null).catch(() => null)   // solo municipios con cartografía INE preparada
    ]);
    if (turno !== cargarMapa.turno || !CLAVE) return;
    MP = Object.assign({ mun, geo, ine, todos: d.promovidos, modo: 'n', sel: '', vb: null }, agrupar(geo, d.promovidos));
    aviso($('mp-msg'), '');
    armarMapa();
    if (ine) ponerPuntos(ine, mun, d.promovidos);
  } catch (e) { if (turno === cargarMapa.turno) aviso($('mp-msg'), e.message, 'bad'); }
}

const mpN = s => (MP.porSec[s] || []).length;
const mpPct = s => MP.geo[s].ln ? mpN(s) * 100 / MP.geo[s].ln : 0;
const mpVal = s => MP.modo === 'n' ? mpN(s) : mpPct(s);
function mpMax() { return Math.max(0, ...Object.keys(MP.geo).map(mpVal)); }
function mpColor(s, mx) { const v = mpVal(s); return v ? MP_COL[Math.max(1, Math.ceil(v / mx * 5))] : MP_COL[0]; }
const mpTxtPct = v => v.toFixed(v && v < 1 ? 2 : 1) + '%';

function armarMapa() {
  const secs = Object.keys(MP.geo).sort((a, b) => a - b);
  const dib = secs.filter(s => MP.geo[s].g.length), sin = secs.filter(s => !MP.geo[s].g.length);
  let h = '';
  h += '<div class="card"><label for="mp-q" style="margin-top:0">Buscar persona (nombre o domicilio) o sección</label><input class="txt" id="mp-q" type="search" autocomplete="off" spellcheck="false"><div id="mp-res"></div></div>';
  h += '<div class="card"><h2>Mapa de secciones electorales</h2><div class="tabs" id="mp-modo"><button data-m="n" class="on">Cantidad</button><button data-m="p">% de lista nominal</button></div>';
  if (dib.length) h += '<div id="mp-svg"></div><div class="mp-pie"><select id="mp-sec" style="max-width:240px"><option value="">Ir a una sección…</option>' + dib.slice().sort((a, b) => a - b).map(x => '<option>' + x + '</option>').join('') + '</select><div id="mp-tot"></div></div><div id="mp-ley" class="mp-ley"></div>';
  if (sin.length) h += '<div class="msg warn">' + NF.format(sin.length) + ' sección(es) aún no tienen dibujo en el mapa: ' + sin.join(', ') + '.</div>';
  const pend = MP.fuera.filter(p => !p.s).length, ajenos = MP.fuera.length - pend;
  if (pend) h += '<div class="msg warn">' + NF.format(pend) + ' promovido(s) con sección pendiente: se ubican en «Ubicar en el mapa». El buscador los encuentra.</div>';
  if (ajenos) h += '<div class="msg warn">' + NF.format(ajenos) + ' promovido(s) tienen una sección que no es de este municipio. Revisa su captura; el buscador los encuentra.</div>';
  h += '</div><div id="mp-ficha"></div>';
  $('mp-cuerpo').innerHTML = h;
  if (dib.length) { dibujarMapa(dib); $('mp-sec').onchange = () => { const v = $('mp-sec').value; if (v) irASeccion(v); else ponerVB(MP.vb0); }; }
  $('mp-modo').querySelectorAll('button').forEach(b => b.onclick = () => { MP.modo = b.dataset.m; $('mp-modo').querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); pintarColores(); });
  $('mp-q').oninput = buscarMapa;
  pintarColores();
}

function dibujarMapa(dib) {
  let x0 = 999, x1 = -999, y0 = 999, y1 = -999;
  dib.forEach(s => MP.geo[s].g.forEach(r => r.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
  const kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), E = 1000 / Math.max((x1 - x0) * kx, y1 - y0);
  const X = x => (x - x0) * kx * E, Y = y => (y1 - y) * E, W = X(x1), H = Y(y0);
  MP.vb0 = [-10, -10, W + 20, H + 20]; MP.centro = {}; MP.caja = {};
  let p = '', t = '';
  dib.forEach(s => {
    let d = '', mayor = null;
    MP.geo[s].g.forEach(r => {
      const q = r.map(([x, y]) => [X(x), Y(y)]); d += 'M' + q.map(a => a[0].toFixed(1) + ' ' + a[1].toFixed(1)).join('L') + 'Z';
      const xs = q.map(a => a[0]), ys = q.map(a => a[1]), c = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      if (!mayor || (c[2] - c[0]) * (c[3] - c[1]) > (mayor[2] - mayor[0]) * (mayor[3] - mayor[1])) mayor = c;
    });
    MP.caja[s] = mayor;
    p += '<path data-s="' + s + '" d="' + d + '" fill-rule="evenodd" stroke="#F3EEE3" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="cursor:pointer"><title></title></path>';
    const cx = ((mayor[0] + mayor[2]) / 2).toFixed(1), cy = ((mayor[1] + mayor[3]) / 2).toFixed(1);
    t += '<g data-rs="' + s + '" data-cx="' + cx + '" data-cy="' + cy + '" style="pointer-events:none"><circle r="21" fill="#fff" stroke="#17130F" stroke-width="1"/><circle r="16.5" fill="none" stroke="#E8E4DC" stroke-width="4.5"/><circle class="mp-an" r="16.5" fill="none" stroke="' + MP_COL[4] + '" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="0 103.7" transform="rotate(-90)"/><text y="3.6" text-anchor="middle" fill="#17130F" font-size="10.5" font-weight="800">' + s + '</text></g>';
    t += '<text data-s="' + s + '" x="' + cx + '" y="' + cy + '" text-anchor="middle" dominant-baseline="middle" style="pointer-events:none;paint-order:stroke;font-weight:700" stroke="#F3EEE3">' + s + '</text>';
  });
  $('mp-svg').innerHTML = '<div class="rs-mbox"><svg width="100%" style="display:block;height:min(70vh,560px);touch-action:none" role="img" aria-label="Mapa de secciones">' + p + t + '</svg><div class="rs-ctl"><button id="mp-mas" aria-label="Acercar">＋</button><button id="mp-menos" aria-label="Alejar">－</button><button id="mp-todo" aria-label="Ver todo el municipio" style="font-size:11px;font-weight:700">Todo</button></div></div>';
  const svg = $('mp-svg').querySelector('svg');
  $('mp-mas').onclick = () => zoom(.6); $('mp-menos').onclick = () => zoom(1 / .6); $('mp-todo').onclick = () => { if ($('mp-sec')) $('mp-sec').value = ''; ponerVB(MP.vb0); };
  ponerVB(MP.vb0);
  let ini = null, movio = false;
  svg.onpointerdown = e => { ini = { x: e.clientX, y: e.clientY, vb: MP.vb.slice(), s: e.target.getAttribute('data-s') }; movio = false; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => {
    if (!ini) return;
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y; if (Math.abs(dx) + Math.abs(dy) > 6) movio = true;
    if (!movio) return;
    const r = svg.getBoundingClientRect(), k = Math.max(ini.vb[2] / r.width, ini.vb[3] / r.height);
    ponerVB([ini.vb[0] - dx * k, ini.vb[1] - dy * k, ini.vb[2], ini.vb[3]]);
  };
  svg.onpointerup = () => { if (ini && !movio && ini.s) ficha(ini.s); ini = null; };
  svg.onpointercancel = () => { ini = null; };
}
function ponerVB(v) {
  MP.vb = v.slice(); const svg = $('mp-svg') && $('mp-svg').querySelector('svg'); if (!svg) return;
  svg.setAttribute('viewBox', v.join(' '));
  const r = svg.getBoundingClientRect(), u = Math.max(v[2] / (r.width || 600), v[3] / (r.height || 500));   // unidades del mapa por pixel
  svg.querySelectorAll('g[data-rs]').forEach(g => {
    const c = MP.caja[g.dataset.rs], ver = true, k = Math.max(.6, Math.min(1, Math.min((c[2] - c[0]), (c[3] - c[1])) / u / 44));
    g.setAttribute('transform', 'translate(' + g.dataset.cx + ' ' + g.dataset.cy + ') scale(' + (u * k) + ')'); g.style.display = ver ? '' : 'none'; g.dataset.ver = ver ? '1' : '';
  });
  svg.querySelectorAll('text[data-s]').forEach(t => {
    const c = MP.caja[t.dataset.s], g = svg.querySelector('g[data-rs="' + t.dataset.s + '"]');
    t.style.fontSize = (11 * u) + 'px'; t.setAttribute('stroke-width', 3 * u);
    t.style.display = !(g && g.dataset.ver) && (c[2] - c[0]) / u > 28 && (c[3] - c[1]) / u > 13 ? '' : 'none';
  });
}
function zoom(f) { const [x, y, w, h] = MP.vb; ponerVB([x + w * (1 - f) / 2, y + h * (1 - f) / 2, w * f, h * f]); }

function pintarColores() {
  const mx = mpMax(), svg = $('mp-svg');
  if (!svg) return;
  svg.querySelectorAll('path').forEach(p => {
    const s = p.dataset.s;
    p.setAttribute('fill', mpColor(s, mx));
    const an = svg.querySelector('g[data-rs="' + s + '"] .mp-an'); if (an) { const f = mx ? mpVal(s) / mx : 0; an.setAttribute('stroke-dasharray', (103.7 * f).toFixed(1) + ' 103.7'); an.setAttribute('stroke-opacity', f > 0 ? 1 : 0); }
    p.setAttribute('stroke', s === MP.sel ? '#17130F' : '#F3EEE3'); p.setAttribute('stroke-width', s === MP.sel ? 3 : 2);
    p.firstChild.textContent = 'Sección ' + s + ': ' + mpN(s) + ' promovidos (' + mpTxtPct(mpPct(s)) + ')';
    if (s === MP.sel) p.parentNode.insertBefore(p, svg.querySelector('g[data-rs],text[data-s]'));
  });
  if (!mx) { $('mp-ley').textContent = 'Todavía no hay promovidos capturados en este municipio.'; $('mp-tot').textContent = ''; return; }
  const f = v => MP.modo === 'n' ? NF.format(Math.floor(v)) : mpTxtPct(v);
  // En cantidades solo se muestran los tonos que pueden aparecer (con pocos promovidos no se repite "hasta 1")
  const rango = i => { if (MP.modo !== 'n') return 'hasta ' + f(mx * i / 5); const a = Math.floor(mx * (i - 1) / 5) + 1, b = Math.floor(mx * i / 5); return b < a ? '' : a === b ? NF.format(a) : NF.format(a) + ' a ' + NF.format(b); };
  const sc = Object.keys(MP.geo).filter(x => MP.geo[x].g.length), sin = sc.filter(x => !mpVal(x)).length;
  const tot = sc.reduce((a, x) => a + mpN(x), 0), con = sc.filter(x => mpN(x) > 0).length;
  $('mp-tot').innerHTML = '<b>' + NF.format(tot) + '</b> ' + (tot === 1 ? 'promovido' : 'promovidos') + ' en <b>' + NF.format(con) + '</b> ' + (con === 1 ? 'sección' : 'secciones');
  const pieza = c => '<i style="background:' + c + '"></i>';
  const anillo = '<svg width="18" height="18" viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="17" fill="#fff" stroke="#17130F" stroke-width="1.5"/><circle cx="20" cy="20" r="12.5" fill="none" stroke="#E8E4DC" stroke-width="5"/><circle cx="20" cy="20" r="12.5" fill="none" stroke="' + MP_COL[4] + '" stroke-width="5" stroke-linecap="round" stroke-dasharray="39 78.5" transform="rotate(-90 20 20)"/></svg>';
  $('mp-ley').innerHTML = '<div class="mp-fila"><span class="mp-t">' + pieza(MP_COL[0]) + 'Sin promovidos <b>' + NF.format(sin) + '</b></span>' +
    '<span class="mp-t"><span class="mp-barra">' + MP_COL.slice(1).map(pieza).join('') + '</span>' + (MP.modo === 'n' ? 'Más oscuro = más promovidos' : 'Más oscuro = más % de la lista nominal') + '</span></div>' +
    '<div class="mp-fila"><span class="mp-t">' + anillo + '<span style="margin-left:6px">Anillo = avance frente a la sección con más promovidos</span></span></div>';
}
function listaPersonas(l, conSeccion) {
  return '<div class="tabla"><table><tr>' + (conSeccion ? '<th>Secc.</th>' : '') + '<th>Nombre y domicilio</th><th>Promotor</th></tr>' +
    l.map(p => '<tr' + (conSeccion ? ' class="click" data-s="' + esc(p.s) + '"' : '') + '>' + (conSeccion ? '<td>' + esc(p.s || 'Pendiente') + '</td>' : '') + '<td>' + esc(p.n) + '<div class="sub">' + esc(p.d) + '</div>' + (p.sc ? '<div class="sub"><b>Sin credencial · poco confiable</b></div>' : '') + '</td><td>' + esc(p.p || '—') + '<div class="sub">' + esc(p.f) + '</div></td></tr>').join('') + '</table></div>';
}
function ficha(s, mover) {
  MP.sel = s;
  const l = (MP.porSec[s] || []).slice().sort((a, b) => a.n.localeCompare(b.n, 'es'));
  $('mp-ficha').innerHTML = '<div class="card"><h2>Sección ' + esc(s) + '</h2><p class="sub">' + NF.format(l.length) + ' promovidos · ' + mpTxtPct(mpPct(s)) + ' de ' + NF.format(MP.geo[s].ln) + ' en lista nominal</p>' +
    (l.length ? listaPersonas(l) : '<p class="sub">Esta sección todavía no tiene promovidos capturados.</p>') + '</div>';
  const c = MP.caja && MP.caja[s];
  if (mover && c) { const w = Math.max((c[2] - c[0]) * 2, 40), h = Math.max((c[3] - c[1]) * 2, 40); ponerVB([(c[0] + c[2]) / 2 - w / 2, (c[1] + c[3]) / 2 - h / 2, w, h]); }
  pintarColores();
}
function irASeccion(s) { ficha(s, true); $('mp-ficha').scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
function buscarMapa() {
  const q = sinAcento($('mp-q').value), el = $('mp-res');
  if (q.length < 3) { el.innerHTML = ''; return; }
  const secs = Object.keys(MP.geo).filter(s => s === q), per = MP.todos.filter(p => sinAcento(p.n + ' ' + p.d).includes(q));
  let h = secs.map(s => '<button class="lnk blk" data-s="' + s + '">Ver sección ' + s + '</button>').join('');
  if (per.length) h += listaPersonas(per.slice(0, 20), true) + (per.length > 20 ? '<p class="nota">Se muestran 20 de ' + NF.format(per.length) + '; escribe más para afinar.</p>' : '');
  el.innerHTML = h || '<p class="sub">Sin resultados.</p>';
  el.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { if (MP.geo[b.dataset.s]) irASeccion(b.dataset.s); });
}
