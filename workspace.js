/* Lex spatial workspace. Ambient: reticle centered. Workspace: reticle glides to a side anchor, cards auto-tile beside it.
   The reticle is drawn on Lex's canvas; this file drives its pose (pose()) and owns windows, pills and toasts. */
(() => {
  const C = Object.assign({
    stiffness: 260, damping: 28, dock: 0.5, hover: 1.1, ext: 1.6, dockAt: 'topleft', pad: 18, gap: 14,
    minW: 380, maxW: 540, trailH: 300, exitMs: 180, stagger: 40, maxPills: 5, maxLines: 14, linger: 2500,
    toastMs: 3000, trail: false, panels: false, dim: 4,
    center: () => ({ x: innerWidth / 2, y: innerHeight / 2 }),
    baseR: () => Math.min(innerWidth, innerHeight) * 0.2,
    insets: () => ({ top: 0, bottom: 0 })
  }, window.LEX_WS_CONFIG || {});

  const css = `
  #lxws{position:fixed;inset:0;pointer-events:none;overflow:hidden;z-index:20}
  .lxw{position:absolute;left:0;top:0;pointer-events:auto;display:flex;flex-direction:column;background:rgba(4,12,22,.82);
    border:1px solid rgba(170,236,255,.22);box-shadow:0 0 22px rgba(61,224,255,.12),inset 0 0 26px rgba(61,224,255,.05);overflow:visible;will-change:transform,opacity}
  .lxw::before,.lxw::after{content:"";position:absolute;width:14px;height:14px;border:2px solid var(--ac,#3de0ff);pointer-events:none}
  .lxw::before{left:-2px;top:-2px;border-right:0;border-bottom:0}.lxw::after{right:-2px;bottom:-2px;border-left:0;border-top:0}
  .lxw-h{display:flex;align-items:center;gap:9px;padding:11px 16px 7px;font-size:12px;letter-spacing:.24em;text-transform:uppercase;color:var(--ac,#3de0ff);flex:none}
  .lxw-h .st{margin-left:auto;letter-spacing:.08em;opacity:.7;text-transform:none;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .dot{width:7px;height:7px;border-radius:50%;background:var(--ac,#3de0ff);box-shadow:0 0 8px currentColor;flex:none}
  .dot[data-s=live]{animation:lxp 1.2s ease-in-out infinite}.dot[data-s=done]{background:var(--ok,#46f0a0)}.dot[data-s=error]{background:var(--bad,#ff4d6d)}
  .lxw-b{flex:1;min-height:0;overflow-y:auto;scrollbar-width:none;padding:4px 16px 14px;font-size:13px;line-height:1.4;color:var(--ink,#d6f6ff);display:flex;flex-direction:column;justify-content:flex-end}
  .lxw-b::-webkit-scrollbar{display:none}
  .lxw-b>:not(.wi),.wi>*{opacity:0;animation:lxin .3s ease-out forwards;animation-delay:calc(var(--i,0)*var(--stg,${C.stagger}ms));overflow-wrap:anywhere}
  .lxw-b>:not(.wi){margin:0 0 6px}.wi{display:flex;flex-direction:column;gap:7px}
  .lxw-b>.tht{color:var(--c2,#ffb23d)}
  .wr{display:flex;justify-content:space-between;align-items:baseline;gap:14px;padding:5px 0;border-bottom:1px solid rgba(170,236,255,.12)}
  .wr small{display:block;opacity:.6;font-size:11px}.wr .v{color:#fff;font-variant-numeric:tabular-nums;white-space:nowrap}.wr .tm{color:var(--ac,#3de0ff);min-width:64px}
  .wr>div:first-child{min-width:0}.wbig{font-size:46px;line-height:1;font-weight:300;color:#fff;text-shadow:0 0 18px var(--ac,#3de0ff)}
  .wsub{color:var(--ac,#3de0ff);letter-spacing:.1em;text-transform:uppercase;font-size:12px}
  .wf{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px;text-align:center}.wf>div{padding:6px 2px;border:1px solid rgba(170,236,255,.14)}.wf small{display:block;opacity:.6;font-size:11px}
  .bar{height:3px;background:rgba(170,236,255,.14);margin-top:4px}.bar i{display:block;height:100%;background:var(--ac,#3de0ff);box-shadow:0 0 8px var(--ac,#3de0ff);transition:width .7s cubic-bezier(.2,.8,.2,1)}
  .lk{color:var(--ac,#3de0ff);font-size:11px;opacity:.8}.wsn{opacity:.8;font-size:12px}
  .wch{width:100%;height:130px;display:block}.wch .l1{stroke:var(--ac,#3de0ff)}.wch .l2{stroke:var(--c2,#ffb23d)}.wch .f1{fill:var(--ac,#3de0ff)}.wch .f2{fill:var(--c2,#ffb23d)}
  .wax{display:flex;justify-content:space-between;font-size:11px;opacity:.6}
  .chip{display:inline-block;padding:2px 9px;margin-right:6px;border:1px solid rgba(170,236,255,.22);font-size:12px}
  .lxpill-col{position:absolute;right:var(--p);display:flex;flex-direction:column;gap:8px;align-items:flex-end}
  .lxpill{pointer-events:auto;display:flex;align-items:center;gap:8px;padding:6px 12px;border-radius:999px;background:rgba(4,12,22,.85);border:1px solid rgba(170,236,255,.22);font-size:12px;max-width:60vw}
  .lxpill span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  .lxtoast-col{position:absolute;bottom:var(--p);left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:8px;align-items:center}
  .lxtoast{padding:10px 16px;background:rgba(4,12,22,.9);border:1px solid rgba(170,236,255,.22);border-left:3px solid var(--ac,#3de0ff);font-size:13px}
  .lxo{position:absolute;left:0;top:0;border-radius:50%;pointer-events:none;cursor:pointer}
  body:not([data-panels=on]) .l,body:not([data-panels=on]) .r{display:none}
  body::before{display:none!important}body::after{background:none!important}
  header,footer{transition:opacity .6s}body.dim header,body.dim footer{opacity:0;pointer-events:none}
  
  .lxw-h{padding:5px 6px 4px 9px;font-size:10px;letter-spacing:.16em;gap:7px;border-bottom:1px solid rgba(170,236,255,.14)}
  .lxw-h button{all:unset;cursor:pointer;opacity:.55;padding:0 3px;font:13px/1 monospace;letter-spacing:0;text-transform:none;color:var(--ac,#3de0ff)}
  .lxw-h button:hover,.lxw-h button:focus-visible{opacity:1}
  .lxw.pinned{border-color:rgba(255,255,255,.7)}
  .lxw-b{padding:5px 10px 9px;font-size:12px}
  .lxw .wbig{font-size:32px}.wr{padding:3px 0}.wmet{display:flex;flex-direction:column;gap:3px}
  .lxw .wch{height:clamp(56px,14vh,120px)}
  .wh{font-size:14px;font-weight:600;color:#fff;line-height:1.3}.wh2{font-weight:600;color:#fff;font-size:12px}.wk{color:var(--ac,#3de0ff);font-size:11px}
  .wul{margin:0;padding-left:16px}.wul li{margin:2px 0}
  .wt{width:100%;border-collapse:collapse;font-size:11px}.wt th{color:var(--ac,#3de0ff);font-weight:500}.wt td,.wt th{padding:3px 5px;border-bottom:1px solid rgba(170,236,255,.14);text-align:left}
  .wag{font:11px/1.35 ui-monospace,Menlo,monospace;opacity:.85;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}.wag.c{color:var(--ac,#3de0ff)}
  .lxw-b>.wi:has(>.wmf){flex:1;min-height:0}.wmf{flex:1;min-height:0;display:flex;background:#000;overflow:hidden}
  .wmv{display:block;position:absolute;inset:0;width:100%;height:100%;border:0;background:#000;object-fit:contain}
  
  .wmf{position:relative}.wfill{width:100%;height:100%;object-fit:cover;display:block}
  .wcap{position:absolute;left:0;right:0;bottom:0;padding:16px 9px 6px;background:linear-gradient(transparent,rgba(0,0,0,.88));font-size:11px;color:#fff;pointer-events:none}
  .wgal{display:grid;gap:4px}.wcell{position:relative;aspect-ratio:4/3;overflow:hidden;background:rgba(170,236,255,.06)}
  .wthumb{height:84px;position:relative;overflow:hidden;background:rgba(170,236,255,.06);margin-bottom:5px;flex:none}.wthumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .wnews{display:flex;gap:8px;align-items:flex-start}.wnews>div{min-width:0;flex:1}.wnews .wsm{width:56px;height:56px;flex:none;object-fit:cover;background:rgba(170,236,255,.06)}
  @keyframes lxp{50%{opacity:.35}}@keyframes lxin{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}`;
  const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);

  /* spring engine */
  const anims = new Set(); let raf = 0, last = 0;
  const P = x => ({ x, v: 0, t: x });
  function tick(now) {
    const dt = Math.min(0.032, (now - last) / 1000 || 0.016); last = now;
    for (const a of anims) {
      let live = false;
      for (const k in a.p) {
        const s = a.p[k];
        if (Math.abs(s.x - s.t) > 0.01 || Math.abs(s.v) > 0.01) { s.v += (-C.stiffness * (s.x - s.t) - C.damping * s.v) * dt; s.x += s.v * dt; live = true; }
        else { s.x = s.t; s.v = 0; }
      }
      a.apply(a.p); if (!live) anims.delete(a);
    }
    raf = anims.size ? requestAnimationFrame(tick) : 0;
  }
  const go = a => { anims.add(a); if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  const root = document.createElement('div'); root.id = 'lxws'; root.style.setProperty('--p', C.pad + 'px');
  const pillCol = Object.assign(document.createElement('div'), { className: 'lxpill-col' });
  const toastCol = Object.assign(document.createElement('div'), { className: 'lxtoast-col' });
  root.append(pillCol, toastCol);
  const wins = new Map(), pills = new Map();
  let hit, oa, docked = false, hover = false;
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  const ext = () => C.baseR() * 2 * C.dock * C.ext;

  /* reticle pose: where the anchor sits when docked, read by Lex's canvas every frame */
  function dockPos() {
    const W = innerWidth, H = innerHeight, e = ext(), I = C.insets(), a = String(C.dockAt), top = Math.max(C.pad, I.top), bot = H - Math.max(C.pad, I.bottom);
    const x = a === 'center' ? W / 2 : a.includes('right') ? W - C.pad - e / 2 : C.pad + e / 2;
    const y = a === 'center' ? (top + bot) / 2 : a.includes('top') ? top + e / 2 : a.includes('bottom') ? H - C.pad - e / 2 : (top + bot) / 2;
    return { x, y };
  }
  function oT() {
    if (!docked) { const c = C.center(); return { x: c.x, y: c.y, s: 1 }; }
    const d = dockPos(); return { x: d.x, y: d.y, s: C.dock * (hover ? C.hover : 1) };
  }
  function moveOrb(snap) {
    const t = oT();
    for (const k in t) { oa.p[k].t = t[k]; if (snap) { oa.p[k].x = t[k]; oa.p[k].v = 0; } }
    oa.apply(oa.p); go(oa);
  }

  /* scatter: each card pops up at a random free spot near the reticle, sized to its content. Cards never move once placed. */
  const rnd = (a, b) => a + Math.random() * (b - a);
  const SZ = { small: .82, s: .82, medium: 1, m: 1, large: 1.3, l: 1.3 };
  const sizeMul = z => SZ[String(z || '').toLowerCase()] || 1;

  /* sound effects: synthesized with WebAudio (no files). Off when window.LEX_SFX === false or LEX_WS_CONFIG.sfx === false. */
  const sfx = (() => {
    let ac, last = {};
    const on = () => window.LEX_SFX !== false && C.sfx !== false;
    const tone = (name, gap, f0, f1, dur, type, vol, delay = 0) => {
      if (!on()) return; const now = performance.now(); if (now - (last[name] || 0) < gap) return; last[name] = now;
      try {
        ac = ac || new (window.AudioContext || window.webkitAudioContext)(); const t = ac.currentTime + delay, o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + dur + 0.03);
      } catch (e) {}
    };
    return {
      open() { const f = rnd(650, 1250); tone('o', 60, f, f * 1.9, .13, 'triangle', .05); tone('o2', 60, f * 1.5, f * 2.5, .1, 'sine', .03, .06); },
      close() { tone('c', 60, 980, 360, .14, 'triangle', .04); },
      update() { tone('u', 450, rnd(1500, 1900), 1400, .05, 'sine', .025); },
      pin() { tone('p', 80, 1500, 1500, .06, 'square', .02); },
      clear() { tone('x', 200, 1300, 180, .38, 'sawtooth', .03); tone('x2', 200, 900, 150, .3, 'sine', .04, .05); }
    };
  })();

  const bounds = () => { const I = C.insets(); return { l: C.pad, r: innerWidth - C.pad, t: Math.max(C.pad, I.top), b: innerHeight - Math.max(C.pad, I.bottom) }; };
  const overlap = (a, b, g) => { const w = Math.min(a.x + a.w, b.x + b.w + g) - Math.max(a.x, b.x - g), h = Math.min(a.y + a.h, b.y + b.h + g) - Math.max(a.y, b.y - g); return w > 0 && h > 0 ? w * h : 0; };
  function obstacles(skip) {
    const d = dockPos(), e = ext() + C.gap * 2, o = [{ x: d.x - e / 2, y: d.y - e / 2, w: e, h: e }];
    for (const w of wins.values()) if (w !== skip && w.rect) o.push(w.rect);
    return o;
  }
  function measure(w, W) {
    let H;
    if (w.aspect) { const [a, b] = String(w.aspect).split('/').map(Number); H = 30 + W * (b / a); }
    else { w.node.style.width = W + 'px'; H = w.fit ? w.h.nat() : C.trailH; }
    return Math.max(96, H);
  }
  function drop(id) { const w = wins.get(id); if (!w) return; wins.delete(id); anims.delete(w.a); exit(w.node); sfx.close(); w.onClose && w.onClose(); }
  function place(w) {
    const B = bounds(), u = Math.min(1.25, Math.max(.8, innerWidth / 1366)), d = dockPos(), maxH = (B.b - B.t) * .6, maxW = (B.r - B.l) * .45;
    let W = Math.min(maxW, Math.max(240 * u, (w.width || 280) * u * w.mul * rnd(.92, 1.1))), H = measure(w, W);
    if (H > maxH) { if (w.aspect) W = W * maxH / H; H = maxH; }
    for (let pass = 0; pass < 12; pass++) {
      const obs = obstacles(w); let best = null;
      for (let k = 0; k < 80; k++) {
        const cols = 4, rows = 3, cw = (B.r - B.l) / cols, ch = (B.b - B.t) / rows, gx = Math.floor(Math.random() * cols), gy = Math.floor(Math.random() * rows);
        const r = { x: Math.min(Math.max(B.l, B.l + gx * cw + (cw - W) / 2 + rnd(-.18, .18) * cw), Math.max(B.l, B.r - W)), y: Math.min(Math.max(B.t, B.t + gy * ch + (ch - H) / 2 + rnd(-.18, .18) * ch), Math.max(B.t, B.b - H)), w: W, h: H };
        const ov = obs.reduce((n, o) => n + overlap(r, o, C.gap), 0), sc = ov * 20 + Math.hypot(r.x + W / 2 - d.x, r.y + H / 2 - d.y) * .15 + rnd(0, 90);
        if (!best || sc < best.sc) best = { r, ov, sc };
      }
      if (best.ov === 0 || pass == 11) { w.rect = best.r; return; }
      if (C.evict && pass % 3 == 2) { const v = [...wins.values()].find(x => x !== w && x.rect && !x.pinned); if (v) { drop(v.id); continue; } }
      W *= .9; H = Math.min(maxH, measure(w, W));
    }
  }
  function refit(id) { /* content changed: re-measure height, keep position unless it now collides */
    const w = wins.get(id); if (!w || !w.rect || w.aspect) return;
    const B = bounds(), r = w.rect, H = Math.min(measure(w, r.w), (B.b - B.t) * .6); if (Math.abs(H - r.h) < 3) return;
    r.h = H; if (r.y + H > B.b) r.y = Math.max(B.t, B.b - H);
    if (obstacles(w).some(o => overlap(r, o, C.gap) > 0)) w.rect = null;
    tile();
  }
  function tile() {
    const I = C.insets(); pillCol.style.top = (I.top + 8) + 'px';
    const B = bounds(), d = dockPos();
    for (const w of [...wins.values()]) if (w.rect && (w.rect.x + w.rect.w > B.r + 2 || w.rect.y + w.rect.h > B.b + 2)) w.rect = null;
    for (const w of [...wins.values()]) if (w.ready && !w.rect && wins.has(w.id)) place(w);
    for (const w of wins.values()) {
      if (!w.ready || !w.rect) continue; const T = w.rect;
      if (w.fresh) {
        w.node.style.visibility = ''; sfx.open();
        const dx = d.x - (T.x + T.w / 2), dy = d.y - (T.y + T.h / 2), m = Math.hypot(dx, dy) || 1;
        Object.assign(w.a.p, { x: P(T.x + dx / m * 36), y: P(T.y + dy / m * 36), w: P(T.w), h: P(T.h), s: P(0.88), o: P(0) });
        w.a.p.o.t = 1; w.a.p.s.t = 1; w.fresh = false;
      }
      for (const k of ['x', 'y', 'w', 'h']) w.a.p[k].t = T[k];
      go(w.a);
    }
  }
  function mode() {
    const want = wins.size > 0;
    if (want !== docked) { docked = want; document.body.dataset.ws = want ? 'on' : 'off'; hit.style.pointerEvents = want ? 'auto' : 'none'; moveOrb(); }
    tile();
  }
  function exit(node, cb) {
    const an = node.animate([{ opacity: 1, transform: node.style.transform }, { opacity: 0, transform: node.style.transform + ' scale(.94)' }], { duration: C.exitMs, easing: 'ease-in', fill: 'forwards' });
    an.onfinish = () => { node.remove(); cb && cb(); };
  }

  const api = {
    linger: C.linger, trail: C.trail, dim: C.dim,
    configure(o = {}) {
      Object.assign(C, o); api.linger = C.linger; api.trail = C.trail; api.dim = C.dim;
      root.style.setProperty('--stg', C.stagger + 'ms'); document.body.dataset.panels = C.panels ? 'on' : 'off';
      if (hit) { moveOrb(); tile(); }
    },
    init(o = {}) {
      Object.assign(C, o); api.linger = C.linger; document.body.appendChild(root);
      hit = el('div', 'lxo'); root.appendChild(hit);
      oa = { p: { x: P(0), y: P(0), s: P(1) }, apply: p => {
        const e = C.baseR() * 2 * p.s.x * C.ext; hit.style.width = hit.style.height = e + 'px';
        hit.style.transform = `translate(${p.x.x - e / 2}px,${p.y.x - e / 2}px)`; } };
      moveOrb(true);
      hit.addEventListener('mouseenter', () => { hover = true; if (docked) moveOrb(); });
      hit.addEventListener('mouseleave', () => { hover = false; if (docked) moveOrb(); });
      hit.addEventListener('click', () => { if (docked) api.closeAll(); });
      addEventListener('resize', () => { moveOrb(true); tile(); });
      return api;
    },
    pose() { return oa ? { x: oa.p.x.x, y: oa.p.y.x, s: oa.p.s.x } : { ...C.center(), s: 1 }; },
    relayout: tile, sfx,
    active: () => wins.size,

    open({ id, title = '', status = '', state = 'live', fit = false, size = null, width = 0, aspect = null, pin = false, onClose } = {}) {
      id = id || 'w' + Math.random().toString(36).slice(2, 8);
      if (wins.has(id)) return wins.get(id).h;
      const node = el('div', 'lxw'), head = el('div', 'lxw-h'), body = el('div', 'lxw-b'), ttl = el('span', null, title), stt = el('span', 'st', status), dot = el('span', 'dot');
      const bp = el('button', null, '◇'), bx = el('button', null, '×'); bp.setAttribute('aria-label', 'Pin'); bx.setAttribute('aria-label', 'Close');
      head.append(dot, ttl, stt, bp, bx); node.append(head, body); root.appendChild(node);
      const a = { p: {}, apply: p => { node.style.width = p.w.x + 'px'; node.style.height = p.h.x + 'px'; node.style.opacity = p.o.x;
        node.style.transform = `translate(${p.x.x}px,${p.y.x}px) scale(${p.s.x})`; } };
      let i = 0, inner = null;
      const h = {
        el: node,
        push(...items) {
          for (const it of items) { const n = typeof it === 'string' ? el('div', null, it) : it; n.style.setProperty('--i', i++); body.appendChild(n); }
          i = 0; while (body.children.length > C.maxLines) body.firstChild.remove();
        },
        set(nodes) { // replace the whole body (widgets): staggered, natural-height card
          body.textContent = ''; inner = el('div', 'wi'); nodes.forEach((n, k) => { n.style.setProperty('--i', k); inner.appendChild(n); });
          body.style.justifyContent = 'flex-start'; body.appendChild(inner); refit(id);
        },
        nat: () => head.offsetHeight + (inner ? inner.offsetHeight : body.scrollHeight) + 18,
        chip: t => el('span', 'chip', t),
        clear() { body.textContent = ''; inner = null; },
        title(t) { ttl.textContent = t; },
        status(s, label) { dot.dataset.s = s || 'live'; if (label != null) stt.textContent = label; },
        size(z) { const w = wins.get(id); if (w) { w.mul = sizeMul(z); w.rect = null; tile(); } },
        isPinned: () => { const w = wins.get(id); return !!(w && w.pinned); },
        close(q) { api.close(id, q); }
      };
      h.status(state, status);
      wins.set(id, { id, a, node, h, fresh: true, fit, onClose, mul: sizeMul(size), width, aspect, pinned: !!pin, ready: false, rect: null });
      node.classList.toggle('pinned', !!pin);
      node.style.visibility = 'hidden'; setTimeout(() => { const q = wins.get(id); if (q) { q.ready = true; tile(); } }, 0);
      bp.onclick = () => { const w = wins.get(id); if (!w) return; w.pinned = !w.pinned; node.classList.toggle('pinned', w.pinned); sfx.pin(); window.LexWidgets && LexWidgets.report && LexWidgets.report(); };
      bx.onclick = () => api.close(id);
      mode(); return h;
    },
    close(id, quiet) {
      const w = wins.get(id); if (!w) return;
      wins.delete(id); anims.delete(w.a); exit(w.node); quiet || sfx.close(); mode(); w.onClose && w.onClose();
    },
    closeAll() { if (wins.size) sfx.clear(); [...wins.keys()].forEach(k => api.close(k, true)); [...pills.keys()].forEach(api.unpill); },

    pill(id, label, state = 'live') {
      let p = pills.get(id);
      if (!p) {
        if (pills.size >= C.maxPills) return;
        const n = el('div', 'lxpill'), d = el('span', 'dot'), t = el('span'); n.append(d, t); pillCol.appendChild(n); p = { n, d, t }; pills.set(id, p);
        n.animate([{ opacity: 0, transform: 'translateX(14px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      }
      p.d.dataset.s = state; p.t.textContent = label; return p;
    },
    unpill(id) { const p = pills.get(id); if (!p) return; pills.delete(id); exit(p.n); },
    toast(text, ms = C.toastMs) {
      const n = el('div', 'lxtoast', text); toastCol.appendChild(n);
      n.animate([{ opacity: 0, transform: 'translateY(10px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: 'ease-out' });
      setTimeout(() => exit(n), ms);
    }
  };
  window.LexWorkspace = api;
})();
