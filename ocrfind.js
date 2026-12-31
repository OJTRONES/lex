const {execFile}=require('child_process');
const W0=+process.env.LEX_SCREEN_W||1366,H0=+process.env.LEX_SCREEN_H||768,N=1,OV=24;
const env={...process.env,OMP_THREAD_LIMIT:'1'};
let cache={t:0,words:[]},pending=null;
const MAXAGE=()=>(+process.env.LEX_OCR_MAXAGE||10)*1000;
const norm=s=>String(s).toLowerCase().replace(/[^\p{L}\p{N}]+/gu,'');
function lev(a,b){
  if(Math.abs(a.length-b.length)>1)return 2;
  const m=a.length,n=b.length,d=[];
  for(let i=0;i<=m;i++)d[i]=[i];
  for(let j=1;j<=n;j++)d[0][j]=j;
  for(let i=1;i<=m;i++)for(let j=1;j<=n;j++)
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
  return d[m][n];
}
function parse(out,i,y0,sh){
  const words=[];
  out.split('\n').slice(1).forEach(l=>{
    const c=l.split('\t');
    if(c.length<12||+c[0]!==5||+c[10]<30)return;
    const t=norm(c.slice(11).join('\t'));
    if(!t)return;
    const y=y0+(+c[7]),yc=y+(+c[9])/2;
    if(yc<i*sh||(i<N-1&&yc>=(i+1)*sh))return;
    words.push({t,x:+c[6],y,w:+c[8],h:+c[9],line:i+'.'+c[2]+'.'+c[3]+'.'+c[4]});
  });
  return words;
}
async function find(q,fresh){
  let d=cache;
  if(pending)d=await pending;
  else if(fresh||Date.now()-cache.t>MAXAGE())d=await scan(true);
  const tk=String(q).split(/\s+/).map(norm).filter(Boolean);
  if(!tk.length)return [];
  const out=[],pad=4,r2=n=>Math.round(n*100)/100;
  const eqs=[
    (a,b)=>a===b||(a.length>=5&&b.length>=5&&lev(a,b)<=1),
    (a,b)=>b.length>=4&&a.includes(b)
  ];
  for(const eq of eqs){
    for(let i=0;i+tk.length<=d.words.length&&out.length<3;i++){
      if(!tk.every((t,j)=>eq(d.words[i+j].t,t)))continue;
      const g={};
      d.words.slice(i,i+tk.length).forEach(w=>{
        const a=g[w.line]||(g[w.line]={x1:1e9,y1:1e9,x2:0,y2:0});
        a.x1=Math.min(a.x1,w.x);a.y1=Math.min(a.y1,w.y);
        a.x2=Math.max(a.x2,w.x+w.w);a.y2=Math.max(a.y2,w.y+w.h);
      });
      Object.values(g).forEach(a=>{
        if(out.length>=3)return;
        const x=Math.max(0,a.x1-pad),y=Math.max(0,a.y1-pad);
        out.push({type:'highlight',x:r2(100*x/W0),y:r2(100*y/H0),w:r2(100*(a.x2+pad-x)/W0),h:r2(100*(a.y2+pad-y)/H0)});
      });
      i+=tk.length-1;
    }
    if(out.length)break;
  }
  return out;
}
module.exports={scan,find};
function region(){
  return new Promise(res=>{
    const full={x:0,y:0,w:W0,h:H0};
    const cmd='xdotool getactivewindow getwindowpid; xdotool getactivewindow getwindowgeometry --shell';
    execFile('sh',['-c',cmd],{timeout:1500},(e,out)=>{
      if(e||!out)return res(full);
      const L=out.split('\n'),pid=+L[0],g={};
      L.forEach(l=>{const m=l.match(/^(X|Y|WIDTH|HEIGHT)=(-?\d+)/);if(m)g[m[1]]=+m[2];});
      if(pid===process.pid||g.WIDTH==null)return res(full);
      const x=Math.max(0,g.X),y=Math.max(0,g.Y);
      const w=Math.min(W0-x,g.WIDTH-(x-g.X)),h=Math.min(H0-y,g.HEIGHT-(y-g.Y));
      if(w<100||h<100)return res(full);
      res({x,y,w,h});
    });
  });
}
async function strip(i){
  const r=await region(),f='/tmp/lex_ocr_0.png';
  return new Promise(res=>{
    execFile('maim',['-g',r.w+'x'+r.h+'+'+r.x+'+'+r.y,f],err=>{
      if(err)return res([]);
      execFile('tesseract',[f,'stdout','--oem','1','--psm','11','tsv'],{env,maxBuffer:16*1024*1024},(e,out)=>{
        if(e)return res([]);
        const ws=parse(out,0,r.y,H0);
        ws.forEach(w=>{w.x+=r.x;});
        res(ws);
      });
    });
  });
}
function scan(force){
  if(pending)return pending;
  if(!force&&Date.now()-cache.t<1500)return Promise.resolve(cache);
  pending=Promise.all([...Array(N).keys()].map(strip)).then(r=>{
    pending=null;
    cache={t:Date.now(),words:[].concat(...r)};
    return cache;
  });
  return pending;
}
