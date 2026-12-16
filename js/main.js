'use strict';
const gameCv=document.getElementById('game');
const CTX=gameCv.getContext('2d');
CTX.imageSmoothingEnabled=false;
const overCv=document.getElementById('overlay');
const OCTX=overCv.getContext('2d');
let OW=window.innerWidth, OH=window.innerHeight;
function resize(){ const w=window.innerWidth, h=window.innerHeight;
let sc=Math.floor(Math.min(w/CFG.W,h/CFG.H));
if(sc<1) sc=Math.min(w/CFG.W,h/CFG.H);
gameCv.style.width=Math.round(CFG.W*sc)+'px';
gameCv.style.height=Math.round(CFG.H*sc)+'px';
const dpr=Math.min(1.5,window.devicePixelRatio||1);
overCv.width=Math.round(w*dpr);
overCv.height=Math.round(h*dpr);
overCv.style.width=w+'px';
overCv.style.height=h+'px';
OCTX.setTransform(dpr,0,0,dpr,0,0);
OCTX.imageSmoothingEnabled=false;
OW=w; OH=h;
}
window.addEventListener('resize',resize);
function toGameX(e){ const r=gameCv.getBoundingClientRect();
return (e.clientX-r.left)/r.width*CFG.W;
}
window.addEventListener('pointermove',e=>{ if(e.target.closest('button')) return;
G.aimX=toGameX(e); G.aimOn=true;
});
window.addEventListener('pointerdown',e=>{ AudioSys.unlock();
if(e.target.closest('button')) return;
G.aimX=toGameX(e); G.aimOn=true;
if(G.mode==='shop'||G.mode==='route') return;
if(G.mode==='play') launchStuck();
else if(G.mode==='menu') startRun(true);
else if(G.mode==='pause') togglePause();
else if(G.mode==='over'&&performance.now()-G.overAt>800) startRun();
});
const keys={};
window.addEventListener('keydown',e=>{ if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].indexOf(e.code)>=0) e.preventDefault();
keys[e.code]=true;
AudioSys.unlock();
if(G.mode==='pick'||G.mode==='route'){ const di={Digit1:0,Digit2:1,Digit3:2}[e.code];
if(di!=null&&G.pickOffers&&G.pickOffers[di]){ const k=G.pickOffers[di].key;
if(G.mode==='route') applyRoute(k); else applyPick(k);
}
else if(e.code==='KeyM') AudioSys.toggleMute();
return;
}
if(e.code==='KeyM'){ AudioSys.toggleMute(); }
else if(e.code==='KeyF'){ G.showFps=!G.showFps; }
else if(e.code==='KeyP'||e.code==='Escape'){ togglePause(); }
else if(G.mode==='menu'){ if(e.code==='Enter'||e.code==='Space') startRun(true);
}else if(G.mode==='play'){ if(e.code==='Space') launchStuck();
}else if(G.mode==='over'&&performance.now()-G.overAt>800){ if(e.code==='Space'||e.code==='Enter'||e.code==='KeyR') startRun();
}
});
window.addEventListener('keyup',e=>{ keys[e.code]=false; });
window.addEventListener('blur',()=>{ if(G.mode==='play') togglePause(); });
let last=performance.now();
let lastDraw=0, hudFlip=false;
function loop(now){ const rawDt=(now-last)/1000;
const dt=Math.min(0.05,rawDt);
last=now;
G.fpsAcc=(G.fpsAcc||0)+rawDt; G.fpsN=(G.fpsN||0)+1;
if(G.fpsAcc>=0.5){ G.fpsVal=Math.round(G.fpsN/G.fpsAcc); G.fpsAcc=0; G.fpsN=0; }
if(G.freezeT>0){ G.freezeT-=dt;
}
else if(G.mode==='play'){ updateGame(dt*(G.finale?CFG.JUICE.finaleSlow:1)*(G.painT>0?0.6:1));
}
if(G.finale&&G.mode==='play'){ G.finale.t-=dt; if(G.finale.t<=0) G.finale=null; }
if(G.painT>0) G.painT-=dt;
if(G.freezeT<=0&&G.shakeT>0){ G.shakeT-=dt; if(G.shakeT<=0){ G.shakeT=0; G.shakeAmp=0; } }
if(G.flashT>0) G.flashT-=dt;
if(G.hurtT>0) G.hurtT-=dt;
if(G.toast&&G.toast.t>0) G.toast.t-=dt;
if(G.stamp){ G.stamp.t-=dt; if(G.stamp.t<=0) G.stamp=null; }
hudFlip=!hudFlip;
if(now-lastDraw>=15.5){ lastDraw=now; hudFlip=!hudFlip;
render();
if(hudFlip) renderOverlay();
}
requestAnimationFrame(loop);
}
buildSprites();
try{ G.best=+(localStorage.getItem('pxb_best')||0); }catch(err){ G.best=0; }
try{ G.bestDepth=+(localStorage.getItem('pxb_bestLv')||1)||1; }catch(err){ G.bestDepth=1; }
try{ AudioSys.muted=localStorage.getItem('pxb_mute')==='1'; }catch(err){}
try{ G.stats=JSON.parse(localStorage.getItem('pxb_stats')||'null')||{}; }catch(err){ G.stats={}; }
G.stats.maxCombo=G.stats.maxCombo||0; G.stats.games=G.stats.games||0;
function drawMenuArt(){ try{ const pic=PICTURES[G.picIdx%PICTURES.length];
const cv=document.getElementById('artCv');
const c2=cv.getContext('2d'); c2.imageSmoothingEnabled=false;
c2.fillStyle=pic.bg||BG_TILE; c2.fillRect(0,0,96,96);
const cols=pic.art[0].length, rows=pic.art.length;
const cell=Math.min(4,96/cols,96/rows);
const ox=(96-cols*cell)/2, oy=(96-rows*cell)/2;
for(let r=0;r<rows;r++)for(let cI=0;cI<cols;cI++){ const ch=pic.art[r][cI];
const cmap=pic.map||{};
c2.fillStyle=(ch==='.')?(pic.bg||BG_TILE):(cmap[ch]||cmap['1']);
c2.fillRect(ox+cI*cell,oy+r*cell,cell,cell);
}
document.getElementById('artName').textContent='本次图案：'+pic.name;
}catch(err){}
}
resetGame();
G.mode='menu';
refreshMenu();
drawMenuArt();
document.getElementById('btnStart').onclick=()=>{ AudioSys.unlock(); startRun(true); };
document.getElementById('btnAgain').onclick=()=>startRun(false);
document.getElementById('btnHome').onclick=()=>goMenu();
document.getElementById('btnResume').onclick=()=>togglePause();
resize();
requestAnimationFrame(loop);