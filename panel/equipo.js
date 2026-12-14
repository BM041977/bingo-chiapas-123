'use strict';
/* Pestaña «Estructura»: promotores, coordinadores seccionales, claves de sección, límites, metas y bitácora. Habla con las acciones equipo_* del servidor (v30 a v33). */
const EQ = { casa: null, verCasa: '', mun: '', d: null, vista: 'act', editando: '', nuevo: false, clave: null, claveSec: null, bita: null };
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
    el.innerHTML = '<div class="card"><h2>Estructura</h2>' +
      (ROL === 'admin' ? '<label for="eq-mun">Municipio</label><select id="eq-mun"><option value="">Elige un municipio…</option>' + LISTA.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') + '</select>'
                       : '<p class="sub">' + esc(MUN) + '</p>') + '<div id="eq-msg"></div></div><div id="eq-cuerpo"></div>';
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

function eqPintar() {
  const d = EQ.d; if (!d) return;
  const act = d.promotores.filter(p => p.estado === 'ACTIVO'), pend = d.promotores.filter(p => p.estado === 'PENDIENTE'), baja = d.promotores.filter(p => p.estado === 'BAJA' || p.estado === 'RECHAZADO');
  if (EQ.claveSec) { const s = d.secciones.find(x => x.seccion === EQ.claveSec.seccion); EQ.claveSec = s ? { seccion: s.seccion, clave: s.clave } : null; }
  const pp = d.porPromotor || 0, nec = d.promotoresNecesarios, kpiV = (id, n, t) => kpi(n, t).replace('<div class="kpi">', '<div class="kpi" id="' + id + '" data-v="' + (+String(n).replace(/\D/g, '') || 0) + '">');
  let h = '<div class="card"><div class="fila" style="justify-content:space-between"><h2 style="margin:0">Estructura · ' + esc(d.municipio) + '</h2><button class="btn sm" id="eq-nuevo">+ Agregar</button></div>' +
    '<div class="kpis eq5" style="margin:12px 0 8px">' +
    kpiV('k-meta', eqNum(d.metaMunicipio), 'Meta de promovidos del municipio') +
    kpiV('k-pp', pp ? eqNum(pp) : '—', 'Promovidos por promotor') +
    kpiV('k-nec', pp ? eqNum(nec) : '—', 'Promotores necesarios') +
    kpi(eqNum(act.length), 'Personas activas') +
    kpiV('k-tot', d.maximo ? eqNum(d.maximo) : (pp ? eqNum(eqSumaPiden(d)) : '—'), 'Total de promotores del municipio' + (d.maximo ? '' : (pp ? ' · calculado' : ''))) +
    '</div>' +
    '<div class="fila" style="flex-wrap:wrap;gap:12px">' +
    '<div style="flex:1;min-width:200px"><label for="eq-meta">Meta del municipio</label><div class="fila"><input class="txt" id="eq-meta" inputmode="numeric" value="' + eqCaja(d.metaMunicipio) + '"><button class="btn sec sm" id="eq-meta-g">Guardar</button></div></div>' +
    '<div style="flex:1;min-width:200px"><label for="eq-pp">Promovidos por promotor (de 10 a 50)</label><div class="nota" style="font-size:12px;color:#5b6477;margin:0 0 4px">Solo para calcular cuántos promotores necesitas. No limita el registro de promovidos.</div><div class="fila"><input class="txt" id="eq-pp" inputmode="numeric" value="' + eqCaja(pp) + '"><button class="btn sec sm" id="eq-pp-g">Guardar</button></div></div></div>' +
    '<div id="eq-ajuste-msg"></div>' +
    '';
  const rep = d.sumaMetasSecciones, falta = Math.max(0, d.metaMunicipio - rep);
  h += '<p class="nota">Metas repartidas entre las secciones: <b>' + eqNum(rep) + '</b> de ' + eqNum(d.metaMunicipio) + (d.metaMunicipio ? ' · faltan por repartir ' + eqNum(falta) : '') + '. ' +
    (pp ? 'Faltan <b>' + eqNum(Math.max(0, nec - act.length)) + '</b> promotores para llegar a los ' + eqNum(nec) + ' que hacen falta.' : '') + '</p></div>';
  if (EQ.clave) h += eqCajaClave();
  if (EQ.nuevo) h += eqFormNuevo();
  h += '<div class="tabs nav" id="eq-vistas" style="margin-bottom:12px">' + [['act', 'Activos (' + act.length + ')'], ['pen', 'Pendientes (' + pend.length + ')'], ['sec', 'Secciones'], ['baja', 'Bajas y rechazos (' + baja.length + ')'], ['bit', 'Bitácora']]
    .map(v => '<button data-v="' + v[0] + '"' + (EQ.vista === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>').join('') + '</div>';
  if (EQ.vista === 'act') h += eqTablaProm(act, false);
  else if (EQ.vista === 'pen') h += eqTablaPend(pend);
  else if (EQ.vista === 'baja') h += eqTablaProm(baja, true);
  else if (EQ.vista === 'sec') h += eqTablaSec(d, pp);
  else h += '<div class="card" id="eq-bit"><p class="sub">Cargando…</p></div>';
  $('eq-cuerpo').innerHTML = h;
  eqEnlazar(); eqPlegables();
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
  const h2 = Array.from(document.querySelectorAll('#eq-cuerpo h2')).find(x => /^Estructura ·/.test(x.textContent));
  if (h2) armar(h2.closest('.card'), h2.parentElement, 'eq_oculta_estructura', 'la estructura');
  const sec = document.getElementById('eq-sec-msg');
  if (sec) {
    const card = sec.closest('.card'), cab = document.createElement('div');
    if (card && !card.dataset.plega) {
      cab.className = 'fila'; cab.style.cssText = 'justify-content:space-between;margin-bottom:8px'; cab.innerHTML = '<h2 style="margin:0">Secciones</h2>';
      card.insertBefore(cab, card.firstChild); armar(card, cab, 'eq_oculta_secciones', 'las secciones');
    }
  }
}

/** Casa de la persona (solo la ve el Panel): enlace en su renglón y el mapa debajo cuando se abre. */
const eqCasaLink = (p) => p.lat && p.lng ? ' · <button class="lnk" data-casa="' + esc(p.id) + '">📍 ' + (EQ.verCasa === p.id ? 'Ocultar casa' : 'Ver casa') + '</button>' : '';
const eqCasaFila = (p, n) => EQ.verCasa === p.id && p.lat && p.lng ? '<tr><td colspan="' + n + '" style="background:#fafbfd"><div id="eq-casa-ver"></div></td></tr>' : '';
const eqRolTxt = (r) => r === 'COORDINADOR' ? 'Coordinador Seccional' : r === 'PROMOTOR' ? 'Promotor' : 'Clave propia';
function eqTablaProm(L, bajas) {
  if (!L.length) return '<div class="card"><p class="sub">' + (bajas ? 'Nadie ha sido dado de baja.' : 'Todavía no hay personas. Usa «+ Agregar».') + '</p></div>';
  let h = '<div class="card tabla"><table><tr><th>Persona</th><th>Sección</th><th class="num">Capturados</th><th>Última captura</th><th></th></tr>';
  L.forEach(p => {
    const nuevo = !!p.rol;
    h += '<tr><td><b>' + esc(p.nombre) + '</b><div class="sub">' + esc(eqRolTxt(p.rol)) + ' · ' + esc(p.telefono || 'sin teléfono') +
      (bajas ? ' · ' + (p.estado === 'RECHAZADO' ? 'rechazado' : 'baja ' + esc(p.baja || '')) + (p.motivo ? ' · ' + esc(p.motivo) : '') : '') + eqCasaLink(p) + '</div></td><td>' + (p.secciones.length ? esc(p.secciones.join(', ')) : '<span class="sub">sin sección</span>') +
      '</td><td class="num">' + eqNum(p.capturados) + (p.fuera ? '<div class="sub">' + eqNum(p.fuera) + ' fuera de su sección</div>' : '') + '</td><td class="sub">' + (p.ultima ? esc(p.ultima) : '—') + '</td><td style="white-space:nowrap">' +
      (bajas ? (p.estado === 'BAJA' ? '<button class="lnk" data-re="' + esc(p.id) + '">Reactivar</button>' : '') : nuevo ? '<button class="lnk" data-ed="' + esc(p.id) + '">Editar</button> <button class="lnk mal" data-bj="' + esc(p.id) + '">Dar de baja</button>' : '<button class="lnk" data-ed="' + esc(p.id) + '">Editar</button>') + '</td></tr>';
    if (EQ.editando === p.id && !bajas) h += '<tr><td colspan="5" style="background:#fafbfd">' + (nuevo ? eqFormEditar(p) : eqFormulario(p)) + '</td></tr>';
    h += eqCasaFila(p, 5);
  });
  return h + '</table></div>';
}

function eqTablaPend(L) {
  if (!L.length) return '<div class="card"><p class="sub">No hay registros por aprobar.</p></div>';
  let h = '<div class="card tabla"><p class="sub" style="margin:0 0 8px">Se registraron solos con la clave de su sección. Mientras no los apruebes no pueden entrar. El coordinador seccional aprueba a sus promotores; tú, a los coordinadores.</p><div id="eq-pen-msg"></div><table><tr><th>Persona</th><th>Sección</th><th>Registrado</th><th></th></tr>';
  L.forEach(p => {
    h += '<tr><td><b>' + esc(p.nombre) + '</b><div class="sub">' + esc(eqRolTxt(p.rol)) + ' · ' + esc(p.telefono || 'sin teléfono') + (p.seccionCred ? ' · credencial de la sección ' + esc(p.seccionCred) : '') + eqCasaLink(p) + '</div></td><td>' + esc(p.secciones.join(', ')) +
      '</td><td class="sub">' + esc(p.alta) + '</td><td style="white-space:nowrap"><button class="btn sm" style="margin:0 6px 0 0" data-ap="' + esc(p.id) + '">Aprobar</button><button class="lnk mal" data-rz="' + esc(p.id) + '">Rechazar</button></td></tr>' + eqCasaFila(p, 4);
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
    let z = k.querySelector('.ant'); if (!z) { z = document.createElement('div'); z.className = 'ant'; k.appendChild(z); }
    const x = nuevo[id] - antes;
    z.textContent = !cambia ? '' : 'Antes: ' + eqNum(antes) + ' (' + (x > 0 ? '+' : '−') + eqNum(Math.abs(x)) + ')';
  });
}

function eqTablaSec(d, pp) {
  let h = '';
  if (EQ.claveSec) h += '<div class="card" style="border-color:var(--gold)"><h2>Clave de la sección ' + esc(EQ.claveSec.seccion) + '</h2><p class="sub">Dásela al coordinador seccional de la sección (en persona o por WhatsApp). Él se la da a sus promotores. Si la cambias, todos los de esa sección deben usar la nueva.</p>' +
    '<p style="font-size:30px;margin:8px 0"><code class="cl" style="font-size:30px;letter-spacing:4px">' + esc(EQ.claveSec.clave) + '</code></p>' +
    '<div class="fila"><button class="btn sm" id="k-copiar">Copiar mensaje para WhatsApp</button><button class="btn sec sm" id="k-qr">Imprimir QR</button><button class="btn sec sm" id="k-cambiar">Cambiar clave</button><button class="btn sec sm" id="k-ocultar">Ocultar</button></div><div id="k-msg"></div></div>';
  h += '<div class="card tabla"><p class="sub" style="margin:0 0 8px">La meta de cada sección la comparten todos sus promotores. Registros permitidos es cuántos promotores puede registrar la sección; «registros libres» es los que todavía le faltan (0 o vacío = sin tope); el coordinador no cuenta. Escribe el número y pulsa Guardar.</p><div id="eq-sec-msg"></div><table><tr><th>Sección</th><th>Coordinador</th><th>Promotores</th><th class="num">Capturados</th><th class="num">Meta</th><th class="num">Necesarios</th><th class="num">Registros permitidos</th><th>Clave</th></tr>';
  d.secciones.forEach(s => {
    const nec = pp && s.meta ? Math.ceil(s.meta / pp) : 0, n = s.promotores.length;
    h += '<tr><td><b>' + esc(s.seccion) + '</b></td><td>' + (s.coordinador ? esc(s.coordinador.nombre) : '<span class="sub" style="color:var(--bad)">Sin coordinador seccional</span>') + (s.pendientes ? '<div class="sub">' + s.pendientes + ' por aprobar</div>' : '') +
      '</td><td>' + (n ? esc(s.promotores.map(x => x.nombre).join(', ')) : '<span class="sub">—</span>') + '<div class="sub">' + eqNum(s.equipo) + ' promotores' + (s.limite ? ' de ' + eqNum(s.limite) + ' · registros libres: ' + eqNum(Math.max(0, s.limite - s.equipo)) : '') + '</div>' +
      '</td><td class="num">' + eqNum(s.capturados) + '</td><td class="num" style="min-width:110px"><input class="txt" style="padding:6px 8px;font-size:14px;text-align:right" inputmode="numeric" data-sm="' + esc(s.seccion) + '" value="' + eqCaja(s.meta) + '"><button class="lnk" data-sg="' + esc(s.seccion) + '">Guardar</button></td>' +
      '<td class="num">' + (nec ? nec + (s.equipo < nec ? ' <span class="sub">(hay ' + s.equipo + ')</span>' : '') : '—') + '</td>' +
      '<td class="num" style="min-width:90px"><input class="txt" style="padding:6px 8px;font-size:14px;text-align:right" inputmode="numeric" data-sl="' + esc(s.seccion) + '" value="' + eqCaja(s.limite) + '"><button class="lnk" data-sk="' + esc(s.seccion) + '">Guardar</button></td>' +
      '<td><button class="lnk" data-vk="' + esc(s.seccion) + '">Ver clave</button></td></tr>';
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
  return '<div class="card" id="eq-form"><h2>Agregar persona</h2><div class="msg warn" style="margin:8px 0"><b>Cómo se llena.</b> Con credencial: toma o sube la foto y revisa lo que se leyó. Sin credencial: escribe los datos a mano. Queda activa al momento; entra a la App con la clave de su sección y los últimos 4 dígitos de su teléfono.</div>' +
    '<div style="margin:10px 0"><label class="btn sec sm" for="f-foto" style="display:inline-block;cursor:pointer">📷 Foto de la credencial</label><input type="file" id="f-foto" accept="image/*" style="display:none"><div id="f-foto-msg"></div></div>' +
    '<div class="campos"><div class="full"><label>Nombre completo <span class="sub">(primero apellidos, luego nombre)</span></label><input class="txt" id="f-nombre" autocomplete="off"></div>' +
    '<div class="full"><label>Dirección <span class="sub">(calle y número, colonia o barrio; la calle con letra como en la credencial: 5A SUR PONIENTE 70; si escribes 5 SUR, el sistema la corrige)</span></label><input class="txt" id="f-dir" autocomplete="off"><div id="f-dir-msg"></div></div>' +
    '<div class="full"><button type="button" class="btn sec sm" id="f-casa-b" style="margin:0">📍 Marcar la casa en el mapa</button> <span class="sub">Opcional: dónde vive. Solo lo ven el candidato y tú.</span><div id="f-casa-caja"></div></div>' +
    '<div><label>Sección de su credencial <span class="sub">(4 dígitos, en el frente de la credencial; si la dejas vacía, el sistema la busca por la dirección cuando sale una sola)</span></label><input class="txt" id="f-cred" inputmode="numeric" maxlength="4"></div>' +
    '<div><label>Teléfono <span class="sub">(10 dígitos, sin espacios; con sus últimos 4 entra a la App)</span></label><input class="txt" id="f-tel" inputmode="numeric" maxlength="10"></div>' +
    '<div><label>Función <span class="sub">(Coordinador Seccional o Promotor)</span></label><select id="f-rol"><option value="COORDINADOR">Coordinador Seccional</option><option value="PROMOTOR">Promotor</option></select></div>' +
    '<div><label>Sección donde trabaja <span class="sub">(la que va a atender; puede ser distinta a la de su credencial)</span></label><select id="f-sec"><option value="">Elige…</option>' + d.secciones.map(s => '<option value="' + esc(s.seccion) + '">' + esc(s.seccion) + (s.coordinador ? ' · coord. ' + esc(s.coordinador.nombre) : '') + '</option>').join('') + '</select></div></div>' +
    '<div id="f-msg"></div><div class="fila" style="margin-top:12px"><button class="btn" id="f-ok" style="margin:0">Dar de alta</button><button class="btn sec" id="f-no" style="margin:0">Cancelar</button></div></div>';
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
  document.querySelectorAll('input[data-sm]').forEach(eqMiles);
  $('eq-nuevo').onclick = () => { EQ.casa = null; EQ.nuevo = true; EQ.editando = ''; eqPintar(); $('eq-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $('eq-meta-g').onclick = () => eqHacer('equipo_meta', { seccion: '', meta: $('eq-meta').value }, 'Meta del municipio guardada.', 'eq-ajuste-msg');
  $('eq-pp-g').onclick = () => eqHacer('equipo_por_promotor', { valor: $('eq-pp').value }, 'Promovidos por promotor guardado.', 'eq-ajuste-msg');
  ['eq-meta', 'eq-pp', 'eq-max'].forEach(id => { if ($(id)) $(id).addEventListener('input', eqSimularKpis); });
  if ($('eq-max')) {
    const orig = $('eq-max').value;
    $('eq-max').addEventListener('input', () => { const cambio = $('eq-max').value !== orig; $('eq-max-c').style.display = cambio ? '' : 'none'; $('eq-prev').innerHTML = cambio ? eqVistaMax(EQ.d, +String($('eq-max').value).replace(/\D/g, '')) : ''; if ($('eq-usar-suma')) $('eq-usar-suma').onclick = () => { $('eq-max').value = $('eq-usar-suma').dataset.n; $('eq-max').dispatchEvent(new Event('input')); }; if ($('eq-max-ap')) $('eq-max-ap').onclick = () => eqAplicarReparto(+String($('eq-max').value).replace(/\D/g, '')); });
    $('eq-max-c').onclick = () => { $('eq-max').value = orig; $('eq-max-c').style.display = 'none'; $('eq-prev').innerHTML = ''; eqSimularKpis(); };
  }
  if ($('eq-max-g')) $('eq-max-g').onclick = () => eqHacer('equipo_maximo', { valor: $('eq-max').value }, 'Total de promotores guardado.', 'eq-ajuste-msg');
  $$('#eq-vistas button').forEach(b => b.onclick = () => { EQ.vista = b.dataset.v; EQ.editando = ''; eqPintar(); });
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
  $$('button[data-vk]').forEach(b => b.onclick = () => { const s = EQ.d.secciones.find(x => x.seccion === b.dataset.vk); EQ.claveSec = { seccion: s.seccion, clave: s.clave }; eqPintar(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
  if ($('k-ocultar')) {
    $('k-ocultar').onclick = () => { EQ.claveSec = null; eqPintar(); };
    $('k-qr').onclick = () => {
      const c = EQ.claveSec, base = location.href.split('?')[0].split('#')[0].replace(/panel\/(index\.html)?$/, '') + 'escaner/';
      const link = base + '?m=' + encodeURIComponent(String(EQ.mun).replace(/ /g, '_')) + '&k=' + encodeURIComponent(c.clave);
      let svg; try { const qr = qrcode(0, 'M'); qr.addData(link); qr.make(); svg = qr.createSvgTag({ cellSize: 10, margin: 2, scalable: true }); } catch (x) { return aviso($('k-msg'), 'No pude armar el QR.', 'bad'); }
      const w = window.open('', '_blank'); if (!w) return aviso($('k-msg'), 'El navegador bloqueó la ventana. Permítela y vuelve a pulsar.', 'bad');
      const mun = esc(EQ.d.municipio);
      w.document.write('<!doctype html><html lang="es"><head><meta charset="utf-8"><title>QR · ' + mun + ' · Sección ' + esc(c.seccion) + '</title><style>@page{margin:14mm}body{font-family:Arial,Helvetica,sans-serif;text-align:center;color:#111;margin:0}h1{font-size:34px;margin:18px 0 4px}h2{font-size:26px;margin:0 0 14px;font-weight:600}.qr{width:420px;max-width:80%;margin:10px auto}.qr svg{width:100%;height:auto}p{font-size:18px;margin:10px 30px}.s{font-size:14px;color:#444}.cl{font-size:26px;letter-spacing:4px;font-family:monospace;font-weight:700}.b{margin-top:22px;font-size:13px;color:#555}</style></head><body>' +
        '<h1>Escáner Bingo</h1><h2>' + mun + ' · Sección ' + esc(c.seccion) + '</h2><div class="qr">' + svg + '</div>' +
        '<p><b>Abre la cámara del teléfono y apunta a este código.</b><br>Elige tu nombre y escribe los últimos 4 dígitos de tu teléfono.</p>' +
        '<p class="s">Si no puedes escanear, entra a Escáner Bingo, elige el municipio y escribe la clave de la sección:<br><span class="cl">' + esc(c.clave) + '</span></p>' +
        '<p class="s"><b>Este código es solo para la estructura de la sección. No lo compartas fuera de ella.</b></p><div class="b">Baldemar Maza León · Consultoría &amp; Inteligencia Electoral</div>' +
        '<script>window.onload=function(){setTimeout(function(){window.print()},300)}<\/script></body></html>');
      w.document.close();
    };
    $('k-cambiar').onclick = async () => { const s = EQ.claveSec.seccion; if (!confirm('¿Cambiar la clave de la sección ' + s + '?\n\nLa anterior deja de servir al momento y todos los de la sección deben usar la nueva.')) return;
      await eqHacer('equipo_clave_seccion', { seccion: s }, 'Clave de la sección ' + s + ' cambiada.', 'k-msg'); };
    $('k-copiar').onclick = async () => {
      const c = EQ.claveSec, base = location.href.split('?')[0].split('#')[0].replace(/panel\/(index\.html)?$/, '') + 'escaner/';
      const txt = 'Escáner Bingo · ' + EQ.d.municipio + '\nClave de la sección ' + c.seccion + ': ' + c.clave + '\nEntra aquí: ' + base + '\nPon el municipio, la clave de la sección, elige tu nombre y los últimos 4 dígitos de tu teléfono. No la compartas fuera de la estructura de la sección.';
      try { await navigator.clipboard.writeText(txt); aviso($('k-msg'), 'Mensaje copiado. Pégalo en WhatsApp.', 'ok'); } catch (e) { window.prompt('Copia con Ctrl+C:', txt); }
    };
  }
  $$('button[data-sg]').forEach(b => b.onclick = () => { const s = b.dataset.sg, i = document.querySelector('input[data-sm="' + s + '"]'); eqHacer('equipo_meta', { seccion: s, meta: i.value }, 'Meta de la sección ' + s + ' guardada.', 'eq-sec-msg'); });
  const peN = EQ.editando && EQ.d.promotores.find(x => x.id === EQ.editando && x.rol);
  if ($('eq-form') && peN) {
    const marca = () => { $('f-casa-b').textContent = EQ.casa ? '✔ Casa marcada' + (EQ.casa.sec ? ' · sección ' + EQ.casa.sec : '') + ' (cambiar)' : '📍 Marcar la casa en el mapa'; };
    marca();
    $('f-no').onclick = () => { EQ.editando = ''; EQ.casa = null; eqPintar(); };
    $('f-casa-b').onclick = () => Casa.abrir({ caja: $('f-casa-caja'), mun: EQ.mun, urlIne: 'ine/', secs: EQ.d.secciones.map(z => z.seccion), dom: $('f-dir').value, punto: EQ.casa,
      alElegir: r => { EQ.casa = r; marca(); } });
    $('f-ok').onclick = async () => {
      $('f-ok').disabled = true; aviso($('f-msg'), 'Guardando…', 'warn');
      try {
        const r = await eqApi('equipo_editar', { id: peN.id, promotor: { direccion: $('f-dir').value, seccionCred: $('f-cred').value, telefono: $('f-tel').value, lat: EQ.casa ? EQ.casa.lat : '', lng: EQ.casa ? EQ.casa.lng : '' } });
        EQ.editando = ''; EQ.casa = null; await eqCargar(r && r.sinCambios ? 'No había cambios.' : 'Cambios guardados.');
      } catch (e) { aviso($('f-msg'), e.message, 'bad'); $('f-ok').disabled = false; }
    };
  } else if ($('eq-form') && EQ.nuevo) {
    $('f-foto').onchange = eqLeerFoto;
    $('f-dir').addEventListener('blur', eqRevisarDireccion);
    $('f-no').onclick = () => { EQ.nuevo = false; EQ.casa = null; eqPintar(); };
    $('f-casa-b').onclick = () => Casa.abrir({ caja: $('f-casa-caja'), mun: EQ.mun, urlIne: 'ine/', secs: EQ.d.secciones.map(z => z.seccion), dom: $('f-dir').value, punto: EQ.casa,
      alElegir: r => { EQ.casa = r; $('f-casa-b').textContent = '✔ Casa marcada' + (r.sec ? ' · sección ' + r.sec : '') + ' (cambiar)'; } });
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
      const c = EQ.clave, base = location.href.split('?')[0].split('#')[0].replace(/panel\/(index\.html)?$/, '') + 'escaner/';
      const txt = 'Escáner Bingo · ' + EQ.d.municipio + '\nHola ' + c.nombre.split(' ')[0] + ', esta es tu clave personal. No la compartas con nadie.\nEntra aquí: ' + base + '\nMunicipio: ' + EQ.d.municipio + '\nTu clave: ' + c.clave;
      try { await navigator.clipboard.writeText(txt); aviso($('c-msg'), 'Mensaje copiado. Pégalo en WhatsApp.', 'ok'); } catch (e) { window.prompt('Copia con Ctrl+C:', txt); }
    };
    $('c-listo').onclick = () => { EQ.clave = null; eqPintar(); };
  }
}

async function eqBitacora() {
  try {
    const r = await eqApi('equipo_bitacora');
    if ($('eq-bit') && EQ.vista === 'bit') $('eq-bit').innerHTML = r.movimientos.length
      ? '<div class="tabla"><table><tr><th>Cuándo</th><th>Quién</th><th>Qué</th><th>Detalle</th></tr>' + r.movimientos.map(m => '<tr><td style="white-space:nowrap">' + esc(m.fecha) + '</td><td>' + esc(m.quien) + '</td><td>' + esc(m.accion) + '<div class="sub">' + esc(m.sujeto) + '</div></td><td>' + esc(m.detalle) + '</td></tr>').join('') + '</table></div>'
      : '<p class="sub">Todavía no hay movimientos.</p>';
  } catch (e) { if ($('eq-bit')) $('eq-bit').innerHTML = ''; aviso($('eq-msg'), e.message, 'bad'); }
}
