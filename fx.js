(()=>{
if(window.lexFx)return;
const TAU=Math.PI*2,cl=(v,a=0,b=1)=>v<a?a:v>b?b:v,eo=x=>1-Math.pow(1-x,3);
const C=document.createElement('canvas');
C.style.cssText='position:fixed;left:0;top:0;width:100vw;height:100vh;z-index:-1;pointer-events:none';
document.body.prepend(C);
const g=C.getContext('2d',{alpha:false});
let W=0,H=0,cx=0,cy=0,R=0;
const fit=()=>{W=C.width=innerWidth;H=C.height=innerHeight};
addEventListener('resize',fit);fit();
const css=getComputedStyle(document.documentElement),cv=(n,d)=>css.getPropertyValue(n).trim()||d;
const A=cv('--fx-a','#dff6ff'),B=cv('--fx-b','#4cc9ff'),Q=cv('--fx-c','#ffb040');
const K={idle:1,listen:0,think:0,speak:0};
let state='idle',lv=0,ext=0,extAt=-1e9,bootT=0,BOOT=4200,lite=false;
let ax=.5,ay=.5,as=1,tx=.5,ty=.5,ts=1;
const ang=[0,0,0,0,0,0],base=[.22,-.16,.09,-.06,.04,.8];
const mk=s=>{const c=document.createElement('canvas');c.width=c.height=s;return c};
const GLOW=mk(256);{const x=GLOW.getContext('2d'),r=x.createRadialGradient(128,128,0,128,128,128);
r.addColorStop(0,'#fff');r.addColorStop(.12,A);r.addColorStop(.35,B);r.addColorStop(1,'rgba(0,0,0,0)');
x.fillStyle=r;x.fillRect(0,0,256,256)}
const SWP=mk(512);{const x=SWP.getContext('2d');
if(x.createConicGradient){const c=x.createConicGradient(0,256,256);
c.addColorStop(0,'rgba(0,0,0,0)');c.addColorStop(.11,'rgba(76,201,255,.5)');
c.addColorStop(.1101,'rgba(0,0,0,0)');c.addColorStop(1,'rgba(0,0,0,0)');
x.fillStyle=c;x.fillRect(0,0,512,512)}
const m=x.createRadialGradient(256,256,0,256,256,256);
m.addColorStop(0,'rgba(0,0,0,0)');m.addColorStop(.15,'rgba(0,0,0,1)');
m.addColorStop(.8,'rgba(0,0,0,1)');m.addColorStop(1,'rgba(0,0,0,0)');
x.globalCompositeOperation='destination-in';x.fillStyle=m;x.fillRect(0,0,512,512)}
const HEX=mk(1024);{const x=HEX.getContext('2d'),s=30,h=s*Math.sqrt(3)/2;
x.strokeStyle=B;x.lineWidth=1;x.globalAlpha=.35;x.beginPath();
for(let r=0;r<26;r++)for(let q=0;q<22;q++){const ox=q*s*1.5,oy=r*h*2+(q%2?h:0);
for(let k=0;k<6;k++){const o=k*Math.PI/3;x[k?'lineTo':'moveTo'](ox+Math.cos(o)*s,oy+Math.sin(o)*s)}x.closePath()}
x.stroke();x.globalAlpha=1;
const m=x.createRadialGradient(512,512,0,512,512,512);
m.addColorStop(0,'rgba(0,0,0,0)');m.addColorStop(.3,'rgba(0,0,0,.6)');
m.addColorStop(.6,'rgba(0,0,0,.35)');m.addColorStop(1,'rgba(0,0,0,0)');
x.globalCompositeOperation='destination-in';x.fillStyle=m;x.fillRect(0,0,1024,1024)}
const DA=[];{let o=0;while(o<TAU-.4){const l=Math.min(.1+Math.random()*.5,TAU-o-.05);DA.push([o,l]);o+=l+.08+Math.random()*.15}}
const dust=Array.from({length:30},()=>({a:Math.random()*TAU,r:.25+Math.random()*.8,p:Math.random()*TAU,s:.04+Math.random()*.1}));
const ring=(r,w,a,c,v=1)=>{if(v<=0||a<=0)return;g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.beginPath();g.arc(cx,cy,r,-1.5708,-1.5708+TAU*v);g.stroke()};
const segs=(r,n,f,rot,w,a,c,v=1)=>{if(v<=0||a<=0)return;g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.beginPath();
const s=TAU/n,m=Math.ceil(n*v);for(let i=0;i<m;i++){const o=rot+i*s;g.moveTo(cx+Math.cos(o)*r,cy+Math.sin(o)*r);g.arc(cx,cy,r,o,o+s*f)}g.stroke()};
const ticks=(r,n,len,rot,w,a,c,v,mod)=>{if(v<=0||a<=0)return;g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.beginPath();
const m=Math.floor(n*v);for(let i=0;i<m;i++){const o=rot+i*TAU/n,L=len*mod(i),co=Math.cos(o),si=Math.sin(o);
g.moveTo(cx+co*r,cy+si*r);g.lineTo(cx+co*(r+L),cy+si*(r+L))}g.stroke()};
const coils=(n,r0,r1,h0,h1,rot,w,a,fa,c,v)=>{if(v<=0)return;g.beginPath();const m=Math.ceil(n*v),s=TAU/n,P=(r,o)=>[cx+Math.cos(o)*r,cy+Math.sin(o)*r];
for(let i=0;i<m;i++){const o=rot+i*s;g.moveTo(...P(r0,o-h0));g.lineTo(...P(r1,o-h1));g.lineTo(...P(r1,o+h1));g.lineTo(...P(r0,o+h0));g.closePath()}
g.fillStyle=c;g.globalAlpha=fa;g.fill();g.strokeStyle=c;g.lineWidth=w;g.globalAlpha=a;g.stroke()};
const brk=(s,l,w,a,c)=>{g.globalAlpha=a;g.strokeStyle=c;g.lineWidth=w;g.beginPath();
for(const[sx,sy]of[[-1,-1],[1,-1],[1,1],[-1,1]]){g.moveTo(cx+sx*s,cy+sy*(s-l));g.lineTo(cx+sx*s,cy+sy*s);g.lineTo(cx+sx*(s-l),cy+sy*s)}g.stroke()};
let last=0,cost=2,cap=33;
function frame(now){
requestAnimationFrame(frame);
if(document.hidden||now-last<cap)return;
const dt=Math.min((now-last)/1000,.1);last=now;const w0=performance.now();
const t=now/1000,e=Math.min(1,dt*6);
for(const k in K)K[k]+=((state===k?1:0)-K[k])*e;
if(!window.__fxd)window.__fxd=[tx,ty,ts];
if(document.body.dataset.ws==="on"&&typeof WS!=="undefined"){const p=WS.pose();tx=p.x/W;ty=p.y/H;ts=p.s}else{[tx,ty,ts]=window.__fxd}
ax+=(tx-ax)*e*.8;ay+=(ty-ay)*e*.8;as+=(ts-as)*e*.8;
cx=ax*W;cy=ay*H;R=Math.min(W,H)*.36*as;
const live=now-extAt<400,syn=.5+.5*Math.sin(t*7)*Math.sin(t*3.1+1);
lv+=((live?ext:(K.listen*.35+K.speak*.6)*syn)-lv)*Math.min(1,dt*14);
const p=bootT?cl((now-bootT)/BOOT):1;if(p>=1)bootT=0;
const sp=1+K.think*5+K.listen*.4;
for(let i=0;i<6;i++)ang[i]+=dt*(i==5?1:sp)*base[i];
const rv=(s,d)=>eo(cl((p-s)/d)),a=.6+K.listen*.25+K.speak*.2,br=1+Math.sin(t*.9)*.012+lv*.04,wa=K.listen+K.speak;
g.globalCompositeOperation='source-over';g.globalAlpha=1;g.fillStyle='#000';g.fillRect(0,0,W,H);
g.globalCompositeOperation='lighter';g.lineCap='round';g.lineJoin='round';
const hv=rv(.3,.4);
if(hv>0){const s=R*2.7*(.7+.3*hv);g.globalAlpha=hv*(.55+.15*Math.sin(t*.8));g.drawImage(HEX,cx-s/2,cy-s/2,s,s)}
const sv=rv(.45,.25);
if(sv>0){const s=R*1.55;g.save();g.translate(cx,cy);g.rotate(ang[5]);g.globalAlpha=sv*(.5+K.think*.4);g.drawImage(SWP,-s/2,-s/2,s,s);g.restore()}
const cg=rv(0,.18),pu=1+Math.sin(t*1.6)*.05+lv*.5+K.think*.08*Math.sin(t*12);
{const s=R*.5*pu;g.globalAlpha=cg*(.8+K.listen*.2);g.drawImage(GLOW,cx-s/2,cy-s/2,s,s)}
let v=rv(.12,.35);
coils(10,R*.13*br*(.5+.5*v),R*.25*br*(.5+.5*v),.05,.11,ang[0]+(1-v)*3,1.5,.8*a,.1,B,v);
g.globalAlpha=cg*.9;g.strokeStyle=A;g.lineWidth=1.5;g.beginPath();
for(let k=0;k<3;k++){const o=-ang[0]*2+k*TAU/3;g[k?'lineTo':'moveTo'](cx+Math.cos(o)*R*.085,cy+Math.sin(o)*R*.085)}
g.closePath();g.stroke();ring(R*.04,2,cg,A);
v=rv(.2,.3);ring(R*.3*br,1,.55*a,B,v);
v=rv(.25,.3);segs(R*.38*br,3,.3,ang[1]+(1-v)*4,3,a,A,v);segs(R*.38*br,36,.5,-ang[1]*.6,1,.4*a,B,v);
v=rv(.33,.3);g.strokeStyle=B;g.lineWidth=3;g.globalAlpha=.7*a*v;g.beginPath();
for(const d of DA){const o=-ang[2]*1.4+d[0]+(1-v)*3;g.moveTo(cx+Math.cos(o)*R*.5,cy+Math.sin(o)*R*.5);g.arc(cx,cy,R*.5,o,o+d[1]*v)}
g.stroke();ring(R*.5,1,.25*a*v,A);
if(wa>.02){g.beginPath();for(let i=0;i<=96;i++){const o=i/96*TAU,w=lv*(Math.sin(i*.37+t*9)+.6*Math.sin(i*.91-t*6)+.4*Math.sin(i*2.3+t*13))*.4,r=R*(.565+.07*w);
g[i?'lineTo':'moveTo'](cx+Math.cos(o)*r,cy+Math.sin(o)*r)}
g.closePath();g.strokeStyle=K.speak>K.listen?A:B;g.lineWidth=2;g.globalAlpha=.9*wa;g.stroke();g.lineWidth=7;g.globalAlpha=.15*wa;g.stroke()}
v=rv(.42,.3);
ticks(R*.62,180,R*.03,ang[3]*3+(1-v)*3,1,.5*a,A,v,i=>(i%10?1:2.4)*(1+lv*1.5*Math.abs(Math.sin(i*1.7+t*9))*wa));
v=rv(.5,.3);ring(R*.7*br,1,.35*a,B,v);
{const r=R*.7*br,q=R*.02,u=R*.03;g.fillStyle=A;g.globalAlpha=.8*a*v;g.beginPath();
for(let k=0;k<4;k++){const o=ang[3]*2+k*Math.PI/2,c=Math.cos(o),s=Math.sin(o);
g.moveTo(cx+c*(r-u),cy+s*(r-u));g.lineTo(cx+c*(r+q)-s*q,cy+s*(r+q)+c*q);g.lineTo(cx+c*(r+q)+s*q,cy+s*(r+q)-c*q);g.closePath()}g.fill()}
v=rv(.58,.3);segs(R*.78*br,2,.2+K.think*.2,ang[4]*5+(1-v)*4,3,(.25+K.think*.7)*v,Q,v);
v=rv(.64,.3);segs(R*.86,90,.35,ang[4]*3+(1-v)*2,1,.3*a,A,v);ring(R,1,.15*a,A,rv(.7,.25));
v=rv(.7,.2);brk(R*(1.06+(1-v)*.7),R*.13,2,.85*v*a,B);
if(K.think>.02){const n=lite?14:30;for(let i=0;i<n;i++){const ph=(t*(.35+(i%4)*.12)+i*.137)%1,o=i*2.399+Math.sin(i)*.3,r=R*(1.02-.78*ph);
g.strokeStyle=i%3?B:Q;g.globalAlpha=Math.sin(ph*Math.PI)*.8*K.think;g.lineWidth=1.5;g.beginPath();
g.moveTo(cx+Math.cos(o)*r,cy+Math.sin(o)*r);g.lineTo(cx+Math.cos(o)*(r+R*.05),cy+Math.sin(o)*(r+R*.05));g.stroke()}}
if(K.listen>.02){const ph=(t*.9)%1;ring(R*(.95-.5*ph),1.5,ph*.4*K.listen,B)}
if(K.speak>.02){const ph=(t*1.1)%1;ring(R*(.3+.65*ph),1.5,(1-ph)*.45*K.speak,A)}
if(p>.6&&!lite){const dv=rv(.6,.3);g.fillStyle=A;
for(const d of dust){const o=d.a+t*d.s;g.globalAlpha=(.15+.35*Math.pow(Math.sin(t*1.3+d.p),2))*dv;g.fillRect(cx+Math.cos(o)*R*d.r,cy+Math.sin(o)*R*d.r,1.5,1.5)}
for(const c of [[.7,.5,B],[.38,-.8,Q]]){g.fillStyle=c[2];for(let j=0;j<10;j++){const o=t*c[1]-j*.05*Math.sign(c[1]);g.globalAlpha=(1-j/10)*.9*dv;g.fillRect(cx+Math.cos(o)*R*c[0],cy+Math.sin(o)*R*c[0],2.5,2.5)}}}
if(p<1){const ls=eo(cl(p/.1)),lo=cl((p-.08)/.1);
if(lo<1){g.strokeStyle=A;g.lineWidth=1.5;g.globalAlpha=1-lo;g.beginPath();g.moveTo(cx-W*.5*ls,cy);g.lineTo(cx+W*.5*ls,cy);g.stroke();g.strokeStyle=B;g.lineWidth=7;g.globalAlpha=.2*(1-lo);g.stroke()}
const sw=cl((p-.8)/.2);if(sw>0){ring(R*(.3+1.3*eo(sw)),3,(1-sw)*.9,B);ring(R*(.3+.9*eo(sw)),1.5,(1-sw)*.6,A)}
const f=Math.max(cl(1-Math.abs(p-.82)/.07),cl(1-Math.abs(p-.14)/.04)*.6);
if(f>0){const s=R*3;g.globalAlpha=f*.7;g.drawImage(GLOW,cx-s/2,cy-s/2,s,s)}}
cost+=((performance.now()-w0)-cost)*.1;lite=cost>7;cap=lite?42:33;
}
const map={listening:'listen',listen:'listen',thinking:'think',think:'think',processing:'think',speaking:'speak',speak:'speak'};
const boom=()=>{if(window.LEX_FX_SOUND===false)return;try{const ac=new AudioContext(),n=ac.currentTime,o=ac.createOscillator(),f=ac.createBiquadFilter(),gn=ac.createGain();ac.resume();
o.type='sawtooth';f.type='lowpass';o.frequency.setValueAtTime(45,n);o.frequency.exponentialRampToValueAtTime(520,n+3.4);
f.frequency.setValueAtTime(200,n);f.frequency.exponentialRampToValueAtTime(5000,n+3.4);
gn.gain.setValueAtTime(0,n);gn.gain.linearRampToValueAtTime(.07,n+3.3);gn.gain.exponentialRampToValueAtTime(.001,n+4);
o.connect(f).connect(gn).connect(ac.destination);o.start(n);o.stop(n+4.1);
const k=ac.createOscillator(),kg=ac.createGain();k.frequency.setValueAtTime(110,n+3.4);k.frequency.exponentialRampToValueAtTime(38,n+4.2);
kg.gain.setValueAtTime(.0001,n);kg.gain.setValueAtTime(.25,n+3.4);kg.gain.exponentialRampToValueAtTime(.001,n+4.4);
k.connect(kg).connect(ac.destination);k.start(n+3.4);k.stop(n+4.5);setTimeout(()=>ac.close(),5000)}catch(e){}};
window.lexFx={setState:s=>{state=map[s]||'idle'},setLevel:v=>{ext=cl(v);extAt=performance.now()},anchor:(x,y,s)=>{tx=x;ty=y;ts=s},boot:()=>{bootT=performance.now();boom()}};
new MutationObserver(()=>{const s=(document.body.dataset.state||document.body.className||'').toLowerCase(),m=s.match(/listen|think|process|speak/);
if(m)lexFx.setState(m[0]);else if(document.body.dataset.state)lexFx.setState('idle')}).observe(document.body,{attributes:true,attributeFilter:['class','data-state']});
requestAnimationFrame(frame);
})();
