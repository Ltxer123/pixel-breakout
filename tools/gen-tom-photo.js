'use strict';
/* 62×58 汤姆猫（照片提取版）→ 打砖块图案
 * 源：Desktop/tom-pixel/final2.map 的副本 tom-photo.map（手绘照片逐格提取）
 * 源字符映射：K黑轮廓→6 G浅灰毛→1 g深灰毛→3 W白→4 P浅粉耳→5 p深粉→2 Y黄眼→7 V绿瞳→8 R红舌→9
 * 62 列非正方大幅：cw:4（62×4=248≤270 居中），feat:1 每轮牌堆置顶先出场
 * game.js 对 >32 行/列的大图跳过 sub 小砖拆分（3596 块已够多） */
const fs=require('fs'), path=require('path');
const lib=require(path.join(__dirname,'pixel-lib.js'));

const SRC=path.join(__dirname,'tom-photo.map');
const CFG=path.join(__dirname,'..','js','config.js');
const OUT=path.join(__dirname,'..','preview','tom-photo.png');

const REMAP={K:'6',G:'1',g:'3',W:'4',P:'5',p:'2',Y:'7',V:'8',R:'9','.':'.','r':'9'};
const MAP={'1':'#9aa4ad','2':'#e07fa8','3':'#69737d','4':'#fffcf3','5':'#f2a9c6','6':'#241f20','7':'#f0dd3c','8':'#3fc437','9':'#c8352c'};
const BASE="{n:'汤姆(照片)'";

const rows=fs.readFileSync(SRC,'utf8').trim().split('\n').map(l=>
  [...l].map(ch=>{
    if(!(ch in REMAP)) throw new Error('未映射源字符: '+JSON.stringify(ch));
    return REMAP[ch];
  }).join('')
);
const W=rows[0].length, H=rows.length;
rows.forEach((r,i)=>{ if(r.length!==W) throw new Error('行'+i+' 宽 '+r.length+' ≠ '+W); });
if(W*4>266) throw new Error('宽度超画布: '+(W*4));
console.log(rows.join('\n'));
console.log(W+'x'+H+'  满铺砖数 '+(W*H));

/* config.js：已存在则替换 a:[...]，否则把基座插入 BASES 末尾 */
let s=fs.readFileSync(CFG,'utf8');
if(s.includes(BASE+',')){
  lib.replaceConfig(CFG,'汤姆(照片)',rows);
}else{
  const entry='{n:\'汤姆(照片)\',cw:4,v:[\n'
    +' {n:\'汤姆(照片)\',m:{\'1\':\'#9aa4ad\',\'2\':\'#e07fa8\',\'3\':\'#69737d\',\'4\':\'#fffcf3\',\'5\':\'#f2a9c6\',\'6\':\'#241f20\',\'7\':\'#f0dd3c\',\'8\':\'#3fc437\',\'9\':\'#c8352c\'}}],\n'
    +' a:[\n'+rows.map(r=>'  "'+r+'"').join(',\n')+'\n]}';
  const at=s.indexOf('const BASES=[');
  if(at<0) throw new Error('config.js 找不到 BASES');
  const close=s.indexOf('\n];',at);
  if(close<0) throw new Error('config.js 找不到 BASES 结尾');
  s=s.slice(0,close)+'],\n'+entry+',\n];'+s.slice(close+3);
  fs.writeFileSync(CFG,s);
  console.log('OK：汤姆(照片) 基座已插入 BASES（'+H+' 行 × '+W+' 列, cw:4）');
}

/* 预览 PNG（非正方版 renderDetail：8 倍放大 + 1px 灌浆缝） */
const S=8, PW=W*S, PH=H*S;
const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
const px=Buffer.alloc(PW*PH*4);
for(let i=0;i<PW*PH;i++){ px[i*4]=0x1d; px[i*4+1]=0x27; px[i*4+2]=0x33; px[i*4+3]=255; } // 缝色
for(let r=0;r<H;r++)for(let c=0;c<W;c++){
  const ch=rows[r][c];
  const [R,G,B]=hex(ch==='.'?'#3d5166':MAP[ch]);
  for(let y=r*S;y<(r+1)*S-1;y++)for(let x=c*S;x<(c+1)*S-1;x++){
    const i=(y*PW+x)*4; px[i]=R; px[i+1]=G; px[i+2]=B;
  }
}
lib.writePNG(OUT,PW,PH,px);
console.log('OK →',OUT,PW+'x'+PH);
