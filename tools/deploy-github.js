'use strict';
/* GitHub 部署：建仓库 + 上传游戏 + 开启 Pages
 * 用法：node tools/deploy-github.js <你的token>
 */
const fs=require('fs'), path=require('path');
const token=process.argv[2];
if(!token) throw new Error('用法: node tools/deploy-github.js <token>');
const root=path.join(__dirname,'..');
const repoName='pixel-breakout';
const base='https://api.github.com';

async function req(method,url,body){
 for(let a=0;a<3;a++){
  try{
   const r=await fetch(url,{method,
    body:body?JSON.stringify(body):undefined,
    headers:{'Authorization':'Bearer '+token,'User-Agent':'pixel-breakout-deploy',
     'Accept':'application/vnd.github+json','Content-Type':'application/json'}});
   if(r.status>=500) throw new Error('github 服务端错误 '+r.status);
   const data=(r.status===204)?null:(await r.json().catch(()=>null));
   return {status:r.status,data};
  }catch(e){
   if(a===2) throw e;
   console.log('  网络抖动，重试',a+2,'/3 ...');
   await new Promise(r=>setTimeout(r,1500));
  }
 }
}

(async()=>{
 const me=await req('GET',base+'/user');
 if(me.status!==200) throw new Error('token 校验失败(HTTP '+me.status+')：请确认 token 有效且未过期');
 const user=me.data.login;
 console.log('账号确认:',user);

 const cr=await req('POST',base+'/user/repos',
  {name:repoName,private:false,auto_init:false,description:'像素打砖块 · 无尽下压'});
 if(cr.status===201) console.log('仓库已创建');
 else if(cr.status===422) console.log('仓库已存在，直接上传文件');
 else throw new Error('建仓库失败: '+cr.status+' '+JSON.stringify(cr.data));

 const files=['index.html','js/config.js','js/pixel.js','js/audio.js','js/game.js','js/render.js','js/main.js','README.md'];
 const ver=Date.now();
 for(const f of files){
  const p=path.join(root,f);
  if(!fs.existsSync(p)){ console.log('跳过(不存在):',f); continue; }
  let raw=fs.readFileSync(p,'utf8');
  if(f==='index.html'){ raw=raw.replace(/js\/([a-z]+\.js)/g,'js/$1?v='+ver); }
  const content=Buffer.from(raw,'utf8').toString('base64');
  const url=base+'/repos/'+user+'/'+repoName+'/contents/'+f;
  const ex=await req('GET',url);
  const body={message:'deploy '+f,content};
  if(ex.status===200&&ex.data&&ex.data.sha) body.sha=ex.data.sha;
  const up=await req('PUT',url,body);
  if(up.status!==200&&up.status!==201) throw new Error('上传失败 '+f+': HTTP '+up.status);
  console.log('上传:',f);
 }

 const pg=await req('POST',base+'/repos/'+user+'/'+repoName+'/pages',
  {source:{branch:'main',path:'/'}});
 if(pg.status===201||pg.status===204) console.log('Pages 已开启');
 else if(pg.status===409) console.log('Pages 已存在');
 else console.log('Pages 返回',pg.status,'（若未开启，稍后在仓库 Settings→Pages 里点一下）');

 console.log('\n完成！你的游戏链接（1-2 分钟后生效）:');
 console.log('https://'+user+'.github.io/'+repoName+'/');
})().catch(e=>{ console.error('DEPLOY FAIL\n',e.message||e); process.exit(1); });