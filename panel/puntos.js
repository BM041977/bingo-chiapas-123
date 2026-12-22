'use strict';
/* Puntos por domicilio con la cartografía del INE. Todo se calcula en el navegador: no se envía el domicilio a ningún servicio. */
function localizadorINE(D, mun) {
const ORD={PRIMERA:'1A',SEGUNDA:'2A',TERCERA:'3A',CUARTA:'4A',QUINTA:'5A',SEXTA:'6A',SEPTIMA:'7A',OCTAVA:'8A',NOVENA:'9A',DECIMA:'10A'};
function norm(s){return s.toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\b(\d{1,2})\s?(?:A|ª|RA|DA|ERA|TA|VA|NA|MA)\b/g,'$1A').replace(/[.,;#()\/]/g,' ').replace(/\b[A-Z]+\b/g,w=>ORD[w]||({OTE:'ORIENTE',OTE_:'ORIENTE',PTE:'PONIENTE',PNTE:'PONIENTE',PONTE:'PONIENTE',PROL:'PROLONGACION',CTL:'CENTRAL',CTRAL:'CENTRAL',NTE:'NORTE'}[w])||w).replace(/\s+/g,' ').trim()}
const nombres=n=>{const m=n.match(/\(([^)]+)\)/);return[norm(n.replace(/\([^)]*\)/,'')),m?norm(m[1]):''].filter(x=>x.length>2&&x!=='SIN NOMBRE')};
function dentro(p,rings){let d=false;rings.forEach(r=>{for(let i=0,j=r.length-1;i<r.length;j=i++){const[a,b]=r[i],[c,e]=r[j];if((b>p[1])!=(e>p[1])&&p[0]<(c-a)*(p[1]-b)/(e-b)+a)d=!d}});return d}
function dSeg(p,a,b){const x=b[0]-a[0],y=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)));return Math.hypot(p[0]-a[0]-t*x,p[1]-a[1]-t*y)}
const cerca=(p,rings,t)=>dentro(p,rings)||rings.some(r=>r.some((q,i)=>i&&dSeg(p,r[i-1],q)<=t));
function en(l,f){let T=0;const s=l.slice(1).map((q,i)=>{const d=Math.hypot(q[0]-l[i][0],q[1]-l[i][1]);T+=d;return d});let r=f*T;for(let i=0;i<s.length;i++){if(r<=s[i]||i==s.length-1){const k=s[i]?Math.min(1,r/s[i]):0;return[l[i][0]+(l[i+1][0]-l[i][0])*k,l[i][1]+(l[i+1][1]-l[i][1])*k]}r-=s[i]}return l[0]}
const muestras=l=>Array.from({length:11},(_,i)=>en(l,i/10));
let NOM=null;
function buscar(sec,dom){
 const g=D.sec[sec];if(!g)return{t:'sec'};
 const todo=norm(dom).replace(new RegExp('\\b'+norm(mun)+'( (CHIS|CHIAPAS))?\\s*$'),'').replace(/\s(CHIS|CHIAPAS)\s*$/,'');
 const corte=todo.split(/\b(?:BARRIO|BARR|BRR|BO|COLONIA|COL|FRACCIONAMIENTO|FRACC|FRAC|EJIDO|RANCHERIA|RCHA|RCH|LOCALIDAD|LOC|\d{5})\b/)[0].trim();
 const t=' '+(corte||todo)+' ',enSec=l=>muestras(l).some(p=>cerca(p,g,20));
 // primero las calles que se llaman así y solo después en cuáles secciones pasan: revisar todas las calles tardaba más de un minuto
 NOM=NOM||D.via.map(v=>nombres(v[0]));
 const vs=D.via.filter((v,i)=>NOM[i].some(a=>t.includes(' '+a+' '))&&enSec(v[1]));let calle='',alias='';
 vs.forEach(v=>nombres(v[0]).forEach(a=>{if(t.includes(' '+a+' ')&&a.length>alias.length){alias=a;calle=v[0]}}));
 if(!calle)return{t:'no',g};
 const lineas=vs.filter(v=>v[0]===calle).map(v=>v[1]);
 const resto=t.slice(t.indexOf(' '+alias+' ')+alias.length+2);
 const m=resto.match(/^\s*(?:(?:NUMERO|NUM|NO|EXT|N)\s+)*(\d{1,4}[A-Z]?)(?=\s|$|-)/),num=m?m[1]:'';
 let hall=[];
 if(num)D.num.filter(n=>n[0]===calle&&enSec(n[1])).forEach(n=>{const L=n[2].split(',').map(x=>(x.trim().match(/^\d+[A-Z]?/)||[''])[0]);L.forEach((x,i)=>{if(x===num){const p=en(n[1],(i+.5)/L.length);hall.push({p,s:cerca(p,g,20)})}})});
 hall=hall.filter(h=>h.s);
 const pts=[];hall.forEach(h=>{if(!pts.some(q=>Math.hypot(q[0]-h.p[0],q[1]-h.p[1])<25))pts.push(h.p)});
 if(pts.length)return{t:pts.length>1?'var':'ok',g,calle,num,pts,lineas};
 const int=lineas.flatMap(muestras).filter(p=>cerca(p,g,20));const cx=int.reduce((a,p)=>a+p[0],0)/int.length,cy=int.reduce((a,p)=>a+p[1],0)/int.length;
 int.sort((a,b)=>Math.hypot(a[0]-cx,a[1]-cy)-Math.hypot(b[0]-cx,b[1]-cy));
 return{t:'calle',g,calle,num,pts:[int[0]],lineas}}
return { buscar, dentro, en, cerca };
}

// Latitud y longitud → metros de la cartografía del INE (UTM zona 15 norte menos 440000, 1830000)
function aXY(lat, lng) {
  const a = 6378137, f = 1 / 298.257223563, k0 = .9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const fi = lat * Math.PI / 180, s = Math.sin(fi), c = Math.cos(fi), t = Math.tan(fi), N = a / Math.sqrt(1 - e2 * s * s), T = t * t, C = ep2 * c * c, A = (lng + 93) * Math.PI / 180 * c;
  const M = a * ((1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256) * fi - (3 * e2 / 8 + 3 * e2 * e2 / 32 + 45 * e2 ** 3 / 1024) * Math.sin(2 * fi) + (15 * e2 * e2 / 256 + 45 * e2 ** 3 / 1024) * Math.sin(4 * fi) - 35 * e2 ** 3 / 3072 * Math.sin(6 * fi));
  const x = k0 * N * (A + (1 - T + C) * A ** 3 / 6 + (5 - 18 * T + T * T + 72 * C - 58 * ep2) * A ** 5 / 120) + 500000;
  const y = k0 * (M + N * t * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * A ** 4 / 24 + (61 - 58 * T + T * T + 600 * C - 330 * ep2) * A ** 6 / 720));
  return [x - 440000, y - 1830000];
}

// UTM zona 15 norte (WGS84) → latitud y longitud. La cartografía del INE está en metros desde (440000, 1830000).
function aLatLng(p) {
  const a = 6378137, f = 1 / 298.257223563, k0 = .9996, e2 = f * (2 - f), ep2 = e2 / (1 - e2);
  const x = p[0] + 440000 - 500000, y = p[1] + 1830000;
  const mu = y / k0 / (a * (1 - e2 / 4 - 3 * e2 * e2 / 64 - 5 * e2 ** 3 / 256)), e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));
  const f1 = mu + (3 * e1 / 2 - 27 * e1 ** 3 / 32) * Math.sin(2 * mu) + (21 * e1 * e1 / 16 - 55 * e1 ** 4 / 32) * Math.sin(4 * mu) + 151 * e1 ** 3 / 96 * Math.sin(6 * mu);
  const s = Math.sin(f1), c = Math.cos(f1), t = Math.tan(f1), C = ep2 * c * c, T = t * t;
  const N = a / Math.sqrt(1 - e2 * s * s), R = a * (1 - e2) / (1 - e2 * s * s) ** 1.5, D = x / (N * k0);
  const lat = f1 - (N * t / R) * (D * D / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * ep2) * D ** 4 / 24 + (61 + 90 * T + 298 * C + 45 * T * T - 252 * ep2 - 3 * C * C) * D ** 6 / 720);
  const lng = (D - (1 + 2 * T + C) * D ** 3 / 6 + (5 - 2 * C + 28 * T - 3 * C * C + 8 * ep2 + 24 * T * T) * D ** 5 / 120) / c;
  return [lat * 180 / Math.PI, -93 + lng * 180 / Math.PI];
}

// Qué punto se dibuja: 1) el movido a mano, 2) el GPS de la foto si cae en su sección, 3) la dirección
function ubicarPersona(L, D, p) {
  const s = String(parseInt(p.s, 10)), xy = q => q && Number.isFinite(q.lat) && Number.isFinite(q.lng) ? aXY(q.lat, q.lng) : null;
  const o = (t, pt, otros) => ({ p, s, t: t === 'sec' && s === '0' ? 'pend' : t, xy: pt, otros: otros || null });
  const m = xy(p.m); if (m) return o('man', m);
  const g = xy(p.g); if (g && D.sec[s] && L.cerca(g, D.sec[s], 20)) return o('gps', g);
  const r = String(p.d || '').trim() ? L.buscar(s, String(p.d)) : { t: D.sec[s] ? 'no' : 'sec' };
  return o(r.t, r.pts ? r.pts[0] : null, r.t === 'var' ? r.pts : null);
}

let PT = null;
const PT_COL = { man: '#3A9163', gps: '#3A9163', ok: '#2471a3', calle: '#2471a3', var: '#A8741A' };
const PT_LEY = [['Ubicación precisa', ['man', 'gps']], ['Aproximada por dirección', ['ok', 'calle']], ['Por revisar', ['var']]];
const PT_TXT = { man: 'Punto movido a mano', gps: 'GPS de la foto', ok: 'Calle y número (aproximado)', calle: 'Solo la calle', var: 'Número repetido: por revisar', no: 'No encontré la calle', sec: 'Sección que no es del municipio', pend: 'Sección pendiente' };

function puntosINE(D, mun, gente, el) {
  const L = localizadorINE(D, mun);
  const l = gente.map(p => ubicarPersona(L, D, p));
  PT = { D, L, l, sel: '', per: null, vb: null };
  const n = t => l.filter(o => o.t === t).length;
  const punto = ([txt, tipos]) => '<span class="rs-chip"><i style="background:' + PT_COL[tipos[0]] + '"></i>' + txt + ' <b>' + NF.format(tipos.reduce((a, t) => a + n(t), 0)) + '</b></span>';
  el.innerHTML = '<div class="card"><div class="fila" style="justify-content:space-between;margin-bottom:6px"><h2 style="margin:0">Mapa de promovidos</h2><button class="btn sm sec" id="pt-ver">Ocultar mapa ▴</button></div><p class="sub">Cartografía INE, corte ' + esc(D.corte) + '. Las posiciones por dirección son aproximadas.</p>' +
    '<div class="rs-chips">' + PT_LEY.map(punto).join('') + '<span class="rs-chip"><i style="background:#CFC9BD"></i>Sin punto <b>' + NF.format(n('no') + n('sec') + n('pend')) + '</b></span></div>' +
    '<div id="pt-mapa"><div class="rs-mbox"><svg id="pt-svg" width="100%" style="display:block;height:min(70vh,560px);touch-action:none" role="img" aria-label="Mapa de promovidos"></svg>' +
    '<div class="rs-ctl"><button id="pt-mas" aria-label="Acercar">＋</button><button id="pt-menos" aria-label="Alejar">－</button><button id="pt-todo" aria-label="Ver todos" style="font-size:11px;font-weight:700">Todos</button></div></div>' +
    '<div class="fila" style="gap:10px;align-items:center;flex-wrap:wrap;margin-top:10px"><select id="pt-sec" aria-label="Sección" style="max-width:240px"><option value="">Todas</option>' + Object.keys(D.sec).sort((a, b) => a - b).map(s => '<option value="' + s + '">' + s + ' (' + l.filter(o => o.s === s).length + ')</option>').join('') + '</select></div>' +
    '<div id="pt-info" class="rs-mdet"><span class="sub">Toca un punto para ver quién es, o cualquier lugar para saber su sección.</span></div><div id="pt-lista"></div></div></div>' +
    '<div class="card"><h2>Por revisar</h2><div id="pt-pend"></div></div>';
  $('pt-sec').onchange = () => { const v = $('pt-sec').value; ptSeccion(v); if (v && typeof MP !== 'undefined' && MP && MP.geo && MP.geo[v] && MP.sel !== v) ficha(v); };
  $('pt-mas').onclick = () => ptZoom(.65); $('pt-menos').onclick = () => ptZoom(1 / .65); $('pt-todo').onclick = () => ptSeccion('');
  ptEventos(); ptPendientes(); ptSeccion('');
  const ver = () => { $('pt-mapa').style.display = window.PT_OCULTO ? 'none' : ''; $('pt-ver').textContent = window.PT_OCULTO ? 'Mostrar mapa ▾' : 'Ocultar mapa ▴'; };
  $('pt-ver').onclick = () => { window.PT_OCULTO = !window.PT_OCULTO; ver(); };
  ver();
}
// Tabla común de promovidos: punto de ubicación + nombre | dirección | teléfono | promotor (y, en «Por revisar», sección y motivo)
const ptTel = t => { const d = String(t || '').replace(/\D/g, ''); return d.length === 10 ? d.slice(0, 3) + ' ' + d.slice(3, 6) + ' ' + d.slice(6) : (d || '—'); };
function ptTabla(os, conSec, conMotivo) {
  const anchos = conSec || conMotivo ? [7, 22, 28, 12, 15, 16] : [28, 36, 14, 22];
  return '<div class="tabla"><table class="pt-t"><colgroup>' + (conSec || conMotivo ? anchos : anchos).map(w => '<col style="width:' + w + '%">').join('') + '</colgroup><tr>' + (conSec ? '<th>Secc.</th>' : '') + '<th>Nombre</th><th>Dirección</th><th>Teléfono</th><th>Promotor</th>' + (conMotivo ? '<th>Motivo</th>' : '') + '</tr>' +
    os.map(o => '<tr class="click" data-i="' + PT.l.indexOf(o) + '">' + (conSec ? '<td>' + esc(o.p.s || '—') + '</td>' : '') +
      '<td><i class="pt-dot" title="' + esc(PT_TXT[o.t]) + '" style="background:' + (PT_COL[o.t] || '#CFC9BD') + '"></i>' + esc(o.p.n) + (o.p.sc ? '<div class="sub"><b>Sin credencial · poco confiable</b></div>' : '') + '</td>' +
      '<td>' + esc(o.p.d) + '</td><td style="white-space:nowrap">' + esc(ptTel(o.p.t)) + '</td><td>' + esc(o.p.p || '—') + '</td>' + (conMotivo ? '<td class="sub">' + PT_TXT[o.t] + '</td>' : '') + '</tr>').join('') + '</table></div>';
}
function ptPendientes() {
  const l = PT.l.filter(o => (o.t === 'var' || o.t === 'no' || o.t === 'sec' || o.t === 'pend') && (!PT.sel || o.s === PT.sel));
  $('pt-pend').innerHTML = l.length ? ptTabla(l.slice(0, 200), true, true) + (l.length > 200 ? '<p class="nota">Se muestran 200 de ' + NF.format(l.length) + '. Filtra por sección.</p>' : '') : '<p class="sub">No hay nada por revisar.</p>';
  $('pt-pend').querySelectorAll('[data-i]').forEach(r => r.onclick = () => { const o = PT.l[+r.dataset.i]; if (o.t === 'sec' || o.t === 'pend') return; PT.per = o; ptEncuadrar(o.otros || PT.D.sec[o.s].flat(), 300); ptInfo([o]); $('pt-svg').scrollIntoView({ behavior: 'smooth', block: 'center' }); });
}
function ptSeccion(s) {
  PT.sel = s; PT.per = null; $('pt-sec').value = s;
  const pts = s ? PT.D.sec[s].flat() : PT.l.filter(o => o.xy).map(o => o.xy);
  ptEncuadrar(pts.length ? pts : Object.values(PT.D.sec).flat(2), s ? 300 : 900); ptPendientes(); ptLista();
}
// Excel con lo que se está viendo (la sección elegida o todas). Lleva escrito quién lo descargó y cuándo.
async function ptExcel() {
  const quien = ROL === 'admin' ? 'Baldemar' : 'Candidato de ' + (MP.mun || MUN), cuando = new Date().toLocaleString('es-MX', { timeZone: 'America/Mexico_City', dateStyle: 'short', timeStyle: 'short' });
  const l = PT.l.filter(o => !PT.sel || o.s === PT.sel).sort((a, b) => (+a.s - +b.s) || a.p.n.localeCompare(b.p.n, 'es'));
  const filas = [[{ v: 'Promovidos · ' + (MP.mun || MUN) + ' · ' + (PT.sel ? 'sección ' + PT.sel : 'todas las secciones'), s: 2 }], [{ v: 'Uso interno · descargado por ' + quien + ' · ' + cuando + ' · contiene datos personales: no compartir ni reenviar', s: 3 }], [],
    ['Sección', 'Nombre', 'Dirección', 'Teléfono', 'Promotor', 'Ubicación', 'Nota'].map(v => ({ v, s: 1 }))];
  l.forEach(o => filas.push([o.s === '0' ? 'Pendiente' : o.s, o.p.n, o.p.d, ptTel(o.p.t) === '—' ? '' : ptTel(o.p.t), o.p.p || '', PT_TXT[o.t], o.p.sc ? 'Sin credencial · poco confiable' : '']));
  const bx = $('pt-xls'), txt = bx ? bx.textContent : ''; if (bx) { if (bx.disabled) return; bx.disabled = true; bx.textContent = 'Anotando la descarga…'; }
  try { await api('promovidos_descarga', { clave: CLAVE, mun: MP.mun || MUN, seccion: PT.sel, cantidad: l.length }); }   // queda en la Bitácora; si no se puede anotar, no se descarga
  catch (e) { if (bx) { bx.disabled = false; bx.textContent = txt; } alert('No se pudo anotar la descarga, así que el archivo no se bajó. ' + (e.message || '') + ' Intenta otra vez.'); return; }
  xlsxDescargar('Promovidos ' + (MP.mun || MUN) + (PT.sel ? ' Seccion ' + PT.sel : ' Todas las secciones') + ' ' + new Date().toISOString().slice(0, 10), filas, [11, 32, 44, 15, 24, 28, 30], 'Promovidos');
  if (bx) { bx.disabled = false; bx.textContent = txt; }
}
// Lista de los promovidos debajo del mapa: la sección elegida o, con «Todas», cada sección con los suyos
function ptLista() {
  const el = $('pt-lista'); if (!el) return;
  const ord = (a, b) => a.p.n.localeCompare(b.p.n, 'es');
  const bloque = (s, l, h) => { const g = MP && MP.geo && MP.geo[s]; return '<' + h + ' class="pt-lt">' + (s === '0' ? 'Sección pendiente' : 'Sección ' + esc(s)) + '</' + h + '><p class="sub">' + NF.format(l.length) + ' promovidos' + (g ? ' · ' + mpTxtPct(mpPct(s)) + ' de ' + NF.format(g.ln) + ' en lista nominal' : '') + '</p>' + ptTabla(l.sort(ord)); };
  const btn = '<div class="fila" style="justify-content:flex-end;margin-top:14px"><button class="btn sm sec" id="pt-xls" style="margin:0">⬇ Descargar Excel' + (PT.sel ? ' de la sección ' + esc(PT.sel) : ' de todas las secciones') + '</button></div>';
  if (PT.sel) { const l = PT.l.filter(o => o.s === PT.sel); el.innerHTML = l.length ? btn + bloque(PT.sel, l, 'h3') : '<p class="sub">Esta sección todavía no tiene promovidos capturados.</p>'; }
  else {
    const por = {}; PT.l.forEach(o => (por[o.s] = por[o.s] || []).push(o));
    const ks = Object.keys(por).sort((a, b) => a - b);
    el.innerHTML = ks.length ? btn + '<h3 class="pt-lt">Todos los promovidos · ' + NF.format(PT.l.length) + '</h3>' + ks.map(k => bloque(k, por[k], 'h4')).join('') : '<p class="sub">Todavía no hay promovidos capturados.</p>';
  }
  const bx = $('pt-xls'); if (bx) bx.onclick = ptExcel;
  el.onclick = e => { const r = e.target.closest('[data-i]'); if (!r) return; const o = PT.l[+r.dataset.i]; PT.per = o; const pts = o.otros || (o.xy ? [o.xy] : (PT.D.sec[o.s] ? PT.D.sec[o.s].flat() : null)); if (pts) ptEncuadrar(pts, 300); ptInfo([o]); $('pt-svg').scrollIntoView({ behavior: 'smooth', block: 'center' }); };
}
function ptEncuadrar(pts, min) {
  let a = 1e9, b = 1e9, c = -1e9, d = -1e9; pts.forEach(p => { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); });
  const w = Math.max(c - a, min) * 1.15, h = Math.max(d - b, min * .6) * 1.15; PT.vb = [(a + c) / 2 - w / 2, -(b + d) / 2 - h / 2, w, h]; ptPintar();
}
function ptZoom(k) { const [x, y, w, h] = PT.vb, n = Math.max(80, Math.min(80000, w * k)), f = n / w; PT.vb = [x + w * (1 - f) / 2, y + h * (1 - f) / 2, n, h * f]; ptPintar(); }
function ptPintar() {
  const svg = $('pt-svg'); if (!svg || !PT) return;
  const D = PT.D, L = PT.L, [x, y, w, h] = PT.vb, pw = svg.clientWidth || 800, ph = svg.clientHeight || 540, u = Math.max(w / pw, h / ph), W = u * pw, H = u * ph, mx = x + w / 2, my = -(y + h / 2);
  const el = (n, a, t) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); if (t != null) e.textContent = t; svg.appendChild(e); return e; };
  const P = l => 'M' + l.map(p => p[0] + ' ' + (-p[1])).join('L');
  const ve = l => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; l.forEach(p => { a = Math.min(a, p[0]); c = Math.max(c, p[0]); b = Math.min(b, p[1]); d = Math.max(d, p[1]); }); return c >= mx - W / 2 && a <= mx + W / 2 && d >= my - H / 2 && b <= my + H / 2; };
  svg.setAttribute('viewBox', PT.vb.join(' ')); svg.textContent = '';
  el('path', { d: D.mz.filter(ve).map(l => P(l) + 'Z').join(''), fill: '#E8E4DC', stroke: '#9aa7bd', 'stroke-width': u });
  el('path', { d: D.via.filter(v => ve(v[1])).map(v => P(v[1])).join(''), fill: 'none', stroke: '#d8bd5a', 'stroke-width': u });
  const cant = {}; PT.l.forEach(o => { if (o.s) cant[o.s] = (cant[o.s] || 0) + 1; }); const cmax = Math.max(0, ...Object.keys(D.sec).map(k => cant[k] || 0));
  const tono = k => (cant[k] && cmax) ? MP_COL[Math.max(1, Math.ceil(cant[k] / cmax * 5))] : MP_COL[0];   // mismos tonos que el mapa de secciones
  Object.keys(D.sec).forEach(k => { if (k !== PT.sel) el('path', { d: D.sec[k].map(r => P(r) + 'Z').join(''), fill: tono(k), 'fill-opacity': cant[k] ? .26 : .16, stroke: '#F3EEE3', 'stroke-width': 3 * u, 'stroke-linejoin': 'round' }); });
  if (PT.sel) el('path', { d: D.sec[PT.sel].map(r => P(r) + 'Z').join(''), fill: tono(PT.sel), 'fill-opacity': .26, stroke: '#17130F', 'stroke-width': 3.5 * u, 'stroke-linejoin': 'round' });
  if (u < 2) { const hechas = []; D.via.filter(v => v[0] !== 'SIN NOMBRE' && ve(v[1])).forEach(v => { for (let f = .12; f < 1; f += .25) { const p = L.en(v[1], f), q = L.en(v[1], Math.min(1, f + .02)); if (Math.abs(p[0] - mx) > W / 2 - 40 * u || Math.abs(p[1] - my) > H / 2 - 12 * u) continue; if (hechas.some(o => Math.hypot(o[0] - p[0], o[1] - p[1]) < (o[2] === v[0] ? 220 : 45) * u)) continue; hechas.push([p[0], p[1], v[0]]); let a = Math.atan2(-(q[1] - p[1]), q[0] - p[0]) * 180 / Math.PI; if (a > 90) a -= 180; if (a < -90) a += 180; el('text', { x: p[0], y: -p[1], 'text-anchor': 'middle', 'dominant-baseline': 'middle', fill: '#17130F', stroke: '#fff', 'stroke-width': 3 * u, 'paint-order': 'stroke', transform: 'rotate(' + a + ' ' + p[0] + ' ' + (-p[1]) + ')', style: 'font-size:' + 11 * u + 'px' }, v[0]); break; } }); }
  const puestas = [];
  Object.keys(D.lab).sort((a, b) => (b === PT.sel) - (a === PT.sel)).forEach(k => {
    let [a, b] = D.lab[k]; const sel = k === PT.sel;
    if (Math.abs(a - mx) > W / 2 - 60 * u || Math.abs(b - my) > H / 2 - 20 * u) { const c = []; for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const p = [mx + i * W / 10, my + j * H / 10]; if (L.dentro(p, D.sec[k])) c.push(p); } if (!c.length) return; [a, b] = c[c.length >> 1]; }
    const t = k, an = 34 * u;
    if (puestas.some(o => Math.abs(o[0] - a) < (o[2] + an) / 2 && Math.abs(o[1] - b) < 34 * u)) return; puestas.push([a, b, an]);
    if (sel) {
      el('circle', { cx: a, cy: -b, r: 15 * u, fill: '#17130F', stroke: '#fff', 'stroke-width': 1.5 * u });
      el('text', { x: a, y: -b, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#fff', style: 'font-weight:800;font-size:' + 9.5 * u + 'px' }, t);
    } else {
      const f = cmax ? (cant[k] || 0) / cmax : 0;
      el('circle', { cx: a, cy: -b, r: 15 * u, fill: '#fff', stroke: '#17130F', 'stroke-width': u });
      el('circle', { cx: a, cy: -b, r: 11.5 * u, fill: 'none', stroke: '#E8E4DC', 'stroke-width': 3.2 * u });
      if (f > 0) el('circle', { cx: a, cy: -b, r: 11.5 * u, fill: 'none', stroke: MP_COL[4], 'stroke-width': 3.2 * u, 'stroke-linecap': 'round', 'stroke-dasharray': (72.26 * u * f).toFixed(2) + ' ' + (72.26 * u).toFixed(2), transform: 'rotate(-90 ' + a + ' ' + (-b) + ')' });
      el('text', { x: a, y: -b, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#17130F', style: 'font-weight:800;font-size:' + 9.5 * u + 'px' }, k);
    }
  });
  const grupos = {};
  PT.l.forEach(o => { if (o.xy && o.t !== 'var' && (!PT.sel || o.s === PT.sel)) { const k = PT_COL[o.t] + Math.round(o.xy[0] / (10 * u)) + '_' + Math.round(o.xy[1] / (10 * u)); (grupos[k] = grupos[k] || []).push(o); } });
  PT.grupos = Object.values(grupos);
  PT.grupos.forEach(g => { const [a, b] = g[0].xy, r = (g.length > 1 ? 10 : 7) * u; el('circle', { cx: a, cy: -b, r, fill: PT_COL[g[0].t], stroke: '#fff', 'stroke-width': 2 * u }); if (g.length > 1) el('text', { x: a, y: -b, 'text-anchor': 'middle', 'dominant-baseline': 'central', fill: '#fff', style: 'font-weight:700;font-size:' + 11 * u + 'px' }, g.length); });
  if (PT.per && PT.per.otros) PT.per.otros.forEach(([a, b]) => el('circle', { cx: a, cy: -b, r: 8 * u, fill: PT_COL.var, stroke: '#fff', 'stroke-width': 2 * u }));
  PT.u = u;
}
function ptInfo(g, sec) {
  $('pt-info').innerHTML = (sec ? '<p>📍 Sección <b>' + esc(sec) + '</b></p>' : '') + g.slice(0, 30).map(o => '<p><b>' + esc(o.p.n) + '</b> · sección ' + esc(o.p.s || 'pendiente') + (o.p.sc ? ' · <b>Sin credencial · poco confiable</b>' : '') + '<br>' + esc(o.p.d) + '<br><span class="sub">' + PT_TXT[o.t] + (o.t === 'man' && o.p.m.por ? ' por ' + esc(o.p.m.por) : '') + (o.t === 'gps' && o.p.g.pr ? ' (±' + esc(String(Math.round(o.p.g.pr))) + ' m)' : '') + ' · Promotor: ' + esc(o.p.p || '—') + '</span></p>').join('') + (g.length > 30 ? '<p>… y ' + (g.length - 30) + ' más.</p>' : '');
}
function ptEventos() {
  const svg = $('pt-svg'); let ini = null;
  svg.onpointerdown = e => { ini = { x: e.clientX, y: e.clientY, vb: PT.vb.slice(), k: 1 / svg.getScreenCTM().a, m: false }; svg.setPointerCapture(e.pointerId); };
  svg.onpointermove = e => { if (!ini) return; const dx = e.clientX - ini.x, dy = e.clientY - ini.y; if (Math.hypot(dx, dy) > 6) ini.m = true; if (ini.m) { PT.vb = [ini.vb[0] - dx * ini.k, ini.vb[1] - dy * ini.k, ini.vb[2], ini.vb[3]]; ptPintar(); } };
  svg.onpointerup = e => {
    if (ini && !ini.m) {
      const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM().inverse()), p = [q.x, -q.y];
      const g = PT.grupos.find(g => Math.hypot(g[0].xy[0] - p[0], g[0].xy[1] - p[1]) < 12 * PT.u);
      const s = Object.keys(PT.D.sec).find(k => PT.L.dentro(p, PT.D.sec[k]));
      if (g) ptInfo(g); else ptInfo([], s || 'fuera del municipio');
    }
    ini = null;
  };
  svg.onpointercancel = () => { ini = null; };
}
