'use strict';
/* Mapa de la casa: marcar (o ver) el punto donde vive un coordinador seccional o un promotor.
   Lo usan el Panel («+ Agregar» y la lista) y la App («Registrarme» y «Dar de alta a un promotor»).
   Necesita puntos.js antes (localizadorINE, aXY, aLatLng). Dibuja las manzanas y calles del INE; no usa fondo de internet.
   Casa.abrir({ caja, mun, urlIne, secs, dom, punto, alElegir, alCancelar })  → marcar
   Casa.ver({ caja, mun, urlIne, punto, titulo, alCerrar })                   → solo ver */
(function () {
  const LEAFLET = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet';
  let LEAF = null;
  function cargarLeaflet() {   // solo se descarga cuando alguien abre el mapa
    if (window.L) return Promise.resolve();
    if (!LEAF) LEAF = new Promise((listo, falla) => {
      const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = LEAFLET + '.css';
      css.integrity = 'sha384-sHL9NAb7lN7rfvG5lfHpm643Xkcjzp4jFvuavGOndn6pjVqS6ny56CAt3nsEVT4H'; css.crossOrigin = 'anonymous';
      const s = document.createElement('script'); s.src = LEAFLET + '.js';
      s.integrity = 'sha384-cxOPjt7s7Iz04uaHJceBmS+qpjv2JkIHNVcuOrM+YHwZOmJGBXI00mdUXEq65HTH'; s.crossOrigin = 'anonymous';
      s.onload = () => listo(); s.onerror = () => { s.remove(); css.remove(); LEAF = null; falla(new Error('sin mapa')); };
      document.head.appendChild(css); document.head.appendChild(s);
    });
    return LEAF;
  }

  const CARTAS = {};
  function carta(mun, urlIne) {
    const nombre = String(mun).replace(/_/g, ' '), k = urlIne + nombre;
    if (!CARTAS[k]) {
      CARTAS[k] = fetch(urlIne + encodeURIComponent(nombre.replace(/ /g, '_')) + '.json')
        .then(r => r.ok ? r.json() : null)
        .then(D => D ? { D, L: localizadorINE(D, nombre) } : null)
        .catch(() => null)
        .then(x => { if (!x) delete CARTAS[k]; return x; });
    }
    return CARTAS[k];
  }

  const enChiapas = ll => ll.lat >= 14.4 && ll.lat <= 18 && ll.lng >= -94.3 && ll.lng <= -90.3;

  /** Sección donde cae el punto; vacío si cae fuera del municipio (o fuera de las secciones permitidas). */
  function seccionDe(c, secs, ll) {
    const xy = aXY(ll.lat, ll.lng), ok = secs && secs.length ? new Set(secs.map(x => String(+x))) : null;
    return Object.keys(c.D.sec).find(k => (!ok || ok.has(String(+k))) && c.L.dentro(xy, c.D.sec[k])) || '';
  }

  function centroDe(c, dom, punto) {
    if (punto) return { ll: L.latLng(punto.lat, punto.lng), z: 18 };
    if (dom) for (const k of Object.keys(c.D.sec)) { const r = c.L.buscar(k, dom); if (r.pts && r.pts[0]) return { ll: aLatLng(r.pts[0]), z: 17 }; }
    const xs = c.D.mz.map(r => (r[0][0] + r[Math.floor(r.length / 2)][0]) / 2).sort((a, b) => a - b), ys = c.D.mz.map(r => (r[0][1] + r[Math.floor(r.length / 2)][1]) / 2).sort((a, b) => a - b);
    if (xs.length) return { ll: aLatLng([xs[xs.length >> 1], ys[ys.length >> 1]]), z: 15 };
    const l = Object.values(c.D.lab), n = l.length;
    return { ll: aLatLng([l.reduce((t, p) => t + p[0], 0) / n, l.reduce((t, p) => t + p[1], 0) / n]), z: 13 };
  }

  /** Manzanas, calles y nombres del INE que se ven en pantalla (lo calculado se guarda: al mover solo se agrega o quita lo que cambia). */
  function dibujar(M) {
    const m = M.mapa, c = M.c;
    const caja = r => r.reduce((q, p) => [Math.min(q[0], p[0]), Math.min(q[1], p[1]), Math.max(q[2], p[0]), Math.max(q[3], p[1])], [1e12, 1e12, -1e12, -1e12]);
    if (!M.memo) {
      const largo = l => l.reduce((t, p, i) => i ? t + Math.hypot(p[0] - l[i - 1][0], p[1] - l[i - 1][1]) : 0, 0);
      M.memo = { mz: c.D.mz.map(r => ({ r, c: caja(r), l: null, on: false })), via: c.D.via.map(v => ({ v, c: caja(v[1]), l: null, on: false, n: largo(v[1]) })) };
      M.memo.nom = M.memo.via.filter(x => x.v[0] !== 'SIN NOMBRE').sort((x, y) => y.n - x.n);
    }
    const z = m.getZoom(), b = m.getBounds().pad(.1);
    const sw = aXY(b.getSouth(), b.getWest()), ne = aXY(b.getNorth(), b.getEast());
    const ve = x => x.c[2] >= sw[0] && x.c[0] <= ne[0] && x.c[3] >= sw[1] && x.c[1] <= ne[1];
    const pintar = (lista, grupo, hacer) => lista.forEach(x => {
      const ver = z >= 13 && ve(x);
      if (ver && !x.on) { if (!x.l) x.l = hacer(x); grupo.addLayer(x.l); x.on = true; }
      else if (!ver && x.on) { grupo.removeLayer(x.l); x.on = false; }
    });
    pintar(M.memo.mz, M.manzanas, x => L.polygon(x.r.map(aLatLng), { color: '#b9b2a2', weight: 1, fillColor: '#dcd6c7', fillOpacity: 1, interactive: false }));
    pintar(M.memo.via, M.calles, x => L.polyline(x.v[1].map(aLatLng), { color: '#ffffff', weight: 6, opacity: 1, interactive: false }));
    M.nombres.clearLayers();
    if (z < 15) return;
    const tam = z >= 17 ? 11 : z === 16 ? 10 : 9, ocupadas = [], hechos = new Set();
    const pin = m.latLngToContainerPoint(M.pin.getLatLng());
    ocupadas.push([pin.x - 16, pin.y - 36, pin.x + 16, pin.y + 6]);
    M.memo.nom.forEach(x => {
      if (!ve(x)) return;
      const v = x.v, clave = v[0] + '|' + Math.round(v[1][0][0] / 300);
      if (hechos.has(clave)) return;
      for (const f of [.5, .3, .7, .15, .85]) {
        const p = c.L.en(v[1], f), q = c.L.en(v[1], Math.min(1, f + .02)), a = aLatLng(p);
        if (!b.contains(a)) continue;
        const pp = m.latLngToContainerPoint(a), qq = m.latLngToContainerPoint(aLatLng(q));
        let g = Math.atan2(qq.y - pp.y, qq.x - pp.x) * 180 / Math.PI; if (g > 90) g -= 180; if (g < -90) g += 180;
        const r = g * Math.PI / 180, w = v[0].length * tam * .62 + 6, h = tam + 4;
        const bw = Math.abs(w * Math.cos(r)) + Math.abs(h * Math.sin(r)), bh = Math.abs(w * Math.sin(r)) + Math.abs(h * Math.cos(r));
        const cj = [pp.x - bw / 2, pp.y - bh / 2, pp.x + bw / 2, pp.y + bh / 2];
        if (ocupadas.some(o => cj[0] < o[2] + 3 && cj[2] > o[0] - 3 && cj[1] < o[3] + 3 && cj[3] > o[1] - 3)) continue;
        ocupadas.push(cj); hechos.add(clave);
        const d = document.createElement('div'); d.textContent = v[0];
        d.style.cssText = 'transform:translate(-50%,-50%) rotate(' + g.toFixed(1) + 'deg);white-space:nowrap;font:600 ' + tam + 'px sans-serif;color:#1b2433;text-shadow:0 0 3px #fff,0 0 3px #fff,0 0 3px #fff;pointer-events:none';
        M.nombres.addLayer(L.marker(a, { interactive: false, keyboard: false, icon: L.divIcon({ className: '', html: d.outerHTML, iconSize: [0, 0] }) }));
        break;
      }
    });
  }

  const PIN = '<div style="width:26px;height:26px;border-radius:50% 50% 50% 0;background:#c0392b;border:3px solid #fff;transform:rotate(-45deg);box-shadow:0 1px 5px #0008"></div>';

  async function montar(op, soloVer) {
    const caja = op.caja;
    caja.innerHTML = '<div class="casa"><div data-a style="font-size:13px;color:#7a5a00;background:#fff7e0;border:1px solid #e6c46a;border-radius:8px;padding:8px 10px">Abriendo el mapa…</div>' +
      '<div data-m style="height:min(50vh,360px);border-radius:10px;border:1px solid #d5dbe6;margin-top:8px;background:#f3efe6"></div>' +
      '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' + (soloVer ? '' : '<button type="button" class="btn" data-u disabled style="margin:0">Usar este punto</button>') +
      '<button type="button" class="btn ghost sec" data-c style="margin:0">' + (soloVer ? 'Cerrar el mapa' : 'Cancelar') + '</button></div></div>';
    const aviso = caja.querySelector('[data-a]'), mapaEl = caja.querySelector('[data-m]'), bU = caja.querySelector('[data-u]'), bC = caja.querySelector('[data-c]');
    const dicho = (t, mal) => { aviso.textContent = t; aviso.style.color = mal ? '#8a1f11' : '#7a5a00'; aviso.style.background = mal ? '#fdecea' : '#fff7e0'; aviso.style.borderColor = mal ? '#e5a39b' : '#e6c46a'; };
    const cerrar = () => { try { M.mapa && M.mapa.remove(); } catch (e) { /* ya cerrado */ } caja.innerHTML = ''; };
    const M = { mapa: null };
    bC.onclick = () => { cerrar(); if (soloVer) { if (op.alCerrar) op.alCerrar(); } else if (op.alCancelar) op.alCancelar(); };
    if (typeof navigator !== 'undefined' && navigator.onLine === false) { dicho('Sin señal: no se puede abrir el mapa. Se guarda sin punto.', true); return { cerrar }; }
    try {
      await cargarLeaflet();
      M.c = await carta(op.mun, op.urlIne);
      if (!M.c) throw new Error('sin cartografía');
      const centro = centroDe(M.c, soloVer ? '' : op.dom, op.punto);
      M.mapa = L.map(mapaEl, { maxZoom: 19, minZoom: 12, attributionControl: false, preferCanvas: true });
      M.manzanas = L.layerGroup().addTo(M.mapa); M.calles = L.layerGroup().addTo(M.mapa); M.nombres = L.layerGroup().addTo(M.mapa);
      M.pin = L.marker(centro.ll, { draggable: !soloVer, interactive: !soloVer, icon: L.divIcon({ className: '', html: PIN, iconSize: [26, 26], iconAnchor: [13, 31] }) }).addTo(M.mapa);
      let rt = 0; const redibujar = () => { clearTimeout(rt); rt = setTimeout(() => dibujar(M), 60); };
      M.mapa.on('moveend zoomend', redibujar);
      M.mapa.setView(centro.ll, centro.z, { animate: false }); M.mapa.invalidateSize(); redibujar();
      if (soloVer) { dicho(op.titulo || 'Aquí vive esta persona.'); return { cerrar }; }
      const puesto = () => {
        const ll = M.pin.getLatLng(), sec = seccionDe(M.c, null, ll);   // la casa puede estar en cualquier sección, aun fuera del municipio: solo debe caer en Chiapas
        bU.disabled = !enChiapas(ll);
        if (!enChiapas(ll)) dicho('Este punto no está en Chiapas. Muévelo a donde vive.', true);
        else if (!sec) dicho('Este punto está fuera de las secciones de ' + String(op.mun).replace(/_/g, ' ') + ' (el mapa no tiene calles aquí). Si ahí vive, pulsa «Usar este punto».');
        else dicho('Este punto está en la sección ' + sec + '. Si es la casa, pulsa «Usar este punto».');
      };
      M.pin.on('dragend', puesto);
      M.mapa.on('click', e => { M.pin.setLatLng(e.latlng); puesto(); redibujar(); });
      dicho('Toca la casa en el mapa (o arrastra el pin).');
      if (op.punto) puesto();
      bU.onclick = () => {
        const ll = M.pin.getLatLng(), sec = seccionDe(M.c, null, ll); if (!enChiapas(ll)) return;
        const r = { lat: +ll.lat.toFixed(6), lng: +ll.lng.toFixed(6), sec };
        cerrar(); if (op.alElegir) op.alElegir(r);
      };
    } catch (e) { dicho('No se pudo abrir el mapa. Puedes guardar sin el punto de la casa.', true); }
    return { cerrar };
  }

  window.Casa = { abrir: op => montar(op, false), ver: op => montar(op, true), seccionDe };
})();
