import sys, time, select
from evdev import InputDevice, list_devices, ecodes

KEY = getattr(ecodes, sys.argv[1] if len(sys.argv) > 1 else 'KEY_RIGHTCTRL')
ALT = ecodes.KEY_RIGHTALT  # Right Alt + Right Ctrl is the circle-to-search chord, never push-to-talk
HOLD = 0.18  # held alone this long = talk press; quick chords like Ctrl+C are ignored

def keyboards():
    out = []
    for p in list_devices():
        try:
            d = InputDevice(p)
            if KEY in d.capabilities().get(ecodes.EV_KEY, []):
                out.append(d)
        except Exception:
            pass
    return out

devs = keyboards()
if not devs:
    sys.stderr.write('ptt: no keyboard with that key found (input group?)\n')
    sys.exit(1)
fds = {d.fd: d for d in devs}
t0 = None; sent = False; other = False; alt = False
while True:
    wait = None if (t0 is None or sent or other) else max(0, HOLD - (time.time() - t0))
    r, _, _ = select.select(list(fds), [], [], wait)
    for fd in r:
        for e in fds[fd].read():
            if e.type != ecodes.EV_KEY or e.value == 2:
                continue
            if e.code == ALT:
                alt = (e.value == 1)
                if alt and t0 is not None:
                    other = True
            elif e.code == KEY:
                if e.value == 1:
                    t0 = time.time(); sent = False; other = alt
                else:
                    if sent:
                        print('up', flush=True)
                    t0 = None; sent = False
            elif e.value == 1 and t0 is not None:
                other = True
    if t0 is not None and not sent and not other and time.time() - t0 >= HOLD:
        print('down', flush=True); sent = True
