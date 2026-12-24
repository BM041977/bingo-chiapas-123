/* Lista propia para los menús desplegables: el menú nativo de Android usa la letra del sistema y no se puede cambiar. */
(function () {
  let ov = null;
  function cerrar() { if (ov) { ov.remove(); ov = null; document.body.style.overflow = ''; } }
  function abrir(sel) {
    cerrar();
    const ops = [...sel.options].filter(o => !o.disabled || o.selected);
    const lab = sel.id && document.querySelector('label[for="' + sel.id + '"]');
    ov = document.createElement('div'); ov.className = 'sl-ov';
    const caja = document.createElement('div'); caja.className = 'sl-caja';
    const tit = document.createElement('div'); tit.className = 'sl-tit'; tit.textContent = lab ? lab.textContent : 'Elige una opción';
    caja.appendChild(tit);
    let q = null;
    if (ops.length > 12) { q = document.createElement('input'); q.type = 'search'; q.className = 'sl-q'; q.placeholder = 'Buscar'; q.autocomplete = 'off'; caja.appendChild(q); }
    const lista = document.createElement('div'); lista.className = 'sl-lista'; caja.appendChild(lista);
    const norm = t => String(t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const pintar = f => {
      lista.innerHTML = '';
      ops.forEach(o => {
        if (f && o.value !== '' && norm(o.textContent).indexOf(norm(f)) < 0) return;
        const b = document.createElement('button'); b.type = 'button'; b.className = 'sl-op' + (o.selected ? ' on' : ''); b.textContent = o.textContent;
        b.onclick = () => { sel.value = o.value; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); cerrar(); };
        lista.appendChild(b);
      });
    };
    pintar('');
    if (q) q.oninput = () => pintar(q.value.trim());
    ov.appendChild(caja); ov.onclick = e => { if (e.target === ov) cerrar(); };
    document.body.appendChild(ov); document.body.style.overflow = 'hidden';
    const on = lista.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' });
  }
  document.addEventListener('mousedown', e => { const s = e.target.closest && e.target.closest('select'); if (s && !s.disabled) { e.preventDefault(); s.blur(); abrir(s); } }, true);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') cerrar(); });
  window.addEventListener('popstate', cerrar);
})();
