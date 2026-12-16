'use strict';
/* 用 preview/pixel-html/<名称>.html 的最新网格整段替换 config.js 里这几幅图案的基座
 * 用法：node refresh-pictures.js 哆啦 小新 老鼠 龙猫
 * 前提：这些基座是 BASES 末尾连续的一段（import-pixel-html.js 就是这么追加的）
 */
const fs = require('fs');
const path = require('path');

const CFG = path.join(__dirname, '..', 'js', 'config.js');
const HTML_DIR = path.join(__dirname, '..', 'preview', 'pixel-html');

function readGrid(name) {
  const h = fs.readFileSync(path.join(HTML_DIR, name + '.html'), 'utf8');
  return {
    art: JSON.parse(h.match(/const ART=(\[[\s\S]*?\]);\n/)[1]),
    map: JSON.parse(h.match(/const MAP=(\{[\s\S]*?\});\n/)[1])
  };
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

const names = process.argv.slice(2);
if (!names.length) throw new Error('需要给出图案名');
let s = fs.readFileSync(CFG, 'utf8');
const close = s.indexOf('\n];\n\nconst PICTURES');
if (close < 0) throw new Error('找不到 BASES 结尾');
const start = s.indexOf("{n:'" + names[0] + "'");
if (start < 0 || start > close) throw new Error('找不到 ' + names[0] + ' 基座起始位置');

const blocks = names.map(n => {
  const g = readGrid(n);
  return entry(n, g.art, g.map);
});
s = s.slice(0, start) + blocks.join(',\n') + s.slice(close);
fs.writeFileSync(CFG, s, 'utf8');
console.log('OK 已刷新:', names.join(' '));
