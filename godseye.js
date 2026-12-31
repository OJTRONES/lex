(() => {
  const css = `
  #lxws > .ge{min-width:230px;animation:geIn .55s steps(14,end) both,geGlitch 7s steps(1,end) infinite}
  #lxws > .ge::before{content:'';position:absolute;inset:0;pointer-events:none;z-index:5;
    background:linear-gradient(rgba(255,255,255,.95),rgba(255,255,255,.95)) 0 0/100% 2px no-repeat,
      repeating-linear-gradient(0deg,rgba(0,0,0,.22) 0 1px,transparent 1px 3px),
      linear-gradient(135deg,rgba(0,255,230,.10),rgba(0,120,255,.06));
    border:1px solid rgba(120,255,255,.35);box-shadow:inset 0 0 14px rgba(0,255,230,.25);
    animation:geScan .55s linear forwards}
  #lxws > .ge::after{content:attr(data-ge);position:absolute;bottom:3px;right:6px;white-space:nowrap;z-index:6;pointer-events:none;
    font:600 9px/1 monospace;letter-spacing:.12em;color:#7ffcff;text-shadow:0 0 6px #0ff}
  @keyframes geIn{0%{opacity:0;clip-path:inset(0 0 100% 0);filter:brightness(3) saturate(0)}
    15%{opacity:1}30%{opacity:.3}45%{opacity:1;clip-path:inset(0 0 40% 0)}
    60%{opacity:.5;filter:brightness(2) hue-rotate(20deg)}100%{opacity:1;clip-path:inset(0);filter:none}}
  @keyframes geScan{from{background-position:0 0,0 0,0 0}to{background-position:0 130%,0 0,0 0}}
  @keyframes geGlitch{0%,96%,100%{translate:0 0;opacity:1}97%{translate:3px 0;opacity:.7}98%{translate:-2px 1px}99%{translate:0 0;opacity:.85}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  let ac; const C = () => (ac = ac || new (window.AudioContext || window.webkitAudioContext)());
  const tone = (t, f, d, type, g) => { const c = C(), o = c.createOscillator(), v = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); v.gain.setValueAtTime(g, t);
    v.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(v).connect(c.destination); o.start(t); o.stop(t + d + 0.02); };
  const open = () => { try { const c = C(); c.resume(); const t = c.currentTime;
    const o = c.createOscillator(), v = c.createGain(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, t); o.frequency.exponentialRampToValueAtTime(2600, t + 0.16);
    v.gain.setValueAtTime(0.0001, t); v.gain.exponentialRampToValueAtTime(0.05, t + 0.04);
    v.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(v).connect(c.destination); o.start(t); o.stop(t + 0.22);
    for (let i = 0; i < 5; i++) tone(t + 0.05 + i * 0.04 + Math.random() * 0.02, 1400 + Math.random() * 2600, 0.03, 'square', 0.035);
  } catch (e) {} };
  const close = () => { try { const t = C().currentTime; tone(t, 1800, 0.05, 'square', 0.03); tone(t + 0.05, 900, 0.08, 'square', 0.03); } catch (e) {} };
  const r = (a, b) => Math.floor(a + Math.random() * (b - a));
  const watch = root => new MutationObserver(ms => {
    let add = 0, rem = 0;
    for (const m of ms) {
      m.removedNodes.forEach(() => rem++);
      m.addedNodes.forEach(n => {
        if (n.nodeType !== 1 || n.classList.contains('ge')) return;
        if (getComputedStyle(n).position === 'static') n.style.position = 'relative';
        n.dataset.ge = 'LOC ' + r(100, 180) + ' - LONG ' + r(100, 260);
        n.style.animationDelay = '0s,' + (Math.random() * 6).toFixed(2) + 's';
        n.classList.add('ge'); add++;
      });
    }
    if (add) open(); else if (rem) close();
  }).observe(root, { childList: true });
  const iv = setInterval(() => { const el = document.getElementById('lxws'); if (el) { clearInterval(iv); watch(el); } }, 300);
})();
