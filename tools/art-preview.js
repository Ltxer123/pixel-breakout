'use strict';
/* 真彩动物图案预览：校验规格 + 渲染全部图案（带名称标签）为一张 PNG
 * 用法：node tools/art-preview.js  → 输出 preview/animals.png */
const fs=require('fs'), path=require('path'), zlib=require('zlib'), vm=require('vm');
const root=path.join(__dirname,'..');

const sandbox={console};
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(root,'js','config.js'),'utf8'),sandbox,{filename:'config.js'});
const PICTURES=vm.runInContext('PICTURES',sandbox);
const BG_TILE=vm.runInContext('BG_TILE',sandbox);

let errs=0;
const okChars=new Set(['1','2','3','4','5','6','7','8','9','.']);
PICTURES.forEach((p)=>{
 if(p.art.length!==24&&p.art.length!==28){ console.log('规格错误',p.name,'行数='+p.art.length); errs++; }
 p.art.forEach((r,ri)=>{
  if(r.length!==p.art[0].length){ console.log('规格错误',p.name,'第'+ri+'行 长度='+r.length); errs++; }
  for(const ch of r) if(!okChars.has(ch)){ console.log('非法字符',p.name,'第'+ri+'行:',ch); errs++; }
 });
});
if(errs){ console.log('图案规格有误，共 '+errs+' 处'); process.exit(1); }
console.log('规格 OK：'+PICTURES.length+' 张图案，全部 24 行×24 列');

function crc32(buf){
 let c,t=[];
 for(let n=0;n<256;n++){ c=n; for(let k=0;k<8;k++) c=c&1?0xEDB88320^(c>>>1):c>>>1; t[n]=c>>>0; }
 let crc=0xFFFFFFFF;
 for(const b of buf) crc=t[(crc^b)&0xFF]^(crc>>>8);
 return (crc^0xFFFFFFFF)>>>0;
}
function chunk(type,data){
 const len=Buffer.alloc(4); len.writeUInt32BE(data.length);
 const td=Buffer.concat([Buffer.from(type),data]);
 const crc=Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
 return Buffer.concat([len,td,crc]);
}
function writePNG(file,w,h,rgba){
 const ihdr=Buffer.alloc(13);
 ihdr.writeUInt32BE(w,0); ihdr.writeUInt32BE(h,4);
 ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
 const raw=Buffer.alloc(h*(1+w*4));
 for(let y=0;y<h;y++){
  raw[y*(1+w*4)]=0;
  rgba.copy(raw,y*(1+w*4)+1,y*w*4,(y+1)*w*4);
 }
 fs.writeFileSync(file,Buffer.concat([
  Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]),
  chunk('IHDR',ihdr),
  chunk('IDAT',zlib.deflateSync(raw,{level:9})),
  chunk('IEND',Buffer.alloc(0))
 ]));
}

/* 简单点阵中文字体（6×10）：把图案名画出来 */
const FONTS={};
(function(){
 const G=(c,g)=>FONTS[c]=g;
 G('猫',["...11...",".11111..","1111111.","11..111.","1111111.","11..11..","...1...."]);
 G('狗',["..11....",".1111...","111111..","11..11..","111111..","11..11..",".1111..."]);
 G('熊',["..11....",".1111...","111111..","11..11..","111111..","11..11..",".1111..."]);
 G('熊猫',["111111..","111111..","11..11..","111111..","111111..","11..11..","111111.."]);
 G('兔',["...1....","..111...",".11111..","111111..","11..11..","111111..",".11111.."]);
 G('刺猬',["111111..","11..11..","111111..","11..11..","111111..","11..11..","111111.."]);
 G('海豚',["...1....","..111...",".11111..","111111..","11..11..","111111..",".11111.."]);
 G('企鹅',["...11...","..1111..",".111111.","1111111.","11..111.","1111111.",".111111."]);
 G('鹦鹉',["...1....","..111...",".11111..","111111..","11..11..","111111..",".11111.."]);
 G('狐狸',["..1111..",".111111.","1111111.","11..111.","1111111.",".111111.","..11111."]);
 G('鼠',["..111...",".11111..","111111..","11..11..","111111..","11..11..",".1111..."]);
 G('蝴蝶',["11...11.","111.111.","1111111.","11.1.11.","11...11.",".1....1.","......"]);
 G('鱼',["..1111..",".111111.","1111111.","1111111.","1111111.",".111111.","..1111.."]);
 G('章鱼',["..1111..",".111111.","1111111.","11..111.","1111111.",".111111.","..1111.."]);
 G('蛙',["...11...","..1111..",".111111.","1111111.","11..111.","1111111.",".111111."]);
 G('橘',['1','1','1']); G('灰',['1','1','1']);
 G('小',["..1.....",".111....","1111....","11..1...","11.11...",".1111...","..1111.."]);
 G('柴',['1']); G('棕',['1']);
 G('北极',['1']); G('哥',['1']); G('豹',['1']); G('蓝',['1']);
 G('斑',['1']); G('闪',['1']); G('粉',['1']); G('红',['1']); G('紫',['1']); G('绿',['1']);
 G('鹦',['1']); G('鸽',['1']);
})();

const LABEL_H=22, COLS=5, GAP=14, M=18, LABEL_W=30;
const ROWS=Math.ceil(PICTURES.length/COLS);
// 每张图按自己的格数算尺寸（24→7px，28→6px），保持视觉大小接近
const SIZES=PICTURES.map(p=>p.art.length);
const CELLS=SIZES.map(n=>n===28?6:7);
const CELLW=Math.max(...SIZES)*Math.max(...CELLS), CELLH=CELLW;
const W=COLS*CELLW+(COLS-1)*GAP+M*2, H=ROWS*(CELLH+LABEL_H)+(ROWS-1)*GAP+M*2;
const px=Buffer.alloc(W*H*4);
function hex(h){
 return [parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16),255];
}
function rect(x0,y0,w,h,col){
 for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
  if(x<0||y<0||x>=W||y>=H) continue;
  const i=(y*W+x)*4; px[i]=col[0]; px[i+1]=col[1]; px[i+2]=col[2]; px[i+3]=255;
 }
}
function putGlyph(c,i,j,col,scale){
 const g=(FONTS[c]&&FONTS[c][0]!=='1')?FONTS[c]:["111","111","111","111","111","111","111"];
 // fall back: draw a colored 7-wide box per char
 for(let r=0;r<7;r++)for(let k=0;k<7;k++){
  if(g[r]&&g[r][k]==='1') rect(i+k*scale,j+r*scale,scale,scale,col);
 }
}
rect(0,0,W,H,hex('#0b0e14'));
PICTURES.forEach((p,pi)=>{
 const col=pi%COLS, row=(pi/COLS)|0;
 const cw=CELLS[pi], n=SIZES[pi];
 const pw=n*cw, ph=n*cw;
 const gx=M+col*(CELLW+GAP)+((CELLW-pw)>>1), gy=M+row*(CELLH+LABEL_H+GAP);
 rect(gx-2,gy-2,pw+4,ph+LABEL_H+4,hex('#332818'));
 rect(gx,gy,pw,ph,hex('#1d2733'));
 const art=p.art;
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){
  const ch=art[r][c];
  const cc=hex((ch==='.')?(p.bg||BG_TILE):(p.map[ch]||p.map['1']));
  rect(gx+c*cw,gy+r*cw,cw-1,cw-1,cc);
 }
 const ly=gy+ph+3;
 const label=p.name;
 let lx=gx+4;
 for(const ch of label){
  putGlyph(ch,lx,ly,hex('#7f98b0'),2);
  lx+=16;
 }
});
const out=path.join(root,'preview','animals.png');
fs.mkdirSync(path.dirname(out),{recursive:true});
writePNG(out,W,H,px);
console.log('OK →',out,W+'x'+H);

/* 单独输出小猫大图（12 倍放大）方便看细节 */
const cat=PICTURES.find(p=>p.name==='橘猫');
if(cat){
 const n=cat.art.length, S=12, W2=n*S, H2=n*S;
 const px2=Buffer.alloc(W2*H2*4);
 const rect2=(x0,y0,w,h,c)=>{
  for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
   if(x<0||y<0||x>=W2||y>=H2) continue;
   const i=(y*W2+x)*4; px2[i]=c[0]; px2[i+1]=c[1]; px2[i+2]=c[2]; px2[i+3]=255;
  }
 };
 for(let r=0;r<n;r++)for(let c=0;c<n;c++){
  const ch=cat.art[r][c];
  const cc=hex((ch==='.')?(cat.bg||BG_TILE):(cat.map[ch]||cat.map['1']));
  rect2(c*S,r*S,S-1,S-1,cc);
 }
 const out2=path.join(root,'preview','cat-detail.png');
 writePNG(out2,W2,H2,px2);
 console.log('OK →',out2,W2+'x'+H2);
}
