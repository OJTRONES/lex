/* Lex widgets: typed cards Lex can summon. No text is hardcoded: every label comes from the payload.
   event(WS, {action:'show'|'update'|'remove'|'clear', id, type, title, status, state, data, ttl, size, pin, force}) */
(() => {
  const E = (t, c, x) => { const n = document.createElement(t); if (c) n.className = c; if (x != null) n.textContent = String(x); return n; };
  const A = v => (Array.isArray(v) ? v : v == null ? [] : [v]).slice(0, 30);
  const row = (a, b, v, c) => { const r = E('div', 'wr'), l = E('div'); l.append(E('span', null, a == null ? '' : a)); if (b) l.append(E('small', null, b));
    r.append(l); if (v != null && v !== '') r.append(E('span', c || 'v', v)); return r; };
  const pb = p => { if (!isFinite(p)) return null; const b = E('div', 'bar'), i = E('i'); i.style.width = Math.max(0, Math.min(100, p)) + '%'; b.append(i); return b; };
  const bar = m => { const w = E('div'), r = row(m.label, m.sub, m.value != null ? m.value + (m.unit || '') : ''); w.append(r);
    const b = pb(m.pct != null ? +m.pct : m.max ? (+m.value / +m.max) * 100 : parseFloat(m.value)); if (b) w.append(b); return w; };
  const svg = (t, at) => { const n = document.createElementNS('http://www.w3.org/2000/svg', t); for (const k in at) n.setAttribute(k, at[k]); return n; };
  function chart(d) {
    const S = A(d.series).map(s => (Array.isArray(s) ? { values: s } : s)), all = S.flatMap(s => A(s.values).map(Number)).filter(isFinite);
    const w = E('div'); if (!all.length) return [w];
    const lo = Math.min(0, ...all), hi = Math.max(...all) || 1, el = svg('svg', { viewBox: '0 0 300 120', class: 'wch', preserveAspectRatio: 'none' });
    S.forEach((s, k) => { const v = A(s.values).map(Number), n = v.length, y = x => 116 - ((x - lo) / (hi - lo || 1)) * 108;
      if (d.style == 'bar') { const bw = 300 / (n * S.length) * .7; v.forEach((x, i) => el.append(svg('rect', { class: 'f' + (k % 2 + 1), x: (i * S.length + k) * (300 / (n * S.length)) + 2, y: y(x), width: bw, height: 116 - y(x), opacity: .85 }))) }
      else el.append(svg('polyline', { class: 'l' + (k % 2 + 1), fill: 'none', 'stroke-width': 2, points: v.map((x, i) => (n > 1 ? i / (n - 1) * 300 : 150) + ',' + y(x)).join(' ') })) });
    w.append(el); const L = A(d.labels); if (L.length) { const ax = E('div', 'wax'); [L[0], L[L.length - 1]].forEach(t => ax.append(E('span', null, t))); w.append(ax); }
    return [w];
  }
  const imgSrc = s => { s = String(s || ''); return /^(https:\/\/|data:image\/)/.test(s) ? s : s[0] == '/' ? 'file://' + s : ''; };
  const pic = (src, cls) => { const i = document.createElement('img'); i.className = cls || 'wfill'; i.referrerPolicy = 'no-referrer'; i.loading = 'eager'; i.alt = ''; i.src = imgSrc(src); i.onerror = () => { i.style.opacity = '.2'; i.removeAttribute('src'); }; return i; };
  function embed(src, d) {
    let m;
    if ((m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/.exec(src))) return 'http://127.0.0.1:' + (window.LEX_DRAW_PORT || 8671) + '/yt?v=' + m[1] + (d.muted ? '&m=1' : ''); /* served by overlay.js so YouTube gets a real http referrer */
    if ((m = /vimeo\.com\/(?:video\/)?(\d+)/.exec(src))) return 'https://player.vimeo.com/video/' + m[1] + '?autoplay=1&controls=0&title=0&byline=0' + (d.muted ? '&muted=1' : '');
    return src;
  }
  /* media: page/embed URL -> sandboxed iframe; video file URL or local path -> <video>. 16:9 for video, 9:16 for short. */
  function media(d, k) {
    const f = E('div', 'wmf'), raw = String(d.src || ''), cls = 'wmv ' + (k == 'short' ? 'wp' : 'wl'), file = d.file || /\.(mp4|webm|ogv|mov|m4v)(\?|#|$)/i.test(raw);
    if (/^https:\/\//.test(raw) && !file) { const i = document.createElement('iframe'); i.className = cls; i.src = embed(raw, d); i.allow = 'autoplay; encrypted-media; picture-in-picture';
      i.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-presentation'); f.append(i); }
    else if (raw) { const v = document.createElement('video'); v.className = cls; v.src = raw[0] == '/' ? 'file://' + raw : raw; v.autoplay = true; v.loop = !!d.loop; v.muted = !!d.muted; v.playsInline = true; f.append(v); }
    if (d.caption) f.append(E('div', 'wcap', d.caption));
    return [f];
  }
  function image(d) {
    if (!imgSrc(d.src)) return [E('div', 'wsn', d.caption || '')];
    const f = E('div', 'wmf'); f.append(pic(d.src)); if (d.caption) f.append(E('div', 'wcap', d.caption)); return [f];
  }
  function gallery(d) {
    const L = A(d.images || d.items).map(x => (typeof x == 'string' ? { src: x } : x)).filter(x => x && imgSrc(x.src)).slice(0, 6), g = E('div', 'wgal');
    g.style.gridTemplateColumns = 'repeat(' + (L.length == 1 ? 1 : L.length <= 4 ? 2 : 3) + ',1fr)';
    L.forEach(x => { const c = E('div', 'wcell'); c.append(pic(x.src)); if (x.caption) c.append(E('div', 'wcap', x.caption)); g.append(c); });
    return [g];
  }
  function ipod(d) {
    const f = E('div', 'wmf'), i = document.createElement('iframe');
    f.style.cssText = 'width:100%;height:100%'; i.style.cssText = 'width:100%;height:100%;border:0;display:block';
    i.src = 'http://127.0.0.1:' + (window.LEX_DRAW_PORT || 8671) + '/ipod?d=' + encodeURIComponent(JSON.stringify(d || {}));
    i.allow = 'autoplay; encrypted-media'; f.append(i); return [f];
  }
  function libw(d) {
    const f = E('div', 'wmf'), i = document.createElement('iframe');
    f.style.cssText = 'width:100%;height:100%'; i.style.cssText = 'width:100%;height:100%;border:0;display:block';
    i.src = 'http://127.0.0.1:' + (window.LEX_DRAW_PORT || 8671) + '/library?d=' + encodeURIComponent(JSON.stringify(d || {}));
    f.append(i); return [f];
  }
  const R = {
    text: d => A(d.lines || d.text).map(s => E('div', 'wsn', s)),
    list: d => A(d.items).map(i => (typeof i == 'object' ? row(i.title || i.label, i.sub || i.detail, i.value) : row(i))),
    schedule: d => A(d.events || d.items).map(i => row(i.title, i.sub || i.where, i.time, 'v tm')),
    kv: d => A(d.rows || d.details).map(r => row(r.label || r.k, null, r.value != null ? r.value : r.v)),
    stats: d => A(d.metrics || d.items).map(bar),
    search: d => A(d.results || d.items).map(r => { const w = E('div'); w.append(E('div', null, r.title)); if (r.url) w.append(E('div', 'lk', r.url)); if (r.snippet) w.append(E('div', 'wsn', r.snippet)); return w; }),
    chart,
    weather: d => { const o = [], t = E('div', 'wbig', (d.temp != null ? d.temp : '') + (d.unit || '')); o.push(t);
      if (d.condition || d.place) o.push(E('div', 'wsub', [d.condition, d.place].filter(Boolean).join(' · ')));
      A(d.details).forEach(r => o.push(row(r.label, null, r.value)));
      const f = A(d.forecast); if (f.length) { const g = E('div', 'wf'); f.slice(0, 7).forEach(x => { const c = E('div'); c.append(E('small', null, x.day || x.d || x.label), E('span', null, x.temp != null ? x.temp : x.t)); if (x.condition) c.append(E('small', null, x.condition)); g.append(c); }); o.push(g); }
      return o; },
    metric: d => { const o = E('div', 'wmet'); o.append(E('div', 'wsub', d.label || ''), E('div', 'wbig', (d.value != null ? d.value : '') + (d.unit || '')));
      const b = pb(d.pct != null ? +d.pct : parseFloat(d.value)); if (b) o.append(b); return [o]; },
    spark: d => [row(d.label, null, d.delta)].concat(chart({ series: [{ values: d.values }], labels: d.labels })),
    news: d => A(d.items).map(i => { const w = E('div', 'wnews'), t = E('div'); t.append(E('div', 'wh2', i.title)); if (i.takeaway || i.sub) t.append(E('div', 'wk', i.takeaway || i.sub));
      if (imgSrc(i.image)) w.append(pic(i.image, 'wsm')); w.append(t); return w; }),
    article: d => { const o = []; if (imgSrc(d.image)) { const t = E('div', 'wthumb'); t.append(pic(d.image, '')); o.push(t); } o.push(E('div', 'wh', d.heading || d.title || '')); if (A(d.bullets).length) { const u = E('ul', 'wul'); A(d.bullets).forEach(b => u.append(E('li', null, b))); o.push(u); }
      if (d.source) o.push(E('div', 'wsn', d.source)); return o; },
    table: d => { const t = E('table', 'wt'), h = E('tr'); A(d.cols).forEach(c => h.append(E('th', null, c))); t.append(h);
      A(d.rows).forEach(r => { const q = E('tr'); A(r).forEach(c => q.append(E('td', null, c))); t.append(q); }); return [t]; },
    music: ipod, library: libw, video: d => media(d, 'video'), short: d => media(d, 'short'), image, gallery,
    agent: d => { const o = A(d.lines).slice(-6).map(l => E('div', 'wag' + (/^\[cite\]/i.test(l) ? ' c' : ''), l)); const b = pb(+d.progress); if (b) o.push(b); return o; }
  };
  const WID = { music: 250, library: 330, metric: 150, spark: 240, agent: 250, text: 260, weather: 270, stats: 280, schedule: 280, list: 280, kv: 260, news: 320, article: 340, table: 340, search: 360, chart: 340, video: 430, short: 210, image: 320, gallery: 340 }, ASP = { music: '3/5', library: '3/4', video: '16/9', short: '9/16' };
  const generic = d => { if (Array.isArray(d)) return d.map(x => (typeof x == 'object' ? row(x.title || x.label || x.name, x.sub, x.value) : row(x)));
    if (d && typeof d == 'object') return Object.entries(d).slice(0, 30).map(([k, v]) => row(k, null, typeof v == 'object' ? JSON.stringify(v) : v)); return [E('div', 'wsn', d)]; };
  const merge = (o, n) => { const r = Object.assign({}, o, n); if (n.append != null) { r.lines = A(o.lines).concat(A(n.append)).slice(-8); delete r.append; } return r; };

  const live = new Map();
  function remove(WS, id, q) { const w = live.get(id); if (w) { clearTimeout(w.t); w.h.close(q); } }
  /* lower media volume while Lex speaks: LexWidgets.duck(true) / duck(false) */
  const duck = on => { document.querySelectorAll('#lxws video').forEach(v => { v.volume = on ? 0.25 : 1; });
    document.querySelectorAll('#lxws iframe').forEach(f => { try { f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'setVolume', args: [on ? 25 : 100] }), '*'); } catch (e) {} }); };
  let rt = 0;
  function report() {
    clearTimeout(rt);
    rt = setTimeout(() => { try { const l = [...live].map(([id, w]) => ({ id, type: w.type || '', title: w.title || '', pinned: !!w.h.isPinned() }));
      fetch('http://127.0.0.1:' + (window.LEX_DRAW_PORT || 8671) + '/widgets/state', { method: 'POST', mode: 'no-cors', body: JSON.stringify(l) }).catch(() => {}); } catch (e) {} }, 120);
  }
  window.LexWidgets = {
    duck,
    event(WS, ev) {
      if (ev.action == 'control') return window.LexWidgets.control(ev);
      const a = ev.action || 'show', s = ev.type == 'image' && ev.data && a != 'remove' && a != 'clear' ? imgSrc(ev.data.src) : '';
      if (ev.type == 'gallery' && ev.data) { const n = A(ev.data.images || ev.data.items).length; return window.LexWidgets.core(WS, ev, { width: n <= 1 ? 300 : n <= 4 ? 340 : 400 }); }
      if (!s) return window.LexWidgets.core(WS, ev, {});
      const i = new Image(); let done = 0; i.referrerPolicy = 'no-referrer';
      const fin = r => { if (done) return; done = 1; clearTimeout(t); window.LexWidgets.core(WS, ev, r ? { aspect: r >= 1 ? Math.min(r, 2.4).toFixed(3) + '/1' : '1/' + (1 / Math.max(r, 0.45)).toFixed(3), width: r >= 1 ? 340 : 240 } : {}); };
      const t = setTimeout(() => fin(0), 8000);
      i.onload = () => fin(i.naturalWidth && i.naturalHeight ? i.naturalWidth / i.naturalHeight : 1.5); i.onerror = () => fin(0); i.src = s;
    },
    report,
    control(ev) { /* LexWidgets_control */
      const fr = [...document.querySelectorAll('#lxws iframe')].find(f => /\/ipod\?/.test(f.src));
      if (fr) { fr.contentWindow.postMessage(JSON.stringify({ func: 'ipod', cmd: String(ev.cmd || '').toLowerCase() }), '*'); return; }
      const id = String(ev.id || 'lex-music'), vs = [...document.querySelectorAll('#lxws video')];
      const v = vs.find(x => x.dataset.lexid == id) || (vs.length == 1 ? vs[0] : null);
      if (!v) return;
      const c = String(ev.cmd || '').toLowerCase(), n = +ev.seconds, play = () => { const p = v.play(); if (p && p.catch) p.catch(() => {}); };
      if (c == 'pause') v.pause();
      else if (c == 'play') play();
      else if (c == 'toggle') { if (v.paused) play(); else v.pause(); }
      else if (c == 'seek') { const end = isFinite(v.duration) ? v.duration - 0.5 : 1e9; v.currentTime = Math.max(0, Math.min(end, v.currentTime + (n || 0))); }
      else if (c == 'goto') v.currentTime = Math.max(0, n || 0);
      else if (c == 'restart') { v.currentTime = 0; play(); }
      else if (c == 'volume') v.volume = Math.max(0, Math.min(1, +ev.level));
      else if (c == 'mute') v.muted = true;
      else if (c == 'unmute') v.muted = false;
    },
    core(WS, ev, X = {}) {
      const a = ev.action || 'show';
      if (a == 'clear') { let n = 0; [...live].forEach(([id, w]) => { if (ev.force || !w.h.isPinned()) { remove(WS, id, true); n++; } }); if (n && WS.sfx) WS.sfx.clear(); return; }
      const id = String(ev.id || ev.type || 'widget');
      if (a == 'remove') return remove(WS, id);
      let w = live.get(id);
      if (!w) { const h = WS.open({ id, title: ev.title || '', status: ev.status || '', state: ev.state || 'live', fit: true, size: ev.size, width: X.width || WID[ev.type] || 280, aspect: X.aspect || ASP[ev.type], pin: !!ev.pin, onClose: () => { live.delete(id); report(); } }); w = { h, t: 0, d: null, type: ev.type }; live.set(id, w); }
      else { clearTimeout(w.t); if (WS.sfx) WS.sfx.update(); if (ev.size) w.h.size(ev.size); if (ev.type) w.type = ev.type; }
      const h = w.h; if (ev.title != null) { h.title(ev.title); w.title = ev.title; } if (ev.status != null || ev.state) h.status(ev.state || 'live', ev.status);
      if (ev.data !== undefined || !w.drawn) {
        let d = ev.data == null ? {} : ev.data; if (a == 'update' && w.d && d && typeof d == 'object' && !Array.isArray(d)) d = merge(w.d, d); w.d = d;
        let n; try { n = (R[w.type] || generic)(d); } catch (e) { n = generic(d); } h.set((n.flat ? n.flat() : n).filter(Boolean)); w.drawn = 1; try { (n.flat ? n.flat() : [n]).forEach(e => { if (e && e.querySelectorAll) (e.tagName == 'VIDEO' ? [e] : [...e.querySelectorAll('video')]).forEach(v => { v.dataset.lexid = id; }); }); } catch (e) {}
      }
      if (+ev.ttl > 0) w.t = setTimeout(() => remove(WS, id), ev.ttl * 1000);
      report();
    }
  };
})();
