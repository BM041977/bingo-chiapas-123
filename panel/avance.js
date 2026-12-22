'use strict';
/* Tablero de avance del municipio. Todo sale de lo que ya devuelve el servidor (capturas por día, metas por sección, equipo, GPS y credencial). */
const DB = { OK: '#3A9163', WARN: '#A8741A', BAD: '#C23B2B', NAVY: '#17130F', GRAY: '#5A5A5A' };
const dbF1 = x => (Math.round(x * 10) / 10).toLocaleString('es-MX', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const dbDia = ms => { const d = new Date(ms); return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()]; };
const dbDiaA = ms => { const d = new Date(ms); return d.getUTCDate() + ' ' + MESES[d.getUTCMonth()] + ' ' + d.getUTCFullYear(); };
function dbSpark(a, c) {
  if (a.length < 2) return '';
  const mx = Math.max(...a), mn = Math.min(...a);
  return '<svg viewBox="0 0 60 20" width="60" height="20" style="flex:none"><polyline points="' + a.map((v, i) => (i * 60 / (a.length - 1)).toFixed(1) + ',' + (18 - ((v - mn) / ((mx - mn) || 1)) * 16).toFixed(1)).join(' ') + '" fill="none" stroke="' + c + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/></svg>';
}
function dbTile(l, n, s, c, delta, sp) {
  return '<div class="db-tile" style="--c:' + c + '"><div class="l">' + l + '</div><div class="n">' + n + (delta ? '<small style="color:' + delta[1] + '">' + delta[0] + '</small>' : '') + '</div><div class="b"><span>' + s + '</span>' + (sp || '') + '</div></div>';
}
const dbFlecha = (x, bienSiSube, dec) => {
  if (!x) return ['= igual', DB.GRAY];
  const v = dec ? dbF1(Math.abs(x)) : NF.format(Math.abs(x));
  return [(x > 0 ? '▲ +' : '▼ -') + v, (x > 0) === bienSiSube ? DB.OK : DB.BAD];
};

// Gráfica: capturados acumulados, al ritmo de hoy y ritmo necesario
function dbLinea(r, d, hoy, ritmo, dias) {
  const ks = Object.keys(r.porDia).sort();
  if (!ks.length) return '<p class="sub">Aún no hay capturas con fecha.</p>';
  const falta = Math.max(0, r.meta - r.total), ini = dUTC(ks[0]), t0 = dUTC(hoy), tD = dUTC(d.diaD);
  const eta = falta > 0 && ritmo > 0 ? t0 + Math.ceil(falta / ritmo) * 86400000 : null;
  const fin = Math.max(tD, t0);
  const W = 640, H = 250, pl = 44, pr = 16, pt = 22, pb = 28;
  const fProy = eta && eta <= tD ? r.meta : Math.min(r.meta, r.total + ritmo * dias);
  const mx = Math.max(r.meta, r.total, fProy, 1) * 1.02;
  const X = t => pl + (W - pl - pr) * (t - ini) / Math.max(1, fin - ini), Y = v => pt + (H - pt - pb) * (1 - v / mx);
  let acc = 0; const pts = [];
  for (let t = ini; t <= t0; t += 86400000) { acc += r.porDia[iso(t)] || 0; pts.push([X(t), Y(acc)]); }
  const l = pts[pts.length - 1];
  let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" style="width:100%;height:auto;max-height:340px" role="img" aria-label="Capturados acumulados contra la meta">';
  [0, .25, .5, .75, 1].forEach(f => { const y = Y(r.meta * f); s += '<line x1="' + pl + '" x2="' + (W - pr) + '" y1="' + y + '" y2="' + y + '" stroke="#E8E4DC"/><text x="' + (pl - 6) + '" y="' + (y + 3) + '" font-size="10" text-anchor="end" fill="#5A5A5A">' + NF.format(Math.round(r.meta * f)) + '</text>'; });
  s += '<polygon points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + ' ' + l[0].toFixed(1) + ',' + Y(0) + ' ' + pts[0][0].toFixed(1) + ',' + Y(0) + '" fill="#17130F" fill-opacity=".08"/>';
  if (tD > ini) s += '<polyline points="' + X(ini).toFixed(1) + ',' + Y(0) + ' ' + X(tD).toFixed(1) + ',' + Y(r.meta).toFixed(1) + '" fill="none" stroke="#888888" stroke-width="2" stroke-dasharray="2 4"/>';
  const xe = eta && eta <= tD ? eta : tD;
  if (falta > 0 && ritmo > 0) s += '<polyline points="' + l[0].toFixed(1) + ',' + l[1].toFixed(1) + ' ' + X(xe).toFixed(1) + ',' + Y(fProy).toFixed(1) + '" fill="none" stroke="#A8741A" stroke-width="2.5" stroke-dasharray="7 5"/>';
  s += '<polyline points="' + pts.map(p => p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ') + '" fill="none" stroke="#17130F" stroke-width="3" stroke-linejoin="round"/><circle cx="' + l[0] + '" cy="' + l[1] + '" r="5" fill="#17130F"/>';
  s += '<text x="' + Math.max(pl + 4, l[0] - 8) + '" y="' + (l[1] - 10) + '" font-size="11" font-weight="700" fill="#17130F" text-anchor="' + (l[0] > W - 120 ? 'end' : 'start') + '">' + NF.format(r.total) + ' hoy</text>';
  s += '<text x="' + (W - pr) + '" y="12" font-size="11" font-weight="700" fill="#A8741A" text-anchor="end">Meta ' + NF.format(r.meta) + (eta && eta <= tD ? ' · se cumple el ' + dbDia(eta) : '') + '</text>';
  if (eta && eta <= tD) s += '<circle cx="' + X(eta).toFixed(1) + '" cy="' + Y(r.meta).toFixed(1) + '" r="5" fill="#A8741A"/>';
  const et = (t, x, a) => '<text x="' + x + '" y="' + (H - 8) + '" font-size="10" fill="#5A5A5A" text-anchor="' + a + '">' + (a === 'end' ? dbDiaA(t) : dbDia(t)) + '</text>';
  s += et(ini, pl, 'start') + et(tD, W - pr, 'end');
  if (X(t0) > pl + 50 && X(t0) < W - pr - 90) s += '<text x="' + X(t0).toFixed(1) + '" y="' + (H - 8) + '" font-size="10" fill="#5A5A5A" text-anchor="middle">hoy</text>';
  if (eta && eta < tD && X(eta) < W - pr - 100 && X(eta) > X(t0) + 40) s += '<text x="' + X(eta).toFixed(1) + '" y="' + (H - 8) + '" font-size="10" fill="#A8741A" text-anchor="middle">' + dbDia(eta) + '</text>';
  return s + '</svg>';
}

function tableroMunicipio(r, d) {
  const hoy = hoyISO(), tD = dUTC(d.diaD), t0 = dUTC(hoy), falta = Math.max(0, r.meta - r.total);
  const pct = r.meta ? r.total * 100 / r.meta : 0, dias = Math.max(0, Math.ceil((tD - t0) / 86400000));
  const u7 = suma(r.porDia, restaDias(hoy, 6)), u14 = suma(r.porDia, restaDias(hoy, 13)), ant7 = u14 - u7;
  const ritmo = u7 / 7, nec = dias ? falta / dias : falta, ritmoAnt = ant7 / 7;
  const eta = falta > 0 && ritmo > 0 ? Math.ceil(falta / ritmo) : null, antes = eta == null ? null : dias - eta;
  const upd = r.actualizado ? new Date(r.actualizado).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short' }) : '';

  // Equipo
  const lista = armarPromotores(r), gente = r.gente || [], ref = r.ref || 0, ms = r.metasSec || {};
  const hayEq = gente.length > 0 && ref > 0;
  const secs = {}; Object.keys(ms).forEach(s => secs[s] = 1); gente.forEach(g => { if (g.seccion) secs[g.seccion] = 1; });
  const ritmoDe = (p, desde, hasta) => { let n = 0; Object.keys(p.porDia || {}).forEach(k => { if (k >= desde && (!hasta || k <= hasta)) n += p.porDia[k]; }); return n; };
  const d7 = restaDias(hoy, 6), d13 = restaDias(hoy, 13), d8 = restaDias(hoy, 7);
  const filas = Object.keys(secs).map(s => {
    const eq = gente.filter(g => g.seccion === s), co = eq.find(g => g.rol === 'COORDINADOR'), meta = ms[s] || 0, cap = (r.porSeccion || {})[s] || 0;
    const mi = lista.filter(p => p.seccion === s), u = mi.reduce((a, p) => a + ritmoDe(p, d7), 0), a = mi.reduce((x, p) => x + ritmoDe(p, d13, d8), 0);
    const rit = u / 7, proy = meta ? (cap + rit * dias) * 100 / meta : null;
    return { s, coord: co ? co.nombre : '', cap, meta, pct: meta ? cap * 100 / meta : 0, rit, proy, act: eq.length, nec: meta && ref ? Math.ceil(meta / ref) : 0, u, a, mi };
  });
  const colProy = p => p == null ? DB.GRAY : p >= 100 ? DB.OK : p >= 70 ? DB.WARN : DB.BAD;
  const totAct = filas.reduce((a, f) => a + f.act, 0), totNec = filas.reduce((a, f) => a + f.nec, 0), faltanEq = Math.max(0, totNec - totAct);
  const bajas = filas.filter(f => f.proy != null && f.proy < 70);

  // Calidad
  const sinN = r.porPromotorSin ? Object.keys(r.porPromotorSin).reduce((a, k) => a + r.porPromotorSin[k], 0) : null;
  const gpsN = r.porPromotorGps ? Object.keys(r.porPromotorGps).reduce((a, k) => a + r.porPromotorGps[k], 0) : null;
  const conPro = lista.reduce((a, p) => a + p.capturados, 0);
  const pSin = sinN != null && conPro ? sinN * 100 / conPro : null, pGps = gpsN != null && conPro ? gpsN * 100 / conPro : null;

  // Resumen
  const bien = ritmo >= nec;
  let txt = falta <= 0 ? '<b style="color:' + DB.OK + '">La meta ya está cubierta.</b>' :
    '<b style="color:' + (bien ? DB.OK : DB.BAD) + '">' + (bien ? 'Van bien en ritmo' : 'Van abajo del ritmo') + '</b> (' + dbF1(ritmo) + ' por día contra ' + dbF1(nec) + ' necesarios)';
  const pend = [];
  if (hayEq && faltanEq) pend.push('<b style="color:' + DB.BAD + '">faltan ' + NF.format(faltanEq) + ' promotores</b>');
  if (bajas.length) pend.push('<b style="color:' + DB.WARN + '">' + bajas.length + (bajas.length === 1 ? ' sección' : ' secciones') + '</b> llegaría' + (bajas.length === 1 ? '' : 'n') + ' a menos del 70 % de su meta');
  if (falta > 0 && pend.length) txt += ', pero ' + pend.join(' y ') + '.'; else if (falta > 0) txt += '.';
  if (!r.total) txt = 'Todavía no hay capturas. En cuanto los promotores empiecen, aquí verás el ritmo y las alertas.';

  // Avisos
  const av = [];
  filas.filter(f => f.a >= 5 && f.u < f.a * 0.7).sort((x, y) => (y.a - y.u) - (x.a - x.u)).slice(0, 2).forEach(f => av.push([DB.BAD, 'Sección ' + esc(f.s) + ' se enfrió', 'Bajó de ' + f.a + ' a ' + f.u + ' capturas por semana' + (f.nec - f.act > 0 ? ' y le faltan ' + (f.nec - f.act) + ' de la estructura.' : '.')]));
  const frios = lista.filter(p => p.capturados > 0).map(p => { const k = Object.keys(p.porDia || {}).sort(); const u = k.length ? k[k.length - 1] : ''; return { p, dias: u ? Math.round((t0 - dUTC(u)) / 86400000) : 99 }; }).filter(x => x.dias >= 7).sort((a, b) => b.dias - a.dias);
  if (frios.length) { const sc = {}; frios.forEach(x => { if (x.p.seccion) sc[x.p.seccion] = (sc[x.p.seccion] || 0) + 1; }); const top = Object.keys(sc).sort((a, b) => sc[b] - sc[a]).slice(0, 2); av.push([DB.BAD, frios.length + (frios.length === 1 ? ' persona sin capturar' : ' personas sin capturar') + ' en 7 días o más', top.length ? 'Sobre todo en la sección ' + top.map(esc).join(' y en la ') + '.' : 'Revisa la lista de abajo.']); }
  if (r.porPromotorSin) lista.filter(p => p.capturados >= 10 && (r.porPromotorSin[p.k] || 0) * 100 / p.capturados > 5).sort((a, b) => (r.porPromotorSin[b.k] || 0) / b.capturados - (r.porPromotorSin[a.k] || 0) / a.capturados).slice(0, 2).forEach(p => av.push([DB.WARN, esc(p.nombre) + ': ' + Math.round((r.porPromotorSin[p.k] || 0) * 100 / p.capturados) + ' % sin credencial', 'Pasa del 5 % permitido; conviene revisar sus capturas.']));
  if (bajas.length) av.push([DB.WARN, bajas.length + (bajas.length === 1 ? ' sección llegaría' : ' secciones llegarían') + ' a menos del 70 % de su meta', 'La ' + bajas.slice(0, 4).map(f => esc(f.s)).join(', ') + ' necesita' + (bajas.length === 1 ? '' : 'n') + ' apoyo y más estructura.']);
  const sinCap = hayEq ? lista.filter(p => p.rol && !p.capturados).length : 0;
  if (sinCap) av.push([DB.GRAY, sinCap + (sinCap === 1 ? ' persona de la estructura' : ' personas de la estructura') + ' aún no ha capturado', 'Están dadas de alta pero no han registrado a nadie.']);

  // ---- HTML
  let h = '<div class="db">';
  h += '<div class="db-hero"><div class="l"><div><div class="k">Panel · Avance</div><h1>' + esc(r.nombre) + '</h1><div class="s">Datos al ' + esc(upd) + ' · ' + NF.format(r.casillas) + ' casillas' + (hayEq ? ' · ' + filas.length + ' secciones' : '') + '</div></div></div>' +
    '<div class="r"><div class="big"><b>' + NF.format(r.total) + '</b><span>promovidos de ' + NF.format(r.meta) + ' · <em>' + dbF1(pct) + ' %</em> de la meta · faltan ' + NF.format(falta) + '</span></div><div class="db-bar"><i style="width:' + Math.min(100, pct) + '%"></i></div>' +
    '<div class="s" style="margin:0">' + (r.nombre === 'Todos los municipios' ? 'Suma de las metas de los municipios' : r.metaReal ? 'Meta del municipio' : 'Meta sin definir (se supone ' + d.metaXCasilla + ' por casilla)') + '</div></div></div>';
  h += '<div class="db-res"><div class="k">Resumen de hoy</div><div class="t">' + txt + '</div></div>';

  const dia = [], base = dUTC(restaDias(hoy, 6)); for (let i = 0; i < 7; i++) dia.push(r.porDia[iso(base + i * 86400000)] || 0);
  let t = dbTile('Ritmo por día (7 días)', dbF1(ritmo), 'Se necesitan ' + dbF1(nec), bien ? DB.OK : DB.WARN, dbFlecha(ritmo - ritmoAnt, true, 1), dbSpark(dia, bien ? DB.OK : DB.WARN));
  t += dbTile('Capturados en 7 días', NF.format(u7), 'Semana anterior: ' + NF.format(ant7), DB.NAVY, dbFlecha(u7 - ant7, true), '');
  t += dbTile('Días para la elección', NF.format(dias), dbDiaA(tD), DB.GRAY, null, '');
  if (hayEq) t += dbTile('Estructura activa', NF.format(totAct) + ' de ' + NF.format(totNec), faltanEq ? 'Faltan ' + NF.format(faltanEq) + ' promotores' : 'Estructura completa', faltanEq ? DB.BAD : DB.OK, null, '');
  if (pGps != null) t += dbTile('Con visita comprobada', Math.round(pGps) + ' %', 'Capturas con GPS', pGps >= 70 ? DB.OK : DB.GRAY, null, '');
  if (pSin != null) t += dbTile('Sin credencial', dbF1(pSin) + ' %', 'Límite permitido: 5 %', pSin > 5 ? DB.BAD : DB.OK, null, '');
  h += '<div class="db-tiles">' + t + '</div>';

  // Línea + avisos
  h += '<div class="db-row"><div class="db-c ' + (av.length || hayEq ? 'db-w5' : '') + '" style="' + (av.length || hayEq ? '' : 'flex:1 1 100%;') + 'display:flex;flex-direction:column;justify-content:space-between;gap:6px"><div class="hd"><h2>¿Vamos a llegar? Avance acumulado contra la meta</h2><div class="db-leg"><span><i style="display:inline-block;width:14px;height:3px;background:#17130F;vertical-align:middle;margin-right:5px"></i>Capturados</span><span><i style="display:inline-block;width:14px;border-top:3px dashed #A8741A;vertical-align:middle;margin-right:5px"></i>Al ritmo de hoy</span><span><i style="display:inline-block;width:14px;border-top:2px dotted #888888;vertical-align:middle;margin-right:5px"></i>Ritmo necesario</span></div></div>' +
    dbLinea(r, d, hoy, ritmo, dias) + '<div class="db-pills">' +
    (falta > 0 && r.total ? '<div style="background:' + (bien ? '#EAF5EE;color:#1E5C3A' : '#F6ECD6;color:#7A5530') + '"><b>' + (bien ? 'Van adelante del ritmo.' : 'Van abajo del ritmo.') + '</b> Llevan ' + dbF1(ritmo) + ' por día y se necesitan ' + dbF1(nec) + '.</div>' : '') +
    (eta != null ? '<div style="background:#F6ECD6;color:#7A5530">' + (antes >= 0 ? '<b>Cumplen ' + NF.format(antes) + ' días antes</b> de la elección si mantienen el ritmo.' : '<b>Les faltarían ' + NF.format(-antes) + ' días</b> para la meta si mantienen el ritmo.') + '</div>' : '') + '</div></div>' +
    (av.length || hayEq ? '<div class="db-c db-w2 db-al-card" style="display:flex;flex-direction:column"><div class="hd"><h2>Para atender hoy</h2><span style="font-size:12px;font-weight:700;color:' + (av.length ? DB.BAD : DB.OK) + '">' + (av.length ? av.length + (av.length === 1 ? ' aviso' : ' avisos') : 'Todo en orden') + '</span></div>' +
    (av.slice(0, 5).map(a => '<div class="db-al"><i style="background:' + a[0] + '"></i><div><b>' + a[1] + '</b><small>' + a[2] + '</small></div></div>').join('') || '<p class="sub">No hay nada urgente por ahora.</p>') + '</div>' : '') + '</div>';

  if (hayEq) {
    // Tabla por sección + calidad y fríos
    const orden = filas.slice().sort((a, b) => (a.proy == null) - (b.proy == null) || (a.proy || 0) - (b.proy || 0) || a.s.localeCompare(b.s, undefined, { numeric: true }));
    h += '<div class="db-row"><div class="db-c db-w5"><div class="hd"><h2>Por sección: dónde intervenir</h2><div class="sub"><span style="color:' + DB.OK + '">●</span> llegaría a su meta · <span style="color:' + DB.WARN + '">●</span> 70 % a 100 % · <span style="color:' + DB.BAD + '">●</span> menos de 70 %</div></div><div style="overflow-x:auto"><table class="db-tb"><tr><th>Secc.</th><th>Coordinador</th><th style="text-align:right">Lista nominal</th><th style="min-width:170px">Capturados de la meta</th><th>Avance</th><th>Llegará a</th><th>Estructura</th></tr>';
    orden.forEach(f => {
      const c = colProy(f.proy), fa = Math.max(0, f.nec - f.act);
      h += '<tr><td><b>' + esc(f.s) + '</b></td><td style="white-space:nowrap">' + esc(f.coord || '—') + '</td><td class="ln" data-s="' + esc(f.s) + '" style="text-align:right">—</td><td><div class="db-bars"><div class="m"><i style="width:' + Math.min(100, f.pct) + '%;background:' + c + '"></i></div><span style="font-size:12px;white-space:nowrap">' + NF.format(f.cap) + (f.meta ? ' de ' + NF.format(f.meta) : '') + '</span></div></td><td style="font-weight:800;color:' + c + '">' + (f.meta ? dbF1(f.pct) + ' %' : '—') + '</td><td style="white-space:nowrap">' + (f.proy == null ? '<span class="sub">sin meta</span>' : '<b style="color:' + c + '">' + (f.proy >= 150 ? '150+' : Math.round(f.proy)) + ' %</b><span class="sub"> · ' + dbF1(f.rit) + '/día</span>') + '</td><td style="white-space:nowrap">' + f.act + (f.nec ? ' de ' + f.nec : '') + (fa ? '<span style="font-size:11px;font-weight:700;color:' + (fa > 6 ? DB.BAD : DB.GRAY) + '"> · faltan ' + fa + '</span>' : '') + '</td></tr>';
    });
    h += '</table></div><div class="nt">«Llegará a» es el porcentaje de su meta que alcanzaría el día de la elección si su estructura mantiene el ritmo de los últimos 7 días. Estructura = coordinador y promotores activos contra los necesarios.</div></div><div class="db-w2 db-col">';
    if (pGps != null || pSin != null) {
      const q = [['Con credencial', pSin == null ? null : 100 - pSin, DB.OK], ['Con visita comprobada (GPS)', pGps, pGps >= 70 ? DB.OK : DB.WARN], ['Sin credencial (límite 5 %)', pSin, pSin > 5 ? DB.BAD : DB.OK]].filter(x => x[1] != null);
      h += '<div class="db-c db-q"><h2>Calidad de la captura</h2>' + q.map(x => '<div><div class="t"><span>' + x[0] + '</span><b style="color:' + x[2] + '">' + dbF1(x[1]) + ' %</b></div><div class="m"><i style="width:' + Math.min(100, x[1]) + '%;background:' + x[2] + '"></i></div></div>').join('') + '</div>';
    }
    h += '<div class="db-c" style="flex:1;display:flex;flex-direction:column"><div class="hd"><h2>Promotores que se enfriaron</h2><span class="sub">sin capturar</span></div>' +
      (frios.slice(0, 5).map(x => '<div class="db-fr"><div>' + esc(x.p.nombre) + '<small>' + (x.p.seccion ? 'Sección ' + esc(x.p.seccion) + ' · ' : '') + 'llevaba ' + NF.format(x.p.capturados) + ' capturados</small></div><b style="color:' + (x.dias >= 10 ? DB.BAD : DB.GRAY) + '">' + (x.dias >= 99 ? 'sin fecha' : x.dias + ' días') + '</b></div>').join('') || '<p class="sub">Todos han capturado en la última semana.</p>') + '</div></div></div>';

    // Mapa de calor + equipo por sección
    const sem = []; for (let i = 7; i >= 0; i--) sem.push(lunes(hoy) - i * 7 * 86400000);
    const cel = filas.slice().sort((a, b) => a.s.localeCompare(b.s, undefined, { numeric: true })).map(f => ({ f, v: sem.map(w => { let n = 0; f.mi.forEach(p => Object.keys(p.porDia || {}).forEach(k => { if (lunes(k) === w) n += p.porDia[k]; })); return n; }) }));
    const mxc = Math.max(1, ...cel.map(c => Math.max(...c.v)));
    h += '<div class="db-row"><div class="db-c db-w5"><div class="hd"><h2>Mapa de calor: capturas por sección y semana</h2><span class="sub">Menos <i style="display:inline-block;width:70px;height:8px;border-radius:4px;background:linear-gradient(90deg,#F1EEE6,#17130F);vertical-align:middle"></i> Más</span></div><div class="db-heat" style="grid-template-columns:44px repeat(8,1fr)"><div></div>' + sem.map(w => '<div class="h">' + dbDia(w) + '</div>').join('');
    cel.forEach(c => { h += '<div class="s">' + esc(c.f.s) + '</div>' + c.v.map(v => { const k = Math.min(1, v / mxc); return '<div style="background:rgb(' + Math.round(238 - k * 207) + ',' + Math.round(241 - k * 199) + ',' + Math.round(247 - k * 179) + ');color:' + (k > .45 ? '#fff' : '#3A4560') + '">' + v + '</div>'; }).join(''); });
    h += '</div><div class="nt">Cada columna es una semana (la fecha es su domingo). Una fila que se aclara hacia la derecha es una sección que se enfría. Cuenta lo que capturó la estructura de cada sección.</div></div>' +
      '<div class="db-c db-w2" style="display:flex;flex-direction:column;gap:6px"><div class="hd"><h2>Estructura que falta por sección</h2><span class="sub">activos / necesarios</span></div>' +
      cel.map(c => { const f = c.f, rr = f.nec ? f.act / f.nec : 1, cc = rr >= .7 ? DB.OK : rr >= .5 ? DB.WARN : DB.BAD; return '<div class="db-eq"><b class="s">' + esc(f.s) + '</b><div class="m"><i style="width:' + Math.min(100, Math.round(rr * 100)) + '%;background:' + cc + '"></i></div><div class="v"><b>' + f.act + '</b>' + (f.nec ? ' de ' + f.nec : '') + '</div></div>'; }).join('') + '</div></div>';
  }
  setTimeout(() => dbListaNominal(r), 0);
  return h + '</div>';
}

// Lista nominal por sección (viene del archivo geo del municipio, el mismo que usa el Mapa)
async function dbListaNominal(r) {
  try {
    const celdas = document.querySelectorAll('.db-tb td.ln'); if (!celdas.length) return;
    const nom = String(r.nombre || '').toUpperCase();
    const mun = (typeof LISTA !== 'undefined' && LISTA.find(x => String(x).toUpperCase() === nom)) || (typeof MUN !== 'undefined' ? MUN : '');
    if (!mun) return;
    const resp = await fetch('geo/' + encodeURIComponent(String(mun).replace(/ /g, '_')) + '.json'); if (!resp.ok) return;
    const geo = await resp.json();
    celdas.forEach(td => { const g = geo[td.dataset.s]; if (g && g.ln != null) td.textContent = NF.format(g.ln); });
  } catch (e) { /* si no carga, se queda el guion */ }
}



// Botón Ocultar / Mostrar en cada cuadro y gráfica de Avance. Se recuerda por título (en este navegador) y se vuelve a poner cada vez que Avance se redibuja.
function avPlegables(raiz) {
  const leer = k => { try { return localStorage.getItem(k) === '1'; } catch (_) { return false; } };
  const guardar = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (_) {} };
  raiz.querySelectorAll('.db-c, .card, .nv-bl').forEach(c => {
    const h2 = c.querySelector(':scope > h2, :scope > .hd > h2, :scope > .nv-mh > h2'); if (!h2 || c.dataset.plega) return;
    c.dataset.plega = '1';
    let cab = h2.parentElement;
    if (cab === c) {   // el título está suelto: se le arma una cabecera
      cab = document.createElement('div'); cab.className = 'hd'; cab.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:6px';
      c.insertBefore(cab, h2); cab.appendChild(h2);
    }
    const resto = Array.from(c.children).filter(x => x !== cab), k = 'av_oculta_' + h2.textContent.trim().slice(0, 40);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sec sm av-plega';
    const poner = o => { resto.forEach(x => { x.style.display = o ? 'none' : ''; }); b.textContent = o ? '▼ Mostrar' : '▲ Ocultar'; b.title = (o ? 'Mostrar: ' : 'Ocultar: ') + h2.textContent.trim(); };
    b.onclick = () => { const o = resto.length && resto[0].style.display !== 'none'; guardar(k, o); poner(o); };
    cab.appendChild(b); poner(leer(k));
  });
}
