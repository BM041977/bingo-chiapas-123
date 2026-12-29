'use strict';
/* Pestaña «Resultados»: lo que mandó cada representante de casilla (ayuntamiento 2027). Solo la ve la administración general y el candidato.
   Lee rep_resultados: { municipio, campos[16], partidos[11], filas:[{seccion, casilla, ln, v[16], total, acta, foto, envio, hora, corrigio, horaCorr}], casillas:[{seccion, casilla}] }
   Corregir (rep_res_corregir) solo lo permite el servidor a Baldemar (administración general). La lista nominal sale de ../app/ln2024.json. */
const RS = { mun: '', d: null, ln: null, f: { t: '', sec: '', q: '' }, abierto: '', edita: '', mapa: false, geo: null, geoMun: '', vb: null, vb0: null, selSec: '', sec: null, caja: null, faltan: null };
const RS_COLOR = { 'PAN': '#1F5FA8', 'PRI': '#C23B2B', 'PVEM': '#3A9163', 'PT': '#D4452F', 'MC': '#E08A1E', 'MORENA': '#9E1B1B', 'Somos México': '#6B6B6B', 'Paz': '#4AA3A0',
  'Movimiento de Esperanza de Chiapas': '#8E6BB0', 'Conciencia Humana': '#1B7F8E', 'Fuerza Chiapaneca': '#3E7C8C' };
const RS_CORTO = { 'Somos México': 'Somos México', 'Movimiento de Esperanza de Chiapas': 'M. Esperanza', 'Conciencia Humana': 'C. Humana', 'Fuerza Chiapaneca': 'F. Chiapaneca' };
const rsNk = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const rsPct = (a, b) => b ? Math.round(a * 1000 / b) / 10 : 0;
async function rsApi(accion, datos) { return api(accion, Object.assign({ clave: CLAVE, mun: RS.mun }, datos || {})); }

function vistaResultados() {
  const el = $('p-resultados');
  if (!el.dataset.listo) {
    el.dataset.listo = '1';
    el.innerHTML = '<div class="nv-hd"><div><div class="nv-k">Resultados de la Elección</div><h1>' + (ROL === 'admin' ? 'Municipios de Chiapas' : esc(MUN)) + '</h1><div class="nv-s">Ayuntamiento 2027 · lo que mandó cada casilla</div>' +
      (ROL === 'admin' ? '<div class="nv-ver-sel">Ver: <select id="rs-mun"><option value="">Elige un municipio…</option>' + LISTA.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') + '</select></div>' : '') + '</div></div>' +
      '<div id="rs-msg"></div><div id="rs-cuerpo"></div>';
    if (ROL === 'admin') $('rs-mun').onchange = () => { rsReset($('rs-mun').value); rsCargar(); };
  }
  rsReset(ROL === 'admin' ? $('rs-mun').value : MUN);
  rsCargar();
}
function rsReset(mun) { Object.assign(RS, { mun, d: null, f: { t: '', sec: '', q: '' }, abierto: '', edita: '', mapa: false, geo: null, geoMun: '', vb: null, vb0: null, selSec: '' }); $('rs-cuerpo').innerHTML = ''; aviso($('rs-msg'), ''); }
async function rsCargar() {
  const mun = RS.mun; if (!mun) return;
  try {
    if (!RS.ln) { try { RS.ln = await (await fetch('../app/ln2024.json?v=1')).json(); } catch (e) { RS.ln = {}; } }
    const d = await rsApi('rep_resultados'); if (mun !== RS.mun) return;
    RS.d = d; aviso($('rs-msg'), ''); rsPintar();
  } catch (e) { aviso($('rs-msg'), e.message, 'bad'); }
}
const rsLnDe = (sec, cas) => { const s = ((RS.ln || {})[rsNk(RS.mun)] || {})[String(+sec)] || {}, c = String(cas).trim().toLowerCase(); for (const n in s) if (n.toLowerCase() === c) return s[n]; return 0; };
const rsClave = (sec, cas) => String(+sec) + '|' + String(cas).trim().toLowerCase();

/** Una fila por casilla del catálogo + las que mandaron aunque no estén en el catálogo. */
function rsFilas() {
  const d = RS.d, env = {}; (d.filas || []).forEach(f => { env[rsClave(f.seccion, f.casilla)] = f; });
  const vistas = {}, L = [];
  const poner = (sec, cas) => { const k = rsClave(sec, cas); if (vistas[k]) return; vistas[k] = 1; const f = env[k] || null; L.push({ seccion: String(+sec), casilla: String(cas), f, ln: (f && f.ln) || rsLnDe(sec, cas) }); };
  (d.casillas || []).forEach(c => poner(c.seccion, c.casilla));
  (d.filas || []).forEach(f => poner(f.seccion, f.casilla));
  return L.sort((a, b) => (a.seccion - b.seccion) || (a.casilla < b.casilla ? -1 : a.casilla > b.casilla ? 1 : 0));
}
/** Ganador de una casilla: el partido o independiente con más votos (los nulos y no registrados no cuentan). */
function rsGana(f) {
  const d = RS.d, n = d.partidos.length + 3; let mx = -1, k = -1, emp = false;
  for (let i = 0; i < n; i++) { if (f.v[i] > mx) { mx = f.v[i]; k = i; emp = false; } else if (f.v[i] === mx) emp = true; }
  return mx <= 0 ? null : { n: d.campos[k], v: mx, emp, i: k };
}
const rsPunto = (n, i) => '<i style="display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:6px;background:' + (RS_COLOR[n] || '#A39E92') + '"></i>';

function rsPintar() {
  const d = RS.d; if (!d) return;
  const L = rsFilas(), env = L.filter(x => x.f), lnEnv = env.reduce((a, x) => a + (x.ln || 0), 0), votos = env.reduce((a, x) => a + x.f.total, 0);
  const ac = {}; env.forEach(x => x.f.v.slice(0, d.partidos.length + 3).forEach((v, i) => { ac[d.campos[i]] = (ac[d.campos[i]] || 0) + v; }));
  const lk = Object.keys(ac).sort((a, b) => ac[b] - ac[a])[0], lid = lk && ac[lk] > 0 ? { n: lk, v: ac[lk] } : null;
  const r = L.length ? env.length / L.length : 0, col = !L.length ? '#888888' : r >= .8 ? '#3A9163' : r >= .5 ? '#A8741A' : '#C23B2B';
  let h = '<div class="nv-rings eq-rings" style="margin:10px 0 14px">' +
    nvTarjeta('', 'CASILLAS QUE REPORTARON', eqNum(env.length) + (L.length ? ' / ' + eqNum(L.length) : ''), L.length && env.length < L.length ? 'faltan ' + eqNum(L.length - env.length) : (L.length ? 'todas reportaron' : 'sin casillas'), L.length ? Math.min(100, r * 100) : null, col) +
    nvTarjeta('', 'VOTOS CAPTURADOS', eqNum(votos), env.length ? 'de ' + eqNum(env.length) + (env.length === 1 ? ' casilla' : ' casillas') : 'aún sin resultados', null) +
    nvTarjeta('', 'VA GANANDO', lid ? '<span style="font-size:' + ((RS_CORTO[lid.n] || lid.n).length > 6 ? 22 : 30) + 'px">' + esc(RS_CORTO[lid.n] || lid.n) + '</span>' : '—', lid ? eqNum(lid.v) + ' votos' : 'aún sin resultados', lid ? rsPct(lid.v, votos) : null, null, '', lid ? (RS_COLOR[lid.n] || '#6B6B6B') : '') +
    nvTarjeta('', 'PARTICIPACIÓN', lnEnv ? rsPct(votos, lnEnv) + '%' : '—', lnEnv ? 'de la lista nominal de esas casillas' : 'aún sin datos', lnEnv ? Math.min(100, votos * 100 / lnEnv) : null, null, '', '#A87B53') + '</div>';
  h += '<div class="card" id="rs-mapa"><div class="fila" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><h2 style="margin:0 0 2px">Mapa por sección</h2><div class="sub">Cada sección se pinta con el color del partido que va ganando.</div></div><button class="btn sm' + (RS.mapa ? ' sec' : '') + '" id="rs-vermapa">' + (RS.mapa ? 'Ocultar mapa ▴' : 'Ver mapa ▾') + '</button></div><div id="rs-mapa-in"></div></div>';
  const secs = Array.from(new Set(L.map(x => x.seccion))).sort((a, b) => a - b), N = d.partidos.length + 3, nc = N + 4;
  const cortos = { 'Somos México': 'Somos Mx', 'Movimiento de Esperanza de Chiapas': 'M. Esperanza', 'Conciencia Humana': 'C. Humana', 'Fuerza Chiapaneca': 'F. Chiapaneca', 'Independiente 1': 'Indep. 1', 'Independiente 2': 'Indep. 2', 'Independiente 3': 'Indep. 3' };
  h += '<div class="card tabla"><h2 style="margin:0 0 2px">Votos por partido en cada casilla</h2><div class="sub" style="margin-bottom:10px">El color marca el partido que ganó en esa casilla. Toca una fila para ver la foto del acta.</div><div class="eq-filtros"><div class="tabs" id="rs-fr">' +
    [['', 'Todas (' + L.length + ')'], ['env', 'Enviaron (' + env.length + ')'], ['falta', 'Faltan (' + (L.length - env.length) + ')']].map(v => '<button data-fr="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>' +
    '<select id="rs-fs"><option value="">Todas las secciones</option>' + secs.map(x => '<option value="' + esc(x) + '">Sección ' + esc(x) + '</option>').join('') + '</select>' +
    '<input class="txt" id="rs-fq" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar casilla"><span class="sub" id="rs-fn"></span></div>' +
    '<div class="rs-sc"><table class="rs-hm"><tr><th>Secc.</th><th>Casilla</th>' + d.campos.slice(0, N).map(c => '<th class="n"><i style="background:' + (RS_COLOR[c] || '#A39E92') + '"></i>' + esc(cortos[c] || c) + '</th>').join('') + '<th class="n">Nulos</th><th class="n">Total</th></tr>';
  const sum = (i) => L.reduce((a, x) => a + (x.f ? x.f.v[i] : 0), 0);
  const mxT = Math.max.apply(null, d.campos.slice(0, N).map((c, i) => sum(i)));
  h += '<tr class="rs-tt"><td colspan="2"><b>Total</b></td>' + d.campos.slice(0, N).map((c, i) => '<td class="n' + (sum(i) === mxT && mxT > 0 ? ' g' : '') + '"' + (sum(i) === mxT && mxT > 0 ? ' style="background:' + (RS_COLOR[c] || '#6B6B6B') + '"' : '') + '>' + eqNum(sum(i)) + '</td>').join('') + '<td class="n">' + eqNum(sum(N)) + '</td><td class="n t">' + eqNum(votos) + '</td></tr>';
  L.forEach(x => {
    const k = rsClave(x.seccion, x.casilla), f = x.f, q = esc(sinAcento(x.seccion + ' ' + x.casilla));
    if (!f) { h += '<tr class="eq-fila fa" data-env="" data-sec="' + esc(x.seccion) + '" data-q="' + q + '"><td><b>' + esc(x.seccion) + '</b></td><td>' + esc(rsCorta(x.casilla)) + '</td><td colspan="' + (N + 2) + '"><span class="rol rol-mal">Falta</span></td></tr>'; return; }
    const mx = Math.max.apply(null, f.v.slice(0, N));
    h += '<tr class="eq-fila rs-env" data-k="' + esc(k) + '" data-env="1" data-sec="' + esc(x.seccion) + '" data-q="' + q + '"><td><b>' + esc(x.seccion) + '</b></td><td>' + esc(rsCorta(x.casilla)) + (f.corrigio ? '<div class="sub">Corregida</div>' : '') + '</td>' +
      d.campos.slice(0, N).map((c, i) => '<td class="n' + (f.v[i] === mx && mx > 0 ? ' g' : '') + '"' + (f.v[i] === mx && mx > 0 ? ' style="background:' + (RS_COLOR[c] || '#6B6B6B') + '"' : '') + '>' + eqNum(f.v[i]) + '</td>').join('') +
      '<td class="n">' + eqNum(f.v[N]) + '</td><td class="n t">' + eqNum(f.total) + '</td></tr>';
    if (RS.abierto === k) h += '<tr class="rs-det"><td colspan="' + nc + '">' + rsDetalle(x) + '</td></tr>';
  });
  h += '</table></div></div>';
  $('rs-cuerpo').innerHTML = h;
  rsAjusta();
  $('rs-cuerpo').querySelectorAll('tr.rs-env').forEach(tr => tr.onclick = () => { RS.abierto = RS.abierto === tr.dataset.k ? '' : tr.dataset.k; RS.edita = ''; rsElegir(tr.dataset.sec); rsPintar(); rsVerMapa(); });
  $('rs-cuerpo').querySelectorAll('tr.fa').forEach(tr => { tr.style.cursor = 'pointer'; tr.onclick = () => { rsElegir(tr.dataset.sec); rsPintar(); rsVerMapa(); }; });
  rsDetalleEventos(L); rsFiltros();
  $('rs-vermapa').onclick = () => { RS.mapa = !RS.mapa; rsPintar(); };
  if (RS.mapa) rsMapa(L);
}
/** Al tocar una fila de la tabla se elige esa sección en el mapa y el mapa se acerca a ella. */
function rsElegir(s) {
  RS.selSec = s; const c = RS.caja && RS.caja[s];
  if (c) { const w = Math.max((c[2] - c[0]) * 1.8, 8), h = Math.max((c[3] - c[1]) * 1.8, 8); RS.vb = [(c[0] + c[2]) / 2 - w / 2, (c[1] + c[3]) / 2 - h / 2, w, h]; }
  const sel = $('rs-sec'); if (sel) sel.value = s;
}
function rsVerMapa() { const m = $('rs-mapa-in'); if (RS.mapa && m && m.getBoundingClientRect().top < 0) m.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
function rsDetalle(x) {
  const d = RS.d, f = x.f, ed = RS.edita === rsClave(x.seccion, x.casilla), admin = ROL === 'admin';
  let h = ed ? '<div class="rs-g">' : '';
  if (ed) d.campos.forEach((n, i) => {
    h += '<div class="rs-c"><span>' + (i < d.partidos.length ? rsPunto(n, i) : '') + esc(n) + '</span>' + (ed ? '<input class="txt" data-i="' + i + '" inputmode="numeric" maxlength="5" value="' + f.v[i] + '">' : '<b>' + eqNum(f.v[i]) + '</b>') + '</div>';
  });
  h += (ed ? '</div>' : '') + '<div class="rs-pie"><span>Total <b id="rs-sum">' + eqNum(f.total) + '</b></span><span>Total del acta ' + (ed ? '<input class="txt" id="rs-acta" inputmode="numeric" maxlength="6" value="' + f.acta + '" style="width:90px;display:inline-block">' : '<b>' + eqNum(f.acta) + '</b>') + '</span>' +
    '<span>Envió <b>' + esc(f.envio) + '</b> · ' + esc(f.hora) + '</span>' + (f.corrigio ? '<span>Corregida por <b>' + esc(f.corrigio) + '</b> · ' + esc(f.horaCorr) + '</span>' : '') + '</div><div class="fila" style="gap:8px;margin-top:10px;flex-wrap:wrap">' +
    (f.foto ? '<a class="btn sec sm" href="' + esc(f.foto) + '" target="_blank" rel="noopener">Ver foto del acta</a>' : '') +
    (admin ? (ed ? '<button class="btn sm" id="rs-gua">Guardar corrección</button><button class="btn sec sm" id="rs-can">Cancelar</button>' : '<button class="btn sec sm" id="rs-cor">Corregir</button>') : '') + '</div><div id="rs-dm"></div>';
  return h;
}
function rsDetalleEventos(L) {
  const x = L.find(y => y.f && rsClave(y.seccion, y.casilla) === RS.abierto); if (!x) return;
  const k = RS.abierto, suma = () => [...document.querySelectorAll('.rs-det input[data-i]')].map(i => parseInt(i.value.replace(/\D/g, ''), 10) || 0);
  document.querySelectorAll('.rs-det input[data-i]').forEach(i => i.oninput = () => { i.value = i.value.replace(/\D/g, '').slice(0, 5); $('rs-sum').textContent = eqNum(suma().reduce((a, b) => a + b, 0)); });
  if ($('rs-cor')) $('rs-cor').onclick = () => { RS.edita = k; rsPintar(); };
  if ($('rs-can')) $('rs-can').onclick = () => { RS.edita = ''; rsPintar(); };
  if ($('rs-gua')) $('rs-gua').onclick = async () => {
    const v = suma(), t = v.reduce((a, b) => a + b, 0), a = String($('rs-acta').value).replace(/\D/g, '');
    if (a !== '' && +a !== t) return aviso($('rs-dm'), 'No coincide: los números suman ' + t + ' y el acta dice ' + a + '.', 'bad');
    $('rs-gua').disabled = true; aviso($('rs-dm'), 'Guardando…', 'warn');
    try { RS.d = await rsApi('rep_res_corregir', { seccion: x.seccion, casilla: x.f.casilla, v, acta: a === '' ? '' : +a }); RS.edita = ''; rsPintar(); aviso($('rs-msg'), 'Corrección guardada.', 'ok'); }
    catch (e) { aviso($('rs-dm'), e.message, 'bad'); $('rs-gua').disabled = false; }
  };
}
function rsFiltros() {
  const bar = $('rs-fr'); if (!bar) return;
  const F = RS.f, filas = Array.from(document.querySelectorAll('#rs-cuerpo tr.eq-fila'));
  const aplicar = () => {
    const q = sinAcento(F.q || '').trim(); let n = 0;
    bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.fr === F.t));
    filas.forEach(tr => {
      const ok = (!F.t || (F.t === 'env' ? tr.dataset.env : !tr.dataset.env)) && (!F.sec || tr.dataset.sec === F.sec) && (!q || tr.dataset.q.includes(q));
      tr.hidden = !ok; if (ok) n++;
      const sig = tr.nextElementSibling; if (sig && sig.classList.contains('rs-det')) sig.hidden = !ok;
    });
    $('rs-fn').textContent = (F.t || F.sec || q) ? 'Mostrando ' + n + ' de ' + filas.length : '';
  };
  bar.onclick = e => { const b = e.target.closest('button[data-fr]'); if (b) { F.t = b.dataset.fr; aplicar(); } };
  $('rs-fs').value = F.sec; $('rs-fs').onchange = () => { F.sec = $('rs-fs').value; aplicar(); };
  $('rs-fq').value = F.q; $('rs-fq').oninput = () => { F.q = $('rs-fq').value; aplicar(); };
  aplicar();
}

/** Mapa por sección: cada sección toma el color del partido con más votos entre las casillas que ya mandaron.
    Sólido = ya reportaron todas sus casillas · Rayado = faltan casillas por reportar · Gris = ninguna ha reportado. */
async function rsMapa(L) {
  const caja = $('rs-mapa-in'); if (!caja) return;
  if (RS.geoMun !== RS.mun || !RS.geo) {
    caja.innerHTML = '<div class="sub" style="margin-top:10px">Cargando el mapa…</div>';
    try {
      const mun = RS.mun, x = await fetch('geo/' + encodeURIComponent(mun.replace(/ /g, '_')) + '.json'); if (!x.ok) throw new Error();
      const g = await x.json(); if (mun !== RS.mun) return; RS.geo = g; RS.geoMun = mun; RS.vb = RS.vb0 = null;
    } catch (e) { if (caja.isConnected) caja.innerHTML = '<div class="sub" style="margin-top:10px">No encontré el mapa de este municipio.</div>'; return; }
  }
  if (!caja.isConnected || !RS.mapa) return;
  const d = RS.d, N = d.partidos.length + 3, sec = {};
  L.forEach(x => { const k = String(+x.seccion), z = sec[k] || (sec[k] = { n: 0, env: 0, v: new Array(N).fill(0), tot: 0 }); z.n++; if (x.f) { z.env++; z.tot += x.f.total; for (let i = 0; i < N; i++) z.v[i] += x.f.v[i]; } });
  RS.sec = sec; RS.faltan = {}; L.forEach(x => { if (!x.f) (RS.faltan[String(+x.seccion)] = RS.faltan[String(+x.seccion)] || []).push(x.casilla); });
  const dib = Object.keys(RS.geo).filter(s => RS.geo[s].g.length); if (!dib.length) { caja.innerHTML = ''; return; }
  let x0 = 999, x1 = -999, y0 = 999, y1 = -999;
  dib.forEach(s => RS.geo[s].g.forEach(a => a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
  const kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), E = 1000 / Math.max((x1 - x0) * kx, y1 - y0), X = x => (x - x0) * kx * E, Y = y => (y1 - y) * E;
  RS.vb0 = [-10, -10, X(x1) + 20, Y(y0) + 20]; RS.caja = {};
  let p = '', t = ''; const usados = {}, ganadas = {}; let sinRep = 0, parcial = 0;
  dib.forEach(s => {
    let dd = '', mayor = null;
    RS.geo[s].g.forEach(a => {
      const q = a.map(([x, y]) => [X(x), Y(y)]); dd += 'M' + q.map(v => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L') + 'Z';
      const xs = q.map(v => v[0]), ys = q.map(v => v[1]), c = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      if (!mayor || (c[2] - c[0]) * (c[3] - c[1]) > (mayor[2] - mayor[0]) * (mayor[3] - mayor[1])) mayor = c;
    });
    RS.caja[s] = mayor;
    const z = sec[String(+s)], con = z && z.env > 0; let g = null;
    if (con) { let mx = 0, k = -1; z.v.forEach((v, i) => { if (v > mx) { mx = v; k = i; } }); if (k >= 0) g = { n: d.campos[k], v: mx }; }
    const col = g ? (RS_COLOR[g.n] || '#6B6B6B') : '#CFC9BD', incompleto = con && z.env < z.n;
    if (g) { usados[col] = 1; ganadas[g.n] = (ganadas[g.n] || 0) + 1; } if (!con) sinRep++; else if (incompleto) parcial++;
    const cx = ((mayor[0] + mayor[2]) / 2).toFixed(1), cy = ((mayor[1] + mayor[3]) / 2).toFixed(1), claro = !g;
    p += '<path data-s="' + s + '" d="' + dd + '" fill="' + (incompleto ? 'url(#rs-ray' + col.slice(1) + ')' : col) + '" fill-rule="evenodd" stroke="#F3EEE3" stroke-width="2" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="cursor:pointer"></path>';
    { const f = z ? z.env / z.n : 0; t += '<g data-rs="' + s + '" data-cx="' + cx + '" data-cy="' + cy + '" style="pointer-events:none"><circle r="21" fill="#fff" stroke="#17130F" stroke-width="1"/><circle r="16.5" fill="none" stroke="#E8E4DC" stroke-width="4.5"/>' + (f > 0 ? '<circle r="16.5" fill="none" stroke="' + col + '" stroke-width="4.5" stroke-linecap="' + (f >= 1 ? 'butt' : 'round') + '" stroke-dasharray="' + (103.7 * f).toFixed(1) + ' 103.7" transform="rotate(-90)"/>' : '') + '<text y="3.6" text-anchor="middle" fill="#17130F" font-size="10.5" font-weight="800">' + s + '</text></g>'; }
    t += '<text data-s="' + s + '" x="' + cx + '" y="' + cy + '" text-anchor="middle" fill="' + (claro ? '#17130F' : '#fff') + '" stroke="' + (claro ? 'none' : 'rgba(23,19,15,.55)') + '" style="pointer-events:none;paint-order:stroke;font-weight:700"><tspan x="' + cx + '">' + s + '</tspan>' + '' + '</text>';
  });
  const defs = '<defs>' + Object.keys(usados).map(c => { const h = c.slice(1); return '<pattern id="rs-ray' + h + '" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="' + c + '"/><rect width="3.5" height="9" fill="#fff" fill-opacity=".38"/></pattern>'; }).join('') + '</defs>';
  const orden = d.campos.slice(0, N);
  const chips = Object.keys(ganadas).sort((a, b) => ganadas[b] - ganadas[a] || orden.indexOf(a) - orden.indexOf(b)).map(n => '<span class="rs-chip"><i style="background:' + (RS_COLOR[n] || '#6B6B6B') + '"></i><b>' + esc(RS_CORTO[n] || n) + '</b> ' + ganadas[n] + (ganadas[n] === 1 ? ' sección' : ' secciones') + '</span>').join('') +
    (sinRep ? '<span class="rs-chip"><i style="background:#CFC9BD"></i>Sin reportar <b>' + sinRep + '</b></span>' : '');
  const raya = '<span class="rs-chip rs-chip-n"><svg width="16" height="12" aria-hidden="true"><defs><pattern id="rs-lg" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="6" height="6" fill="#8A8478"/><rect width="2.4" height="6" fill="#fff" fill-opacity=".45"/></pattern></defs><rect width="16" height="12" rx="3" fill="url(#rs-lg)"/></svg>Rayado: faltan casillas por reportar' + (parcial ? ' (' + parcial + ')' : '') + '</span>';
  caja.innerHTML = '<div class="rs-chips">' + chips + '</div>' +
    '<div class="rs-mbox"><svg id="rs-svg" width="100%" role="img" aria-label="Partido que va ganando en cada sección">' + defs + p + t + '</svg>' +
    '<div class="rs-ctl"><button id="rs-mas" aria-label="Acercar">＋</button><button id="rs-menos" aria-label="Alejar">－</button><button id="rs-todo" aria-label="Ver todo el municipio" style="font-size:11px;font-weight:700">Todo</button></div></div>' +
    '<div class="fila" style="gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><select id="rs-sec" style="max-width:240px"><option value="">Ir a una sección…</option>' + dib.slice().sort((a, b) => a - b).map(s => '<option>' + s + '</option>').join('') + '</select>' + raya + '</div>' +
    '<div id="rs-mdet" class="rs-mdet"><span class="sub">Toca una sección del mapa para ver sus votos.</span></div>';
  const svg = $('rs-svg'); rsVB(RS.vb || RS.vb0);
  const zoom = f => { const [x, y, w, h] = RS.vb; rsVB([x + w * (1 - f) / 2, y + h * (1 - f) / 2, w * f, h * f]); };
  $('rs-mas').onclick = () => zoom(.6); $('rs-menos').onclick = () => zoom(1 / .6); $('rs-todo').onclick = () => { $('rs-sec').value = ''; rsVB(RS.vb0); };
  const ir = (sx) => { const c = RS.caja[sx]; if (!c) return rsVB(RS.vb0); const w = Math.max((c[2] - c[0]) * 1.8, 8), h = Math.max((c[3] - c[1]) * 1.8, 8); rsVB([(c[0] + c[2]) / 2 - w / 2, (c[1] + c[3]) / 2 - h / 2, w, h]); };
  $('rs-sec').onchange = () => { const v = $('rs-sec').value; ir(v); if (v) rsSecDet(v); };
  let ini = null;
  svg.onpointerdown = e => { ini = { x: e.clientX, y: e.clientY, vb: RS.vb.slice(), k: 1 / svg.getScreenCTM().a, mov: 0 }; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => { if (!ini) return; ini.mov = Math.max(ini.mov, Math.abs(e.clientX - ini.x) + Math.abs(e.clientY - ini.y)); if (ini.mov > 5) rsVB([ini.vb[0] - (e.clientX - ini.x) * ini.k, ini.vb[1] - (e.clientY - ini.y) * ini.k, ini.vb[2], ini.vb[3]]); };
  svg.onpointerup = e => { const toque = ini && ini.mov <= 5; ini = null; if (!toque) return; const el = document.elementFromPoint(e.clientX, e.clientY), pa = el && el.closest ? el.closest('path[data-s]') : null; if (pa) rsSecDet(pa.dataset.s); };
  svg.onpointercancel = () => { ini = null; };
  if (RS.selSec) { if ($('rs-sec')) $('rs-sec').value = RS.selSec; rsSecDet(RS.selSec); }
}
/** Detalle de la sección tocada: los 3 partidos con más votos y cuántas casillas ya reportaron. */
function rsSecDet(s) {
  const z = (RS.sec || {})[String(+s)], box = $('rs-mdet'); if (!box) return; RS.selSec = s;
  document.querySelectorAll('#rs-svg path[data-s]').forEach(pa => { const on = pa.dataset.s === s; pa.setAttribute('stroke', on ? '#17130F' : '#F3EEE3'); pa.setAttribute('stroke-width', on ? 3 : 2); if (on) pa.parentNode.appendChild(pa); });
  document.querySelectorAll('#rs-svg g[data-rs], #rs-svg text[data-s]').forEach(tx => tx.parentNode.appendChild(tx));
  if (!z) { box.innerHTML = '<b>Sección ' + esc(s) + '</b><div class="sub">No tiene casillas en el catálogo.</div>'; return; }
  const d = RS.d, N = d.partidos.length + 3, lista = z.v.slice(0, N).map((v, i) => ({ n: d.campos[i], v })).filter(o => o.v > 0).sort((a, b) => b.v - a.v).slice(0, 3);
  const ntot = z.v.slice(0, N + 1).reduce((a, b) => a + b, 0), falta = (RS.faltan || {})[String(+s)] || [];
  box.innerHTML = '<div class="fila" style="justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><div><b style="font-size:16px">Sección ' + esc(s) + '</b><div class="sub">' + z.env + ' de ' + z.n + (z.n === 1 ? ' casilla' : ' casillas') + (falta.length ? ' · falta ' + falta.map(esc).join(', ') : '') + (z.env ? ' · ' + eqNum(ntot) + ' votos' : '') + '</div></div><button class="btn sec sm" id="rs-vercas">Ver sus casillas ↓</button></div>' +
    (lista.length ? '<div class="rs-bars">' + lista.map((o, k) => '<div class="rs-bar' + (k === 0 ? ' g1' : '') + '"><span>' + rsPunto(o.n) + esc(RS_CORTO[o.n] || o.n) + '' + '</span><div><u style="width:' + Math.max(3, rsPct(o.v, ntot)) + '%;background:' + (RS_COLOR[o.n] || '#6B6B6B') + '"></u></div><b>' + eqNum(o.v) + '</b><em>' + rsPct(o.v, ntot) + '%</em></div>').join('') + '</div>' : '<div class="sub" style="margin-top:6px">Aún no hay votos capturados en esta sección.</div>') +
    '';
  $('rs-vercas').onclick = () => { RS.f.sec = String(+s); const sel = $('rs-fs'); if (sel) { sel.value = RS.f.sec; sel.dispatchEvent(new Event('change')); sel.scrollIntoView({ behavior: 'smooth', block: 'center' }); } };
}
function rsVB(v) {
  const svg = $('rs-svg'); if (!svg) return;
  RS.vb = v.slice(); svg.setAttribute('viewBox', v.join(' '));
  const r = svg.getBoundingClientRect(), u = Math.max(v[2] / (r.width || 600), v[3] / (r.height || 500));
  svg.querySelectorAll('g[data-rs]').forEach(g => {   // anillo en todas las secciones; más chico en las pequeñas para no taparlas (igual que la pantalla Mapa)
    const c = RS.caja[g.dataset.rs], k = Math.max(.6, Math.min(1, Math.min((c[2] - c[0]), (c[3] - c[1])) / u / 44));
    g.setAttribute('transform', 'translate(' + g.dataset.cx + ' ' + g.dataset.cy + ') scale(' + (u * k) + ')'); g.style.display = '';
  });
  svg.querySelectorAll('text[data-s]').forEach(t => { t.style.display = 'none'; });   // el número va dentro del anillo
}

/** Dentro de la App con el teléfono girado: la tabla se achica para caber completa (se puede ampliar con los dedos). En vertical se desliza con Secc. y Casilla fijas. */
const rsCorta = (c) => String(c == null ? '' : c).replace(/Extraordinaria/g, 'Ext.');
function rsAjusta() {
  const sc = document.querySelector('.rs-sc'), t = sc && sc.firstElementChild; if (!t) return;
  t.style.zoom = ''; if (typeof EMB === 'undefined' || !EMB) return;
  const w = t.offsetWidth, a = sc.clientWidth; if (a >= 520 && w > a) t.style.zoom = String(Math.floor(a / w * 100) / 100);
}
window.addEventListener('resize', () => { clearTimeout(window._rsz); window._rsz = setTimeout(rsAjusta, 150); });
