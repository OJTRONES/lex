const {app,ipcMain}=require('electron');
const fs=require('fs'),path=require('path');
const file=process.env.LEX_EVENT_LOG||path.join(app.getPath('home'),'.lexai','lex-events.log');
let last='';
function log(ev,data){
  if(ev==='sys') return;
  if(ev==='brain'){
    const m=[].concat(...(data||[])).filter(x=>x&&x.role==='user').pop();
    data=m&&m.content;
  }
  let d='';
  if(data!==undefined&&!/setup|key/i.test(ev)) d=String(JSON.stringify(data)).slice(0,160);
  const line=ev+' '+d;
  if(line===last) return;
  last=line;
  try{fs.appendFileSync(file,new Date().toString().slice(0,24)+' | '+line+'\n')}catch(e){}
}
const handle=ipcMain.handle.bind(ipcMain);
ipcMain.handle=(ch,fn)=>handle(ch,(e,...a)=>{log(ch,a);return fn(e,...a)});
app.on('web-contents-created',(e,wc)=>wc.on('ipc-message',(ev,ch,...a)=>log(ch,a)));
app.on('browser-window-created',(e,w)=>['minimize','restore','maximize','show','hide','closed']
  .forEach(n=>w.on(n,()=>log('window-'+n))));
app.whenReady().then(()=>log('lex-started'));
app.on('will-quit',()=>log('lex-closed'));
const bad=/error|fail|exception|timed? ?out|refused|startup:/i;
const runs=/approval\.request|run\.(failed|completed|cancelled)/;
process.on('uncaughtExceptionMonitor',e=>log('error-main',e.message));
app.on('web-contents-created',(e,wc)=>{
  wc.on('console-message',(ev,lvl,msg)=>{
    const m=typeof msg==='string'?msg:ev.message;
    if(bad.test(m)) log('error-ui',m);
  });
  for(const f of ['send','executeJavaScript']){
    const real=wc[f].bind(wc);
    wc[f]=(...a)=>{
      const s=String(JSON.stringify(a)),hit=s.match(runs);
      if(hit) log(hit[0],s);
      return real(...a);
    };
  }
});
