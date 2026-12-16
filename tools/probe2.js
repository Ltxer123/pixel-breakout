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
for(let i=0;i<6;i++){
 vm.runInContext('try{ startRun(); if(G.mode==="route") applyRoute("fire1"); }catch(e){ G.spawnErr="START: "+e.message; }',ctx);
 const n=vm.runInContext('G.bricks.length',ctx);
 const nm=vm.runInContext('String(G.picName)',ctx);
 const err=vm.runInContext('String(G.spawnErr||"")',ctx);
 console.log(i+1, 'bricks='+n, 'pic='+nm, err);
}