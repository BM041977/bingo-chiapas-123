'use strict';
/* Pestaña «Resultados»: lo que mandó cada representante de casilla (ayuntamiento 2027). Solo la ve la administración general y el candidato.
   Lee rep_resultados: { municipio, campos[16], partidos[11], filas:[{seccion, casilla, ln, v[16], total, acta, foto, envio, hora, corrigio, horaCorr}], casillas:[{seccion, casilla}] }
   Corregir (rep_res_corregir) solo lo permite el servidor a Baldemar (administración general). La lista nominal sale de ../escaner/ln2024.json. */
const RS = { mun: '', d: null, ln: null, f: { t: '', sec: '', q: '' }, abierto: '', edita: '' };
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
    el.innerHTML = '<div class="nv-hd"><div><div class="nv-k">Resultados de la votación</div><h1>' + (ROL === 'admin' ? 'Municipios de Chiapas' : esc(MUN)) + '</h1><div class="nv-s">Ayuntamiento 2027 · lo que mandó cada casilla</div>' +
      (ROL === 'admin' ? '<div class="nv-ver-sel">Ver: <select id="rs-mun"><option value="">Elige un municipio…</option>' + LISTA.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') + '</select></div>' : '') + '</div></div>' +
      '<div id="rs-msg"></div><div id="rs-cuerpo"></div>';
    if (ROL === 'admin') $('rs-mun').onchange = () => { rsReset($('rs-mun').value); rsCargar(); };
  }
  rsReset(ROL === 'admin' ? $('rs-mun').value : MUN);
  rsCargar();
}
function rsReset(mun) { Object.assign(RS, { mun, d: null, f: { t: '', sec: '', q: '' }, abierto: '', edita: '' }); $('rs-cuerpo').innerHTML = ''; aviso($('rs-msg'), ''); }
async function rsCargar() {
  const mun = RS.mun; if (!mun) return;
  try {
    if (!RS.ln) { try { RS.ln = await (await fetch('../escaner/ln2024.json?v=1')).json(); } catch (e) { RS.ln = {}; } }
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
  const secs = Array.from(new Set(L.map(x => x.seccion))).sort((a, b) => a - b), N = d.partidos.length + 3, nc = N + 4;
  const cortos = { 'Somos México': 'Somos Mx', 'Movimiento de Esperanza de Chiapas': 'M. Esperanza', 'Conciencia Humana': 'C. Humana', 'Fuerza Chiapaneca': 'F. Chiapaneca', 'Independiente 1': 'Indep. 1', 'Independiente 2': 'Indep. 2', 'Independiente 3': 'Indep. 3' };
  h += '<div class="card tabla"><h2 style="margin:0 0 2px">Votos por partido en cada casilla</h2><div class="sub" style="margin-bottom:10px">El color marca el partido que ganó en esa casilla. Toca una fila para ver la foto del acta.</div><div class="eq-filtros"><div class="tabs" id="rs-fr">' +
    [['', 'Todas (' + L.length + ')'], ['env', 'Enviaron (' + env.length + ')'], ['falta', 'Faltan (' + (L.length - env.length) + ')']].map(v => '<button data-fr="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>' +
    '<select id="rs-fs"><option value="">Todas las secciones</option>' + secs.map(x => '<option value="' + esc(x) + '">Sección ' + esc(x) + '</option>').join('') + '</select>' +
    '<input class="txt" id="rs-fq" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar casilla"><span class="sub" id="rs-fn"></span></div>' +
    '<table class="rs-hm"><tr><th>Secc.</th><th>Casilla</th>' + d.campos.slice(0, N).map(c => '<th class="n"><i style="background:' + (RS_COLOR[c] || '#A39E92') + '"></i>' + esc(cortos[c] || c) + '</th>').join('') + '<th class="n">Nulos</th><th class="n">Total</th></tr>';
  L.forEach(x => {
    const k = rsClave(x.seccion, x.casilla), f = x.f, q = esc(sinAcento(x.seccion + ' ' + x.casilla));
    if (!f) { h += '<tr class="eq-fila fa" data-env="" data-sec="' + esc(x.seccion) + '" data-q="' + q + '"><td><b>' + esc(x.seccion) + '</b></td><td>' + esc(x.casilla) + '</td><td colspan="' + (N + 2) + '"><span class="rol rol-mal">Falta</span></td></tr>'; return; }
    const mx = Math.max.apply(null, f.v.slice(0, N));
    h += '<tr class="eq-fila rs-env" data-k="' + esc(k) + '" data-env="1" data-sec="' + esc(x.seccion) + '" data-q="' + q + '"><td><b>' + esc(x.seccion) + '</b></td><td>' + esc(x.casilla) + (f.corrigio ? '<div class="sub">Corregida</div>' : '') + '</td>' +
      d.campos.slice(0, N).map((c, i) => '<td class="n' + (f.v[i] === mx && mx > 0 ? ' g' : '') + '"' + (f.v[i] === mx && mx > 0 ? ' style="background:' + (RS_COLOR[c] || '#6B6B6B') + '"' : '') + '>' + eqNum(f.v[i]) + '</td>').join('') +
      '<td class="n">' + eqNum(f.v[N]) + '</td><td class="n t">' + eqNum(f.total) + '</td></tr>';
    if (RS.abierto === k) h += '<tr class="rs-det"><td colspan="' + nc + '">' + rsDetalle(x) + '</td></tr>';
  });
  const sum = (i) => L.reduce((a, x) => a + (x.f ? x.f.v[i] : 0), 0);
  h += '<tr class="rs-tt"><td colspan="2"><b>Total</b></td>' + d.campos.slice(0, N).map((c, i) => '<td class="n">' + eqNum(sum(i)) + '</td>').join('') + '<td class="n">' + eqNum(sum(N)) + '</td><td class="n t">' + eqNum(votos) + '</td></tr></table></div>';
  $('rs-cuerpo').innerHTML = h;
  $('rs-cuerpo').querySelectorAll('tr.rs-env').forEach(tr => tr.onclick = () => { RS.abierto = RS.abierto === tr.dataset.k ? '' : tr.dataset.k; RS.edita = ''; rsPintar(); });
  rsDetalleEventos(L); rsFiltros();
}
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
