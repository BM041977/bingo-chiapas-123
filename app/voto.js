/* Escáner Bingo — Día D: «Ya votó»
   El promotor ve a sus promovidos y toca «Ya votó»; el coordinador ve a todos los de su sección.
   Sin señal: la marca se guarda en el teléfono con su hora real y se envía sola al volver la señal.
   Usa lo de app.js: S, LS, api, show, msg, flash, lindo, enLinea, SATURADO. */
'use strict';
(function () {
  const V = { lista: [], titulo: null, filtro: 'f', q: '', sec: '', enviando: false };
  const kLista = () => 'vlista_' + S.mun, kCola = () => 'vcola_' + S.mun;
  const cola = () => LS.get(kCola(), []);
  const dos = (n) => ('0' + n).slice(-2);
  const hh = (ms) => { const d = new Date(ms); return dos(d.getHours()) + ':' + dos(d.getMinutes()); };
  const sinAc = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase();
  const tel = (t) => { t = String(t || ''); return t.length === 10 ? t.slice(0, 3) + ' ' + t.slice(3, 6) + ' ' + t.slice(6) : t; };

  const CORTES = [9, 11, 13, 15, 17];   // igual que el servidor: la hora cae en el primer corte que no ha pasado
  const corteDe = (ms) => { const d = new Date(ms), h = d.getHours() + d.getMinutes() / 60; for (const c of CORTES) if (h <= c) return c + ':00'; return '17:00'; };

  /** La lista del servidor con las marcas que aún no se envían ya aplicadas. */
  function vista() {
    const q = {}; cola().forEach(m => { q[m.fila] = m; });
    return V.lista.map(x => { const m = q[x.fila]; return m ? Object.assign({}, x, { voto: m.voto, hora: m.voto ? hh(m.t) : '', corte: m.voto ? corteDe(m.t) : '', pend: true }) : x; });
  }

  function fila(x) {
    const sub = [S.rol === 'MANDO' ? 'Secc. ' + lindo(x.seccion) : '', x.domicilio ? lindo(x.domicilio) : '', x.mio === false && x.promotor ? lindo(x.promotor) : ''].filter(Boolean).join(' · ');
    const llamar = x.telefono ? '<a href="tel:' + lindo(x.telefono) + '">📞 ' + lindo(tel(x.telefono)) + '</a>' : '';
    const der = x.voto
      ? '<div class="ok">✔ Votó ' + lindo(x.hora) + (x.corte ? '<span class="env" style="color:var(--mut);font-weight:600">reporte de las ' + lindo(x.corte) + '</span>' : '') + (x.pend ? '<span class="env">sin enviar aún</span>' : '') + '<button data-u="' + x.fila + '">Deshacer</button></div>'
      : '<button class="bv" data-f="' + x.fila + '">Ya votó</button>';
    return '<div class="vp' + (x.voto ? ' ya' : '') + '"><div class="i"><div class="nm">' + lindo(x.nombre) + '</div><div class="sb">' + sub + llamar + '</div></div>' + der + '</div>';
  }

  function pintar() {
    const L0 = vista(), mando = S.rol === 'MANDO';
    const secs = mando ? [...new Set(L0.map(x => x.seccion))].sort((a, b) => a - b) : [];
    const sl = $('vt-sec'); sl.classList.toggle('hide', !mando);
    if (mando) { if (V.sec && !secs.includes(V.sec)) V.sec = ''; sl.innerHTML = '<option value="">Todas las secciones (' + secs.length + ')</option>' + secs.map(s => '<option value="' + lindo(s) + '"' + (V.sec === s ? ' selected' : '') + '>Sección ' + lindo(s) + '</option>').join(''); }
    const L = mando && V.sec ? L0.filter(x => x.seccion === V.sec) : L0, vot = L.filter(x => x.voto), fal = L.filter(x => !x.voto), pend = cola().length;
    const t = V.titulo || {};
    $('vt-lugar').textContent = ($('m-mun').textContent || '') + (t.seccion ? ' · Secc. ' + t.seccion : '');
    $('vt-tit').textContent = S.rol === 'MANDO' ? (V.sec ? 'Promovidos de la sección ' + V.sec : 'Promovidos del municipio') : S.rol === 'REPRESENTANTE' ? 'Votantes de mi sección' : t.rol === 'COORDINADOR' ? 'Promovidos de mi sección' : 'Mis promovidos';
    $('vt-n').textContent = vot.length; $('vt-de').textContent = 'de ' + L.length + ' ya votaron';
    $('vt-ult').textContent = vot.reduce((a, x) => x.hora > a ? x.hora : a, '') || '—';
    $('vt-bar').style.width = (L.length ? Math.round(vot.length * 100 / L.length) : 0) + '%';
    $('vt-fil').innerHTML = [['t', 'Todos (' + L.length + ')'], ['v', 'Votaron (' + vot.length + ')'], ['f', 'Faltan (' + fal.length + ')']]
      .map(v => '<button data-v="' + v[0] + '"' + (V.filtro === v[0] ? ' class="on"' : '') + '>' + v[1] + '</button>').join('');
    let M = V.filtro === 'f' ? fal : V.filtro === 'v' ? vot : L;
    const q = sinAc(V.q).trim(); if (q) M = M.filter(x => sinAc(x.nombre).includes(q));
    M = M.slice().sort((a, b) => V.filtro === 'v' ? (b.hora > a.hora ? 1 : b.hora < a.hora ? -1 : 0) : ((a.voto - b.voto) || (a.nombre < b.nombre ? -1 : a.nombre > b.nombre ? 1 : 0)));
    $('vt-lista').innerHTML = M.length ? M.map(fila).join('') : '<p class="aviso" style="text-align:center;margin:18px 0">' + (L.length ? (V.filtro === 'f' && !q ? 'Ya votaron todos. ¡Bien!' : 'Nadie coincide.') : 'Aún no hay promovidos capturados en tu sección.') + '</p>';
    const av = $('vt-aviso');
    if (pend) { av.innerHTML = '<div class="pend" style="margin-top:12px">' + (enLinea() ? '⏳ Enviando ' : '📶 Sin señal: ') + pend + ' marca(s) guardada(s) en tu teléfono. ' + (enLinea() ? '' : 'Se enviarán solas cuando regrese la señal.') + '</div>'; }
    else av.innerHTML = '';
  }

  function guardar(r) {
    V.lista = r.lista || []; V.titulo = { seccion: r.seccion, rol: r.rol };
    LS.set(kLista(), r); pintar();
  }

  function marcar(filaN, voto) {
    const x = V.lista.find(y => y.fila === filaN); if (!x) return;
    const c = cola().filter(m => m.fila !== filaN);
    if (!!x.voto !== voto) c.push({ fila: filaN, nombre: x.nombre, voto, t: Date.now() });   // si el servidor ya lo tiene así, no hay nada que enviar
    LS.set(kCola(), c); pintar(); enviar();
  }

  async function enviar() {
    if (V.enviando || !S.cod || !/^(SEC|REP|MAN)\|/.test(S.cod) || !enLinea()) return;
    const mun = S.mun, c = cola(); if (!c.length) return;
    V.enviando = true;
    let otra = false;
    try {
      const parte = c.slice(0, 100);
      const r = await api('voto_marcar', { marcas: parte }, 45000);
      if (S.mun !== mun) return;
      LS.set(kCola(), cola().filter(m => !parte.some(p => p.fila === m.fila && p.t === m.t)));   // lo que se marcó mientras tanto se conserva
      msg('m-vot', '');
      guardar(r);
      if (r.rechazadas && r.rechazadas.length) { msg('m-vot', r.rechazadas.length + ' marca(s) no se guardaron: ' + r.rechazadas[0].motivo, 'warn'); }
      otra = cola().length > 0;
    } catch (e) {
      if (!e.servidor) setTimeout(enviar, 6000);   // sin señal: se reintenta solo
      else if (SATURADO.test(e.message)) setTimeout(enviar, 3000);
      else msg('m-vot', e.message, 'bad');
    } finally { V.enviando = false; pintar(); if (otra) setTimeout(enviar, 300); }
  }

  async function cargar() {
    if (!enLinea()) return;
    const mun = S.mun;
    try { const r = await api('voto_lista', {}, 30000); if (S.mun === mun) { guardar(r); msg('m-vot', ''); } }
    catch (e) { if (e.servidor) msg('m-vot', e.message, 'bad'); }
  }

  function abrir() {
    const r = LS.get(kLista(), null);
    V.lista = r ? (r.lista || []) : []; V.titulo = r ? { seccion: r.seccion, rol: r.rol } : null; V.filtro = 'f'; V.q = ''; V.sec = ''; $('vt-q').value = '';
    msg('m-vot', ''); show('v-vot'); pintar();
    $('vt-panel').classList.toggle('hide', !(S.rol === 'MANDO' && S.yo === 'Baldemar' && /^MAN\|/.test(S.cod || '')));   // solo Soporte (clave general)
    if (!enLinea() && !r) msg('m-vot', 'Sin señal y aún no hay lista guardada en este teléfono. Conéctate una vez para bajarla.', 'warn');
    if (cola().length) enviar(); else cargar();
  }

  $('b-vot').onclick = abrir;
  $('vt-panel').onclick = () => { try { localStorage.setItem('p_pase', String(S.cod).replace(/^MAN\|/, '') + '|' + Date.now()); } catch (e) {} location.href = '../panel/'; };   // pase de un solo uso (2 min) para entrar al Panel con la clave general
  $('vt-atras').onclick = () => { if (S.rol === 'REPRESENTANTE' || S.rol === 'MANDO') { const b = $('b-salir-top'); if (b) b.click(); } else show('v-foto'); };   // el representante no tiene otra pantalla: Atrás pregunta si quiere salir
  $('vt-act').onclick = () => { msg('m-vot', 'Actualizando…', 'warn'); if (cola().length) enviar(); cargar().then(() => { if (!$('m-vot').textContent.includes('Sin')) msg('m-vot', ''); }); };
  $('vt-fil').onclick = (e) => { const b = e.target.closest('button[data-v]'); if (b) { V.filtro = b.dataset.v; pintar(); } };
  $('vt-sec').onchange = () => { V.sec = $('vt-sec').value; pintar(); };
  $('vt-q').oninput = () => { V.q = $('vt-q').value; pintar(); };
  $('vt-lista').onclick = (e) => {
    const f = e.target.closest('button[data-f]'), u = e.target.closest('button[data-u]');
    if (f) marcar(+f.dataset.f, true); else if (u) marcar(+u.dataset.u, false);
  };
  window.addEventListener('online', () => { pintar(); enviar(); });
  window.addEventListener('offline', pintar);
  setInterval(() => { enviar(); if (!$('v-vot').classList.contains('hide') && enLinea() && !V.enviando && !cola().length) cargar(); }, 30000);
})();
