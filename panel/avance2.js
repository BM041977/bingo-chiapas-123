'use strict';
/* Avance nuevo (diseño aprobado 21 dic 2026): anillos, gráfica por semana y por día, selector de sección,
   casillas, atender hoy, captura, por sección, por promotor y representantes.
   Todo sale de lo que ya devuelve el servidor (resumen del municipio) y de rep_listar (representantes). */
const NV = { rep: null, repMun: '', repT: 0, repCargando: false };
const nvF = x => (Math.round(x * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 0, maximumFractionDigits: 1 });
const nvSem = (p) => p >= 80 ? 'var(--ok)' : p >= 50 ? '#E6B23A' : 'var(--bad)';
const nvCol = (p) => p == null ? 'var(--mut)' : p >= 100 ? 'var(--ok)' : p >= 70 ? 'var(--warn)' : 'var(--bad)';
const nvPc = p => (p > 0 && p < 1) ? '<1%' : Math.round(p) + '%';
const nvLleg = p => p < 1 ? 'llegas a menos de 1 %' : 'llegas al ' + Math.round(p) + ' %';
function nvUlt(porDia, t0) {
  const k = Object.keys(porDia || {}).filter(x => porDia[x] > 0).sort(); if (!k.length) return null;
  const dd = Math.round((t0 - dUTC(k[k.length - 1])) / 86400000);
  return dd <= 0 ? 'hoy' : dd === 1 ? 'ayer' : 'hace ' + dd + ' días';
}
const nvPorSem = (falta, sem) => falta <= 0 ? 0 : Math.ceil(falta / Math.max(sem, 1));

function nvAnillo(pct, color) {
  if (pct === null) return '<svg viewBox="0 0 120 120" class="nv-r" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#E8E4DC" stroke-width="14"/><circle cx="60" cy="60" r="50" fill="none" stroke="#D9C3AA" stroke-width="14"/></svg>';
  const p = Math.max(0, Math.min(100, Math.round(pct || 0)));
  return '<svg viewBox="0 0 120 120" class="nv-r" aria-hidden="true"><circle cx="60" cy="60" r="50" fill="none" stroke="#E8E4DC" stroke-width="14"/><circle cx="60" cy="60" r="50" fill="none" stroke="' + color + '" stroke-width="14" stroke-linecap="round" stroke-dasharray="' + (314.2 * p / 100).toFixed(1) + ' 314.2" transform="rotate(-90 60 60)"/><text x="60" y="68" text-anchor="middle" font-size="24" font-weight="800" fill="#17130F">' + (p === 0 && pct > 0 ? '&lt;1' : p) + '%</text></svg>';
}
function nvTarjeta(ir, titulo, grande, sub, pct, color, id, fijo) {
  return '<div class="nv-card nv-ring"' + (ir ? ' data-ir="' + ir + '"' : ' style="cursor:default;padding-bottom:20px"') + (id ? ' id="' + id + '"' : '') + '>' + nvAnillo(pct, fijo || (pct === null ? '' : nvSem(pct))) + '<div class="nv-tx"><div class="nv-lb">' + titulo + '</div><div class="nv-big">' + grande + '</div><div class="nv-sb">' + sub + '</div></div>' + (ir ? '<span class="nv-ver">' + (ir === 'casillas' ? 'Ver casillas' : ir === 'mapa' ? 'Ver promovidos' : 'Ver estructura') + ' ›</span>' : '') + '</div>';
}
function nvCab(titulo, extra) { return '<div class="nv-mh"><h2>' + titulo + '</h2><div class="nv-rt">' + (extra || '') + '</div></div>'; }
function nvOrd(k) { const o = (VISTA['nvOrd' + k] || 'asc'); return '<div class="nv-seg" data-k="' + k + '"><button data-ord="asc"' + (o === 'asc' ? ' class="on"' : '') + '>↑ Menor a mayor</button><button data-ord="desc"' + (o === 'desc' ? ' class="on"' : '') + '>↓ Mayor a menor</button></div>'; }

// ---------- representantes (se piden aparte y se guardan 60 s; Avance se repinta cada pocos segundos)
function nvPedirRep(r) {
  const mun = String(r.nombre || '').replace(/ /g, '_');
  if (!mun || NV.repCargando) return;
  if (NV.repMun === mun && NV.rep && Date.now() - NV.repT < 60000) return;
  NV.repCargando = true;
  api('rep_listar', { clave: CLAVE, mun: (ROL === 'admin' ? (VISTA.mun || mun) : MUN) })
    .then(d => { NV.rep = d; NV.repMun = mun; NV.repT = Date.now(); })
    .catch(() => { NV.repT = Date.now(); })
    .finally(() => { NV.repCargando = false; const el = document.getElementById('v-tab'); if (el && document.getElementById('nv-raiz')) nvLlenarRep(el); });
}
function nvRepDe(S) {
  const d = NV.rep; if (!d) return null;
  const cas = (d.casillas || []).filter(c => !S || String(c.seccion) === String(S));
  const por = d.porCasilla || 2;
  const ambos = cas.filter(c => c.propietario && c.suplente).length, soloP = cas.filter(c => c.propietario && !c.suplente).length, sin = cas.filter(c => !c.propietario).length;
  const reg = cas.reduce((n, c) => n + (c.propietario ? 1 : 0) + (c.suplente ? 1 : 0), 0);
  const casTot = S ? cas.length : (d.casillasMunicipio || cas.length);
  return { cas, por, ambos, soloP, sin, reg, casTot, total: casTot * por, sinRegistrar: Math.max(0, casTot - cas.length) };
}

function nvLlenarRep(el) {
  const S = VISTA.nvSec || '', R = nvRepDe(S), q = (s) => el.querySelector(s);
  if (!R) return;
  const sem = Math.max(0, Math.ceil((dUTC(DATA.diaD) - dUTC(hoyISO())) / 86400000)) / 7;
  const t = q('#nv-ring-rep');
  if (t) {
    const pct = R.total ? R.reg * 100 / R.total : 0;
    t.querySelector('.nv-big').textContent = NF.format(R.reg) + ' / ' + NF.format(R.total);
    t.querySelector('.nv-sb').innerHTML = !R.total ? 'sin casillas registradas' : 'faltan ' + NF.format(Math.max(0, R.total - R.reg)) + ' · <b>' + (R.total - R.reg > 0 ? (nvPorSem(R.total - R.reg, sem) || 1) + ' por semana' : 'meta cumplida') + '</b>';
    t.querySelector('svg').outerHTML = nvAnillo(pct, nvSem(pct));
  }
  const a = q('#nv-al-rep');
  if (a) {
    const sinC = R.sin + R.sinRegistrar, items = [];
    if (sinC > 0) items.push(['var(--bad)', NF.format(sinC) + (sinC === 1 ? ' casilla sin representante' : ' casillas sin representante'), R.sinRegistrar && !S ? NF.format(R.sinRegistrar) + ' aún sin registrar y ' + NF.format(R.sin) + ' sin propietario' : (S ? R.cas.filter(c => !c.propietario).map(c => esc(c.casilla)).slice(0, 3).join(', ') : 'Revisa Representantes de Casilla'), 'casillas']);
    a.innerHTML = items.map(x => '<div class="nv-al" data-ir="' + x[3] + '"><i style="background:' + x[0] + '"></i><div><b>' + x[1] + '</b><span>' + x[2] + '</span></div></div>').join('');
  }
  const b = q('#nv-rep-cuerpo');
  if (b && !R.casTot) {
    // sin casillas: no se repite el aviso en dos recuadros; queda solo el de «Casillas de la sección» (o una línea si se ve todo el municipio)
    const cd = b.closest('.nv-card');
    if (S && cd) cd.style.display = 'none'; else b.innerHTML = '<p class="sub">Aún no hay casillas registradas.</p>';
  } else if (b) {
    const tot = Math.max(1, R.casTot), w = n => (n * 100 / tot).toFixed(2) + '%';
    const faltan = R.sin + R.sinRegistrar;
    b.innerHTML = '<div class="nv-cob"><div class="nv-seg3"><div style="width:' + w(R.ambos) + ';background:var(--ok)">' + (R.ambos ? NF.format(R.ambos) : '') + '</div><div style="width:' + w(R.soloP) + ';background:#E6B23A;color:#2b1f00">' + (R.soloP ? NF.format(R.soloP) : '') + '</div><div style="width:' + w(faltan) + ';background:var(--bad)">' + (faltan ? NF.format(faltan) : '') + '</div></div>' +
      '<div class="nv-leg"><span><i style="background:var(--ok)"></i>Con propietario y suplente</span><span><i style="background:#E6B23A"></i>Solo propietario</span><span><i style="background:var(--bad)"></i>Sin representante</span></div>' +
      '<div class="nv-fr"><b>' + NF.format(R.ambos + R.soloP) + ' de ' + NF.format(R.casTot) + '</b> casillas ya tienen propietario · <b>' + NF.format(R.ambos) + '</b> también tienen suplente</div></div>';
  }
  const m = q('#nv-casillas');
  if (m) {
    m.innerHTML = R.cas.length ? R.cas.slice().sort((x, y) => String(x.casilla).localeCompare(String(y.casilla), 'es', { numeric: true })).map(c => {
      const ok = c.propietario && c.suplente, med = c.propietario && !c.suplente, bg = ok ? 'var(--ok);color:#fff' : med ? '#E6B23A;color:#2b1f00' : 'var(--bad);color:#fff';
      return '<div class="nv-cas" data-ir="casillas" style="background:' + bg + '"><b>' + esc(c.casilla) + '</b><span>Prop.: ' + (c.propietario ? esc(c.propietario.nombre) : 'Sin propietario') + '</span><span>Supl.: ' + (c.suplente ? esc(c.suplente.nombre) : '—') + '</span></div>';
    }).join('') : '<p class="sub">Esta sección aún no tiene casillas registradas.</p>';
  }
  el.querySelectorAll('.nv-cp').forEach(td => {
    const x = nvRepDe(td.dataset.s), n = x ? x.cas.length : 0;
    td.innerHTML = n ? NF.format(x.ambos) + ' / ' + NF.format(n) + nvBarra(x.ambos, n) : '—';
  });
}

// ---------- gráfica por semana
function nvSemanas(porDia, hoy) {
  const ks = Object.keys(porDia).sort(); if (!ks.length) return [];
  const w0 = lunes(ks[0]), w1 = lunes(hoy), out = [];
  for (let w = w0; w <= w1; w += 7 * 86400000) {
    const dias = []; let n = 0;
    for (let i = 0; i < 7; i++) { const v = porDia[iso(w + i * 86400000)] || 0; dias.push(v); n += v; }
    out.push({ w, n, dias });
  }
  return out.slice(-12);
}

function nvGrafica(porDia, falta, sem, hoy, t0, S) {
  // semanas
  const semanas = nvSemanas(porDia, hoy), necSem = nvPorSem(falta, sem) || 0, ult4 = semanas.slice(-4), ritSem = ult4.length ? Math.round(ult4.reduce((a, x) => a + x.n, 0) / ult4.length) : 0;
  let sel = semanas.find(x => x.w === VISTA.nvSem) || semanas[semanas.length - 1];
  let h = '';
  h += '<div class="nv-card nv-bl" id="nv-semana">' + nvCab('Promovidos registrados por semana', '') +
    '<div class="nv-sub">' + (falta > 0 ? 'Faltan <b>' + NF.format(falta) + '</b> promovidos: necesitas <b>' + NF.format(necSem) + ' por semana</b>. ' + (!semanas.length ? 'Aún no hay capturas con fecha' + (S ? ' en esta sección' : '') + '.' : '') + (semanas.length >= 2 ? 'Las últimas ' + ult4.length + ' semanas van en <b style="color:' + (ritSem >= necSem ? 'var(--ok)' : 'var(--bad)') + '">' + NF.format(ritSem) + ' por semana</b>. Toca una semana para ver sus días.' : '') + (semanas.length >= 2 ? ' Esta semana llevas <b>' + NF.format(semanas[semanas.length - 1].n) + '</b>; la semana pasada fueron <b>' + NF.format(semanas[semanas.length - 2].n) + '</b>.' : '') : 'La meta ya está cubierta.') + '</div>';
  if (semanas.length) {
    const mxB = Math.max(...semanas.map(x => x.n), 1), lejos = necSem > 5 * mxB, mx = lejos ? mxB : Math.max(necSem, mxB), H = 150;
    h += '<div class="nv-grafica"><div class="nv-barras">' + semanas.map(x => '<div class="nv-b' + (sel && x.w === sel.w ? ' sel' : '') + '" data-sem="' + x.w + '"><span class="v">' + NF.format(x.n) + '</span><i style="height:' + Math.max(2, Math.round(x.n / mx * H)) + 'px;background:' + (necSem && x.n < necSem ? 'var(--bad)' : 'var(--ok)') + '"></i><span class="e">' + etSem(x.w) + '</span></div>').join('') + '</div>' +
      (necSem && !lejos ? '<div class="nv-necesario" style="bottom:' + (Math.round(necSem / mx * H) + 26) + 'px"><span>Necesario: ' + NF.format(necSem) + ' por semana</span></div>' : '') + '</div>' +
      '<div class="nv-leg"><span><i style="background:var(--ok)"></i>Semana que cumple</span><span><i style="background:var(--bad)"></i>Semana por debajo de lo necesario</span></div>';
    if (sel) {
      const DN = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'], mxd = Math.max(1, ...sel.dias), mejor = sel.dias.indexOf(Math.max(...sel.dias));
      const ceros = DN.filter((x, i) => !sel.dias[i] && dUTC(iso(sel.w + i * 86400000)) <= t0);
      h += '<div class="nv-dia"><div class="nv-dh"><b>SEMANA DEL ' + etSem(sel.w).toUpperCase() + ' · POR DÍA</b><span>' + (sel.n ? 'Día que más capturaron: <b style="color:var(--ok)">' + DN[mejor] + ' (' + NF.format(sel.dias[mejor]) + ')</b>' : 'Sin capturas esta semana') + (ceros.length && sel.n ? ' · Sin capturas: <b style="color:var(--bad)">' + ceros.join(', ') + '</b>' : '') + '</span></div><div class="nv-dbar">' +
        sel.dias.map((v, i) => '<div><span class="v">' + NF.format(v) + '</span><i style="height:' + Math.max(3, Math.round(v / mxd * 80)) + 'px;background:' + (v && i === mejor ? 'var(--ok)' : '#B5D9C3') + '"></i><span class="e">' + DN[i] + '</span></div>').join('') + '</div></div>';
    }
  }
  h += '</div>';

  return h;
}

const nvBarra = (a, b) => b ? '<i class="nv-bar"><i style="width:' + Math.min(100, Math.max(a ? 4 : 0, a * 100 / b)) + '%"></i></i>' : '';
function nvTablero(r, d) {
  const hoy = hoyISO(), tD = dUTC(d.diaD), t0 = dUTC(hoy), diasF = Math.max(0, Math.ceil((tD - t0) / 86400000)), sem = diasF / 7;
  const lista = armarPromotores(r), gente = r.gente || [], ref = r.ref || 0, ms = r.metasSec || {};
  const secsO = {}; Object.keys(ms).forEach(s => secsO[s] = 1); gente.forEach(g => { if (g.seccion) secsO[g.seccion] = 1; });
  const secs = Object.keys(secsO).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  let S = VISTA.nvSec || ''; if (S && !secsO[S]) S = VISTA.nvSec = '';
  const de = p => !S || p.seccion === S;
  const miLista = lista.filter(de);
  const porDia = S ? miLista.reduce((a, p) => { Object.keys(p.porDia || {}).forEach(k => a[k] = (a[k] || 0) + p.porDia[k]); return a; }, {}) : (r.porDia || {});
  const meta = S ? (ms[S] || 0) : r.meta, total = S ? ((r.porSeccion || {})[S] || 0) : r.total, falta = Math.max(0, meta - total);
  const coordDe = s => { const c = gente.find(g => g.seccion === s && g.rol === 'COORDINADOR'); return c ? c.nombre : ''; };
  const ritmo = suma(porDia, restaDias(hoy, 6)) / 7, proy = meta ? (total + ritmo * diasF) * 100 / meta : null;
  const act = gente.filter(g => !S || g.seccion === S).length;
  const ps = r.promSec || {}, necDe = s => ps[s] || (ms[s] && ref ? Math.ceil(ms[s] / ref) : 0);
  const nec = S ? necDe(S) : secs.reduce((a, s) => a + necDe(s), 0);
  const hayEq = gente.length > 0 && ref > 0;
  const upd = r.actualizado ? new Date(r.actualizado).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short' }) : '';

  let h = '<div id="nv-raiz" class="nv">';

  // encabezado
  const nom = s => 'Sección ' + s + (coordDe(s) ? ' · ' + coordDe(s) : ' · sin coordinador');
  h += '<div class="nv-hd"><div><div class="nv-k">Avance de Promoción</div><h1>' + esc(r.nombre) + '</h1><div class="nv-s">Datos al ' + esc(upd) + ' · ' + NF.format(r.casillas) + ' casillas' + (secs.length ? ' · ' + secs.length + ' secciones' : '') + ' · Última captura: ' + (nvUlt(porDia, t0) || 'aún no hay') + '</div>' +
    (secs.length ? '<div class="nv-ver-sel">Ver: <select id="nv-sel">' + '<option value="">Todas las secciones (' + secs.length + ')</option>' + secs.map(s => '<option value="' + esc(s) + '"' + (s === S ? ' selected' : '') + '>' + esc(nom(s)) + '</option>').join('') + '</select></div>' : '') + '</div>' +
    '<div class="nv-dias"><b>' + NF.format(diasF) + '</b> días para la elección · ' + d.diaD.split('-').reverse().join('/') + '</div></div>';

  // anillos
  const col = nvCol(proy);
  h += '<div class="nv-rings">' +
    nvTarjeta('equipo', 'META', NF.format(meta), (S ? 'meta de la sección' : r.metaReal ? 'la pone el candidato' : 'meta supuesta') + (proy != null && total ? ' · ' + nvLleg(proy) : ''), proy == null || !total ? null : proy, proy == null || !total ? 'var(--gold)' : nvCol(proy)) +
    nvTarjeta('equipo', 'PROMOTORES', hayEq ? NF.format(act) + ' / ' + NF.format(nec) : NF.format(act), hayEq ? (nec > act ? 'faltan ' + NF.format(nec - act) + ' · <b>' + (nvPorSem(nec - act, sem) || 1) + ' por semana</b>' : 'estructura completa') : 'sin estructura registrada', nec ? act * 100 / nec : 0, nec && act >= nec ? 'var(--ok)' : 'var(--ok)') +
    nvTarjeta('mapa', 'PROMOVIDOS', NF.format(total), meta ? (falta ? 'faltan ' + NF.format(falta) + ' · <b>' + NF.format(nvPorSem(falta, sem)) + ' por semana</b>' : 'meta cumplida') : 'sin meta', meta ? total * 100 / meta : 0, meta && total >= meta ? 'var(--ok)' : 'var(--ok)') +
    nvTarjeta('casillas', 'REPRESENTANTES', '…', 'cargando…', 0, 'var(--ok)', 'nv-ring-rep') + '</div>' + (!total && !act ? '<p class="sub" style="margin:8px 2px 0">Aún no hay registros en ' + (S ? 'esta sección' : 'este municipio') + '.</p>' : '');

  h += nvGrafica(porDia, falta, sem, hoy, t0, S);

  // sección: mosaico (todas) o casillas (una sección)  +  atender hoy
  const filas = secs.map(s => { const m = ms[s] || 0, c = (r.porSeccion || {})[s] || 0, mi = lista.filter(p => p.seccion === s), u = mi.reduce((a, p) => a + suma(p.porDia || {}, restaDias(hoy, 6)), 0), a = mi.reduce((x, p) => x + suma(p.porDia || {}, restaDias(hoy, 13)), 0) - u, eq = gente.filter(g => g.seccion === s), n = necDe(s);
    const rit = u / 7, py = m ? (c + rit * diasF) * 100 / m : null; return { s, m, c, pct: m ? c * 100 / m : 0, u, a, act: eq.length, nec: n, coord: coordDe(s), py, falta: Math.max(0, m - c) }; });
  const fCol = f => f.pct >= 80 ? 'var(--ok)' : f.pct >= 50 ? '#E6B23A;color:#2b1f00' : 'var(--bad)';
  h += '<div class="nv-mid">';
  if (!S) {
    const orden = filas.filter(f => f.m).sort((a, b) => a.pct - b.pct);
    h += '<div class="nv-card nv-bl">' + nvCab('Avance por sección', '<div class="nv-leg"><span><i style="background:var(--bad)"></i>Atrasada</span><span><i style="background:#E6B23A"></i>Justa</span><span><i style="background:var(--ok)"></i>Bien</span></div>') + '<div class="nv-sub">Cada cuadro es una sección y muestra su % de la meta. Toca uno para ver solo esa sección</div><div class="nv-mosaico">' +
      (orden.map(f => '<div class="nv-t" data-sec="' + esc(f.s) + '" style="background:' + fCol(f) + '"><span>' + esc(f.s) + '</span><b>' + nvPc(f.pct) + '</b></div>').join('') || '<p class="sub">Todavía no hay metas por sección. Se reparten en Estructura de Promoción.</p>') + '</div></div>';
  } else {
    h += '<div class="nv-card nv-bl">' + nvCab('Casillas de la sección ' + esc(S)) + '<div class="nv-sub">Cada cuadro es una casilla. Toca una para ver a sus representantes</div><div class="nv-casillas" id="nv-casillas"><p class="sub">Cargando…</p></div></div>';
  }
  // atender hoy
  const av = [];
  const ant = (f) => f.a >= 5 && f.u < f.a * 0.7;
  filas.filter(f => (!S || f.s === S) && ant(f)).sort((x, y) => (y.a - y.u) - (x.a - x.u)).slice(0, S ? 1 : 2).forEach(f => av.push(['var(--bad)', (S ? 'Se enfrió esta sección' : 'Sección ' + esc(f.s) + ' se enfrió'), 'De ' + f.a + ' a ' + f.u + ' capturas por semana', S ? '' : f.s]));
  const sinCoord = filas.filter(f => (!S || f.s === S) && f.m && !f.coord);
  if (sinCoord.length) av.push(['var(--bad)', sinCoord.length === 1 ? (S ? 'Esta sección no tiene coordinador' : '1 sección sin coordinador') : sinCoord.length + ' secciones sin coordinador', sinCoord.length === 1 ? (S ? 'Registra al coordinador en Estructura de Promoción' : 'Sección ' + esc(sinCoord[0].s)) : 'Secciones ' + sinCoord.slice(0, 4).map(f => esc(f.s)).join(', ') + (sinCoord.length > 4 ? ' y ' + (sinCoord.length - 4) + ' más' : ''), 'equipo']);
  const sm = o => o ? Object.keys(o).reduce((a, k) => a + ((!S || k === S) ? o[k] : 0), 0) : 0, porAp = sm(r.porAprobar), bajasMes = sm(r.bajasMes);
  if (porAp) av.push(['#E6B23A', NF.format(porAp) + (porAp === 1 ? ' registro por aprobar' : ' registros por aprobar'), 'Personas que se registraron y esperan tu visto bueno', 'equipo']);
  const frios = miLista.filter(p => p.capturados > 0).map(p => { const k = Object.keys(p.porDia || {}).sort(); const u = k.length ? k[k.length - 1] : ''; return { p, dias: u ? Math.round((t0 - dUTC(u)) / 86400000) : 99 }; }).filter(x => x.dias >= 7);
  if (frios.length) av.push(['var(--bad)', NF.format(frios.length) + (frios.length === 1 ? ' persona sin capturar' : ' personas sin capturar'), 'En 7 días o más', '']);
  const sinCap = hayEq ? miLista.filter(p => p.rol && !p.capturados).length : 0;
  if (sinCap) av.push(['var(--mut)', NF.format(sinCap) + (sinCap === 1 ? ' integrante no ha capturado' : ' integrantes no han capturado'), (sinCap === 1 ? 'Ya está en la estructura pero no ha capturado a nadie' : 'Ya están en la estructura pero no han capturado a nadie'), '']);
  if (r.porPromotorSin) miLista.filter(p => p.capturados >= 10 && (r.porPromotorSin[p.k] || 0) * 100 / p.capturados > 5).slice(0, 2).forEach(p => av.push(['#E6B23A', esc(p.nombre) + ': ' + Math.round((r.porPromotorSin[p.k] || 0) * 100 / p.capturados) + ' % sin credencial', 'Pasa del 5 % permitido', '']));
  const bajas = filas.filter(f => (!S || f.s === S) && f.py != null && f.py < 70 && f.m && f.c > 0);
  if (bajas.length && !S) av.push(['#E6B23A', bajas.length + (bajas.length === 1 ? ' sección llegaría' : ' secciones llegarían') + ' a menos del 70 %', (bajas.length === 1 ? 'Sección ' : 'Secciones ') + bajas.slice(0, 4).map(f => esc(f.s)).join(', ') + (bajas.length > 4 ? ' y ' + (bajas.length - 4) + ' más' : '') + (bajas.length === 1 ? ' necesita apoyo' : ' necesitan apoyo'), '']);
  h += '<div class="nv-card nv-bl nv-atender">' + nvCab('Atender hoy', '<span class="nv-cnt" style="color:' + (av.length ? 'var(--bad)' : 'var(--ok)') + '">' + (av.length ? av.length + (av.length === 1 ? ' aviso' : ' avisos') : 'Todo en orden') + '</span>') +
    av.slice(0, 5).map(a => '<div class="nv-al"' + (a[3] ? (a[3] === 'equipo' ? ' data-ir="equipo"' : ' data-sec="' + esc(a[3]) + '"') : '') + '><i style="background:' + a[0] + '"></i><div><b>' + a[1] + '</b><span>' + a[2] + '</span></div></div>').join('') + '<div id="nv-al-rep"></div>' +
    (av.length ? '' : '<p class="sub nv-nada">No hay nada urgente por ahora.</p>') + '</div></div>';

  // calidad
  const sinN = r.porPromotorSin ? miLista.reduce((a, p) => a + (r.porPromotorSin[p.k] || 0), 0) : null, gpsN = r.porPromotorGps ? miLista.reduce((a, p) => a + (r.porPromotorGps[p.k] || 0), 0) : null, conPro = miLista.reduce((a, p) => a + p.capturados, 0);
  if (conPro && (sinN != null || gpsN != null)) {
    const pc = sinN != null ? 100 - sinN * 100 / conPro : null, pg = gpsN != null ? gpsN * 100 / conPro : null;
    h += '<div class="nv-card nv-bl">' + nvCab('Qué tan bien están capturados los promovidos') + '<div class="nv-sub">Datos que faltan o hay que corregir en los registros</div><div class="nv-cap">' +
      (pg != null ? '<div class="nv-clau" data-ir="mapa"><div class="nv-t1">UBICACIÓN DE LOS PROMOVIDOS</div><div class="nv-barra"><i style="width:' + Math.min(100, pg) + '%;background:var(--ok)"></i></div><div class="nv-leg"><span><i style="background:var(--ok)"></i>Con ubicación por GPS (' + nvF(pg) + ' %)</span><span><i style="background:#cfd6e3"></i>Sin GPS</span></div><div class="nv-fr"><b>' + NF.format(gpsN) + '</b> de ' + NF.format(conPro) + ' promovidos con ubicación <span class="nv-ver2">Ver ›</span></div></div>' : '') +
      (pc != null ? '<div class="nv-caja"><div class="nv-t1">DATOS DEL REGISTRO</div><div class="nv-etq">Con credencial</div><div class="nv-barra"><i style="width:' + Math.min(100, pc) + '%;background:' + (100 - pc > 5 ? 'var(--bad)' : 'var(--ok)') + '"></i></div><div class="nv-fr"><b style="font-size:22px">' + nvF(pc) + ' %</b> <span style="color:' + (100 - pc > 5 ? 'var(--bad)' : 'var(--mut)') + '">· ' + NF.format(sinN) + ' sin credencial</span></div></div>' : '') + '</div></div>';
  }

  // por sección (solo todas)
  if (!S && filas.length) {
    const asc = (VISTA.nvOrdS || 'asc') === 'asc', o = filas.slice().sort((a, b) => ((a.m ? a.pct : 999) - (b.m ? b.pct : 999)) * (asc ? 1 : -1) || a.s.localeCompare(b.s, undefined, { numeric: true }));
    h += '<div class="nv-card nv-bl">' + nvCab('Metas por Sección Electoral', nvOrd('S')) + '<div class="nv-sub">' + (filas.filter(f => f.m).length) + ' de ' + filas.length + ' secciones con meta' + (r.meta && filas.reduce((a, f) => a + f.m, 0) < r.meta ? ' · faltan ' + NF.format(r.meta - filas.reduce((a, f) => a + f.m, 0)) + ' promovidos por repartir' : '') + '</div>' +
      '<div class="nv-tabla"><div class="nv-th nv-fs"><span>META</span><span>SECCIÓN</span><span>LISTA NOMINAL</span><span>CAPTURADOS / META</span><span>POR SEMANA</span><span>PROMOTORES</span><span>CASILLAS</span><span></span></div>' +
      o.slice(0, (VISTA.nvTodasS || o.length <= 12) ? 60 : 10).map(f => '<div class="nv-fila nv-fs" data-sec="' + esc(f.s) + '"><span class="nv-pc" style="background:' + fCol(f) + '">' + (f.m ? nvPc(f.pct) : '—') + '</span><div class="nv-nm"><b>Sección ' + esc(f.s) + '</b><span' + (f.coord ? '' : ' style="color:var(--bad);font-weight:700"') + '>' + (f.coord ? esc(f.coord) : 'Sin coordinador') + '</span></div>' +
        '<div><small>Lista nominal</small><b class="ln" data-s="' + esc(f.s) + '">—</b></div><div><small>Capturados</small><b>' + NF.format(f.c) + (f.m ? ' / ' + NF.format(f.m) : '') + nvBarra(f.c, f.m) + '</b></div><div><small>Necesitan por semana</small><b>' + (f.m ? (f.falta ? NF.format(nvPorSem(f.falta, sem)) : '✓') : '—') + '</b></div>' +
        '<div><small>Promotores</small><b>' + NF.format(f.act) + (f.nec ? ' / ' + NF.format(f.nec) : '') + nvBarra(f.act, f.nec) + '</b></div><div><small>Casillas</small><b class="nv-cp" data-s="' + esc(f.s) + '">—</b></div>' + (f.coord ? '<span class="nv-btn">Ver</span>' : '') + '</div>').join('') + '</div>' + (o.length > 12 ? '<button type="button" class="nv-mas" data-mas="S">' + (VISTA.nvTodasS ? 'Ver solo las primeras 10' : 'Ver las ' + o.length + ' secciones') + '</button>' : '') + '</div>';
  }

  // por promotor
  if (miLista.length) {
    const asc = (VISTA.nvOrdP || 'asc') === 'asc', rows = miLista.filter(p => p.rol || p.capturados).map(p => ({ p, av: p.ref ? p.capturados / p.ref : 0 })).sort((a, b) => (a.av - b.av) * (asc ? 1 : -1) || a.p.nombre.localeCompare(b.p.nombre, 'es'));
    h += '<div class="nv-card nv-bl">' + nvCab('Promotores', nvOrd('P')) + '<div class="nv-sub">' + NF.format(gente.filter(g => !S || g.seccion === S).length) + ' integrantes de la estructura' + (S ? ' en esta sección' : '') + (bajasMes ? ' · ' + NF.format(bajasMes) + (bajasMes === 1 ? ' baja este mes' : ' bajas este mes') : '') + '</div>' +
      '<div class="nv-tabla"><div class="nv-th nv-fp"><span>PROMOTOR</span><span>AVANCE</span><span>ÚLTIMA CAPTURA</span><span>SIN CREDENCIAL</span></div>' +
      rows.slice(0, 30).map(x => { const p = x.p, ua = Object.keys(p.porDia || {}).sort().pop(), dd = ua ? Math.round((t0 - dUTC(ua)) / 86400000) : null, a = Math.min(100, x.av * 100), c = !p.ref ? 'var(--mut)' : a >= 70 ? 'var(--ok)' : 'var(--bad)', fa = p.ref ? Math.max(0, p.ref - p.capturados) : 0, sn = r.porPromotorSin ? (p.capturados ? (r.porPromotorSin[p.k] || 0) * 100 / p.capturados : 0) : null;
        return '<div class="nv-fila nv-fp"><div class="nv-nm"><b>' + esc(p.nombre) + (p.rol === 'COORDINADOR' ? ' <small>(coord.)</small>' : '') + '</b><span>' + (p.seccion ? 'Sección ' + esc(p.seccion) : esc(p.secciones || '')) + '</span></div>' +
          '<div><div class="nv-barra ch"><i style="width:' + a + '%;background:' + c + '"></i></div><b class="nv-av">' + NF.format(p.capturados) + (p.ref ? ' / ' + NF.format(p.ref) : '') + '</b>' + (p.ref ? (fa ? ' · <b style="color:' + (a >= 70 ? 'var(--mut)' : 'var(--bad)') + '">' + NF.format(nvPorSem(fa, sem) || 1) + ' por semana</b>' : ' · <b style="color:var(--ok)">meta cumplida</b>') : '') + '</div>' +
          '<div><small>Última captura</small><b style="color:' + (dd == null ? 'var(--bad)' : dd >= 4 ? 'var(--bad)' : 'var(--mut)') + '">' + (dd == null ? 'Aún sin capturas' : dd === 0 ? 'hoy' : dd === 1 ? 'ayer' : 'hace ' + dd + ' días') + '</b></div><div><small>Sin credencial</small><b style="color:' + (sn > 5 ? 'var(--bad)' : 'var(--mut)') + '">' + (sn == null ? '—' : nvF(sn) + '%') + '</b></div></div>'; }).join('') + '</div></div>';
  }

  // representantes
  h += '<div class="nv-card nv-bl" data-ir="casillas">' + nvCab('Representantes de casilla', '') + '<div class="nv-sub">Cómo están cubiertas las ' + (S ? 'casillas de la sección ' + esc(S) : 'casillas del municipio') + '. El avance del Día D aparece solo la semana antes</div><div id="nv-rep-cuerpo"><p class="sub">Cargando…</p></div></div>';

  setTimeout(() => { const el = document.getElementById('v-tab'); if (el) { nvLlenarRep(el); nvListaNominal(r); } }, 0);
  nvPedirRep(r);
  return h + '</div>';
}

async function nvListaNominal(r) {
  try {
    const celdas = document.querySelectorAll('#nv-raiz .ln'); if (!celdas.length) return;
    const nom = String(r.nombre || '').toUpperCase();
    const mun = (typeof LISTA !== 'undefined' && LISTA.find(x => String(x).toUpperCase() === nom)) || (typeof MUN !== 'undefined' ? MUN : '');
    if (!mun) return;
    if (!NV.geo || NV.geoMun !== mun) { const resp = await fetch('geo/' + encodeURIComponent(String(mun).replace(/ /g, '_')) + '.json'); if (!resp.ok) return; NV.geo = await resp.json(); NV.geoMun = mun; }
    celdas.forEach(td => { const g = NV.geo[td.dataset.s]; if (g && g.ln != null) td.textContent = NF.format(g.ln); });
  } catch (e) { /* se queda el guion */ }
}

// Eventos: se enlazan cada vez que Avance se pinta
function nvEnlazar(el, repintar) {
  const raiz = el.querySelector('#nv-raiz'); if (!raiz) return;
  const sel = raiz.querySelector('#nv-sel'); if (sel) sel.onchange = () => { VISTA.nvSec = sel.value; VISTA.nvSem = null; repintar(); window.scrollTo(0, 0); };
  const nq = raiz.querySelector('#nv-q'); if (nq) nq.oninput = () => { VISTA.q = nq.value; const f = sinAcento(nq.value); raiz.querySelectorAll('.nv-fila[data-n]').forEach(r => { r.style.display = r.dataset.n.includes(f) ? '' : 'none'; }); };
  raiz.onclick = e => {
    const ms_ = e.target.closest('[data-mas]'); if (ms_) { VISTA.nvTodasS = !VISTA.nvTodasS; repintar(); return; }
    const fl = e.target.closest('[data-fil]'); if (fl) { const v = fl.dataset.fil; VISTA.nvFil = (v && VISTA.nvFil !== v) ? v : ''; repintar(); const t = raiz.querySelector('#nv-pm') || document.getElementById('nv-pm'); if (t && VISTA.nvFil) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    const o = e.target.closest('[data-ord]'); if (o) { VISTA['nvOrd' + o.parentNode.dataset.k] = o.dataset.ord; repintar(); return; }
    const w = e.target.closest('[data-sem]'); if (w) { VISTA.nvSem = +w.dataset.sem; repintar(); return; }
    const mu = e.target.closest('[data-mun]'); if (mu) { VISTA.mun = mu.dataset.mun; VISTA.nvSec = ''; VISTA.nvSem = null; repintar(); window.scrollTo(0, 0); if (typeof refrescarMunicipio === 'function') refrescarMunicipio(mu.dataset.mun); return; }
    const s = e.target.closest('[data-sec]'); if (s) { VISTA.nvSec = s.dataset.sec; VISTA.nvSem = null; repintar(); window.scrollTo(0, 0); return; }
    const i = e.target.closest('[data-ir]'); if (i) irA(i.dataset.ir);
  };
}

// ---------- Todos los municipios (Baldemar con la clave general)
function nvAdmin(ms, d) {
  const hoy = hoyISO(), t0 = dUTC(hoy), diasF = Math.max(0, Math.ceil((dUTC(d.diaD) - t0) / 86400000)), sem = diasF / 7;
  const T = { casillas: 0, meta: 0, total: 0, porDia: {}, act: '' };
  ms.forEach(m => { T.casillas += m.casillas; T.meta += m.meta; T.total += m.total; Object.keys(m.porDia || {}).forEach(k => T.porDia[k] = (T.porDia[k] || 0) + m.porDia[k]); if (m.actualizado && m.actualizado > T.act) T.act = m.actualizado; });
  const falta = Math.max(0, T.meta - T.total), ritmo = suma(T.porDia, restaDias(hoy, 6)) / 7, proy = T.meta ? (T.total + ritmo * diasF) * 100 / T.meta : null;
  const upd = T.act ? new Date(T.act).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short' }) : '';
  const filas = ms.map(m => { const c7 = suma(m.porDia || {}, restaDias(hoy, 6)), f = Math.max(0, m.meta - m.total); return { m, nombre: m.nombre, key: m.nombre.replace(/ /g, '_'), meta: m.meta, c: m.total, pct: m.meta ? m.total * 100 / m.meta : 0, c7, falta: f }; });
  const repNec = T.casillas * 2, repReg = ms.reduce((a, m) => a + (m.reps || 0), 0);
  let pAct = 0, pNec = 0, hayEqA = false;
  ms.forEach(m => { const g = m.gente || [], rf = m.ref || 0, mm = m.metasSec || {}, ps = m.promSec || {}; if (g.length && rf > 0) hayEqA = true; pAct += g.length; Object.keys(mm).forEach(sc => { pNec += ps[sc] || (rf ? Math.ceil(mm[sc] / rf) : 0); }); });
  const iniciados = filas.filter(f => f.c > 0).length, sin7 = filas.filter(f => f.c > 0 && !f.c7).length, sinNada = filas.length - iniciados;
  const colM = f => f.pct >= 80 ? 'var(--ok)' : f.pct >= 50 ? '#E6B23A;color:#2b1f00' : f.c ? 'var(--bad)' : '#A39E92';
  let h = '<div id="nv-raiz" class="nv">';
  h += '<div class="nv-hd"><div><div class="nv-k">Avance de Promoción</div><h1>Todos los municipios</h1><div class="nv-s">Datos al ' + esc(upd) + ' · ' + NF.format(T.casillas) + ' casillas · ' + NF.format(ms.length) + ' municipios</div></div>' +
    '<div class="nv-dias"><b>' + NF.format(diasF) + '</b> días para la elección · ' + d.diaD.split('-').reverse().join('/') + '</div></div>';
  h += '<div class="nv-rings">' +
    nvTarjeta('', 'META', NF.format(T.meta), 'suma de las metas de los municipios' + (proy != null && T.total ? ' · ' + nvLleg(proy) : ''), proy == null || !T.total ? null : proy, proy == null || !T.total ? 'var(--gold)' : nvCol(proy)) +
    nvTarjeta('', 'PROMOTORES', hayEqA ? NF.format(pAct) + ' / ' + NF.format(pNec) : NF.format(pAct), hayEqA ? (pNec > pAct ? 'faltan ' + NF.format(pNec - pAct) + ' · <b>' + (nvPorSem(pNec - pAct, sem) || 1) + ' por semana</b>' : 'estructura completa') : 'sin estructura registrada', pNec ? pAct * 100 / pNec : 0, 'var(--ok)') +
    nvTarjeta('', 'PROMOVIDOS', NF.format(T.total), T.meta ? (falta ? 'faltan ' + NF.format(falta) + ' · <b>' + NF.format(nvPorSem(falta, sem)) + ' por semana</b>' : 'meta cumplida') : 'sin meta', T.meta ? T.total * 100 / T.meta : 0, T.meta && T.total >= T.meta ? 'var(--ok)' : 'var(--ok)') +
    nvTarjeta('', 'REPRESENTANTES', NF.format(repReg) + ' / ' + NF.format(repNec), !repNec ? 'sin casillas registradas' : repNec > repReg ? 'faltan ' + NF.format(repNec - repReg) + ' · 2 por casilla' : 'meta cumplida', repNec ? repReg * 100 / repNec : 0, 'var(--ok)') + '</div>';
  h += nvGrafica(T.porDia, falta, sem, hoy, t0, '');
  const av = [];
  const nmL = L => L.slice(0, 4).map(f => esc(f.nombre)).join(', ') + (L.length > 4 ? ' y ' + (L.length - 4) + ' más' : '');
  if (sin7) av.push(['var(--bad)', NF.format(sin7) + (sin7 === 1 ? ' municipio sin capturas' : ' municipios sin capturas') + ' en 7 días', nmL(filas.filter(f => f.c > 0 && !f.c7)) + ' · ya habían empezado y se detuvieron', '', 'sin7']);
  if (sinNada) av.push(['var(--mut)', NF.format(sinNada) + (sinNada === 1 ? ' municipio no ha empezado' : ' municipios no han empezado'), nmL(filas.filter(f => !f.c)) + ' · todavía no tienen ninguna captura', '', 'sinNada']);
  const bajosL = filas.filter(f => f.c > 0 && f.meta && (f.c + f.c7 / 7 * diasF) * 100 / f.meta < 70), bajos = bajosL.length;
  if (bajos) av.push(['#E6B23A', NF.format(bajos) + (bajos === 1 ? ' municipio llegaría' : ' municipios llegarían') + ' a menos del 70 %', nmL(bajosL) + ' · al ritmo de la última semana', '', 'bajos']);
  h += '<div class="nv-card nv-bl nv-atender">' + nvCab('Atender hoy', '<span class="nv-cnt" style="color:' + (av.length ? 'var(--bad)' : 'var(--ok)') + '">' + (av.length ? av.length + (av.length === 1 ? ' aviso' : ' avisos') : 'Todo en orden') + '</span>') +
    av.map(a => '<div class="nv-al" data-fil="' + a[4] + '"><i style="background:' + a[0] + '"></i><div><b>' + a[1] + '</b><span>' + a[2] + '</span></div></div>').join('') + (av.length ? '' : '<p class="sub nv-nada">No hay nada urgente por ahora.</p>') + '</div>';
  const FIL = { sin7: ['sin capturas en 7 días', f => f.c > 0 && !f.c7], sinNada: ['sin empezar', f => !f.c], bajos: ['llegarían a menos del 70 %', f => f.c > 0 && f.meta && (f.c + f.c7 / 7 * diasF) * 100 / f.meta < 70] };
  const fil = FIL[VISTA.nvFil] || null, pasa = f => !fil || fil[1](f);
  const asc = (VISTA.nvOrdM || 'asc') === 'asc', q = sinAcento(VISTA.q || '');
  const o = filas.slice().sort((a, b) => ((a.meta ? a.pct : 999) - (b.meta ? b.pct : 999)) * (asc ? 1 : -1) || a.nombre.localeCompare(b.nombre, 'es'));
  h += '<div class="nv-card nv-bl" id="nv-pm">' + nvCab('Por municipio', nvOrd('M')) + '<div class="nv-sub">Toca un municipio para ver su Avance</div>' +
    (fil ? '<div class="nv-chip">Mostrando: <b>' + fil[0] + '</b> (' + filas.filter(pasa).length + ') <button type="button" data-fil="">Quitar filtro</button></div>' : '') +
    '<input class="txt" id="nv-q" type="search" autocomplete="off" autocorrect="off" spellcheck="false" placeholder="Buscar municipio" value="' + esc(VISTA.q || '') + '" style="margin-bottom:10px">' +
    '<div class="nv-tabla"><div class="nv-th nv-fm"><span>META</span><span>MUNICIPIO</span><span>CAPTURADOS / META</span><span>POR SEMANA</span><span>ÚLTIMOS 7 DÍAS</span><span></span></div>' +
    o.map(f => '<div class="nv-fila nv-fm" data-mun="' + esc(f.key) + '" data-n="' + esc(sinAcento(f.nombre)) + '"' + (sinAcento(f.nombre).includes(q) && pasa(f) ? '' : ' style="display:none"') + '><span class="nv-pc" style="background:' + colM(f) + '">' + (f.meta ? nvPc(f.pct) : '—') + '</span><div class="nv-nm"><b>' + esc(f.nombre) + ' <i class="nv-vm">Ver ›</i></b><span>' + NF.format(f.m.casillas) + ' casillas · última captura: ' + (nvUlt(f.m.porDia, t0) || 'aún no hay') + '</span></div>' +
      '<div><small>Capturados</small><b>' + NF.format(f.c) + (f.meta ? ' / ' + NF.format(f.meta) : '') + '</b></div><div><small>Necesitan por semana</small><b>' + (f.meta ? (f.falta ? NF.format(nvPorSem(f.falta, sem)) : '✓') : '—') + '</b></div>' +
      '<div><small>Últimos 7 días</small><b style="color:' + (f.c7 ? 'var(--ok)' : f.c ? 'var(--bad)' : 'var(--mut)') + '">' + NF.format(f.c7) + '</b></div><span class="nv-btn">Ver</span></div>').join('') + '</div></div>';
  return h + '</div>';
}
