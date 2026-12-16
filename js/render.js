'use strict';
function txt(c,s,x,y,size,color,align,weight){ c.font=(weight||'bold')+' '+size+'px "Microsoft YaHei","PingFang SC",sans-serif';
c.textAlign=align||'left';
c.textBaseline='top';
c.fillStyle='rgba(4,8,14,0.85)';
c.fillText(s,x+2,y+2);
c.fillStyle=color;
c.fillText(s,x,y);
}
function clamp(v,a,b){ return v<a?a:(v>b?b:v); }
let WALL_CV=null;
function wallCanvas(){ if(WALL_CV) return WALL_CV;
const cv=document.createElement('canvas');
cv.width=CFG.W; cv.height=CFG.H;
const g=cv.getContext('2d');
const BW=54, BH=27, GAP=3;
g.fillStyle=WALL_BRICK.mortar;
g.fillRect(0,0,CFG.W,CFG.H);
let row=0;
for(let y=0;y<CFG.H;y+=BH+GAP,row++){ const off=(row%2)?-Math.round(BW/2):0;
let i=0;
for(let x=off;x<CFG.W;x+=BW+GAP,i++){ g.fillStyle=WALL_BRICK.base[(row*5+i*3)%3];
g.fillRect(x,y,BW,BH);
g.fillStyle=WALL_BRICK.hi;
g.fillRect(x,y,BW,1);
g.fillStyle=WALL_BRICK.lo;
g.fillRect(x,y+BH-1,BW,1);
}
}
WALL_CV=cv;
return cv;
}
function render(){ const c=CTX;
c.drawImage(wallCanvas(),0,0);
if(!G.paddle) return;
const amp=(G.shakeT>0)?G.shakeAmp:0;
const sx=Math.round((Math.random()*2-1)*amp);
const sy=Math.round((Math.random()*2-1)*amp);
let z=1, fx=CFG.W/2, fy=CFG.H/2;
if(G.artIntro>0){ const a=Math.min(0.9,G.artIntro/2.5*1.8);
c.fillStyle='rgba(6,10,16,'+(0.72*a).toFixed(3)+')';
c.fillRect(0,0,CFG.W,CFG.H);
c.globalAlpha=a;
c.globalAlpha=1;
txt(c,'图案：'+(G.picName||''),CFG.W/2,Math.round(CFG.H*0.26)+150,14,'#fff1bf','center');
}
if(G.finale){ const prog=1-G.finale.t/G.finale.dur;
const ease=1-Math.pow(1-Math.min(1,prog*1.5),2);
z=1+(CFG.JUICE.finaleZoom-1)*ease;
fx=clamp(G.finale.x, CFG.W/(2*z), CFG.W-CFG.W/(2*z));
fy=clamp(G.finale.y, CFG.H/(2*z), CFG.H-CFG.H/(2*z));
}
c.save();
if(z>1){ c.translate(CFG.W/2+sx,CFG.H/2+sy);
c.scale(z,z);
c.translate(-fx,-fy);
}else{ c.translate(sx,sy);
}
c.fillStyle='#1b2433';
c.fillRect(0,0,CFG.W,CFG.TOP);
c.fillStyle='#5b6b85';
c.fillRect(0,CFG.TOP-2,CFG.W,2);
c.fillRect(0,CFG.TOP,2,CFG.H-CFG.TOP);
c.fillRect(CFG.W-2,CFG.TOP,2,CFG.H-CFG.TOP);
for(const k of G.bricks){ if(k.dead) continue;
const img=brick8(k.col,(k.tough&&k.hp===1),k.metal,k.w,k.v);
c.drawImage(img,k.x,k.y);
if(k.evo){ const tt=performance.now()/220, ea=0.45+0.45*Math.sin(tt);
const hx=k.x+(k.w>>1), hy=k.y-4+Math.sin(tt)*1.2;
c.globalAlpha=ea; c.fillStyle="#ffe66d";
c.fillRect(hx-1,hy,2,2); c.fillRect(hx-2,hy-1,4,1); c.fillRect(hx-1,hy-2,2,1);
c.globalAlpha=1;
c.strokeStyle="rgba(255,230,109,"+ea.toFixed(2)+")"; c.lineWidth=1;
c.strokeRect(k.x-0.5,k.y-0.5,k.w+1,k.h+1); }
if(k.flash>0){ c.globalAlpha=Math.min(1,k.flash/0.12)*0.9;
c.fillStyle='#ffffff';
c.fillRect(k.x,k.y,k.w,k.h);
c.globalAlpha=1;
}
}
for(const g of G.ghosts){ c.globalAlpha=Math.min(1,g.life/g.max*2);
c.fillStyle='rgba(18,26,38,0.6)';
c.fillRect(g.x-1,g.y-1,g.w+2,g.h+2);
c.fillStyle='#ffffff';
c.fillRect(g.x,g.y,g.w,g.h);
}
c.globalAlpha=1;
for(const u of G.powers){ const s=SPRITES.pills[u.type];
c.drawImage(s,Math.round(u.x-8),Math.round(u.y-5+Math.sin(u.t*6)*1.5));
}
for(const s of G.shots){ const vx=s.vx||0, vy=s.vy;
const l=Math.hypot(vx,vy)||1;
const ux=vx/l, uy=vy/l;
const x0=Math.round(s.x-ux*5), y0=Math.round(s.y-uy*5);
const x1=Math.round(s.x+ux*5), y1=Math.round(s.y+uy*5);
c.strokeStyle='#d04648'; c.lineWidth=3;
c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke();
c.strokeStyle='#deeed6'; c.lineWidth=1;
c.beginPath(); c.moveTo(x0,y0); c.lineTo(x1,y1); c.stroke();
}
for(const bo of G.bolts){ c.globalAlpha=Math.max(0,bo.life/bo.max);
c.strokeStyle='#dad45e';
c.lineWidth=2;
c.beginPath(); c.moveTo(bo.x1,bo.y1); c.lineTo(bo.x2,bo.y2); c.stroke();
c.strokeStyle='#ffffff';
c.lineWidth=1;
c.beginPath(); c.moveTo(bo.x1,bo.y1); c.lineTo(bo.x2,bo.y2); c.stroke();
c.globalAlpha=1;
}
for(const g of G.rings){ c.globalAlpha=Math.min(1,g.life/g.max*2);
c.strokeStyle='#a06a30';
c.lineWidth=1;
c.strokeRect(Math.round(g.x-g.r),Math.round(g.y-g.r), Math.round(g.r*2),Math.round(g.r*2));
}
c.globalAlpha=1;
for(const b of G.balls){ const trailColor=b.fire?'#d27d2c':(ghostActive()?'#8fd9ff':'#6dc2ca');
const n=b.trail.length;
for(let i=0;i<n;i++){ const t=b.trail[i];
const fade=i/n;
c.globalAlpha=0.03+0.30*fade*(b.fire?1.4:1);
c.fillStyle=trailColor;
const ts=1+Math.round(3*fade);
c.fillRect(Math.round(t.x-ts/2),Math.round(t.y-ts/2),ts,ts);
}
c.globalAlpha=1;
const gr=b.giantR||CFG.BALL.r;
let bw=Math.round(5*gr/2.5), bh=bw, rot=0;
if(b.sqT>0){ if(b.sqMode==='x'){ bw=Math.round(bw*1.8); bh=Math.round(bh*0.6); }
else { bw=Math.round(bw*0.6); bh=Math.round(bh*1.8); }
}else if(!b.stuck&&(b.vx||b.vy)){ rot=Math.atan2(b.vy,b.vx);
const sr=Math.min(1,b.speed/CFG.BALL.maxSpeed);
bw=Math.round(bw*(1+sr*0.75)); bh=Math.max(3,Math.round(bh/(1+sr*0.75)));
}
const spr=b.fire?SPRITES.ballFire:(ghostActive()?SPRITES.ballGhost:SPRITES.ball);
if(b.flash>0){ c.save();
c.translate(Math.round(b.x),Math.round(b.y));
c.rotate(rot); c.scale(bw/7,bh/7);
c.globalAlpha=0.9;
c.drawImage(SPRITES.ballWhite,-3.5,-3.5,7,7);
c.globalAlpha=1;
c.restore();
}
c.save();
if(ghostActive()) c.globalAlpha=0.55;
c.translate(Math.round(b.x),Math.round(b.y));
c.rotate(rot); c.scale(bw/7,bh/7);
c.drawImage(spr,-3.5,-3.5,7,7);
c.restore();
c.globalAlpha=1;
}
for(const o of G.orbs){ c.drawImage(SPRITES.orb,Math.round(o.x-5),Math.round(o.y-5),10,10);
}
const p=G.paddle, w=Math.round(p.wCur), hh=p.h+(p.squash>0?2:0);
const px0=Math.round(p.x-w/2), py0=Math.round(p.y-hh/2);
c.fillStyle='#1b2534';                       // 深色描边：浅底上也看得清挡板
c.fillRect(px0-1,py0-1,w+2,hh+2);
c.fillStyle='#7fa3c8';
c.fillRect(px0,py0,w,hh);
c.fillRect(px0+2,Math.round(p.y-1),w-4,2);
if(p.laser){ c.fillStyle='#d04648';
c.fillRect(Math.round(p.x-w/2)+2,Math.round(p.y-hh/2)-2,2,3);
c.fillRect(Math.round(p.x+w/2)-4,Math.round(p.y-hh/2)-2,2,3);
}
for(const ch of G.chunks){ c.fillStyle=ch.color;
c.fillRect(Math.round(ch.x),Math.round(ch.y),ch.s,ch.s);
}
for(const q of G.parts){ c.globalAlpha=Math.max(0,Math.min(1,q.life*3));
c.fillStyle=q.color;
c.fillRect(Math.round(q.x),Math.round(q.y),2,2);
}
c.globalAlpha=1;
for(const f of G.fx) drawMiniText(c,f.txt,Math.round(f.x),Math.round(f.y),f.color,f.scale);
c.restore();
if(G.finale){ c.fillStyle='#08090d';
c.fillRect(0,0,CFG.W,14);
c.fillRect(0,CFG.H-14,CFG.W,14);
}
}
function renderOverlay(){ const c=OCTX;
if(G.mode==='menu') return;
c.clearRect(0,0,OW,OH);
c.imageSmoothingEnabled=false;
if(G.hurtT>0){ c.fillStyle='rgba(208,70,72,'+Math.min(0.4,G.hurtT*0.9).toFixed(3)+')';
c.fillRect(0,0,OW,OH);
}
txt(c,'SCORE',12,10,10,'#7f98b0');
txt(c,String(G.score),12,22,22,'#e8f0f8');
txt(c,'深度 '+G.depth,OW/2,10,16,'#56c8d2','center');
const total=G.formationTotal||1;
const frac=clamp(1-breakableLeft()/total,0,1);
c.fillStyle='rgba(86,200,210,0.16)';
c.fillRect(OW/2-50,30,100,5);
c.fillStyle='#56c8d2';
c.fillRect(OW/2-50,30,Math.round(100*frac),5);
if(G.combo>=3){ txt(c,'连击 ×'+G.combo,OW/2,34,18,'#f0c444','center');
if(G.comboT>0){ const rr=Math.max(0,Math.min(1,G.comboT/CFG.COMBO_WINDOW));
c.fillStyle='rgba(240,196,68,0.18)';
c.fillRect(OW/2-40,58,80,4);
c.fillStyle='#f0c444';
c.fillRect(OW/2-40,58,Math.round(80*rr),4);
}
}
if(G.stamp){ const k=1-G.stamp.t/G.stamp.max;
const size=Math.round(52-16*Math.min(1,k*2.2));
const a=Math.min(1,G.stamp.t/(G.stamp.max*0.3));
txt(c,G.stamp.txt,OW/2,Math.round(OH*0.24),size, 'rgba(240,196,68,'+a.toFixed(2)+')','center');
}
for(let i=0;i<G.lives;i++){ c.drawImage(SPRITES.heart,0,0,7,6,OW-24-i*20,10,14,12);
}
if(G.mode==='play'&&G.balls.some(b=>b.stuck)){ const a=0.5+0.35*Math.sin(performance.now()/280);
txt(c,'点击 / 空格 发射',OW/2,Math.round(OH*0.72),14, 'rgba(215,230,245,'+a.toFixed(2)+')','center');
}
if(G.toast&&G.toast.t>0)
txt(c,G.toast.txt,OW/2,Math.round(OH*0.3),18,'#f0c444','center');
if(G.showFps) txt(c,(G.fpsVal||0)+' FPS',OW-12,OH-24,11, 'rgba(200,215,230,0.5)','right');
if(G.mode==='play'&&G.lives===1){ const a=0.18+0.12*Math.sin(performance.now()/220);
c.strokeStyle='rgba(208,70,72,'+a.toFixed(3)+')';
c.lineWidth=10;
c.strokeRect(5,5,OW-10,OH-10);
}
}