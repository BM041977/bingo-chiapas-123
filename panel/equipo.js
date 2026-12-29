'use strict';
/* Pestaña «Estructura»: promotores, coordinadores seccionales, claves de sección, límites, metas y bitácora. Habla con las acciones equipo_* del servidor (v30 a v33). */
const EQ = { casa: null, verCasa: '', mun: '', d: null, vista: 'act', editando: '', nuevo: false, clave: null, claveSec: null, bita: null, f: { rol: '', sec: '', q: '' } };
const eqNum = (v) => NF.format(+v || 0);
const eqCaja = (v) => (+v ? NF.format(+v) : '');      // para escribir en una caja: 16,314 (vacío si es 0)
// Separa los miles con coma mientras se escribe y conserva el cursor
function eqMiles(i) {
  i.addEventListener('input', () => {
    const pos = i.selectionStart, largo = i.value.length, d = i.value.replace(/\D/g, ''), f = d ? NF.format(+d) : '';
    i.value = f; const n = Math.max(0, pos + f.length - largo); try { i.setSelectionRange(n, n); } catch (_) {}
  });
}

async function eqApi(accion, datos) { return api(accion, Object.assign({ clave: CLAVE, mun: EQ.mun }, datos || {})); }

function vistaEquipo() {
  const el = $('p-equipo');
  if (!el.dataset.listo) {
    el.dataset.listo = '1';
    el.innerHTML = (function () { return '<div class="nv-hd"><div><div class="nv-k">Estructura de Promoción</div><h1>' + (ROL === 'admin' ? 'Municipios de Chiapas' : esc(MUN)) + '</h1><div class="nv-s">Promotores, coordinadores y metas por sección</div>' + (ROL === 'admin' ? '<div class="nv-ver-sel">Ver: <select id="eq-mun"><option value="">Elige un municipio…</option>' + LISTA.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') + '</select></div>' : '') + '</div></div>'; })() +
      '<div id="eq-msg"></div><div id="eq-cuerpo"></div>';
    if (ROL === 'admin') $('eq-mun').onchange = () => { eqReset($('eq-mun').value); eqCargar(); };
  }
  eqReset(ROL === 'admin' ? $('eq-mun').value : MUN);
  eqCargar();
}
function eqReset(mun) { Object.assign(EQ, { mun, d: null, vista: 'act', editando: '', nuevo: false, clave: null, claveSec: null, bita: null }); $('eq-cuerpo').innerHTML = ''; aviso($('eq-msg'), ''); }

async function eqCargar(okMsg) {
  const mun = EQ.mun;
  if (!mun) return;
  try {
    const d = await eqApi('equipo_listar');
    if (mun !== EQ.mun) return;
    EQ.d = d; aviso($('eq-msg'), okMsg || '', 'ok'); eqPintar();
  } catch (e) { aviso($('eq-msg'), e.message, 'bad'); }
}
// Hace una acción y vuelve a leer la lista; deja el mensaje en pantalla
async function eqHacer(accion, datos, okMsg, msgId) {
  aviso($(msgId || 'eq-msg'), 'Guardando…', 'warn');
  try { const r = await eqApi(accion, datos); await eqCargar(okMsg); return r || {}; }
  catch (e) { aviso($(msgId || 'eq-msg'), e.message, 'bad'); return null; }
}

function eqRing(id, titulo, grande, v, sub, pct) {      // tarjeta con anillo; con id la usa el simulador de metas
  let h = nvTarjeta('', titulo, grande, sub, pct, '', id).replace('class="nv-big"', 'class="nv-big n"');
  return id ? h.replace('id="' + id + '"', 'id="' + id + '" data-v="' + (+v || 0) + '"') : h;
}
function eqPintar() {
  const d = EQ.d; if (!d) return;
  const act = d.promotores.filter(p => p.estado === 'ACTIVO'), pend = d.promotores.filter(p => p.estado === 'PENDIENTE'), baja = d.promotores.filter(p => p.estado === 'BAJA' || p.estado === 'RECHAZADO');
  if (EQ.claveSec) { const s = d.secciones.find(x => x.seccion === EQ.claveSec.seccion); EQ.claveSec = s ? { seccion: s.seccion, clave: s.clave } : null; }
  const pp = d.porPromotor || 0, nec = d.promotoresNecesarios, kpiV = (id, n, t) => kpi(n, t).replace('<div class="kpi">', '<div class="kpi" id="' + id + '" data-v="' + (+String(n).replace(/\D/g, '') || 0) + '">');
  const rEq = nec ? act.length / nec : 1, colEq = !pp ? '#888888' : rEq >= .8 ? '#3A9163' : rEq >= .5 ? '#A8741A' : '#C23B2B';
  let h = '<div class="card"><div class="fila" style="justify-content:space-between"><h2 style="margin:0">Estructura de Promoción · ' + esc(d.municipio) + '</h2><button class="btn sm" id="eq-nuevo">+ Agregar</button></div>' +
    '<div class="nv-rings eq-rings" style="margin:10px 0 6px">' +
    eqRing('k-meta', 'META DEL MUNICIPIO', eqNum(d.metaMunicipio), d.metaMunicipio, 'repartida entre secciones: ' + eqNum(d.sumaMetasSecciones), d.metaMunicipio ? Math.min(100, d.sumaMetasSecciones * 100 / d.metaMunicipio) : 0) +
    eqRing('k-pp', 'PROMOVIDOS POR PROMOTOR', pp ? eqNum(pp) : '—', pp, 'lo que le toca a cada uno', null) +
    eqRing('k-nec', 'PROMOTORES NECESARIOS', pp ? eqNum(nec) : '—', nec, 'meta entre promovidos por promotor', null) +
    eqRing('', 'ESTRUCTURA ARMADA', eqNum(act.length) + (pp ? ' / ' + eqNum(nec) : ''), 0, pp ? (act.length < nec ? 'faltan ' + eqNum(nec - act.length) : 'estructura completa') : 'sin promovidos por promotor', pp && nec ? Math.min(100, act.length * 100 / nec) : 0) +
    '</div>' +
    '<div class="eq-resumen"><span>Metas repartidas entre las secciones: <b>' + eqNum(d.sumaMetasSecciones) + '</b> de ' + eqNum(d.metaMunicipio) + (d.metaMunicipio ? ' · faltan por repartir <b>' + eqNum(Math.max(0, d.metaMunicipio - d.sumaMetasSecciones)) + '</b>' : '') + '</span><button class="lnk" id="eq-ajustes-b">Editar</button></div>' +
    '<div id="eq-ajustes" hidden><div class="fila" style="flex-wrap:wrap;gap:12px">' +
    '<div style="flex:1;min-width:200px"><label for="eq-meta">Meta del municipio</label><div class="fila"><input class="txt" id="eq-meta" inputmode="numeric" value="' + eqCaja(d.metaMunicipio) + '"><button class="btn sec sm" id="eq-meta-g">Guardar</button></div></div>' +
    '<div style="flex:1;min-width:200px"><label for="eq-pp">Promovidos por promotor (de 10 a 50)</label><div class="nota" style="font-size:12px;color:#5A5A5A;margin:0 0 4px">Solo para calcular cuántos promotores necesitas. No limita el registro de promovidos.</div><div class="fila"><input class="txt" id="eq-pp" inputmode="numeric" value="' + eqCaja(pp) + '"><button class="btn sec sm" id="eq-pp-g">Guardar</button></div></div></div>' + '</div>' +
    '<div id="eq-ajuste-msg"></div>' +
    '';
  h += '</div>';
  if (EQ.clave) h += eqCajaClave();
  if (EQ.nuevo) h += eqFormNuevo();
  h += '<div class="tabs nav" id="eq-vistas" style="margin-bottom:12px">' + [['act', 'Estructura (' + act.length + ')'], ['pen', 'Por aprobar' + (pend.length ? ' <span class="pcnt">' + pend.length + '</span>' : ' (0)')], ['sec', 'Metas y claves'], ['baja', 'Bajas (' + baja.length + ')'], ['bit', 'Historial']]
    .map(v => '<button data-v="' + v[0] + '"' + (EQ.vista === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>').join('') + '</div>';
  if (EQ.vista === 'act') h += eqTablaProm(act, false);
  else if (EQ.vista === 'pen') h += eqTablaPend(pend);
  else if (EQ.vista === 'baja') h += eqTablaProm(baja, true);
  else if (EQ.vista === 'sec') h += eqTablaSec(d, pp);
  else h += '<div class="card" id="eq-bit"><p class="sub">Cargando…</p></div>';
  $('eq-cuerpo').innerHTML = h;
  eqEnlazar(); eqPlegables(); eqFiltros(); eqFiltrosSec();
  if (EQ.vista === 'bit') eqBitacora();
}

/** Ocultar / mostrar la Estructura y la tabla de Secciones; se recuerda cómo se dejó. */
function eqPlegables() {
  const guardado = (k) => { try { return localStorage.getItem(k) === '1'; } catch (_) { return false; } };
  const poner = (k, v) => { try { localStorage.setItem(k, v ? '1' : '0'); } catch (_) {} };
  const armar = (card, cabecera, clave, titulo) => {
    if (!card || card.dataset.plega) return; card.dataset.plega = '1';
    const resto = Array.from(card.children).filter(x => x !== cabecera);
    const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sec sm'; b.style.marginLeft = '8px';
    const aplicar = (oculto) => { resto.forEach(x => { x.style.display = oculto ? 'none' : ''; }); b.textContent = oculto ? '▼ Mostrar' : '▲ Ocultar'; b.title = (oculto ? 'Mostrar ' : 'Ocultar ') + titulo; };
    b.onclick = () => { const nuevo = resto[0] && resto[0].style.display !== 'none'; poner(clave, nuevo); aplicar(nuevo); };
    cabecera.appendChild(b); aplicar(guardado(clave));
  };
  const h2 = Array.from(document.querySelectorAll('#eq-cuerpo h2')).find(x => /^Estructura de Promoción ·/.test(x.textContent));
  if (h2) armar(h2.closest('.card'), h2.parentElement, 'eq_oculta_estructura', 'la estructura');
  const sec = document.getElementById('eq-sec-msg');
  if (sec) {
    const card = sec.closest('.card'), cab = document.createElement('div');
    if (card && !card.dataset.plega) {
      cab.className = 'fila'; cab.style.cssText = 'justify-content:space-between;margin-bottom:8px'; cab.innerHTML = '<h2 style="margin:0">Metas y claves por sección</h2>';
      card.insertBefore(cab, card.firstChild); armar(card, cab, 'eq_oculta_secciones', 'las secciones');
    }
  }
}

/** Casa de la persona (solo la ve el Panel): enlace en su renglón y el mapa debajo cuando se abre. */
const eqCasaLink = (p) => p.lat && p.lng ? ' · <button class="lnk" data-casa="' + esc(p.id) + '">📍 ' + (EQ.verCasa === p.id ? 'Ocultar casa' : 'Ver casa') + '</button>' : '';
const eqCasaFila = (p, n) => EQ.verCasa === p.id && p.lat && p.lng ? '<tr><td colspan="' + n + '" style="background:#FAF8F3"><div id="eq-casa-ver"></div></td></tr>' : '';
const eqRolChip = (r) => '<span class="rol ' + (r === 'COORDINADOR' ? 'rol-c' : r === 'PROMOTOR' ? 'rol-p' : 'rol-o') + '">' + esc(eqRolTxt(r)) + '</span>';
const eqRolTxt = (r) => r === 'COORDINADOR' ? 'Coordinador Seccional' : r === 'PROMOTOR' ? 'Promotor' : 'Clave propia';
// Barra de filtros (cargo, sección, buscador) y atributos de fila: la usan Activos, Pendientes y Bajas
// Barra de filtros (cargo, sección, buscador) y atributos de fila: la usan Activos, Pendientes y Bajas
function eqBarraFiltros(L) {
  const nC = L.filter(p => p.rol === 'COORDINADOR').length, nP = L.filter(p => p.rol === 'PROMOTOR').length;
  const secsL = Array.from(new Set([].concat(...L.map(p => p.secciones || [])))).sort((a, b) => a - b);
  return '<div class="eq-filtros"><div class="tabs" id="eq-fr">' +
    [['', 'Todos (' + L.length + ')'], ['COORDINADOR', 'Coordinadores (' + nC + ')'], ['PROMOTOR', 'Promotores (' + nP + ')']].map(v => '<button data-fr="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>' +
    '<select id="eq-fs"><option value="">Todas las secciones</option>' + secsL.map(x => '<option value="' + esc(x) + '">Sección ' + esc(x) + '</option>').join('') + '</select>' +
    '<input class="txt" id="eq-fq" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar por nombre o teléfono"><span class="sub" id="eq-fn"></span></div>';
}
const eqFilaAttr = (p) => ' class="eq-fila r-' + (p.rol === 'COORDINADOR' ? 'c' : p.rol === 'PROMOTOR' ? 'p' : 'o') + '" data-rol="' + esc(p.rol || '') + '" data-sec="' + esc((p.secciones || []).join(',')) + '" data-q="' + esc(sinAcento(p.nombre + ' ' + (p.telefono || ''))) + '"';
function eqTablaProm(L, bajas) {
  if (!L.length) return '<div class="card"><p class="sub">' + (bajas ? 'Nadie ha sido dado de baja.' : 'Todavía no hay personas. Usa «+ Agregar».') + '</p></div>';
  let h = '<div class="card tabla">' + (bajas ? '' : '<h2 style="margin:0 0 10px">Coordinadores y Promotores de Sección</h2>') + eqBarraFiltros(L) +
    '<table class="eq-t5"><tr><th>Nombre</th><th>Cargo</th><th>Teléfono</th><th>Sección</th><th></th></tr>';
  L.forEach(p => {
    const nuevo = !!p.rol, casa = p.lat && p.lng ? '<button class="lnk" data-casa="' + esc(p.id) + '">📍 ' + (EQ.verCasa === p.id ? 'Ocultar casa' : 'Ver casa') + '</button>' : '';
    h += '<tr' + eqFilaAttr(p) + '><td><b>' + esc(p.nombre) + '</b>' +
      (bajas ? '<div class="sub">' + (p.estado === 'RECHAZADO' ? 'rechazado' : 'baja ' + esc(p.baja || '')) + (p.motivo ? ' · ' + esc(p.motivo) : '') + '</div>' : '') + '</td>' +
      '<td data-l="Cargo">' + eqRolChip(p.rol) + '</td>' +
      '<td data-l="Teléfono">' + esc(p.telefono || 'sin teléfono') + (casa ? '<div class="sub">' + casa + '</div>' : '') + '</td>' +
      '<td data-l="Sección">' + (p.secciones.length ? esc(p.secciones.join(', ')) : '<span class="sub">sin sección</span>') + '</td>' +
      '<td class="eq-acc" style="white-space:nowrap">' +
      (bajas ? (p.estado === 'BAJA' ? '<button class="lnk" data-re="' + esc(p.id) + '">Reactivar</button>' : '') : nuevo ? '<button class="lnk" data-ed="' + esc(p.id) + '">Editar</button> <button class="lnk baja" data-bj="' + esc(p.id) + '">Dar de baja</button>' : '<button class="lnk" data-ed="' + esc(p.id) + '">Editar</button>') + '</td></tr>';
    if (EQ.editando === p.id && !bajas) h += '<tr><td colspan="5" style="background:#FAF8F3">' + (nuevo ? eqFormEditar(p) : eqFormulario(p)) + '</td></tr>';
    h += eqCasaFila(p, 5);
  });
  return h + '</table></div>';
}

// Filtros de la lista de activos: solo ocultan filas, no vuelven a pintar (así no se pierde el cursor al escribir)
function eqFiltros() {
  const bar = document.getElementById('eq-fr'); if (!bar) return;
  const F = EQ.f, filas = Array.from(document.querySelectorAll('tr.eq-fila'));
  const aplicar = () => {
    const q = sinAcento(F.q || '').trim(); let n = 0;
    bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.fr === F.rol));
    filas.forEach(tr => {
      const ok = (!F.rol || tr.dataset.rol === F.rol) && (!F.sec || tr.dataset.sec.split(',').includes(F.sec)) && (!q || tr.dataset.q.includes(q));
      tr.hidden = !ok; if (ok) n++;
      for (let x = tr.nextElementSibling; x && !x.classList.contains('eq-fila'); x = x.nextElementSibling) x.hidden = !ok;
    });
    $('eq-fn').textContent = (F.rol || F.sec || q) ? 'Mostrando ' + n + ' de ' + filas.length : '';
  };
  bar.onclick = e => { const b = e.target.closest('button[data-fr]'); if (b) { F.rol = b.dataset.fr; aplicar(); } };
  $('eq-fs').value = F.sec; $('eq-fs').onchange = () => { F.sec = $('eq-fs').value; aplicar(); };
  $('eq-fq').value = F.q; $('eq-fq').oninput = () => { F.q = $('eq-fq').value; aplicar(); };
  aplicar();
}

// Filtros de la pestaña Secciones (ocultan filas, no vuelven a pintar)
function eqFiltrosSec() {
  const bar = document.getElementById('es-fr'); if (!bar) return;
  const F = { t: '', q: '' }, filas = Array.from(document.querySelectorAll('tr.es-fila'));
  const aplicar = () => {
    const q = sinAcento(F.q).trim(); let n = 0;
    bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.fr === F.t));
    filas.forEach(tr => { const ok = (!F.t || (F.t === 'sin' ? tr.dataset.sin : tr.dataset.inc)) && (!q || tr.dataset.q.includes(q)); tr.hidden = !ok; const nx = tr.nextElementSibling; if (nx && nx.classList.contains('es-det')) nx.hidden = !ok; if (ok) n++; });
    $('es-fn').textContent = (F.t || q) ? 'Mostrando ' + n + ' de ' + filas.length : '';
  };
  bar.onclick = e => { const b = e.target.closest('button[data-fr]'); if (b) { F.t = b.dataset.fr; aplicar(); } };
  $('es-fq').oninput = () => { F.q = $('es-fq').value; aplicar(); };
  aplicar();
}

function eqTablaPend(L) {
  if (!L.length) return '<div class="card"><p class="sub">No hay registros por aprobar.</p></div>';
  let h = '<div class="card tabla"><p class="sub" style="margin:0 0 8px">Se registraron solos con la clave de su sección. Mientras no los apruebes no pueden entrar. El coordinador seccional aprueba a sus promotores; tú, a los coordinadores.</p><div id="eq-pen-msg"></div>' + eqBarraFiltros(L) + '<table class="eq-t6"><tr><th>Nombre</th><th>Cargo</th><th>Teléfono</th><th>Sección</th><th>Registrado</th><th></th></tr>';
  L.forEach(p => {
    const casa = p.lat && p.lng ? '<button class="lnk" data-casa="' + esc(p.id) + '">📍 ' + (EQ.verCasa === p.id ? 'Ocultar casa' : 'Ver casa') + '</button>' : '';
    h += '<tr' + eqFilaAttr(p) + '><td><b>' + esc(p.nombre) + '</b>' + (p.seccionCred ? '<div class="sub">credencial de la sección ' + esc(p.seccionCred) + '</div>' : '') + '</td>' +
      '<td data-l="Cargo">' + eqRolChip(p.rol) + '</td><td data-l="Teléfono">' + esc(p.telefono || 'sin teléfono') + (casa ? '<div class="sub">' + casa + '</div>' : '') + '</td>' +
      '<td data-l="Sección">' + esc(p.secciones.join(', ')) + '</td><td class="sub" data-l="Registrado">' + esc(p.alta) + '</td>' +
      '<td class="eq-acc" style="white-space:nowrap"><button class="btn sm" style="margin:0 6px 0 0" data-ap="' + esc(p.id) + '">Aprobar</button><button class="lnk mal" data-rz="' + esc(p.id) + '">Rechazar</button></td></tr>' + eqCasaFila(p, 6);
  });
  return h + '</table></div>';
}

/** Suma de lo que pide cada sección (su meta ÷ promovidos por promotor, redondeado hacia arriba). */
const eqSumaPiden = (d) => { const pp = d.porPromotor || 0; return pp ? d.secciones.reduce((t, s) => t + (s.meta ? Math.ceil(s.meta / pp) : 0), 0) : 0; };
/** Vista previa del máximo del contrato: no guarda nada; reparte proporcional a lo que pide la meta de cada sección. */
function eqVistaMax(d, N) {
  const pp = d.porPromotor || 0, nec = d.promotoresNecesarios || 0;
  if (!N) return '<div class="nota" style="margin-top:8px">Vista previa: sin máximo = sin tope. Pulsa Guardar para quitarlo.</div>';
  if (!pp) return '<div class="nota" style="margin-top:8px">Primero escribe cuántos promovidos por promotor para poder calcular la vista previa.</div>';
  const pide = d.secciones.map(s => ({ s: s.seccion, meta: s.meta || 0, nec: s.meta ? Math.ceil(s.meta / pp) : 0 })), tot = pide.reduce((t, x) => t + x.nec, 0);
  // reparto proporcional (mayor residuo) para que la suma sea exactamente N
  const base = pide.map(x => { const q = tot ? x.nec * N / tot : 0; return { x, v: Math.floor(q), r: q - Math.floor(q) }; });
  let resto = tot ? N - base.reduce((t, b) => t + b.v, 0) : 0;
  base.slice().sort((a, b) => b.r - a.r).forEach(b => { if (resto > 0 && b.x.nec) { b.v++; resto--; } });
  const cubre = nec ? Math.round(N * 100 / nec) : 0;
  let h = '<div class="card" style="margin-top:10px;border-color:var(--gold)"><b>Vista previa (todavía no guardado)</b><div class="sub" style="margin:6px 0">' +
    'Suma de lo que piden las secciones: <b>' + eqNum(tot) + '</b>' + (N !== tot ? ' <button class="lnk" id="eq-usar-suma" data-n="' + tot + '">Usar este total</button>' : ' · es justo el total que pondrías') + '<br>' +
    'Necesarios por la meta: <b>' + eqNum(nec) + '</b> · Total que pondrías: <b>' + eqNum(N) + '</b> · cubre el <b>' + cubre + ' %</b> · ' +
    (N < nec ? 'faltarían <b>' + eqNum(nec - N) + '</b> promotores' : N > nec ? 'sobrarían <b>' + eqNum(N - nec) + '</b> sobre lo que pide la meta' : 'justo lo que pide la meta') + '<br>' +
    'Registros asignados hoy: ' + eqNum(d.limiteRepartido || 0) + (N < (d.limiteRepartido || 0) ? ' <span style="color:var(--bad)">· ya hay repartido más que este máximo</span>' : '') + '</div>';
  if (tot) h += '<div style="max-height:240px;overflow:auto"><table><tr><th>Sección</th><th class="num">Meta</th><th class="num">Piden</th><th class="num">Reparto propuesto</th></tr>' +
    base.map(b => '<tr><td>' + esc(b.x.s) + '</td><td class="num">' + eqNum(b.x.meta) + '</td><td class="num">' + b.x.nec + '</td><td class="num"><b>' + b.v + '</b></td></tr>').join('') + '</table></div>';
  return h + '<div class="fila" style="margin-top:10px;flex-wrap:wrap"><button class="btn sm" id="eq-max-ap">Guardar total y aplicar este reparto</button></div><div class="sub" style="margin-top:6px">«Guardar» (arriba) guarda solo el total. Con el botón de aquí también se ponen en cada sección los registros permitidos de «Reparto propuesto» (las que quedan en 0 se dejan sin tope). El candidato puede ajustarlos después en la pestaña Secciones.</div></div>';
}

/** Guarda el total y luego el límite de cada sección según la vista previa; se detiene en el primer error. */
async function eqAplicarReparto(N) {
  const d = EQ.d, pp = d.porPromotor || 0, msg = 'eq-ajuste-msg';
  const pide = d.secciones.map(s => ({ s: s.seccion, nec: s.meta && pp ? Math.ceil(s.meta / pp) : 0 })), tot = pide.reduce((t, x) => t + x.nec, 0);
  if (!N || !tot) return aviso($(msg), 'Escribe un total mayor que 0 y asegúrate de que haya metas por sección.', 'bad');
  const base = pide.map(x => { const q = x.nec * N / tot; return { x, v: Math.floor(q), r: q - Math.floor(q) }; });
  let resto = N - base.reduce((t, b) => t + b.v, 0);
  base.slice().sort((a, b) => b.r - a.r).forEach(b => { if (resto > 0 && b.x.nec) { b.v++; resto--; } });
  const lista = base.filter(b => b.v > 0);
  if (!confirm('Se guardará el total ' + N + ' y los registros permitidos de ' + lista.length + ' secciones. ¿Continuar?')) return;
  try {
    aviso($(msg), 'Guardando el total…', 'warn');
    await eqApi('equipo_maximo', { valor: String(N) });
    // primero las que bajan y luego las que suben, para no pasar del total en ningún momento
    const orden = lista.slice().sort((a, b) => (a.v - (d.secciones.find(z => z.seccion === a.x.s).limite || 0)) - (b.v - (d.secciones.find(z => z.seccion === b.x.s).limite || 0)));
    for (let i = 0; i < orden.length; i++) {
      aviso($(msg), 'Guardando registros permitidos… ' + (i + 1) + ' de ' + orden.length, 'warn');
      await eqApi('equipo_limite', { seccion: orden[i].x.s, valor: String(orden[i].v) });
    }
    await eqCargar('Total ' + N + ' guardado y registros permitidos aplicados en ' + orden.length + ' secciones.');
  } catch (e) { aviso($(msg), e.message + ' (Se detuvo; lo ya guardado se queda.)', 'bad'); await eqCargar(); aviso($(msg), e.message + ' (Se detuvo; lo ya guardado se queda.)', 'bad'); }
}

/** Simulador: mientras escribes, las tarjetas de arriba muestran cómo quedarían (y el valor de antes). No guarda nada. */
const eqNumIn = (id) => { const e = document.getElementById(id); return e ? +String(e.value).replace(/\D/g, '') : 0; };
function eqSimularKpis() {
  const d = EQ.d, pp0 = d.porPromotor || 0, M = eqNumIn('eq-meta') || d.metaMunicipio || 0, P = eqNumIn('eq-pp') || pp0, N = eqNumIn('eq-max');
  const suma = (pp) => pp ? d.secciones.reduce((t, s) => t + (s.meta ? Math.ceil(s.meta / pp) : 0), 0) : 0;
  const nuevo = {
    'k-meta': M, 'k-pp': P || 0, 'k-nec': P ? Math.ceil(M / P) : 0,
    'k-tot': N || (d.maximo ? d.maximo : suma(P))
  };
  Object.keys(nuevo).forEach(id => {
    const k = document.getElementById(id); if (!k) return;
    const antes = +k.dataset.v, cambia = nuevo[id] !== antes;
    k.querySelector('.n').textContent = eqNum(nuevo[id]);
    k.classList.toggle('sim', cambia);
    let z = k.querySelector('.ant'); if (!z) { z = document.createElement('div'); z.className = 'ant'; (k.querySelector('.nv-tx') || k).appendChild(z); }
    const x = nuevo[id] - antes;
    z.textContent = !cambia ? '' : 'Antes: ' + eqNum(antes) + ' (' + (x > 0 ? '+' : '−') + eqNum(Math.abs(x)) + ')';
  });
}

/** Liga y QR (svg) de la clave de una sección: abre el Escáner con el municipio y la clave ya puestos. */
function eqQrSvg(c) {
  const base = location.href.split('?')[0].split('#')[0].replace(/panel\/(index\.html)?$/, '') + 'app/';
  const link = base + '?m=' + encodeURIComponent(String(EQ.mun).replace(/ /g, '_')) + '&k=' + encodeURIComponent(c.clave);
  const qr = qrcode(0, 'M'); qr.addData(link); qr.make();
  return { link, svg: qr.createSvgTag({ cellSize: 10, margin: 2, scalable: true }) };
}
function eqTablaSec(d, pp) {
  let h = '';
  const info = d.secciones.map(s => { const nec = s.promotoresNecesarios != null ? s.promotoresNecesarios : (pp && s.meta ? Math.ceil(s.meta / pp) : 0); return { s, nec, inc: nec > 0 && s.equipo < nec }; });
  const nSin = info.filter(x => !x.s.coordinador).length, nInc = info.filter(x => x.inc).length;
  h += (ROL === 'admin' ? '<div class="card" id="ln-card">' + lnHtml() + '</div>' : '') + '<div class="card tabla"><div class="eq-filtros"><div class="tabs" id="es-fr">' +
    [['', 'Todas (' + info.length + ')'], ['sin', 'Sin coordinador (' + nSin + ')'], ['inc', 'Estructura incompleta (' + nInc + ')']].map(v => '<button data-fr="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>' +
    '<input class="txt" id="es-fq" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar sección o persona"><span class="sub" id="es-fn"></span></div>' +
    '<details class="eq-ayuda"><summary>¿Qué significa cada columna?</summary><p class="sub">La meta de cada sección la comparten todos sus promotores. «Meta Promotores» es cuántos promotores pide la sección. Sale de su meta de promovidos entre los promovidos por promotor (el coordinador no cuenta), pero el candidato puede escribirla a mano con el lápiz; si la deja vacía, vuelve a calcularse sola. Cómo van contra esa meta (promovidos capturados y estructura armada) se ve en Avance.</p></details>' +
    '<div id="eq-sec-msg"></div><table class="es-t"><tr><th>Sección</th><th>Coordinador</th><th>Nombre</th><th class="num">Lista Nominal</th><th class="num">Meta Promotores</th><th class="num">Meta Promovidos por Sección</th><th>Clave</th></tr>';
  info.forEach(({ s, nec, inc }) => {
    const r = nec ? s.equipo / nec : 1, col = !nec ? '#888888' : r >= .8 ? '#3A9163' : r >= .5 ? '#A8741A' : '#C23B2B', n = s.promotores.length;
    h += '<tr class="es-fila" data-sin="' + (s.coordinador ? '' : '1') + '" data-inc="' + (inc ? '1' : '') + '" data-q="' + esc(sinAcento(s.seccion + ' ' + (s.coordinador ? s.coordinador.nombre : '') + ' ' + s.promotores.map(x => x.nombre).join(' '))) + '"><td><b>' + esc(s.seccion) + '</b></td><td>' +
      (s.coordinador ? '<div class="nm"><span class="chc">' + esc(s.coordinador.nombre) + '</span></div>' : '<span class="rol rol-mal">Sin coordinador</span>') + (s.pendientes ? '<div class="pend-n">' + s.pendientes + ' por aprobar</div>' : '') +
      '</td><td' + (n ? '' : ' class="es-vac"') + '>' + (n ? '<div class="nm">' + s.promotores.map(x => '<span class="chp">' + esc(x.nombre) + '</span>').join('') + '</div>' : '<span class="sub">—</span>') + 
            '</td><td class="num es-cap" data-l="Lista Nominal"><span class="vt">' + (s.listaNominal ? eqNum(s.listaNominal) : '—') + '</span>' + (s.listaEditable ? '<button class="lnk lap" data-lap title="Editar lista nominal">✎</button><span class="ed" hidden><input class="txt" style="padding:6px 8px;font-size:14px;text-align:right;width:80px" inputmode="numeric" data-sl="' + esc(s.seccion) + '" value="' + eqCaja(s.listaNominal) + '"><button class="lnk" data-slg="' + esc(s.seccion) + '">Guardar</button></span>' : '') +
            '</td><td class="num es-cap" data-l="Meta Promotores"><span class="vt"><b>' + (nec ? eqNum(nec) : '—') + '</b>' + (s.promotoresManual ? '<span class="sub" title="Escrita a mano"> ·</span>' : '') + '</span><button class="lnk lap" data-lap title="Editar meta de promotores">✎</button><span class="ed" hidden><input class="txt" style="padding:6px 8px;font-size:14px;text-align:right;width:70px" inputmode="numeric" data-sp="' + esc(s.seccion) + '" value="' + (s.promotoresManual ? nec : '') + '" placeholder="' + (nec || '') + '"><button class="lnk" data-spg="' + esc(s.seccion) + '">Guardar</button></span>' +
      '</td><td class="num es-cap" data-l="Meta"><span class="vt">' + (s.meta ? eqNum(s.meta) : '—') + '</span><button class="lnk lap" data-lap title="Editar meta">✎</button><span class="ed" hidden><input class="txt" style="padding:6px 8px;font-size:14px;text-align:right;width:80px" inputmode="numeric" data-sm="' + esc(s.seccion) + '" value="' + eqCaja(s.meta) + '"><button class="lnk" data-sg="' + esc(s.seccion) + '">Guardar</button></span>' +
      '</td>' +
      '<td><button class="btn sec sm" style="margin:0" data-vk="' + esc(s.seccion) + '">🔑 Clave</button>' + (ROL === 'admin' ? '<br><button class="btn sm" style="margin:6px 0 0" data-etq="' + esc(s.seccion) + '">🏷 Etiquetas</button>' : '') + '</td></tr>';
    if (EQ.claveSec && EQ.claveSec.seccion === s.seccion) {
      let svg = ''; try { svg = eqQrSvg(EQ.claveSec).svg; } catch (x) { }
      h += '<tr class="es-det"><td colspan="7"><div class="kc"><div class="kqr">' + (svg ? svg.replace('<svg', '<svg style="width:100%;height:auto;display:block"') : '<span class="sub">No pude armar el QR.</span>') + '</div>' +
        '<div class="kd"><div class="sub">Clave de la sección ' + esc(s.seccion) + '</div><div class="kcl"><code class="cl" id="k-cl" style="font-size:26px;letter-spacing:4px">••••••</code> <button class="lnk" id="k-ver">Ver</button></div>' +
        '<div class="sub">Para el coordinador de la sección. Él se la da a sus promotores.</div>' +
        '<div class="fila" style="margin-top:10px"><button class="btn sm" id="k-share" style="margin:0">Copiar tarjeta</button><button class="btn sec sm" id="k-txt" style="margin:0">Copiar texto con la liga</button>' + (ROL === 'admin' ? '<button class="btn sec sm" id="k-cambiar" style="margin:0">Cambiar clave</button>' : '') + '</div><div id="k-msg"></div>' +
        '</div></div></td></tr>';
    }
  });
  return h + '</table></div>';
}
function eqFormulario(p) {
  const nuevo = !p, d = EQ.d, sel = new Set(nuevo ? [] : p.secciones), v = (x) => esc(nuevo ? '' : x || '');
  let h = '<div class="' + (nuevo ? 'card' : '') + '" id="eq-form">' + (nuevo ? '<h2>Agregar promotor</h2><p class="sub">Escribe los datos de su credencial. Al terminar se muestra su clave una sola vez.</p>' : '') +
    '<div class="campos"><div class="full"><label>Nombre completo</label><input class="txt" id="f-nombre" autocomplete="off" value="' + v(p && p.nombre) + '"' + (nuevo ? '' : ' disabled') + '></div>' +
    '<div class="full"><label>Dirección (de su credencial)</label><input class="txt" id="f-dir" autocomplete="off" value="' + v(p && p.direccion) + '"></div>' +
    '<div><label>Sección de su credencial</label><input class="txt" id="f-cred" inputmode="numeric" maxlength="4" value="' + v(p && p.seccionCred) + '"></div>' +
    '<div><label>Teléfono (10 dígitos)</label><input class="txt" id="f-tel" inputmode="numeric" maxlength="10" value="' + v(p && p.telefono) + '"></div></div>' +
    '<label>Secciones que le tocan <span class="sub">(una sección puede tener más de un promotor)</span></label>' +
    '<input class="txt" id="f-buscar" type="search" placeholder="Buscar sección" autocomplete="off" style="margin-bottom:8px"><div class="chips" id="f-secs" style="max-height:200px;overflow:auto">' +
    d.secciones.map(s => '<label style="margin:0;display:flex;gap:6px;align-items:center;border:1px solid var(--line);border-radius:8px;padding:6px 8px;font-size:13px;color:var(--tx)" data-n="' + esc(s.seccion) + '"><input type="checkbox" style="width:auto" value="' + esc(s.seccion) + '"' + (sel.has(s.seccion) ? ' checked' : '') + '>' +
      esc(s.seccion) + '<span class="sub">' + (s.promotores.length ? s.promotores.length + ' prom.' : 'sin promotor') + '</span></label>').join('') + '</div>' +
    '<div id="f-msg"></div><div class="fila" style="margin-top:12px"><button class="btn" id="f-ok" style="margin:0">' + (nuevo ? 'Dar de alta' : 'Guardar cambios') + '</button><button class="btn sec" id="f-no" style="margin:0">Cancelar</button></div>';
  if (!nuevo) h += '<div class="fila" style="margin-top:10px;gap:14px"><button class="lnk" id="f-clave">Clave nueva</button><button class="lnk mal" id="f-baja">Dar de baja</button></div>';
  return h + '</div>';
}

/** Editar a una persona del modelo nuevo: dirección, sección de credencial, teléfono y casa. El nombre no se cambia aquí. */
function eqFormEditar(p) {
  const v = (x) => esc(x || '');
  return '<div id="eq-form"><div class="campos"><div class="full"><label>Nombre completo</label><input class="txt" id="f-nombre" value="' + v(p.nombre) + '" disabled></div>' +
    '<div class="full"><label>Dirección</label><input class="txt" id="f-dir" autocomplete="off" value="' + v(p.direccion) + '"></div>' +
    '<div class="full"><button type="button" class="btn sec sm" id="f-casa-b" style="margin:0">📍 Marcar la casa en el mapa</button> <span class="sub">Solo lo ven el candidato y tú.</span><div id="f-casa-caja"></div></div>' +
    '<div><label>Sección de su credencial</label><input class="txt" id="f-cred" inputmode="numeric" maxlength="4" value="' + v(p.seccionCred) + '"></div>' +
    '<div><label>Teléfono <span class="sub">(10 dígitos)</span></label><input class="txt" id="f-tel" inputmode="numeric" maxlength="10" value="' + v(p.telefono) + '"></div></div>' +
    '<div id="f-msg"></div><div class="fila" style="margin-top:12px"><button class="btn" id="f-ok" style="margin:0">Guardar cambios</button><button class="btn sec" id="f-no" style="margin:0">Cancelar</button></div></div>';
}

function eqFormNuevo() {
  const d = EQ.d;
  const paso = (n, t) => '<div class="eq-paso"><span class="eq-pn">' + n + '</span><b>' + t + '</b></div>';
  return '<div class="card" id="eq-form"><h2>Registrar persona en la estructura</h2>' +
    '<p class="sub" style="margin:4px 0 12px">Aquí das de alta a un coordinador seccional o a un promotor. Son 3 pasos y al terminar queda activa.</p>' +
    paso(1, '¿Qué cargo tendrá y dónde?') +
    '<div class="campos"><div><label>Cargo</label><select id="f-rol"><option value="COORDINADOR">Coordinador Seccional</option><option value="PROMOTOR">Promotor</option></select></div>' +
    '<div><label>Sección donde trabaja <span class="sub">(la que va a atender)</span></label><select id="f-sec"><option value="">Elige…</option>' + d.secciones.map(s => '<option value="' + esc(s.seccion) + '">' + esc(s.seccion) + (s.coordinador ? ' · coord. ' + esc(s.coordinador.nombre) : '') + '</option>').join('') + '</select></div></div>' +
    '<div class="eq-paso"><span class="eq-pn">2</span><b id="f-datos-t">Sus datos</b></div>' +
    '<div class="msg warn" style="margin:8px 0">Con credencial: toma o sube la foto y revisa lo que se leyó. Sin credencial: escribe los datos a mano.</div>' +
    '<div class="opc"><div class="opc-t">Elige cómo capturar los datos</div><label class="opc-b" for="f-foto">Subir foto de la credencial</label><input type="file" id="f-foto" accept="image/*" style="display:none"><button type="button" class="opc-b" id="f-man">Capturar sin foto</button><div id="f-foto-msg"></div></div>' +
    '<div class="campos"><div class="full"><label>Nombre completo <span class="sub">(primero apellidos, luego nombre)</span></label><input class="txt" id="f-nombre" autocomplete="off"></div>' +
    '<div class="full"><label>Dirección <span class="sub">(como en la credencial, ej. 5A SUR PONIENTE 70)</span></label><input class="txt" id="f-dir" autocomplete="off"><div id="f-dir-msg"></div></div>' +
    '<div class="full"><button type="button" class="btn sec sm" id="f-casa-b" style="margin:0">📍 Marcar la casa en el mapa</button> <span class="sub">Opcional. Solo lo ven el candidato y tú.</span><div id="f-casa-caja"></div></div>' +
    '<div><label>Sección de su credencial <span class="sub">(4 dígitos; si la dejas vacía, se busca por la dirección)</span></label><input class="txt" id="f-cred" inputmode="numeric" maxlength="4"></div>' +
    '<div><label>Teléfono <span class="sub">(10 dígitos, sin espacios)</span></label><input class="txt" id="f-tel" inputmode="numeric" maxlength="10"></div></div>' +
    paso(3, 'Registrar') +
    '<p class="sub" id="f-resumen" style="margin:6px 0">Queda activa al momento. Entra a la aplicación con la clave de su sección y los últimos 4 dígitos de su teléfono.</p>' +
    '<div id="f-msg"></div><div class="fila" style="margin-top:12px"><button class="btn" id="f-ok" style="margin:0">Registrar persona</button><button class="btn sec" id="f-no" style="margin:0">Cancelar</button></div></div>';
}

/** Con el pin de la casa, si «Sección de su credencial» está vacía se llena sola (igual que al leer la credencial o la dirección). */
function eqSecDelPin(r) {
  const c = $('f-cred'); if (!c || !r || !r.sec || c.value.trim()) return;
  c.value = String(r.sec);
  const m = $('f-dir-msg'); if (m) aviso(m, 'La sección ' + (+r.sec) + ' se puso sola a partir del pin. Corrígela si no coincide con su credencial.', 'ok');
}
/** Foto de la credencial dentro de «+ Agregar»: el servidor la lee y se llenan nombre, dirección y sección (se revisan antes de dar de alta). */
function eqAnalizar(txt, secs) {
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
  const hayLista = secs && secs.length;
  let seccion = (todo.match(/SECC\w{0,3}N?\s*[:.]?\s*(\d{3,4})/) || [])[1] || '';
  if (hayLista && (!seccion || !secs.includes(String(+seccion)))) {
    const cand = [...new Set((todo.match(/\b\d{3,4}\b/g) || []).map(n => String(+n)))].filter(n => secs.includes(n));
    seccion = cand.length === 1 ? cand[0] : (seccion ? String(+seccion) : '');
  } else if (seccion) seccion = String(+seccion);
  return { nombre: nombre.toUpperCase(), domicilio: domicilio.toUpperCase(), seccion };
}
async function eqLeerFoto(ev) {
  const f = ev.target.files && ev.target.files[0]; if (!f) return;
  const m = $('f-foto-msg'); aviso(m, 'Leyendo la credencial…', 'warn');
  try {
    const img = await new Promise((ok, mal) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => mal(new Error('No se pudo abrir la foto.')); i.src = URL.createObjectURL(f); });
    const k = Math.min(1, 2000 / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
    const r = await eqApi('equipo_leer', { b64: c.toDataURL('image/jpeg', .9).split(',')[1] });
    const a = eqAnalizar(r.texto || '', EQ.d.secciones.map(z => String(+z.seccion)));
    if (!a.nombre && !a.domicilio && !a.seccion) { aviso(m, 'No se pudo leer. Toma otra foto o escribe los datos a mano.', 'bad'); return; }
    if (a.nombre) $('f-nombre').value = a.nombre; if (a.domicilio) $('f-dir').value = a.domicilio; if (a.seccion) $('f-cred').value = a.seccion;
    eqRevisarDireccion();
    aviso(m, 'Revisa los datos y corrige lo que no se haya leído bien.', 'ok');
  } catch (e) { aviso(m, e.message, 'bad'); }
  ev.target.value = '';
}

/** Igual que «Capturar sin foto»: la calle va con letra como en la credencial (5 SUR → 5A SUR) y, si el domicilio cae en una sola sección del municipio, el sistema la propone. */
const eqLetraCalle = d => d.replace(/(^|\b(?:AV|AVE|AVENIDA|CALLE|C|PRIV|PRIVADA|PROL|PROLONGACION|PROLONGACIÓN|AND|ANDADOR)\.?\s+)([1-9]|[12]\d|30)\s?(?:ERA|RA|DA|TA|VA|NA|MA|A|ª)?\.?(?=\s+(?:NORTE|SUR|ORIENTE|PONIENTE|NTE|OTE|PTE|PNTE)\b)/i, '$1$2A');
const EQ_INE = {};
async function eqSeccionPorDomicilio(dom) {
  try {
    if (!dom || typeof localizadorINE !== 'function') return '';
    const k = EQ.mun;
    if (!EQ_INE[k]) EQ_INE[k] = fetch('ine/' + encodeURIComponent(k.replace(/ /g, '_')) + '.json').then(r => r.ok ? r.json() : null).then(D => D ? { D, L: localizadorINE(D, k) } : null).catch(() => null);
    const c = await EQ_INE[k]; if (!c) return '';
    const mias = EQ.d.secciones.map(z => String(+z.seccion));
    const hay = Object.keys(c.D.sec).filter(x => mias.includes(String(+x)) && ['ok', 'var'].includes(c.L.buscar(x, dom).t));
    return hay.length === 1 ? String(+hay[0]) : '';
  } catch (e) { return ''; }
}
async function eqRevisarDireccion() {
  const i = $('f-dir'); if (!i) return;
  i.value = eqLetraCalle(i.value.trim().toUpperCase());
  const m = $('f-dir-msg'); if (!m) return;
  if (!i.value || $('f-cred').value.trim()) { aviso(m, '', ''); return; }
  const sec = await eqSeccionPorDomicilio(i.value);
  if (sec && !$('f-cred').value.trim()) { $('f-cred').value = sec; aviso(m, 'La sección ' + sec + ' la puso el sistema a partir de la dirección. Corrígela si no coincide con su credencial.', 'ok'); }
  else aviso(m, '', '');
}

function eqCajaClave() {
  const c = EQ.clave;
  return '<div class="card" style="border-color:var(--gold)"><h2>Clave de ' + esc(c.nombre) + '</h2><p class="sub">Cópiala ahora: <b>solo se muestra una vez</b>. Después en el sistema queda solo una huella.</p>' +
    '<p style="font-size:30px;margin:8px 0"><code class="cl" style="font-size:30px;letter-spacing:4px">' + esc(c.clave) + '</code></p>' +
    '<div class="fila"><button class="btn sm" id="c-copiar">Copiar mensaje para WhatsApp</button><button class="btn sec sm" id="c-listo">Ya la copié</button></div><div id="c-msg"></div></div>';
}

function eqEnlazar() {
  const $$ = (s) => document.querySelectorAll(s);
  ['eq-meta', 'eq-pp', 'eq-max'].forEach(id => { if ($(id)) eqMiles($(id)); });
  document.querySelectorAll('input[data-sl]').forEach(eqMiles);
  document.querySelectorAll('input[data-sm], input[data-sl]').forEach(eqMiles);
  $('eq-nuevo').onclick = () => { EQ.casa = null; EQ.nuevo = true; EQ.editando = ''; eqPintar(); $('eq-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $('eq-ajustes-b').onclick = () => { const a = $('eq-ajustes'); a.hidden = !a.hidden; $('eq-ajustes-b').textContent = a.hidden ? 'Editar' : 'Cerrar'; };
  $('eq-meta-g').onclick = () => eqHacer('equipo_meta', { seccion: '', meta: $('eq-meta').value }, 'Meta del municipio guardada.', 'eq-ajuste-msg');
  $('eq-pp-g').onclick = () => eqHacer('equipo_por_promotor', { valor: $('eq-pp').value }, 'Promovidos por promotor guardado.', 'eq-ajuste-msg');
  ['eq-meta', 'eq-pp', 'eq-max'].forEach(id => { if ($(id)) $(id).addEventListener('input', eqSimularKpis); });
  if ($('eq-max')) {
    const orig = $('eq-max').value;
    $('eq-max').addEventListener('input', () => { const cambio = $('eq-max').value !== orig; $('eq-max-c').style.display = cambio ? '' : 'none'; $('eq-prev').innerHTML = cambio ? eqVistaMax(EQ.d, +String($('eq-max').value).replace(/\D/g, '')) : ''; if ($('eq-usar-suma')) $('eq-usar-suma').onclick = () => { $('eq-max').value = $('eq-usar-suma').dataset.n; $('eq-max').dispatchEvent(new Event('input')); }; if ($('eq-max-ap')) $('eq-max-ap').onclick = () => eqAplicarReparto(+String($('eq-max').value).replace(/\D/g, '')); });
    $('eq-max-c').onclick = () => { $('eq-max').value = orig; $('eq-max-c').style.display = 'none'; $('eq-prev').innerHTML = ''; eqSimularKpis(); };
  }
  if ($('eq-max-g')) $('eq-max-g').onclick = () => eqHacer('equipo_maximo', { valor: $('eq-max').value }, 'Total de promotores guardado.', 'eq-ajuste-msg');
  $$('button[data-lap]').forEach(b => b.onclick = () => { const td = b.parentElement; td.querySelector('.vt').hidden = true; b.hidden = true; const e = td.querySelector('.ed'); e.hidden = false; const i = e.querySelector('input'); i.focus(); i.select(); });
  $$('#eq-vistas button').forEach(b => b.onclick = () => { EQ.vista = b.dataset.v; EQ.editando = ''; EQ.f = { rol: '', sec: '', q: '' }; eqPintar(); });
  $$('button[data-casa]').forEach(b => b.onclick = () => { EQ.verCasa = EQ.verCasa === b.dataset.casa ? '' : b.dataset.casa; eqPintar(); });
  if (EQ.verCasa && $('eq-casa-ver')) { const p = EQ.d.promotores.find(x => x.id === EQ.verCasa); if (p && p.lat) Casa.ver({ caja: $('eq-casa-ver'), mun: EQ.mun, urlIne: 'ine/', punto: { lat: +p.lat, lng: +p.lng }, titulo: 'Casa de ' + p.nombre + '.', alCerrar: () => { EQ.verCasa = ''; eqPintar(); } }); }
  $$('button[data-ed]').forEach(b => b.onclick = () => { EQ.editando = EQ.editando === b.dataset.ed ? '' : b.dataset.ed; EQ.nuevo = false;
    const pe = EQ.d.promotores.find(x => x.id === EQ.editando); EQ.casa = pe && pe.lat && pe.lng ? { lat: +pe.lat, lng: +pe.lng, sec: '' } : null; eqPintar(); });
  $$('button[data-re]').forEach(b => b.onclick = async () => { const p = EQ.d.promotores.find(x => x.id === b.dataset.re); if (!confirm('¿Reactivar a ' + p.nombre + '? ' + (p.rol ? 'Vuelve a entrar con la clave de su sección.' : 'Se le da una clave nueva.'))) return;
    const r = await eqHacer('equipo_reactivar', { id: p.id }, 'Reactivado.'); if (r && r.clave) { EQ.clave = { nombre: p.nombre, clave: r.clave }; EQ.vista = 'act'; eqPintar(); } });
  $$('button[data-bj]').forEach(b => b.onclick = async () => { const p = EQ.d.promotores.find(x => x.id === b.dataset.bj);
    const m = prompt('¿Por qué das de baja a ' + p.nombre + '? (escribe el motivo)\n\nYa no podrá entrar. Lo que capturó se queda y cuenta.'); if (m === null) return;
    if (!m.trim()) { alert('Escribe el motivo de la baja.'); return; } await eqHacer('equipo_baja', { id: p.id, motivo: m }, p.nombre + ' quedó dado de baja.'); });
  $$('button[data-ap]').forEach(b => b.onclick = async () => { const p = EQ.d.promotores.find(x => x.id === b.dataset.ap);
    aviso($('eq-pen-msg'), 'Guardando…', 'warn');
    try { await eqApi('equipo_aprobar', { id: p.id }); await eqCargar(p.nombre + ' quedó aprobado.'); }
    catch (e) {
      if (/ya tiene coordinador/.test(e.message) && confirm(e.message + '\n\n¿Poner a ' + p.nombre + ' como coordinador seccional? El coordinador seccional actual pasa a promotor de la sección.')) await eqHacer('equipo_aprobar', { id: p.id, cambiar: true }, p.nombre + ' quedó como coordinador.', 'eq-pen-msg');
      else aviso($('eq-pen-msg'), e.message, 'bad');
    } });
  $$('button[data-rz]').forEach(b => b.onclick = async () => { const p = EQ.d.promotores.find(x => x.id === b.dataset.rz);
    const m = prompt('¿Rechazar el registro de ' + p.nombre + '? Puedes escribir el motivo (opcional).'); if (m === null) return;
    await eqHacer('equipo_rechazar', { id: p.id, motivo: m }, 'Registro rechazado.', 'eq-pen-msg'); });
  $$('button[data-sk]').forEach(b => b.onclick = () => { const s = b.dataset.sk, i = document.querySelector('input[data-sl="' + s + '"]'); eqHacer('equipo_limite', { seccion: s, valor: i.value }, 'Registros permitidos de la sección ' + s + ' guardados.', 'eq-sec-msg'); });
  $$('button[data-etq]').forEach(b => b.onclick = () => etqAbrir(b.dataset.etq));
  $$('button[data-vk]').forEach(b => b.onclick = () => { const s = EQ.d.secciones.find(x => x.seccion === b.dataset.vk); EQ.claveSec = (EQ.claveSec && EQ.claveSec.seccion === s.seccion) ? null : { seccion: s.seccion, clave: s.clave }; eqPintar(); });
  if ($('k-share')) {
    $('k-ver').onclick = () => { const e = $('k-cl'), ver = e.textContent.indexOf('•') < 0; e.textContent = ver ? '••••••' : EQ.claveSec.clave; $('k-ver').textContent = ver ? 'Ver' : 'Ocultar'; };
    if ($('k-cambiar')) $('k-cambiar').onclick = async () => { const s = EQ.claveSec.seccion; if (!confirm('¿Cambiar la clave de la sección ' + s + '?\n\nLa anterior deja de servir al momento y todos los de la sección deben usar la nueva.')) return;
      await eqHacer('equipo_clave_seccion', { seccion: s }, 'Clave de la sección ' + s + ' cambiada.', 'k-msg'); };
    const kTexto = () => { const c = EQ.claveSec; let link = ''; try { link = eqQrSvg(c).link; } catch (e) { } return '*ESCÁNER BINGO* · ' + EQ.d.municipio + ' · Sección ' + c.seccion + '\n\nEntra con un toque:\n' + link; };
    $('k-txt').onclick = async () => { try { await navigator.clipboard.writeText(kTexto()); aviso($('k-msg'), 'Texto copiado. En WhatsApp Web pégalo con Ctrl+V y envía.', 'ok'); } catch (e) { aviso($('k-msg'), 'Este navegador no dejó copiar el texto.', 'bad'); } };
    const kMovil = /Android|iPhone|iPad/i.test(navigator.userAgent);
    if (kMovil) { $('k-txt').style.display = 'none'; $('k-share').textContent = 'Compartir por WhatsApp'; }
    $('k-share').onclick = async () => {
      const c = EQ.claveSec, mun = EQ.d.municipio;
      try {
        const { svg } = eqQrSvg(c), W = 1080, H = 1350, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d');
        const NAVY = '#17130F', GOLD = '#9A9488', F = 'Manrope, Arial, sans-serif';
        try { await document.fonts.load('700 40px Manrope'); await document.fonts.load('400 40px Manrope'); } catch (e) { }
        const rr = (x, y, w, h, r, fill, stroke, lw) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
        const t = (txt2, y, px, wt, col) => { g.font = wt + ' ' + px + 'px ' + F; g.fillStyle = col; g.textAlign = 'center'; g.fillText(txt2, W / 2, y); };
        g.fillStyle = '#E8E4DC'; g.fillRect(0, 0, W, H); rr(60, 60, 960, 1230, 40, '#fff');
        g.save(); rr(60, 60, 960, 1230, 40); g.clip(); g.fillStyle = NAVY; g.fillRect(60, 60, 960, 276); g.fillStyle = GOLD; g.fillRect(60, 326, 960, 10); g.restore();
        t('ESCÁNER BINGO', 170, 76, 700, GOLD); t(mun, 255, 44, 400, '#fff'); t('Sección ' + c.seccion, 440, 64, 700, NAVY);
        const img = new Image(); await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace('<svg', '<svg width="460" height="460"')); });
        rr(290, 490, 500, 500, 24, '#fff', GOLD, 6); g.drawImage(img, 310, 510, 460, 460);
        t('Tu clave de sección', 1050, 34, 400, '#5A5A5A'); t(c.clave, 1125, 72, 700, NAVY);
        t('Escanea el QR o usa la liga del mensaje', 1205, 36, 700, NAVY); t('Solo para tu estructura. No la compartas.', 1255, 28, 400, '#78829a');
        const blob = await new Promise(r => cv.toBlob(r, 'image/png')), f = new File([blob], 'Bingo seccion ' + c.seccion + '.png', { type: 'image/png' });
        if (kMovil && navigator.canShare && navigator.canShare({ files: [f] })) {
          try { await navigator.share({ files: [f], text: kTexto(), title: 'Escáner Bingo · ' + mun + ' · Sección ' + c.seccion }); aviso($('k-msg'), 'Elige WhatsApp y a quién enviarlo.', 'ok'); return; } catch (e) { if (e && e.name === 'AbortError') return; }
        }
        try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]); aviso($('k-msg'), 'Tarjeta copiada. En el chat de WhatsApp Web pégala con Ctrl+V y envía. Después toca «Copiar texto con la liga» y pégalo.', 'ok'); return; } catch (e) { }
        const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = f.name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
        aviso($('k-msg'), 'No pude copiarla; se descargó la tarjeta. Adjúntala en WhatsApp.', 'ok');
      } catch (e) { aviso($('k-msg'), 'Este navegador no deja armar la tarjeta.', 'bad'); }
    };
  }
  $$('button[data-spg]').forEach(b => b.onclick = () => { const s = b.dataset.spg, i = document.querySelector('input[data-sp="' + s + '"]'); eqHacer('equipo_meta_promotores', { seccion: s, valor: i.value }, 'Meta de promotores de la sección ' + s + (i.value.trim() ? ' guardada.' : ' vuelve a calcularse sola.'), 'eq-sec-msg'); });
  if ($('ln-card')) lnEnlazar();
  $$('button[data-slg]').forEach(b => b.onclick = () => { const s = b.dataset.slg, i = document.querySelector('input[data-sl="' + s + '"]'); eqHacer('equipo_lista_nominal', { seccion: s, valor: i.value }, 'Lista nominal de la sección ' + s + ' guardada. La meta y los promotores se recalcularon.', 'eq-sec-msg'); });
  $$('button[data-sg]').forEach(b => b.onclick = () => { const s = b.dataset.sg, i = document.querySelector('input[data-sm="' + s + '"]'); eqHacer('equipo_meta', { seccion: s, meta: i.value }, 'Meta de la sección ' + s + ' guardada.', 'eq-sec-msg'); });
  const peN = EQ.editando && EQ.d.promotores.find(x => x.id === EQ.editando && x.rol);
  if ($('eq-form') && peN) {
    const marca = () => { $('f-casa-b').textContent = EQ.casa ? '✔ Casa marcada' + (EQ.casa.sec ? ' · sección ' + EQ.casa.sec : '') + ' (cambiar)' : '📍 Marcar la casa en el mapa'; };
    marca();
    $('f-no').onclick = () => { EQ.editando = ''; EQ.casa = null; eqPintar(); };
    $('f-casa-b').onclick = () => Casa.abrir({ caja: $('f-casa-caja'), mun: EQ.mun, urlIne: 'ine/', secs: EQ.d.secciones.map(z => z.seccion), dom: $('f-dir').value, punto: EQ.casa,
      alElegir: r => { EQ.casa = r; marca(); eqSecDelPin(r); } });
    $('f-ok').onclick = async () => {
      $('f-ok').disabled = true; aviso($('f-msg'), 'Guardando…', 'warn');
      try {
        const r = await eqApi('equipo_editar', { id: peN.id, promotor: { direccion: $('f-dir').value, seccionCred: $('f-cred').value, telefono: $('f-tel').value, lat: EQ.casa ? EQ.casa.lat : '', lng: EQ.casa ? EQ.casa.lng : '' } });
        EQ.editando = ''; EQ.casa = null; await eqCargar(r && r.sinCambios ? 'No había cambios.' : 'Cambios guardados.');
      } catch (e) { aviso($('f-msg'), e.message, 'bad'); $('f-ok').disabled = false; }
    };
  } else if ($('eq-form') && EQ.nuevo) {
    $('f-foto').onchange = eqLeerFoto;
    const tit = () => { const r = $('f-rol').value, n = r === 'COORDINADOR' ? 'Coordinador Seccional' : r === 'PROMOTOR' ? 'Promotor' : ''; $('f-datos-t').textContent = 'Sus datos' + (n ? ' · ' + n : ''); $('eq-form').querySelector('h2').textContent = n ? 'Registrar ' + n : 'Registrar persona en la estructura'; };
    $('f-rol').addEventListener('change', tit); tit();
    $('f-man').onclick = () => { const n = $('f-nombre'); n.scrollIntoView({ block: 'center', behavior: 'smooth' }); setTimeout(() => n.focus(), 350); };
    $('f-dir').addEventListener('blur', eqRevisarDireccion);
    $('f-no').onclick = () => { EQ.nuevo = false; EQ.casa = null; eqPintar(); };
    $('f-casa-b').onclick = () => Casa.abrir({ caja: $('f-casa-caja'), mun: EQ.mun, urlIne: 'ine/', secs: EQ.d.secciones.map(z => z.seccion), dom: $('f-dir').value, punto: EQ.casa,
      alElegir: r => { EQ.casa = r; $('f-casa-b').textContent = '✔ Casa marcada' + (r.sec ? ' · sección ' + r.sec : '') + ' (cambiar)'; eqSecDelPin(r); } });
    if (EQ.casa) $('f-casa-b').textContent = '✔ Casa marcada' + (EQ.casa.sec ? ' · sección ' + EQ.casa.sec : '') + ' (cambiar)';
    $('f-ok').onclick = async () => {
      $('f-ok').disabled = true; aviso($('f-msg'), 'Guardando…', 'warn');
      try {
        const r = await eqApi('equipo_alta', { promotor: { nombre: $('f-nombre').value, direccion: $('f-dir').value, seccionCred: $('f-cred').value, telefono: $('f-tel').value, rol: $('f-rol').value, seccion: $('f-sec').value, lat: EQ.casa ? EQ.casa.lat : '', lng: EQ.casa ? EQ.casa.lng : '' } });
        EQ.nuevo = false; EQ.casa = null; EQ.vista = 'act'; await eqCargar(r.nombre + ' quedó activo. Entra con la clave de su sección.');
      } catch (e) { aviso($('f-msg'), e.message, 'bad'); $('f-ok').disabled = false; }
    };
  } else if ($('eq-form')) {
    $('f-no').onclick = () => { EQ.nuevo = false; EQ.editando = ''; eqPintar(); };
    $('f-buscar').oninput = () => { const f = sinAcento($('f-buscar').value); $$('#f-secs label').forEach(l => { l.style.display = l.dataset.n.includes(f) ? '' : 'none'; }); };
    const secs = () => [...$$('#f-secs input:checked')].map(i => i.value);
    const datos = () => ({ nombre: $('f-nombre').value, direccion: $('f-dir').value, seccionCred: $('f-cred').value, telefono: $('f-tel').value, secciones: secs() });
    $('f-ok').onclick = async () => {
      $('f-ok').disabled = true;
      if (EQ.nuevo) {
        aviso($('f-msg'), 'Guardando…', 'warn');
        try { const r = await eqApi('equipo_alta', { promotor: datos() }); EQ.clave = { nombre: r.nombre, clave: r.clave }; EQ.nuevo = false; EQ.vista = 'act'; await eqCargar('Promotor dado de alta.'); }
        catch (e) { aviso($('f-msg'), e.message, 'bad'); $('f-ok').disabled = false; }
      } else {
        const id = EQ.editando, dt = datos(); delete dt.nombre;
        aviso($('f-msg'), 'Guardando…', 'warn');
        try { const r = await eqApi('equipo_editar', { id, promotor: dt }); EQ.editando = ''; await eqCargar(r && r.sinCambios ? 'No había cambios.' : 'Cambios guardados.'); }
        catch (e) { aviso($('f-msg'), e.message, 'bad'); $('f-ok').disabled = false; }
      }
    };
    if (!EQ.nuevo) {
      const p = EQ.d.promotores.find(x => x.id === EQ.editando);
      $('f-clave').onclick = async () => { if (!confirm('¿Dar clave nueva a ' + p.nombre + '? La anterior deja de servir al momento.')) return;
        const r = await eqHacer('equipo_nueva_clave', { id: p.id }, 'Clave nueva lista.', 'f-msg'); if (r && r.clave) { EQ.clave = { nombre: p.nombre, clave: r.clave }; EQ.editando = ''; eqPintar(); } };
      $('f-baja').onclick = async () => { if (!confirm('¿Dar de baja a ' + p.nombre + '?\n\nSu clave deja de servir al momento. Lo que capturó se queda en sus secciones.')) return;
        EQ.editando = ''; await eqHacer('equipo_baja', { id: p.id }, p.nombre + ' quedó dado de baja.'); };
    }
  }
  if ($('c-copiar')) {
    $('c-copiar').onclick = async () => {
      const c = EQ.clave, base = location.href.split('?')[0].split('#')[0].replace(/panel\/(index\.html)?$/, '') + 'app/';
      const txt = 'Escáner Bingo · ' + EQ.d.municipio + '\nHola ' + c.nombre.split(' ')[0] + ', esta es tu clave personal. No la compartas con nadie.\nEntra aquí: ' + base + '\nMunicipio: ' + EQ.d.municipio + '\nTu clave: ' + c.clave;
      try { await navigator.clipboard.writeText(txt); aviso($('c-msg'), 'Mensaje copiado. Pégalo en WhatsApp.', 'ok'); } catch (e) { window.prompt('Copia con Ctrl+C:', txt); }
    };
    $('c-listo').onclick = () => { EQ.clave = null; eqPintar(); };
  }
}

const eqTipoMov = (a) => /baja|rechaz|elimin|borr/i.test(a || '') ? 'baja' : /aprob|reactiv/i.test(a || '') ? 'ok' : /alta|regist|nuevo|agreg/i.test(a || '') ? 'alta' : 'cambio';
const eqColMov = (a) => ({ baja: '#C23B2B', ok: '#3A9163', alta: '#A87B53', cambio: '#888888' })[eqTipoMov(a)];
const eqDiaTxt = (f) => { const d = String(f || '').slice(0, 10), hoy = hoyISO(); if (d === hoy) return 'Hoy'; if (d === restaDias(hoy, 1)) return 'Ayer'; const m = d.split('-'); return m.length === 3 ? (+m[2]) + ' de ' + ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'][+m[1] - 1] : d; };
async function eqBitacora() {
  try {
    const r = await eqApi('equipo_bitacora');
    if (!($('eq-bit') && EQ.vista === 'bit')) return;
    const M = r.movimientos || [];
    if (!M.length) { $('eq-bit').innerHTML = '<p class="sub">Todavía no hay movimientos.</p>'; return; }
    const cnt = t => M.filter(m => eqTipoMov(m.accion) === t).length;
    let h = '<div class="eq-filtros"><div class="tabs" id="eb-fr">' + [['', 'Todos (' + M.length + ')'], ['alta', 'Altas (' + cnt('alta') + ')'], ['ok', 'Aprobaciones (' + cnt('ok') + ')'], ['baja', 'Bajas y rechazos (' + cnt('baja') + ')'], ['cambio', 'Cambios (' + cnt('cambio') + ')']].map(v => '<button data-fr="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>' +
      '<input class="txt" id="eb-fq" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar persona o detalle"><span class="sub" id="eb-fn"></span></div><div class="tabla"><table class="bit"><tr><th>Hora</th><th>Qué pasó</th><th>Detalle</th><th>Quién</th></tr>';
    let dia = '';
    M.forEach(m => {
      const d = String(m.fecha || '').slice(0, 10);
      if (d !== dia) { dia = d; h += '<tr class="dia"><td colspan="4">' + esc(eqDiaTxt(m.fecha)) + '</td></tr>'; }
      h += '<tr class="eb-fila" data-t="' + eqTipoMov(m.accion) + '" data-q="' + esc(sinAcento(m.accion + ' ' + m.sujeto + ' ' + m.detalle + ' ' + m.quien)) + '"><td style="white-space:nowrap" class="sub">' + esc(String(m.fecha || '').slice(11) || '') + '</td><td><i class="pt" style="background:' + eqColMov(m.accion) + '"></i><b>' + esc(m.accion) + '</b> · ' + esc(m.sujeto) + '</td><td>' + esc(m.detalle) + '</td><td class="sub">' + esc(m.quien) + '</td></tr>';
    });
    $('eq-bit').innerHTML = h + '</table></div>';
    const F = { t: '', q: '' }, filas = Array.from(document.querySelectorAll('tr.eb-fila')), bar = $('eb-fr');
    const aplicar = () => {
      const q = sinAcento(F.q).trim(); let n = 0;
      bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.fr === F.t));
      filas.forEach(tr => { const ok = (!F.t || tr.dataset.t === F.t) && (!q || tr.dataset.q.includes(q)); tr.hidden = !ok; const nx = tr.nextElementSibling; if (nx && nx.classList.contains('es-det')) nx.hidden = !ok; if (ok) n++; });
      document.querySelectorAll('tr.dia').forEach(tr => { let x = tr.nextElementSibling, hay = false; while (x && !x.classList.contains('dia')) { if (!x.hidden) hay = true; x = x.nextElementSibling; } tr.hidden = !hay; });
      $('eb-fn').textContent = (F.t || q) ? 'Mostrando ' + n + ' de ' + filas.length : '';
    };
    bar.onclick = e => { const b = e.target.closest('button[data-fr]'); if (b) { F.t = b.dataset.fr; aplicar(); } };
    $('eb-fq').oninput = () => { F.q = $('eb-fq').value; aplicar(); };
    aplicar();
  } catch (e) { if ($('eq-bit')) $('eq-bit').innerHTML = ''; aviso($('eq-msg'), e.message, 'bad'); }
}


// ---------- Carga masiva de la lista nominal (solo administrador): se revisa primero y se guarda al confirmar. Un municipio a la vez.
const LN = { fase: 'inicio', porMun: null, res: [], errores: [], noMun: [], malas: 0, parar: false, corriendo: false, msg: '', msgCls: '' };
function lnClave(x) { return sinAcento(x).replace(/[^a-z0-9]+/g, ' ').trim(); }
function lnHtml() {
  let h = '<details id="ln-det"' + (LN.fase !== 'inicio' ? ' open' : '') + '><summary><b>Cargar lista nominal</b> <span class="sub">(todos los municipios)</span></summary>';
  if (LN.fase === 'inicio') {
    h += '<p class="sub" style="margin:10px 0">Para cuando llegue la lista nominal nueva. Elige un archivo CSV o pega desde Excel tres columnas: <b>Municipio, Sección, Lista nominal</b>. Primero se revisa: no se guarda nada hasta que lo confirmes.</p>' +
      '<input type="file" id="ln-file" accept=".csv,.txt,.tsv" style="margin-bottom:8px"><textarea class="txt" id="ln-txt" rows="5" spellcheck="false" placeholder="Municipio    Sección    Lista nominal" style="width:100%;margin-bottom:8px"></textarea>' +
      '<button class="btn sm" id="ln-rev" style="margin:0">Revisar</button>';
  } else if (LN.fase === 'revisando' || LN.fase === 'aplicando') {
    h += '<div style="margin:10px 0"><span class="sub" id="ln-prog"></span> <button class="btn sec sm" id="ln-parar" style="margin:0 0 0 8px">Detener</button></div>';
  } else if (LN.fase === 'revisado') {
    const ch = [].concat.apply([], LN.res.map(r => r.cambian.map(c => Object.assign({ mun: r.municipio }, c)))), nm = LN.res.filter(r => r.cambian.length).length;
    const igual = LN.res.reduce((t, r) => t + r.igual, 0), sinR = LN.res.reduce((t, r) => t + r.sinRazon.length, 0), noE = LN.res.reduce((t, r) => t + r.noEstan.length, 0), falt = LN.res.reduce((t, r) => t + r.faltan.length, 0);
    h += '<div class="msg ' + (ch.length ? 'warn' : 'ok') + '" style="margin:10px 0"><b>' + (ch.length ? eqNum(ch.length) + (ch.length === 1 ? ' sección cambia' : ' secciones cambian') + ' en ' + nm + (nm === 1 ? ' municipio.' : ' municipios.') : 'No hay cambios: todo coincide con lo que ya está guardado.') + '</b><br>Sin cambio: ' + eqNum(igual) + ' · Sin datos base: ' + sinR + ' · No existen en el municipio: ' + noE + ' · Del municipio y no vienen en el archivo: ' + eqNum(falt) + '</div>';
    if (LN.noMun.length) h += '<div class="msg bad" style="margin:8px 0">Municipios que no reconocí (se saltan): ' + esc(LN.noMun.slice(0, 12).join(', ')) + (LN.noMun.length > 12 ? '…' : '') + '</div>';
    if (LN.malas) h += '<div class="msg bad" style="margin:8px 0">Renglones que no entendí (se saltan): ' + LN.malas + '</div>';
    if (LN.errores.length) h += '<div class="msg bad" style="margin:8px 0">No pude revisar: ' + esc(LN.errores.slice(0, 5).join(' | ')) + (LN.errores.length > 5 ? '…' : '') + '</div>';
    if (ch.length) h += '<div class="sub" style="margin:6px 0">Primeros cambios (meta de sección antes → ahora):</div><table class="tabla-ln" style="width:100%;font-size:13px;border-collapse:collapse">' + ch.slice(0, 20).map(c => '<tr><td>' + esc(c.mun) + '</td><td><b>' + esc(c.seccion) + '</b></td><td style="text-align:right">' + eqNum(c.antes) + ' → ' + eqNum(c.ahora) + '</td><td style="text-align:right">' + eqNum(c.metaAntes) + ' → ' + eqNum(c.metaAhora) + '</td></tr>').join('') + '</table>' + (ch.length > 20 ? '<div class="sub">…y ' + eqNum(ch.length - 20) + ' más.</div>' : '');
    h += '<div class="fila" style="margin-top:10px">' + (ch.length ? '<button class="btn sm" id="ln-ok" style="margin:0">Guardar los cambios</button>' : '') + '<button class="btn sec sm" id="ln-no" style="margin:0">' + (ch.length ? 'Cancelar' : 'Cerrar') + '</button></div>';
  } else if (LN.fase === 'aplicado') {
    h += '<div class="msg ' + (LN.errores.length ? 'bad' : 'ok') + '" style="margin:10px 0">' + esc(LN.msg) + '</div>' + (LN.errores.length ? '<div class="sub">' + esc(LN.errores.slice(0, 5).join(' | ')) + '</div>' : '') + '<button class="btn sec sm" id="ln-no" style="margin:8px 0 0">Cerrar</button>';
  }
  return h + '<div id="ln-msg"></div></details>';
}
function lnRepintar() { const c = $('ln-card'); if (c) { c.innerHTML = lnHtml(); lnEnlazar(); } }
function lnParse(texto) {
  const lineas = String(texto || '').split(/\r?\n/).filter(l => l.trim());
  if (!lineas.length) return { filas: [], malas: 0 };
  const sep = lineas[0].indexOf('\t') >= 0 ? '\t' : (lineas[0].split(';').length > 1 ? ';' : ',');
  const partir = (l) => { const o = []; let c = '', q = false; for (let i = 0; i < l.length; i++) { const ch = l[i]; if (ch === '"') { if (q && l[i + 1] === '"') { c += '"'; i++; } else q = !q; } else if (ch === sep && !q) { o.push(c); c = ''; } else c += ch; } o.push(c); return o.map(x => x.trim()); };
  let rows = lineas.map(partir), im = 0, is = 1, il = 2;
  if (!/\d/.test(rows[0][1] || '') || !/\d/.test(rows[0][2] || '')) {
    const hd = rows.shift().map(x => sinAcento(x));
    const f = (re, d) => { const i = hd.findIndex(x => re.test(x)); return i >= 0 ? i : d; };
    im = f(/mun/, 0); is = f(/secc/, 1); il = f(/lista|nomin/, 2);
  }
  const filas = []; let malas = 0;
  rows.forEach(r => {
    const mun = r[im] || '', sec = String(r[is] || '').replace(/\D/g, ''), n = +String(r[il] || '').replace(/\.0+$/, '').replace(/\D/g, '');
    if (!mun || !sec || !(n > 0)) { malas++; return; }
    filas.push({ mun, sec, n });
  });
  return { filas, malas };
}
async function lnCorrer(aplicar) {
  const mapa = {}; (LISTA || []).forEach(m => { mapa[lnClave(m)] = m; });
  const grupos = LN.porMun, nombres = Object.keys(grupos), salida = [], errores = [];
  LN.parar = false; LN.fase = aplicar ? 'aplicando' : 'revisando'; lnRepintar();
  let i = 0;
  for (const mun of nombres) {
    if (LN.parar) break;
    i++; const pr = $('ln-prog'); if (pr) pr.textContent = (aplicar ? 'Guardando' : 'Revisando') + '… ' + i + ' de ' + nombres.length + ' · ' + mun;
    try { const r = await api('equipo_lista_nominal_lote', { clave: CLAVE, mun, filas: grupos[mun].map(x => [x.sec, x.n]), aplicar: !!aplicar }); salida.push(r); }
    catch (e) { errores.push(mun + ': ' + e.message); }
  }
  return { salida, errores, parado: LN.parar, total: nombres.length };
}
async function lnRevisar() {
  const t = ($('ln-txt').value || '').trim(); if (!t) { aviso($('ln-msg'), 'Elige un archivo o pega los datos.', 'bad'); return; }
  const P = lnParse(t); if (!P.filas.length) { aviso($('ln-msg'), 'No encontré renglones válidos. Revisa que sean tres columnas: Municipio, Sección, Lista nominal.', 'bad'); return; }
  const mapa = {}; (LISTA || []).forEach(m => { mapa[lnClave(m)] = m; });
  const porMun = {}, noMun = {};
  P.filas.forEach(f => { const m = mapa[lnClave(f.mun)]; if (!m) { noMun[f.mun] = 1; return; } (porMun[m] = porMun[m] || []).push(f); });
  LN.porMun = porMun; LN.noMun = Object.keys(noMun); LN.malas = P.malas;
  if (!Object.keys(porMun).length) { LN.fase = 'inicio'; lnRepintar(); aviso($('ln-msg'), 'No reconocí ningún municipio del archivo.', 'bad'); return; }
  const r = await lnCorrer(false);
  LN.res = r.salida; LN.errores = r.errores; LN.fase = 'revisado'; lnRepintar();
  if (r.parado) aviso($('ln-msg'), 'Se detuvo la revisión: solo se revisaron ' + r.salida.length + ' de ' + r.total + ' municipios.', 'warn');
}
async function lnAplicar() {
  const con = LN.res.filter(r => r.cambian.length).map(r => r.municipio), todos = LN.porMun;
  LN.porMun = {}; con.forEach(m => { LN.porMun[m] = todos[m]; });
  const r = await lnCorrer(true), cambiadas = r.salida.reduce((t, x) => t + x.cambian.length, 0);
  LN.errores = r.errores; LN.fase = 'aplicado';
  LN.msg = 'Listo: ' + eqNum(cambiadas) + (cambiadas === 1 ? ' sección actualizada' : ' secciones actualizadas') + ' en ' + r.salida.length + (r.salida.length === 1 ? ' municipio.' : ' municipios.') + (r.parado ? ' Te detuviste a la mitad: vuelve a revisar y guardar para terminar.' : '') + (r.errores.length ? ' Fallaron ' + r.errores.length + ' municipios.' : '');
  lnRepintar(); eqCargar();
}
function lnEnlazar() {
  const f = $('ln-file'); if (f) f.onchange = () => { const x = f.files[0]; if (!x) return; const rd = new FileReader(); rd.onload = () => { $('ln-txt').value = String(rd.result || ''); }; rd.readAsText(x, 'utf-8'); };
  const rv = $('ln-rev'); if (rv) rv.onclick = lnRevisar;
  const ok = $('ln-ok'); if (ok) ok.onclick = lnAplicar;
  const no = $('ln-no'); if (no) no.onclick = () => { Object.assign(LN, { fase: 'inicio', porMun: null, res: [], errores: [], noMun: [], malas: 0, msg: '' }); lnRepintar(); };
  const pa = $('ln-parar'); if (pa) pa.onclick = () => { LN.parar = true; pa.disabled = true; };
}
