const fs=require('fs'),vm=require('vm');
const code=['config','pixel','audio','game','render'].map(f=>fs.readFileSync('D:/小游戏/pixel-breakout/js/'+f+'.js','utf8')).join('\n;\n');
const el=()=>({getContext:()=>new Proxy({},{get:()=>()=>({})}),appendChild:()=>{},style:{},textContent:'',className:'',innerHTML:'',width:0,height:0,addEventListener:()=>{},getBoundingClientRect:()=>({left:0,top:0,width:270,height:440}),dataset:{}});
const ctx={document:{getElementById:()=>el(),createElement:()=>el()},window:{},navigator:{}};
vm.createContext(ctx);
vm.runInContext(code,ctx);
vm.runInContext('resetGame();',ctx);
// 球在砖正上方微嵌，vy向下 → collideBricks 走普通碰撞路径
function putBall(bx,by){
 vm.runInContext('G.balls=[{x:'+bx+',y:'+by+',vx:0,vy:120,speed:120,stuck:false,trail:[],flash:0,fire:false,sqT:0,sqMode:"",lastContact:"paddle"}];',ctx);
}
// 两块砖：先碰 A 再碰 B
vm.runInContext('G.bricks=[{x:50,y:60,w:8,h:8,hp:1,tough:false,metal:false,flash:0,dead:false,col:"#d04648"},{x:80,y:60,w:8,h:8,hp:1,tough:false,metal:false,flash:0,dead:false,col:"#597dce"}];',ctx);
vm.runInContext('G.brickStreak=0; G.noShakeT=0; G.shakeT=0; G.shakeAmp=0;',ctx);
// 碰第一块砖（球嵌入砖顶 0.1）
putBall(54,60-2.5+0.1);
vm.runInContext('collideBricks(G.balls[0]);',ctx);
const s1=vm.runInContext('G.brickStreak',ctx);
const d1=vm.runInContext('G.bricks[0].dead',ctx);
const lc1=vm.runInContext('G.balls[0].lastContact',ctx);
// 碰第二块砖
putBall(84,60-2.5+0.1);
vm.runInContext('collideBricks(G.balls[0]);',ctx);
const s2=vm.runInContext('G.brickStreak',ctx);
const shake=vm.runInContext('G.shakeT',ctx);
const amp=vm.runInContext('G.shakeAmp',ctx);
const freeze=vm.runInContext('G.freezeT',ctx);
console.log('streak1='+s1+' dead1='+d1+' lc1='+lc1+' | streak2='+s2+' shakeT='+shake+' amp='+amp+' freeze='+freeze.toFixed(3));
if(s1!==1||s2!==2||shake<=0||amp<=0){ console.log('SHAKE FAIL'); process.exit(1); }
console.log('SHAKE OK  第2块砖连弹触发 shakeT='+shake+' amp='+amp);