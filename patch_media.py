#!/usr/bin/env python3
# Run AFTER patch_workspace.py and patch_scatter.py.
# - workspace.js: CSS for pictures/video/thumbnails, pin changes reported to Lex
# - overlay.js: GET /widgets (what is on screen), POST /widgets/state (renderer report), YouTube Referer fix
import sys, os
def load(n):
    p = os.path.expanduser('~/lex-desktop/' + n); return p, open(p, encoding='utf-8').read()
def must(s, old, label):
    if s.count(old) != 1: sys.exit('anchor not found exactly once, nothing written (%s): %s' % (label, old[:70]))

wp, ws = load('workspace.js'); op, ov = load('overlay.js')
if 'wcap' in ws and 'widgets/state' in ov: print('already patched'); sys.exit(0)

CSS = r'''
  .wmf{position:relative}.wfill{width:100%;height:100%;object-fit:cover;display:block}
  .wcap{position:absolute;left:0;right:0;bottom:0;padding:16px 9px 6px;background:linear-gradient(transparent,rgba(0,0,0,.88));font-size:11px;color:#fff;pointer-events:none}
  .wgal{display:grid;gap:4px}.wcell{position:relative;aspect-ratio:4/3;overflow:hidden;background:rgba(170,236,255,.06)}
  .wthumb{height:84px;position:relative;overflow:hidden;background:rgba(170,236,255,.06);margin-bottom:5px;flex:none}.wthumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
  .wnews{display:flex;gap:8px;align-items:flex-start}.wnews>div{min-width:0;flex:1}.wnews .wsm{width:56px;height:56px;flex:none;object-fit:cover;background:rgba(170,236,255,.06)}
  '''
a1 = "@keyframes lxp{50%{opacity:.35}}"; must(ws, a1, 'css')
a2 = "sfx.pin();"; must(ws, a2, 'pin')
ws = ws.replace(a1, CSS + a1).replace(a2, "sfx.pin(); window.LexWidgets && LexWidgets.report && LexWidgets.report();")

b0 = "const port=+(envv('LEX_DRAW_PORT')||8671);"; must(ov, b0, 'port')
b1 = "if(q.url==='/clear'){clearTimeout(timer);hide();}"; must(ov, b1, 'clear')
b2 = "else if(q.url==='/widget'&&tell){tell({...JSON.parse(b||'{}'),k:'widget'});}"; must(ov, b2, 'widget')
b3 = "else if(q.url==='/widgets/clear'&&tell){tell({k:'widget',action:'clear'});}"; must(ov, b3, 'wclear')
DEFS = r'''let wstate=[];
    const mirror=p=>{const a=p.action||'show',id=String(p.id||p.type||'widget');
      if(a==='clear'){wstate=wstate.filter(w=>!p.force&&w.pinned);return}
      if(a==='remove'){wstate=wstate.filter(w=>w.id!==id);return}
      let w=wstate.find(x=>x.id===id);if(!w){w={id,type:p.type||'',title:'',pinned:false};wstate.push(w)}
      if(p.type)w.type=p.type;if(p.title!=null)w.title=String(p.title);if(p.pin)w.pinned=true;
      if(+p.ttl>0)setTimeout(()=>{wstate=wstate.filter(x=>x.id!==id)},p.ttl*1000)};
    try{require('electron').session.defaultSession.webRequest.onBeforeSendHeaders({urls:['*://*.youtube.com/*','*://*.youtube-nocookie.com/*']},(d,cb)=>{d.requestHeaders['Referer']='https://www.youtube.com/';cb({requestHeaders:d.requestHeaders})})}catch(e){console.error('[overlay] referer hook:',e.message)}
    '''
GET = r'''if(q.method==='GET'&&q.url==='/widgets'){r.writeHead(200,{'Content-Type':'application/json'});return r.end(JSON.stringify(wstate));}
          if(q.url==='/widgets/state'){try{const l=JSON.parse(b||'[]');if(Array.isArray(l))wstate=l.slice(0,60).map(w=>({id:String(w.id),type:String(w.type||''),title:String(w.title||''),pinned:!!w.pinned}))}catch(e){}r.writeHead(200);return r.end('ok');}
          '''
ov = ov.replace(b0, DEFS + b0).replace(b1, GET + b1)
ov = ov.replace(b2, "else if(q.url==='/widget'&&tell){const p=JSON.parse(b||'{}');mirror(p);tell({...p,k:'widget'});}")
ov = ov.replace(b3, "else if(q.url==='/widgets/clear'&&tell){wstate=wstate.filter(w=>w.pinned);tell({k:'widget',action:'clear'});}")
open(wp, 'w', encoding='utf-8').write(ws); open(op, 'w', encoding='utf-8').write(ov)
print('workspace.js and overlay.js patched')
