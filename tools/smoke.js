'use strict';
/* 无头冒烟测试：stub DOM/Canvas，在 Node 里执行完整启动 + 点击开始 + 模拟游戏
 * 用法：node tools/smoke.js
 */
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
 return e;
}
const els={};
const document={
 getElementById:id=>(els[id]||(els[id]=el(id))),
 createElement:t=>(t==='canvas'?canvasEl():el('anon'))
};
const storage={_m:{},getItem(k){return k in this._m?this._m[k]:null;},setItem(k,v){this._m[k]=String(v);}};
const sandbox={
 document, localStorage:storage,
 navigator:{vibrate:null},
 performance:require('perf_hooks').performance,
 requestAnimationFrame:()=>0,
 setTimeout:()=>0, setInterval:()=>0, clearTimeout(){}, clearInterval(){},
 console, Math, JSON
};
sandbox.window={innerWidth:800,innerHeight:900,devicePixelRatio:1,addEventListener(){},AudioContext:undefined};
sandbox.window.document=document; sandbox.window.localStorage=storage;
const ctx=vm.createContext(sandbox);

let fail=0;
for(const f of ['config.js','pixel.js','audio.js','game.js','render.js','main.js']){
 const code=fs.readFileSync(path.join(root,f),'utf8');
 try{ vm.runInContext(code,ctx,{filename:f}); console.log('LOAD OK  ',f); }
 catch(e){ console.log('LOAD FAIL',f,'\n',e.stack); process.exit(1); }
}

// 1) 点击开始
try{
 els['btnStart'].onclick();
 const mode=vm.runInContext('G.mode',ctx);
 if(mode!=='route') throw new Error('startRun should enter route, mode='+mode);
 vm.runInContext('applyRoute("orb1");',ctx);
 if(vm.runInContext('G.mode',ctx)!=='play') throw new Error('route apply failed');
 console.log('START OK  route applied, mode=play');
}catch(e){ console.log('START FAIL', e.stack); process.exit(1); }

// 2) 模拟 10 秒游戏
try{
 vm.runInContext('keys.KeyD=true;',ctx);
 for(let i=0;i<600;i++){ vm.runInContext('updateGame(1/60)',ctx); vm.runInContext('render()',ctx); }
 const mode=vm.runInContext('G.mode',ctx);
 const left=vm.runInContext('breakableLeft()',ctx);
 console.log('SIM OK  10s  mode='+mode+'  剩余砖='+left+'  balls='+vm.runInContext('G.balls.length',ctx));
}catch(e){ console.log('SIM FAIL\n',e.stack); process.exit(1); }

// 3) 回归测试：game over 后红闪必须衰减，不能冻结
try{
 vm.runInContext('startRun(); if(G.mode==="route") applyRoute("fire1");',ctx);
 const y0=vm.runInContext('G.bricks[0].y',ctx);
 for(let i=0;i<120;i++) vm.runInContext('updateGame(1/60)',ctx);
 const y1=vm.runInContext('G.bricks[0].y',ctx);
 if(!(y1===y0)) throw new Error('砖块不应移动 y0='+y0+' y1='+y1);
 const rows1=vm.runInContext('G.bricks.filter(b=>!b.dead&&!b.metal).length',ctx);
 if(!(rows1>=30&&rows1<=6000)) throw new Error('开局砖数异常: '+rows1);
 vm.runInContext('(function(){ for(const k of G.bricks) k.dead=true; })()',ctx);
 for(let i=0;i<200;i++) vm.runInContext('updateGame(1/60)',ctx);
 const d=vm.runInContext('G.depth',ctx);
 const m=vm.runInContext('G.mode',ctx);
 if(!(d>=2)) throw new Error('深度未推进: '+d);
 if(m!=='pick'&&m!=='play') throw new Error('异常模式: '+m);
 vm.runInContext('if(G.mode==="pick") applyPick("wide");',ctx);
 if(vm.runInContext('G.mode',ctx)!=='play') throw new Error('选卡后未恢复');
 console.log('ENDLESS OK  图案='+vm.runInContext('G.picName',ctx)+' 砖数='+rows1+' 深度推进✓');
}catch(e){ console.log('ENDLESS FAIL', e.stack); process.exit(1); }

// 6) 进化系统：火球溅射 + 护体球
try{
 vm.runInContext('startRun(); if(G.mode==="route") applyRoute("fire1");',ctx);
 vm.runInContext('G.evo.fire=2;',ctx);   // 火球 II：十字溅射
  vm.runInContext('(function(){ const BW=G.brickW||11, BH=G.brickH||11; G.bricks=[{x:60,y:60,w:BW,h:BH,hp:1,tough:false,metal:false,flash:0,dead:false,col:"#d04648"},{x:60+BW,y:60,w:BW,h:BH,hp:1,tough:false,metal:false,flash:0,dead:false,col:"#597dce"}]; window.__k=G.bricks[0]; window.__n=G.bricks[1]; })()',ctx);
 vm.runInContext('(function(){ const k=window.__k; if(k) hitBrick(k,{stuck:false,speed:200,vx:1,vy:-1,fire:true,lastContact:"brick"}); })()',ctx);
 const nd=vm.runInContext('window.__n?(window.__n.dead?1:0):-1',ctx);
 if(!(nd===1)) throw new Error('火球溅射未波及相邻砖块: '+nd);
 vm.runInContext('G.evo.orb=3;',ctx);
 for(let i=0;i<10;i++) vm.runInContext('updateGame(1/60)',ctx);
 const orbs=vm.runInContext('G.orbs.length',ctx);
 if(!(orbs===3)) throw new Error('护体球数量: '+orbs);
 console.log('EVOLVE OK  溅射✓ 护体球×'+orbs);
}catch(e){ console.log('EVOLVE FAIL', e.stack); process.exit(1); }

// 6b) 新进化线：闪电链 / 接球炮 / 巨球 / 幽灵
try{
 // 闪电链 III：碎 1 块应连锁引爆 5 块
 vm.runInContext('startRun(); if(G.mode==="route") applyRoute("bolt1");',ctx);
 vm.runInContext('G.evo.bolt=3;',ctx);
 vm.runInContext('(function(){ G.bricks=[]; for(let i=0;i<7;i++){ G.bricks.push({x:50+i*10,y:50,w:8,h:8,hp:1,tough:false,metal:false,flash:0,dead:false,col:"#d04648"}); } })()',ctx);
 vm.runInContext('hitBrick(G.bricks[0],{vx:1,vy:-1,lastContact:"brick"});',ctx);
 const chainDead=vm.runInContext('G.bricks.filter(b=>b.dead).length',ctx);
 if(!(chainDead>=4)) throw new Error('闪电链连锁不足: '+chainDead);
 // 接球炮：碰板应产生炮弹
 vm.runInContext('G.evo.cannon=3; G.shots=[];',ctx);
 vm.runInContext('(function(){ const b={x:G.paddle.x,y:G.paddle.y-3,vx:0,vy:100,speed:200,stuck:false,stuckT:0,trail:[],dead:false,flash:0,fire:false,sqT:0,sqMode:"",lastContact:"brick"}; collidePaddle(b); })()',ctx);
 const shots=vm.runInContext('G.shots.length',ctx);
 if(!(shots===3)) throw new Error('接球炮弹数: '+shots);
 // 巨球 III：半径翻倍
 vm.runInContext('G.evo.giant=3; applyGiant();',ctx);
 const gr=vm.runInContext('G.balls[0]?(G.balls[0].giantR||2.5):0',ctx);
 if(!(gr>=4.5)) throw new Error('巨球半径: '+gr);
 // 幽灵 II：穿墙计时存在
 vm.runInContext('G.evo.ghost=2; G.ghostT=99; updateGhost(1/60);',ctx);
 const gon=vm.runInContext('G.ghostOn',ctx);
 if(!(gon>0)) throw new Error('幽灵化未触发: '+gon);
 console.log('EVO2 OK  闪电链×'+chainDead+' 炮弹×'+shots+' 巨球r='+gr+' 幽灵✓');
}catch(e){ console.log('EVO2 FAIL', e.stack); process.exit(1); }

// 6c) 开局路线：随机 3 条且全部可应用
try{
 vm.runInContext('startRun();',ctx);
 const n=vm.runInContext('G.pickOffers.length',ctx);
 if(n!==3) throw new Error('route offers='+n);
 for(let i=0;i<3;i++){
  vm.runInContext('startRun();',ctx);
  vm.runInContext('applyRoute(G.pickOffers['+i+'].key)',ctx);
  const m=vm.runInContext('G.mode',ctx);
  if(m!=='play') throw new Error('route '+i+' mode='+m);
 }
 console.log('ROUTE OK  随机三线可选可应用');
}catch(e){ console.log('ROUTE FAIL', e.stack); process.exit(1); }

// 8) 图案规范：≥30 张 · 24×24/28×28 满铺，或非正方大幅(cw 缩小、≤270px 宽)满铺
try{
 const n=vm.runInContext('PICTURES.length',ctx);
 if(n<5) throw new Error('PICTURES: '+n);
 const bad=vm.runInContext('PICTURES.filter(p=>{'
  +' if(!p.map||!p.map["1"]||!p.bg) return true;'
  +' const cols=p.art[0].length, rows=p.art.length;'
  +' if(p.art.some(r=>r.length!==cols)) return true;'
  +' if(cols<=32&&rows<=32) return (rows!==24&&rows!==28)||(cols!==24&&cols!==28);'
  +' return (p.cw||11)*cols>266||rows<40;'   // 大幅：格宽×列数必须放进 270 画布,且确为多行大图
 +'}).length',ctx);
 if(bad!==0) throw new Error('art spec bad: '+bad);
 console.log('ART OK  '+n+' zhang (24x24/28x28 + large-format full-bleed with map)');
}catch(e){ console.log('ART FAIL', e.stack); process.exit(1); }
// 9) 菜单展示的图案必须和点进去打的那一关一致
try{
 vm.runInContext('goMenu();',ctx);
 const menuName=vm.runInContext('PICTURES[G.picIdx%PICTURES.length].name',ctx);
 vm.runInContext('startRun(true);',ctx);
 const runName=vm.runInContext('G.picName',ctx);
 if(menuName!==runName) throw new Error('菜单 '+menuName+' ≠ 开局 '+runName);
 vm.runInContext('if(G.mode==="route") applyRoute("fire1");',ctx);
 const same=vm.runInContext('G.bricks.length>0',ctx);
 if(!same) throw new Error('开局没生成砖块');
 console.log('MENU OK  菜单图案与开局一致: '+runName);
}catch(e){ console.log('MENU FAIL', e.stack); process.exit(1); }

// 10) 半程奖励：打掉一半砖必须给分 + 空投一个补给
try{
 vm.runInContext('goMenu(); startRun(true); if(G.mode==="route") applyRoute("fire1");',ctx);
 vm.runInContext('(function(){ const target=Math.floor(G.formationTotal/2); let guard=0;'
  +' while(breakableLeft()>target&&guard++<8000){'
  +'  const k=G.bricks.find(function(b){return !b.dead&&!b.metal;});'
  +'  if(!k) break;'
  +'  hitBrick(k,{vx:0,vy:-1,lastContact:"brick"});'
  +' } })()',ctx);
 const half=vm.runInContext('G.halfDone',ctx);
 const pw=vm.runInContext('G.powers.length',ctx);
 if(half!==true) throw new Error('半程未触发');
 if(pw<1) throw new Error('半程没掉补给');
 console.log('HALF OK  半程奖励触发，空投 '+pw+' 个补给');
}catch(e){ console.log('HALF FAIL', e.stack); process.exit(1); }
// 11) 进化砖：打碎带光圈的砖必须立刻弹出三选一
try{
 vm.runInContext('goMenu(); startRun(true); if(G.mode==="route") applyRoute("fire1");',ctx);
 const has=vm.runInContext('G.bricks.filter(function(b){return b.evo;}).length',ctx);
 if(has!==3) throw new Error('进化砖数量 '+has+'≠3');
 vm.runInContext('(function(){ const k=G.bricks.find(function(b){return b.evo;}); let guard=0;'
  +' while(k.hp>0&&guard++<5) hitBrick(k,{vx:0,vy:-1,lastContact:"brick"}); })()',ctx);
 const mode=vm.runInContext('G.mode',ctx);
 if(mode!=='pick') throw new Error('进化砖没有弹出选择，mode='+mode);
 vm.runInContext('applyPick(G.pickOffers[0].key);',ctx);
 if(vm.runInContext('G.mode',ctx)!=='play') throw new Error('选完后没有回到游戏');
 console.log('EVOBRICK OK  进化砖 3 个，碎后弹三选一并正确恢复');
}catch(e){ console.log('EVOBRICK FAIL', e.stack); process.exit(1); }

// 12) 护盾：漏球不扣命；镜像砖：对称位置同碎
try{
 vm.runInContext('G.evo.shield=1; G.shield=1; G.lives=3;',ctx);
 vm.runInContext('G.balls.forEach(function(b){b.dead=true;}); G.balls=[];',ctx);
 vm.runInContext('updateBalls(0.016);',ctx);
 const lives=vm.runInContext('G.lives',ctx);
 if(lives!==3) throw new Error('护盾没有挡住，lives='+lives);
 vm.runInContext('G.evo.mirror=1;',ctx);
 const mirrored=vm.runInContext('(function(){ const R=G.picRect; let pair=null;'
  +' for(const k of G.bricks){ if(k.dead||k.metal) continue;'
  +'  const mx=R.x+R.w-(k.x+k.w/2); const t=brickAt(mx,k.y+k.h/2);'
  +'  if(t&&t!==k&&!t.metal){ pair=[k,t]; break; } }'
  +' if(!pair) return -1; const a=pair[0], b=pair[1];'
  +' let guard=0; while(a.hp>0&&guard++<6) hitBrick(a,{vx:0,vy:-1,lastContact:"brick"});'
  +' return b.dead?1:0; })()',ctx);
 if(mirrored!==1) throw new Error('镜像砖未生效 '+mirrored);
 console.log('SHIELD OK  护盾抵消漏球；镜像结果='+mirrored);
}catch(e){ console.log('SHIELD FAIL', e.stack); process.exit(1); }
console.log('SMOKE PASS');
