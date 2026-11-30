'use strict';
/* ============================================================
 * pixel.js —— 像素素材系统（程序化生成，零图片依赖）
 * 砖块带上下渐变 + 高光阴影；特殊砖各有辨识度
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

/* 砖块：上下渐变 + 高光/阴影 + 裂纹/铆钉（20×10） */
function makeBrick(fill,damaged,metal){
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
  x.fillRect(4,4,3,1); x.fillRect(9,2,1,3); x.fillRect(9,6,1,2); x.fillRect(13,5,3,1);
 }
 if(metal){
  x.fillStyle='#140c1c';
  x.fillRect(2,2,1,1); x.fillRect(17,2,1,1); x.fillRect(2,7,1,1); x.fillRect(17,7,1,1);
  x.fillStyle=shade(fill,0.25); x.fillRect(9,2,2,6);
 }
 return c;
}

function drawGlyph(x,glyph,cx,cy){
 x.drawImage(glyph,cx,cy);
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
const GLYPH_S=["..0000..",".0....0.","0..00..0","0..000.0","0......0","0......0",".0....0.","..0000.."];
const GLYPH_L=[".00.00.","0000000","0000000",".00000.","..000..","...0..."];
const ICON_WIDE=["ffffffff","fddddddf","ffffffff"];
const ICON_LASER=["...ee...","..ee....",".eeeee..","...ee...","..ee....",".ee.....",".ee.....","ee......"];
const ICON_FIRE=["....99..","...996..","..9966..",".996666.",".96666e.",".9666ee.","..66ee..","...66..."];
const GLYPH_COIN=[".99.","9ee9","9ee9",".99."];
const GLYPH_DOTS=[".ff..ff.",".ff..ff.","........","...ff...","...ff..."];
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

/* 增益砖：横向彩虹渐变 + 星 */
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

/* 恶魔砖：暗红渐变 + 角 + 眼 */
function makeDemonBrick(damaged){
 const c=makeBrick('#8b2f36',damaged,false);
 const x=c.getContext('2d');
 x.fillStyle='#140c1c';
 x.fillRect(2,0,2,3); x.fillRect(16,0,2,3);
 x.fillStyle='#dad45e';
 x.fillRect(5,3,2,2); x.fillRect(13,3,2,2);
 x.fillStyle='#140c1c';
 x.fillRect(7,7,6,1);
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
 SPRITES.ball=makeCircle('#deeed6','#6dc2ca');
 SPRITES.ballFire=makeCircle('#d04648','#d27d2c');
 SPRITES.ballWhite=makeCircle('#ffffff','#ffffff');

 // 普通砖：每行一种渐变
 for(const col of CFG.ROWCOLORS){
  SPRITES.bricks.push(makeBrick(col,false,false));
  SPRITES.bricksDam.push(makeBrick(col,true,false));
 }
 SPRITES.brickMetal=makeBrick('#757161',false,false);
 // 特殊砖
 SPRITES.iconMulti=makeSprite(GLYPH_DOTS);
 SPRITES.iconSlow=makeSprite(GLYPH_S);
 SPRITES.iconCombo=makeSprite(GLYPH_STAR);
 SPRITES.brickGold=makeBrick('#e8c840',false,false);
 SPRITES.brickGoldDam=makeBrick('#e8c840',true,false);
 SPRITES.brickGold.getContext('2d').drawImage(makeSprite(GLYPH_COIN),8,3);
 SPRITES.brickGoldDam.getContext('2d').drawImage(makeSprite(GLYPH_COIN),8,3);
 SPRITES.brickBomb=(function(){
  const c=makeBrick('#3a2233',false,false);
  const x=c.getContext('2d');
  x.fillStyle='#d04648'; x.fillRect(7,2,6,6);
  x.fillStyle='#dad45e'; x.fillRect(9,4,2,2);
  return c;
 })();
 SPRITES.brickMulti=makeBrick('#2a8fa0',false,false);
 SPRITES.brickMulti.getContext('2d').drawImage(makeSprite(GLYPH_DOTS),6,2);
 SPRITES.brickBuff=makeBuffBrick();
 SPRITES.brickDemon=makeDemonBrick(false);
 SPRITES.brickDemonDam=makeDemonBrick(true);
 // 道具胶囊
 SPRITES.pills.wide=makePill('#6dc2ca',SPRITES.glyphW);
 SPRITES.pills.multi=makePill('#d04648',SPRITES.glyphM);
 SPRITES.pills.slow=makePill('#597dce',SPRITES.glyphS);
 SPRITES.pills.life=makePill('#dad45e',SPRITES.glyphL);
}