// Circle to search: hold Right Alt + Right Ctrl, move the cursor to circle something, then ask Lex about it.
// Env (in ~/.lexai/.env): LEX_CIRCLE=0 turns it off, LEX_CIRCLE_TTL=30 is how long the circle stays on screen (seconds),
// LEX_CIRCLE_SHOW_MS=180 is how long after the screenshot starts before the trail shows (raise it if the dim layer ever appears in the crop).
const cp = require('child_process'), path = require('path'), os = require('os'), fs = require('fs');

module.exports = function (d) {
  const { app, send, getWin, hide, hold, screen, envv } = d;
  if (envv('LEX_CIRCLE') === '0') return;
  const VPY = path.join(os.homedir(), '.lex', 'venv', 'bin', 'python');
  const TTL = Math.max(5, +(envv('LEX_CIRCLE_TTL') || 30));
  const SHOW = Math.max(60, +(envv('LEX_CIRCLE_SHOW_MS') || 180));
  const SHOT = '/tmp/lex_circle_full.png', PTS = '/tmp/lex_circle_pts.json';
  let on = false, tick = null, pts = [], sent = 0, cap = Promise.resolve(), ready = Promise.resolve(), run = 0, fadeT = null, shown = false, lp = null, xok = false;

  const win = () => { const w = getWin(); return w && !w.isDestroyed() ? w : null; };
  // Electron's own cursor point goes stale while Lex isn't the focused window, so the listener reads the real X11 pointer
  const cur = () => {
    const b = screen.getPrimaryDisplay().bounds;
    if (xok) return lp ? [lp[0] - b.x, lp[1] - b.y] : null;
    const p = screen.getCursorScreenPoint();
    return [p.x - b.x, p.y - b.y];
  };

  function poll() {
    const q = cur();
    if (!q) return;
    const l = pts[pts.length - 1];
    if (pts.length < 2500 && (!l || Math.abs(l[0] - q[0]) + Math.abs(l[1] - q[1]) >= 2)) pts.push(q);
    if (shown && pts.length > sent) { send('cpts', pts.slice(sent)); sent = pts.length; }
  }

  function start() {
    if (on) return;
    on = true;
    const id = ++run;
    if (xok) lp = null;
    const c0 = cur();
    pts = c0 ? [c0] : []; sent = 0; shown = false;
    clearTimeout(fadeT);
    hold(0);
    const w = win();
    const wasVisible = !!(w && w.isVisible());
    if (wasVisible) hide();                    // take the shot with no old marks on screen
    const wait = wasVisible ? 60 : 0;
    cap = new Promise(res => setTimeout(() => {
      const s = cp.spawn('scrot', ['-o', SHOT], { stdio: 'ignore' });
      s.on('close', res); s.on('error', res);
    }, wait));
    // show the trail shortly after the screenshot starts, without waiting for the PNG to finish writing
    ready = new Promise(res => setTimeout(() => {
      if (id === run) {
        send('cstart', {});
        const w2 = win();
        if (w2) w2.showInactive();
        shown = true;
        if (pts.length) { send('cpts', pts.slice()); sent = pts.length; }
      }
      res();
    }, wait + SHOW));
    tick = setInterval(poll, 16);
  }

  function stop() {
    if (!on) return;
    on = false;
    clearInterval(tick);
    poll();
    const id = run;
    let a = pts.slice(), x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    if (!a.length) { hold(500); send('cfade', {}); return; }
    a.forEach(p => { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); });
    if (x1 - x0 < 24 && y1 - y0 < 24) {        // barely moved: treat it as a point, select a ring around the cursor
      const c = a[a.length - 1], r = 110;
      a = [];
      for (let i = 0; i < 24; i++) { const t = i / 24 * 2 * Math.PI; a.push([c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)]); }
    }
    Promise.all([cap, ready]).then(() => {
      if (id !== run) return;
      send('cset', a);
      send('cend', {});
      const b = screen.getPrimaryDisplay().bounds;
      try { fs.writeFileSync(PTS, JSON.stringify({ pts: a, w: b.width, h: b.height })); } catch (e) {}
      cp.spawn(VPY, [path.join(__dirname, 'circle_crop.py'), SHOT, PTS], { stdio: 'ignore' }).on('error', () => {});
      hold(TTL * 1000 + 1000);
      clearTimeout(fadeT);
      fadeT = setTimeout(() => send('cfade', {}), TTL * 1000);
    });
  }

  let tries = 0, child = null;
  function listen() {
    child = cp.spawn(VPY, [path.join(__dirname, 'circle_listener.py')], { stdio: ['ignore', 'pipe', 'inherit'] });
    let buf = '';
    child.stdout.on('data', c => {
      buf += c;
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const m = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (m === 'cdown') start();
        else if (m === 'cup') stop();
        else if (m === 'x1') xok = true;
        else if (m[0] === 'p') { const t = m.split(' '); lp = [+t[1], +t[2]]; if (on) poll(); }
      }
    });
    child.on('exit', () => {
      child = null;
      if (on) { on = false; clearInterval(tick); }
      if (++tries < 4) setTimeout(listen, 3000);
    });
    child.on('error', () => {});
  }
  listen();
  app.on('will-quit', () => { if (child) try { child.kill(); } catch (e) {} });
};
