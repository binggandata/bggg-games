// Chromium reads a single HTML file offline. Play real media, also decode the entire bank.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({offline:true,viewport:{width:375,height:667},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{
   window.__fixedMenu=true
   window.plays=[];window.failovers=[];window.playCalls=0
   const play=HTMLMediaElement.prototype.play
   HTMLMediaElement.prototype.play=function(){
    playCalls++
    this.addEventListener('playing',()=>plays.push(this.playbackRate),{once:true})
    return play.call(this)
   }
   speechSynthesis.speak=u=>{failovers.push(u.text);u.onstart();u.onend()}
  })
  await page.goto(pathToFileURL(join(__dirname,'index.html')).href)
  await page.waitForSelector('#app.ready')
  page.setDefaultTimeout(8000)
  const check=async fn=>assert.ok(await page.evaluate(fn),fn.toString())
  const sound=async(selector)=>{
   const before=await page.evaluate(()=>plays.length)
   await page.tap(selector)
   await page.waitForFunction(n=>plays.length>n&&speaking&&player.readyState>=2&&player.currentTime>0,before)
  }
  const ended=()=>page.waitForFunction(()=>!speaking&&player.ended)
  const checkBlind=()=>check(()=>blind&&!translated&&$('byChar').hidden&&[...document.querySelectorAll('#hear,.ear,#firstLine')].some(b=>b.getClientRects().length))
  const toggleText=async selector=>{
   const counts=()=>page.evaluate(()=>[playCalls,failovers.length])
   const before=await counts()
   await page.tap(selector)
   assert.deepEqual(await counts(),before,selector+' must not start audio')
  }
  await check(()=>area===4&&lang===0&&areas.length===9&&langs.length===4&&recorded.ids.length===4)
  await checkBlind()
  await sound('#hear:visible, .ear:visible');await ended()
  await check(()=>blind&&player.src.endsWith(recorded.clips[recorded.ids[0][phraseText(keys(),0)]]))
  await toggleText('#translate');await check(()=>blind&&translated&&$('gloss').textContent===phraseText(keys(),4))
  await toggleText('#translate');await checkBlind()
  await toggleText('#blind');await check(()=>!blind&&$('line').textContent.includes(phrases.lotNumber[0]))
  await toggleText('#blind');await checkBlind()
  await sound('#listen');await ended()
  await sound('#slow');await check(()=>plays.at(-1)<.8&&player.preservesPitch)
  await toggleText('#blind')
  await sound('#line button');await check(()=>seen.size===1&&$('gloss').textContent)
  await page.tap('#lang');await sound('#sheet .choice:nth-of-type(2)');await check(()=>lang===1)
  await checkBlind();await toggleText('#blind');await toggleText('#translate')
  await page.tap('#lang');await sound('#sheet .choice:nth-of-type(3)');await check(()=>lang===2)
  await checkBlind();await toggleText('#blind');await toggleText('#translate')
  const beforeAsk=await page.evaluate(()=>plays.length)
  await sound('#ask')
  await checkBlind()
  await page.waitForFunction(n=>plays.length>=n+2,beforeAsk)
  await ended()
  await toggleText('#blind');await sound('#ask');await checkBlind()
  await page.tap('#pause');await check(()=>!speaking&&player.paused)
  await page.evaluate(()=>{shift(5,0,false);movement('apple',0);movement('press',0);tick(1.1)})
  await sound('#price');await check(()=>response[0]==='price2'&&!job().priceSolved)
  await sound('.amount:nth-child(2)');await ended()
  await page.tap('#ask');await page.tap('#lang')
  await page.locator('#sheet .choice').filter({hasText:'内置语音'}).tap()
  await check(()=>systemVoice&&failovers.length===1&&job().work.step)
  await page.tap('#lang')
  await page.locator('#sheet .choice').filter({hasText:'系统语音'}).tap()
  await page.waitForFunction(()=>speaking);await check(()=>!systemVoice)
  await page.tap('#pause')
  await page.locator('#sheet .choice').filter({hasText:'听辨练习'}).tap()
  await page.waitForFunction(()=>speaking)
  await sound('.compare:nth-of-type(1)');await check(()=>!!document.querySelector('.compare.main'))
  await sound('.compare:nth-of-type(2)');await page.tap('.cross')
  // Teochew uses its own recordings, even with the system voice preference enabled.
  const previousFallbacks=await page.evaluate(()=>{shift(6,0,false);systemVoice=true;return failovers.length})
  await page.tap('#lang');await sound('#sheet .choice:nth-of-type(4)')
  await check(()=>lang===3&&player.src.endsWith(recorded.clips[recorded.ids[3][phraseText(keys(),3)]]))
  await ended();await checkBlind()
  await toggleText('#translate');await check(()=>blind&&translated&&$('byChar').hidden)
  await toggleText('#translate');await toggleText('#blind')
  await check(()=>!blind&&!$('byChar').hidden&&$('byChar').getClientRects().length>0)
  await sound('#line button')
  await check(()=>player.src.endsWith(recorded.clips[recorded.ids[3][phrases.hotpotWant[5]]])&&$('gloss').textContent===phrases.hotpotWant[4])
  await page.tap('#byChar')
  await sound('.wordCard:first-of-type .syllable:first-child')
  await check(()=>player.src.endsWith(syllables[phrases.hotpotWant[6].split(' ')[0]]))
  await sound('.wordCard:nth-of-type(2) .phraseSound')
  await sound('#sheet .row button:nth-child(2)');await check(()=>player.playbackRate<.8)
  await page.tap('.cross');await check(()=>!speaking&&!inDialog())
  await page.tap('.menuLink')
  await sound('.dish:first-child')
  await page.locator('#sheet .choice').filter({hasText:'听音找菜'}).tap()
  for(let i=0;i<3;i++){
   await page.waitForFunction(()=>speaking)
   await sound('.foodPick:first-child');await check(()=>document.querySelectorAll('.foodPick.right').length===1)
   await page.locator('#sheet .choice.main').tap()
  }
  await check(()=>document.querySelectorAll('.dish').length===4)
  await page.tap('.cross')
  await page.evaluate(()=>{shift(6,2,false);focusJob(2,false)})
  // Capture the first utterance while the sauce is still unknown. Once asked,
  // visibleKeys() will return the complete order, not the customer's first words.
  const lines=await page.evaluate(()=>{
   const j=job()
   const segment=tokens=>({
    clip:recorded.ids[3][phraseText(tokens,3)],
    source:words(tokens,3).filter(k=>k!=='.'&&k!==',').map(k=>phrases[k][5]),
    gloss:phraseText(tokens,4)
   })
   if(j.asked||keys().includes(j.answer)||!j.keys.includes(j.answer))throw Error('Third order must omit the sauce until asked')
   return {first:segment(keys()),reply:segment([j.answer]),order:segment(j.keys)}
  })
  assert.equal(new Set(Object.values(lines).map(line=>line.clip)).size,3,'Three distinct hotpot utterances')
  const checkClip=async line=>assert.ok(await page.evaluate(id=>!!recorded.clips[id]&&+player.dataset.clipId===id&&player.src==="data:audio/mpeg;base64,"+recorded.clips[id],line.clip),'Unexpected audio for '+line.gloss)
  const checkSegments=()=>check(()=>job().id===2&&job().asked&&['firstLine','replyLine','ask'].every(id=>$(id)?.getClientRects().length))
  await checkBlind();await sound('#hear:visible, .ear:visible');await checkClip(lines.first)
  await toggleText('#blind');await toggleText('#translate')
  const beforeQuestion=await page.evaluate(()=>plays.length)
  await sound('#ask')
  await checkBlind();await checkSegments()
  await check(()=>player.src.endsWith(recorded.clips[recorded.ids[3][qa[6][5]]]))
  await page.waitForFunction(n=>plays.length>=n+2&&speaking,beforeQuestion)
  await check(()=>job().asked&&+player.dataset.clipId===recorded.ids[3][phrases[job().answer][5]])
  await checkClip(lines.reply);await ended()
  const revealSegment=async line=>{
   await toggleText('#translate')
   await check(()=>job().asked&&blind&&translated&&$('byChar').hidden)
   assert.equal(await page.evaluate(()=>$('gloss').textContent),line.gloss)
   await toggleText('#blind')
   await check(()=>job().asked&&!blind&&!$('byChar').hidden)
   const source=await page.evaluate(()=>[...$('line').querySelectorAll('button i')].map(i=>{
    const word=i.parentElement.cloneNode(true)
    word.querySelector('i').remove()
    return word.textContent.trim().replace(/。$/,'')
   }))
   assert.deepEqual(source,line.source,'Displayed words must match the selected recording')
  }
  await revealSegment(lines.reply)
  for(const [selector,line] of [['#firstLine',lines.first],['#replyLine',lines.reply],['#ask',lines.order]]){
   if(!await page.locator(selector).isVisible())await toggleText('#blind')
   if(!await page.evaluate(()=>translated))await toggleText('#translate')
   const calls=await page.evaluate(()=>playCalls)
   await sound(selector)
   await checkBlind();await checkSegments();await checkClip(line)
   if(selector==='#replyLine')await ended()
   assert.equal(await page.evaluate(()=>playCalls),calls+1,selector+' should play only one clip')
   await sound('#slow');await checkClip(line)
   await check(()=>player.playbackRate<.8&&player.preservesPitch)
   await checkBlind();await checkSegments()
   await revealSegment(line)
  }
  await page.evaluate(()=>stopVoice())
  console.log('PASS original words, sauce answer and full order with matching replay, slow audio, text and translation')
  await page.evaluate(()=>talk('这是一条未收录的测试句。'))
  await check(()=>!speaking)
  assert.equal(await page.evaluate(()=>failovers.length),previousFallbacks,'Teochew must never fall back to system speech')
  for(const s of [7,8]){
   await page.evaluate(desk=>{systemVoice=false;lang=desk===7?2:3;shift(desk,0,false)},s)
   await checkBlind();await sound('#hear')
   await check(()=>+player.dataset.clipId===recorded.ids[lang][phraseText(keys(),lang)]&&player.playbackRate===1)
   await toggleText('#blind')
   await check(()=>{
    const tokens=words(keys(),lang).filter(k=>k!=='.'&&k!==',')
    const displayed=[...$('line').querySelectorAll('button i')].map(el=>el.textContent)
    return tokens.length>0&&displayed.length===tokens.length&&tokens.every((k,i)=>pronunciation(phrases[k],lang)===displayed[i])
   })
   await sound('#line button')
   await check(()=>{
    const first=phrases[words(keys(),lang).find(k=>k!==','&&k!=='.')]
    return +player.dataset.clipId===recorded.ids[lang][localized(first,lang)]&&$('gloss').textContent===first[4]
   })
   assert.equal(await page.evaluate(()=>failovers.length),previousFallbacks,'Tea desk '+s+' must play offline')
  }
  console.log('PASS Cantonese and Teochew tea orders, phonetics and dictionary playback')
  await page.evaluate(()=>{lang=0;shift(4,0,false);movement('digit3',0);movement('work',1);movement('press',1);tick(1.1);movement('work',3);handIn()})
  await page.waitForFunction(()=>speaking)
  await page.evaluate(()=>tick(1.25));await check(()=>!!job().sold&&index===0)
  await page.waitForFunction(()=>index===1&&speaking);await checkBlind();await page.tap('#pause')
  const result=await page.evaluate(async()=>{
   const audio=new OfflineAudioContext(1,8,24000)
   let total=0,min=Infinity,max=0
   const sounds=Object.values(syllables)
   if(sounds.length<210)throw Error('Incomplete dictionary')
   for(const row of [...Object.values(phrases),...qa]){
    const tones=row[6].match(/[^\s,，。！？]+[1-8]/gu)||[]
    if(tones.length!==Array.from(row[5]).filter(c=>/\p{Script=Han}/u.test(c)).length)throw Error('Broken phonetics '+row[5])
    for(const t of tones)if(!syllables[t])throw Error('No sound '+t)
    if(row[5].length===1&&recorded.clips[recorded.ids[3][row[5]]]!==syllables[tones[0]])throw Error('Wrong one-syllable word '+row[5])
   }
   for(const b64 of new Set([...recorded.clips,...sounds])){
    const data=Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
    const wav=await audio.decodeAudioData(data.buffer)
    if(wav.duration<.25||!wav.getChannelData(0).some(v=>Math.abs(v)>.015))throw Error('Empty or too short: '+wav.duration)
    min=Math.min(min,wav.duration);max=Math.max(max,wav.duration);total+=wav.duration
   }
   for(let l=0;l<langs.length;l++){
    const has=t=>{if(!t||!recorded.clips[recorded.ids[l][t]])throw Error('Missing '+langs[l]+': '+t)}
    for(const phrase of Object.values(phrases))has(localized(phrase,l))
    for(const shop of [yumcha,gongfu])for(let r=0;r<shop.recipes.length;r++){
     const j=shop.request(r)
     for(const tokens of [j.keys,[j.answer]]){
      const text=phraseText(tokens,l)
      has(text)
     }
    }
    for(let s=0;s<areas.length;s++){
     has(localized(qa[s],l))
     for(let lv=0;lv<levels.length;lv++)for(let i=0;i<levels[lv].total;i++){
      const j=makeJob(s,i,lv,0);
      for(const keys of [visibleKeys(j,s),j.keys,[j.answer],['thanks']])has(phraseText(keys,l))
      if(i===4){
       const [a,key]=changeRequest(s,j.a)
       has(phraseText(['wait','better',key],l));has(phraseText(updatedKeys(s,j,a),l))
       has(phraseText([practice[s]?practice[s].answer(a):s===1?a[0]:a[1]],l))
      }
     }
    }
    for(let i=1;i<=15;i++)has(phraseText(['price'+i],l))
   }
   return {playCount:plays.length,syllableCount:sounds.length,unique:new Set([...recorded.clips,...sounds]).size,entries:recorded.ids.map(d=>Object.keys(d).length),clips:recorded.clips.length,min,max,seconds:Math.round(total)}
  })
  assert.deepEqual(errors,[])
  console.log('PASS offline playback in 4 languages, Teochew hotpot word and question, no Teochew system fallback, slow, pause, price & full decoding',result)
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
