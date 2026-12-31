(function(){
const {BrowserWindow,screen}=require('electron'),fs=require('fs'),os=require('os'),path=require('path');
function envv(k){try{for(const l of fs.readFileSync(path.join(os.homedir(),'.lexai','.env'),'utf8').split('\n'))if(l.startsWith(k+'='))return l.slice(k.length+1).trim().replace(/^["']|["']$/g,'')}catch(e){}return ''}
if(/^(0|false|off|no)$/i.test(envv('LEX_NOTCH')||'1'))return;
const W=Math.max(320,Math.min(560,parseInt(envv('LEX_NOTCH_WIDTH')||'400',10)||400)),H=124;
let nw=null,ready=false,shown=false;
const js=c=>{try{nw&&!nw.isDestroyed()&&nw.webContents.executeJavaScript(c).catch(()=>{})}catch(e){}};
const mainWin=()=>BrowserWindow.getAllWindows().find(w=>w!==nw&&!w.isDestroyed()&&/index\.html/.test(w.webContents.getURL()));
function make(){
  ready=false;
  nw=new BrowserWindow({width:W,height:H,show:false,frame:false,transparent:true,resizable:false,focusable:false,skipTaskbar:true,alwaysOnTop:true,hasShadow:false});
  nw.setAlwaysOnTop(true,'floating');
  nw.loadURL('http://127.0.0.1:'+(envv('LEX_DRAW_PORT')||'8671')+'/notch');
  nw.webContents.on('did-finish-load',()=>{ready=true;if(shown)js('lexNotch.show()')});
  nw.webContents.on('console-message',(e,l,m)=>{const g=String((e&&e.message)||m||'');if(g.indexOf('lexnotch:')!==0)return;const w=mainWin();if(w)w.webContents.executeJavaScript('window.LexWidgets&&LexWidgets.control('+JSON.stringify({id:'lex-music',cmd:g.slice(9)})+')').catch(()=>{})});
}
function tick(){
  const st=global.__ipod,want=(global.__lexMode&&global.__lexMode())==='orb'&&!!st&&!!st.t&&Date.now()-st.at<3500;
  if(want&&!shown){
    if(!nw||nw.isDestroyed())make();
    const a=screen.getPrimaryDisplay().workArea;
    nw.setBounds({x:Math.round(a.x+(a.width-W)/2),y:a.y,width:W,height:H});
    nw.showInactive();shown=true;if(ready)setTimeout(()=>js('lexNotch.show()'),100);
  }else if(!want&&shown){
    shown=false;js('lexNotch.hide()');
    setTimeout(()=>{if(!shown&&nw&&!nw.isDestroyed())nw.hide()},650);
  }
}
setInterval(tick,700);
setInterval(()=>{const f=global.__lexExpandIfOrb;if(typeof f==='function'&&!f.__n){const g=function(){if(Date.now()<(global.__musicUntil||0))return;return f.apply(this,arguments)};g.__n=1;global.__lexExpandIfOrb=g}},400);
})();
