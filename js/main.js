'use strict';
/* ============================================================
 * main.js —— 启动 / 自适应 / 输入 / 主循环
 * 鼠标/触屏统一走 Pointer Events，挡板跟手
 * ============================================================ */

const gameCv=document.getElementById('game');
const CTX=gameCv.getContext('2d');
CTX.imageSmoothingEnabled=false;

const overCv=document.getElementById('overlay');
const OCTX=overCv.getContext('2d');
let OW=window.innerWidth, OH=window.innerHeight;

function resize(){
 const w=window.innerWidth, h=window.innerHeight;
 let sc=Math.floor(Math.min(w/CFG.W,h/CFG.H));
 if(sc<1) sc=Math.min(w/CFG.W,h/CFG.H);
 gameCv.style.width=Math.round(CFG.W*sc)+'px';
 gameCv.style.height=Math.round(CFG.H*sc)+'px';
 const dpr=Math.min(1.5,window.devicePixelRatio||1);   // overlay 像素密度封顶，省一半清屏成本
 overCv.width=Math.round(w*dpr);
 overCv.height=Math.round(h*dpr);
 overCv.style.width=w+'px';
 overCv.style.height=h+'px';
 OCTX.setTransform(dpr,0,0,dpr,0,0);
 OCTX.imageSmoothingEnabled=false;
 OW=w; OH=h;
}
window.addEventListener('resize',resize);

/* ---------------- 指针（鼠标 + 触屏统一） ---------------- */

function toGameX(e){
 const r=gameCv.getBoundingClientRect();
 return (e.clientX-r.left)/r.width*CFG.W;
}
window.addEventListener('pointermove',e=>{
 if(e.target.closest('button')) return;
 G.aimX=toGameX(e); G.aimOn=true;
});
window.addEventListener('pointerdown',e=>{
 AudioSys.unlock();
 if(e.target.closest('button')) return;
 G.aimX=toGameX(e); G.aimOn=true;
 if(G.mode==='shop'||G.mode==='route') return;
 if(G.mode==='play') launchStuck();
 else if(G.mode==='menu') startRun();
 else if(G.mode==='pause') togglePause();
 else if(G.mode==='over'&&performance.now()-G.overAt>800) startRun();
});

/* ---------------- 键盘 ---------------- */

const keys={};
window.addEventListener('keydown',e=>{
 if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code)>=0) e.preventDefault();
 keys[e.code]=true;
 AudioSys.unlock();
 if(G.mode==='shop'){
  if(e.code==='Digit1') buyItem('life');
  else if(e.code==='Digit2') buyItem('wide');
  else if(e.code==='Digit3') buyItem('laser');
  else if(e.code==='Digit4') buyItem('fire');
  else if(e.code==='Space'||e.code==='Enter') startNextLevel();
  else if(e.code==='KeyM') AudioSys.toggleMute();
  return;
 }
 if(e.code==='KeyM'){ AudioSys.toggleMute(); }
 else if(e.code==='KeyF'){ G.showFps=!G.showFps; }
 else if(e.code==='KeyP'||e.code==='Escape'){ togglePause(); }
 else if(G.mode==='menu'){
  if(e.code==='Enter'||e.code==='Space') startRun();
 }else if(G.mode==='play'){
  if(e.code==='Space') launchStuck();
 }else if(G.mode==='over'&&performance.now()-G.overAt>800){
  if(e.code==='Space'||e.code==='Enter'||e.code==='KeyR') startRun();
 }
});
window.addEventListener('keyup',e=>{ keys[e.code]=false; });
window.addEventListener('blur',()=>{ if(G.mode==='play') togglePause(); });

/* ---------------- 主循环 ---------------- */

let last=performance.now();
let lastDraw=0, hudFlip=false;
function loop(now){
 const rawDt=(now-last)/1000;
 const dt=Math.min(0.05,rawDt);
 last=now;
 G.fpsAcc=(G.fpsAcc||0)+rawDt; G.fpsN=(G.fpsN||0)+1;
 if(G.fpsAcc>=0.5){ G.fpsVal=Math.round(G.fpsN/G.fpsAcc); G.fpsAcc=0; G.fpsN=0; }
 if(G.freezeT>0){
  G.freezeT-=dt;                 // 顿帧（hit-stop）：世界定格但继续渲染
 }
 else if(G.mode==='play'){
  // 8 终结慢镜：最后一击后时间放慢
  updateGame(dt*(G.finale?CFG.JUICE.finaleSlow:1)*(G.painT>0?0.6:1));
 }
 if(G.finale&&G.mode==='play'){ G.finale.t-=dt; if(G.finale.t<=0) G.finale=null; }
 if(G.painT>0) G.painT-=dt;
 if(G.freezeT<=0&&G.shakeT>0){ G.shakeT-=dt; if(G.shakeT<=0){ G.shakeT=0; G.shakeAmp=0; } }
 // 环境衰减：任何模式下都进行，防止结算/暂停画面冻结在震动/闪屏状态

 if(G.flashT>0) G.flashT-=dt;
 if(G.hurtT>0) G.hurtT-=dt;
 if(G.curseT>0) G.curseT-=dt;
 if(G.toast&&G.toast.t>0) G.toast.t-=dt;
 if(G.stamp){ G.stamp.t-=dt; if(G.stamp.t<=0) G.stamp=null; }
 // 渲染限帧：稳定 60fps（高刷屏省一半开销）；HUD 每 2 帧更新一次（30fps 足够）
 hudFlip=!hudFlip;
 if(now-lastDraw>=15.5){
  lastDraw=now; hudFlip=!hudFlip;
  render();
  if(hudFlip) renderOverlay();
 }
 requestAnimationFrame(loop);
}

/* ---------------- 启动 ---------------- */

buildSprites();
try{ G.best=+(localStorage.getItem('pxb_best')||0); }catch(err){ G.best=0; }
try{ G.bestLv=+(localStorage.getItem('pxb_bestLv')||1); }catch(err){ G.bestLv=1; }
try{ AudioSys.muted=localStorage.getItem('pxb_mute')==='1'; }catch(err){}
try{ G.stats=JSON.parse(localStorage.getItem('pxb_stats')||'null')||{}; }catch(err){ G.stats={}; }
G.stats.maxCombo=G.stats.maxCombo||0; G.stats.games=G.stats.games||0;
resetGame();
 (function(){ try{
  const pic=PICTURES[G.picIdx%PICTURES.length];
  const cv=document.getElementById('artCv');
  const c2=cv.getContext('2d'); c2.imageSmoothingEnabled=false;
  c2.fillStyle='#cfe9ee'; c2.fillRect(0,0,96,96);
  for(let r=0;r<pic.art.length;r++)for(let cI=0;cI<pic.art[r].length;cI++){
   const ch=pic.art[r][cI];
   const cmap={'1':pic.main,'2':pic.accent,'3':pic.dark,'4':pic.light,'.':pic.bg||'#757161'};
   c2.fillStyle=cmap[ch]||pic.main;
   c2.fillRect(cI*4,r*4,4,4);
  }
  document.getElementById('artName').textContent='本次图案：'+pic.name;
 }catch(err){} })();
G.mode='menu';
refreshMenu();

document.getElementById('btnStart').onclick=()=>{ AudioSys.unlock(); startRun(); };
document.getElementById('btnAgain').onclick=()=>startRun();
document.getElementById('btnHome').onclick=()=>goMenu();
document.getElementById('btnResume').onclick=()=>togglePause();

resize();
requestAnimationFrame(loop);
