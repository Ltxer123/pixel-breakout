const t=process.argv[2];
const fs=require('fs'),crypto=require('crypto');
const files=['index.html','js/config.js','js/game.js','js/main.js'];
function blobSha(buf){
  return crypto.createHash('sha1').update('blob '+buf.length+'\0'+buf).digest('hex');
}
(async()=>{
  for(const f of files){
    const buf=fs.readFileSync('D:/小游戏/pixel-breakout/'+f);
    const sha=blobSha(buf);
    try{
      const r=await fetch('https://api.github.com/repos/Ltxer123/pixel-breakout/contents/'+f,{
        headers:{Authorization:'Bearer '+t,'User-Agent':'px',Accept:'application/vnd.github+json'}});
      const d=await r.json();
      const same=(d.sha===sha);
      console.log((same?'REPO-OK  ':'REPO-OLD ')+f+' repo='+(d.sha||'none').slice(0,12)+' local='+sha.slice(0,12));
    }catch(e){
      console.log('API-ERR '+f+' '+e.message);
    }
  }
})();