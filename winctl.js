(() => {
  const css = `
  #lxws .lxw-h{cursor:grab;touch-action:none;user-select:none}
  #lxws .lxw-h.gr{cursor:grabbing}
  #lxws.lxmax .lxw:not(.mx-on){visibility:hidden!important;pointer-events:none!important}
  #lxws .lxw.mx-on{left:16px!important;top:64px!important;width:calc(100vw - 32px)!important;height:calc(100vh - 204px)!important;transform:none!important;margin:0!important;z-index:2147483000!important;visibility:visible!important}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  let z = 100;
  const R = () => document.getElementById('lxws');
  const restore = () => { const r = R(); if (!r) return; r.classList.remove('lxmax');
    r.querySelectorAll('.mx-on').forEach(x => { x.classList.remove('mx-on'); const b = x.querySelector('button.mx'); if (b) b.textContent = '\u25A1'; }); };
  const toggle = n => { const r = R(), on = !n.classList.contains('mx-on'); restore();
    if (on) { r.classList.add('lxmax'); n.classList.add('mx-on'); const b = n.querySelector('button.mx'); if (b) b.textContent = '\u25A3'; } };
  const wire = n => {
    const h = n.querySelector('.lxw-h'); if (!h || h.dataset.wc) return; h.dataset.wc = '1';
    const b = document.createElement('button'); b.className = 'mx'; b.textContent = '\u25A1'; b.setAttribute('aria-label', 'Maximize');
    h.insertBefore(b, h.querySelector('button'));
    b.addEventListener('click', e => { e.stopPropagation(); toggle(n); });
    h.addEventListener('dblclick', e => { if (!e.target.closest('button')) toggle(n); });
    n.addEventListener('pointerdown', () => { if (!n.classList.contains('mx-on')) n.style.zIndex = ++z; }, true);
    h.addEventListener('pointerdown', e => {
      if (e.button !== 0 || e.target.closest('button') || n.classList.contains('mx-on')) return;
      const sx = e.clientX, sy = e.clientY, ml = parseFloat(n.style.marginLeft) || 0, mt = parseFloat(n.style.marginTop) || 0;
      h.setPointerCapture(e.pointerId); h.classList.add('gr');
      const mv = ev => {
        let x = ml + ev.clientX - sx, y = mt + ev.clientY - sy;
        n.style.marginLeft = x + 'px'; n.style.marginTop = y + 'px';
        const q = n.getBoundingClientRect();
        if (q.top < 0) y -= q.top; if (q.top > innerHeight - 40) y -= q.top - (innerHeight - 40);
        if (q.right < 80) x += 80 - q.right; if (q.left > innerWidth - 80) x -= q.left - (innerWidth - 80);
        n.style.marginLeft = x + 'px'; n.style.marginTop = y + 'px';
      };
      const up = () => { h.classList.remove('gr'); h.removeEventListener('pointermove', mv); h.removeEventListener('pointerup', up); h.removeEventListener('pointercancel', up); };
      h.addEventListener('pointermove', mv); h.addEventListener('pointerup', up); h.addEventListener('pointercancel', up);
    });
  };
  const watch = r => {
    r.querySelectorAll('.lxw').forEach(wire);
    new MutationObserver(ms => {
      for (const m of ms) m.addedNodes.forEach(n => { if (n.nodeType === 1 && n.classList.contains('lxw')) { if (r.classList.contains('lxmax')) restore(); wire(n); } });
      if (r.classList.contains('lxmax') && !r.querySelector('.mx-on')) r.classList.remove('lxmax');
    }).observe(r, { childList: true });
  };
  document.addEventListener('keydown', e => { if (e.key === 'Escape') restore(); });
  const iv = setInterval(() => { const r = R(); if (r) { clearInterval(iv); watch(r); } }, 300);
})();
