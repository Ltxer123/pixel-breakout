'use strict';
/* 把照片/插画 PNG 转成打砖块图案（字符网格 + 调色板 + 预览 PNG）
 * 流程：解码PNG → 裁到主体包围盒 → 降采样到 N×N → k-means限色到≤9 → 出砖块预览
 * 用法：node photo-to-bricks.js <图片.png> <名称> [N] [k]
 *   默认 N=48（每边格数），k=9（最多颜色数，含背景占 . 不计入）
 */
const fs=require('fs'), path=require('path'), zlib=require('zlib');
const lib=require(path.join(__dirname,'pixel-lib.js'));

/* ---------- PNG 解码（8bit, colorType 2/6, 无隔行） ---------- */
function decodePNG(file){
 const b=fs.readFileSync(file);
 if(b.slice(0,8).toString('hex')!=='89504e470d0a1a0a') throw new Error('非PNG');
 let p=8,w,h,bd,ct,idat=[];
 while(p<b.length){
  const len=b.readUInt32BE(p), type=b.toString('ascii',p+4,p+8), data=b.slice(p+8,p+8+len);
  if(type==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);bd=data[8];ct=data[9];}
  else if(type==='IDAT') idat.push(data);
  else if(type==='IEND') break;
  p+=12+len;
 }
 if(bd!==8) throw new Error('仅支持8bit, got '+bd);
 if(ct!==2&&ct!==6) throw new Error('仅支持RGB/RGBA(colorType 2/6), got '+ct);
 const bpp=ct===6?4:3;
 const raw=zlib.inflateSync(Buffer.concat(idat));
 const stride=w*bpp, out=Buffer.alloc(w*h*bpp);
 let prev=Buffer.alloc(stride);
 for(let y=0;y<h;y++){
  const filt=raw[y*(stride+1)];
  const line=raw.slice(y*(stride+1)+1,y*(stride+1)+1+stride);
  const cur=Buffer.alloc(stride);
  for(let x=0;x<stride;x++){
   const a=x>=bpp?cur[x-bpp]:0, up=prev[x], cc=x>=bpp?prev[x-bpp]:0;
   let v=line[x];
   if(filt===1)v=(v+a)&255; else if(filt===2)v=(v+up)&255;
   else if(filt===3)v=(v+((a+up)>>1))&255;
   else if(filt===4){const pa=Math.abs(up-cc),pb=Math.abs(a-cc),pc=Math.abs(a+up-2*cc);const pr=(pa<=pb&&pa<=pc)?a:(pb<=pc?up:cc);v=(v+pr)&255;}
   cur[x]=v;
  }
  cur.copy(out,y*stride); prev=cur;
 }
 return {w,h,bpp,px:out};
}

function pxAt(img,x,y){
 const i=(y*img.w+x)*img.bpp;
 return [img.px[i],img.px[i+1],img.px[i+2]];
}
function dist(a,b){
 const dr=a[0]-b[0],dg=a[1]-b[1],db=a[2]-b[2];
 return Math.sqrt(dr*dr+dg*dg+db*db);
}

/* ---------- 背景色检测（四角均值） ---------- */
function detectBg(img){
 const cs=[pxAt(img,2,2),pxAt(img,img.w-3,2),pxAt(img,2,img.h-3),pxAt(img,img.w-3,img.h-3)];
 const avg=[0,0,0];
 for(const c of cs){avg[0]+=c[0]/4;avg[1]+=c[1]/4;avg[2]+=c[2]/4;}
 return avg.map(Math.round);
}

/* ---------- 背景调色板（沿四边采样 + k-means，兼容渐变/纹理背景） ---------- */
function bgPalette(img,k){
 const pts=[], step=Math.max(2,Math.floor(Math.min(img.w,img.h)/160)), m=12;
 for(let x=0;x<img.w;x+=step){
  pts.push(pxAt(img,x,m));
  pts.push(pxAt(img,x,img.h-1-m));
 }
 for(let y=0;y<img.h;y+=step){
  pts.push(pxAt(img,m,y));
  pts.push(pxAt(img,img.w-1-m,y));
 }
 return kmeans(pts,k,10).cent;
}
function distToPal(c,pal){
 let m=Infinity;
 for(const p of pal){ const d=dist(c,p); if(d<m) m=d; }
 return m;
}

/* ---------- 主体包围盒（离背景 >thr 的像素范围） ---------- */
function contentBBox(img,bg,thr){
 let x0=img.w,y0=img.h,x1=0,y1=0,found=false;
 for(let y=0;y<img.h;y+=2)for(let x=0;x<img.w;x+=2){
  if(dist(pxAt(img,x,y),bg)>thr){found=true;
   if(x<x0)x0=x; if(x>x1)x1=x; if(y<y0)y0=y; if(y>y1)y1=y;}
 }
 if(!found) return {x0:0,y0:0,x1:img.w-1,y1:img.h-1};
 return {x0,y0,x1,y1};
}

/* ---------- 降采样到 cols×rows（盒式平均，区域按主体包围盒给，不再硬凑正方形） ---------- */
function downsample(img,region,cols,rows){
 const cells=[];
 for(let gy=0;gy<rows;gy++){
  const row=[];
  const sy0=region.y0+(region.y1-region.y0)*gy/rows;
  const sy1=region.y0+(region.y1-region.y0)*(gy+1)/rows;
  for(let gx=0;gx<cols;gx++){
   const sx0=region.x0+(region.x1-region.x0)*gx/cols;
   const sx1=region.x0+(region.x1-region.x0)*(gx+1)/cols;
   let r=0,g=0,b=0,n=0;
   for(let y=Math.floor(sy0);y<Math.ceil(sy1);y+=1)for(let x=Math.floor(sx0);x<Math.ceil(sx1);x+=1){
    const c=pxAt(img,x,y); r+=c[0];g+=c[1];b+=c[2];n++;
   }
   n=n||1; row.push([r/n,g/n,b/n]);
  }
  cells.push(row);
 }
 return cells;
}

/* ---------- k-means 限色 ---------- */
function lumOf(c){ return (c[0]*299+c[1]*587+c[2]*114)/1000; }
function kmeans(samples,k,iters,init){
 k=Math.min(k,samples.length);
 let cent=[];
 if(init==='lum'){
  // 按亮度分位取初始中心：保证最暗（描边）与最亮（高光）一定被选中，避免整张图糊成灰白
  const idx=samples.map((c,i)=>i).sort((a,b)=>lumOf(samples[a])-lumOf(samples[b]));
  for(let i=0;i<k;i++){
   const q=(k===1)?0:i/(k-1);
   cent.push(samples[idx[Math.round(q*(samples.length-1))]].slice());
  }
 }else if(init==='far'){
  // 最远点采样：每个新中心都取"离已有中心最远"的样本，天然不会出现两种几乎一样的颜色
  const mean=[0,0,0];
  for(const s of samples){ mean[0]+=s[0]/samples.length; mean[1]+=s[1]/samples.length; mean[2]+=s[2]/samples.length; }
  let first=0, fd=-1;
  for(let i=0;i<samples.length;i++){ const d=dist(samples[i],mean); if(d>fd){fd=d;first=i;} }
  cent.push(samples[first].slice());
  while(cent.length<k){
   let best=0, bd=-1;
   for(let i=0;i<samples.length;i++){
    let m=Infinity;
    for(const c of cent){ const d=dist(samples[i],c); if(d<m) m=d; }
    if(m>bd){ bd=m; best=i; }
   }
   cent.push(samples[best].slice());
  }
 }else{
  const step=Math.floor(samples.length/k)||1;
  for(let i=0;i<k;i++) cent.push(samples[Math.min(samples.length-1,i*step)].slice());
 }
 let assign=new Array(samples.length).fill(0);
 for(let it=0;it<iters;it++){
  for(let i=0;i<samples.length;i++){
   let best=0,bd=Infinity;
   for(let c=0;c<cent.length;c++){const d=dist(samples[i],cent[c]);if(d<bd){bd=d;best=c;}}
   assign[i]=best;
  }
  const sum=cent.map(()=>[0,0,0,0]);
  for(let i=0;i<samples.length;i++){const a=assign[i];sum[a][0]+=samples[i][0];sum[a][1]+=samples[i][1];sum[a][2]+=samples[i][2];sum[a][3]++;}
  for(let c=0;c<cent.length;c++) if(sum[c][3]) cent[c]=[sum[c][0]/sum[c][3],sum[c][1]/sum[c][3],sum[c][2]/sum[c][3]];
 }
 return {cent,assign};
}

function hex(c){return '#'+c.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,'0')).join('');}

/* ---------- 调色板提纯：只提饱和 + 轻提对比，避免整幅图糊成一片灰白 ---------- */
function rgbToHsl(c){
 const r=c[0]/255,g=c[1]/255,b=c[2]/255;
 const mx=Math.max(r,g,b),mn=Math.min(r,g,b),d=mx-mn;
 let h=0;
 if(d>1e-6){
  if(mx===r) h=((g-b)/d+(g<b?6:0))/6;
  else if(mx===g) h=((b-r)/d+2)/6;
  else h=((r-g)/d+4)/6;
 }
 const l=(mx+mn)/2;
 const s=d<1e-6?0:d/(1-Math.abs(2*l-1));
 return [h,s,l];
}
function hslToRgb(h,s,l){
 const c2=(1-Math.abs(2*l-1))*s;
 const x=c2*(1-Math.abs((h*6)%2-1));
 const m=l-c2/2;
 let r=0,g=0,b=0;
 if(h<1/6){r=c2;g=x;} else if(h<2/6){r=x;g=c2;}
 else if(h<3/6){g=c2;b=x;} else if(h<4/6){g=x;b=c2;}
 else if(h<5/6){r=x;b=c2;} else {r=c2;b=x;}
 return [(r+m)*255,(g+m)*255,(b+m)*255];
}
/* 提饱和 1.5 倍 + 整体压深一档再做 1.22 倍对比：解决"颜色太浅" */
function punch(cent){
 for(let i=0;i<cent.length;i++){
  const hsl=rgbToHsl(cent[i]);
  let l=hsl[2]*0.92;
  l=Math.max(0,Math.min(1,0.45+(l-0.45)*1.22));
  cent[i]=hslToRgb(hsl[0],Math.min(1,hsl[1]*1.5),l);
 }
}

/* ---------- 背景区域生长：从四边向内蔓延，只穿过颜色连续的区域 ----------
 * 能吃掉渐变/带纹理的背景（如灰墙），遇到描边/主体色差就停，不靠单一背景色 */
function floodBackground(cells,tol){
 const rows=cells.length, cols=cells[0].length;
 const bg=cells.map(row=>row.map(()=>false));
 const q=[];
 const seed=(x,y)=>{ if(!bg[y][x]){ bg[y][x]=true; q.push([x,y]); } };
 for(let i=0;i<cols;i++){ seed(i,0); seed(i,rows-1); }
 for(let i=0;i<rows;i++){ seed(0,i); seed(cols-1,i); }
 while(q.length){
  const pt=q.pop(), x=pt[0], y=pt[1];
  const here=cells[y][x];
  const nb=[[x+1,y],[x-1,y],[x,y+1],[x,y-1]];
  for(const n of nb){
   const nx=n[0], ny=n[1];
   if(nx<0||ny<0||nx>=cols||ny>=rows||bg[ny][nx]) continue;
   if(dist(cells[ny][nx],here)<=tol){ bg[ny][nx]=true; q.push(n); }
  }
 }
 return bg;
}

/* ---------- 去噪：只保留主体连通块，抹掉签名/水印/零星杂点 ---------- */
function keepLargestComponent(grid,silent){
 const rows=grid.length, cols=grid[0].length;
 const seen=grid.map(row=>row.map(()=>false));
 const comps=[];
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  if(grid[y][x]||seen[y][x]) continue;
  const stack=[[x,y]], list=[];
  seen[y][x]=true;
  while(stack.length){
   const pt=stack.pop(); list.push(pt);
   const cx=pt[0], cy=pt[1];
   const nb=[[cx+1,cy],[cx-1,cy],[cx,cy+1],[cx,cy-1]];
   for(const q of nb){
    const nx=q[0], ny=q[1];
    if(nx<0||ny<0||nx>=cols||ny>=rows) continue;
    if(seen[ny][nx]||grid[ny][nx]) continue;
    seen[ny][nx]=true; stack.push(q);
   }
  }
  comps.push(list);
 }
 if(!comps.length) return;
 let big=comps[0];
 for(const c of comps) if(c.length>big.length) big=c;
 const minSize=Math.max(3,Math.floor(big.length*0.06));
 let dropped=0;
 for(const c of comps){
  if(c===big) continue;
  const xs=c.map(p=>p[0]), ys=c.map(p=>p[1]);
  const w=Math.max(...xs)-Math.min(...xs)+1, h=Math.max(...ys)-Math.min(...ys)+1;
  const thin=(Math.min(w,h)<=2&&c.length<big.length*0.25);   // 细长条：签名/边框线
  if(c.length>=minSize&&!thin) continue;
  dropped+=c.length;
  for(const pt of c) grid[pt[1]][pt[0]]=true;
 }
 if(dropped&&!silent) console.log('去噪：抹掉 '+dropped+' 个杂点格');
}

/* ---------- 主流程 ---------- */
function convert(file,name,N,k,outPng){
 const img=decodePNG(file);
 const bg=detectBg(img);
 // 先用 64×64 粗网格探出主体范围（角落的水印/杂点会被去噪掉，不会把 bbox 撑成整张图）
 const PRE=64;
 const coarse=downsample(img,{x0:0,y0:0,x1:img.w-1,y1:img.h-1},PRE,PRE);
 const cFlood=floodBackground(coarse,20);
 const cMask=coarse.map(row=>row.slice());
 for(let y=0;y<PRE;y++)for(let x=0;x<PRE;x++) cMask[y][x]=cFlood[y][x];
 keepLargestComponent(cMask,true);
 let gx0=PRE, gy0=PRE, gx1=-1, gy1=-1;
 for(let y=0;y<PRE;y++)for(let x=0;x<PRE;x++) if(!cMask[y][x]){
  if(x<gx0)gx0=x; if(x>gx1)gx1=x; if(y<gy0)gy0=y; if(y>gy1)gy1=y;
 }
 if(gx1<0){ gx0=0; gy0=0; gx1=PRE-1; gy1=PRE-1; }
 const pad=Math.round(Math.max(gx1-gx0+1,gy1-gy0+1)*0.02*img.w/PRE)+2;
 const region={
  x0:Math.max(0,Math.round(gx0*img.w/PRE)-pad),
  y0:Math.max(0,Math.round(gy0*img.h/PRE)-pad),
  x1:Math.min(img.w-1,Math.round((gx1+1)*img.w/PRE)+pad),
  y1:Math.min(img.h-1,Math.round((gy1+1)*img.h/PRE)+pad)
 };
 const rw=region.x1-region.x0+1, rh=region.y1-region.y0+1;
 let cols, rows;
 if(rw>=rh){ cols=N; rows=Math.max(2,Math.round(N*rh/rw)); }
 else{ rows=N; cols=Math.max(2,Math.round(N*rw/rh)); }
 const cells=downsample(img,region,cols,rows);
 // 背景判定 + 收集前景样本
 const flood=floodBackground(cells,20);
 const isBgGrid=cells.map(row=>row.slice());
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) isBgGrid[y][x]=flood[y][x];
 keepLargestComponent(isBgGrid);
 const samples=[];
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++) if(!isBgGrid[y][x]) samples.push(cells[y][x]);
 const {cent,assign}=kmeans(samples,k,12,'far');
 punch(cent);
 // 统计每簇数量，把最少的簇分给 '2'（2血砖），其余 1,3,4...
 const cnt=new Array(cent.length).fill(0);
 for(const a of assign) cnt[a]++;
 const charPool=['1','3','4','5','6','7','8','9','2'];
 const order=cent.map((_,i)=>i).sort((a,b)=>cnt[b]-cnt[a]);
 const charOf=new Array(cent.length);
 order.forEach((ci,rank)=>{charOf[ci]=charPool[rank]||'9';});
 // 生成字符网格
 const art=[];
 let si=0;
 for(let y=0;y<rows;y++){
  let line='';
  for(let x=0;x<cols;x++){
   if(isBgGrid[y][x]){line+='.';}
   else{line+=charOf[assign[si]];}
   if(!isBgGrid[y][x]) si++;
  }
  art.push(line);
 }
 const map={};
 cent.forEach((c,i)=>{map[charOf[i]]=hex(c);});
 // 预览：砖块外观（每格 scale，留 1px 缝）
 const S=Math.max(4,Math.floor(360/Math.max(cols,rows))), PW=cols*S, PH=rows*S;
 const px=Buffer.alloc(PW*PH*4);
 const hexa=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
 const BG=[0x3d,0x51,0x66];
 // 缝色底
 for(let i=0;i<PW*PH;i++){px[i*4]=0x1d;px[i*4+1]=0x27;px[i*4+2]=0x33;px[i*4+3]=255;}
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const ch=art[r][c];
  const col=ch==='.'?BG:hexa(map[ch]||'#888888');
  for(let y=r*S;y<(r+1)*S-1;y++)for(let x=c*S;x<(c+1)*S-1;x++){
   const i=(y*PW+x)*4; px[i]=col[0];px[i+1]=col[1];px[i+2]=col[2];
  }
 }
 lib.writePNG(outPng,PW,PH,px);
 console.log('=== '+name+' === 网格 '+cols+'x'+rows+'  背景 '+hex(bg)+'  区域 '+JSON.stringify(region));
 console.log('调色板:',JSON.stringify(map));
 console.log('预览 →',outPng,PW+'x'+PH);
 return {name,art,map,N,cols,rows,bg:hex(bg)};
}

if(require.main===module){
 const file=process.argv[2], name=process.argv[3]||path.basename(file,'.png');
 const N=parseInt(process.argv[4]||'48',10), k=parseInt(process.argv[5]||'9',10);
 const outDir=path.join(__dirname,'..','preview','brick');
 fs.mkdirSync(outDir,{recursive:true});
 const out=path.join(outDir,name+'.png');
 convert(file,name,N,k,out);
}
module.exports={convert,decodePNG};
