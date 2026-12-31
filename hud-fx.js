/* hud-fx.js — sci-fi polish layer for Lex windows/cards.
 * Drop-in: no build step, no deps. Works on top of existing cards (widgets.js / workspace.js).
 * Load AFTER your widget scripts in index.html:  <script src="hud-fx.js"></script>
 *
 * What it adds
 *  1. Micro-dot grid + scanline texture (2-3% opacity) and a one-shot projection sweep
 *  2. Depth: cyan outer glow, frosted backdrop blur, floating inset cards (.fx-inset / .tldr)
 *  3. Telemetry readouts: EST. nM READ, REL xx%, monochrome-cyan source favicon
 *  4. Expand-in-place (click a card or lexFx.focus(...)), siblings dim, Esc/click to return
 *  5. Live streaming text (line by line, each line fades in) via lexFx.createStream(el)
 *  6. One shared spring (stiffness 260, damping 28) for every motion, so it moves as one machine
 *  7. Frame-time governor: drops blur/sweeps automatically on a slow machine
 *
 * Config (all optional, set before this script loads):
 *   window.LEX_FX = { selector: '.my-card-class', cyan: '0,229,255', stiffness: 260, damping: 28 }
 * Per-card data attributes (all optional):
 *   data-relevance="94"  data-confidence="88"  data-source="nvidia.com"  data-favicon="https://..."
 */
(() => {
  'use strict';
  if (window.lexFx) return;

  const cfg = Object.assign({
    selector: '[data-lex-card], .lex-card, .lex-widget, .widget, .win, .popup, .lex-window',
    cyan: '0,229,255',
    stiffness: 260,
    damping: 28,
    readWpm: 200,
    minWordsForRead: 60,
    focusScaleMax: 1.5,
  }, window.LEX_FX || {});

  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- 1. shared spring -> CSS linear() easing ---------- */
  function springEasing(k, c) {
    // unit-mass damped spring from 0 to 1, sampled into a linear() easing
    const w0 = Math.sqrt(k), z = c / (2 * w0);
    const wd = w0 * Math.sqrt(Math.max(1 - z * z, 1e-4));
    const x = (t) => z < 1
      ? 1 - Math.exp(-z * w0 * t) * (Math.cos(wd * t) + (z * w0 / wd) * Math.sin(wd * t))
      : 1 - Math.exp(-w0 * t) * (1 + w0 * t);
    let T = 0.05;
    while (T < 3 && Math.abs(1 - x(T)) > 0.002) T += 0.02;   // settle time
    const n = 36, pts = [];
    for (let i = 0; i <= n; i++) pts.push(+x((i / n) * T).toFixed(4));
    pts[n] = 1;
    return { duration: Math.round(T * 1000), easing: `linear(${pts.join(',')})` };
  }
  const sp = springEasing(cfg.stiffness, cfg.damping);
  const supportsLinear = !!(window.CSS && CSS.supports && CSS.supports('animation-timing-function', 'linear(0,1)'));
  const EASE = supportsLinear ? sp.easing : 'cubic-bezier(.2,.9,.25,1)';
  const DUR = Math.min(Math.max(sp.duration, 380), 900);

  /* ---------- styles ---------- */
  const C = cfg.cyan;
  const css = `
:root{--fx-cyan:rgb(${C});--fx-ease:${EASE};--fx-dur:${DUR}ms;
  --fx-glow:0 0 22px rgba(${C},.16),0 0 2px rgba(${C},.35)}
.fx-card{isolation:isolate}
.fx-tex{position:absolute;inset:0;z-index:0;pointer-events:none;border-radius:inherit;overflow:hidden;
  background-image:
    radial-gradient(rgba(${C},.5) .6px,transparent .7px),
    repeating-linear-gradient(0deg,rgba(255,255,255,1) 0 1px,transparent 1px 3px);
  background-size:12px 12px,100% 3px;opacity:.028}
.fx-sweep{position:absolute;left:0;right:0;top:0;height:42%;z-index:0;pointer-events:none;border-radius:inherit;
  background:linear-gradient(180deg,transparent,rgba(${C},.10) 60%,rgba(${C},.28) 99%,transparent);
  opacity:0;transform:translateY(-100%)}
.fx-card>*:not(.fx-tex):not(.fx-sweep):not(.fx-telem){position:relative;z-index:1}
.fx-glass{-webkit-backdrop-filter:blur(14px) saturate(1.25);backdrop-filter:blur(14px) saturate(1.25)}
.fx-inset{position:relative;border-radius:8px;border:1px solid rgba(${C},.22);
  background:linear-gradient(180deg,rgba(${C},.09),rgba(${C},.03));
  box-shadow:inset 0 1px 0 rgba(255,255,255,.08),0 6px 18px rgba(0,0,0,.35),0 0 12px rgba(${C},.10);
  padding:8px 10px;margin:8px 0}
.fx-telem{position:absolute;right:10px;bottom:6px;z-index:2;display:flex;gap:10px;align-items:center;
  font:9px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em;
  color:rgba(${C},.55);pointer-events:none;user-select:none;white-space:nowrap}
.fx-telem img{width:10px;height:10px;opacity:.6;
  filter:grayscale(1) sepia(1) hue-rotate(150deg) saturate(4) brightness(.95)}
.fx-line{opacity:0;animation:fx-line var(--fx-dur) var(--fx-ease) forwards}
@keyframes fx-line{from{opacity:0;transform:translateY(5px)}to{opacity:1;transform:none}}
.fx-live::after{content:"";display:inline-block;width:6px;height:1em;margin-left:3px;vertical-align:-.15em;
  background:var(--fx-cyan);opacity:.8;animation:fx-blink 1s steps(2) infinite}
@keyframes fx-blink{50%{opacity:0}}
.fx-stagger{opacity:0;animation:fx-line var(--fx-dur) var(--fx-ease) forwards}
.fx-dim{opacity:.3!important;transition:opacity .4s ease;pointer-events:auto}
.fx-focus{z-index:2147483000!important;box-shadow:0 0 0 1px rgba(${C},.45),0 0 60px rgba(${C},.22),0 30px 90px rgba(0,0,0,.65)!important}
.fx-lite .fx-glass{-webkit-backdrop-filter:none;backdrop-filter:none}
.fx-lite .fx-sweep{display:none}
@media (prefers-reduced-motion:reduce){.fx-line,.fx-stagger{animation:none;opacity:1}.fx-live::after{animation:none}}
`;
  const style = document.createElement('style');
  style.id = 'lex-fx-style';
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- 7. frame-time governor ---------- */
  let sampling = false;
  function govern() {
    if (sampling || reduced) return;
    sampling = true;
    let last = performance.now(), n = 0, sum = 0;
    const tick = (t) => {
      const dt = t - last; last = t;
      if (n++ > 0) sum += dt;
      if (n < 46) return requestAnimationFrame(tick);
      sampling = false;
      const avg = sum / (n - 1);
      if (avg > 24) document.documentElement.classList.add('fx-lite');
      else if (avg < 18) document.documentElement.classList.remove('fx-lite');
    };
    requestAnimationFrame(tick);
  }

  /* ---------- 2/3. enhance a card ---------- */
  const seen = new WeakSet();
  const wordCount = (el) => (el.innerText || '').trim().split(/\s+/).filter(Boolean).length;

  function telemetry(el) {
    const parts = [];
    const words = wordCount(el);
    if (words >= cfg.minWordsForRead) parts.push(`EST. ${Math.max(1, Math.round(words / cfg.readWpm))}M READ`);
    const rel = el.dataset.relevance || el.dataset.confidence;
    if (rel) parts.push(`${el.dataset.relevance ? 'REL' : 'CONF'} ${String(rel).replace('%', '')}%`);
    if (!parts.length && !el.dataset.favicon && !el.dataset.source) return null;
    const bar = document.createElement('div');
    bar.className = 'fx-telem';
    const icon = el.dataset.favicon;
    if (icon) {
      const img = document.createElement('img');
      img.src = icon; img.alt = ''; img.onerror = () => img.remove();
      bar.appendChild(img);
    }
    if (el.dataset.source) parts.unshift(el.dataset.source.toUpperCase());
    const span = document.createElement('span');
    span.textContent = parts.join('  ·  ');
    bar.appendChild(span);
    return bar;
  }

  function enhance(el) {
    if (seen.has(el) || el.nodeType !== 1) return;
    seen.add(el);
    el.classList.add('fx-card', 'fx-glass');
    const cs = getComputedStyle(el);
    if (cs.position === 'static') el.style.position = 'relative';
    // layer the cyan glow under whatever shadow the card already has
    el.style.boxShadow = cs.boxShadow && cs.boxShadow !== 'none'
      ? `var(--fx-glow), ${cs.boxShadow}` : 'var(--fx-glow)';

    const tex = document.createElement('div'); tex.className = 'fx-tex';
    el.prepend(tex);
    const sweep = document.createElement('div'); sweep.className = 'fx-sweep';
    el.prepend(sweep);

    // floating inset blocks
    el.querySelectorAll('.tldr,[data-tldr],[data-fx-inset],.stat-badge').forEach((n) => n.classList.add('fx-inset'));

    // staggered reveal of content, all on the shared spring
    if (!reduced) {
      const kids = [...el.children].filter((k) => !k.classList.contains('fx-tex') && !k.classList.contains('fx-sweep')).slice(0, 12);
      const step = document.documentElement.classList.contains('fx-lite') ? 0 : 45;
      kids.forEach((k, i) => { k.classList.add('fx-stagger'); k.style.animationDelay = `${i * step}ms`; });
      if (!document.documentElement.classList.contains('fx-lite')) {
        sweep.animate(
          [{ transform: 'translateY(-100%)', opacity: 0 }, { opacity: 1, offset: .2 }, { transform: 'translateY(260%)', opacity: 0 }],
          { duration: DUR + 350, easing: 'ease-out' }
        );
      }
    }

    // telemetry once content has settled
    setTimeout(() => {
      const t = telemetry(el);
      if (t && el.isConnected) el.appendChild(t);
    }, 120);

    el.addEventListener('click', onCardClick);
    govern();
  }

  /* ---------- 4. expand in place ---------- */
  let focused = null, focusAnim = null;
  const allCards = () => [...document.querySelectorAll('.fx-card')];

  function isInteractive(t) {
    return !!t.closest('a,button,input,textarea,select,video,audio,iframe,[contenteditable],[data-fx-nofocus]');
  }
  function onCardClick(e) {
    if (isInteractive(e.target)) return;
    const el = e.currentTarget;
    focused === el ? release() : focus(el);
  }

  function focus(target) {
    const el = resolve(target);
    if (!el) return false;
    if (focused && focused !== el) release(true);
    const r = el.getBoundingClientRect();
    const vw = innerWidth, vh = innerHeight;
    const s = Math.max(1, Math.min(cfg.focusScaleMax, (vw * 0.62) / r.width, (vh * 0.84) / r.height));
    const dx = vw / 2 - (r.left + r.width / 2);
    const dy = vh / 2 - (r.top + r.height / 2);
    allCards().forEach((c) => { if (c !== el) c.classList.add('fx-dim'); });
    el.classList.add('fx-focus');
    focused = el;
    if (reduced) { el.style.translate = `${dx}px ${dy}px`; el.style.scale = s; return true; }
    el.style.willChange = 'translate, scale';
    focusAnim?.cancel();
    focusAnim = el.animate(
      [{ translate: '0px 0px', scale: '1' }, { translate: `${dx}px ${dy}px`, scale: String(s) }],
      { duration: DUR, easing: EASE, fill: 'forwards' }
    );
    return true;
  }

  function release(quick) {
    const el = focused; if (!el) return;
    focused = null;
    allCards().forEach((c) => c.classList.remove('fx-dim'));
    const done = () => {
      el.classList.remove('fx-focus'); el.style.willChange = '';
      el.style.translate = ''; el.style.scale = ''; focusAnim = null;
    };
    if (reduced || quick || !focusAnim) { focusAnim?.cancel(); return done(); }
    const prev = focusAnim;
    const back = el.animate(
      [{ translate: getComputedStyle(el).translate, scale: getComputedStyle(el).scale }, { translate: '0px 0px', scale: '1' }],
      { duration: DUR * 0.85, easing: EASE, fill: 'forwards' }
    );
    prev.cancel(); focusAnim = back;
    back.onfinish = () => { back.cancel(); done(); };
  }

  // accepts an element, a 1-based index, or text to match against card content ("nvidia")
  function resolve(t) {
    if (t instanceof Element) return t.closest('.fx-card') || t;
    const cards = allCards();
    if (typeof t === 'number') return cards[t - 1] || null;
    if (typeof t === 'string') {
      const q = t.toLowerCase();
      return cards.find((c) => (c.innerText || '').toLowerCase().includes(q)) || null;
    }
    return null;
  }

  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && focused) release(); });
  document.addEventListener('click', (e) => {
    if (focused && !e.target.closest('.fx-card')) release();
  });

  /* ---------- 5. live streaming text ---------- */
  function createStream(el) {
    let buf = '', live = null;
    const mk = () => {
      const p = document.createElement('p');
      p.style.margin = '0 0 .5em';
      el.appendChild(p);
      return p;
    };
    const commit = (line) => {
      const p = live || mk();
      p.textContent = line;               // textContent only: never inject HTML from the model
      p.classList.remove('fx-live');
      p.classList.add('fx-line');
      live = null;
    };
    return {
      push(chunk) {
        buf += chunk;
        let i;
        while ((i = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, i); buf = buf.slice(i + 1);
          if (line.trim()) commit(line);
        }
        if (buf) {                        // partial line shows plainly with a cursor, no per-token fade (cheap)
          live = live || mk();
          live.textContent = buf;
          live.classList.add('fx-live');
        }
      },
      end() { if (buf.trim()) commit(buf); buf = ''; el.querySelectorAll('.fx-live').forEach((n) => n.classList.remove('fx-live')); },
    };
  }

  // convenience: stream a finished string line by line
  function stream(el, text, { gap = 70 } = {}) {
    const s = createStream(el);
    const lines = String(text).split('\n');
    return new Promise((res) => {
      let i = 0;
      (function next() {
        if (i >= lines.length) { s.end(); return res(); }
        s.push(lines[i++] + '\n');
        setTimeout(next, reduced ? 0 : gap);
      })();
    });
  }

  /* ---------- observe the DOM ---------- */
  const scan = (root) => {
    if (root.nodeType !== 1) return;
    if (root.matches?.(cfg.selector)) enhance(root);
    root.querySelectorAll?.(cfg.selector).forEach(enhance);
  };
  new MutationObserver((muts) => {
    for (const m of muts) {
      m.addedNodes.forEach(scan);
      m.removedNodes.forEach((n) => { if (n === focused) { focused = null; allCards().forEach((c) => c.classList.remove('fx-dim')); } });
    }
  }).observe(document.documentElement, { childList: true, subtree: true });
  scan(document.body || document.documentElement);

  window.lexFx = { focus, release, createStream, stream, enhance, config: cfg, ease: EASE, duration: DUR };
})();
