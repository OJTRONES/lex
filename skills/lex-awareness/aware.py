import os,subprocess,datetime as dt,collections
H=os.path.expanduser
now=dt.datetime.now()
rows=[]
try:
    for l in open(H('~/.lexai/lex-events.log'),errors='ignore'):
        t,_,e=l.strip().partition(' | ')
        try: rows.append((dt.datetime.strptime(t,'%a %b %d %Y %H:%M:%S'),e))
        except ValueError: pass
except FileNotFoundError: pass
print('Now:',now.strftime('%A %d %B %Y %H:%M'))
s=[i for i,r in enumerate(rows) if r[1].startswith('lex-started')]
if not s: print('No start recorded yet')
else:
    i=s[-1]
    print('This start:',rows[i][0])
    if len(s)>1: print('Previous start:',rows[s[-2]][0])
    if i: print('Away before this start:',rows[i][0]-rows[i-1][0])
    else: print('No history before this start')
    print('History since:',rows[0][0],'| total starts:',len(s))
    print('Days used:',len({r[0].date() for r in rows}))
    print('Most common:',collections.Counter(r[1].split()[0] for r in rows).most_common(8))
    print('Recent events:')
    for t,e in rows[-30:]: print(' ',t,e)
for c in (['uptime','-p'],['wmctrl','-l']):
    try: print(subprocess.check_output(c,text=True,timeout=3))
    except Exception: pass

import socket
cfg=dict(os.environ)
try:
    for l in open(H('~/.lexai/.env')):
        k,s,v=l.strip().partition('=')
        if s: cfg[k]=v.strip('"\'')
except OSError: pass
def up(host,port):
    try: socket.create_connection((host,int(port)),2).close(); return 'ok'
    except OSError: return 'DOWN'
def sh(*c):
    try: return subprocess.check_output(c,text=True,timeout=3).strip()
    except Exception: return 'unknown'
print('Gateway:',up('127.0.0.1',cfg.get('LEX_GATEWAY_PORT',8642)))
print('Overlay:',up('127.0.0.1',cfg.get('LEX_DRAW_PORT',8671)))
print('Window control:',up('127.0.0.1',cfg.get('LEX_WIN_PORT',8672)))
print('Voice API reachable:',up('api.fish.audio',443))
print('Mic:',sh('pactl','get-default-source'),sh('pactl','get-source-mute','@DEFAULT_SOURCE@'))
ids=sh('xprop','-root','_NET_CLIENT_LIST_STACKING').split('#')[-1].split(',')
print('Front windows (top first):')
for w in [i for i in ids[::-1] if not any(t in sh('xprop','-id',i.strip(),'_NET_WM_WINDOW_TYPE') for t in ('DOCK','DESKTOP'))][:3]:
    print(' ',sh('xprop','-id',w.strip(),'WM_CLASS','_NET_WM_NAME'))
