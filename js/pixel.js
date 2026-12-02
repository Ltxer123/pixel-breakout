'use strict';
/* ============================================================
 * pixel.js v6 —— 像素素材系统
 * 砖块 = 图案关卡的像素：小方砖 sprite，按 颜色+尺寸+微差变体 缓存
 * 同色相邻砖各带 ±6% 明度差 → 大面积同色不会连成"砖条"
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
 r=Math.max(0,Math.min(255,r|0)); g=Math.max(0,Math.min(255,g|0)); b=Math.max(0,Math.min(255,b|0));
 return '#'+((1<<24)+(r<<16)+(g<<8)+b).toString(16).slice(1);
}

/* 小方砖：四面棱边 + 右/下留 1px 灌浆缝 → 一块一块独立可见的马赛克质感
 * v=-1/0/1：同色砖微差变体（±6% 明度），打散"砖条"感 */
function makeBrick8(col,damaged,metal,s,v){
 s=s||8; v=v|0;
 const base=shade(col,v*0.06);
 const c=document.createElement('canvas'); c.width=s; c.height=s;
 const x=c.getContext("2d");
 const t=s-1;
 const g=x.createLinearGradient(0,0,0,t);
 g.addColorStop(0,shade(base,0.18));
 g.addColorStop(0.6,base);
 g.addColorStop(1,shade(base,-0.15));
 x.fillStyle=g; x.fillRect(0,0,t,t);
 x.fillStyle=shade(base,0.45);  x.fillRect(0,0,t,1);      // 顶高光
 x.fillStyle=shade(base,-0.38); x.fillRect(0,t-1,t,1);    // 底阴影
 x.fillStyle=shade(base,0.16);  x.fillRect(0,1,1,t-2);    // 左棱
 x.fillStyle=shade(base,-0.2);  x.fillRect(t-1,1,1,t-2);  // 右棱
 if(damaged&&s>=4){
  x.fillStyle="rgba(20,12,28,0.85)";
  x.fillRect(1,((t/2)|0),2,1); x.fillRect(t-3,((t/2)|0),2,1); x.fillRect(((t/2)|0),1,1,2);
 }
 if(metal&&s>=4){
  x.fillStyle="#140c1c";
  x.fillRect(1,1,1,1); x.fillRect(t-2,1,1,1); x.fillRect(1,t-2,1,1); x.fillRect(t-2,t-2,1,1);
  x.fillStyle=shade(base,0.3); x.fillRect(((t/2)|0),1,1,t-2);
 }
 return c;
}

/* 砖块缓存：按 颜色+尺寸+变体 取用 */
function brick8(col,damaged,metal,s,v){
 s=s||8; v=(v|0)||0;
 const key=col+"|"+s+"|"+v+(damaged?"D":"")+(metal?"M":"");
 if(!SPRITES.b8[key]) SPRITES.b8[key]=makeBrick8(col,damaged,metal,s,v);
 return SPRITES.b8[key];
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
 const draw=(col,ox,oy)=>{
  c.fillStyle=col; let cx=x+ox;
  for(const ch of s){
   const g=MINI[ch];
   if(!g){ cx+=2*scale; continue; }
   for(let j=0;j<5;j++){ const row=g[j];
    for(let i=0;i<3;i++) if(row[i]==='1') c.fillRect(cx+i*scale,y+oy+j*scale,scale,scale);
   }
   cx+=4*scale;
  }
 };
 draw('rgba(74,47,29,0.85)',scale,scale);   /* 投影：浅色底上保持可读 */
 draw(color,0,0);
}

/* ---------------- 素材表 ---------------- */

const SPRITES={ b8:{}, pills:{} };

const HEART_ART=[".66.66.","6f66666","6666666",".66666.","..666..","...6..."];
const GLYPH_W=["00000000","00000000"];
const GLYPH_M=["...00...","...00...","........","00....00","00....00"];
const GLYPH_S=["..0000..",".0....0.","0..00..0","0..000.0","0......0","0......0",".0....0.","..0000.."];
const GLYPH_L=[".00.00.","0000000","0000000",".00000.","..000..","...0..."];
const ICON_WIDE=["ffffffff","fddddddf","ffffffff"];
const ICON_LASER=["...ee...","..ee....",".eeeee..","...ee...","..ee....",".ee.....",".ee.....","ee......"];
const ICON_FIRE=["....99..","...996..","..9966..",".996666.",".96666e.",".9666ee.","..66ee..","...66..."];
const GLYPH_STAR=["..f..",".fff.","fffff",".f.f.","f...f"];
const GLYPH_DOTS=[".ff..ff.",".ff..ff.","........","...ff...","...ff..."];

/* 圆形球体：可选 1px 暗色描边（浅色背景上保证球可见） */
function makeCircle(body,core,outline){
 const c=document.createElement('canvas'); c.width=7; c.height=7;
 const x=c.getContext('2d');
 const mask=['..###..','.#####.','#######','#######','#######','.#####.','..###..'];
 const inside=(i,j)=> j>=0&&j<7&&i>=0&&i<7&&mask[j][i]==='#';
 const edge=(i,j)=> !inside(i-1,j)||!inside(i+1,j)||!inside(i,j-1)||!inside(i,j+1);
 if(outline){ x.fillStyle=outline;
  for(let j=0;j<7;j++)for(let i=0;i<7;i++)
   if(mask[j][i]==='#'&&edge(i,j)) x.fillRect(i,j,1,1);
 }
 x.fillStyle=body;
 for(let j=0;j<7;j++)for(let i=0;i<7;i++)
  if(mask[j][i]==='#'&&(outline?!edge(i,j):true)) x.fillRect(i,j,1,1);
 x.fillStyle=core;
 x.fillRect(2,2,3,3);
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
 SPRITES.ball=makeCircle('#deeed6','#6dc2ca','#3f2c18');
 SPRITES.ballFire=makeCircle('#d04648','#d27d2c','#4a2018');
 SPRITES.ballWhite=makeCircle('#ffffff','#ffffff');
 SPRITES.orb=makeCircle('#dad45e','#ffffff','#8a6a10');
 SPRITES.pills.wide=makePill('#6dc2ca',SPRITES.glyphW);
 SPRITES.pills.multi=makePill('#d04648',SPRITES.glyphM);
 SPRITES.pills.slow=makePill('#597dce',SPRITES.glyphS);
 SPRITES.pills.life=makePill('#dad45e',SPRITES.glyphL);
}