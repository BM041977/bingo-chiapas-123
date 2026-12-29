'use strict';
/* Pestaña «Representantes»: Estructura de Representantes de Casilla (un propietario y un suplente por casilla).
   Lee la acción rep_listar del servidor: { municipio, casillasMunicipio, porCasilla, casillas:[{seccion, casilla, propietario:{id,nombre,telefono}|null, suplente:{...}|null}] } */
const RC = { mun: '', d: null, vista: 'cas', abierto: false, f: { t: '', sec: '', q: '' } };
const rcTel = (t) => { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : (d || 'sin teléfono'); };
async function rcApi(accion, datos) { return api(accion, Object.assign({ clave: CLAVE, mun: RC.mun }, datos || {})); }

function vistaCasillas() {
  const el = $('p-casillas');
  if (!el.dataset.listo) {
    el.dataset.listo = '1';
    el.innerHTML = (function () { return '<div class="nv-hd"><div><div class="nv-k">Representantes de Casilla</div><h1>' + (ROL === 'admin' ? 'Municipios de Chiapas' : esc(MUN)) + '</h1><div class="nv-s">Propietarios y suplentes por casilla</div>' + (ROL === 'admin' ? '<div class="nv-ver-sel">Ver: <select id="rc-mun"><option value="">Elige un municipio…</option>' + LISTA.map(m => '<option value="' + esc(m) + '">' + esc(m) + '</option>').join('') + '</select></div>' : '') + '</div></div>'; })() +
      '<div id="rc-msg"></div><div id="rc-cuerpo"></div>';
    if (ROL === 'admin') $('rc-mun').onchange = () => { rcReset($('rc-mun').value); rcCargar(); };
  }
  rcReset(ROL === 'admin' ? $('rc-mun').value : MUN);
  rcCargar();
}
function rcReset(mun) { Object.assign(RC, { mun, d: null, vista: 'cas', abierto: false, f: { t: '', sec: '', q: '' } }); $('rc-cuerpo').innerHTML = ''; aviso($('rc-msg'), ''); }
async function rcCargar() {
  const mun = RC.mun; if (!mun) return;
  try { const d = await rcApi('rep_listar'); if (mun !== RC.mun) return; RC.d = d; aviso($('rc-msg'), ''); rcPintar(); }
  catch (e) { aviso($('rc-msg'), e.message, 'bad'); }
}
const rcCompleta = (c) => !!(c.propietario && c.suplente);

function rcPintar() {
  const d = RC.d; if (!d) return;
  const cas = d.casillas || [], por = d.porCasilla || 2, total = (d.casillasMunicipio || 0) * por;
  const reg = cas.reduce((n, c) => n + (c.propietario ? 1 : 0) + (c.suplente ? 1 : 0), 0);
  const inc = cas.filter(c => !rcCompleta(c)), r = total ? reg / total : 0;
  const pend = []; cas.forEach(c => [['propietario', 'Propietario'], ['suplente', 'Suplente']].forEach(k => { const p = c[k[0]]; if (p && p.estado === 'POR_APROBAR') pend.push({ seccion: c.seccion, casilla: c.casilla, cargo: k[0], rol: k[1], p }); }));
  const col = !total ? '#888888' : r >= .8 ? '#3A9163' : r >= .5 ? '#A8741A' : '#C23B2B';
  let h = '<div class="card"><div class="fila" style="justify-content:space-between"><h2 style="margin:0">Estructura de Representantes de Casilla · ' + esc(d.municipio || RC.mun) + '</h2><button class="btn sm" id="rc-nueva">+ Agregar casilla</button></div><div id="rc-form"' + (RC.abierto ? '' : ' hidden') + '>' + rcFormulario(d) + '</div>' +
    '<div class="nv-rings eq-rings" style="margin:10px 0 6px">' +
    nvTarjeta('', 'CASILLAS DEL MUNICIPIO', eqNum(d.casillasMunicipio || 0), 'registradas ' + eqNum(cas.length) + (d.casillasMunicipio && cas.length < d.casillasMunicipio ? ' · faltan ' + eqNum(d.casillasMunicipio - cas.length) : ''), d.casillasMunicipio ? Math.min(100, cas.length * 100 / d.casillasMunicipio) : 0) +
    nvTarjeta('', 'REPRESENTANTES POR CASILLA', eqNum(por), 'propietario y suplente', null) +
    nvTarjeta('', 'REPRESENTANTES NECESARIOS', eqNum(total), 'casillas × representantes por casilla', null) +
    nvTarjeta('', 'ESTRUCTURA ARMADA', eqNum(reg) + (total ? ' / ' + eqNum(total) : ''), total && reg < total ? 'faltan ' + eqNum(total - reg) : (total ? 'estructura completa' : 'sin casillas'), total ? Math.min(100, reg * 100 / total) : 0) + '</div>' +
    '<div class="eq-resumen"><span>Casillas registradas por los coordinadores: <b>' + eqNum(cas.length) + '</b>' + (d.casillasMunicipio ? ' de ' + eqNum(d.casillasMunicipio) + ' · faltan <b>' + eqNum(Math.max(0, d.casillasMunicipio - cas.length)) + '</b>' : '') + '</span></div></div>' +
    '<div class="tabs nav" id="rc-vistas" style="margin:14px 0 12px">' + [['cas', 'Casillas (' + cas.length + ')'], ['inc', 'Incompletas (' + inc.length + ')'], ['apr', 'Por aprobar (' + pend.length + ')']].map(v => '<button data-v="' + v[0] + '"' + (RC.vista === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>').join('') + '</div>';
  h += RC.vista === 'apr' ? rcPorAprobar(pend) : rcTabla(RC.vista === 'inc' ? inc : cas);
  $('rc-cuerpo').innerHTML = h;
  $('rc-nueva').onclick = () => { RC.abierto = !RC.abierto; $('rc-form').hidden = !RC.abierto; $('rc-ftit').textContent = 'Agregar casilla'; if (RC.abierto) $('rc-fsec').focus(); };
  rcFormEventos();
  $('rc-cuerpo').querySelectorAll('td.rc-acc').forEach(td => td.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const sec = td.dataset.sec, cas = td.dataset.cas;
    if (b.hasAttribute('data-ed')) {
      RC.abierto = true; $('rc-form').hidden = false; $('rc-fsec').value = sec; $('rc-ftipo').value = cas; $('rc-fsec').dispatchEvent(new Event('input'));
      $('rc-fsec').value = sec; $('rc-ftipo').dispatchEvent(new Event('input')); $('rc-ftit').textContent = 'Editar casilla · Sección ' + sec + ' · ' + cas; $('rc-form').scrollIntoView({ behavior: 'smooth', block: 'center' }); $('rc-pn').focus();
    } else if (b.hasAttribute('data-qt')) {
      td.innerHTML = '<span class="sub" style="color:#C23B2B">¿Quitar?</span> <button class="btn sm" data-si style="margin:0 4px">Sí</button><button class="btn sec sm" data-no style="margin:0">No</button>';
    } else if (b.hasAttribute('data-no')) { rcPintar();
    } else if (b.hasAttribute('data-si')) {
      b.disabled = true;
      try { RC.d = await rcApi('rep_quitar', { seccion: sec, casilla: cas }); rcPintar(); aviso($('rc-msg'), 'Casilla ' + cas + ' de la sección ' + sec + ' quitada.', 'ok'); }
      catch (er) { rcPintar(); aviso($('rc-msg'), er.message, 'bad'); }
    }
  });
  $('rc-cuerpo').querySelectorAll('a.rc-ver').forEach(a => a.onclick = e => { e.preventDefault(); const k = a.parentNode.querySelector('.rc-k'); const ver = k.textContent === '••••••'; k.textContent = ver ? k.dataset.k : '••••••'; a.textContent = ver ? 'Ocultar' : 'Ver'; });
  $('rc-cuerpo').querySelectorAll('a.rc-qr').forEach(a => a.onclick = e => { e.preventDefault(); rcQr(a.dataset); });
  $('rc-cuerpo').querySelectorAll('td.rc-apr').forEach(td => td.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const q = { seccion: td.dataset.sec, casilla: td.dataset.cas, cargo: td.dataset.cargo }, ok = b.hasAttribute('data-ok');
    b.disabled = true;
    try { RC.d = await rcApi(ok ? 'rep_aprobar' : 'rep_rechazar', q); rcPintar(); aviso($('rc-msg'), ok ? 'Aprobado. Ya tiene su clave.' : 'Rechazado y quitado de la casilla.', 'ok'); }
    catch (er) { aviso($('rc-msg'), er.message, 'bad'); b.disabled = false; }
  });
  $('rc-vistas').onclick = e => { const b = e.target.closest('button[data-v]'); if (b) { RC.vista = b.dataset.v; rcPintar(); } };
  rcFiltros();
}
function rcTabla(L) {
  if (!L.length) return '<div class="card"><p class="sub">' + (RC.vista === 'inc' ? 'Todas las casillas registradas tienen su propietario y su suplente.' : 'Todavía no hay casillas registradas. Cada coordinador las agrega desde «Mi estructura» en la App.') + '</p></div>';
  const secs = Array.from(new Set(L.map(c => c.seccion))).sort((a, b) => a - b);
  const falta = '<span class="rol rol-mal">Falta</span>';
  const quien = (p, sup, cargo, c) => p ? '<span class="chp"' + (sup ? ' style="background:#EDE9E0;color:#5A5A5A"' : '') + '>' + esc(p.nombre) + '</span><div class="sub">' + esc(rcTel(p.telefono)) + '</div>' +
    (p.estado === 'POR_APROBAR' ? '<div><span class="rol rol-mal">Por aprobar</span></div>' : (p.clave ? '<div class="sub">Clave <b class="rc-k" data-k="' + esc(p.clave) + '">••••••</b> <a href="#" class="rc-ver" data-cargo="' + cargo + '" data-sec="' + esc(c.seccion) + '" data-cas="' + esc(c.casilla) + '">Ver</a> · <a href="#" class="rc-qr" data-k="' + esc(p.clave) + '" data-n="' + esc(p.nombre) + '" data-sec="' + esc(c.seccion) + '" data-cas="' + esc(c.casilla) + '" data-cargo="' + cargo + '">QR</a></div>' : '')) : falta;
  let h = '<div class="card tabla"><h2 style="margin:0 0 10px">Representantes de Casilla por Sección</h2><div class="eq-filtros"><div class="tabs" id="rc-fr">' +
    [['', 'Todas (' + L.length + ')'], ['sinp', 'Sin propietario (' + L.filter(c => !c.propietario).length + ')'], ['sins', 'Sin suplente (' + L.filter(c => !c.suplente).length + ')']].map(v => '<button data-fr="' + v[0] + '">' + v[1] + '</button>').join('') + '</div>' +
    '<select id="rc-fs"><option value="">Todas las secciones</option>' + secs.map(x => '<option value="' + esc(x) + '">Sección ' + esc(x) + '</option>').join('') + '</select>' +
    '<input class="txt" id="rc-fq" type="search" autocomplete="off" spellcheck="false" placeholder="Buscar por nombre o teléfono"><span class="sub" id="rc-fn"></span></div>' +
    '<table><tr><th>Sección</th><th>Casilla</th><th>Propietario</th><th>Suplente</th><th>Estado</th><th>Acciones</th></tr>';
  L.forEach(c => {
    const ok = rcCompleta(c), sinp = !c.propietario, sins = !c.suplente;
    const est = ok ? '<b style="color:#3A9163">Completa</b>' : (sinp && sins ? '<b style="color:#C23B2B">Sin registrar</b>' : '<b style="color:#A8741A">Falta ' + (sinp ? 'propietario' : 'suplente') + '</b>');
    h += '<tr class="eq-fila r-' + (ok ? 'p' : 'o') + '" data-sinp="' + (sinp ? 1 : '') + '" data-sins="' + (sins ? 1 : '') + '" data-sec="' + esc(c.seccion) + '" data-q="' + esc(sinAcento([c.propietario && c.propietario.nombre, c.propietario && c.propietario.telefono, c.suplente && c.suplente.nombre, c.suplente && c.suplente.telefono, c.seccion, c.casilla].filter(Boolean).join(' '))) + '">' +
      '<td><b>' + esc(c.seccion) + '</b></td><td>' + esc(c.casilla) + '</td><td>' + quien(c.propietario, false, 'propietario', c) + '</td><td>' + quien(c.suplente, true, 'suplente', c) + '</td><td>' + est + '</td><td class="rc-acc" data-sec="' + esc(c.seccion) + '" data-cas="' + esc(c.casilla) + '"><button class="btn sec sm" data-ed style="margin:0 4px 0 0">Editar</button><button class="btn sec sm" data-qt style="margin:0">Quitar</button></td></tr>';
  });
  return h + '</table></div>';
}
function rcPorAprobar(L) {
  if (!L.length) return '<div class="card"><p class="sub">No hay representantes por aprobar.</p></div>';
  return '<div class="card tabla"><h2 style="margin:0 0 4px">Representantes por aprobar</h2><p class="sub" style="margin:0 0 10px">Los registró el coordinador de la sección. Al aprobarlos se crea su clave para el Día D.</p><table><tr><th>Sección</th><th>Casilla</th><th>Cargo</th><th>Nombre</th><th>Teléfono</th><th>Acciones</th></tr>' +
    L.map(x => '<tr class="r-o"><td><b>' + esc(x.seccion) + '</b></td><td>' + esc(x.casilla) + '</td><td>' + x.rol + '</td><td><b>' + esc(x.p.nombre) + '</b></td><td>' + esc(rcTel(x.p.telefono)) + '</td><td class="rc-apr" data-sec="' + esc(x.seccion) + '" data-cas="' + esc(x.casilla) + '" data-cargo="' + x.cargo + '"><button class="btn sm" data-ok style="margin:0 4px 0 0">Aprobar</button><button class="btn sec sm" data-no style="margin:0">Rechazar</button></td></tr>').join('') + '</table></div>';
}
function rcFiltros() {
  const bar = document.getElementById('rc-fr'); if (!bar) return;
  const F = RC.f, filas = Array.from(document.querySelectorAll('#rc-cuerpo tr.eq-fila'));
  const aplicar = () => {
    const q = sinAcento(F.q || '').trim(); let n = 0;
    bar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.fr === F.t));
    filas.forEach(tr => { const ok = (!F.t || (F.t === 'sinp' ? tr.dataset.sinp : tr.dataset.sins)) && (!F.sec || tr.dataset.sec === F.sec) && (!q || tr.dataset.q.includes(q)); tr.hidden = !ok; if (ok) n++; });
    $('rc-fn').textContent = (F.t || F.sec || q) ? 'Mostrando ' + n + ' de ' + filas.length : '';
  };
  bar.onclick = e => { const b = e.target.closest('button[data-fr]'); if (b) { F.t = b.dataset.fr; aplicar(); } };
  $('rc-fs').value = F.sec; $('rc-fs').onchange = () => { F.sec = $('rc-fs').value; aplicar(); };
  $('rc-fq').value = F.q; $('rc-fq').oninput = () => { F.q = $('rc-fq').value; aplicar(); };
  aplicar();
}

/** Formulario «+ Agregar casilla»: sección y tipo de casilla (se escriben o se eligen; pueden ser nuevos) y, si se quiere, propietario y suplente (nombre y teléfono de 10 dígitos). Si la casilla ya existe, se cargan sus datos y se pueden cambiar. */
function rcFormulario(d) {
  const secs = d.secciones || [], tipos = d.tipos || ['Básica', 'Contigua 1', 'Contigua 2', 'Extraordinaria', 'Especial'];
  const caja = (id, ph, tel) => '<input class="txt" id="' + id + '" ' + (tel ? 'inputmode="numeric" maxlength="10" ' : 'autocomplete="off" ') + 'placeholder="' + ph + '">';
  return '<div style="border:1px solid #E8E4DC;border-radius:12px;padding:14px;margin:10px 0 4px;background:#F4F1EA"><b id="rc-ftit">Agregar casilla</b>' +
    '<div class="rc-g"><div><label for="rc-fsec">Sección</label><input class="txt" id="rc-fsec" list="rc-seclist" inputmode="numeric" maxlength="6" autocomplete="off" placeholder="Escribe o elige"><datalist id="rc-seclist">' + secs.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></div>' +
    '<div><label for="rc-ftipo">Casilla</label><input class="txt" id="rc-ftipo" list="rc-tipolist" maxlength="30" autocomplete="off" placeholder="Escribe o elige"><datalist id="rc-tipolist">' + tipos.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></div></div>' +
    '<div class="rc-g"><div><label for="rc-pn">Propietario · nombre</label>' + caja('rc-pn', 'Nombre completo') + '</div><div><label for="rc-pt">Teléfono (10 dígitos)</label>' + caja('rc-pt', '10 dígitos', 1) + '</div></div>' +
    '<div class="rc-g"><div><label for="rc-sn">Suplente · nombre</label>' + caja('rc-sn', 'Nombre completo') + '</div><div><label for="rc-st">Teléfono (10 dígitos)</label>' + caja('rc-st', '10 dígitos', 1) + '</div></div>' +
    '<div id="rc-fmsg"></div><div class="fila" style="margin-top:12px"><button class="btn sm" id="rc-guardar" style="margin:0">Guardar casilla</button><button class="btn sec sm" id="rc-cancelar" style="margin:0">Cancelar</button></div>' +
    '<p class="sub" style="margin:10px 0 0">El propietario y el suplente se pueden dejar vacíos y registrarlos después. Si la casilla ya existe, se cargan sus datos para cambiarlos.</p></div>';
}
function rcFormEventos() {
  const g = (id) => document.getElementById(id); if (!g('rc-guardar')) return;
  const cargar = () => {
    const sec = g('rc-fsec').value, tipo = g('rc-ftipo').value;
    const c = sec && tipo ? ((RC.d && RC.d.casillas) || []).find(x => String(x.seccion) === String(+sec || sec) && x.casilla.toLowerCase() === tipo.trim().toLowerCase()) : null;
    g('rc-pn').value = c && c.propietario ? c.propietario.nombre : ''; g('rc-pt').value = c && c.propietario ? c.propietario.telefono : '';
    g('rc-sn').value = c && c.suplente ? c.suplente.nombre : ''; g('rc-st').value = c && c.suplente ? c.suplente.telefono : '';
    aviso(g('rc-fmsg'), c ? 'Esa casilla ya existe: puedes cambiar a sus representantes.' : '', 'ok');
  };
  g('rc-fsec').oninput = () => { g('rc-fsec').value = g('rc-fsec').value.replace(/\D/g, '').slice(0, 6); cargar(); }; g('rc-ftipo').oninput = cargar;
  ['rc-pt', 'rc-st'].forEach(id => g(id).oninput = () => { g(id).value = g(id).value.replace(/\D/g, '').slice(0, 10); });
  g('rc-cancelar').onclick = () => { RC.abierto = false; g('rc-form').hidden = true; };
  g('rc-guardar').onclick = async () => {
    const b = g('rc-guardar'); b.disabled = true; aviso(g('rc-fmsg'), '');
    try {
      const sec = g('rc-fsec').value.trim();
      if (!sec) throw new Error('Escribe o elige la sección.');
      const d = await rcApi('rep_guardar', { casilla: { seccion: g('rc-fsec').value, casilla: g('rc-ftipo').value, propietario: g('rc-pn').value, telPropietario: g('rc-pt').value, suplente: g('rc-sn').value, telSuplente: g('rc-st').value } });
      RC.d = d; RC.abierto = false; rcPintar(); aviso($('rc-msg'), 'Casilla guardada.', 'ok');
    } catch (e) { aviso(g('rc-fmsg'), e.message, 'bad'); b.disabled = false; }
  };
}

/** Ventana con un QR (liga a la App con el municipio y la clave ya puestos). La usan Representantes y Accesos del candidato. */
function qrVentana(o) {
  let svg = ''; try { const q = qrcode(0, 'M'); q.addData(o.link); q.make(); svg = q.createSvgTag({ cellSize: 10, margin: 2, scalable: true }); } catch (x) { svg = ''; }
  const ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(23,19,15,.6);z-index:200;display:flex;align-items:center;justify-content:center;padding:20px';
  ov.innerHTML = '<div class="card" style="width:100%;max-width:340px;margin:0;text-align:center"><h2 style="margin:0 0 4px">' + esc(o.titulo) + '</h2>' +
    '<p class="sub" style="margin:0 0 10px">' + esc(o.sub) + '</p>' +
    '<div style="width:240px;max-width:100%;margin:0 auto">' + (svg ? svg.replace('<svg', '<svg style="width:100%;height:auto;display:block"') : '<span class="sub">No pude armar el QR.</span>') + '</div>' +
    '<p class="sub" style="margin:10px 0 0">' + esc(o.pie) + '</p>' +
    '<div class="fila" style="margin-top:12px;justify-content:center"><button class="btn sm" id="rq-copiar" style="margin:0">Copiar liga</button><button class="btn sec sm" id="rq-cerrar" style="margin:0">Cerrar</button></div></div>';
  document.body.appendChild(ov);
  const cerrar = () => ov.remove();
  ov.onclick = e => { if (e.target === ov) cerrar(); };
  ov.querySelector('#rq-cerrar').onclick = cerrar;
  ov.querySelector('#rq-copiar').onclick = async e => { try { await navigator.clipboard.writeText(o.link); e.target.textContent = 'Copiada'; } catch (x) { e.target.textContent = 'No pude copiar'; } };
}
/** QR del representante: abre la App con el municipio y su clave ya puestos. Solo le falta escribir su teléfono. */
function rcQr(d) {
  const base = location.href.split('?')[0].split('#')[0].replace(/panel\/(index\.html)?$/, '') + 'app/';
  qrVentana({ link: base + '?m=' + encodeURIComponent(String(RC.mun).replace(/ /g, '_')) + '&k=' + encodeURIComponent(d.k), titulo: 'QR de ' + d.n,
    sub: 'Representante ' + d.cargo + ' · Sección ' + d.sec + ' · Casilla ' + d.cas, pie: 'Al escanearlo solo escribe su teléfono. Entra antes del Día D, con internet.' });
}
