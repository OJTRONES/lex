const local=/^(127\.0\.0\.1|localhost)(:\d+)?$/;
module.exports=(q,r)=>{
  const h=q.headers,ua=h['user-agent']||'';
  let ok=local.test(h.host||'');
  if(ok&&ua.includes('Mozilla')&&!ua.includes('Electron')){
    if(h.origin) ok=local.test(h.origin.replace(/^https?:\/\//,''));
    else ok=h['sec-fetch-site']!=='cross-site';
  }
  if(!ok){r.statusCode=403;r.end()}
  return ok;
};
