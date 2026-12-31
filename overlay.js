const {app,BrowserWindow,screen}=require('electron');
const http=require('http'),path=require('path');
const ocr=require('./ocrfind.js');global.__lexPreScan=()=>ocr.scan();
module.exports=function(envv,tell){
  let win=null,ready=false,timer=null;
  function mk(){
    const d=screen.getPrimaryDisplay().bounds;
    win=new BrowserWindow({x:d.x,y:d.y,width:d.width,height:d.height,transparent:true,frame:false,hasShadow:false,alwaysOnTop:true,skipTaskbar:true,focusable:false,resizable:false,show:false,webPreferences:{nodeIntegration:true,contextIsolation:false}});
    win.setIgnoreMouseEvents(true);
    win.setAlwaysOnTop(true,'screen-saver');
    win.loadFile(path.join(__dirname,'overlay.html'));
    win.webContents.once('did-finish-load',()=>{ready=true;});
  }
  function send(ch,p){
    if(!win||win.isDestroyed()){ready=false;mk();}
    const go=()=>win.webContents.executeJavaScript('window.__'+ch+'('+JSON.stringify(p||{})+')').catch(e=>console.error('[overlay] page error:',e.message));
    if(ready)go();else win.webContents.once('did-finish-load',go);
  }
  function hide(){if(win&&!win.isDestroyed()){send('clear');win.hide();}}
  function draw(p){
    send('draw',p);
    win.showInactive();
    const ttl=(+p.ttl||+envv('LEX_DRAW_TTL')||15)*1000;
    clearTimeout(timer);timer=setTimeout(hide,ttl);
  }
  app.whenReady().then(()=>{
    require('./circle.js')({app,send,getWin:()=>win,hide,hold:ms=>{clearTimeout(timer);if(ms>0)timer=setTimeout(hide,ms)},screen,envv});
    // what is on screen, so Lex can read it back (GET /widgets). The renderer reports the real list; this mirrors Lex' own posts until it does.
    let wstate=[],wseq=0;
    const mirror=p=>{const a=p.action||'show',id=String(p.id||p.type||'widget');
      if(a==='clear'){wstate=wstate.filter(w=>!p.force&&w.pinned);return}
      if(a==='remove'){wstate=wstate.filter(w=>w.id!==id);return}
      let w=wstate.find(x=>x.id===id);if(!w){w={id,type:p.type||'',title:'',pinned:false};wstate.push(w)}
      if(p.type)w.type=p.type;if(p.title!=null)w.title=String(p.title);if(p.pin)w.pinned=true;
      if(+p.ttl>0)setTimeout(()=>{wstate=wstate.filter(x=>x.id!==id)},p.ttl*1000)};
    const port=+(envv('LEX_DRAW_PORT')||8671);
    const srv=http.createServer((q,r)=>{
    if(!require('./guard')(q,r))return;
      let b='';q.on('data',c=>b+=c);
      q.on('end',()=>{
        try{
          // YouTube player page: gives the embed a real http parent so it plays (a file:// parent makes YouTube say "unavailable").
          if(q.method==='GET'&&q.url.startsWith('/ipodq')){var fq=require('path').join(require('os').homedir(),'.hermes','cache','music','queue.json');r.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});try{return r.end(require('fs').readFileSync(fq))}catch(x){return r.end('[]')}}
          if(q.method==='GET'&&q.url.startsWith('/mfile?')){var fs=require('fs'),pa=require('path'),mf=pa.join(require('os').homedir(),'.hermes','cache','music',pa.basename(decodeURIComponent(q.url.slice(9))));fs.stat(mf,function(e,s){if(e){r.writeHead(404);return r.end()}var m=/bytes=(\d*)-(\d*)/.exec(q.headers.range||''),a=0,z=s.size-1;if(m){if(m[1]!=='')a=+m[1];if(m[2]!=='')z=Math.min(+m[2],z)}var h={'Content-Type':mf.endsWith('.webm')?'video/webm':mf.endsWith('.m4a')?'audio/mp4':mf.endsWith('.mp4')?'video/mp4':'application/octet-stream','Accept-Ranges':'bytes','Content-Length':z-a+1};if(m)h['Content-Range']='bytes '+a+'-'+z+'/'+s.size;r.writeHead(m?206:200,h);fs.createReadStream(mf,{start:a,end:z}).pipe(r)});return}
          if(q.method==='GET'&&q.url.startsWith('/plog?')){var pu=new URL(q.url,'http://x'),pf=require('path').basename(pu.searchParams.get('f')||'').split('.')[0];if(pf)require('child_process').spawn(require('path').join(require('os').homedir(),'.local','bin','lexlib'),['log','--id='+pf,'--title='+(pu.searchParams.get('t')||'')],{stdio:'ignore',detached:true}).unref();r.writeHead(204);return r.end()}
          if(q.method==='GET'&&q.url.startsWith('/library')){r.writeHead(200,{'Content-Type':'text/html'});return r.end(require('fs').readFileSync(require('path').join(__dirname,'library.html')))}
          if(q.method==='GET'&&q.url.startsWith('/libdata')){r.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});try{return r.end(require('fs').readFileSync(require('path').join(require('os').homedir(),'.lex','music','library.json')))}catch(x){return r.end('{}')}}
          if(q.method==='GET'&&q.url.startsWith('/libplay?')){var lbp=new URL(q.url,'http://x').searchParams,lbs=lbp.get('src'),lba=['play','--n=50','--start='+(lbp.get('id')||'')];if(lbs==='liked')lba.push('--liked');else if(lbs==='top')lba.push('--top');else if(lbs==='recent')lba.push('--recent');else if(lbs==='list')lba.push('--list='+(lbp.get('name')||''));try{if(global.__lbp)process.kill(-global.__lbp,'SIGTERM')}catch(x){}var lbc=require('child_process').spawn(require('path').join(require('os').homedir(),'.local','bin','lexlib'),lba,{stdio:'ignore',detached:true});lbc.unref();global.__lbp=lbc.pid;r.writeHead(204);return r.end()}
          if(q.method==='GET'&&q.url.startsWith('/ipodset?')){var ipq=new URL(q.url,'http://x').searchParams;global.__ipod={t:ipq.get('t')||'',p:+ipq.get('p')||0,c:+ipq.get('c')||0,d:+ipq.get('d')||0,s:ipq.get('s')==='1',at:Date.now()};r.writeHead(204);return r.end()}
          if(q.method==='GET'&&q.url.startsWith('/ipodwait?')){global.__ipw={w:new URL(q.url,'http://x').searchParams.get('w')||'',at:Date.now()};r.writeHead(204);return r.end()}
          if(q.method==='GET'&&q.url.startsWith('/ipodget')){r.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});var ig=Object.assign({},global.__ipod||{});if(global.__ipw&&Date.now()-global.__ipw.at<2000)ig.w=global.__ipw.w;return r.end(JSON.stringify(ig))}
          if(q.method==='GET'&&q.url.startsWith('/notch')){r.writeHead(200,{'Content-Type':'text/html'});return r.end(require('fs').readFileSync(require('path').join(__dirname,'notch.html')))}
          if(q.method==='GET'&&q.url.startsWith('/musicstart')){global.__musicUntil=Date.now()+6000;r.writeHead(204);return r.end()}
          if(q.method==='GET'&&q.url.startsWith('/ipod?')){r.writeHead(200,{'Content-Type':'text/html'});return r.end(require('fs').readFileSync(require('path').join(__dirname,'ipod.html')))}
          if(q.method==='GET'&&q.url.startsWith('/yt?')){
            const u=new URL(q.url,'http://x'),v=u.searchParams.get('v')||'';
            if(!/^[\w-]{11}$/.test(v)){r.writeHead(400);return r.end('bad id');}
            const mu=u.searchParams.get('m')==='1'?'&mute=1':'';
            r.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Referrer-Policy':'strict-origin-when-cross-origin'});
            return r.end('<!doctype html><meta name=referrer content=strict-origin-when-cross-origin><body style="margin:0;background:#000"><iframe src="https://www.youtube.com/embed/'+v+'?autoplay=1&controls=0&modestbranding=1&rel=0&playsinline=1&enablejsapi=1'+mu+'&origin=http://127.0.0.1:'+port+'" style="position:fixed;inset:0;width:100%;height:100%;border:0" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen></iframe><script>addEventListener("message",function(e){try{document.querySelector("iframe").contentWindow.postMessage(e.data,"*")}catch(_){}})</script>');
          }
          if(q.method==='POST'&&(q.url==='/widget'||q.url==='/widgets/batch')&&global.__lexExpandIfOrb)global.__lexExpandIfOrb();
          if(q.method==='GET'&&q.url==='/widgets'){r.writeHead(200,{'Content-Type':'application/json'});return r.end(JSON.stringify(wstate));}
          if(q.url==='/widgets/state'){try{const l=JSON.parse(b||'[]');if(Array.isArray(l))wstate=l.slice(0,60).map(w=>({id:String(w.id),type:String(w.type||''),title:String(w.title||''),pinned:!!w.pinned}))}catch(e){}r.writeHead(200);return r.end('ok');}
          if(q.url==='/clear'){clearTimeout(timer);hide();}
          else if(q.url==='/scan'){ocr.scan();}
          else if(q.url==='/draw'){const p=JSON.parse(b||'{}');if(p.find){ocr.find(p.find,!!p.fresh).then(sh=>{if(sh.length){const o={...p,unit:'pct',replace:p.replace!==false,shapes:sh};delete o.find;if(p.text)o.shapes[0].text=p.text;if(p.color)o.shapes.forEach(s=>s.color=p.color);draw(o);}r.writeHead(200,{'Content-Type':'application/json'});r.end(JSON.stringify({ok:true,found:sh.length}));}).catch(e=>{r.writeHead(500);r.end(JSON.stringify({ok:false,error:String(e)}));});return;}draw(p);}
          else if(q.url==='/widget/control'&&tell){try{const p=JSON.parse(b||'{}');tell({...p,k:'widget',action:'control'})}catch(e){}}
          else if(q.url==='/widget'&&tell){const p=JSON.parse(b||'{}');if(!p.id&&(!p.action||p.action==='show'))p.id=(p.type||'widget')+'-'+(++wseq);mirror(p);tell({...p,k:'widget'});}
          else if(q.url==='/widgets/batch'&&tell){const j=JSON.parse(b||'[]'),L=Array.isArray(j)?j:(j.widgets||[]);L.forEach(p=>{if(!p.id&&(!p.action||p.action==='show'))p.id=(p.type||'widget')+'-'+(++wseq);mirror(p);tell({...p,k:'widget'});});}
          else if(q.url==='/widgets/clear'&&tell){wstate=wstate.filter(w=>w.pinned);tell({k:'widget',action:'clear'});}
          else{r.writeHead(404);return r.end();}
          r.writeHead(200,{'Content-Type':'application/json'});r.end('{"ok":true}');
        }catch(e){r.writeHead(400);r.end(JSON.stringify({ok:false,error:String(e)}));}
      });
    });
    srv.on('error',e=>console.error('[overlay] server error:',e.message));
    srv.listen(port,'127.0.0.1',()=>console.log('[overlay] listening on',port));
  });
};
