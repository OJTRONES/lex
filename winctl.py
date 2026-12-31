#!/usr/bin/env python3
"""
Lex window controller.

Moves, snaps, minimizes, restores, maximizes, closes and plays with the real
desktop windows (X11 / EWMH). Smooth easing animation, per-window memory,
saved layouts, party mode. Local HTTP API on 127.0.0.1:LEX_WIN_PORT.

Everything tunable lives in ~/.lexai/.env (LEX_WIN_*), nothing is hardcoded.
"""
import json
import math
import os
import queue
import random
import re
import struct
import subprocess
import sys
import threading
import time
import traceback
import wave
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from Xlib import X, display, error, protocol, Xatom

# ---------------------------------------------------------------- settings

_ENV = {}
for _path in ('~/.hermes/.env', '~/.lexai/.env'):      # later file wins
    try:
        for _l in open(os.path.expanduser(_path)):
            _l = _l.strip()
            if not _l or _l.startswith('#') or '=' not in _l:
                continue
            _k, _v = _l.split('=', 1)
            _k = _k.strip()
            if _k.startswith('export '):
                _k = _k[7:].strip()
            _ENV[_k] = _v.strip().strip('"').strip("'")
    except OSError:
        pass


def cfg(key, default):
    return _ENV.get(key, os.environ.get(key, default))


def cfgf(key, default):
    try:
        return float(cfg(key, default))
    except ValueError:
        return float(default)


PORT = int(cfgf('LEX_WIN_PORT', 8672))
FPS = max(15.0, min(120.0, cfgf('LEX_WIN_FPS', 60)))
SPEED = max(0.2, cfgf('LEX_WIN_SPEED', 1.0))          # >1 = faster animations
GAP = int(cfgf('LEX_WIN_GAP', 8))                      # gap between tiled windows
SOUND = cfg('LEX_WIN_SOUND', '1') not in ('0', 'false', 'off', 'no')
DEFAULT_STYLE = cfg('LEX_WIN_STYLE', 'glide')
PARTY_SECS = cfgf('LEX_WIN_PARTY_SECS', 7)
PARTY_MAX = int(cfgf('LEX_WIN_PARTY_MAX', 6))
DODGE_PEEK = int(cfgf('LEX_WIN_DODGE_PEEK', 80))
ANIM_RESIZE = cfg('LEX_WIN_ANIM_RESIZE', '0') in ('1', 'true', 'on', 'yes')
ORB_SETTING = cfg('LEX_WIN_ORB', 'auto')               # "auto" or "x,y" (screen px)
LEX_DIR = os.path.expanduser('~/.lex')
LAYOUT_FILE = os.path.join(LEX_DIR, 'layouts.json')
SFX_DIR = os.path.join(LEX_DIR, 'sfx')


def log(*a):
    print(time.strftime('%H:%M:%S'), *a, file=sys.stderr, flush=True)


# ---------------------------------------------------------------- easing

def out_cubic(t):
    return 1 - (1 - t) ** 3


def in_out_cubic(t):
    return 4 * t ** 3 if t < 0.5 else 1 - ((-2 * t + 2) ** 3) / 2


def in_out_sine(t):
    return -(math.cos(math.pi * t) - 1) / 2


def out_back(t, s=1.15):
    t -= 1
    return 1 + (s + 1) * t ** 3 + s * t ** 2


def spring(t):
    if t >= 1:
        return 1.0
    return 1 - math.exp(-6 * t) * math.cos(8 * t)


STYLES = {
    'glide': (0.55, in_out_cubic),
    'snappy': (0.30, out_back),
    'bouncy': (0.70, spring),
    'lazy': (0.95, in_out_sine),
    'instant': (0.0, None),
}

# ---------------------------------------------------------------- sound


def _write_wav(path, samples, sr=22050):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(sr)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s)) * 32000)) for s in samples))


def make_sfx():
    if not SOUND:
        return
    os.makedirs(SFX_DIR, exist_ok=True)
    sr = 22050
    p = os.path.join(SFX_DIR, 'whoosh.wav')
    if not os.path.exists(p):
        n = int(sr * 0.28)
        y = 0.0
        out = []
        rnd = random.Random(7)
        for i in range(n):
            t = i / n
            a = 0.02 + 0.45 * math.sin(math.pi * t) ** 1.5
            y += a * (rnd.uniform(-1, 1) - y)
            out.append(y * 1.6 * math.sin(math.pi * t) ** 1.2)
        _write_wav(p, out, sr)
    p = os.path.join(SFX_DIR, 'tick.wav')
    if not os.path.exists(p):
        n = int(sr * 0.07)
        _write_wav(p, [0.5 * math.sin(2 * math.pi * 1700 * i / sr) * math.exp(-i / sr * 60) for i in range(n)], sr)
    p = os.path.join(SFX_DIR, 'thump.wav')
    if not os.path.exists(p):
        n = int(sr * 0.14)
        _write_wav(p, [0.8 * math.sin(2 * math.pi * 140 * i / sr) * math.exp(-i / sr * 26) for i in range(n)], sr)
    p = os.path.join(SFX_DIR, 'chime.wav')
    if not os.path.exists(p):
        notes = [523.25, 659.25, 783.99, 1046.5]
        n = int(sr * 0.6)
        out = [0.0] * n
        for k, f in enumerate(notes):
            st = int(k * 0.09 * sr)
            for i in range(n - st):
                out[st + i] += 0.28 * math.sin(2 * math.pi * f * i / sr) * math.exp(-i / sr * 7)
        _write_wav(p, out, sr)


_PLAYER = None
_last_play = {}


def play(name):
    global _PLAYER
    if not SOUND:
        return
    now = time.monotonic()
    if now - _last_play.get(name, 0) < 0.12:
        return
    _last_play[name] = now
    if _PLAYER is None:
        for c in (['paplay'], ['pw-play'], ['aplay', '-q']):
            if any(os.access(os.path.join(d, c[0]), os.X_OK) for d in os.environ.get('PATH', '').split(':')):
                _PLAYER = c
                break
        else:
            _PLAYER = False
    if not _PLAYER:
        return
    path = os.path.join(SFX_DIR, name + '.wav')
    if os.path.exists(path):
        try:
            subprocess.Popen(_PLAYER + [path], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        except OSError:
            pass


# ---------------------------------------------------------------- regions

REGIONS = {
    'left': (0, 0, .5, 1), 'right': (.5, 0, .5, 1),
    'top': (0, 0, 1, .5), 'bottom': (0, .5, 1, .5),
    'top-left': (0, 0, .5, .5), 'top-right': (.5, 0, .5, .5),
    'bottom-left': (0, .5, .5, .5), 'bottom-right': (.5, .5, .5, .5),
    'center': (.15, .1, .7, .8), 'full': (0, 0, 1, 1),
    'left-third': (0, 0, 1 / 3, 1), 'middle-third': (1 / 3, 0, 1 / 3, 1),
    'right-third': (2 / 3, 0, 1 / 3, 1),
    'left-two-thirds': (0, 0, 2 / 3, 1), 'right-two-thirds': (1 / 3, 0, 2 / 3, 1),
}


def norm_region(s):
    return re.sub(r'[\s_]+', '-', str(s).strip().lower())


# ---------------------------------------------------------------- X helpers


class Item:
    def __init__(self, gen, cmd):
        self.gen = gen
        self.cmd = cmd
        self.ev = threading.Event()
        self.result = None

    def reply(self, res):
        if self.result is None:
            self.result = res
            self.ev.set()


class WM:
    def __init__(self):
        self.d = display.Display()
        self.root = self.d.screen().root
        self.A = {}
        self.lex_pid = None
        self.gen = 0            # bumped by every command
        self.stop_gen = 0       # bumped by an explicit stop
        self.glock = threading.Lock()
        self.mem = {}           # wid -> list of previous client rects
        self.q = queue.Queue()
        self.catch = error.CatchError(error.BadWindow, error.BadMatch, error.BadValue)

    # ---- atoms / properties
    def a(self, name):
        if name not in self.A:
            self.A[name] = self.d.intern_atom(name)
        return self.A[name]

    def prop(self, win, name, ptype=X.AnyPropertyType):
        try:
            r = win.get_full_property(self.a(name), ptype)
        except (error.BadWindow, error.BadAtom):
            return None
        return r.value if r is not None else None

    def send(self, win, mtype, data, mask=None):
        ev = protocol.event.ClientMessage(window=win, client_type=self.a(mtype), data=(32, (list(data) + [0] * 5)[:5]))
        self.root.send_event(ev, event_mask=mask or (X.SubstructureRedirectMask | X.SubstructureNotifyMask))

    # ---- screen
    def work_area(self):
        v = self.prop(self.root, '_NET_WORKAREA')
        if v is not None and len(v) >= 4:
            return int(v[0]), int(v[1]), int(v[2]), int(v[3])
        g = self.root.get_geometry()
        return 0, 0, g.width, g.height

    def orb_point(self):
        wx, wy, ww, wh = self.work_area()
        if ORB_SETTING and ORB_SETTING != 'auto':
            try:
                x, y = [float(t) for t in ORB_SETTING.split(',')]
                return x, y
            except ValueError:
                pass
        return wx + ww / 2, wy + 70

    # ---- windows
    def active_id(self):
        v = self.prop(self.root, '_NET_ACTIVE_WINDOW')
        return int(v[0]) if v is not None and len(v) else 0

    def info(self, wid):
        win = self.d.create_resource_object('window', wid)
        try:
            types = self.prop(win, '_NET_WM_WINDOW_TYPE') or []
            tn = [self.d.get_atom_name(t) for t in types]
            if any(t in tn for t in ('_NET_WM_WINDOW_TYPE_DOCK', '_NET_WM_WINDOW_TYPE_DESKTOP',
                                     '_NET_WM_WINDOW_TYPE_SPLASH', '_NET_WM_WINDOW_TYPE_MENU',
                                     '_NET_WM_WINDOW_TYPE_TOOLTIP', '_NET_WM_WINDOW_TYPE_NOTIFICATION')):
                return None
            pid = self.prop(win, '_NET_WM_PID')
            pid = int(pid[0]) if pid is not None and len(pid) else 0
            if self.lex_pid and pid == self.lex_pid:
                return None
            st = [self.d.get_atom_name(s) for s in (self.prop(win, '_NET_WM_STATE') or [])]
            if '_NET_WM_STATE_SKIP_TASKBAR' in st:
                return None
            deskp = self.prop(self.root, '_NET_CURRENT_DESKTOP')
            wd = self.prop(win, '_NET_WM_DESKTOP')
            if deskp is not None and wd is not None and len(wd) and int(wd[0]) not in (int(deskp[0]), 0xFFFFFFFF):
                return None
            title = self.prop(win, '_NET_WM_NAME')
            title = bytes(title).decode('utf8', 'replace') if title is not None else (win.get_wm_name() or '')
            cls = win.get_wm_class() or ('', '')
            fe = self.prop(win, '_NET_FRAME_EXTENTS')
            l, r, t, b = [int(x) for x in fe] if fe is not None and len(fe) >= 4 else (0, 0, 0, 0)
            geo = win.get_geometry()
            pos = self.root.translate_coords(win, 0, 0)
            hidden = '_NET_WM_STATE_HIDDEN' in st
            state = 'minimized' if hidden else ('fullscreen' if '_NET_WM_STATE_FULLSCREEN' in st else
                    ('maximized' if '_NET_WM_STATE_MAXIMIZED_VERT' in st and '_NET_WM_STATE_MAXIMIZED_HORZ' in st else 'normal'))
            return {
                'id': wid, 'title': title, 'app': (cls[1] or cls[0] or '').strip(), 'instance': cls[0],
                'x': pos.x - l, 'y': pos.y - t, 'w': geo.width, 'h': geo.height,
                'ext': (l, r, t, b), 'state': state, 'pid': pid,
                'focused': wid == self.active_id(),
            }
        except (error.BadWindow, error.BadAtom, error.XError):
            return None

    def windows(self):
        ids = self.prop(self.root, '_NET_CLIENT_LIST') or []
        out = []
        for wid in ids:
            i = self.info(int(wid))
            if i:
                out.append(i)
        return out

    def resolve(self, wins, target):
        if target is None or target == '' or target == 'all':
            return list(wins)
        if isinstance(target, (list, tuple)):
            seen, out = set(), []
            for t in target:
                for w in self.resolve(wins, t):
                    if w['id'] not in seen:
                        seen.add(w['id'])
                        out.append(w)
            return out
        if isinstance(target, str) and target.lower() in ('focused', 'active', 'current'):
            return [w for w in wins if w['focused']]
        if isinstance(target, (int, float)) or (isinstance(target, str) and re.fullmatch(r'(0x[0-9a-fA-F]+|\d+)', target.strip())):
            n = int(str(target).strip(), 0)
            return [w for w in wins if w['id'] == n]
        s = str(target).strip().lower()
        exact = [w for w in wins if s in (w['app'].lower(), w['instance'].lower())]
        if exact:
            return exact
        return [w for w in wins if s in w['app'].lower() or s in w['title'].lower()]

    # ---- raw actions (x/y = frame top-left, w/h = client size)
    def configure(self, win, x=None, y=None, w=None, h=None):
        kw = {}
        if x is not None:
            kw['x'] = int(round(x))
        if y is not None:
            kw['y'] = int(round(y))
        if w is not None:
            kw['width'] = max(80, int(round(w)))
        if h is not None:
            kw['height'] = max(60, int(round(h)))
        win.configure(onerror=self.catch, **kw)

    def wobj(self, wid):
        return self.d.create_resource_object('window', wid)

    def set_state(self, wid, add, *names):
        n = [self.a(x) for x in names] + [0, 0]
        self.send(self.wobj(wid), '_NET_WM_STATE', [1 if add else 0, n[0], n[1], 1, 0])

    def unmax(self, w):
        if w['state'] in ('maximized', 'fullscreen'):
            self.set_state(w['id'], False, '_NET_WM_STATE_FULLSCREEN')
            self.set_state(w['id'], False, '_NET_WM_STATE_MAXIMIZED_VERT', '_NET_WM_STATE_MAXIMIZED_HORZ')
            self.d.sync()
            time.sleep(0.1)
            return self.info(w['id']) or w
        return w

    def iconify(self, wid):
        self.send(self.wobj(wid), 'WM_CHANGE_STATE', [3])
        self.d.sync()

    def activate(self, wid):
        self.send(self.wobj(wid), '_NET_ACTIVE_WINDOW', [2, 0, 0])
        self.d.sync()

    def close_win(self, wid):
        self.send(self.wobj(wid), '_NET_CLOSE_WINDOW', [0, 2])
        self.d.sync()

    # ---- rect helpers
    @staticmethod
    def rect(w):
        return (w['x'], w['y'], w['w'], w['h'])

    def region_rect(self, w, region):
        """Rect (frame x/y, client w/h) so the window's OUTER frame fills the region (fractions of work area)."""
        wx, wy, ww, wh = self.work_area()
        fx, fy, fw, fh = region
        l, r, t, b = w['ext']
        ox = wx + fx * ww + GAP / 2
        oy = wy + fy * wh + GAP / 2
        ow = fw * ww - GAP
        oh = fh * wh - GAP
        return (ox, oy, ow - l - r, oh - t - b)

    def remember(self, w):
        st = self.mem.setdefault(w['id'], [])
        if w['state'] == 'minimized':
            return
        if not st or st[-1] != self.rect(w):
            st.append(self.rect(w))
            del st[:-6]

    # ---- animation core
    def _ease(self, style):
        dur, fn = STYLES.get(style or DEFAULT_STYLE, STYLES['glide'])
        return dur / SPEED, fn

    def run_loop(self, gen, stop_gen, dur, frame_fn, final_fn):
        """Time-based loop. frame_fn(t01) draws a frame. final_fn() applies the end state.
        Stops in place on explicit stop; jumps to the end when superseded by a new command."""
        if dur <= 0:
            final_fn()
            self.d.sync()
            return True
        frame = 1.0 / FPS
        t0 = time.monotonic()
        while True:
            if self.stop_gen != stop_gen:
                return False
            if self.gen != gen:
                final_fn()
                self.d.sync()
                return True
            t = (time.monotonic() - t0) / dur
            if t >= 1:
                break
            frame_fn(t)
            self.d.sync()
            spent = time.monotonic() - t0 - t * dur
            time.sleep(max(0.0, frame - spent))
        final_fn()
        self.d.sync()
        return True

    def animate(self, tracks, style, gen, stop_gen, after=None):
        """tracks: list of (wid, r0, r1) client rects. Resizes are applied up front unless LEX_WIN_ANIM_RESIZE=1."""
        dur, fn = self._ease(style)
        if not tracks:
            return True
        objs = {t[0]: self.wobj(t[0]) for t in tracks}
        sized = []
        for wid, r0, r1 in tracks:
            if ANIM_RESIZE:
                sized.append((wid, r0, r1))
                continue
            if abs(r0[2] - r1[2]) > 1 or abs(r0[3] - r1[3]) > 1:
                self.configure(objs[wid], w=r1[2], h=r1[3])
            sized.append((wid, (r0[0], r0[1], r1[2], r1[3]), r1))
        if fn is None:
            dur = 0

        def frame_fn(t):
            k = fn(t)
            for wid, a, b in sized:
                kw = {'x': a[0] + (b[0] - a[0]) * k, 'y': a[1] + (b[1] - a[1]) * k}
                if ANIM_RESIZE:
                    kw['w'] = a[2] + (b[2] - a[2]) * k
                    kw['h'] = a[3] + (b[3] - a[3]) * k
                self.configure(objs[wid], **kw)

        def final_fn():
            for wid, a, b in sized:
                self.configure(objs[wid], x=b[0], y=b[1], w=b[2], h=b[3])

        ok = self.run_loop(gen, stop_gen, dur, frame_fn, final_fn)
        if ok and after:
            for f in after:
                f()
        return ok


# ---------------------------------------------------------------- command handling

class Lex:
    def __init__(self):
        self.wm = WM()

    # ---- plan helpers; each returns (tracks, after_callables)
    def plan_move(self, w, rect):
        self.wm.remember(w)
        return [(w['id'], self.wm.rect(w), rect)], []

    def plan_minimize(self, w):
        wm = self.wm
        if w['state'] == 'minimized':
            return [], []
        w = wm.unmax(w)
        wm.remember(w)
        ox, oy = wm.orb_point()
        r0 = wm.rect(w)
        l, r_, t, b = w['ext']
        r_orb = (ox - (r0[2] + l + r_) / 2, oy - (r0[3] + t + b) / 2, r0[2], r0[3])
        wid = w['id']

        def hide():
            wm.iconify(wid)
            time.sleep(0.06)
            wm.configure(wm.wobj(wid), x=r0[0], y=r0[1])   # taskbar restore lands at the old spot
            wm.d.sync()
        return [(wid, r0, r_orb)], [hide]

    def do_restore(self, w, gen, stop_gen, style):
        wm = self.wm
        wid = w['id']
        stack = wm.mem.get(wid) or []
        r1 = stack[-1] if stack else wm.rect(w)
        ox, oy = wm.orb_point()
        l, r_, t, b = w['ext']
        r_orb = (ox - (r1[2] + l + r_) / 2, oy - (r1[3] + t + b) / 2, r1[2], r1[3])
        wm.configure(wm.wobj(wid), x=r_orb[0], y=r_orb[1], w=r1[2], h=r1[3])
        wm.activate(wid)
        time.sleep(0.09)
        play('whoosh')
        return wm.animate([(wid, r_orb, r1)], style, gen, stop_gen)

    def target_rect(self, w, spec):
        wm = self.wm
        if isinstance(spec, str):
            key = norm_region(spec)
            if key not in REGIONS:
                raise ValueError('unknown region %r; use one of %s' % (spec, ', '.join(sorted(REGIONS))))
            return wm.region_rect(w, REGIONS[key])
        if isinstance(spec, dict):
            if 'px' in spec:
                p = spec['px']
                return (p.get('x', w['x']), p.get('y', w['y']), p.get('w', w['w']), p.get('h', w['h']))
            wx, wy, ww, wh = wm.work_area()
            fx, fy = spec.get('x', 0), spec.get('y', 0)
            fw, fh = spec.get('w', 1), spec.get('h', 1)
            return wm.region_rect(w, (fx, fy, fw, fh))
        raise ValueError('bad "to"')

    # ---- main dispatcher (runs on the worker thread)
    def handle(self, it):
        wm = self.wm
        cmd = it.cmd
        act = str(cmd.get('action', '')).lower().replace('-', '_')
        style = cmd.get('style')
        gen, sg = it.gen, wm.stop_gen

        if act in ('list', 'windows'):
            ws = wm.windows()
            it.reply({'ok': True, 'screen': list(wm.work_area()), 'windows': [
                {k: w[k] for k in ('id', 'title', 'app', 'state', 'x', 'y', 'w', 'h', 'focused')} for w in ws]})
            return
        if act == 'layout_list':
            it.reply({'ok': True, 'layouts': sorted(self.load_layouts().keys())})
            return

        wins = wm.windows()

        if act in ('move', 'snap', 'place', 'resize'):
            targets = wm.resolve(wins, cmd.get('target', 'focused'))
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window', 'hint': 'call list and use an id'})
            tracks, names = [], []
            for w in targets:
                w = wm.unmax(w)
                if 'to' in cmd:
                    r1 = self.target_rect(w, cmd['to'])
                elif 'by' in cmd:
                    r1 = (w['x'] + cmd['by'].get('dx', 0), w['y'] + cmd['by'].get('dy', 0), w['w'], w['h'])
                else:
                    return it.reply({'ok': False, 'error': 'give "to" (region) or "by" {dx,dy}'})
                t, _ = self.plan_move(w, r1)
                tracks += t
                names.append(w['title'])
            it.reply({'ok': True, 'moved': names})
            play('whoosh')
            if wm.animate(tracks, style, gen, sg):
                play('thump')
            if cmd.get('focus', True):
                wm.activate(targets[0]['id'])
            return

        if act == 'batch':
            tracks, afters, names, restores = [], [], [], []
            for step in cmd.get('steps', []):
                targets = wm.resolve(wins, step.get('target'))
                a = str(step.get('action', 'move')).lower()
                for w in targets:
                    if a in ('minimize', 'hide'):
                        t, af = self.plan_minimize(w)
                        tracks += t
                        afters += af
                    elif a == 'restore':
                        restores.append(w)
                    elif a in ('maximize',):
                        wm.set_state(w['id'], True, '_NET_WM_STATE_MAXIMIZED_VERT', '_NET_WM_STATE_MAXIMIZED_HORZ')
                    else:
                        w = wm.unmax(w)
                        t, _ = self.plan_move(w, self.target_rect(w, step.get('to')))
                        tracks += t
                    names.append('%s: %s' % (a, w['title']))
            it.reply({'ok': True, 'steps': names})
            play('whoosh')
            for w in restores:
                self.do_restore(w, gen, sg, style)
            if wm.animate(tracks, style, gen, sg, after=afters):
                play('thump')
            return

        if act in ('minimize', 'hide'):
            targets = wm.resolve(wins, cmd.get('target', 'focused'))
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window'})
            tracks, afters = [], []
            for w in targets:
                t, af = self.plan_minimize(w)
                tracks += t
                afters += af
            it.reply({'ok': True, 'minimized': [w['title'] for w in targets]})
            play('whoosh')
            wm.animate(tracks, style or 'snappy', gen, sg, after=afters)
            return

        if act in ('restore', 'show', 'unminimize'):
            targets = wm.resolve(wins, cmd.get('target', 'all'))
            targets = [w for w in targets if w['state'] == 'minimized'] if cmd.get('target') in (None, '', 'all') else targets
            if not targets:
                return it.reply({'ok': False, 'error': 'nothing to restore'})
            it.reply({'ok': True, 'restored': [w['title'] for w in targets]})
            for w in targets:
                if w['state'] == 'minimized':
                    self.do_restore(w, gen, sg, style or 'bouncy')
                else:
                    wm.activate(w['id'])
            return

        if act in ('maximize', 'unmaximize', 'fullscreen'):
            targets = wm.resolve(wins, cmd.get('target', 'focused'))
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window'})
            for w in targets:
                if act == 'maximize':
                    wm.remember(w)
                    wm.set_state(w['id'], True, '_NET_WM_STATE_MAXIMIZED_VERT', '_NET_WM_STATE_MAXIMIZED_HORZ')
                elif act == 'fullscreen':
                    wm.set_state(w['id'], True, '_NET_WM_STATE_FULLSCREEN')
                else:
                    wm.unmax(w)
            wm.d.sync()
            play('thump')
            return it.reply({'ok': True, act: [w['title'] for w in targets]})

        if act == 'focus':
            targets = wm.resolve(wins, cmd.get('target'))
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window'})
            wm.activate(targets[0]['id'])
            return it.reply({'ok': True, 'focused': targets[0]['title']})

        if act == 'close':
            targets = wm.resolve(wins, cmd.get('target'))
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window'})
            if not cmd.get('confirm'):
                return it.reply({'ok': False, 'needs_confirm': True,
                                 'would_close': [w['title'] for w in targets],
                                 'hint': 'ask the user out loud first; if they agree call again with confirm true'})
            for w in targets:
                wm.close_win(w['id'])
            return it.reply({'ok': True, 'closed': [w['title'] for w in targets]})

        if act in ('put_back', 'undo', 'back'):
            targets = wm.resolve(wins, cmd.get('target', 'all'))
            tracks = []
            for w in targets:
                st = wm.mem.get(w['id'])
                if st and w['state'] != 'minimized':
                    prev = st.pop()
                    if prev == wm.rect(w) and st:
                        prev = st.pop()
                    tracks.append((w['id'], wm.rect(w), prev))
            if not tracks:
                return it.reply({'ok': False, 'error': 'nothing to put back'})
            it.reply({'ok': True, 'put_back': len(tracks)})
            play('whoosh')
            wm.animate(tracks, style or 'bouncy', gen, sg)
            return

        if act == 'shake':
            targets = wm.resolve(wins, cmd.get('target', 'focused'))
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window'})
            targets = [self.wm.unmax(w) for w in targets if w['state'] != 'minimized']
            it.reply({'ok': True, 'shook': [w['title'] for w in targets]})
            amp = float(cmd.get('amount', 18))
            dur = 0.55 / SPEED
            objs = [(w, wm.wobj(w['id'])) for w in targets]
            play('tick')

            def fr(t):
                off = amp * math.exp(-4 * t) * math.sin(2 * math.pi * 5 * t)
                for w, o in objs:
                    wm.configure(o, x=w['x'] + off)

            def fin():
                for w, o in objs:
                    wm.configure(o, x=w['x'], y=w['y'])
            wm.run_loop(gen, sg, dur, fr, fin)
            return

        if act == 'dodge':
            targets = wm.resolve(wins, cmd.get('target', 'focused'))
            targets = [w for w in targets if w['state'] != 'minimized']
            if not targets:
                return it.reply({'ok': False, 'error': 'no matching window'})
            wx, wy, ww, wh = wm.work_area()
            tracks = []
            for w in targets:
                w = wm.unmax(w)
                wm.remember(w)
                l, r_, t, b = w['ext']
                W, H = w['w'] + l + r_, w['h'] + t + b
                cx, cy = w['x'] + W / 2, w['y'] + H / 2
                dists = {'l': cx - wx, 'r': wx + ww - cx, 't': cy - wy, 'b': wy + wh - cy}
                side = cmd.get('side') and str(cmd['side'])[0].lower() or min(dists, key=dists.get)
                x, y = w['x'], w['y']
                if side == 'l':
                    x = wx - W + DODGE_PEEK
                elif side == 'r':
                    x = wx + ww - DODGE_PEEK
                elif side == 't':
                    y = wy - H + DODGE_PEEK
                else:
                    y = wy + wh - DODGE_PEEK
                tracks.append((w['id'], wm.rect(w), (x, y, w['w'], w['h'])))
            it.reply({'ok': True, 'dodged': [w['title'] for w in targets]})
            play('whoosh')
            wm.animate(tracks, style or 'snappy', gen, sg)
            return

        if act in ('arrange', 'tile', 'cascade', 'fan'):
            mode = str(cmd.get('mode', act if act != 'arrange' else 'tile')).lower()
            targets = wm.resolve(wins, cmd.get('target', 'all'))
            targets = [w for w in targets if w['state'] != 'minimized']
            if not targets:
                return it.reply({'ok': False, 'error': 'no windows to arrange'})
            wx, wy, ww, wh = wm.work_area()
            n = len(targets)
            tracks = []
            for i, w in enumerate(targets):
                w = wm.unmax(w)
                if mode == 'tile':
                    cols = math.ceil(math.sqrt(n))
                    rows = math.ceil(n / cols)
                    c, r = i % cols, i // cols
                    reg = (c / cols, r / rows, 1 / cols, 1 / rows)
                    # last row stretches to fill
                    if r == rows - 1:
                        inrow = n - r * cols
                        reg = (c / inrow, r / rows, 1 / inrow, 1 / rows)
                    rect = wm.region_rect(w, reg)
                elif mode == 'cascade':
                    step = 44
                    rect = wm.region_rect(w, (0, 0, .62, .72))
                    rect = (rect[0] + (i * step) % (ww * .35), rect[1] + (i * step) % (wh * .25), rect[2], rect[3])
                else:  # fan: spread across the width, overlapping
                    span = ww * 0.45
                    off = span * (i / max(1, n - 1)) if n > 1 else span / 2
                    base = wm.region_rect(w, (0, .06, .55, .8))
                    rect = (base[0] + off, base[1] + (abs(i - (n - 1) / 2) * 12), base[2], base[3])
                wm.remember(w)
                tracks.append((w['id'], wm.rect(w), rect))
            it.reply({'ok': True, 'arranged': [t['title'] for t in targets], 'mode': mode})
            play('whoosh')
            if wm.animate(tracks, style or 'glide', gen, sg):
                play('thump')
            return

        if act == 'party':
            return self.party(it, wins, gen, sg)

        if act in ('takeover', 'prank', 'flicker'):
            return self.takeover(it, wins, gen, sg)

        if act == 'layout_save':
            name = str(cmd.get('name', '')).strip()
            if not name:
                return it.reply({'ok': False, 'error': 'name required'})
            wx, wy, ww, wh = wm.work_area()
            items = []
            for w in wins:
                l, r, t, b = w['ext']
                items.append({'app': w['app'], 'instance': w['instance'], 'title': w['title'], 'state': w['state'],
                              'f': [(w['x'] - wx) / ww, (w['y'] - wy) / wh,
                                    (w['w'] + l + r) / ww, (w['h'] + t + b) / wh]})
            data = self.load_layouts()
            data[name] = items
            os.makedirs(LEX_DIR, exist_ok=True)
            json.dump(data, open(LAYOUT_FILE, 'w'), indent=1)
            return it.reply({'ok': True, 'saved': name, 'windows': len(items)})

        if act == 'layout_apply':
            name = str(cmd.get('name', '')).strip()
            data = self.load_layouts()
            key = next((k for k in data if k.lower() == name.lower()), None)
            if key is None:
                return it.reply({'ok': False, 'error': 'no such layout', 'layouts': sorted(data)})
            used, tracks, missing = set(), [], []
            wx, wy, ww, wh = wm.work_area()
            for e in data[key]:
                w = next((x for x in wins if x['id'] not in used and x['app'] == e['app']), None)
                if not w:
                    missing.append(e['app'])
                    continue
                used.add(w['id'])
                if e['state'] == 'minimized':
                    if w['state'] != 'minimized':
                        t, af = self.plan_minimize(w)
                        tracks += t
                    continue
                if w['state'] == 'minimized':
                    wm.activate(w['id'])
                    time.sleep(0.09)
                    w = wm.info(w['id']) or w
                w = wm.unmax(w)
                l, r, t_, b = w['ext']
                fx, fy, fw, fh = e['f']
                rect = (wx + fx * ww, wy + fy * wh, fw * ww - l - r, fh * wh - t_ - b)
                tr, _ = self.plan_move(w, rect)
                tracks += tr
            it.reply({'ok': True, 'applied': key, 'matched': len(used), 'missing': missing})
            play('whoosh')
            if wm.animate(tracks, style or 'glide', gen, sg):
                play('thump')
            return

        it.reply({'ok': False, 'error': 'unknown action %r' % act})

    # ---- takeover: the "we're in control" gag. Windows flicker maximize/restore, vanish into the orb, bounce back.
    def takeover(self, it, wins, gen, sg):
        wm = self.wm
        cmd = it.cmd
        pool = [w for w in wm.resolve(wins, cmd.get('target', 'all')) if w['state'] != 'minimized'][:PARTY_MAX]
        if not pool:
            return it.reply({'ok': False, 'error': 'no windows to play with'})
        start = {w['id']: w['state'] for w in pool}
        cycles = int(cmd.get('cycles', 3))
        gap = 0.3 / SPEED
        MAXV, MAXH = '_NET_WM_STATE_MAXIMIZED_VERT', '_NET_WM_STATE_MAXIMIZED_HORZ'
        it.reply({'ok': True, 'takeover': [w['title'] for w in pool]})

        def aborted():
            return wm.gen != gen or wm.stop_gen != sg

        def settle():
            for w in pool:                      # bring back anything still hidden
                cur = wm.info(w['id'])
                if cur and cur['state'] == 'minimized':
                    wm.activate(w['id'])
            wm.d.sync()
            time.sleep(0.12)
            for w in pool:                      # and put maximize state exactly as it was
                cur = wm.info(w['id'])
                if not cur:
                    continue
                was_max = start[w['id']] in ('maximized', 'fullscreen')
                if was_max and cur['state'] == 'normal':
                    wm.set_state(w['id'], True, MAXV, MAXH)
                elif not was_max and cur['state'] == 'maximized':
                    wm.set_state(w['id'], False, MAXV, MAXH)
            wm.d.sync()

        play('chime')
        for _ in range(cycles):                 # flicker
            for on in (True, False):
                if aborted():
                    return settle()
                for w in pool:
                    wm.set_state(w['id'], on, MAXV, MAXH)
                wm.d.sync()
                play('tick')
                time.sleep(gap)
        if aborted():
            return settle()
        tracks, afters = [], []                 # all of them vanish into the orb together
        for w in pool:
            cur = wm.info(w['id'])
            if cur:
                t, af = self.plan_minimize(cur)
                tracks += t
                afters += af
        play('whoosh')
        if not wm.animate(tracks, 'snappy', gen, sg, after=afters):
            return settle()
        time.sleep(0.5 / SPEED)
        if aborted():
            return settle()
        play('whoosh')
        for w in pool:                          # and pop back out, bouncing
            cur = wm.info(w['id'])
            if cur and cur['state'] == 'minimized':
                self.do_restore(cur, gen, sg, 'bouncy')
        play('thump')
        settle()

    # ---- party
    def party(self, it, wins, gen, sg):
        wm = self.wm
        cmd = it.cmd
        pool = [w for w in wm.resolve(wins, cmd.get('target', 'all')) if w['state'] != 'minimized'][:PARTY_MAX]
        if not pool:
            return it.reply({'ok': False, 'error': 'no windows to party with'})
        secs = float(cmd.get('seconds', PARTY_SECS))
        wx, wy, ww, wh = wm.work_area()
        items = []
        for w in pool:
            w = wm.unmax(w)
            wm.remember(w)
            ang = random.uniform(0, 2 * math.pi)
            sp = random.uniform(280, 520)
            items.append({'w': w, 'o': wm.wobj(w['id']), 'x': float(w['x']), 'y': float(w['y']),
                          'vx': math.cos(ang) * sp, 'vy': math.sin(ang) * sp, 'orig': wm.rect(w)})
        it.reply({'ok': True, 'partying': [i['w']['title'] for i in items], 'seconds': secs})
        play('chime')
        frame = 1.0 / FPS
        t0 = last = time.monotonic()
        aborted = False
        while time.monotonic() - t0 < secs:
            if wm.gen != gen or wm.stop_gen != sg:
                aborted = True
                break
            now = time.monotonic()
            dt = min(0.05, now - last)
            last = now
            ramp = min(1.0, (now - t0) / 0.4)
            for i in items:
                w = i['w']
                l, r, t, b = w['ext']
                W, H = w['w'] + l + r, w['h'] + t + b
                i['x'] += i['vx'] * dt * ramp
                i['y'] += i['vy'] * dt * ramp
                hit = False
                if i['x'] < wx:
                    i['x'], i['vx'], hit = wx, abs(i['vx']), True
                elif i['x'] + W > wx + ww:
                    i['x'], i['vx'], hit = wx + ww - W, -abs(i['vx']), True
                if i['y'] < wy:
                    i['y'], i['vy'], hit = wy, abs(i['vy']), True
                elif i['y'] + H > wy + wh:
                    i['y'], i['vy'], hit = wy + wh - H, -abs(i['vy']), True
                if hit:
                    play('tick')
                wm.configure(i['o'], x=i['x'], y=i['y'])
            wm.d.sync()
            time.sleep(max(0.0, frame - (time.monotonic() - now)))
        if aborted:
            for i in items:           # anything else, or stop: everyone goes home right away
                o = i['orig']
                wm.configure(i['o'], x=o[0], y=o[1])
            wm.d.sync()
            return
        play('whoosh')
        wm.animate([(i['w']['id'], (int(i['x']), int(i['y']), i['orig'][2], i['orig'][3]), i['orig']) for i in items],
                   'bouncy', gen, sg)
        play('thump')

    def load_layouts(self):
        try:
            return json.load(open(LAYOUT_FILE))
        except (OSError, ValueError):
            return {}


# ---------------------------------------------------------------- server

LEX = None


class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def _send(self, code, obj):
        b = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(b)))
        self.end_headers()
        self.wfile.write(b)

    def _bad(self):
        h=self.headers; local=r'(https?://)?(127\.0\.0\.1|localhost)(:\d+)?'
        ua=h.get('User-Agent',''); o=h.get('Origin')
        ok=bool(re.fullmatch(local,h.get('Host','')))
        if ok and 'Mozilla' in ua and 'Electron' not in ua:
            ok=bool(re.fullmatch(local,o)) if o else h.get('Sec-Fetch-Site')!='cross-site'
        if not ok: self._send(403,{'ok':False})
        return not ok

    def do_GET(self):
        if self._bad(): return
        if self.path.startswith('/health'):
            return self._send(200, {'ok': True, 'lex_pid': LEX.wm.lex_pid})
        if self.path.startswith('/win/list') or self.path == '/win':
            return self._dispatch({'action': 'list'})
        self._send(404, {'ok': False})

    def do_POST(self):
        if self._bad(): return
        try:
            n = int(self.headers.get('Content-Length') or 0)
            cmd = json.loads(self.rfile.read(n) or b'{}')
        except ValueError:
            return self._send(400, {'ok': False, 'error': 'bad json'})
        self._dispatch(cmd)

    def _dispatch(self, cmd):
        wm = LEX.wm
        act = str(cmd.get('action', '')).lower().replace('-', '_')
        if act == 'set_lex_pid':
            wm.lex_pid = int(cmd.get('pid') or 0) or None
            return self._send(200, {'ok': True})
        if act in ('stop', 'cancel', 'freeze'):
            with wm.glock:
                wm.gen += 1
                wm.stop_gen += 1
            return self._send(200, {'ok': True, 'stopped': True})
        readonly = act in ('list', 'windows', 'layout_list')
        with wm.glock:
            if not readonly:
                wm.gen += 1
            g = wm.gen
        it = Item(g, cmd)
        wm.q.put(it)
        it.ev.wait(15)
        self._send(200, it.result or {'ok': False, 'error': 'timed out'})


def worker():
    wm = LEX.wm
    while True:
        it = wm.q.get()
        try:
            LEX.handle(it)
        except Exception as e:  # keep the daemon alive no matter what
            log(traceback.format_exc())
            it.reply({'ok': False, 'error': str(e)})
        finally:
            it.reply({'ok': True})


def main():
    global LEX
    pid = None
    if '--lex-pid' in sys.argv:
        try:
            pid = int(sys.argv[sys.argv.index('--lex-pid') + 1])
        except (ValueError, IndexError):
            pass
    try:
        srv = ThreadingHTTPServer(('127.0.0.1', PORT), H)
    except OSError:
        log('port %d busy, another controller is running' % PORT)
        return
    make_sfx()
    LEX = Lex()
    LEX.wm.lex_pid = pid
    threading.Thread(target=worker, daemon=True).start()
    log('window controller on 127.0.0.1:%d' % PORT)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == '__main__':
    main()
