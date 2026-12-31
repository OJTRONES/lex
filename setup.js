const {app,BrowserWindow,ipcMain}=require('electron');
const fs=require('fs'),path=require('path');
const run=require('util').promisify(require('child_process').execFile);
const bin=process.env.LEX_AGENT_BIN||'lexai';
const home=path.join(app.getPath('home'),'.lexai');
const envFile=process.env.LEX_ENV_FILE||path.join(home,'.env');
const read=f=>{try{return fs.readFileSync(f,'utf8')}catch(e){return ''}};
const has=k=>new RegExp('^'+k+'=[ \\t]*["\']?[^"\'\\s]','m').test(read(envFile));
function missing(){
  const block=(read(path.join(home,'config.yaml')).match(/^model:\r?\n((?:[ \t#].*\r?\n|\r?\n)*)/m)||[])[1]||'';
  const set=k=>new RegExp('^\\s+'+k+':\\s*["\']?[^"\'\\s#]','m').test(block);
  const n=[];
  if(!set('default')||!(set('api_key')||has('OPENAI_API_KEY'))) n.push('model');
  if(!has('OPENROUTER_API_KEY')) n.push('stt');
  if(!has('FISH_API_KEY')) n.push('fish');
  return n;
}
function saveEnv(k,v){
  if(!v) return;
  const lines=read(envFile).split('\n').filter(l=>l&&!l.startsWith(k+'='));
  lines.push(k+'='+v);
  fs.mkdirSync(path.dirname(envFile),{recursive:true});
  fs.writeFileSync(envFile,lines.join('\n')+'\n',{mode:0o600});
}
app.whenReady().then(()=>{
  const need=missing();
  if(!need.length) return;
  const win=new BrowserWindow({width:420,height:500,alwaysOnTop:true,autoHideMenuBar:true,
    webPreferences:{nodeIntegration:true,contextIsolation:false}});
  win.loadFile(path.join(__dirname,'setup.html'),{query:{need:need.join(',')}});
  win.on('closed',()=>{if(missing().length) app.quit()});
});
ipcMain.handle('setup-save',async(e,c)=>{
  try{
    if(c.url){
      for(const [k,v] of [['provider','custom'],['base_url',c.url],['default',c.model],['api_key',c.key]])
        await run(bin,['config','set','model.'+k,v]);
    }
    saveEnv('OPENROUTER_API_KEY',c.stt);
    saveEnv('FISH_API_KEY',c.fish);
    await run(bin,['gateway','restart'],{timeout:30000}).catch(()=>{});
    app.relaunch(); app.exit();
  }catch(err){return 'Failed. Check that '+bin+' is installed.';}
});
