'use strict';
/* ============================================================
 * render.js —— 像素世界渲染（270×440 buffer）+ 全分辨率 HUD
 * 震屏：脉冲制（shakeT/shakeAmp），只有"空中消除"与"撞墙"触发
 * ============================================================ */

function txt(c,s,x,y,size,color,align,weight){
 c.font=(weight||'bold')+' '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';
 c.textAlign=align||'left';
 c.textBaseline='top';
 c.fillStyle='rgba(20,12,28,0.9)';
 c.fillText(s,x+2,y+2);
 c.fillStyle=color;
 c.fillText(s,x,y);
}
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }

function render(){
 const c=CTX;
 c.fillStyle='#140c1c';
 c.fillRect(0,0,CFG.W,CFG.H);
 // 深度 1：本次远征的守护者画像（背景展示）
 if(G.depth===1&&ARTWORKS&&ARTWORKS[G.artIdx]){
  c.globalAlpha=0.15;
  c.drawImage(ARTWORKS[G.artIdx],CFG.W/2-72,CFG.TOP+22,144,144);
  c.globalAlpha=1;
 }
 if(!G.paddle) return;
 const amp=(G.shakeT>0)?G.shakeAmp:0;
 const sx=Math.round((Math.random()*2-1)*amp);
 const sy=Math.round((Math.random()*2-1)*amp);

 // 终结慢镜推近
 let z=1, fx=CFG.W/2, fy=CFG.H/2;
 // 开局守护者横幅（渐隐）
 if(G.artIntro>0){
  const a=Math.min(0.9,G.artIntro/2.5*1.8);
  c.fillStyle='rgba(10,6,14,'+(0.55*a).toFixed(3)+')';
  c.fillRect(0,0,CFG.W,CFG.H);
  c.globalAlpha=a;
  c.drawImage(ARTWORKS[G.artIdx],CFG.W/2-70,CFG.H*0.26,140,140);
  c.globalAlpha=1;
  txt(c,'守护者 No.'+String(G.artIdx+1).padStart(2,'0'),CFG.W/2,Math.round(CFG.H*0.26)+150,14,'#dad45e','center');
 }
 if(G.finale){
  const prog=1-G.finale.t/G.finale.dur;
  const ease=1-Math.pow(1-Math.min(1,prog*1.5),2);
  z=1+(CFG.JUICE.finaleZoom-1)*ease;
  fx=clamp(G.finale.x, CFG.W/(2*z), CFG.W-CFG.W/(2*z));
  fy=clamp(G.finale.y, CFG.H/(2*z), CFG.H-CFG.H/(2*z));
 }
 c.save();
 if(z>1){
  c.translate(CFG.W/2+sx,CFG.H/2+sy);
  c.scale(z,z);
  c.translate(-fx,-fy);
 }else{
  c.translate(sx,sy);
 }

 // 墙体
 c.fillStyle='#442434';
 c.fillRect(0,0,CFG.W,CFG.TOP);
 c.fillStyle='#757161';
 c.fillRect(0,CFG.TOP-2,CFG.W,2);
 c.fillRect(0,CFG.TOP,2,CFG.H-CFG.TOP);
 c.fillRect(CFG.W-2,CFG.TOP,2,CFG.H-CFG.TOP);

 // 砖块
 for(const k of G.bricks){
  if(k.dead) continue;
  let img;
  if(k.metal) img=SPRITES.brickMetal;
  else if(k.tough&&k.hp===1) img=SPRITES.bricksDam[k.ci];
  else img=SPRITES.bricks[k.ci];
  c.drawImage(img,k.x,k.y);
  if(k.flash>0){
   c.globalAlpha=0.85;
   c.fillStyle='#ffffff';
   c.fillRect(k.x,k.y,k.w,k.h);
   c.globalAlpha=1;
  }
 }

 // 白色残影
 for(const g of G.ghosts){
  c.globalAlpha=Math.min(1,g.life/g.max*2);
  c.fillStyle='#ffffff';
  c.fillRect(g.x,g.y,g.w,g.h);
 }
 c.globalAlpha=1;

 // 道具
 for(const u of G.powers){
  const s=SPRITES.pills[u.type];
  c.drawImage(s,Math.round(u.x-8),Math.round(u.y-5+Math.sin(u.t*6)*1.5));
 }

 // 金币（飞向挡板的奖励）

 // 激光
 for(const s of G.shots){
  c.fillStyle='#d04648';
  c.fillRect(Math.round(s.x)-1,Math.round(s.y),2,10);
  c.fillStyle='#deeed6';
  c.fillRect(Math.round(s.x),Math.round(s.y),1,10);
 }

 // 终结爆破闪电
 for(const bo of G.bolts){
  c.globalAlpha=Math.max(0,bo.life/bo.max);
  c.strokeStyle='#dad45e';
  c.lineWidth=2;
  c.beginPath(); c.moveTo(bo.x1,bo.y1); c.lineTo(bo.x2,bo.y2); c.stroke();
  c.strokeStyle='#ffffff';
  c.lineWidth=1;
  c.beginPath(); c.moveTo(bo.x1,bo.y1); c.lineTo(bo.x2,bo.y2); c.stroke();
  c.globalAlpha=1;
 }

 // 冲击环
 for(const g of G.rings){
  c.globalAlpha=Math.min(1,g.life/g.max*2);
  c.strokeStyle='#deeed6';
  c.lineWidth=1;
  c.strokeRect(Math.round(g.x-g.r),Math.round(g.y-g.r),
   Math.round(g.r*2),Math.round(g.r*2));
 }
 c.globalAlpha=1;

 // 球
 for(const b of G.balls){
  const trailColor=b.fire?'#d27d2c':'#6dc2ca';
  const n=b.trail.length;
  for(let i=0;i<n;i++){
   const t=b.trail[i];
   const fade=i/n;
   c.globalAlpha=0.03+0.30*fade*(b.fire?1.4:1);
   c.fillStyle=trailColor;
   const ts=1+Math.round(3*fade);
   c.fillRect(Math.round(t.x-ts/2),Math.round(t.y-ts/2),ts,ts);
  }
  c.globalAlpha=1;
  let bw=5, bh=5, rot=0;
  if(b.sqT>0){
   if(b.sqMode==='x'){ bw=9; bh=3; } else { bw=3; bh=9; }
  }else if(!b.stuck&&(b.vx||b.vy)){
   rot=Math.atan2(b.vy,b.vx);
   const sr=Math.min(1,b.speed/CFG.BALL.maxSpeed);
   bw=Math.round(5*(1+sr*0.75)); bh=Math.max(3,Math.round(5/(1+sr*0.75)));
  }
  const spr=b.fire?SPRITES.ballFire:SPRITES.ball;
  if(b.flash>0){
   c.save();
   c.translate(Math.round(b.x),Math.round(b.y));
   c.rotate(rot); c.scale(bw/5*1.3,bh/5*1.3);
   c.globalAlpha=0.9;
   c.drawImage(SPRITES.ballWhite,-3.5,-3.5,7,7);
   c.globalAlpha=1;
   c.restore();
  }
  c.save();
  c.translate(Math.round(b.x),Math.round(b.y));
  c.rotate(rot); c.scale(bw/5,bh/5);
  c.drawImage(spr,-3.5,-3.5,7,7);
  c.restore();
 }

 // 挡板
 // 护体球
 for(const o of G.orbs){
  c.drawImage(SPRITES.orb,Math.round(o.x-5),Math.round(o.y-5),10,10);
 }
 const p=G.paddle, w=Math.round(p.wCur), hh=p.h+(p.squash>0?2:0);
 c.fillStyle='#8595a1';
 c.fillRect(Math.round(p.x-w/2),Math.round(p.y-hh/2),w,hh);
 c.fillRect(Math.round(p.x-w/2)+2,Math.round(p.y-1),w-4,2);
 if(p.laser){
  c.fillStyle='#d04648';
  c.fillRect(Math.round(p.x-w/2)+2,Math.round(p.y-hh/2)-2,2,3);
  c.fillRect(Math.round(p.x+w/2)-4,Math.round(p.y-hh/2)-2,2,3);
 }

 // 碎片（实心，性能优先）
 for(const ch of G.chunks){
  c.fillStyle=ch.color;
  c.fillRect(Math.round(ch.x),Math.round(ch.y),ch.s,ch.s);
 }

 // 粒子
 for(const q of G.parts){
  c.globalAlpha=Math.max(0,Math.min(1,q.life*3));
  c.fillStyle=q.color;
  c.fillRect(Math.round(q.x),Math.round(q.y),2,2);
 }
 c.globalAlpha=1;

 for(const f of G.fx) drawMiniText(c,f.txt,Math.round(f.x),Math.round(f.y),f.color,f.scale);

 c.restore();

 // 开局守护者横幅（渐隐）
 if(G.artIntro>0){
  const a=Math.min(0.9,G.artIntro/2.5*1.8);
  c.fillStyle='rgba(10,6,14,'+(0.55*a).toFixed(3)+')';
  c.fillRect(0,0,CFG.W,CFG.H);
  c.globalAlpha=a;
  c.drawImage(ARTWORKS[G.artIdx],CFG.W/2-70,CFG.H*0.26,140,140);
  c.globalAlpha=1;
  txt(c,'守护者 No.'+String(G.artIdx+1).padStart(2,'0'),CFG.W/2,Math.round(CFG.H*0.26)+150,14,'#dad45e','center');
 }
 if(G.finale){
  c.fillStyle='#0a060e';
  c.fillRect(0,0,CFG.W,14);
  c.fillRect(0,CFG.H-14,CFG.W,14);
 }
}

/* ---------------- HUD ---------------- */

function renderOverlay(){
 const c=OCTX;
 if(G.mode==='menu') return;
 c.clearRect(0,0,OW,OH);
 c.imageSmoothingEnabled=false;

 if(G.flashT>0){
  c.fillStyle='rgba(255,238,170,'+Math.min(0.5,G.flashT*3.2).toFixed(3)+')';
  c.fillRect(0,0,OW,OH);
 }
 if(G.hurtT>0){
  c.fillStyle='rgba(208,70,72,'+Math.min(0.4,G.hurtT*0.9).toFixed(3)+')';
  c.fillRect(0,0,OW,OH);
 }

 txt(c,'SCORE',12,10,10,'#8595a1');
 txt(c,String(G.score),12,22,22,'#deeed6');


  txt(c,'深度 '+G.depth,OW/2,10,16,'#6dc2ca','center');
  // 阶段进度条：当前编队清除进度
  const total=G.formationTotal||1;
  const frac=clamp(1-breakableLeft()/total,0,1);
  c.fillStyle='rgba(109,194,202,0.25)';
  c.fillRect(OW/2-50,30,100,5);
  c.fillStyle='#6dc2ca';
  c.fillRect(OW/2-50,30,Math.round(100*frac),5);

 if(G.combo>=3){
  txt(c,'连击 ×'+G.combo,OW/2,34,18,'#dad45e','center');
  if(G.comboT>0){
   const rr=Math.max(0,Math.min(1,G.comboT/CFG.COMBO_WINDOW));
   c.fillStyle='rgba(218,212,94,0.25)';
   c.fillRect(OW/2-40,58,80,4);
   c.fillStyle='#dad45e';
   c.fillRect(OW/2-40,58,Math.round(80*rr),4);
  }
 }

 if(G.stamp){
  const k=1-G.stamp.t/G.stamp.max;
  const size=Math.round(52-16*Math.min(1,k*2.2));
  const a=Math.min(1,G.stamp.t/(G.stamp.max*0.3));
  txt(c,G.stamp.txt,OW/2,Math.round(OH*0.24),size,
   'rgba(218,212,94,'+a.toFixed(2)+')','center');
 }

 for(let i=0;i<G.lives;i++){
  c.drawImage(SPRITES.heart,0,0,7,6,OW-24-i*20,10,14,12);
 }

 if(G.mode==='play'&&G.balls.some(b=>b.stuck)){
  const a=0.5+0.35*Math.sin(performance.now()/280);
  txt(c,'点击 / 空格 发射',OW/2,Math.round(OH*0.72),14,
   'rgba(222,238,214,'+a.toFixed(2)+')','center');
 }

 if(G.toast&&G.toast.t>0)
  txt(c,G.toast.txt,OW/2,Math.round(OH*0.3),18,'#dad45e','center');

 if(G.showFps) txt(c,(G.fpsVal||0)+' FPS',OW-12,OH-24,11,
  'rgba(222,238,214,0.55)','right');

 if(G.mode==='play'&&G.lives===1){
  const a=0.18+0.12*Math.sin(performance.now()/220);
  c.strokeStyle='rgba(208,70,72,'+a.toFixed(3)+')';
  c.lineWidth=10;
  c.strokeRect(5,5,OW-10,OH-10);
 }
}
