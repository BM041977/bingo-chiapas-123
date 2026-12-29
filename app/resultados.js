/* Escáner Bingo — «Resultados de mi casilla» (solo representante de casilla)
   Captura lo que dice el acta, partido por partido, con la foto del acta (obligatoria). Se envía una sola vez.
   El servidor: voto_res_ver (lo que ya se envió) y voto_res_enviar. La lista nominal sale de ln2024.json (la App la manda al servidor).
   Usa lo de app.js: S, LS, api, show, msg, flash, lindo, enLinea. */
'use strict';
(function () {
  const COLOR = { 'PAN': '#1F5FA8', 'PRI': '#C23B2B', 'PVEM': '#3A9163', 'PT': '#D4452F', 'MC': '#E08A1E', 'MORENA': '#9E1B1B', 'Somos México': '#6B6B6B', 'Paz': '#4AA3A0',
    'Movimiento de Esperanza de Chiapas': '#8E6BB0', 'Conciencia Humana': '#1B7F8E', 'Fuerza Chiapaneca': '#3E7C8C' };
  const CORTO = { 'Movimiento de Esperanza de Chiapas': 'Mov. Esperanza de Chiapas' };
  const R = { d: null, foto: '', fotoUrl: '', env: false };
  const nk = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const kBorr = () => 'resborr_' + S.mun + '_' + (S.cod || '');
  const num = (v) => { const n = parseInt(String(v).replace(/\D/g, ''), 10); return isFinite(n) ? n : 0; };

  /** Lista nominal de la casilla: la del servidor si ya hay envío; si no, del archivo ln2024.json (se baja una vez por municipio). */
  async function listaNominal(sec, cas) {
    try {
      const k = 'ln_' + S.mun; let M = LS.get(k, null);
      if (!M) { const r = await fetch('ln2024.json?v=1'); const J = await r.json(); M = J[nk(S.mun)] || {}; LS.set(k, M); }
      const s = M[String(+sec)] || {}, c = String(cas || '').trim().toLowerCase();
      for (const n in s) if (n.toLowerCase() === c) return s[n];
    } catch (e) {}
    return 0;
  }

  function filas(d, solo) {
    const camp = d.campos, par = d.partidos.length; let h = '<div class="rs-sec">Partidos</div>';
    camp.forEach((n, i) => {
      if (i === par) h += '<div class="rs-sec">Independientes</div>';
      if (i === par + 3) h += '<div class="rs-sec">Otros</div>';
      const col = COLOR[n] || '#A39E92', ro = solo ? ' readonly' : '';
      h += '<div class="rs-rw"><b><i style="background:' + (i < par || i >= par + 3 ? (i < par ? col : '#6B6B6B') : '#A39E92') + '"></i>' + lindo(CORTO[n] || n) + '</b><input data-i="' + i + '" inputmode="numeric" pattern="[0-9]*" maxlength="5" placeholder="0" aria-label="' + lindo(n) + '"' + ro + '></div>';
    });
    return h;
  }
  const vals = () => [...document.querySelectorAll('#rs-f input[data-i]')].map(x => num(x.value));
  const suma = () => vals().reduce((a, b) => a + b, 0);

  function repinta() {
    const t = suma(), ln = R.d && R.d.lnx || 0, a = $('rs-acta').value.trim();
    $('rs-tot').textContent = t;
    document.querySelectorAll('#rs-f input[data-i]').forEach(x => x.classList.toggle('z', !x.value || +x.value === 0));
    const av = $('rs-av');
    if (R.env) { av.className = 'rs-av ok'; av.textContent = 'Resultados enviados' + (R.d.enviado && R.d.enviado.hora ? ' · ' + lindo(R.d.enviado.hora) : '') + '.'; return; }
    if (a === '') { av.className = 'rs-av hide'; }
    else if (num(a) === t) { av.className = 'rs-av ok'; av.textContent = '✓ Coincide con el total del acta (' + t + ').'; }
    else { av.className = 'rs-av bad'; av.textContent = 'No coincide: tus partidos suman ' + t + ' y el acta dice ' + num(a) + '. Revisa los números.'; }
    if (ln && t > ln) { av.className = 'rs-av bad'; av.textContent = 'El total (' + t + ') es mayor que la lista nominal de tu casilla (' + ln + '). Revisa los números.'; }
    if (!R.env) LS.set(kBorr(), { v: vals(), acta: a });
  }

  function pintar() {
    const d = R.d, env = !!d.enviado; R.env = env;
    $('rs-sub').innerHTML = 'Sección <b>' + lindo(d.seccion) + '</b> · Casilla <b>' + lindo(d.casilla) + '</b><br>' + lindo(String(d.municipio || S.mun).replace(/_/g, ' '));
    $('rs-ln').innerHTML = d.lnx ? 'Lista nominal de la casilla: <b>' + d.lnx + '</b>' : '';
    $('rs-f').innerHTML = filas(d, env);
    const ins = [...document.querySelectorAll('#rs-f input[data-i]')];
    if (env) { ins.forEach((x, i) => { x.value = d.enviado.v[i]; }); $('rs-acta').value = d.enviado.acta; }
    else { const b = LS.get(kBorr(), null); if (b && b.v) ins.forEach((x, i) => { x.value = b.v[i] ? b.v[i] : ''; }); $('rs-acta').value = b && b.acta ? b.acta : ''; }
    $('rs-acta').readOnly = env;
    ['rs-ayuda', 'rs-fotob', 'rs-enviar', 'rs-cp'].forEach(x => $(x).classList.toggle('hide', env));
    $('rs-prev').classList.toggle('hide', !R.fotoUrl); if (R.fotoUrl) $('rs-prev').src = R.fotoUrl;
    $('rs-ayuda').classList.toggle('hide', env || !!R.foto);
    $('rs-ayuda').textContent = 'Sin la foto del acta no se pueden enviar los resultados.';
    repinta();
  }

  async function abrir() {
    show('v-res'); msg('m-res', '');
    const g = LS.get('res_' + S.mun + '_' + S.cod, null);
    if (g) { R.d = g; pintar(); }
    if (!enLinea()) { if (!g) msg('m-res', 'Sin señal. Conéctate una vez para abrir esta pantalla.', 'warn'); return; }
    try {
      const d = await api('voto_res_ver', {}, 30000);
      d.lnx = d.ln || await listaNominal(d.seccion, d.casilla);
      R.d = d; LS.set('res_' + S.mun + '_' + S.cod, d); pintar();
    } catch (e) { if (!g || e.servidor) msg('m-res', e.message, 'bad'); }
  }

  /** La foto se reduce a 1600 px y se guarda como JPEG ligero antes de mandarla. */
  function reducir(file) {
    return new Promise((ok, mal) => {
      const u = URL.createObjectURL(file), im = new Image();
      im.onload = () => {
        const k = Math.min(1, 1600 / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        URL.revokeObjectURL(u); ok(c.toDataURL('image/jpeg', 0.72));
      };
      im.onerror = () => { URL.revokeObjectURL(u); mal(new Error('No se pudo leer la foto. Toma otra.')); };
      im.src = u;
    });
  }

  async function enviar() {
    const d = R.d; if (!d || R.env) return;
    const v = vals(), t = v.reduce((a, b) => a + b, 0), a = $('rs-acta').value.trim();
    if (a === '') return msg('m-res', 'Escribe el total que dice el acta.', 'bad');
    if (num(a) !== t) return msg('m-res', 'No coincide con el acta: tus partidos suman ' + t + ' y el acta dice ' + num(a) + '. Revisa los números.', 'bad');
    if (d.lnx && t > d.lnx) return msg('m-res', 'El total es mayor que la lista nominal de tu casilla (' + d.lnx + '). Revisa los números.', 'bad');
    if (!R.foto) return msg('m-res', 'Sin la foto del acta no se pueden enviar los resultados.', 'bad');
    if (!enLinea()) return msg('m-res', 'Sin señal. Tus números quedan guardados en el teléfono; envíalos cuando regrese la señal.', 'warn');
    const b = $('rs-enviar'); b.disabled = true; msg('m-res', 'Enviando…', 'warn');
    try {
      const r = await api('voto_res_enviar', { v, acta: num(a), ln: d.lnx || 0, foto: R.foto }, 90000);
      r.lnx = r.ln || d.lnx; R.d = r; R.foto = ''; R.fotoUrl = ''; LS.set(kBorr(), null); LS.set('res_' + S.mun + '_' + S.cod, r);
      pintar(); msg('m-res', ''); flash('Resultados enviados. ¡Gracias!', 'ok', 6000);
    } catch (e) { msg('m-res', e.servidor ? e.message : 'No se pudo enviar. Revisa tu señal y vuelve a intentar.', 'bad'); }
    finally { b.disabled = false; }
  }

  $('rs-fotob').onclick = () => $('rs-file').click();
  $('rs-file').onchange = async () => {
    const f = $('rs-file').files[0]; $('rs-file').value = ''; if (!f) return;
    try { R.foto = await reducir(f); R.fotoUrl = R.foto; $('rs-prev').src = R.foto; $('rs-prev').classList.remove('hide'); $('rs-ayuda').classList.add('hide'); $('rs-fotob').textContent = 'Cambiar foto del acta'; msg('m-res', ''); }
    catch (e) { msg('m-res', e.message, 'bad'); }
  };
  $('rs-f').addEventListener('input', (e) => { if (e.target.matches('input[data-i]')) { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 5); repinta(); } });
  $('rs-f').addEventListener('focusin', (e) => { if (e.target.matches('input[data-i]')) setTimeout(() => e.target.select(), 0); });
  $('rs-acta').oninput = () => { $('rs-acta').value = $('rs-acta').value.replace(/\D/g, '').slice(0, 6); repinta(); };
  $('rs-enviar').onclick = enviar;
  window.abrirResultados = abrir;
})();
