'use strict';
/* Día D: mapa por sección con el porcentaje de participación. Solo cifras por sección, sin personas ni domicilios. */
const DDM = { mun: '', geo: null, vb: null, vb0: null, sel: '' };
const DDM_AZ = ['#eef1f6', '#cfe0f3', '#9fc1e6', '#6698d0', '#3568ab', '#1F3F6E'];   // mismos azules que la pantalla Mapa
const ddAzul = (v) => (!v || !v.esperado) ? '#CFC9BD' : !v.votaron ? DDM_AZ[0] : DDM_AZ[Math.min(5, Math.max(1, Math.ceil(v.avance * 5)))];
const DDM_COL = { ok: '#3A9163', med: '#E6B23A', bajo: '#C23B2B', sin: '#CFC9BD' };   // verde, amarillo y rojo de semáforo
function ddMapaReset() { DD.ultimo = null; DDM.mun = ''; DDM.sel = ''; DDM.geo = DDM.vb = DDM.vb0 = null; }

async function ddMapa(mun, r, cls) {
  DD.ultimo = r; DD.de = mun;
  const caja = $('dd-mapa'); if (!caja) return;
  if (DDM.mun !== mun || !DDM.geo) {
    try {
      const x = await fetch('geo/' + encodeURIComponent(mun.replace(/ /g, '_')) + '.json'); if (!x.ok) throw new Error();
      const g = await x.json(); DDM.mun = mun; DDM.geo = g; DDM.vb = DDM.vb0 = null; DDM.sel = '';
    } catch (e) { if (caja.isConnected) caja.innerHTML = ''; return; }
  }
  if (!caja.isConnected) return;                 // ya se volvió a pintar
  const datos = {}; r.secciones.forEach(s => { datos[String(parseInt(s.seccion, 10))] = s; });
  const dib = Object.keys(DDM.geo).filter(s => DDM.geo[s].g.length);
  if (!dib.length) { caja.innerHTML = ''; return; }
  let x0 = 999, x1 = -999, y0 = 999, y1 = -999;
  dib.forEach(s => DDM.geo[s].g.forEach(a => a.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); })));
  const kx = Math.cos((y0 + y1) / 2 * Math.PI / 180), E = 1000 / Math.max((x1 - x0) * kx, y1 - y0), X = x => (x - x0) * kx * E, Y = y => (y1 - y) * E;
  DDM.vb0 = [-10, -10, X(x1) + 20, Y(y0) + 20]; DDM.caja = {};
  let p = '', t = '';
  dib.forEach(s => {
    let d = '', mayor = null;
    DDM.geo[s].g.forEach(a => {
      const q = a.map(([x, y]) => [X(x), Y(y)]); d += 'M' + q.map(v => v[0].toFixed(1) + ' ' + v[1].toFixed(1)).join('L') + 'Z';
      const xs = q.map(v => v[0]), ys = q.map(v => v[1]), c = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      if (!mayor || (c[2] - c[0]) * (c[3] - c[1]) > (mayor[2] - mayor[0]) * (mayor[3] - mayor[1])) mayor = c;
    });
    DDM.caja[s] = mayor;
    const v = datos[s], con = v && v.esperado, k = con ? cls(v) : 'sin', pc = con ? Math.round(v.avance * 100) + '%' : '—';
    const cx = ((mayor[0] + mayor[2]) / 2).toFixed(1), cy = ((mayor[1] + mayor[3]) / 2).toFixed(1);
    p += '<path data-s="' + s + '" d="' + d + '" fill="' + DDM_COL[k] + '" fill-rule="evenodd" stroke="#fff" stroke-width="1.5" stroke-linejoin="round" vector-effect="non-scaling-stroke" style="cursor:pointer"><title>Sección ' + s + ': ' + (con ? pc + ' (' + NF.format(v.votaron) + ' de ' + NF.format(v.esperado) + ')' : 'sin padrón capturado') + '</title></path>';
    const f = con ? Math.max(0, Math.min(1, v.avance)) : 0;
    t += '<g data-rs="' + s + '" data-cx="' + cx + '" data-cy="' + cy + '" style="pointer-events:none"><circle r="21" fill="#fff" stroke="#17130F" stroke-width="1"/><circle r="16.5" fill="none" stroke="#E8E4DC" stroke-width="4.5"/>' + (f > 0 ? '<circle r="16.5" fill="none" stroke="' + DDM_COL[k] + '" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="' + (103.7 * f).toFixed(1) + ' 103.7" transform="rotate(-90)"/>' : '') + '<text y="3.6" text-anchor="middle" fill="#17130F" font-size="10.5" font-weight="800">' + s + '</text></g>';
    if (con) t += '<text data-v="' + s + '" data-cx="' + cx + '" data-cy="' + cy + '" x="' + cx + '" y="' + cy + '" text-anchor="middle" fill="#fff" stroke="#17130F" style="pointer-events:none;paint-order:stroke;font-weight:700">V ' + pc + '</text>';
  });
  const punto = (c, tx) => '<span style="display:inline-block;margin-right:12px;white-space:nowrap"><i style="display:inline-block;width:12px;height:12px;background:' + c + ';vertical-align:-2px"></i> ' + tx + '</span>';
  caja.innerHTML = '<div class="card"><div class="fila" style="justify-content:space-between;margin-bottom:6px"><h2 style="margin:0">Mapa por sección</h2><button class="btn sm sec" id="dd-ver">Ocultar mapa ▴</button></div><div id="dd-mapa-in"><label for="dd-sec" style="margin-top:0">Acercar a una sección</label><select id="dd-sec"><option value="">Todo el municipio</option>' + dib.slice().sort((a, b) => a - b).map(s => '<option>' + s + '</option>').join('') + '</select>' +
    '<div class="fila" style="margin:8px 0"><button class="btn sm sec" id="dd-mas">＋</button><button class="btn sm sec" id="dd-menos">－</button><button class="btn sm sec" id="dd-todo">Ver todo</button></div>' +
    '<svg id="dd-svg" width="100%" style="height:min(70vh,560px);background:#fff;border:1px solid var(--line);border-radius:10px;touch-action:none" role="img" aria-label="Participación por sección">' + p + t + '</svg>' +
    '<div class="nota">' + punto(DDM_COL.ok, '80% o más') + punto(DDM_COL.med, '50% a 79%') + punto(DDM_COL.bajo, 'menos de 50%') + punto(DDM_COL.sin, 'sin padrón') + '<br>V = porcentaje del voto duro esperado que ya votó en la sección.</div></div></div>';
  const svg = $('dd-svg');
  ddVB(DDM.vb || DDM.vb0);
  const ver = () => { $('dd-mapa-in').style.display = window.DD_OCULTO ? 'none' : ''; $('dd-ver').textContent = window.DD_OCULTO ? 'Mostrar mapa ▾' : 'Ocultar mapa ▴'; };
  $('dd-ver').onclick = () => { window.DD_OCULTO = !window.DD_OCULTO; ver(); };
  ver();
  const zoomDD = f => { const [x, y, w, h] = DDM.vb; ddVB([x + w * (1 - f) / 2, y + h * (1 - f) / 2, w * f, h * f]); };
  $('dd-mas').onclick = () => zoomDD(.6); $('dd-menos').onclick = () => zoomDD(1 / .6); $('dd-todo').onclick = () => { $('dd-sec').value = ''; ddVB(DDM.vb0); };
  $('dd-sec').onchange = () => { const v = $('dd-sec').value; if (v) ddSel(v, true); else ddVB(DDM.vb0); };
  let ini = null, movio = false;
  svg.onpointerdown = e => { ini = { x: e.clientX, y: e.clientY, vb: DDM.vb.slice(), k: 1 / svg.getScreenCTM().a, s: e.target.getAttribute('data-s') }; movio = false; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => {
    if (!ini) return;
    const dx = e.clientX - ini.x, dy = e.clientY - ini.y; if (Math.abs(dx) + Math.abs(dy) > 6) movio = true;
    if (movio) ddVB([ini.vb[0] - dx * ini.k, ini.vb[1] - dy * ini.k, ini.vb[2], ini.vb[3]]);
  };
  svg.onpointerup = () => { if (ini && !movio && ini.s) ddSel(ini.s); ini = null; };
  svg.onpointercancel = () => { ini = null; };
  if (DDM.sel && DDM.caja[DDM.sel]) { $('dd-sec').value = DDM.sel; ddResalta(); }
}
function ddSel(s, mover) {                       // sección elegida: contorno negro y, desde el selector, acercamiento (igual que la pantalla Mapa)
  DDM.sel = s; const c = DDM.caja && DDM.caja[s];
  if ($('dd-sec')) $('dd-sec').value = s;
  if (mover && c) { const w = Math.max((c[2] - c[0]) * 2, 40), h = Math.max((c[3] - c[1]) * 2, 40); ddVB([(c[0] + c[2]) / 2 - w / 2, (c[1] + c[3]) / 2 - h / 2, w, h]); }
  ddResalta();
}
function ddResalta() {
  document.querySelectorAll('#dd-tab tr[data-s]').forEach(tr => tr.classList.toggle('sel', tr.dataset.s === DDM.sel));
  const svg = $('dd-svg'); if (!svg) return;
  svg.querySelectorAll('path[data-s]').forEach(p => {
    const on = p.dataset.s === DDM.sel;
    p.setAttribute('stroke', on ? '#17130F' : '#fff'); p.setAttribute('stroke-width', on ? 3 : 1.5);
    if (on) p.parentNode.insertBefore(p, svg.querySelector('g[data-rs],text[data-v]'));
  });
}
function ddVB(v) {                               // el acercamiento se conserva cuando se actualiza cada minuto
  const svg = $('dd-svg'); if (!svg) return;
  DDM.vb = v.slice(); svg.setAttribute('viewBox', v.join(' '));
  const r = svg.getBoundingClientRect(), u = Math.max(v[2] / (r.width || 600), v[3] / (r.height || 500));
  svg.querySelectorAll('g[data-rs]').forEach(g => {
    const s = g.dataset.rs, c = DDM.caja[s], an = (c[2] - c[0]) / u, al = (c[3] - c[1]) / u, k = Math.max(.6, Math.min(1, Math.min(an, al) / 44));
    const vt = svg.querySelector('text[data-v="' + s + '"]'), verV = !!vt && an > 46 && al > 30;
    g.setAttribute('transform', 'translate(' + g.dataset.cx + ' ' + (parseFloat(g.dataset.cy) - (verV ? 4.5 * u : 0)) + ') scale(' + (u * k) + ')');
    if (vt) { vt.style.fontSize = 12 * u + 'px'; vt.setAttribute('stroke-width', 3 * u); vt.setAttribute('y', (parseFloat(vt.dataset.cy) + 27 * u).toFixed(2)); vt.style.display = verV ? '' : 'none'; }
  });
}

function ddMini(p, col, px) {                    // anillo chico sin texto, para listas y tablas
  const f = Math.max(0, Math.min(100, p)) / 100, r = 15;
  return '<svg viewBox="0 0 40 40" width="' + px + '" height="' + px + '" class="dd-mini" aria-hidden="true"><circle cx="20" cy="20" r="' + r + '" fill="none" stroke="#E8E4DC" stroke-width="6"/><circle cx="20" cy="20" r="' + r + '" fill="none" stroke="' + col + '" stroke-width="6" stroke-linecap="round" stroke-dasharray="' + (94.25 * f).toFixed(1) + ' 94.25" transform="rotate(-90 20 20)"/></svg>';
}
