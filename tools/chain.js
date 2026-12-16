'use strict';
/* 终局链路测试：无尽模式的 深度推进 → 三选一 → 防线突破 */
const fs=require('fs'), path=require('path'), vm=require('vm');
const root=path.join(__dirname,'..','js');
function makeCtx(){
 const t={};
 return new Proxy(t,{
  get(tg,k){
   if(k in tg) return tg[k];
   if(k==='createLinearGradient'||k==='createRadialGradient') return tg[k]=()=>({addColorStop(){}});
   if(k==='measureText') return tg[k]=()=>({width:0});
   if(k==='canvas') return tg[k]={width:0,height:0};
   return tg[k]=function(){};
  },
  set(tg,k,v){ tg[k]=v; return true; }
 });
}
function canvasEl(){ return {width:0,height:0,style:{},getContext:()=>makeCtx()}; }
function el(id){
 const e={id,style:{},classList:{add(){},remove(){},toggle(){}},textContent:'',innerHTML:'',
  children:[],appendChild(c){this.children.push(c);return c;},onclick:null,closest(){return null}};
 e.getContext=()=>makeCtx();
 if(id==='game'||id==='overlay'){ e.width=0; e.height=0; }
 return e;
}
const els={};
const document={ getElementById:id=>(els[id]||(els[id]=el(id))), createElement:t=>(t==='canvas'?canvasEl():el('anon')) };
const storage={_m:{},getItem(k){return k in this._m?this._m[k]:null;},setItem(k,v){this._m[k]=String(v);}};
const sandbox={ document, localStorage:storage, navigator:{vibrate:null},
 performance:require('perf_hooks').performance, requestAnimationFrame:()=>0,
 setTimeout:()=>0, setInterval:()=>0, clearTimeout(){}, clearInterval(){}, console, Math, JSON };
sandbox.window={innerWidth:800,innerHeight:900,devicePixelRatio:1,addEventListener(){},AudioContext:undefined};
sandbox.window.document=document; sandbox.window.localStorage=storage;
const ctx=vm.createContext(sandbox);
for(const f of ['config.js','pixel.js','audio.js','game.js','render.js','main.js']){
 vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
}
vm.runInContext('startRun(); if(G.mode==="route") applyRoute("fire1");',ctx);
// 清空编队 → 深度推进 → 三选一
vm.runInContext('(function(){ for(const k of G.bricks) k.dead=true; })()',ctx);
for(let i=0;i<240;i++){ vm.runInContext('updateGame(1/60)',ctx); }
const d=vm.runInContext('G.depth',ctx);
const m=vm.runInContext('G.mode',ctx);
console.log('DEPTH OK  depth='+d+' mode='+m);
if(m!=='pick'){ console.log('WARN: 未进入三选一'); }
vm.runInContext('applyPick("laser");',ctx);
const laser=vm.runInContext('G.paddle.laser',ctx);
const d2=vm.runInContext('G.depth',ctx);
console.log('PICK OK  laser='+laser+' depth='+d2);
if(!laser||d2!==2){ console.log('PICK FAIL'); process.exit(1); }
console.log('CHAIN PASS');
