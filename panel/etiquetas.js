'use strict';
/* Hojas de etiquetas con QR (solo Administración general). Cada sección se reparte en hojas numeradas de 40 promovidos, por promotor.
   El servidor (foto_hoja) crea los códigos y regresa solo códigos; aquí se arma la hoja para imprimir o guardar como PDF. */
const ETQ_BASE = 'https://mandafoto.online/f/';
function etqQr(codigo) { const q = qrcode(0, 'M'); q.addData(ETQ_BASE + codigo); q.make(); return q.createSvgTag({ cellSize: 10, margin: 3, scalable: true }).replace('<svg', '<svg style="width:100%;height:100%;display:block"'); }

/** HTML de la hoja (carta, 5 columnas x 8 filas de 39 x 29.5 mm; QR de 25 mm; código vertical al costado). */
function etqHojaHtml(sec, mun, n, codigos, prom) {
  let c = '';
  for (let i = 0; i < 40; i++) {
    const cod = codigos[i];
    c += '<div class="ce">' + (cod ? '<div class="qr">' + etqQr(cod) + '</div><div class="cd">' + esc(cod) + '</div>' : '') + '</div>';
  }
  return '<section class="pg"><div class="en"><b>Sección ' + esc(sec) + '</b> &nbsp;·&nbsp; Hoja ' + esc(n) + ' &nbsp;·&nbsp; ' + esc(mun) + ' &nbsp;·&nbsp; Promotor: <b>' + esc(prom) + '</b></div>' +
    '<div class="sb">Despega solo el QR y entrégalo. El código queda aquí como control (espacio vacío = ya entregado).</div><div class="gr">' + c + '</div></section>';
}
const ETQ_CSS = '@page{size:letter;margin:0}*{box-sizing:border-box}html,body{background:#fff}body{margin:0;font-family:Arial,Helvetica,sans-serif;color:#000;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
  '.pg{width:215.9mm;height:279.4mm;position:relative;page-break-after:always;overflow:hidden}.pg:last-child{page-break-after:auto}' +
  '.en{position:absolute;left:10.45mm;top:9mm;font-size:11pt}.sb{position:absolute;left:10.45mm;top:15.5mm;font-size:6.5pt}' +
  '.gr{position:absolute;left:10.45mm;top:22mm;width:195mm;display:grid;grid-template-columns:repeat(5,39mm);grid-auto-rows:29.5mm}' +
  '.ce{position:relative;border:.2mm dashed #aaa}.qr{position:absolute;left:1.5mm;top:2mm;width:25.5mm;height:25.5mm;border:.2mm solid #333}' +
  '.cd{position:absolute;left:29mm;top:2mm;height:25.5mm;writing-mode:vertical-rl;transform:rotate(180deg);font:bold 8pt "Courier New",monospace;white-space:nowrap}';

/** Abre la ventana de impresión con las hojas (el navegador permite «Guardar como PDF»; imprimir al 100 %). */
function etqImprimir(hojas, sec, mun, prom) {
  const f = document.createElement('iframe'); f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0';
  document.body.appendChild(f);
  const d = f.contentWindow.document; d.open();
  d.write('<!doctype html><html><head><meta charset="utf-8"><title>Etiquetas sección ' + esc(sec) + '</title><style>' + ETQ_CSS + '</style></head><body>' + hojas.map(h => etqHojaHtml(sec, mun, h.hoja, h.codigos, h.promotor || prom)).join('') + '</body></html>');
  d.close();
  setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); }, 400);
}

/** Ventana de la sección: cuenta, crea hojas nuevas y baja de la hoja X a la hoja Y. */
async function etqAbrir(seccion) {
  if (ROL !== 'admin') return;
  const old = $('etq-modal'); if (old) old.remove();
  const m = document.createElement('div'); m.id = 'etq-modal';
  m.style.cssText = 'position:fixed;inset:0;background:rgba(23,19,15,.55);z-index:50;display:flex;align-items:center;justify-content:center;padding:16px';
  m.innerHTML = '<div class="card" style="max-width:520px;width:100%;margin:0"><h2 style="margin-top:0">Hojas de etiquetas · Sección ' + esc(seccion) + '</h2><div id="etq-p"></div><div id="etq-c"><p class="sub">Cargando…</p></div><div id="etq-m"></div>' +
    '<div class="fila" style="margin-top:12px"><button class="btn sec sm" id="etq-x" style="margin:0">Cerrar</button></div></div>';
  document.body.appendChild(m);
  $('etq-x').onclick = () => m.remove();
  const msg = (t, c) => aviso($('etq-m'), t, c || 'warn');
  let PROM = '';
  const pintar = (r) => {
    const sueltos = r.sobrantes;
    $('etq-c').innerHTML =
      '<p style="margin:6px 0">Promovidos de este promotor: <b>' + NF.format(r.registrados) + '</b> · Hojas creadas: <b>' + (r.hojasCreadas ? '1 a ' + r.hojasCreadas : 'ninguna') + '</b></p>' +
      '<p style="margin:6px 0">Sin hoja todavía: <b>' + NF.format(r.sinHoja) + '</b>' + (r.sinHoja ? ' (' + r.nuevasCompletas + ' hoja' + (r.nuevasCompletas === 1 ? '' : 's') + ' completa' + (r.nuevasCompletas === 1 ? '' : 's') + (sueltos ? ' y ' + sueltos + ' suelto' + (sueltos === 1 ? '' : 's') : '') + ')' : '') + '</p>' +
      '<div class="fila" style="margin:8px 0;flex-wrap:wrap">' +
      (r.nuevasCompletas ? '<button class="btn sm" id="etq-nuevas" style="margin:0">Crear ' + r.nuevasCompletas + ' hoja' + (r.nuevasCompletas === 1 ? '' : 's') + ' nueva' + (r.nuevasCompletas === 1 ? '' : 's') + '</button>' : '') +
      (sueltos ? '<button class="btn sec sm" id="etq-sueltos" style="margin:0">Crear hoja con los ' + sueltos + ' sueltos</button>' : '') + '</div>' +
      (r.hojasCreadas ? '<hr style="border:0;border-top:1px solid var(--line);margin:12px 0"><label>Bajar PDF: de la hoja</label><div class="fila" style="align-items:center"><input class="txt" id="etq-d" inputmode="numeric" style="width:80px" value="' + r.hojasCreadas + '"> <span>a la hoja</span> <input class="txt" id="etq-h" inputmode="numeric" style="width:80px" value="' + r.hojasCreadas + '"> <button class="btn sm" id="etq-bajar" style="margin:0">Descargar PDF</button></div><p class="sub" style="margin-top:6px">En la ventana de impresión elige «Guardar como PDF», tamaño carta, escala 100 %, sin márgenes.</p>' : '');
    const crear = async (completas) => {
      msg('Creando hojas…');
      try { const x = await eqApi('foto_hoja', { seccion, promotor: PROM, crear: true, completas }); msg('Listo: se crearon ' + x.creadasAhora + ' hoja(s).', 'ok'); pintar(x); }
      catch (e) { msg(e.message, 'bad'); }
    };
    if ($('etq-nuevas')) $('etq-nuevas').onclick = () => crear(true);
    if ($('etq-sueltos')) $('etq-sueltos').onclick = () => { if (confirm('Se creará una hoja con solo ' + sueltos + ' promovidos. Los que se registren después irán en la hoja siguiente. ¿Continuar?')) crear(false); };
    if ($('etq-bajar')) $('etq-bajar').onclick = async () => {
      const d = parseInt($('etq-d').value, 10), h = parseInt($('etq-h').value, 10);
      if (!d || !h || h < d) return msg('Escribe un rango válido (por ejemplo 3 a 3).', 'bad');
      msg('Preparando…');
      try { const x = await eqApi('foto_hoja', { seccion, promotor: PROM, desde: d, hasta: h }); msg('Listo: ' + x.hojas.length + ' hoja(s) para imprimir.', 'ok'); etqImprimir(x.hojas, x.seccion, x.municipio, x.promotor); }
      catch (e) { msg(e.message, 'bad'); }
    };
  };
  const elegir = async () => {
    $('etq-m').innerHTML = ''; $('etq-c').innerHTML = '<p class="sub">Cargando…</p>';
    if (!PROM) { $('etq-c').innerHTML = '<p class="sub">Elige un promotor.</p>'; return; }
    try { pintar(await eqApi('foto_hoja', { seccion, promotor: PROM })); } catch (e) { $('etq-c').innerHTML = ''; msg(e.message, 'bad'); }
  };
  try {
    const l = await eqApi('foto_hoja', { seccion });
    if (!l.promotores.length) { $('etq-c').innerHTML = '<p class="sub">Esta sección todavía no tiene promovidos registrados.</p>'; return; }
    $('etq-p').innerHTML = '<label>Promotor</label><select class="txt" id="etq-s" style="width:100%"><option value="">— Elige un promotor —</option>' +
      l.promotores.map(p => '<option value="' + esc(p.nombre) + '">' + esc(p.nombre) + ' · ' + NF.format(p.registrados) + ' promovido' + (p.registrados === 1 ? '' : 's') + '</option>').join('') + '</select>';
    $('etq-p').innerHTML += '<div class="fila" style="margin:10px 0 0;align-items:center;flex-wrap:wrap"><button class="btn sec sm" id="etq-todo" style="margin:0">Descargar toda la sección</button><span class="sub" style="margin:0">Un solo PDF con las hojas de todos los promotores (crea las que falten).</span></div>';
    $('etq-todo').onclick = async () => {
      const n = l.promotores.length;
      if (!confirm('Se crearán las hojas que falten de los ' + n + ' promotor' + (n === 1 ? '' : 'es') + ' de esta sección (también las que tengan pocos promovidos) y se bajará un solo PDF. Los que se registren después irán en hojas nuevas. ¿Continuar?')) return;
      msg('Preparando toda la sección… puede tardar un poco.');
      try { const x = await eqApi('foto_hoja', { seccion, todos: true }); msg('Listo: ' + x.hojas.length + ' hoja(s) de ' + x.promotores + ' promotor(es).', 'ok'); etqImprimir(x.hojas, x.seccion, x.municipio, ''); if (PROM) elegir(); }
      catch (e) { msg(e.message, 'bad'); }
    };
    $('etq-c').innerHTML = '<p class="sub">Elige un promotor.</p>';
    if (l.promotores.length === 1) { $('etq-s').value = l.promotores[0].nombre; PROM = l.promotores[0].nombre; elegir(); }
    $('etq-s').onchange = () => { PROM = $('etq-s').value; elegir(); };
  } catch (e) { $('etq-c').innerHTML = ''; msg(e.message, 'bad'); }
}
