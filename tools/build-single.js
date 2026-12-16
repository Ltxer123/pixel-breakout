'use strict';
/* 单文件构建：把 CSS 之外的全部 <script src> 内联进一个 HTML
 * 用法：node tools/build-single.js
 * 输出：D:\小游戏\像素打砖块-单文件版.html（拷贝这一个文件即可在手机/电脑离线玩）
 */
const fs=require('fs'), path=require('path');
const root=path.join(__dirname,'..');
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
const srcs=[...html.matchAll(/<script src="([^"]+)"><\/script>/g)].map(m=>m[1]);
if(srcs.length===0) throw new Error('未找到需要内联的 script');
for(const src of srcs){
 const p=path.join(root,...src.split('/'));
 const code=fs.readFileSync(p,'utf8');
 html=html.replace('<script src="'+src+'"></script>',
  '<script>\n'+code+'\n</script>');
}
if(/<script src=/.test(html)) throw new Error('仍有未内联的 script');
const out=path.join(root,'..','像素打砖块-单文件版.html');
fs.writeFileSync(out,html);
console.log('OK',out);
console.log('大小:',(html.length/1024).toFixed(1),'KB','内联脚本:',srcs.length,'个');