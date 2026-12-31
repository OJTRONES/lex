import sys, select, ctypes, ctypes.util
from evdev import InputDevice, list_devices, ecodes

A = ecodes.KEY_RIGHTALT
C = ecodes.KEY_RIGHTCTRL

# Real pointer position straight from X11 (no extra install, just libX11 through ctypes)
dpy = None
try:
    x11 = ctypes.CDLL(ctypes.util.find_library('X11') or 'libX11.so.6')
    x11.XOpenDisplay.restype = ctypes.c_void_p
    x11.XOpenDisplay.argtypes = [ctypes.c_char_p]
    x11.XDefaultRootWindow.restype = ctypes.c_ulong
    x11.XDefaultRootWindow.argtypes = [ctypes.c_void_p]
    x11.XQueryPointer.restype = ctypes.c_int
    x11.XQueryPointer.argtypes = [ctypes.c_void_p, ctypes.c_ulong,
                                  ctypes.POINTER(ctypes.c_ulong), ctypes.POINTER(ctypes.c_ulong),
                                  ctypes.POINTER(ctypes.c_int), ctypes.POINTER(ctypes.c_int),
                                  ctypes.POINTER(ctypes.c_int), ctypes.POINTER(ctypes.c_int),
                                  ctypes.POINTER(ctypes.c_uint)]
    dpy = x11.XOpenDisplay(None)
    if dpy:
        root = x11.XDefaultRootWindow(dpy)
except Exception:
    dpy = None

def pointer():
    rr = ctypes.c_ulong(); cr = ctypes.c_ulong()
    rx = ctypes.c_int(); ry = ctypes.c_int(); wx = ctypes.c_int(); wy = ctypes.c_int()
    m = ctypes.c_uint()
    x11.XQueryPointer(dpy, root, ctypes.byref(rr), ctypes.byref(cr),
                      ctypes.byref(rx), ctypes.byref(ry), ctypes.byref(wx), ctypes.byref(wy), ctypes.byref(m))
    return rx.value, ry.value

def keyboards():
    out = []
    for p in list_devices():
        try:
            d = InputDevice(p)
            caps = d.capabilities().get(ecodes.EV_KEY, [])
            if A in caps and C in caps:
                out.append(d)
        except Exception:
            pass
    return out

devs = keyboards()
if not devs:
    sys.stderr.write('circle: no keyboard with Right Alt and Right Ctrl found (input group?)\n')
    sys.exit(1)
fds = {d.fd: d for d in devs}
a = c = on = False
last = None
if dpy:
    print('x1', flush=True)
while True:
    r, _, _ = select.select(list(fds), [], [], 0.012 if on else None)
    for fd in r:
        for e in fds[fd].read():
            if e.type != ecodes.EV_KEY or e.value == 2:
                continue
            if e.code == A:
                a = (e.value == 1)
            elif e.code == C:
                c = (e.value == 1)
            else:
                continue
            both = a and c
            if both and not on:
                on = True; last = None
                print('cdown', flush=True)
            elif not both and on:
                on = False
                print('cup', flush=True)
    if on and dpy:
        pt = pointer()
        if pt != last:
            last = pt
            print('p %d %d' % pt, flush=True)
