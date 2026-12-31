require('./lexlog');
require("dns").setDefaultResultOrder("ipv4first");
const {app,BrowserWindow,ipcMain}=require('electron'),pty=require('node-pty'),os=require('os'),fs=require('fs'),path=require('path');
const http=require('http');
// plain http (not fetch) so long Lex tasks are not cut off at fetch's built-in 5 minute limit
let hq=null;function lexai(p,method,body,ms,track){return new Promise((res,rej)=>{const d=body?JSON.stringify(body):null,h={Authorization:'Bearer '+envv('API_SERVER_KEY')};if(d){h['Content-Type']='application/json';h['Content-Length']=Buffer.byteLength(d)}
 const q=http.request({host:'127.0.0.1',port:8642,path:p,method,headers:h},r=>{let s='';r.setEncoding('utf8');r.on('data',c=>s+=c);r.on('end',()=>res({status:r.statusCode,body:s}))});
 if(track)hq=q;q.on('error',rej);q.setTimeout(ms,()=>q.destroy(new Error('timed out')));d&&q.write(d);q.end()})}
// smoother graphics on older Linux GPUs; if you ever see glitches, delete these three lines
app.commandLine.appendSwitch('ignore-gpu-blocklist');app.commandLine.appendSwitch('enable-gpu-rasterization');app.commandLine.appendSwitch('enable-zero-copy');
const CMD={};require('./commands.json').forEach(g=>g.items.forEach(i=>CMD[i.id]=i.cmd));
let win,term;
app.commandLine.appendSwitch('autoplay-policy','no-user-gesture-required');
app.whenReady().then(()=>{win=new BrowserWindow({width:1360,height:860,backgroundColor:'#000',autoHideMenuBar:true,webPreferences:{preload:path.join(__dirname,'preload.js'),contextIsolation:true,sandbox:false,backgroundThrottling:false}});win.loadFile('index.html');win.webContents.on('did-finish-load',()=>{const n=k=>{const v=parseFloat(envv(k));return isFinite(v)?v:undefined};win.webContents.executeJavaScript('LexWorkspace.configure('+JSON.stringify({dock:n('LEX_WS_DOCK'),linger:n('LEX_WS_LINGER'),stagger:n('LEX_WS_STAGGER'),gap:n('LEX_WS_GAP'),dim:n('LEX_UI_DIM'),dockAt:envv('LEX_WS_DOCK_AT')||undefined,trail:/^(1|true|on|yes)$/i.test(envv('LEX_WS_TRAIL')),panels:/^(1|true|on|yes)$/i.test(envv('LEX_UI_PANELS'))})+')').catch(()=>{})})});
const kill=()=>{try{term&&term.kill()}catch(e){}term=null};
// Only commands from commands.json can run. The window sends an id, never a command string.
ipcMain.on('term:open',(e,id,cols,rows)=>{kill();const c=CMD[id];if(!c)return;
 term=pty.spawn('bash',['-lc',c],{name:'xterm-256color',cols,rows,cwd:os.homedir(),env:process.env});
 term.onData(d=>win.webContents.send('term:data',d));term.onExit(()=>win.webContents.send('term:exit'))});
ipcMain.on('term:in',(e,d)=>term&&term.write(d));
ipcMain.on('term:resize',(e,c,r)=>{try{term&&term.resize(c,r)}catch(x){}});
ipcMain.on('term:close',kill);
// ---- Lex Runs API: live progress for the task widget, and a real stop.
// (/v1/chat/completions can only be abandoned; /v1/runs/{id}/stop actually interrupts the agent.)
const nap=ms=>new Promise(r=>setTimeout(r,ms)),TERM=['completed','failed','cancelled','interrupted'];let cur=null;
const tell=ev=>{try{global.__lexTee&&global.__lexTee(ev)}catch(e){}try{win&&!win.isDestroyed()&&win.webContents.executeJavaScript('window.lexRun&&window.lexRun('+JSON.stringify(ev)+')').catch(()=>{})}catch(e){}};
const str=v=>typeof v=='string'?v:v==null?'':JSON.stringify(v);
function note(run,name,o){if(o.data&&typeof o.data=='object')o={...o,...o.data};const E={id:run.id};if(process.env.LEX_EVLOG)try{fs.appendFileSync(path.join(os.homedir(),'.lex','events.log'),name+' '+Object.keys(o).join(',')+'\n')}catch(e){}if(/reason|think/i.test(name)){const t=str(o.delta||o.text||o.content||o.reasoning||'');if(t)tell({...E,k:'think',t:t.slice(0,600)});return}
 if(name=='tool.started'){run.w=0;run.act=str(o.tool||'tool').slice(0,40);tell({...E,k:'tool',tool:str(o.tool||'tool').slice(0,40),preview:str(o.preview).replace(/\s+/g,' ').slice(0,70)})}
 else if(name=='tool.completed')tell({...E,k:'tooldone'});
 else if(name=='message.delta'){if(!run.w){run.w=1;tell({...E,k:'write'})}}
 else if(name=='subagent.start')tell({...E,k:'sub'});
 else if(name=='approval.request'){run.ap=1;run.apch=Array.isArray(o.choices)?o.choices:['once','deny'];ann(E,o);run.apinfo=(str(o.description).slice(0,120)+' | '+str(o.command).slice(0,200));tell({...E,k:'approval',cmd:str(o.command).slice(0,400),why:str(o.description).slice(0,240),ch:Array.isArray(o.choices)?o.choices:null})}}
function watch(run){return new Promise(res=>{
 const q=http.request({host:'127.0.0.1',port:8642,path:'/v1/runs/'+run.id+'/events',method:'GET',headers:{Authorization:'Bearer '+envv('API_SERVER_KEY'),Accept:'text/event-stream'}},r=>{
  let b='',nm='';r.setEncoding('utf8');
  r.on('data',c=>{b+=c;let i;while((i=b.indexOf('\n'))>=0){const l=b.slice(0,i).replace(/\r$/,'');b=b.slice(i+1);
   if(l.startsWith('event:'))nm=l.slice(6).trim();
   else if(l.startsWith('data:')){let o;try{o=JSON.parse(l.slice(5))}catch(e){continue}if(o&&typeof o=='object')note(run,nm||o.event||o.type||'',o);nm=''}
   else if(!l)nm=''}});
  r.on('end',res);r.on('error',res);r.on('close',res)});
 run.q=q;q.on('error',res);q.end()})}
function circleHint(){try{const j=JSON.parse(require('fs').readFileSync('/tmp/lex_circle.json','utf8')),s=Date.now()/1e3-j.t;if(s<45)return '; the user circled part of the screen '+Math.round(s)+' seconds ago (crop: /tmp/lex_circle.png, full screen with the circle drawn: /tmp/lex_circle_ctx.png, OCR text: /tmp/lex_circle.txt if it exists). If their message could be about what they circled, call vision_analyze on /tmp/lex_circle.png and pass their question as the prompt, adding: this is a crop of what the user circled, gray areas are outside the selection, describe the main subject that fills most of the selected area and ignore small banners, notices or details at the edges. If they ask you to explain, teach or solve it, do it on the whiteboard with drawn shapes as your rules say, never in words only'}catch(e){}return ''}
const LEX_T0=Date.now();global.__lexCM='off';setInterval(()=>{try{win&&!win.isDestroyed()&&win.webContents.executeJavaScript("document.body.classList.contains('cm-open')?'on':'off'").then(v=>{global.__lexCM=v}).catch(()=>{})}catch(e){}},1500);let epoch=0;ipcMain.handle('brain',async(e,msgs)=>{const ep=epoch;console.log('brain: start',JSON.stringify(String((msgs[msgs.length-1]||{}).content).slice(0,30)),'ep',ep);
 const sys=msgs.find(m=>m.role=='system'),rest=msgs.filter(m=>m.role!='system'),last=rest.pop();
 const T=new Date(),up=Math.round((T-LEX_T0)/6e4),tag='[Lex screen: '+(global.__lexMode&&global.__lexMode()=='orb'?'small orb, window hidden':'full window')+', chat mode '+(global.__lexCM=='on'?'ON':'OFF')+'; sent '+T.toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit'})+', Lex has been open for '+(up>=60?Math.floor(up/60)+(Math.floor(up/60)==1?' hour ':' hours '):'')+(up%60)+(up%60==1?' minute':' minutes')+circleHint()+'] ';
 const body={input:tag+last.content,conversation_history:rest};
 const r=await lexai('/v1/runs','POST',body,15e3);console.log('brain: post',r.status,'ep',ep,'epoch',epoch);if(r.status>=300)throw new Error('HTTP '+r.status);if(ep<epoch){try{await lexai('/v1/runs/'+JSON.parse(r.body).run_id+'/stop','POST',{},5e3)}catch(x){}throw new Error('stopped')}
 const run=cur={id:JSON.parse(r.body).run_id,stop:false,w:0,q:null,ap:0,kick:null,task:String(last.content).slice(0,300)},kp=new Promise(k=>run.kick=k),dl=Date.now()+25*60e3;tell({id:run.id,k:'run'});
 let bad=0;const poll=async()=>{try{const x=JSON.parse((await lexai('/v1/runs/'+run.id,'GET',null,10e3)).body);bad=0;return x}catch(e){if(++bad>5)throw new Error('lost contact with Lex');return{status:'running'}}};
 try{let w=watch(run),ended=false;w.then(()=>ended=true);
  for(;;){await Promise.race([w,nap(2500),kp]);if(run.stop)throw new Error('stopped');const s=await poll();
   if(TERM.includes(s.status)){if(s.status!='completed')throw new Error(s.status=='cancelled'?'stopped':(s.error||s.status));return s.output||''}
   if(s.status=='waiting_for_approval'&&!run.ap){run.ap=1;tell({id:run.id,k:'approval'})}
   if(Date.now()>dl)throw new Error('timed out');
   if(ended){await nap(1000);ended=false;w=watch(run);w.then(()=>ended=true)}}}
 finally{try{run.q&&run.q.destroy()}catch(x){}console.log('brain: end',run.id);if(cur===run)cur=null;tell({id:run.id,k:'end'})}});
const llm=async(p,n)=>{const j=await(await fetch((envv('LEX_LLM_URL')||'http://localhost:20128/v1')+'/chat/completions',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({model:envv('LEX_LLM_MODEL')||'lex',max_tokens:n||60,reasoning_effort:'none',messages:[{role:'user',content:p}]})})).json();return String(j.choices[0].message.content||'').trim()};
const ann=(E,o)=>{llm('You are Lex, a voice assistant. You need the user\'s permission to run this. Ask for it in one short spoken sentence saying what you want to do and why. Command: '+str(o.command).slice(0,300)+' Reason: '+str(o.description).slice(0,200),70).then(t=>t&&tell({...E,k:'say',text:t})).catch(x=>console.log('ann failed',x.message))};
const apAns=async(r,c)=>{try{const ch=r.apch||['once','deny'];const a=(await llm('A voice assistant is waiting for the user to approve or deny an action. Options: '+ch.join(', ')+'. Action: '+(r.apinfo||'')+'. The user said: "'+c+'". If the user clearly chose an option, reply with exactly that option. If it is not an answer to the question (filler or unrelated), reply with exactly: none',12)).toLowerCase().replace(/[^a-z_ ]/g,'').trim();const m=ch.find(x=>String(x).toLowerCase()==a);console.log('apAns',JSON.stringify(c.slice(0,40)),'->',a);if(!m)return'ignore';const x=await lexai('/v1/runs/'+r.id+'/approval','POST',{choice:m},8e3);console.log('approve',m,x.status,x.body);r.ap=0;return'ignore'}catch(x){console.log('apAns failed',x.message);return'ignore'}};
ipcMain.handle('approve',async(e,choice)=>{const r=cur;if(!r)return;try{const x=await lexai('/v1/runs/'+r.id+'/approval','POST',{choice},8e3);console.log('approve',choice,x.status,x.body);r.ap=0}catch(x){console.log('approve failed',x.message)}});
ipcMain.handle('abort',async()=>{epoch++;const r=cur;if(!r)return;r.stop=true;r.kick&&r.kick();try{await lexai('/v1/runs/'+r.id+'/stop','POST',{},5e3)}catch(e){}});
ipcMain.handle('voice',async(e,t)=>{
 const c=String(t||'').trim();if(!/[\p{L}\p{N}]/u.test(c))return'ignore';
 const r=cur;console.log('voice:',JSON.stringify(c.slice(0,40)),'cur=',r?r.id:null,'stop=',r&&r.stop,'ap=',r&&r.ap);if(!r||r.stop)return'new';if(r.ap)return await apAns(r,c);
 try{const x=await lexai('/v1/runs/'+r.id+'/steer','POST',{input:((envv('LEX_LIVE_TAG')||'[LIVE]')+' '+c)},8e3);console.log('voice: steer status',x.status);if(x.status<300)return'steer'}catch(x){}
 return'new'});
// Lex turns Lex on if it is off: start it, then wait until its API answers. Detached, so Lex keeps running after Lex closes.
// Start command: LEX_LEXAI_START in ~/.lexai/.env, default "lexai gateway run". Output goes to ~/.lex/lexai.log
// OmniRoute is started first (only if it is not already running) by ~/.local/bin/ensure-omniroute, so Lex always has its model gateway.
const alive=async()=>{try{const r=await lexai('/health','GET',null,2500);return r.status<500}catch(e){return false}};
let hu=null;
async function lexaiUp(){await new Promise(r=>require('child_process').execFile('bash',['-lc','$HOME/.local/bin/ensure-omniroute'],()=>r()));if(await alive())return{ok:true};
 const lg=path.join(os.homedir(),'.lex','lexai.log');fs.mkdirSync(path.dirname(lg),{recursive:true});const fd=fs.openSync(lg,'a');
 const c=require('child_process').spawn('bash',['-lc',envv('LEX_LEXAI_START')||'lexai gateway run'],{detached:true,stdio:['ignore',fd,fd]});
 let bad=null;c.on('error',e=>bad=e.message);c.on('exit',code=>{if(code)bad='the start command exited with code '+code});c.unref();
 const tail=()=>{try{return fs.readFileSync(lg,'utf8').trim().split('\n').slice(-2).join(' | ').slice(-250)}catch(e){return''}};
 for(let i=0;i<60;i++){await new Promise(r=>setTimeout(r,1000));if(await alive())return{ok:true,started:true};if(bad)return{ok:false,error:bad+(tail()?' ('+tail()+')':'')}}
 return{ok:false,error:'no answer from Lex after 60 seconds'+(tail()?' ('+tail()+')':'')}}
ipcMain.handle('lexai:up',()=>hu||(hu=lexaiUp().finally(()=>{hu=null})));
ipcMain.handle('ping',async()=>{try{const r=await lexai('/health','GET',null,2500);return r.status<500}catch(e){return false}});
ipcMain.handle('attach',async(e,name,type,ab)=>{const max=(Number(envv('LEX_ATTACH_MAX_MB'))||50)*1048576;const buf=Buffer.from(ab);if(buf.length>max)throw new Error('over the '+Math.round(max/1048576)+' MB limit');const pa=require('path'),d=pa.join(os.homedir(),'.lex','attachments');fs.mkdirSync(d,{recursive:true});const safe=String(name||'file').replace(/[^\w.\- ]+/g,'_').slice(-80)||'file';const p=pa.join(d,Date.now()+'-'+safe);fs.writeFileSync(p,buf);return{name:safe,path:p}});
ipcMain.handle('sys',()=>[Math.min(100,Math.round(os.loadavg()[0]/os.cpus().length*100)),Math.round((1-os.freemem()/os.totalmem())*100)]);
// ---- voice: Fish TTS out, local Whisper in (both run here because only this window can use the mic and speakers)
const envv=k=>{try{const x=fs.readFileSync(path.join(os.homedir(),'.lexai','.env'),'utf8').match(new RegExp('^'+k+'=(.*)$','m'));return x?x[1].trim().replace(/^["']|["']$/g,''):''}catch(e){return''}};
ipcMain.handle('tts',async(e,text)=>{const key=envv('FISH_API_KEY');if(!key)throw new Error('no FISH_API_KEY in ~/.lexai/.env');
 const body={text:String(text).slice(0,500),format:'mp3',mp3_bitrate:192,latency:'normal'};body.reference_id=envv('LEX_FISH_VOICE')||'6bf9194b81814fb59dc8006ef9ad39b3'; // fixed voice: J.A.R.V.I.S from the Fish library
 const r=await fetch('https://api.fish.audio/v1/tts',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key,model:'s2.1-pro-free'},body:JSON.stringify(body)});
 if(!r.ok)throw new Error('Fish HTTP '+r.status);return Buffer.from(await r.arrayBuffer())});
ipcMain.handle('win',(e,j)=>{try{JSON.parse(j)}catch(x){return}try{fs.appendFileSync('/tmp/lexwin.log',j+'\n')}catch(x){}try{fs.appendFileSync('/tmp/lexwin.log',j+'\n')}catch(x){}const q=require('http').request({host:'127.0.0.1',port:Number(envv('LEX_WIN_PORT')||8672),path:'/win',method:'POST',timeout:800,headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(j)}},r=>r.resume());q.on('error',()=>{});q.on('timeout',()=>q.destroy());q.end(j)});
const PY=path.join(os.homedir(),'.lex','venv','bin','python');let sw=null,sq=[],sb='',se='';
function sttWorker(){if(sw)return sw;sw=require('child_process').spawn(PY,[path.join(__dirname,'stt.py')],{env:{...process.env,...(envv('LEX_WHISPER')?{LEX_WHISPER:envv('LEX_WHISPER')}:{})},stdio:['pipe','pipe','pipe']});
 sw.stdout.on('data',d=>{sb+=d;let i;while((i=sb.indexOf('\n'))>=0){const l=sb.slice(0,i);sb=sb.slice(i+1);let o;try{o=JSON.parse(l)}catch(e){continue}if(o.ready)continue;const q=sq.shift();if(q)o.error?q.rej(new Error(o.error)):q.res(o.text||'')}});
 sw.stderr.on('data',d=>{se=(se+d).slice(-400)});
 sw.on('exit',()=>{sw=null;sq.splice(0).forEach(q=>q.rej(new Error(se.trim().split('\n').pop()||'speech engine stopped')))});return sw}
ipcMain.handle('stt',(e,ab)=>{if(!fs.existsSync(PY))throw new Error('speech engine not installed (see README)');
 const f=path.join(os.tmpdir(),'lex-'+Date.now()+'.webm');fs.writeFileSync(f,Buffer.from(ab));try{fs.copyFileSync(f,path.join(os.homedir(),'.lex','last.webm'))}catch(e){}const w=sttWorker();
 return new Promise((res,rej)=>{const done=fn=>x=>{fs.unlink(f,()=>{});fn(x)};sq.push({res:done(res),rej:done(rej)});w.stdin.write(f+'\n')})});
app.on('window-all-closed',()=>{kill();try{sw&&sw.kill()}catch(e){}app.quit()});
app.whenReady().then(()=>{try{if(fs.existsSync(PY))sttWorker()}catch(e){}});

// ---- Universal push-to-talk (evdev): works whatever window has focus. Key: LEX_PTT_KEY in ~/.lexai/.env (default KEY_RIGHTCTRL).
(function(){
 const cp=require('child_process');let pc=null,dead=false,n=0;
 function go(){
  if(dead)return;
  pc=cp.spawn(path.join(os.homedir(),'.lex','venv','bin','python'),[path.join(__dirname,'ptt_listener.py'),envv('LEX_PTT_KEY')||'KEY_RIGHTCTRL'],{stdio:['ignore','pipe','inherit']});
  let b='';pc.stdout.setEncoding('utf8');
  pc.stdout.on('data',d=>{b+=d;let i;while((i=b.indexOf('\n'))>=0){const m=b.slice(0,i).trim();b=b.slice(i+1);
   if(m=='down'||m=='up'){global.__lexPtt&&global.__lexPtt(m);if(m=='down'&&envv('LEX_OCR_PRESCAN')!='0'&&global.__lexPreScan)global.__lexPreScan()}if((m=='down'||m=='up')&&win&&!win.isDestroyed())win.webContents.executeJavaScript('window.lexPtt&&window.lexPtt("'+m+'")').catch(()=>{})}});
  pc.on('exit',()=>{pc=null;if(!dead&&++n<5)setTimeout(go,3000)});
 }
 app.whenReady().then(go);
 app.on('before-quit',()=>{dead=true;try{pc&&pc.kill()}catch(e){}});
})();

// ---- Orb mode: minimizing Lex hides it; a small orb slides down from the top when you talk or Lex needs you.
// Control: POST /mode/orb or /mode/full, GET /mode, on 127.0.0.1:LEX_CONTROL_PORT (default 8651).
(function(){
 const {screen}=require('electron');
 let orb=null,mode='full',ptt=false,bs='idle',ap=false,hideT=null,shown=false;const SZ=Math.max(80,Math.min(480,parseInt(envv('LEX_ORB_SIZE')||'200',10)||200));const PILL=(envv('LEX_ORB_STYLE')||'orb').toLowerCase()=='pill',THINK=!PILL&&envv('LEX_ORB_THINK')!='0',LN=Math.max(1,Math.min(4,parseInt(envv('LEX_PILL_LINES')||'2',10)||2)),PW=Math.max(280,Math.min(900,parseInt(envv('LEX_PILL_WIDTH')||'440',10)||440)),OW=PILL?360:(THINK?Math.max(SZ,PW):SZ),OH=PILL?100:(THINK?Math.max(SZ,44+LN*18+24):SZ);
 const js=c=>{try{orb&&!orb.isDestroyed()&&orb.webContents.executeJavaScript(c).catch(()=>{})}catch(e){}};
 const st=()=>ap?'approval':ptt?'listening':bs;
 const want=()=>mode=='orb'&&(ptt||ap||bs!='idle');
 function sync(){
  if(!orb||orb.isDestroyed())return;
  js('lexOrb.state('+JSON.stringify(st())+')');
  if(want()){clearTimeout(hideT);hideT=null;
   if(!shown){shown=true;const a=screen.getPrimaryDisplay().workArea;
    orb.setBounds({x:Math.round(a.x+(a.width-OW)/2),y:a.y+(PILL?10:0),width:OW,height:OH});orb.showInactive();js('lexOrb.show()')}}
  else if(shown&&!hideT){hideT=setTimeout(()=>{hideT=null;if(want())return;shown=false;js('lexOrb.hide()');
   setTimeout(()=>{if(!shown&&orb&&!orb.isDestroyed())orb.hide()},650)},2000)}
 }
 function enter(){mode='orb';setTimeout(()=>{try{win.hide()}catch(e){}},50);sync()}
 function expand(){mode='full';shown=false;clearTimeout(hideT);hideT=null;js('lexOrb.hide()');try{orb.hide()}catch(e){}
  try{win.show();if(win.isMinimized())win.restore();win.focus()}catch(e){}}
 const text=(e,m)=>typeof m=='string'?m:(e&&e.message)||'';
 global.__lexPtt=m=>{ptt=(m=='down');sync()};
 global.__lexMode=()=>mode;global.__lexExpandIfOrb=()=>{global.__lexNoAutoOrbUntil=Date.now()+(+(envv('LEX_AUTO_ORB_GRACE')||20000));if(mode=='orb')expand()};
 global.__lexTee=ev=>{if(!ev)return;const was=ap,k=ev.k;if(mode=='orb'){const tx=k=='think'?ev.t:(k=='tool'?' \u25B8 '+ev.tool+(ev.preview?': '+ev.preview:'')+'. ':'');if(tx)js('lexOrb.think('+JSON.stringify(String(tx))+')')}
  if(k=='approval')ap=true;else if(['tool','write','think','run','end'].includes(k))ap=false;
  if(ap!==was)sync()};
 app.whenReady().then(()=>{
  orb=new BrowserWindow({width:OW,height:OH,show:false,frame:false,transparent:true,resizable:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,hasShadow:false,backgroundColor:'#00000000',webPreferences:{contextIsolation:true,sandbox:false,backgroundThrottling:false}});
  orb.setAlwaysOnTop(true,'screen-saver');
  orb.loadFile(path.join(__dirname,'orb.html'),{query:{size:String(SZ),speed:envv('LEX_ORB_SPEED')||'',from:envv('LEX_ORB_FROM')||'',to:envv('LEX_ORB_TO')||'',n:envv('LEX_ORB_PARTICLES')||'',fps:envv('LEX_ORB_FPS')||'',bd:envv('LEX_ORB_BACKDROP')||'',style:PILL?'pill':'orb',think:THINK?'1':'',pw:String(PW),lines:String(LN),psize:envv('LEX_PILL_SIZE')||'',oscale:envv('LEX_PILL_ORB_SCALE')||'',text:envv('LEX_ORB_TEXT')||''}});
  orb.webContents.on('console-message',(e,l,m)=>{if(text(e,m)=='lexorb:expand')expand()});
  win.webContents.on('console-message',(e,l,m)=>{const t=text(e,m);
   if(t.startsWith('lexstate ')){const s=t.slice(9).trim();bs=['listening','thinking','speaking'].includes(s)?s:'idle';sync()}});
  
  // AUTO-ORB: another app comes on top of Lex -> Lex turns into the orb. Off: LEX_AUTO_ORB=0 in ~/.lexai/.env
  {let t=null;
  const on=()=>!/^(0|false|off|no)$/i.test(envv('LEX_AUTO_ORB')||'1');
  win.on('blur',()=>{if(!on()||Date.now()<(global.__lexNoAutoOrbUntil||0))return;clearTimeout(t);t=setTimeout(()=>{try{if(Date.now()>=(global.__lexNoAutoOrbUntil||0)&&win&&!win.isDestroyed()&&win.isVisible()&&!win.isMinimized()&&!BrowserWindow.getFocusedWindow())win.minimize()}catch(e){}},+(envv('LEX_AUTO_ORB_DELAY')||600))});
  win.on('focus',()=>clearTimeout(t));}
  win.on('closed',()=>{try{orb.destroy()}catch(e){}});
  require('http').createServer((q,r)=>{
    if(!require('./guard')(q,r))return;
   const m=(q.url.match(/^\/mode(?:\/(full|orb))?$/)||[]);
   if(!m.length){r.statusCode=404;return r.end()}
   if(m[1]){if(q.method!='POST'){r.statusCode=405;return r.end()}m[1]=='orb'?enter():expand()}
   r.setHeader('Content-Type','application/json');r.end(JSON.stringify({mode}))
  }).listen(parseInt(envv('LEX_CONTROL_PORT')||'8651',10),'127.0.0.1');
 });
})();
require('./overlay.js')(envv,tell);
require('./lex-win.js');

// chat mode switch: the Hermes skill lex-chat-mode POSTs {"mode":"on"|"off"|"toggle"} here
try{const cs=http.createServer((req,res)=>{let b='';req.on('data',c=>{b+=c;if(b.length>1e3)req.destroy()});req.on('end',()=>{
 const ok=req.method=='POST'&&req.url=='/chatmode'&&!req.headers.origin;let m='';try{m=String(JSON.parse(b||'{}').mode||'')}catch(e){}
 if(ok&&['on','off','toggle'].includes(m)){try{if(m!='off'){global.__lexExpandIfOrb&&global.__lexExpandIfOrb();try{if(win&&!win.isDestroyed()){if(win.isMinimized())win.restore();win.show()}}catch(e){}}tell({k:'chatmode',mode:m});setTimeout(()=>{let done=false;const fin=(s,er)=>{if(done)return;done=true;res.writeHead(200,{'content-type':'application/json'});res.end(JSON.stringify(er?{ok:false,error:er}:{ok:true,mode:s}))};const want=m=='toggle'?null:m;try{win.webContents.executeJavaScript("document.body.classList.contains('cm-open')").then(o=>{const s=o?'on':'off';fin(s,want&&s!=want?'switch did not take effect, chat mode is '+s:null)}).catch(()=>fin('','window not ready'))}catch(e){fin('','window not ready')}setTimeout(()=>fin('','timed out'),2500)},250)}catch(e){res.writeHead(500);res.end('{"ok":false}')}}else{res.writeHead(400);res.end('{"ok":false}')}})});
 cs.on('error',e=>console.log('chat switch',e.message));cs.listen(+process.env.LEX_CHAT_PORT||8673,'127.0.0.1')}catch(e){}

try{require('./notch.js')}catch(e){}
require('./setup');
