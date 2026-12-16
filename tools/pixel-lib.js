'use strict';
/* pixel-lib —— 像素动物图案公共库（游戏内副本，主本在 ~/.claude/skills/pixel-art/scripts/）
 * 字符约定：'.'=背景 '6'=黑轮廓 '1'=主体 '3'=次级深 '4'=白/浅 '5'=耳内粉
 *          '2'=鼻/强调粉 '7'=米 '8'=辅色 '9'=浅色（只许 1-9 和 .）
 * 核心思路：L 表只写左半边 → 展开+镜像（天然对称）→ put() 后置覆盖部件 → 一条龙收尾 */
const fs=require('fs'), path=require('path'), zlib=require('zlib');

/* 左半边分段表 L: [ [ ['. ',6],['6',2],... ], ... ] → 展开、校验宽、镜像成整行
 * half = 半边列数（24×24 用 12，28×28 用 14），段数之和必须等于 half */
function buildRows(L,half){
  const left=L.map((segs,i)=>{
    let s='';
    for(const [ch,n] of segs){
      if(!'.123456789'.includes(ch)||!(n>=1)) throw new Error('r'+i+' 非法段 ['+ch+','+n+']');
      s+=ch.repeat(n);
    }
    if(s.length!==half) throw new Error('r'+i+' 左半宽 '+s.length+' ≠ '+half+'（段数之和写错）');
    return s;
  });
  return left.map(s=>s+[...s].reverse().join(''));
}

/* put(r,c,str)：后置部件覆盖。右侧镜像列 = size-1-c（28→27-c，24→23-c），不要手数 */
function makePut(rows){
  const size=rows.length;
  return (r,c,str)=>{
    if(r<0||r>=size||c<0||c+str.length>size)
      throw new Error('put 越界 r='+r+' c='+c+' len='+str.length+' size='+size);
    rows[r]=rows[r].slice(0,c)+str+rows[r].slice(c+str.length);
  };
}

/* 校验：方阵 + 合法字符；有错打印并退出非 0 */
function validate(rows){
  const ok=new Set(['.','1','2','3','4','5','6','7','8','9']);
  let errs=0;
  rows.forEach((r,i)=>{
    if(r.length!==rows.length){ console.log('规格错误：行'+i+' 宽 '+r.length+' ≠ 高 '+rows.length); errs++; }
    for(const ch of r) if(!ok.has(ch)){ console.log('非法字符：行'+i+' \''+ch+'\''); errs++; }
  });
  if(errs) process.exit(1);
  return rows;
}

/* ---- PNG 输出（与 tools/art-preview.js 同款实现） ---- */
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
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,Buffer.concat([
    Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]),
    chunk('IHDR',ihdr),
    chunk('IDAT',zlib.deflateSync(raw,{level:9})),
    chunk('IEND',Buffer.alloc(0))
  ]));
}

/* 渲染 detail PNG：rows + 调色板 map（'.'用 bg），scale 倍放大，格间留 1px 缝 */
function renderDetail({rows,map,bg='#3d5166',scale=12,out}){
  const n=rows.length,S=scale,W=n*S,H=n*S;
  const px=Buffer.alloc(W*H*4);
  const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  const rect=(x0,y0,w,h,c)=>{
    for(let y=y0;y<y0+h;y++)for(let x=x0;x<x0+w;x++){
      if(x<0||y<0||x>=W||y>=H) continue;
      const i=(y*W+x)*4; px[i]=c[0];px[i+1]=c[1];px[i+2]=c[2];px[i+3]=255;
    }
  };
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){
    const ch=rows[r][c];
    rect(c*S,r*S,S-1,S-1,hex(ch==='.'?bg:(map[ch]||map['1'])));
  }
  writePNG(out,W,H,px);
  console.log('OK →',out,W+'x'+H);
}

/* 导出原始尺寸 PNG：1 格 = 1 px，'.'= 全透明（alpha 0），无缩放无格缝
 * 用途：素材导出（严格 size×size、透明背景、纯色块、无抗锯齿） */
function renderRaw({rows,map,out}){
  const n=rows.length;
  const px=Buffer.alloc(n*n*4);
  const hex=h=>[parseInt(h.slice(1,3),16),parseInt(h.slice(3,5),16),parseInt(h.slice(5,7),16)];
  for(let r=0;r<n;r++)for(let c=0;c<n;c++){
    const ch=rows[r][c];
    if(ch==='.') continue;                      // 背景：保持 alpha 0
    const i=(r*n+c)*4, [R,G,B]=hex(map[ch]||map['1']);
    px[i]=R; px[i+1]=G; px[i+2]=B; px[i+3]=255;
  }
  writePNG(out,n,n,px);
  console.log('OK →',out,n+'x'+n+' (raw, transparent bg)');
}

/* 替换 config.js 中基座 base 的 a:[...]（定位 {n:'<base>' 后第一个 a:[ 到 ]}）
 * 注意：anchor 带花括号前缀，故 {n:'猫'} 不会误匹配变体 {n:'橘猫'...} 或基座 {n:'猫头'} */
function replaceConfig(cfgPath,base,rows){
  let s=fs.readFileSync(cfgPath,'utf8');
  const anchor="{n:'"+base+"'";
  const at=s.indexOf(anchor);
  if(at<0) throw new Error('config.js 里找不到基座 '+anchor+'…');
  const aIdx=s.indexOf('a:[',at);
  const endIdx=s.indexOf(']}',aIdx);
  if(aIdx<0||endIdx<0) throw new Error('定位 '+base+' 图案块失败');
  const block='a:[\n'+rows.map(r=>'  "'+r+'"').join(',\n')+'\n';
  s=s.slice(0,aIdx)+block+s.slice(endIdx);
  fs.writeFileSync(cfgPath,s);
  console.log('OK：'+base+' 图案已替换（'+rows.length+' 行 × '+rows.length+' 列）');
}

/* 一条龙收尾：校验 → 打印图案 → 替换 config → detail PNG
 * dry=true 只打印不写文件（调试用）；cfg/base/out/map 任一为 null 就跳过对应步骤 */
function finish({rows,cfg,base,map,bg,scale,out,dry}){
  validate(rows);
  console.log(rows.join('\n'));
  if(dry){ console.log('(dry-run：未写 config / PNG)'); return; }
  if(cfg&&base) replaceConfig(cfg,base,rows);
  if(out&&map) renderDetail({rows,map,bg,scale,out});
}

module.exports={buildRows,makePut,validate,renderDetail,renderRaw,replaceConfig,finish,writePNG};
