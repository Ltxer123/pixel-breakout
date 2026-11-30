'use strict';
/* ============================================================
 * config.js —— 全部数值都在这里调
 * 伪无尽模式：砖阵持续下压，清完一个编队 = 深度+1
 * ============================================================ */

const CFG={
 W:270, H:440,
 TOP:30, XL:2, XR:268,
 PADDLE:{ y:292, w:56, h:8, keyspeed:270 },
 BALL:{ r:2.5, speed:215, maxSpeed:460, accelBrick:1.6, accelPaddle:4,
  rampSpeed:2.5 },
 LIVES:3,
 BRICK:{ w:20, h:10, cols:12, ox:15, oy:72 },
 POWER_CHANCE:0.12,
 ROWCOLORS:['#d04648','#d27d2c','#dad45e','#6daa2c','#6dc2ca','#597dce','#8595a1'],
 COMBO_WINDOW:2.5,

 /* 无尽下压 */
 DESCENT:{ base:6, perDepth:1.2, max:26, gap:56, breachPad:4 },
 BREACH_SAFE:240,         // 距防线 240px 内开始亮威胁条

 JUICE:{ hitstopFrames:3, hitstopMileFrames:5, shakeMax:12, ghostFrames:5,
  chunkCount:16, trailLen:26, finaleSlow:0.28, finaleDur:1.5, finaleZoom:1.9 },

 FINISHER:{ trigger:3, interval:0.16 }
};

/* 阶段三选一奖励池（w=权重） */
const PICKS=[
 {id:'wide',  icon:'iconWide', name:'加宽挡板', desc:'挡板 +20%（可叠加 2 次）',        max:2, w:3},
 {id:'life',  icon:'heart', name:'补充生命', desc:'+1 生命（上限 5）',               max:3, w:3},
 {id:'multi', icon:'iconMulti', name:'分裂球',   desc:'立即分裂出 1 颗新球（上限 6 球）', max:3, w:3},
 {id:'laser', icon:'iconLaser', name:'激光挡板', desc:'本局永久激光（唯一）',            max:1, w:2},
 {id:'slow',  icon:'iconSlow', name:'时缓场',   desc:'球速永久 -8%（可叠 3 次）',        max:3, w:2},
 {id:'combo', icon:'iconCombo', name:'连击延长', desc:'连击窗口 +0.5 秒（可叠 2 次）',    max:2, w:2},
 {id:'fire',  icon:'iconFire', name:'火球核心', desc:'本局永久穿透（唯一 · 稀有）',      max:1, w:1}
];