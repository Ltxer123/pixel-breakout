'use strict';
/* 把 preview/pixel-html/<名称>.html 里的像素网格导入 config.js 的 BASES
 * 用法：node import-pixel-html.js 哆啦 小新 老鼠 龙猫
 * 已存在的基座会被跳过（按 {n:'<名称>' 判断）
 */
const fs = require('fs');
const path = require('path');

const CFG = path.join(__dirname, '..', 'js', 'config.js');
const HTML_DIR = path.join(__dirname, '..', 'preview', 'pixel-html');

function readGrid(name) {
  const file = path.join(HTML_DIR, name + '.html');
  const h = fs.readFileSync(file, 'utf8');
  const art = JSON.parse(h.match(/const ART=(\[[\s\S]*?\]);\n/)[1]);
  const map = JSON.parse(h.match(/const MAP=(\{[\s\S]*?\});\n/)[1]);
  return { art, map };
}

function entry(name, art, map) {
  const cols = art[0].length, rows = art.length;
  const cw = Math.max(2, Math.min(Math.floor(266 / cols), Math.floor(320 / rows)));
  const keys = Object.keys(map).sort();
  const m = keys.map(k => "'" + k + "':'" + map[k] + "'").join(',');
  return "{n:'" + name + "',cw:" + cw + ",v:[\n"
    + " {n:'" + name + "',m:{" + m + "}}],\n"
    + " a:[\n" + art.map(r => '  "' + r + '"').join(',\n') + "\n]}";
}

let s = fs.readFileSync(CFG, 'utf8');
const added = [];
for (const name of process.argv.slice(2)) {
  if (s.includes("{n:'" + name + "'")) { console.log('跳过（已存在）:', name); continue; }
  const g = readGrid(name);
  g.art.forEach((r, i) => {
    if (r.length !== g.art[0].length) throw new Error(name + ' 行' + i + ' 宽度不一致');
  });
  const close = s.indexOf('\n];\n\nconst PICTURES');
  if (close < 0) throw new Error('config.js 找不到 BASES 结尾');
  s = s.slice(0, close) + ',\n' + entry(name, g.art, g.map) + s.slice(close);
  added.push(name + '(' + g.art.length + 'x' + g.art[0].length + ')');
}
fs.writeFileSync(CFG, s, 'utf8');
console.log('OK 新增:', added.join(' ') || '无');
