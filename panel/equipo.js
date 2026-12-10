'use strict';
/* Pestaña «Equipo»: promotores con clave propia, secciones, metas y bitácora. Habla con las acciones equipo_* del servidor (v30; el ajuste de promovidos por promotor es de v31). */
const EQ = { mun: '', d: null, vista: 'act', editando: '', nuevo: false, clave: null, bita: null };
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
function eqReset(mun) { Object.assign(EQ, { mun, d: null, vista: 'act', editando: '', nuevo: false, clave: null, bita: null }); $('eq-cuerpo').innerHTML = ''; aviso($('eq-msg'), ''); }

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
  const act = d.promotores.filter(p => p.estado === 'ACTIVO'), baja = d.promotores.filter(p => p.estado !== 'ACTIVO');
  const pp = d.porPromotor || 0, nec = d.promotoresNecesarios;
  let h = '<div class="card"><div class="fila" style="justify-content:space-between"><h2 style="margin:0">Estructura · ' + esc(d.municipio) + '</h2><button class="btn sm" id="eq-nuevo">+ Agregar</button></div>' +
    '<div class="kpis" style="margin:12px 0 8px">' +
    kpi(eqNum(d.metaMunicipio), 'Meta de promovidos del municipio') +
    kpi(pp ? eqNum(pp) : '—', 'Promovidos por promotor') +
    kpi(pp ? eqNum(nec) : '—', 'Promotores necesarios') +
    kpi(eqNum(act.length), 'Promotores activos') + '</div>' +
    '<div class="fila" style="flex-wrap:wrap;gap:12px">' +
    '<div style="flex:1;min-width:200px"><label for="eq-meta">Meta del municipio</label><div class="fila"><input class="txt" id="eq-meta" inputmode="numeric" value="' + eqCaja(d.metaMunicipio) + '"><button class="btn sec sm" id="eq-meta-g">Guardar</button></div></div>' +
    '<div style="flex:1;min-width:200px"><label for="eq-pp">Promovidos por promotor</label><div class="fila"><input class="txt" id="eq-pp" inputmode="numeric" value="' + eqCaja(pp) + '"><button class="btn sec sm" id="eq-pp-g">Guardar</button></div></div></div>' +
    '<div id="eq-ajuste-msg"></div>';
  const rep = d.sumaMetasSecciones, falta = Math.max(0, d.metaMunicipio - rep);
  h += '<p class="nota">Metas repartidas entre las secciones: <b>' + eqNum(rep) + '</b> de ' + eqNum(d.metaMunicipio) + (d.metaMunicipio ? ' · faltan por repartir ' + eqNum(falta) : '') + '. ' +
    (pp ? 'Faltan <b>' + eqNum(Math.max(0, nec - act.length)) + '</b> promotores para llegar a los ' + eqNum(nec) + ' que hacen falta.' : '') + '</p></div>';
  if (EQ.clave) h += eqCajaClave();
  if (EQ.nuevo) h += eqFormulario(null);
  h += '<div class="tabs nav" id="eq-vistas" style="margin-bottom:12px">' + [['act', 'Promotores (' + act.length + ')'], ['sec', 'Secciones'], ['baja', 'Dados de baja (' + baja.length + ')'], ['bit', 'Bitácora']]
    .map(v => '<button data-v="' + v[0] + '"' + (EQ.vista === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>').join('') + '</div>';
  if (EQ.vista === 'act') h += eqTablaProm(act, false);
  else if (EQ.vista === 'baja') h += eqTablaProm(baja, true);
  else if (EQ.vista === 'sec') h += eqTablaSec(d, pp);
  else h += '<div class="card" id="eq-bit"><p class="sub">Cargando…</p></div>';
  $('eq-cuerpo').innerHTML = h;
  eqEnlazar();
  if (EQ.vista === 'bit') eqBitacora();
}

function eqTablaProm(L, bajas) {
  if (!L.length) return '<div class="card"><p class="sub">' + (bajas ? 'Nadie ha sido dado de baja.' : 'Todavía no hay promotores. Usa «+ Agregar».') + '</p></div>';
  let h = '<div class="card tabla"><table><tr><th>Promotor</th><th>Secciones</th><th class="num">Capturados</th><th></th></tr>';
  L.forEach(p => {
    h += '<tr><td><b>' + esc(p.nombre) + '</b><div class="sub">' + esc(p.telefono || 'sin teléfono') + (bajas && p.baja ? ' · baja ' + esc(p.baja) : '') + '</div></td><td>' + (p.secciones.length ? esc(p.secciones.join(', ')) : '<span class="sub">sin sección</span>') +
      '</td><td class="num">' + eqNum(p.capturados) + '</td><td style="white-space:nowrap">' +
      (bajas ? '<button class="lnk" data-re="' + esc(p.id) + '">Reactivar</button>' : '<button class="lnk" data-ed="' + esc(p.id) + '">Editar</button>') + '</td></tr>';
    if (EQ.editando === p.id && !bajas) h += '<tr><td colspan="4" style="background:#fafbfd">' + eqFormulario(p) + '</td></tr>';
  });
  return h + '</table></div>';
}

function eqTablaSec(d, pp) {
  let h = '<div class="card tabla"><p class="sub" style="margin:0 0 8px">La meta de cada sección la comparten todos los promotores de esa sección. Escribe el número y pulsa Guardar.</p><div id="eq-sec-msg"></div><table><tr><th>Sección</th><th>Promotores</th><th class="num">Capturados</th><th class="num">Meta</th><th class="num">Necesarios</th><th></th></tr>';
  d.secciones.forEach(s => {
    const nec = pp && s.meta ? Math.ceil(s.meta / pp) : 0, n = s.promotores.length, sin = !n;
    h += '<tr><td><b>' + esc(s.seccion) + '</b></td><td>' + (sin ? '<span class="sub" style="color:var(--bad)">Sin promotor</span>' : esc(s.promotores.map(x => x.nombre).join(', '))) +
      '</td><td class="num">' + eqNum(s.capturados) + '</td><td class="num" style="min-width:110px"><input class="txt" style="padding:6px 8px;font-size:14px;text-align:right" inputmode="numeric" data-sm="' + esc(s.seccion) + '" value="' + eqCaja(s.meta) + '"></td>' +
      '<td class="num">' + (nec ? nec + (n < nec ? ' <span class="sub">(hay ' + n + ')</span>' : '') : '—') + '</td><td><button class="lnk" data-sg="' + esc(s.seccion) + '">Guardar</button></td></tr>';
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

function eqCajaClave() {
  const c = EQ.clave;
  return '<div class="card" style="border-color:var(--gold)"><h2>Clave de ' + esc(c.nombre) + '</h2><p class="sub">Cópiala ahora: <b>solo se muestra una vez</b>. Después en el sistema queda solo una huella.</p>' +
    '<p style="font-size:30px;margin:8px 0"><code class="cl" style="font-size:30px;letter-spacing:4px">' + esc(c.clave) + '</code></p>' +
    '<div class="fila"><button class="btn sm" id="c-copiar">Copiar mensaje para WhatsApp</button><button class="btn sec sm" id="c-listo">Ya la copié</button></div><div id="c-msg"></div></div>';
}

function eqEnlazar() {
  const $$ = (s) => document.querySelectorAll(s);
  ['eq-meta', 'eq-pp'].forEach(id => eqMiles($(id)));
  document.querySelectorAll('input[data-sm]').forEach(eqMiles);
  $('eq-nuevo').onclick = () => { EQ.nuevo = true; EQ.editando = ''; eqPintar(); $('eq-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
  $('eq-meta-g').onclick = () => eqHacer('equipo_meta', { seccion: '', meta: $('eq-meta').value }, 'Meta del municipio guardada.', 'eq-ajuste-msg');
  $('eq-pp-g').onclick = () => eqHacer('equipo_por_promotor', { valor: $('eq-pp').value }, 'Promovidos por promotor guardado.', 'eq-ajuste-msg');
  $$('#eq-vistas button').forEach(b => b.onclick = () => { EQ.vista = b.dataset.v; EQ.editando = ''; eqPintar(); });
  $$('button[data-ed]').forEach(b => b.onclick = () => { EQ.editando = EQ.editando === b.dataset.ed ? '' : b.dataset.ed; EQ.nuevo = false; eqPintar(); });
  $$('button[data-re]').forEach(b => b.onclick = async () => { const p = EQ.d.promotores.find(x => x.id === b.dataset.re); if (!confirm('¿Reactivar a ' + p.nombre + '? Se le da una clave nueva.')) return;
    const r = await eqHacer('equipo_reactivar', { id: p.id }, 'Reactivado.'); if (r && r.clave) { EQ.clave = { nombre: p.nombre, clave: r.clave }; EQ.vista = 'act'; eqPintar(); } });
  $$('button[data-sg]').forEach(b => b.onclick = () => { const s = b.dataset.sg, i = document.querySelector('input[data-sm="' + s + '"]'); eqHacer('equipo_meta', { seccion: s, meta: i.value }, 'Meta de la sección ' + s + ' guardada.', 'eq-sec-msg'); });
  if ($('eq-form')) {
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
