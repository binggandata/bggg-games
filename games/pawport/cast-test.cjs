// A stored preference for the previous cast must not change the recording or its speed.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {execFileSync}=require('node:child_process')
const fs=require('node:fs')
const assert=require('node:assert/strict')
const bank=require('./voice/bank.json')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const temp=fs.mkdtempSync(join(require('node:os').tmpdir(),'pawport-original-'))
 try{
  const page=await browser.newPage({viewport:{width:390,height:844},offline:true,hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{
   window.__fixedMenu=true
   localStorage.setItem('pawport.cast','on')
   speechSynthesis.speak=u=>{throw Error('Unexpected fallback '+u.text)}
  })
  const ready=async()=>{await page.waitForSelector('#app.ready');await page.evaluate(()=>{sfx=false})}
  const expectOriginal=async(selector,slow=false)=>{
   await page.evaluate(()=>stopVoice())
   await page.tap(selector)
   await page.waitForFunction(()=>speaking&&player.currentTime>0&&player.readyState>=2)
   const info=await page.evaluate(()=>({src:player.src,speed:player.playbackRate,keepPitch:player.preservesPitch}))
   assert.ok(info.keepPitch)
   assert.equal(info.speed,slow?.68/.91:1)
   return info.src
  }
  for(const file of ['index.html','粤语版.html','潮汕话版.html']){
   await page.goto(pathToFileURL(join(__dirname,file)).href)
   await ready()
   assert.ok(await page.evaluate(()=>{
    if(recorded.roles||new Set(recorded.ids.flatMap(g=>Object.values(g))).size!==recorded.clips.length)return false
    for(const open of [languages,pause]){
     open();const text=$('sheet').textContent;dismiss()
     if(/顾客声线|试听与切换|与 Alex|与 Michael|与启明/.test(text))return false
    }
    return true
   }))
   console.log('PASS original bank only, no cast settings',file)
  }
  await page.reload();await ready()
  page.setDefaultTimeout(5500)
  for(const l of [3,2,1,0]){
   const order=await page.evaluate(n=>{lang=n;shift(n===2?7:6,0,false);return phraseText(keys(),lang)},l)
   const original='data:audio/mpeg;base64,'+bank.clips[bank.ids[l][order]]
   for(let i=0;i<5;i++){
    await page.evaluate(w=>{job().who=w;dialogue();render()},i)
    assert.ok(await expectOriginal('#listen')===original,'Unexpected bytes for '+[l,i])
   }
   assert.ok(await expectOriginal('#slow',true)===original)
   await page.tap('#pause')
   assert.ok(await page.evaluate(()=>!speaking&&player.paused))
   console.log('PASS exact original audio for all five customers, normal and slow playback',l)
  }
  const previews=await page.evaluate(()=>{
   lang=3;shift(8,0,false)
   return ['fragrant','evenTea','teaSnack','beefTender','justRight','pretty','repaired'].map(k=>{
    const line=phraseText([k],3)
    return [line,recorded.clips[recorded.ids[3][line]]]
   })
  })
  for(const [line,bytes] of previews)assert.ok(bytes===bank.clips[bank.ids[3][line]])
  if(process.argv.includes('--sample')){
   const args=previews.flatMap(([,data],i)=>{
    const f=join(temp,'take'+i+'.mp3')
    fs.writeFileSync(f,Buffer.from(data,'base64'));return ['-i',f]
   })
   const chain=previews.map((_,i)=>'['+i+':a]apad=pad_dur=0.48[a'+i+']').join(';')+';'+previews.map((_,i)=>'[a'+i+']').join('')+'concat=n='+previews.length+':v=0:a=1'
   execFileSync('ffmpeg',['-nostdin','-y','-loglevel','error',...args,'-filter_complex',chain,'-b:a','80k',join(__dirname,'潮汕话顾客好评.mp3')])
  }
  assert.deepEqual(errors,[])
 }finally{await browser.close();fs.rmSync(temp,{recursive:true,force:true})}
})().catch(e=>{console.error(e);process.exitCode=1})
