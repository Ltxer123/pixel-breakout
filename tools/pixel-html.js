'use strict';
/* 图片 → 像素点 HTML（每格一个 div，纯色、无抗锯齿）
 * 复用 photo-to-bricks.js 的解码/包围盒/降采样/k-means 流程，产出：
 *   preview/brick/<名称>.png   砖块外观预览（格间 1px 缝）
 *   preview/pixel-html/<名称>.html  像素点页面 + 调色板 + 可复制的 config 片段
 * 用法：node pixel-html.js <图片.png> <名称> [N] [k]
 */
const fs = require('fs');
const path = require('path');
const ptb = require(path.join(__dirname, 'photo-to-bricks.js'));

function quiet(fn) {
  const log = console.log;
  console.log = () => {};
  try { return fn(); } finally { console.log = log; }
}

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildHtml(name, art, map, N, bg) {
  const chars = Object.keys(map).sort();
  const swatch = chars.map(k =>
    '<span class="sw"><i style="background:' + map[k] + '"></i>' + k + ' ' + map[k] + '</span>'
  ).join('');
  const cols = art[0].length, rows = art.length;
  const cw = Math.max(2, Math.min(Math.floor(266 / cols), Math.floor(320 / rows)));
  const cfgEntry = "{n:'" + name + "',cw:" + cw + ",v:[\n"
    + " {n:'" + name + "',m:{" + chars.map(k => "'" + k + "':'" + map[k] + "'").join(',') + "}}],\n"
    + " a:[\n" + art.map(r => '  "' + r + '"').join(',\n') + "\n]}";
  return `<!DOCTYPE html>
<html lang="zh-CN"><head><meta charset="utf-8">
<title>${esc(name)} · 像素点</title>
<style>
html,body{margin:0;padding:0;background:#0b1017;color:#c8d6e5;
 font-family:"Microsoft YaHei","PingFang SC",sans-serif}
h1{margin:22px 0 4px;font-size:22px;letter-spacing:4px;color:#e8f0f8}
.meta{margin:0 0 16px;font-size:12px;color:#56c8d2;letter-spacing:2px}
.wrap{padding:0 22px 40px}
#pix{display:grid;gap:1px;padding:1px;background:#1d2733;
 width:max-content;box-shadow:6px 6px 0 rgba(0,0,0,.4)}
#pix div{background:#000}
.bar{display:flex;gap:8px;margin:12px 0 20px}
.bar button{font-family:inherit;font-size:13px;padding:7px 16px;cursor:pointer;
 background:#243244;color:#c8d6e5;border:2px solid #3d5a75}
.bar button:hover{border-color:#56c8d2;color:#fff}
h2{font-size:14px;letter-spacing:3px;color:#f0c444;margin:22px 0 10px}
.sw{display:inline-flex;align-items:center;gap:6px;margin:0 12px 8px 0;font-size:12px;color:#9db2c8}
.sw i{width:14px;height:14px;display:inline-block;border:1px solid #000}
pre{background:#161e2a;border:2px solid #2e4257;padding:12px;font-size:11px;
 line-height:1.5;max-height:420px;overflow:auto;white-space:pre}
</style></head>
<body><div class="wrap">
<h1>${esc(name)}</h1>
<p class="meta">${cols}×${rows} 像素点 · ${chars.length} 色 · 背景 ${bg}</p>
<div class="bar">
<button data-s="6">6px</button>
<button data-s="10">10px</button>
<button data-s="16">16px</button>
<button id="copyBtn">复制 config 片段</button>
</div>
<div id="pix"></div>
<h2>调色板</h2>
<div>${swatch}<span class="sw"><i style="background:${bg}"></i>. 背景</span></div>
<h2>config.js 片段</h2>
<pre id="code">${esc(cfgEntry)}</pre>
</div>
<script>
const ART=${JSON.stringify(art)};
const MAP=${JSON.stringify(map)};
const BG=${JSON.stringify(bg)};
const pix=document.getElementById('pix');
function draw(size){
 pix.style.gridTemplateColumns='repeat('+ART[0].length+', '+size+'px)';
 pix.innerHTML='';
 for(const row of ART) for(const ch of row){
  const d=document.createElement('div');
  d.style.width=size+'px'; d.style.height=size+'px';
  d.style.background=(ch==='.')?BG:(MAP[ch]||'#888888');
  pix.appendChild(d);
 }
}
draw(10);
for(const b of document.querySelectorAll('.bar button[data-s]'))
 b.onclick=()=>draw(+b.dataset.s);
document.getElementById('copyBtn').onclick=async()=>{
 const txt=document.getElementById('code').textContent;
 try{ await navigator.clipboard.writeText(txt); document.getElementById('copyBtn').textContent='已复制'; }
 catch(e){ document.getElementById('copyBtn').textContent='复制失败，请手动全选'; }
};
</script></body></html>
`;
}

if (require.main === module) {
  const file = process.argv[2];
  const name = process.argv[3] || path.basename(file, path.extname(file));
  const N = parseInt(process.argv[4] || '40', 10);
  const k = parseInt(process.argv[5] || '9', 10);
  const brickPng = path.join(__dirname, '..', 'preview', 'brick', name + '.png');
  fs.mkdirSync(path.dirname(brickPng), { recursive: true });
  const out = quiet(() => ptb.convert(file, name, N, k, brickPng));
  const bg = out.bg || '#3d5166';
  const html = buildHtml(name, out.art, out.map, N, bg);
  const htmlDir = path.join(__dirname, '..', 'preview', 'pixel-html');
  fs.mkdirSync(htmlDir, { recursive: true });
  const htmlPath = path.join(htmlDir, name + '.html');
  fs.writeFileSync(htmlPath, html, 'utf8');
  console.log(name + ': ' + N + 'x' + N + ' 色数 ' + Object.keys(out.map).length
    + ' → ' + htmlPath);
}
