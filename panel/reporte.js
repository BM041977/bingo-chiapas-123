'use strict';
/* Reporte para imprimir o guardar como PDF. Usa lo que ya cargó el mapa y el avance del municipio. No incluye nombres ni teléfonos de promovidos. */
function reporteQuitar() { const e = document.getElementById('reporte'); if (e) e.remove(); if (reporteNombre.antes) document.title = reporteNombre.antes; }

function reporteEstado(ocupado) {
  const b = $('b-rep'); b.disabled = ocupado; b.textContent = ocupado ? 'Preparando…' : 'Imprimir reporte';
}

// Abre la pestaña Mapa (de ahí salen los mapas del reporte) y espera a que termine de cargar
async function reporteMapaListo() {
  irA('mapa');
  if (ROL === 'admin' && !$('mp-mun').value) { aviso($('mp-msg'), 'Elige un municipio y vuelve a tocar «Imprimir reporte».', 'warn'); return null; }
  for (let i = 0; i < 300 && CLAVE; i++) {
    if (MP) return MP;
    if ($('mp-msg').querySelector('.bad')) return null;
    await new Promise(r => setTimeout(r, 100));
  }
  return null;
}

// Reporte del Día D: el mapa semáforo y las cifras por sección, con la última consulta en pantalla
function reporteDia(r) {
  reporteQuitar();
  const hora = new Date(r.consultado).toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'long', timeStyle: 'short' });
  const nombre = String(r.municipio).replace(/_/g, ' ');
  const cls = s => !s.esperado ? 'sin' : (s.avance >= 0.67 ? 'ok' : s.avance >= 0.34 ? 'med' : 'bajo');
  let esp = 0, vot = 0; const n = { ok: 0, med: 0, bajo: 0, sin: 0 };
  r.secciones.forEach(s => { esp += s.esperado; vot += s.votaron; n[cls(s)]++; });
  const pct = esp ? (vot * 100 / esp).toFixed(1) : '0.0';
  const H = reporteHojas({ nombre }, hora, 'Reporte del Día D');
  H.bloque('<h2>Corte de la votación</h2><p>Al corte consultado el <b>' + esc(hora) + '</b>, en <b>' + esc(nombre) + '</b> han votado <b>' + NF.format(vot) + '</b> de <b>' + NF.format(esp) + '</b> personas del voto duro esperado, un avance de <b>' + pct + '%</b>.</p>');
  H.bloque('<div class="kpis rp-4">' + kpi(NF.format(n.ok), 'Secciones en verde') + kpi(NF.format(n.med), 'En amarillo') + kpi(NF.format(n.bajo), 'En rojo') + kpi(NF.format(n.sin), 'Sin padrón') + '</div>');
  const svg = $('dd-svg');
  if (svg) { const v = DDM.vb.slice(), sel0 = DDM.sel, volver = reporteMedir(svg, 520); DDM.sel = ''; ddResalta(); ddVB(DDM.vb0); reporteCopiar(H, svg, 520, 'Mapa por sección', 'Verde: 67% o más. Amarillo: de 34% a 66%. Rojo: menos de 34%. Gris: sin padrón. V = porcentaje del voto duro esperado que ya votó.'); volver(); DDM.sel = sel0; ddResalta(); ddVB(v); }
  H.otra();
  H.tabla('Avance por sección', ['Sección', 'Voto duro esperado', 'Han votado', 'Avance'], r.secciones.map(s => ['<i class="rp-luz ' + cls(s) + '"></i> ' + esc(s.seccion), s.esperado ? NF.format(s.esperado) : '—', s.esperado ? NF.format(s.votaron) : '—', s.esperado ? (s.avance * 100).toFixed(1) + '%' : '—']));
  H.numerar();
  return nombre;
}

async function imprimirDia() {
  reporteEstado(true);
  try {
    if (!DD.mun) { aviso($('dd-msg'), 'Elige un municipio y vuelve a tocar «Imprimir reporte».', 'warn'); return; }
    await cargarDD(); await DD.mapa;
    const r = DD.ultimo; if (!CLAVE || !r || DD.de !== DD.mun) return;
    const nombre = reporteDia(r); reporteNombre('Día D ' + nombre, '');
    await Promise.all([...document.querySelectorAll('#reporte img')].map(i => i.decode().catch(() => {})));
    window.print();
  } finally { reporteEstado(false); }
}

async function imprimirReporte() {
  if (!$('p-dia').classList.contains('hide')) return imprimirDia();
  reporteEstado(true);
  let m = null;
  try {
    m = await reporteMapaListo(); if (!m) return;
    aviso($('mp-msg'), '');
    const mun = m.mun, key = mun.replace(/ /g, '_');
    const d = await cargar(CLAVE, ROL === 'admin' ? key : mun);
    if (MP !== m || !CLAVE) return;
    const r = ROL === 'admin' ? (d.vivo || (DATA.municipios || {})[key]) : d.municipio;
    if (!r) throw new Error('No pude leer el avance de este municipio.');
    const sel = PT && MP.geo[PT.sel] ? PT.sel : '';
    reporteArmar(r, d.diaD || DATA.diaD, d.metaXCasilla || DATA.metaXCasilla, sel);
    reporteNombre(r.nombre, sel);
    await Promise.all([...document.querySelectorAll('#reporte img')].map(i => i.decode().catch(() => {})));
    window.print();
  } catch (e) { if (m && MP === m) aviso($('mp-msg'), e.message, 'bad'); }
  finally { reporteEstado(false); }
}

// Arma las hojas carta una por una: cada hoja repite el encabezado y nada se sale del margen
function reporteHojas(r, ahora, titulo) {
  const el = document.createElement('div'); el.id = 'reporte'; el.lang = 'es'; document.body.appendChild(el);
  const cab = '<div class="rp-cab"><img src="../escaner/icons/logo.png" alt="" width="136" height="34"><div><b>Bingo Electoral · ' + (titulo || 'Reporte de promoción') + '</b><div class="rp-mun">' + esc(r.nombre) + '</div></div><div class="rp-fec">Generado<br>' + esc(ahora) + '</div></div>';
  let cue = null;
  const hoja = () => { const h = document.createElement('div'); h.className = 'hoja'; h.innerHTML = cab + '<div class="rp-cue"></div><div class="rp-pie"><span>Baldemar Maza León · Consultoría &amp; Inteligencia Electoral</span><span class="rp-num"></span></div>'; el.appendChild(h); cue = h.querySelector('.rp-cue'); };
  const lleno = () => cue.scrollHeight > cue.clientHeight + 1;
  const nodo = html => { const t = document.createElement('div'); t.innerHTML = html; return t; };
  hoja();
  return {
    el,
    otra() { if (cue.children.length) hoja(); },
    bloque(html) { const n = nodo(html); cue.appendChild(n); if (lleno() && cue.children.length > 1) { n.remove(); hoja(); cue.appendChild(n); } return n; },
    tabla(titulo, cols, filas) {
      let tb;
      const nueva = t => { const n = nodo('<h2>' + t + '</h2><table><thead><tr>' + cols.map((c, i) => '<th' + (i ? ' class="num"' : '') + '>' + c + '</th>').join('') + '</tr></thead><tbody></tbody></table>'); cue.appendChild(n); tb = n.querySelector('tbody'); return n; };
      const poner = f => { const tr = tb.insertRow(); tr.innerHTML = f.map((c, i) => '<td' + (i ? ' class="num"' : '') + '>' + c + '</td>').join(''); return tr; };
      let n = nueva(titulo), puestas = 0;
      filas.forEach(f => {
        let tr = poner(f);
        if (lleno()) { tr.remove(); if (!puestas) n.remove(); hoja(); n = nueva(titulo + (puestas ? ' (continuación)' : '')); puestas = 0; poner(f); }
        puestas++;
      });
    },
    numerar() { const h = el.querySelectorAll('.rp-num'); h.forEach((x, i) => x.textContent = 'Hoja ' + (i + 1) + ' de ' + h.length); }
  };
}

function reporteArmar(r, diaD, xCasilla, sel) {
  reporteQuitar();
  const hoy = hoyISO(), pct = r.meta ? r.total * 100 / r.meta : 0, falta = Math.max(0, r.meta - r.total);
  const dias = Math.max(0, Math.ceil((dUTC(diaD) - dUTC(hoy)) / 86400000)), ritmo = dias ? Math.ceil(falta / dias) : falta;
  const ahora = new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'long', timeStyle: 'short' });
  const H = reporteHojas(r, ahora);
  if (sel) { reporteSeccion(H, sel); H.numerar(); return; }     // solo la sección elegida en la lista

  H.bloque('<h2>Resumen</h2><p>El municipio de <b>' + esc(r.nombre) + '</b> registra <b>' + NF.format(r.total) + '</b> promovidos capturados, equivalentes al <b>' + pct.toFixed(1) + '%</b> de una meta de <b>' + NF.format(r.meta) + '</b>' +
    (r.metaReal ? ', tomada del voto duro real.' : ', calculada de forma supuesta con ' + esc(xCasilla) + ' promovidos por cada una de sus ' + NF.format(r.casillas) + ' casillas.') +
    (falta ? ' Faltan <b>' + NF.format(falta) + '</b>; para alcanzar la meta al ' + diaD.split('-').reverse().join('/') + ' se requiere capturar en promedio <b>' + NF.format(ritmo) + '</b> por día.' : ' La meta está cubierta.') + '</p>');
  H.bloque('<div class="kpis">' + kpi(NF.format(r.total), 'Promovidos capturados') + kpi(NF.format(r.meta), r.metaReal ? 'Meta del municipio' : 'Meta sin definir (supuesta)') + kpi(pct.toFixed(1) + '%', 'Avance de la meta') +
    kpi(NF.format(suma(r.porDia, restaDias(hoy, 6))), 'Últimos 7 días') + kpi(NF.format(dias), 'Días para la elección') + kpi(NF.format(ritmo), 'Por día para llegar a la meta') + '</div>');

  const pr = (r.promotores || []).slice();
  Object.keys(r.porPromotor || {}).filter(n => !pr.some(p => p.nombre === n)).forEach(n => pr.push({ nombre: n, meta: 0, capturados: r.porPromotor[n] }));
  pr.sort((a, b) => b.capturados - a.capturados || a.nombre.localeCompare(b.nombre, 'es'));
  const fp = pr.map(p => [esc(p.nombre), NF.format(p.capturados), p.meta ? NF.format(p.meta) : '—', p.meta ? (p.capturados * 100 / p.meta).toFixed(1) + '%' : '—', p.meta ? NF.format(Math.max(0, p.meta - p.capturados)) : '—']);
  if (r.sinPromotor) fp.push(['<i>Sin promotor registrado</i>', NF.format(r.sinPromotor), '—', '—', '—']);
  if (fp.length) H.tabla('Avance por promotor', ['Promotor', 'Capturados', 'Meta', 'Avance', 'Faltan'], fp);
  else H.bloque('<h2>Avance por promotor</h2><p>Aún no hay promotores ni capturas.</p>');

  reporteMapaMunicipio(H);

  const secs = Object.keys(MP.geo).sort((a, b) => mpN(b) - mpN(a) || a - b);
  H.otra();     // la tabla de secciones empieza en hoja nueva
  H.tabla('Promovidos por sección', ['Sección', 'Lista nominal', 'Promovidos', '% de lista'], secs.map(s => [s, NF.format(MP.geo[s].ln), NF.format(mpN(s)), mpTxtPct(mpPct(s))]));
  reporteFuera(H);
  // Una hoja de calles por cada sección que tenga promovidos
  if (PT) secs.filter(s => mpN(s) && PT.D.sec[s]).sort((a, b) => a - b).forEach(s => { H.otra(); reporteSeccion(H, s); });
  H.numerar();
}

// Copia un mapa dibujado al tamaño del papel (igual en computadora y celular)
function reporteCopiar(H, svg, alto, titulo, nota) {
  const c = svg.cloneNode(true); c.removeAttribute('style'); c.removeAttribute('id'); c.style.height = alto + 'px';
  const n = H.bloque('<div class="rp-mapa"><h2>' + titulo + '</h2><div class="rp-lugar" style="height:' + alto + 'px"></div><div class="rp-sub">' + nota + '</div></div>');
  n.querySelector('.rp-lugar').appendChild(c);
}
function reporteMedir(svg, alto) { const antes = svg.getAttribute('style'); svg.style.width = '725px'; svg.style.height = alto + 'px'; return () => svg.setAttribute('style', antes); }

function reporteMapaMunicipio(H) {
  const sec = $('mp-svg') && $('mp-svg').querySelector('svg');
  if (!sec) return;
  const v = MP.vb.slice(), volver = reporteMedir(sec, 370);
  ponerVB(MP.vb0); reporteCopiar(H, sec, 370, 'Mapa por sección', $('mp-ley').innerHTML); volver(); ponerVB(v);
}

function reporteFuera(H) {
  const pend = MP.fuera.filter(p => !p.s).length, ajenos = MP.fuera.length - pend;
  if (pend) H.bloque('<p>' + NF.format(pend) + ' promovido(s) con sección pendiente (sin credencial).</p>');
  if (ajenos) H.bloque('<p>' + NF.format(ajenos) + ' promovido(s) tienen una sección que no es de este municipio; conviene revisar su captura.</p>');
}

function reporteSeccion(H, s) {
  const l = MP.porSec[s] || [], ln = MP.geo[s] ? MP.geo[s].ln : 0;
  H.bloque('<h2>Sección ' + esc(s) + '</h2><div class="kpis">' + kpi(NF.format(l.length), 'Promovidos capturados') + kpi(NF.format(ln), 'Lista nominal') + kpi(mpTxtPct(ln ? l.length * 100 / ln : 0), 'De la lista nominal') + '</div>');
  if (PT && $('pt-svg') && PT.D.sec[s]) {
    const svg = $('pt-svg'), v = PT.vb.slice(), sel = PT.sel, per = PT.per, volver = reporteMedir(svg, 450);
    ptSeccion(s);
    const de = PT.l.filter(o => o.s === s), n = t => de.filter(o => o.t === t).length, sin = n('var') + n('no') + n('sec');
    reporteCopiar(H, svg, 450, 'Mapa de calles', 'Contorno azul: sección ' + esc(s) + '. Verde, ubicación precisa: ' + NF.format(n('man') + n('gps')) + '. Azul, aproximada por dirección: ' + NF.format(n('ok') + n('calle')) + '. Sin punto, por revisar: ' + NF.format(sin) + '. Un número dentro del punto indica varias personas. Cartografía INE, corte ' + esc(PT.D.corte) + '.');
    volver(); ptSeccion(sel); PT.per = per; PT.vb = v; ptPintar();
  } else H.bloque('<p>No hay mapa de calles para esta sección.</p>');
  const por = {}; l.forEach(p => { const k = String(p.p || '').trim() || 'Sin promotor registrado'; por[k] = (por[k] || 0) + 1; });
  const filas = Object.keys(por).sort((a, b) => por[b] - por[a] || a.localeCompare(b, 'es')).map(k => [esc(k), NF.format(por[k]), (por[k] * 100 / l.length).toFixed(0) + '%']);
  if (filas.length) H.tabla('Promotores en la sección ' + esc(s), ['Promotor', 'Promovidos', '% de la sección'], filas);
  else H.bloque('<p>Esta sección todavía no tiene promovidos capturados.</p>');
}

// Nombre sugerido al «Guardar como PDF» (el navegador usa el título de la página)
function reporteNombre(nombre, sel) {
  const antes = reporteNombre.antes || (reporteNombre.antes = document.title);
  document.title = ('Reporte ' + nombre + (sel ? ' Sección ' + sel : '')).replace(/[\\/:*?"<>|]/g, ' ');
  window.addEventListener('afterprint', () => { document.title = antes; }, { once: true });
}
