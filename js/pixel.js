'use strict';
/* ============================================================
 * pixel.js v4 —— 像素素材系统
 * 砖块：渐变底 + 高光阴影 + 像素图案雕刻（每行一种图案）
 * ============================================================ */

const PAL={
 '0':'#140c1c','1':'#442434','2':'#30346d','3':'#4e4a4e','4':'#854c30',
 '5':'#346524','6':'#d04648','7':'#757161','8':'#597dce','9':'#d27d2c',
 'a':'#8595a1','b':'#6daa2c','c':'#d2aa99','d':'#6dc2ca','e':'#dad45e',
 'f':'#deeed6'
};

function makeSprite(rows){
 const h=rows.length, w=rows[0].length;
 const c=document.createElement('canvas'); c.width=w; c.height=h;
 const x=c.getContext('2d');
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const ch=rows[j][i];
  if(ch!=='.'&&PAL[ch]){ x.fillStyle=PAL[ch]; x.fillRect(i,j,1,1); }
 }
 return c;
}

function shade(hex,amt){
 const n=parseInt(hex.slice(1),16);
 let r=(n>>16)&255, g=(n>>8)&255, b=n&255;
 if(amt>=0){ r+=(255-r)*amt; g+=(255-g)*amt; b+=(255-b)*amt; }
 else{ r*=1+amt; g*=1+amt; b*=1+amt; }
 return 'rgb('+(r|0)+','+(g|0)+','+(b|0)+')';
}

/* 砖面像素图案（7 宽） */
const BPAT=[
 ["...1...","..111..",".11111.","1111111",".11111.","..111..","...1..."],   // 菱形
 ["...1...","..111..","1111111",".11111.","..1.1..",".1...1.","......."],   // 星
 ["....11.","...11..","..11...",".11111.","...11..","..11...",".11...."],   // 闪电
 [".11.11.","1111111","1111111",".11111.","..111..","...1...","......."],   // 心
 ["..111..",".11111.","11.1.11","1111111","11.1.11",".11111.","..111.."],   // 齿轮
 [".11111.","1111111","11.1.11","1111111",".11.11.","..111..","......."]    // 骷髅
];

/* 砖块：渐变底 + 高光/阴影 + 图案雕刻（20×10） */
function makeBrick(fill,damaged,metal,pat){
 const c=document.createElement('canvas'); c.width=20; c.height=10;
 const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,0,10);
 g.addColorStop(0,shade(fill,0.32));
 g.addColorStop(0.55,fill);
 g.addColorStop(1,shade(fill,-0.26));
 x.fillStyle=g; x.fillRect(0,0,20,10);
 x.fillStyle=shade(fill,0.5);  x.fillRect(0,0,20,1);
 x.fillStyle=shade(fill,-0.42); x.fillRect(0,9,20,1); x.fillRect(19,0,1,10);
 if(damaged){
  x.fillStyle='rgba(20,12,28,0.9)';
  x.fillRect(2,4,2,1); x.fillRect(16,6,2,1); x.fillRect(9,2,1,2); x.fillRect(9,7,1,1);
 }
 if(metal){
  x.fillStyle='#140c1c';
  x.fillRect(2,2,1,1); x.fillRect(17,2,1,1); x.fillRect(2,7,1,1); x.fillRect(17,7,1,1);
  x.fillStyle=shade(fill,0.25); x.fillRect(9,2,2,6);
 }
 return c;
}

function makePill(col,glyph){
 const c=document.createElement('canvas'); c.width=16; c.height=10;
 const x=c.getContext('2d');
 x.fillStyle=col; x.fillRect(0,0,16,10);
 x.fillStyle=shade(col,0.3); x.fillRect(0,0,16,1); x.fillRect(0,0,1,10);
 x.fillStyle=shade(col,-0.35); x.fillRect(0,9,16,1); x.fillRect(15,0,1,10);
 x.drawImage(glyph,((16-glyph.width)/2)|0,((10-glyph.height)/2)|0);
 return c;
}

/* 3×5 迷你数字字体 */
const MINI={
'0':["111","101","101","101","111"],
'1':["010","110","010","010","111"],
'2':["111","001","111","100","111"],
'3':["111","001","011","001","111"],
'4':["101","101","111","001","001"],
'5':["111","100","111","001","111"],
'6':["111","100","111","101","111"],
'7':["111","001","001","010","010"],
'8':["111","101","111","101","111"],
'9':["111","101","111","001","111"]
};
function drawMiniText(c,s,x,y,color,scale){
 scale=scale||1;
 c.fillStyle=color; let cx=x;
 for(const ch of s){
  const g=MINI[ch];
  if(!g){ cx+=2*scale; continue; }
  for(let j=0;j<5;j++){ const row=g[j];
   for(let i=0;i<3;i++) if(row[i]==='1') c.fillRect(cx+i*scale,y+j*scale,scale,scale);
  }
  cx+=4*scale;
 }
}

/* ---------------- 素材表 ---------------- */

const SPRITES={ bricks:[], bricksDam:[], pills:{} };

const HEART_ART=[".66.66.","6f66666","6666666",".66666.","..666..","...6..."];
const GLYPH_W=["00000000","00000000"];
const GLYPH_M=["...00...","...00...","........","00....00","00....00"];
const GLYPH_DOTS=[".ff..ff.",".ff..ff.","........","...ff...","...ff..."];
const GLYPH_S=["..0000..",".0....0.","0..00..0","0..000.0","0......0","0......0",".0....0.","..0000.."];
const GLYPH_L=[".00.00.","0000000","0000000",".00000.","..000..","...0..."];
const ICON_WIDE=["ffffffff","fddddddf","ffffffff"];
const ICON_LASER=["...ee...","..ee....",".eeeee..","...ee...","..ee....",".ee.....",".ee.....","ee......"];
const ICON_FIRE=["....99..","...996..","..9966..",".996666.",".96666e.",".9666ee.","..66ee..","...66..."];
const ICON_COMBO=["..fff...",".fffff..","fffffff",".fffff..","..f.f...",".f...f.."];
const GLYPH_STAR=["..f..",".fff.","fffff",".f.f.","f...f"];

function makeCircle(body,core){
 const c=document.createElement('canvas'); c.width=7; c.height=7;
 const x=c.getContext('2d');
 const mask=['..###..','.#####.','#######','#######','#######','.#####.','..###..'];
 x.fillStyle=body;
 for(let j=0;j<7;j++)for(let i=0;i<7;i++) if(mask[j][i]==='#') x.fillRect(i,j,1,1);
 x.fillStyle=core;
 x.fillRect(2,2,3,3);
 return c;
}

function makeBuffBrick(){
 const c=document.createElement('canvas'); c.width=20; c.height=10;
 const x=c.getContext('2d');
 const g=x.createLinearGradient(0,0,20,0);
 g.addColorStop(0,'#d04648'); g.addColorStop(0.5,'#dad45e'); g.addColorStop(1,'#6dc2ca');
 x.fillStyle=g; x.fillRect(0,0,20,10);
 x.fillStyle='rgba(255,255,255,0.65)'; x.fillRect(0,0,20,1);
 x.fillStyle='rgba(20,12,28,0.45)'; x.fillRect(0,9,20,1); x.fillRect(19,0,1,10);
 x.drawImage(makeSprite(GLYPH_STAR),7,2);
 return c;
}

function buildSprites(){
 SPRITES.heart=makeSprite(HEART_ART);
 SPRITES.glyphW=makeSprite(GLYPH_W);
 SPRITES.glyphM=makeSprite(GLYPH_M);
 SPRITES.glyphS=makeSprite(GLYPH_S);
 SPRITES.glyphL=makeSprite(GLYPH_L);
 SPRITES.iconWide=makeSprite(ICON_WIDE);
 SPRITES.iconLaser=makeSprite(ICON_LASER);
 SPRITES.iconFire=makeSprite(ICON_FIRE);
 SPRITES.iconMulti=makeSprite(GLYPH_DOTS);
 SPRITES.iconSlow=makeSprite(GLYPH_S);
 SPRITES.iconCombo=makeSprite(GLYPH_STAR);
 SPRITES.ball=makeCircle('#deeed6','#6dc2ca');
 SPRITES.ballFire=makeCircle('#d04648','#d27d2c');
 SPRITES.ballWhite=makeCircle('#ffffff','#ffffff');
 SPRITES.orb=makeCircle('#dad45e','#ffffff');
 // 普通砖：每行一种渐变色 + 一种图案雕刻
 for(let r=0;r<CFG.ROWCOLORS.length;r++){
  const col=CFG.ROWCOLORS[r];
  SPRITES.bricks.push(makeBrick(col,false,false,r));
  SPRITES.bricksDam.push(makeBrick(col,true,false,r));
 }
 SPRITES.brickMetal=makeBrick('#757161',false,false);
 SPRITES.brickBuff=makeBuffBrick();
 SPRITES.pills.wide=makePill('#6dc2ca',SPRITES.glyphW);
 SPRITES.pills.multi=makePill('#d04648',SPRITES.glyphM);
 SPRITES.pills.slow=makePill('#597dce',SPRITES.glyphS);
 SPRITES.pills.life=makePill('#dad45e',SPRITES.glyphL);
}

/* ---------------- 像素画廊：50 张程序化"守护者" ---------------- */

function mulberry32(a){
 return function(){
  a|=0; a=(a+0x6D2B79F5)|0;
  let t=Math.imul(a^(a>>>15),1|a);
  t=(t+Math.imul(t^(t>>>7),61|t))^t;
  return ((t^(t>>>14))>>>0)/4294967296;
 };
}

function makeArtwork(seed){
 const W=48,H=48;
 const c=document.createElement('canvas'); c.width=W; c.height=H;
 const x=c.getContext('2d');
 const rnd=mulberry32((seed*7919+1013)>>>0);
 const bgs=['#1b1030','#10203a','#0f1f1b'];
 const grd=x.createLinearGradient(0,0,0,H);
 grd.addColorStop(0,bgs[(rnd()*3)|0]); grd.addColorStop(1,'#140c1c');
 x.fillStyle=grd; x.fillRect(0,0,W,H);
 for(let i=0;i<46;i++){
  x.globalAlpha=0.25+rnd()*0.6;
  x.fillStyle=['#deeed6','#6dc2ca','#dad45e','#8595a1'][(rnd()*4)|0];
  x.fillRect((rnd()*W)|0,(rnd()*H)|0,1,1);
 }
 x.globalAlpha=1;
 const fam=[['#6dc2ca','#2a6b74','#deeed6'],
            ['#d04648','#7a2a2c','#dad45e'],
            ['#dad45e','#8a7420','#fff7d0'],
            ['#6daa2c','#3a6b18','#c8e8a0'],
            ['#597dce','#30346d','#a8c6f0']][(rnd()*5)|0];
 const hw=10, gh=20, cw=2;
 const ox=((W-hw*2*cw)/2)|0, oy=((H-gh*2*cw)/2)|0;
 const rnd2=mulberry32((seed*3301+7)>>>0);
 const half=[];
 for(let j=0;j<gh;j++){ const row=[];
  for(let i=0;i<hw;i++){
   const dx=(i+0.5)/hw-0.5, dy=(j+0.5)/gh-0.5;
   const d=Math.sqrt(dx*dx*1.2+dy*dy*1.7);
   row.push(rnd2()>d*1.75-0.12?1:0);
  } half.push(row);
 }
 for(let j=0;j<gh;j++)for(let i=0;i<hw;i++){
  if(!half[j][i]) continue;
  const px=ox+i*cw, py=oy+j*cw;
  const edge=(i===0)||!half[j][Math.max(0,i-1)]||!half[j][Math.min(hw-1,i+1)]||
   !half[Math.max(0,j-1)][i]||!half[Math.min(gh-1,j+1)][i];
  const band=j/gh;
  x.fillStyle=edge?fam[1]:(band<0.35?fam[0]:fam[2]);
  x.fillRect(px,py,cw,cw);
  const mi=hw*2-1-i;
  if(mi!==i){ x.fillRect(ox+mi*cw,py,cw,cw); }
  if(!edge&&rnd2()<0.15){ x.fillStyle=fam[2]; x.fillRect(px,py,1,1); }
 }
 const ey=oy+((gh*0.38)|0)*cw;
 for(const s of [-1,1]){
  x.fillStyle='#ffffff'; x.fillRect(W/2+s*5-2,ey,3,3);
  x.fillStyle='#140c1c'; x.fillRect(W/2+s*5-1,ey+1,1,2);
 }
 if(rnd2()<0.65){
  x.fillStyle=fam[1];
  x.fillRect(W/2-9,oy-3,2,4); x.fillRect(W/2+7,oy-3,2,4);
 }
 for(let i=0;i<5;i++){
  x.globalAlpha=0.85; x.fillStyle=fam[2];
  x.fillRect((rnd2()*W)|0,(rnd2()*H)|0,2,2);
 }
 x.globalAlpha=1;
 x.strokeStyle='rgba(218,212,94,0.45)';
 x.strokeRect(1.5,1.5,W-3,H-3);
 return c;
}

const ARTWORKS=[];
function buildArtworks(){ for(let i=1;i<=50;i++) ARTWORKS.push(makeArtwork(i)); }