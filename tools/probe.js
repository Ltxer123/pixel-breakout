'use strict';
const fs=require('fs'), path=require('path'), vm=require('vm');
const root=path.join(__dirname,'..','js');
function makeCtx(){
 const t={};
 return new Proxy(t,{
  get(tg,k){ if(k in tg) return tg[k]; return tg[k]=function(){}; },
  set(tg,k,v){ tg[k]=v; return true; }
 });
}
function el(id){
 const e={id,style:{},classList:{add(){},remove(){},toggle(){}},textContent:'',innerHTML:'',
  children:[],appendChild(){},onclick:null,closest(){return null}};
 e.getContext=()=>makeCtx();
 return e;
}
const els={};
const document={ getElementById:id=>(els[id]||(els[id]=el(id))),
 createElement:()=>({width:0,height:0,style:{},getContext:()=>makeCtx()}) };
const storage={ getItem(){return null;}, setItem(){} };
const sandbox={ document, localStorage:storage, navigator:{vibrate:null},
 performance:require('perf_hooks').performance,
 requestAnimationFrame:()=>0, setTimeout:()=>0, setInterval:()=>0, console };
sandbox.window={ addEventListener(){} };
sandbox.window.document=document;
const ctx=vm.createContext(sandbox);
for(const f of ['config.js','pixel.js','audio.js','game.js','render.js','main.js']){
 vm.runInContext(fs.readFileSync(path.join(root,f),'utf8'),ctx,{filename:f});
}
const lens=vm.runInContext('PICTURES.map(p=>p.art.map(r=>r.length))',ctx);
const set=new Set(); lens.forEach(a=>a.forEach(n=>set.add(n)));
console.log('图案行长集合:',Array.from(set).sort((a,b)=>a-b).join(','));
console.log('P0 各行:',lens[0].join(','));
console.log('d1:',vm.runInContext('JSON.stringify({n:spawnFormation(1),w:G.bricks[0].w,x0:G.bricks[0].x,xN:G.bricks[G.bricks.length-1].x+G.bricks[G.bricks.length-1].w})',ctx));
console.log('d3:',vm.runInContext('JSON.stringify({n:spawnFormation(3),w:G.bricks[0].w,x0:G.bricks[0].x,xN:G.bricks[G.bricks.length-1].x+G.bricks[G.bricks.length-1].w})',ctx));
console.log('d5:',vm.runInContext('JSON.stringify({n:spawnFormation(5),w:G.bricks[0].w})',ctx));