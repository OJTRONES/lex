(()=>{
// ---- Lex chat mode: full-screen conversation view. Reuses the HUD's own send(), say(), hist, interrupt() and window.lexRun.
// Labels live here so they are easy to change.
const L={chat:'Chat',close:'Close',ph:'Message',thinking:'Thinking',thought:'Thought',thoughtFor:'Thought for',stopped:'Stopped',stop:'Stop',send:'Send',voiceOn:'Voice on',voiceOff:'Voice off'};
const AUTOHUD=true; // true: when Lex shows a widget, chat mode closes itself so the normal HUD takes over
const KEY='lexchat.think',KEEP=300,CAP=20000;
const q=(s,r)=>(r||document).querySelector(s);
let store={};try{store=JSON.parse(localStorage.getItem(KEY)||'{}')}catch(e){}
const save=()=>{try{const k=Object.keys(store);if(k.length>KEEP)k.sort((a,b)=>a-b).slice(0,k.length-KEEP).forEach(x=>delete store[x]);localStorage.setItem(KEY,JSON.stringify(store))}catch(e){}};
const fmt=s=>s<60?s+'s':Math.floor(s/60)+'m '+s%60+'s';
const marker=c=>/^\s*\[[^\]]*\]\s*$/.test(c||'');

// ---- tiny safe markdown (everything is escaped first, links are shown as text, never clickable)
const esc=s=>s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&#39;');
function md(src){
 const bl=[];let s=esc(String(src)).replace(/```[\w-]*\n?([\s\S]*?)```/g,(m,c)=>{bl.push('<pre><code>'+c.replace(/\n$/,'')+'</code></pre>');return '\u0000'+(bl.length-1)+'\u0000'});
 s=s.replace(/`([^`\n]+)`/g,'<code>$1</code>').replace(/\*\*([^*\n]+)\*\*/g,'<b>$1</b>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?]|$)/g,'$1<i>$2</i>').replace(/\[([^\]\n]+)\]\((https?:[^)\s]+)\)/g,'<span class="lk" title="$2">$1</span>');
 const out=[];let ls='';const end=()=>{if(ls){out.push('</'+ls+'>');ls=''}};
 s.split('\n').forEach(line=>{let m;
  if(m=line.match(/^\s*[-*\u2022]\s+(.*)/)){if(ls!='ul'){end();out.push('<ul>');ls='ul'}out.push('<li>'+m[1]+'</li>');return}
  if(m=line.match(/^\s*\d+[.)]\s+(.*)/)){if(ls!='ol'){end();out.push('<ol>');ls='ol'}out.push('<li>'+m[1]+'</li>');return}
  end();
  if(/^\u0000\d+\u0000$/.test(line.trim())){out.push(line.trim());return}
  if(m=line.match(/^#{1,4}\s+(.*)/)){out.push('<h4>'+m[1]+'</h4>');return}
  if(line.trim())out.push('<p>'+line+'</p>')});
 end();
 return out.join('').replace(/\u0000(\d+)\u0000/g,(m,i)=>bl[i])}

// ---- DOM
const root=document.createElement('div');root.id='cm';
root.innerHTML='<div class="cm-top"><button class="cm-v" type="button"></button><button class="cm-x" type="button"></button></div><div class="cm-scroll"><div class="cm-col"></div></div><div class="cm-bar"><div class="cm-box"><div class="cm-fc"></div><button class="cm-att" type="button" title="Attach anything">+</button><input type="file" class="cm-atf" multiple style="display:none"><textarea rows="1" spellcheck="false"></textarea><button class="cm-stop" type="button"></button><button class="cm-send" type="button"></button></div></div>';
document.body.appendChild(root);
const col=q('.cm-col',root),sc=q('.cm-scroll',root),ta=q('textarea',root),vb=q('.cm-v',root),xb=q('.cm-x',root),sb=q('.cm-stop',root),gb=q('.cm-send',root);
ta.placeholder=L.ph;xb.textContent=L.close;sb.textContent=L.stop;gb.textContent='\u2191';gb.title=L.send;
const isOpen=()=>root.classList.contains('on')&&!root.classList.contains('out');
let pin=true,dq=0;
sc.addEventListener('wheel',e=>{if(e.deltaY<0)pin=false},{passive:true});
sc.addEventListener('pointerdown',e=>{if(e.target===sc&&e.offsetX>sc.clientWidth)pin=false});
sc.addEventListener('keydown',e=>{if(e.key=='PageUp'||e.key=='ArrowUp'||e.key=='Home')pin=false});
sc.addEventListener('scroll',()=>{if(sc.scrollHeight-sc.scrollTop-sc.clientHeight<24)pin=true});
const down=f=>{if(f)pin=true;if(!pin||dq)return;dq=requestAnimationFrame(()=>{dq=0;sc.scrollTop=sc.scrollHeight})};

function mkA(){
 const el=document.createElement('div');el.className='cm-m a';
 el.innerHTML='<div class="cm-th none"><button class="cm-thh" type="button"><i class="cm-sp"></i><span class="cm-thl"></span><s>\u203a</s></button><div class="cm-thb"></div></div><div class="cm-chips"></div><div class="cm-ans"></div>';
 const th=el.firstChild;
 th.firstChild.onclick=()=>th.classList.toggle('open');
 col.appendChild(el);
 const o={el,th,thl:q('.cm-thl',th),thb:q('.cm-thb',th),chips:q('.cm-chips',el),ans:q('.cm-ans',el),pinTh:true};
 o.thb.addEventListener('wheel',e=>{if(e.deltaY<0)o.pinTh=false},{passive:true});
 o.thb.addEventListener('scroll',()=>{if(o.thb.scrollHeight-o.thb.scrollTop-o.thb.clientHeight<12)o.pinTh=true});
 return o}
function addU(t){const e=document.createElement('div');e.className='cm-m u';const b=document.createElement('div');b.className='cm-b';b.textContent=t;e.appendChild(b);col.appendChild(e);down(true)}
const chip=(b,t)=>{const c=document.createElement('span');c.className='cm-chip';c.textContent=t.slice(0,90);b.chips.appendChild(c);down()};
// finished look: reasoning collapsed under a one-line header, click to expand any time
function done(b,r,tools,s){b.th.classList.remove('live','open');
 if(r){b.th.classList.remove('none');b.thb.textContent=r;b.thl.textContent=s?L.thoughtFor+' '+fmt(s):L.thought}else b.th.classList.add('none');
 b.chips.textContent='';(tools||[]).forEach(t=>chip(b,t))}
const fill=(b,t)=>{b.ans.innerHTML=md(t);down()};
// live replies type out like a terminal with a block cursor; saved ones appear instantly
let ty=null;
function finishType(){if(!ty)return;clearInterval(ty.iv);const b=ty.b,t=ty.t;ty=null;fill(b,t)}
function typeIn(b,t){finishType();if(!t)return;
 ty={b,t,n:0,iv:0};const step=Math.max(2,Math.ceil(t.length/220));
 ty.iv=setInterval(()=>{const y=ty;if(!y)return;y.n=Math.min(y.t.length,y.n+step);
  if(y.n>=y.t.length){finishType();return}
  let p=y.t.slice(0,y.n);if((p.match(/```/g)||[]).length%2)p+='\n```';
  y.b.ans.innerHTML=md(p);let e=y.b.ans;while(e.lastElementChild)e=e.lastElementChild;
  const c=document.createElement('span');c.className='cm-cur';e.appendChild(c);down()},16)}
function addA(t,rec,typed){const b=mkA();if(rec)done(b,rec.r,rec.tools,rec.s);if(typed)typeIn(b,t);else fill(b,t);return b}
function note(t,b){b=b||mkA();b.ans.textContent=t;b.ans.classList.add('dim');down()}

// ---- run state: the live reasoning streams in, then collapses; it is saved with the reply
let run=null,pendA=null,lastAns=null;
function tick(){if(run&&run.b)run.b.thl.textContent=L.thinking+' \u00b7 '+fmt(Math.round((Date.now()-run.t0)/1000))}
function liveUp(b){b.th.classList.remove('none');b.th.classList.add('live','open');b.thb.textContent=run.buf.slice(0,run.shown);b.chips.textContent='';run.tools.forEach(t=>chip(b,t));b.thb.scrollTop=b.thb.scrollHeight;tick()}
function startRun(id){finishType();if(run)endRun();pendA=null;
 run={id,t0:Date.now(),buf:'',shown:0,iv:0,tick:setInterval(tick,1000),tools:[],b:null};root.classList.add('run');
 if(isOpen()){run.b=mkA();liveUp(run.b);down(true)}}
function reveal(){if(run.iv)return;
 run.iv=setInterval(()=>{if(!run)return;if(run.shown>=run.buf.length){clearInterval(run.iv);run.iv=0;return}
  run.shown+=Math.max(1,Math.ceil((run.buf.length-run.shown)/30));
  if(run.b){const t=run.b.thb;t.textContent=run.buf.slice(0,run.shown);if(run.b.pinTh)t.scrollTop=t.scrollHeight;down()}},20)}
function endRun(){if(!run)return;clearInterval(run.iv);clearInterval(run.tick);
 const s=Math.round((Date.now()-run.t0)/1000);
 pendA={b:run.b,r:run.buf,tools:run.tools,s};run=null;root.classList.remove('run');
 if(pendA.b)done(pendA.b,pendA.r,pendA.tools,s)}
function onEv(ev){
 if(ev.k=='run'){startRun(ev.id);return}
 if(!run||ev.id!==run.id)return;
 if(ev.k=='think'){run.buf+=ev.t||'';reveal()}
 else if(ev.k=='tool'){const t=String(ev.tool||'')+(ev.preview?': '+ev.preview:'');run.tools.push(t);if(run.b)chip(run.b,t)}
 else if(ev.k=='end')endRun()}

// the final reply reaches hist.push; that is where the reasoning gets attached and saved (keyed by the message time)
function onPush(m){
 if(!m||m.role!='assistant')return;
 const c=String(m.content||'');
 if(marker(c)){if(run)endRun();if(pendA){if(pendA.b)note(L.stopped,pendA.b);pendA=null}return}
 if(!m.t)m.t=Date.now();
 if(pendA){
  if(pendA.r||pendA.tools.length){store[m.t]={r:pendA.r.slice(0,CAP),tools:pendA.tools,s:pendA.s};save()}
  if(pendA.b)typeIn(pendA.b,c)
 }else if(isOpen())addA(c,null,true);
 lastAns=c;pendA=null}
function onSay(who,t){
 if(who!='u'&&lastAns!==null&&t===lastAns){lastAns=null;return}
 if(!isOpen())return;
 if(who=='u'){addU(t);return}
 if(run)return;                      // status chatter while a run is live (the header already shows progress)
 if(pendA){const b=pendA.b;pendA=null;if(b){b.ans.classList.add('err');note(t,b)}return}
 note(t)}

// ---- render the whole saved conversation (used every time chat mode opens)
function render(){finishType();col.textContent='';
 hist.slice(1).slice(-200).forEach(m=>{const c=String(m.content||'');if(marker(c))return;
  if(m.role=='user')addU(c);else if(m.role=='assistant')addA(c,store[m.t])});
 if(run){run.b=mkA();liveUp(run.b)}else if(pendA){pendA.b=mkA();done(pendA.b,pendA.r,pendA.tools,pendA.s)}
 [...col.children].slice(-8).forEach((e,i)=>e.style.setProperty('--i',i));
 down(true)}
function paintV(){try{vb.textContent=muted?L.voiceOff:L.voiceOn}catch(e){vb.style.display='none'}}
// open: a circle of chat grows out of the orb (centre if no orb is found), then the pieces settle in; close plays it backwards
let ct=0;
function origin(){let x='50%',y='50%';const o=q('#orb,.orb');if(o){const r=o.getBoundingClientRect();if(r.width){x=Math.round(r.left+r.width/2)+'px';y=Math.round(r.top+r.height/2)+'px'}}root.style.setProperty('--ox',x);root.style.setProperty('--oy',y)}
function open(){clearTimeout(ct);render();origin();root.classList.remove('out');root.classList.add('on','in');document.body.classList.add('cm-open');paintV();ta.focus();ct=setTimeout(()=>root.classList.remove('in'),700)}
function close(){if(!isOpen())return;clearTimeout(ct);origin();root.classList.remove('in');root.classList.add('out');document.body.classList.remove('cm-open');ta.blur();ct=setTimeout(()=>root.classList.remove('on','out'),460)}
const toggle=()=>isOpen()?close():open();

// ---- controls
function fit(){ta.style.height='auto';ta.style.height=Math.min(ta.scrollHeight,200)+'px'}
function go(){const v=ta.value.trim();if(!v&&!pend.length)return;ta.value='';fit();send(v)}
ta.addEventListener('input',fit);
setTimeout(()=>{const ab=q('.cm-att',root),af=q('.cm-atf',root),fc=q('.cm-fc',root);
ab.onclick=()=>af.click();af.onchange=e=>{addFiles([...e.target.files]);e.target.value=''};
const dc=drawChips;drawChips=function(){dc();fc.innerHTML='';pend.forEach((a,i)=>{const s=document.createElement('span');s.className='chip';if(a.thumb){const im=new Image();im.src=a.thumb;s.appendChild(im)}const n=document.createElement('b');n.textContent=a.name;s.appendChild(n);const x=document.createElement('i');x.textContent='\u00d7';x.onclick=()=>{pend.splice(i,1);drawChips()};s.appendChild(x);fc.appendChild(s)})};drawChips()},0);
ta.addEventListener('keydown',e=>{if(e.key=='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();go()}if(e.key!='Escape'&&e.key!='Control')e.stopPropagation()});
gb.onclick=go;xb.onclick=close;
sb.onclick=()=>{try{interrupt()}catch(e){}};
vb.onclick=()=>{try{muted=!muted;if(muted)stopAudio()}catch(e){}paintV()};
document.addEventListener('keydown',e=>{if(e.altKey&&!e.ctrlKey&&!e.metaKey&&e.key.toLowerCase()=='c'){e.preventDefault();toggle()}},true);

// ---- hooks into the existing app
const ol=window.lexRun;window.lexRun=ev=>{if(AUTOHUD&&ev&&ev.k=='widget'&&isOpen())close();if(ev&&ev.k=='chatmode'){const m=ev.mode;if(m=='toggle')toggle();else if(m=='on'||m=='open'){if(!isOpen())open()}else if(m=='off'||m=='close'){if(isOpen())close()}return}try{onEv(ev)}catch(e){console.log('chat ev '+e.message)}return ol&&ol(ev)};
const os=window.say;window.say=function(who,t){const r=os.apply(this,arguments);try{onSay(who,String(t))}catch(e){console.log('chat say '+e.message)}return r};
const op=hist.push.bind(hist);
hist.push=(...a)=>{const r=op(...a);let skip=false;try{skip=typeof ld!='undefined'&&ld}catch(e){}if(!skip)try{a.forEach(onPush)}catch(e){console.log('chat push '+e.message)}return r};
})();
