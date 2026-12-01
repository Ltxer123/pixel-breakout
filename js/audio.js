'use strict';
/* ============================================================
 * audio.js —— 芯片音频引擎 v4
 * 设计原则：BGM 与连击音效是同一首歌——
 *  同调（C 大调）、同音阶（大调五声：哆来咪唆啦）、同音色族、节拍量化
 * 震屏/打击层音效照旧。
 * ============================================================ */

const AudioSys={
 ctx:null, master:null, sfxG:null, musG:null,
 muted:false, timer:null, step:0, nextT:0, lastGrid:0, intensity:0,

 unlock(){
  if(!this.ctx){
   try{
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC) return;
    this.ctx=new AC();
    const c=this.ctx;
    this.master=c.createGain();
    this.master.gain.value=this.muted?0:0.5;
    this.master.connect(c.destination);
    this.sfxG=c.createGain(); this.sfxG.gain.value=1.35;
  this.comp=c.createDynamicsCompressor();
  this.sfxG.connect(this.comp); this.comp.connect(this.master);
    this.musG=c.createGain(); this.musG.gain.value=0.5;  this.musG.connect(this.master);
    this.nextT=c.currentTime+0.1;
    this.timer=setInterval(()=>this.sched(),50);
   }catch(err){}
  }else if(this.ctx.state==='suspended'){
   this.ctx.resume();
  }
 },

 toggleMute(){
  this.muted=!this.muted;
  try{ localStorage.setItem('pxb_mute',this.muted?'1':'0'); }catch(err){}
  if(this.master) this.master.gain.value=this.muted?0:0.5;
 },

 beep(f,d,type,v,slide,dest,at){
  if(!this.ctx||this.muted) return;
  type=type||'square'; v=v||0.15;
  const c=this.ctx, o=c.createOscillator(), g=c.createGain();
  const t=at||c.currentTime;
  o.type=type;
  o.frequency.setValueAtTime(f,t);
  if(slide) o.frequency.linearRampToValueAtTime(Math.max(30,f+slide),t+d);
  g.gain.setValueAtTime(v,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+d);
  o.connect(g); g.connect(dest||this.sfxG);
  o.start(t); o.stop(t+d+0.03);
 },

 noise(d,v,dest,at){
  if(!this.ctx||this.muted) return;
  v=v||0.1;
  const c=this.ctx, n=c.createBufferSource(), g=c.createGain();
  const len=Math.max(1,(c.sampleRate*d)|0);
  const buf=c.createBuffer(1,len,c.sampleRate);
  const ch=buf.getChannelData(0);
  for(let i=0;i<len;i++) ch[i]=Math.random()*2-1;
  n.buffer=buf;
  const t=at||c.currentTime;
  g.gain.setValueAtTime(v,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+d);
  n.connect(g); g.connect(dest||this.sfxG);
  n.start(t);
 },

 /* ---- 打击层音效 ---- */
 brick(combo){
  // 打击层：低频冲击 + 破碎噪声（立即）
  this.beep(150,0.09,'triangle',0.55,-60);
  this.noise(0.06,0.22);
  // 奖励层：五声音阶随连击上行，量化到 BGM 节拍网格
  if((combo||0)>1) this.marimba(this.pentaNote(Math.min(combo-2,19)));
 },
 /* C 大调五声音阶：Do Re Mi Sol La（跨和弦永远和谐） */
 pentaNote(i){
  const deg=[0,2,4,7,9];
  const oct=Math.floor(i/5), st=deg[i%5];
  return 261.63*Math.pow(2,(st+12*oct)/12);
 },
 /* 马林巴音色：对齐 BGM 十六分音符网格 */
 marimba(f){
  if(!this.ctx||this.muted) return;
  const c=this.ctx;
  let t=c.currentTime+0.01;
  if(this.lastGrid>c.currentTime&&this.lastGrid<=c.currentTime+0.1) t=this.lastGrid;
  this.beep(f,0.2,'sine',0.26,0,this.sfxG,t);
  this.beep(f*2,0.08,'sine',0.09,0,this.sfxG,t);
 },
 crack(){ this.beep(220,0.05,'square',0.18,-80); this.noise(0.04,0.14); },
 paddle(){ this.beep(120,0.07,'triangle',0.18,-30); this.noise(0.03,0.07); },
 wall(){ this.beep(210,0.03,'square',0.05); },
 power(){ this.beep(660,0.09,'square',0.07,300); },
 laser(){ this.beep(900,0.09,'sawtooth',0.05,-650); },
 life(){ const f=[523,659,784];
  for(let i=0;i<f.length;i++) setTimeout(()=>this.beep(f[i],0.1,'triangle',0.11),i*70); },
 buy(){ this.beep(660,0.06,'square',0.08);
  setTimeout(()=>this.beep(990,0.08,'square',0.08),60); },
 milestone(combo){
  const base=this.pentaNote(Math.min(Math.max((combo||1)-1,0),19));
  this.beep(base,0.06,'sine',0.2);
  setTimeout(()=>this.beep(base*1.25,0.06,'sine',0.2),55);
  setTimeout(()=>this.beep(base*1.5,0.10,'sine',0.22),110);
  this.noise(0.08,0.12);
 },
 lose(){ this.beep(300,0.45,'sawtooth',0.15,-240); },
 over(){ this.beep(260,0.8,'sawtooth',0.16,-200); },
 clear(){ const f=[523,659,784,1047];
  for(let i=0;i<f.length;i++) setTimeout(()=>this.beep(f[i],0.12,'triangle',0.12),i*80); },
 click(){ this.beep(980,0.05,'square',0.06); },
 boom(){ this.beep(70,0.25,'triangle',0.22,-30); this.noise(0.18,0.16); },
 horn(){ this.beep(98,0.4,'square',0.12,-20); },
 finale(){
  this.beep(90,0.6,'triangle',0.2,-40);
  this.beep(160,0.9,'sawtooth',0.05,500);
  this.noise(0.3,0.12);
 },

 /* ---- 反应式 BGM：140BPM，C-G-Am-F 循环（C 大调，与连击音阶同调） ---- */
 m2f(m){ return 440*Math.pow(2,(m-69)/12); },
 duckMusic(on){ if(this.musG) this.musG.gain.value=on?0.12:0.5; },
 kick(t){
  if(!this.ctx||this.muted) return;
  const c=this.ctx,o=c.createOscillator(),g=c.createGain();
  o.type='sine';
  o.frequency.setValueAtTime(130,t);
  o.frequency.exponentialRampToValueAtTime(45,t+0.1);
  g.gain.setValueAtTime(0.5,t);
  g.gain.exponentialRampToValueAtTime(0.001,t+0.12);
  o.connect(g); g.connect(this.musG); o.start(t); o.stop(t+0.14);
 },
 snare(t){
  this.noise(0.09,0.16,this.musG,t);
  this.beep(190,0.04,'triangle',0.08,0,this.musG,t);
 },
 sched(){
  const c=this.ctx; if(!c) return;
  const spq=60/140/4;                       // 140BPM 十六分音符
  if(this.nextT<c.currentTime) this.nextT=c.currentTime+0.05;
  while(this.nextT<c.currentTime+0.18){
   const s=this.step%64;
   const bar=Math.floor(s/16), st=s%16;
   const root=[48,43,45,41][bar];           // C3 G2 A2 F2
   const t=this.nextT;
   // 层0：鼓组 + 贝斯（永远在）
   if(st%4===0) this.kick(t);
   if(st===4||st===12) this.snare(t);
   if(st%2===1) this.noise(0.02,0.045,this.musG,t);
   else if(this.intensity>=1) this.noise(0.015,0.02,this.musG,t);
   if(st%2===0){
    const n=root-12+(st%8===6?7:0);
    this.beep(this.m2f(n),spq*1.8,'square',0.16,0,this.musG,t);
   }
   // 层1：主旋律（C 大调五声，低八度让位给连击音阶）
   if(this.intensity>=1){
    const mel=[60,0,64,0,67,0,64,0, 67,0,72,0,67,0,64,0,
               57,0,60,0,64,0,60,0, 64,0,69,0,67,0,64,0,
               69,0,64,0,60,0,64,0, 60,0,67,0,64,0,60,0,
               55,0,59,0,62,0,59,0, 62,0,67,0,62,0,59,0][s];
    if(mel) this.beep(this.m2f(mel-12),spq*1.7,'triangle',0.13,0,this.musG,t);
   }
   // 层2：和弦琶音（深度 ≥5 解锁）
   if(this.intensity>=2&&st%2===0){
    const arpN=[root+12,root+16,root+19,root+24][Math.floor(st/2)%4];
    this.beep(this.m2f(arpN),spq*0.9,'square',0.055,0,this.musG,t);
   }
   // 层3：贝斯高八度点缀（深度 ≥7 解锁）
   if(this.intensity>=3&&st%8===6){
    this.beep(this.m2f(root+12),spq*0.8,'square',0.1,0,this.musG,t);
   }
   this.step++; this.nextT+=spq;
  }
  this.lastGrid=this.nextT;
 }
};