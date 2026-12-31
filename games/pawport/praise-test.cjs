// Exercise the built, standalone game in an offline mobile browser.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({offline:true,hasTouch:true,viewport:{width:375,height:667},reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{window.__fixedMenu=true})
  await page.goto(pathToFileURL(join(__dirname,'index.html')).href+'#gongfu')
  await page.waitForSelector('#app.ready')
  page.setDefaultTimeout(5500)
  const clips=await page.evaluate(async()=>{
   sfx=false
   stopVoice()
   if(praiseKeys.length!==22||new Set(praiseKeys).size!==22||langs.length!==4)throw Error('Incomplete praise vocabulary')
   if(praiseKeys.includes('fast')||!praiseKeys.includes('servFast')||phrases.fast[4]!=='快船单程'||!phrases.fast[1].includes('fast ferry'))throw Error('Fast ferry vocabulary overwritten')
   const audio=new OfflineAudioContext(1,1,24000)
   let count=0
   for(const k of praiseKeys){
    const d=phrases[k]
    if(d.length!==7||d.some(v=>!v))throw Error('Missing translation or pronunciation '+k)
    const sounds=d[6].match(/[^\s,，。！？]+[1-8]/gu)||[]
    if(sounds.length!==d[5].match(/\p{Script=Han}/gu)?.length||!sounds.every(x=>syllables[x]))throw Error('Missing Teochew syllable '+k)
    for(let l=0;l<langs.length;l++){
     const text=phraseText([k],l)
     if(text!==localized(d,l)||!/[!！]$/.test(text))throw Error('Phrase lookup mismatch '+k+' '+l)
     const clip=recorded.clips[recorded.ids[l][text]]
     if(!clip)throw Error('Missing audio '+k+' '+l)
     const pcm=await audio.decodeAudioData(Uint8Array.from(atob(clip),ch=>ch.charCodeAt(0)).buffer)
     if(!pcm.getChannelData(0).some(x=>Math.abs(x)>.01))throw Error('Silent clip '+text)
     count++
    }
   }
   return count
  })
  assert.equal(clips,22*4)
  console.log('PASS four languages, original recordings, single syllables and fast ferry')

  // Check invariants across multiple visits without requiring a fixed distribution.
  const scenes=await page.evaluate(()=>{
   const contexts={
    evenTea:[8],teaSnack:[7,8],fragrant:[1,7,8],goodTea:[1,7,8],drinkGood:[1],
    beefTender:[6],dipGood:[6],fresh:[5,6,7,8],goodTaste:[1,5,6,7,8],tasty:[1,5,6,7,8],justRight:[1,6,7,8]
   }
   for(let s=0;s<areas.length;s++){
    praiseRecent.length=0
    let last=null
    for(let i=0;i<40;i++){
     const j=makeJob(s,i%levels[0].total,0,now)
     const k=choosePraise(s,j)
     if(!(praiseKeys.includes(k)||k==='thanks')||praiseRecent[0]?.key!==k||praiseRecent[0].who!==j.who)throw Error('Untracked praise '+s+' '+k)
     if(last===k)throw Error('Repeated praise '+s+' '+k)
     if(['repaired','fixed','lateAdd'].includes(k)||contexts[k]&&!contexts[k].includes(s))throw Error('Inappropriate praise '+s+' '+k)
     if(s===1&&j.a[1]!=='tea'&&['goodTea','fragrant'].includes(k))throw Error('Tea praise on coffee')
     last=k
    }
    const j=makeJob(s,4,0,now)
    j.revised=true
    if(s===7||s===8){
     praiseRecent.length=0
     if(choosePraise(s,j)!=='lateAdd')throw Error('No acknowledgement for extra item '+s)
    }
    j.errors=1
    last=null
    for(let i=0;i<8;i++){
     const k=choosePraise(s,j)
     if(!repairPraise.includes(k)||k===last)throw Error('Incorrect or repeated recovery reply '+s+' '+k)
     last=k
    }
   }
   return areas.length
  })
  assert.equal(scenes,9)
  console.log('PASS nine desks, repeat prevention, corrections and late additions')

  await page.evaluate(()=>{lang=3;shift(8,0,false)})
  await page.tap('.memo')
  await page.tap('#studyPraise')
  assert.ok(await page.evaluate(()=>new Set(praiseSets.flatMap(a=>a.slice(1))).size===24&&
    [...praiseKeys,'fixed','thanks'].every(k=>praiseSets.some(row=>row.includes(k)))))
  for(let section=0;section<4;section++){
   await page.locator('.praiseTabs button').nth(section).tap()
   assert.equal(await page.locator('.studyCard').count(),6)
   const current=page.locator('.studyCard').first()
   assert.equal(await current.locator('.studyInfo').isVisible(),false)
   await current.locator('.studyShow').tap()
   await page.waitForFunction(()=>speaking&&player.currentTime>0)
   assert.ok(await current.locator('.syllable').count()>0)
   await current.locator('.syllable').first().tap()
   await page.waitForFunction(()=>speaking&&player.currentTime>0&&player.dataset.clipId==='')
   await current.locator('.studyShow').tap()
   assert.equal(await current.locator('.studyInfo').isVisible(),false)
  }
  await page.tap('#closeStudyPraise')
  assert.ok(await page.locator('#studyPraise').isVisible())
  console.log('PASS 24 phrases, all four study tabs, syllables and hidden text')

  const state=await page.evaluate(()=>{
   lang=3
   shift(8,1,false)
   record=[[names[3],'鸭屎香 朥饼',true,'fragrant',3],[names[1],'工夫茶',true,'evenTea',1]]
   showPraise()
   return {
    clock:[now,job().left,job().id],
    examples:['evenTea','fragrant'].map((k,i)=>({line:phrases[k][5],translation:phrases[k][4],who:i?3:1}))
   }
  })
  const rows=page.locator('#sheet .praiseRow')
  assert.equal(await rows.count(),2)
  const checkLine=async(i,original,translation)=>{
   const text=(await rows.nth(i).innerText()).replace(/\s/g,'')
   const x=state.examples[i]
   assert.equal(text.includes(x.line),original,'Original visibility for '+x.line)
   assert.equal(text.includes(x.translation),translation,'Translation visibility for '+x.line)
  }
  const play=async(i,slow=false)=>{
   const x=state.examples[i]
   await rows.nth(i).locator(slow?'.praiseSlow':'.praisePlay').tap()
   await page.waitForFunction(({line,who,slow})=>{
    const clipId=recorded.ids[lang][line]
    return speaking&&player.currentTime>0&&!player.paused&&player.src.endsWith(recorded.clips[clipId])&&
     player.dataset.clipId===String(clipId)&&(slow?player.playbackRate<1:player.playbackRate===1)
   },{...x,slow})
   return page.evaluate(()=>player.playbackRate)
  }
  for(let i=0;i<2;i++){
   await checkLine(i,false,false)
   const normal=await play(i)
   assert.ok(await play(i,true)<normal)
   await checkLine(i,false,false)
  }
  assert.deepEqual(await page.evaluate(()=>[now,job().left,job().id]),state.clock)
  await rows.first().locator('.praiseReveal').tap()
  await checkLine(0,true,false)
  await checkLine(1,false,false)
  await rows.first().locator('.praiseTranslate').tap()
  await checkLine(0,true,true)
  await page.evaluate(()=>showPraise(true,true))
  for(let i=0;i<2;i++)await checkLine(i,true,true)
  console.log('PASS newest first, hidden text, translations, original voice replay, slow playback and paused queue')

  await page.evaluate(()=>{wins=2;finishDay()})
  await page.tap('#openPraise')
  assert.equal(await rows.count(),2)
  await page.tap('#closePraise')
  await page.waitForSelector('#openPraise')
  assert.ok(await page.evaluate(()=>finished&&inDialog()&&!!$('sheet').querySelector('.stats')&&record.length===2))
  assert.deepEqual(errors,[])
  console.log('PASS review from results and return to results offline')
 }finally{
  await browser.close()
 }
})().catch(e=>{console.error(e);process.exitCode=1})
