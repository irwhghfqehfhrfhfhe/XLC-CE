'use strict';
const { app } = require('electron');
const path=require('path'), fs=require('fs'), os=require('os');
const ROOT='C:/Users/Administrator/WorkBuddy/2026-10-23-20-44-59/XLC-CE-SRC';
const DATA=path.join(os.tmpdir(),'xiaoc-dbg-'+process.pid);
function L(m){try{fs.appendFileSync(path.join(ROOT,'qa','out','xiaoc-dbg.log'),String(m)+'\n')}catch(_){}}
app.disableHardwareAcceleration();
app.whenReady().then(async ()=>{
  try{
    const core=require(path.join(ROOT,'assistant-core.js'));
    core.init({ROOT,DATA_DIR:DATA,APP_VERSION:'1.5.0',getConfig:()=>({gameDir:'C:/x',mem:4096,source:'bmclapi',username:'S',accounts:[]}),logLine:m=>L('[core] '+m),send(){},toast(){},showLauncherWindow(){},isLaunching:()=>false,launchGame:async()=>({started:true}),installGame:async()=>({started:true}),stopGame:async()=>({ok:true}),findInManifest:async()=>({})});
    const w=core.getWin();
    await new Promise(r=>setTimeout(r,1500));
    const info=await w.webContents.executeJavaScript('JSON.stringify({bodyText: document.body.innerText.slice(0,400), html: document.body.innerHTML.slice(0,300)})', true);
    L('[INFO] '+info);
    const r2=await w.webContents.executeJavaScript(`(async()=>{try{ await openPanel(); return 'ok'; }catch(e){ return 'ERR '+e.message+' | '+e.stack.split('\\n').slice(0,3).join(' < '); }})()`, true);
    L('[OPEN] '+r2);
    await new Promise(r=>setTimeout(r,600));
    const img=await w.webContents.capturePage();
    fs.writeFileSync(path.join(ROOT,'qa','out','dbg-panel.png'),img.toPNG());
    L('[DONE]');
    app.exit(0);
  }catch(e){L('[FAIL] '+(e&&e.stack||e));app.exit(3);}
});
