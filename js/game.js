'use strict';
/* ============================================================
 * game.js v8 —— 无尽模式 + 进化双线
 * 进化线（每线 3 级，最多同时 2 条）：
 *  火球线：I 穿透 → II 溅射(十字) → III 爆裂(8 邻)
 *  护体线：I ×1 护体球 → II ×2 → III ×3（环绕主球自动碎砖）
 * 震动规则：消掉砖块才震——碰板后 0.75s 抑制窗内不震，
 *          且需砖间/墙间连弹 ≥2（碰板清零重新累计）
 * ============================================================ */

const $=id=>document.getElementById(id);

function shuffle(a){
 for(let i=a.length-1;i>0;i--){
  const j=(Math.random()*(i+1))|0;
  const t=a[i]; a[i]=a[j]; a[j]=t;
 }
 return a;
}

function compact(arr){ let w=0; for(let i=0;i<arr.length;i++){ if(!arr[i].dead) arr[w++]=arr[i]; } arr.length=w; return arr; }
function compactLife(arr){ let w=0; for(let i=0;i<arr.length;i++){ if(arr[i].life>0) arr[w++]=arr[i]; } arr.length=w; return arr; }

const G={ mode:'menu' };

function resetGame(){
 G.mode='play';
 G.score=0; G.lives=CFG.LIVES; G.depth=1;
 G.combo=0; G.comboT=0; G.maxCombo=0;
 G.evo={fire:0,orb:0}; G.orbs=[]; G.orbA=0;
 G.chunks=[]; G.ghosts=[]; G.rings=[]; G.shots=[]; G.bolts=[];
 G.picks={wide:0,life:0,multi:0,laser:0,slow:0,combo:0};
 G.speedFactor=1; G.comboBonus=0;
 G.lifeBought=0; G.fireLevel=false;
 G.flashT=0; G.freezeT=0; G.stamp=null;
  G.brickStreak=0; G.noShakeT=0;
 G.hurtT=0; G.painT=0;
 G.artIntro=0;
 G.finale=null; G.finisher=null;
 G.paddle={ x:CFG.W/2, y:CFG.PADDLE.y, h:CFG.PADDLE.h,
  w:CFG.PADDLE.w, wCur:CFG.PADDLE.w, wTarget:CFG.PADDLE.w,
  squash:0, wideT:0, widePerm:false,
  laser:false, laserT:0, vel:0, prevX:CFG.W/2 };
 G.slowT=0;
 G.balls=[]; G.bricks=[]; G.powers=[]; G.parts=[]; G.fx=[];
 G.formationTotal=0;
 G.clearing=false; G.clearT=0;
 G.aimX=null; G.aimOn=false;
 G.toast=null; G.overAt=0;
 spawnStuckBall();
 G.picDeck=[]; G.picIdx=nextPicture();
 G.formationTotal=spawnFormation(1);
}

/* ---------------- 编队生成（无尽） ---------------- */

function spawnFormation(depth){
 G.bricks=[];
 try{
  // 图案关：随机图案 → 像素格拆成砖块（一格=一块独立小方砖）
  G.picIdx=nextPicture();
  const pic=PICTURES[G.picIdx%PICTURES.length];
  G.picName=pic.name;
  const art=pic.art;
  const sub=(depth>=3)?2:1;                 // 深度 3 起每像素拆 4 块小砖
  const cw=CFG.BRICK.w, chh=CFG.BRICK.h;    // 每格像素的完整占地
  const bw=(cw/sub)|0, bh=(chh/sub)|0;      // 子砖尺寸
  const cols=art[0].length, rows=art.length;
  const ox=((CFG.W-cols*cw)/2)|0, oy=CFG.BRICK.oy;
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   const ch=art[r][c]||'.';
   const cmap={"1":pic.main,"2":pic.accent,"3":pic.dark,"4":pic.light,".":pic.bg||pic.light};
   const bc=cmap[ch]||pic.main;
   const isMetal=(depth>=4&&Math.random()<0.008);   /* 满铺后砖数增多，降概率保持金属密度 */
   for(let sy=0;sy<sub;sy++)for(let sx=0;sx<sub;sx++){
    const brick={ x:ox+c*cw+sx*bw, y:oy+r*chh+sy*bh, w:bw, h:bh,
     hp:(ch==='2')?2:1, tough:(ch==='2'), metal:isMetal,
     flash:0, dead:false, col:isMetal?"#757161":bc,
     v:((r*7+c*13+sy*5+sx*3)%3)-1 };   /* 同色微差变体：-1/0/1，打散砖条感 */
    if(brick.metal){ brick.hp=Infinity; }
    G.bricks.push(brick);
   }
  }
  G.brickW=bw; G.brickH=bh;
  G.picRect={x:ox,y:oy,w:cols*cw,h:rows*chh};
  if(G.bricks.length===0){ throw new Error("empty picture"); }
 }catch(err){
  // 兜底：经典网格阵（任何异常都不至于无砖可打）
  G.picName="经典阵";
  G.picRect=null;
  G.brickW=20; G.brickH=10;
  const bw=20, bh=10, cols=12;
  const rows=Math.min(8,3+depth);
  const ox=((CFG.W-cols*bw)/2)|0, oy=64;
  const pal=["#d04648","#597dce","#6daa2c","#d27d2c","#8595a1","#dad45e","#6dc2ca"];
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
   if((r+c)%7===6){ continue; }
   const metal=(depth>=4&&(r*5+c)%29===0);
   const brick={ x:ox+c*bw, y:oy+r*bh, w:bw, h:bh,
    hp:1, tough:false, metal:metal,
    flash:0, dead:false, col:metal?"#757161":pal[r%7] };
   if(brick.metal){ brick.hp=Infinity; }
   G.bricks.push(brick);
  }
 }
 return breakableLeft();
}

function nextPicture(){
 try{
  if(!Array.isArray(PICTURES)||PICTURES.length===0){ return 0; }
  if(G.picDeck.length===0){ G.picDeck=PICTURES.map((p,i)=>i); shuffle(G.picDeck); }
  return G.picDeck.pop();
 }catch(err){ return 0; }
}

function breakableLeft(){
 let n=0;
 for(const k of G.bricks) if(!k.dead&&!k.metal) n++;
 return n;
}

function descentNothing(){}   // 占位：本模式砖阵静止

/* ---------------- 球 ---------------- */

function ballSpeedBase(){
 return Math.min(CFG.BALL.maxSpeed, CFG.BALL.speed+7*(G.depth-1));
}

function spawnStuckBall(){
 G.balls.push({ x:G.paddle.x, y:G.paddle.y-G.paddle.h/2-CFG.BALL.r-1,
  vx:0, vy:0, speed:ballSpeedBase(), stuck:true, stuckT:0, trail:[],
  dead:false, flash:0, fire:G.fireLevel, sqT:0, sqMode:'',
  lastContact:'paddle' });
}

function launchBall(b){
 const tilt=Math.max(-32,Math.min(32,(G.paddle.vel||0)*0.12));
 const a=(-90+tilt+(Math.random()*8-4))*Math.PI/180;
 b.stuck=false;
 b.vx=Math.cos(a)*b.speed;
 b.vy=Math.sin(a)*b.speed;
 AudioSys.paddle();
}

function launchStuck(){
 for(const b of G.balls){ if(b.stuck){ launchBall(b); break; } }
}

function normalizeBall(b){
 const l=Math.hypot(b.vx,b.vy)||1;
 b.vx*=b.speed/l; b.vy*=b.speed/l;
}

function squashBall(b,mode){
 b.sqT=0.07; b.sqMode=mode;
}

function collideWalls(b){
 const r=CFG.BALL.r;
 // 撞墙：不震，也不打断砖间连弹链
 if(b.x-r<CFG.XL){ b.x=CFG.XL+r; b.vx=Math.abs(b.vx); b.flash=0.05; squashBall(b,'x'); AudioSys.wall(); }
 if(b.x+r>CFG.XR){ b.x=CFG.XR-r; b.vx=-Math.abs(b.vx); b.flash=0.05; squashBall(b,'x'); AudioSys.wall(); }
 if(b.y-r<CFG.TOP){ b.y=CFG.TOP+r; b.vy=Math.abs(b.vy); b.flash=0.05; squashBall(b,'y'); AudioSys.wall(); }
 if(Math.abs(b.vy)<b.speed*0.18){
  const s=b.vy===0?(Math.random()<0.5?-1:1):Math.sign(b.vy);
  b.vx=(b.vx===0?(Math.random()<0.5?-1:1):Math.sign(b.vx))*b.speed*0.95;
  b.vy=s*b.speed*0.3;
  normalizeBall(b);
 }
}

function collidePaddle(b){
 const p=G.paddle, r=CFG.BALL.r;
 if(b.vy<=0) return;
 if(b.y+r<p.y-p.h/2||b.y-r>p.y+p.h/2) return;
 const hw=p.wCur/2+r;
 if(Math.abs(b.x-p.x)>hw) return;
 b.y=p.y-p.h/2-r;
 const off=Math.max(-1,Math.min(1,(b.x-p.x)/hw));
 let ang=-90+off*55;
 ang+=Math.max(-38,Math.min(38,(p.vel||0)*0.10)); // 挥拍切球
 ang=Math.max(-150,Math.min(-30,ang));
 const rad=ang*Math.PI/180;
 b.vx=Math.cos(rad)*b.speed;
 b.vy=Math.sin(rad)*b.speed;
 b.speed=Math.min(CFG.BALL.maxSpeed,b.speed+CFG.BALL.accelPaddle);
 b.flash=0.06;
 b.lastContact='paddle';
 G.shakeT=0; G.shakeAmp=0;   // 碰板：回弹消除不震，震动立即停止
  G.brickStreak=0;            // 碰板清零连弹：需重新砖间连弹>=2才震
 squashBall(b,'y');
 p.squash=0.12;
 AudioSys.paddle();
}

function collideBricks(b){
 const r=CFG.BALL.r;
 for(const k of G.bricks){
  if(k.dead) continue;
  const cx=Math.max(k.x,Math.min(b.x,k.x+k.w));
  const cy=Math.max(k.y,Math.min(b.y,k.y+k.h));
  const dx=b.x-cx, dy=b.y-cy;
  if(dx*dx+dy*dy>r*r) continue;
  b.flash=0.06;
  if(b.fire){
   G.brickStreak=(G.brickStreak||0)+1;   // 先累加再判定：让连弹>=2 正确生效
   hitBrick(k,b);
   b.lastContact='brick';
   continue;
  }
  const px=(k.w/2+r)-Math.abs(b.x-(k.x+k.w/2));
  const py=(k.h/2+r)-Math.abs(b.y-(k.y+k.h/2));
  if(px<py){
   b.vx=b.x<(k.x+k.w/2)?-Math.abs(b.vx):Math.abs(b.vx);
   squashBall(b,'x');
  }else{
   b.vy=b.y<(k.y+k.h/2)?-Math.abs(b.vy):Math.abs(b.vy);
   squashBall(b,'y');
  }
  G.brickStreak=(G.brickStreak||0)+1;   // 先累加再判定：让连弹>=2 正确生效
  hitBrick(k,b);
  b.lastContact='brick';
  b.speed=Math.min(CFG.BALL.maxSpeed,b.speed+CFG.BALL.accelBrick);
  break;
 }
}

function updateBalls(dt){
 const mul=G.slowT>0?0.6:1;
 const sf=G.speedFactor;
 for(const b of G.balls){
  b.flash-=dt; b.sqT-=dt;
  if(b.stuck){
   b.x=G.paddle.x;
   b.y=G.paddle.y-G.paddle.h/2-CFG.BALL.r-1;
   b.stuckT+=dt;
   if(b.stuckT>1.8) launchBall(b);
   continue;
  }
  b.speed=Math.min(CFG.BALL.maxSpeed,b.speed+CFG.BALL.rampSpeed*sf*dt);
  const dist=b.speed*mul*sf*dt;
  const steps=Math.max(1,Math.ceil(dist/3));
  const stepLen=dist/steps;
  for(let i=0;i<steps;i++){
   const l=Math.hypot(b.vx,b.vy)||1;
   b.x+=b.vx/l*stepLen;
   b.y+=b.vy/l*stepLen;
   collideWalls(b);
   collidePaddle(b);
   collideBricks(b);
   if(b.y-CFG.BALL.r>CFG.H+2){ b.dead=true; break; }
  }
  normalizeBall(b);
  b.trail.push({x:b.x,y:b.y});
  while(b.trail.length>CFG.JUICE.trailLen) b.trail.shift();
 }
 const before=G.balls.length;
 G.balls=G.balls.filter(b=>!b.dead);
 if(before>0&&G.balls.length===0){
  G.combo=0; G.comboT=0;
  G.lives--;
  G.hurtT=0.45; G.painT=0.5;
  AudioSys.lose();
  if(navigator.vibrate){ try{ navigator.vibrate(60); }catch(err){} }
  if(G.lives<=0){ gameOver(); return; }
  spawnStuckBall();
  G.toast={txt:'剩余生命 '+G.lives,t:1.4};
 }
}

/* ---------------- 砖块 / 得分 ---------------- */

function hitBrick(k,src){
 if(k.metal){
  if(src) src.lastContact='brick';   // 金属砖也是砖面接触
  AudioSys.wall(); return;
 }
 k.hp--;
 if(k.hp<=0){
  k.dead=true;
  G.combo++;
  G.comboT=CFG.COMBO_WINDOW+0.5*(G.picks.combo||0);
  if(G.combo>G.maxCombo) G.maxCombo=G.combo;
  const pts=10+2*Math.min(G.combo,25)+(k.tough?10:0);
  G.score+=pts;
  G.fx.push({x:k.x+k.w/2-4,y:k.y,vy:-26,life:0.8,txt:String(pts),
   color:G.combo>=5?'#dad45e':'#deeed6',scale:G.combo>=10?2:1});
  G.ghosts.push({x:k.x,y:k.y,w:k.w,h:k.h,
   life:CFG.JUICE.ghostFrames/60, max:CFG.JUICE.ghostFrames/60});
  spawnChunks(k,src);
  burst(k);
  if(src&&src.fire&&G.evo.fire>=2&&!src.splash) fireSplash(k,src);
  if(Math.random()<CFG.POWER_CHANCE) dropPower(k);
  AudioSys.brick(G.combo);
  G.freezeT=Math.max(G.freezeT,CFG.JUICE.hitstopFrames/60);
  // 震动规则：消掉砖块才震；需砖间/墙间连弹 ≥2（碰板清零），幅度随连弹增加
  if(G.noShakeT<=0&&G.brickStreak>=2){
   G.shakeT=0.15;
   G.shakeAmp=Math.min(5,2+G.brickStreak*1.2);
  }
  if(G.combo%5===0){
   G.flashT=0.16;
   G.stamp={txt:'×'+G.combo,t:0.7,max:0.7};
   AudioSys.milestone(G.combo);
   if(navigator.vibrate){ try{ navigator.vibrate(30); }catch(err){} }
  }
  if(!G.finale&&!G.clearing&&!G.finisher&&breakableLeft()===0){
   G.finale={x:k.x+k.w/2,y:k.y+k.h/2,
    t:CFG.JUICE.finaleDur,dur:CFG.JUICE.finaleDur};
   G.flashT=Math.max(G.flashT,0.25);
   G.freezeT=Math.max(G.freezeT,CFG.JUICE.hitstopMileFrames/60);
   AudioSys.finale();
  }
 }else{
  k.flash=0.12;
  G.score+=4;
  G.freezeT=Math.max(G.freezeT,0.012);
  AudioSys.crack();
 }
}

function spawnChunks(k,src){
 const col=k.col||"#dad45e";
 for(let i=0;i<CFG.JUICE.chunkCount;i++){
  G.chunks.push({
   x:k.x+1+Math.random()*(k.w-3), y:k.y+1+Math.random()*(k.h-3),
   vx:(src?src.vx*0.3:0)+(Math.random()*2-1)*90,
   vy:(src?src.vy*0.3:0)-70-Math.random()*90,
   s:2+((Math.random()*2)|0),
   color:Math.random()<0.8?col:'#deeed6',
   life:0.5+Math.random()*0.3
  });
 }
 if(G.chunks.length>380) G.chunks.splice(0,G.chunks.length-380);
}

function burst(k){
 const col=k.col||"#dad45e";
 for(let i=0;i<6;i++){
  G.parts.push({x:k.x+Math.random()*k.w,y:k.y+Math.random()*k.h,
   vx:(Math.random()*2-1)*90, vy:(Math.random()*2-1)*90-25,
   life:0.32+Math.random()*0.28, color:Math.random()<0.7?col:'#deeed6'});
 }
}

/* 火球溅射：II 波及十字 4 邻；III 波及周围 8 格 */
function fireSplash(k,src){
 const R=(G.evo.fire>=3)?1:0;
 const BW=G.brickW||CFG.BRICK.w, BH=G.brickH||CFG.BRICK.h;
 for(const m of G.bricks){
  if(m.dead||m===k) continue;
  const dc=Math.round((m.x-k.x)/BW);
  const dr=Math.round((m.y-k.y)/BH);
  if(dr===0&&dc===0) continue;
  const ax=Math.abs(dc), ay=Math.abs(dr);
  if(ax>1||ay>1) continue;
  const inR=(R>=1)?true:(ax+ay===1);
  if(!inR) continue;
  hitBrick(m,{vx:src?src.vx:0,vy:src?src.vy:-200,lastContact:'brick',splash:true});
 }
}

/* ---------------- 道具（场上掉落） ---------------- */

function dropPower(k){
 const r=Math.random(); let t;
 if(r<0.34) t='wide';
 else if(r<0.62) t='multi';
 else if(r<0.88) t='slow';
 else t='life';
 if(t==='life'&&G.lives>=5) t='wide';
 G.powers.push({x:k.x+k.w/2,y:k.y+k.h/2,type:t,t:0,dead:false});
}

function applyPower(t){
 AudioSys.power();
 if(t==='wide'){
  G.paddle.wideT=Math.max(G.paddle.wideT,18);
  G.toast={txt:'挡板加宽！',t:1.2};
 }else if(t==='multi'){
  const src=G.balls[0];
  if(src&&G.balls.length<6){
   const baseA=src.stuck?-Math.PI/2:Math.atan2(src.vy,src.vx);
   for(const da of [-0.45,0.45]){
    const a=baseA+da;
    G.balls.push({x:src.x,y:src.y,vx:Math.cos(a)*src.speed,vy:Math.sin(a)*src.speed,
     speed:src.speed,stuck:false,stuckT:0,trail:[],dead:false,
     flash:0,fire:src.fire,sqT:0,sqMode:'',lastContact:src.lastContact});
   }
  }
  G.toast={txt:'一分为三！',t:1.2};
 }else if(t==='slow'){
  G.slowT=8;
  G.toast={txt:'慢速！',t:1.2};
 }else if(t==='life'){
  G.lives=Math.min(5,G.lives+1);
  G.toast={txt:'+1 生命！',t:1.2};
 }
}

function updatePowers(dt){
 const p=G.paddle;
 for(const u of G.powers){
  u.t+=dt; u.y+=62*dt;
  if(u.y>p.y-p.h/2-6&&u.y<p.y+p.h&&Math.abs(u.x-p.x)<p.wCur/2+8){
   u.dead=true; applyPower(u.type);
  }else if(u.y>CFG.H+10) u.dead=true;
 }
 G.powers=G.powers.filter(u=>!u.dead);
}

/* ---------------- 激光 ---------------- */

function updateLaser(dt){
 const p=G.paddle;
 if(!p.laser) return;
 p.laserT-=dt;
 if(p.laserT<=0){
  p.laserT=0.7;
  G.shots.push({x:p.x-p.wCur/2+3,y:p.y-6,dead:false},
               {x:p.x+p.wCur/2-3,y:p.y-6,dead:false});
  AudioSys.laser();
 }
 for(const s of G.shots){
  s.y-=300*dt;
  if(s.y<CFG.TOP-10){ s.dead=true; continue; }
  for(const k of G.bricks){
   if(k.dead) continue;
   if(s.x>k.x-1&&s.x<k.x+k.w+1&&s.y<k.y+k.h&&s.y>k.y-2){
    hitBrick(k,{vx:0,vy:-260});
    s.dead=true;
    break;
   }
  }
 }
 G.shots=G.shots.filter(s=>!s.dead);
}

/* ---------------- 主更新 ---------------- */

function updateGame(dt){
 if(G.toast) G.toast.t-=dt;
 const p=G.paddle;
 if(p.wideT>0) p.wideT-=dt;
 if(G.slowT>0) G.slowT-=dt;
 let wt=CFG.PADDLE.w;
 if(p.wideT>0) wt*=1.5;
 if(p.widePerm) wt*=1.5;
 if(G.picks.wide) wt*=(1+0.2*G.picks.wide);
 p.wTarget=wt;
 p.wCur+=(p.wTarget-p.wCur)*Math.min(1,10*dt);
 p.squash-=dt;

 let kv=0;
 if(keys['ArrowLeft']||keys['KeyA']) kv-=1;
 if(keys['ArrowRight']||keys['KeyD']) kv+=1;
 if(kv) p.x+=kv*CFG.PADDLE.keyspeed*dt;
 else if(G.aimOn&&G.aimX!=null) p.x=G.aimX;
 p.x=Math.max(CFG.XL+p.wCur/2,Math.min(CFG.XR-p.wCur/2,p.x));
 const pvx=(p.x-p.prevX)/Math.max(dt,0.001);
 p.vel=p.vel*0.7+pvx*0.3;
 p.prevX=p.x;

 updateLaser(dt);
 updateBalls(dt);
 if(G.mode!=='play') return;
 updatePowers(dt);
 // 护体球：环绕主球，接触即碎砖
 const nOrb=G.evo.orb;
 while(G.orbs.length<nOrb){ G.orbs.push({a0:G.orbs.length*2.09,x:G.paddle.x,y:G.paddle.y-20}); }
 if(G.orbs.length>nOrb) G.orbs.length=nOrb;
 if(G.evo.orb>0){
  const main=G.balls.find(b=>!b.stuck)||G.balls[0];
  if(main){
   G.orbA+=3.4*dt;
   for(const o of G.orbs){
    o.x=main.x+Math.cos(G.orbA+o.a0)*24;
    o.y=main.y+Math.sin(G.orbA+o.a0)*24;
    o.x=Math.max(CFG.XL+3,Math.min(CFG.XR-3,o.x));
    o.y=Math.max(CFG.TOP+3,Math.min(CFG.H-8,o.y));
    for(const k of G.bricks){
     if(k.dead||k.metal) continue;
     if(o.x>k.x-3&&o.x<k.x+k.w+3&&o.y>k.y-3&&o.y<k.y+k.h+3){
      hitBrick(k,{vx:Math.cos(G.orbA+o.a0)*150,vy:Math.sin(G.orbA+o.a0)*150,
       stuck:false,lastContact:'brick'});
      break;
     }
    }
   }
  }
 }
 updateFx(dt);
 for(const k of G.bricks) if(k.flash>0) k.flash-=dt;
 if(G.comboT>0){ G.comboT-=dt; if(G.comboT<=0) G.combo=0; }

 // 残局终结爆破
 const left=breakableLeft();
 if(!G.finale&&!G.clearing&&!G.finisher&&left>0&&left<=CFG.FINISHER.trigger){
  const list=G.bricks.filter(b=>!b.dead&&!b.metal);
  if(list.length>0){
   G.finisher={list:list,t:0.5,idx:0,bonus:Math.min(30,G.combo)};
   G.toast={txt:'终结爆破！',t:1.2};
   G.flashT=Math.max(G.flashT,0.15);
   AudioSys.milestone(Math.max(10,G.combo));
  }
 }
 if(G.finisher){
  G.finisher.t-=dt;
  if(G.finisher.t<=0){
   G.finisher.t=CFG.FINISHER.interval;
   const k=G.finisher.list[G.finisher.idx];
   if(k&&!k.dead){
    G.bolts.push({x1:G.paddle.x,y1:G.paddle.y-8,
     x2:k.x+k.w/2,y2:k.y+k.h/2,life:0.16,max:0.16});
    AudioSys.laser();
    hitBrick(k,{vx:0,vy:-300});
   }
   G.finisher.idx++;
   if(G.finisher.idx>=G.finisher.list.length){
    const bonus=G.finisher.bonus;
    G.score+=bonus*10;
    G.toast={txt:'终结奖励 +'+(bonus*10)+' 分！',t:1.6};
    G.finisher=null;
   }
  }
 }

 // 编队清空 → 深度+1 → 阶段三选一
 if(!G.finale&&!G.clearing&&!G.finisher&&breakableLeft()===0){
  G.clearing=true; G.clearT=1.0;
  const cb=100*G.depth;
  G.score+=cb;
  G.toast={txt:'阶段完成！ +'+cb+' 分',t:1.0};
  AudioSys.clear();
 }
 if(G.clearing){
  G.clearT-=dt;
  if(G.clearT<=0){
   G.clearing=false;
   G.depth++;
 G.picIdx=nextPicture();
   G.formationTotal=spawnFormation(G.depth);
   openPick();
  }
 }
}

function updateFx(dt){
 for(const f of G.fx){ f.life-=dt; f.y+=f.vy*dt; }
 G.fx=G.fx.filter(f=>f.life>0);
 for(const q of G.parts){
  q.life-=dt; q.x+=q.vx*dt; q.y+=q.vy*dt;
  q.vx*=0.92; q.vy*=0.92;
 }
 G.parts=G.parts.filter(q=>q.life>0);
 for(const ch of G.chunks){
  ch.life-=dt; ch.vy+=480*dt;
  ch.x+=ch.vx*dt; ch.y+=ch.vy*dt;
 }
 G.chunks=G.chunks.filter(c=>c.life>0);
 for(const g of G.ghosts) g.life-=dt;
 G.ghosts=G.ghosts.filter(g=>g.life>0);
 for(const g of G.rings){ g.life-=dt; g.r+=170*dt; }
 G.rings=G.rings.filter(g=>g.life>0);
 for(const bo of G.bolts) bo.life-=dt;
 G.bolts=G.bolts.filter(b=>b.life>0);
 if(G.flashT>0) G.flashT-=dt;
 if(G.hurtT>0) G.hurtT-=dt;
 if(G.artIntro>0) G.artIntro-=dt;
 if(G.stamp){ G.stamp.t-=dt; if(G.stamp.t<=0) G.stamp=null; }
}

/* ---------------- 阶段三选一（进化线 + 通用） ---------------- */

const EVOS={
 fire1:{line:'fire',lv:1,name:'火球 I · 穿透',desc:'球可穿透砖块',icon:'iconFire'},
 fire2:{line:'fire',lv:2,name:'火球 II · 溅射',desc:'火球消除时波及上下左右砖块',icon:'iconFire'},
 fire3:{line:'fire',lv:3,name:'火球 III · 爆裂',desc:'溅射扩大到周围 8 格',icon:'iconFire'},
 orb1:{line:'orb',lv:1,name:'护体球 I',desc:'护体球环绕主球自动碎砖',icon:'orb'},
 orb2:{line:'orb',lv:2,name:'护体球 II',desc:'护体球增至 2 颗',icon:'orb'},
 orb3:{line:'orb',lv:3,name:'护体球 III',desc:'护体球增至 3 颗',icon:'orb'}
};

function pickAvailable(it){
 if(G.picks[it.id]>=it.max) return false;
 if(it.id==='life'&&G.lives>=5) return false;
 if(it.id==='multi'&&G.balls.length>=6) return false;
 if(it.id==='laser'&&G.paddle.laser) return false;
 return true;
}

function buildPickOffers(){
 const out=[]; const used={};
 const active=(G.evo.fire>0?1:0)+(G.evo.orb>0?1:0);
 const evo=[];
 if(G.evo.fire===0&&active<2) evo.push({key:'fire1',name:'火球 I · 穿透',desc:'球可穿透砖块',icon:'iconFire'});
 if(G.evo.fire===1) evo.push({key:'fire2',name:'火球 II · 溅射',desc:'火球消除时波及上下左右砖块',icon:'iconFire'});
 if(G.evo.fire===2) evo.push({key:'fire3',name:'火球 III · 爆裂',desc:'溅射扩大到周围 8 格',icon:'iconFire'});
 if(G.evo.orb===0&&active<2) evo.push({key:'orb1',name:'护体球 I',desc:'护体球环绕主球自动碎砖',icon:'orb'});
 if(G.evo.orb===1) evo.push({key:'orb2',name:'护体球 II',desc:'护体球增至 2 颗',icon:'orb'});
 if(G.evo.orb===2) evo.push({key:'orb3',name:'护体球 III',desc:'护体球增至 3 颗',icon:'orb'});
 shuffle(evo);
 const uni=PICKS.filter(pickAvailable).map(p=>({key:p.id,name:p.name,desc:p.desc,icon:p.icon}));
 shuffle(uni);
 for(const e of evo){ if(out.length>=3) break; out.push(e); used[e.key]=1; }
 for(const u of uni){ if(out.length>=3) break; if(used[u.key]) continue; out.push(u); used[u.key]=1; }
 for(const e of evo){ if(out.length>=3) break; if(!out.find(o=>o.key===e.key)) out.push(e); }
 return out.slice(0,3);
}

function openPick(){
 G.mode='pick';
 const offers=buildPickOffers();
 if(offers.length===0){ G.mode='play'; G.toast={txt:'本阶段无可用强化',t:1.2}; return; }
 G.pickOffers=offers;
 $('pickTitle').textContent='深度 '+G.depth+' · 阶段奖励';
 renderPickCards();
 $('pickScreen').classList.remove('hidden');
}

function applyPick(key){
 if(G.mode!=='pick') return;
 if(key==='fire1'){ G.evo.fire=1; for(const b of G.balls){ b.fire=true; } G.fireLevel=true; }
 else if(key==='fire2'){ G.evo.fire=2; }
 else if(key==='fire3'){ G.evo.fire=3; }
 else if(key==='orb1'){ G.evo.orb=1; }
 else if(key==='orb2'){ G.evo.orb=2; }
 else if(key==='orb3'){ G.evo.orb=3; }
 else if(key==='wide'){ G.picks.wide++; }
 else if(key==='life'){ G.picks.life++; G.lives=Math.min(5,G.lives+1); }
 else if(key==='multi'){ G.picks.multi++; spawnPickBall(); }
 else if(key==='slow'){ G.picks.slow++; G.speedFactor=Math.max(0.76,1-0.08*G.picks.slow); }
 else if(key==='combo'){ G.picks.combo++; }
 else if(key==='laser'){ G.picks.laser=1; G.paddle.laser=true; G.paddle.laserT=0.3; }
 else return;
 const nm=(EVOS[key]?EVOS[key].name:key);
 G.paddle.wTarget=CFG.PADDLE.w*(G.paddle.widePerm?1.5:1)*(1+0.2*G.picks.wide);
 AudioSys.buy();
 $('pickScreen').classList.add('hidden');
 G.mode='play';
 G.toast={txt:nm+'！',t:1.3};
}

function spawnPickBall(){
 if(G.balls.length>=6) return;
 const a=-Math.PI/2+(Math.random()*0.6-0.3);
 G.balls.push({x:G.paddle.x,y:G.paddle.y-10,
  vx:Math.cos(a)*ballSpeedBase(),vy:Math.sin(a)*ballSpeedBase(),
  speed:ballSpeedBase(),stuck:false,stuckT:0,trail:[],dead:false,
  flash:0,fire:G.fireLevel,sqT:0,sqMode:'',lastContact:'paddle'});
}

function renderPickCards(){
 const list=$('pickList');
 list.innerHTML='';
 (G.pickOffers||[]).forEach((it,idx)=>{
  const row=document.createElement('div'); row.className='srow';
  const cv=document.createElement('canvas'); cv.width=36; cv.height=36;
  cv.className='sicon';
  const c2=cv.getContext('2d'); c2.imageSmoothingEnabled=false;
  const s=SPRITES[it.icon];
  const sc=Math.max(2,Math.floor(28/Math.max(s.width,s.height)));
  const dw=s.width*sc, dh=s.height*sc;
  c2.drawImage(s,0,0,s.width,s.height,(36-dw)/2,(36-dh)/2,dw,dh);
  row.appendChild(cv);
  const info=document.createElement('div'); info.className='sinfo';
  const nm=document.createElement('div'); nm.className='sname';
  nm.textContent=(idx+1)+'. '+it.name;
  const ds=document.createElement('div'); ds.className='sdesc'; ds.textContent=it.desc;
  info.appendChild(nm); info.appendChild(ds);
  row.appendChild(info);
  const btn=document.createElement('button'); btn.className='sbuy';
  btn.textContent='选择';
  btn.onclick=()=>{ if(G.mode==="route") applyRoute(it.key); else applyPick(it.key); };
  row.appendChild(btn);
  list.appendChild(row);
 });
}

/* ---------------- 结算 ---------------- */

/* ---------------- 开局强化路线 ---------------- */

function routeOffers(){
 return [
  {key:'fire1',name:'火球路线',desc:'立即解锁火球 I（穿透）',icon:'iconFire'},
  {key:'orb1',name:'护体路线',desc:'立即解锁护体球 I（环绕碎砖）',icon:'orb'},
  {key:'balance',name:'均衡路线',desc:'+1 生命 · 挡板加宽 20%',icon:'heart'}
 ];
}

function openRoutePick(){
 G.mode='route';
 G.pickOffers=routeOffers();
  document.getElementById('pickTitle').textContent='选择强化路线';
 renderPickCards(true);
  document.getElementById('pickScreen').classList.remove('hidden');
}

function applyRoute(key){
 if(G.mode!=='route') return;
 if(key==='fire1'){ G.evo.fire=1; G.fireLevel=true; for(const b of G.balls){ b.fire=true; } }
 else if(key==='orb1'){ G.evo.orb=1; }
 else { G.lives=Math.min(5,G.lives+1); G.picks.wide++; }
 AudioSys.buy();
  document.getElementById('pickScreen').classList.add('hidden');
 G.mode='play';
 G.artIntro=2.5;
 const nm=(key==='fire1')?'火球路线':((key==='orb1')?'护体路线':'均衡路线');
 G.toast={txt:nm+'！',t:1.5};
}

function gameOver(){
 G.mode='over';
 G.overAt=performance.now();
 AudioSys.over();
 G.stats.games++;
 G.stats.maxCombo=Math.max(G.stats.maxCombo,G.maxCombo);
 G.stats.bestDepth=Math.max(G.stats.bestDepth||1,G.depth);
 try{ localStorage.setItem('pxb_stats',JSON.stringify(G.stats)); }catch(err){}
 let rec=false;
 if(G.score>(G.best||0)){
  G.best=G.score; rec=true;
  try{ localStorage.setItem('pxb_best',String(G.best)); }catch(err){}
 }
 if(G.depth>(G.bestDepth||1)){
  G.bestDepth=G.depth;
  try{ localStorage.setItem('pxb_bestLv',String(G.bestDepth)); }catch(err){}
 }
 $('goScore').textContent=String(G.score);
 $('goStats').innerHTML='到达 <b>深度 '+G.depth+'</b> · 最高连击 <b>×'+G.maxCombo+'</b>';
 $('goRecord').classList.toggle('hidden',!rec);
 $('overScreen').classList.remove('hidden');
}

/* ---------------- 流程控制 ---------------- */

function startRun(){
 ['menuScreen','overScreen','pauseScreen','pickScreen'].forEach(id=>$(id).classList.add('hidden'));
 resetGame();
 openRoutePick();
 AudioSys.click();
}

function goMenu(){
 ['overScreen','pauseScreen','pickScreen'].forEach(id=>$(id).classList.add('hidden'));
 resetGame();
 G.mode='menu';
 refreshMenu();
 $('menuScreen').classList.remove('hidden');
}

function togglePause(){
 if(G.mode==='play'){ G.mode='pause'; $('pauseScreen').classList.remove('hidden'); }
 else if(G.mode==='pause'){ G.mode='play'; $('pauseScreen').classList.add('hidden'); }
}

function refreshMenu(){
 $('bestMenu').textContent=(G.best>0||G.bestDepth>1)
  ?('最高分 '+G.best+' · 最深 '+G.bestDepth):'';
 $('statMenu').textContent='历史最高连击 ×'+G.stats.maxCombo+' · 已玩 '+G.stats.games+' 局';
}
