const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
// Independent expectations for the in-game timer, including both endpoints.
const ranges={
 diaolong:['秒',10,12],chiren:['秒',10,12],snowBeef:['秒',10,12],chibing:['秒',10,12],leanBeef:['秒',10,12],
 sanhuazhi:['秒',12,15],wuhuazhi:['秒',12,15],tongue:['秒',15,20],tripe:['秒',8,10],
 beefBall:['分钟',3,5],tendonBall:['分钟',3,5],brisket:['分钟',3,5]
}
const rangeText=([unit,min,max])=>min+'～'+max+unit
const compact=text=>text.replace(/\s+/g,'').replace(/[-–—~]/g,'～')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const page=await b.newPage({offline:true,viewport:{width:375,height:667},hasTouch:true})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{window.__fixedMenu=true})
  await page.goto(pathToFileURL(join(__dirname,'潮汕话版.html')).href)
  await page.waitForSelector('#app.ready')
  page.setDefaultTimeout(4000)
  const check=async fn=>assert.ok(await page.evaluate(fn),fn.toString())
  const tap=async(...ids)=>{for(const s of ids)await page.tap('#'+s)}
  const digit=async n=>page.tap('[data-digit="'+n+'"]')
  await check(()=>area===6&&lang===3&&timeSlots.size<=1)
  const timing=await page.evaluate(()=>hotpot.timing)
  assert.deepEqual(Object.keys(timing).sort(),Object.keys(ranges).sort())
  for(const [key,[standard,...bounds]] of Object.entries(timing)){
   assert.deepEqual(bounds,ranges[key],key+' cooking range')
   assert.ok(Number.isInteger(standard)&&standard>=bounds[1]&&standard<=bounds[2],key+' default time')
  }
  // A draw of exactly .10 misses. Once a smaller draw occurs all later successes are ignored.
  await page.evaluate(()=>{
   const original=Math.random
   try{
    for(const {total} of levels)for(let first=0;first<=total;first++){
     let draws=0
     Math.random=()=>draws++<first ? .10 : .099999
     const slots=hotpot.timeSlots(total),hit=first<total
     if(!(slots instanceof Set)||slots.size!==Number(hit)||(hit&&!slots.has(first))||draws!==Math.min(first+1,total))
      throw Error('Random question at '+first+' of '+total+' after '+draws+' draws')
    }
   }finally{Math.random=original}
  })
  await page.evaluate(()=>{sfx=false;shift(6,1,false);job().timeQuiz=true})
  const meat=await page.evaluate(()=>job().a[0])
  const [standard,unit,min,max]=timing[meat],value=standard===min?max:min
  await tap(meat,'m0','m0')
  await page.waitForFunction(()=>speaking&&player.currentTime>0)
  await check(()=>inDialog()&&!job().work.finish&&$('timeSend').disabled&&$('timeQuestion').textContent.includes('听顾客提问'))
  await check(()=>{const t=now,x=jobs[1].left;tick(15);return x===jobs[1].left&&t===now})
  await tap('timeSlow','timeText','timeGloss')
  await check(()=>player.playbackRate<.8&&$('timeQuestion').querySelector('i')&&$('timeQuestion').querySelector('small'))
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!inDialog())
  await check(()=>!job().timeQuiz&&!job().work.finish)
  await tap('m0')
  await check(()=>{
   const w=job().work,[n,u]=hotpot.timing[w.item]
   return !inDialog()&&w.finish>0&&Math.abs(w.finish-w.start-(u==='秒'?n/5:n))<.0001
  })
  await page.evaluate(()=>tick(5.1))
  await tap('trash')
  // Force a fresh prompt for the answer path, independently of the random shift.
  await page.evaluate(()=>{job().timeQuiz=true})
  await tap(meat,'m0','m0')
  await digit(9);await tap('timeErase');await check(()=>$('timeSend').disabled)
  await digit(1);await tap('timeSend')
  await check(()=>!job().errors&&!job().work.finish&&!$('timeStart')&&!$('timePad').hidden)
  const lookup=page.locator('#timeLookup')
  assert.ok(!await lookup.isVisible())
  await tap('timeHint')
  assert.ok(await lookup.isVisible())
  assert.equal(compact(await lookup.locator('.timeRange').innerText()),rangeText(ranges[meat]))
  const example=await lookup.evaluate(el=>el.innerText.replace(el.querySelector('.timeRange').innerText,''))
  assert.ok((example.match(/\d+/g)||[]).some(n=>+n>=min&&+n<=max),'Missing valid example '+example)
  for(const n of String(value))await digit(n)
  await tap('timeSend')
  await page.waitForFunction(v=>{
   const key=hotpot.numberKey(v)
   return speaking&&player.currentTime>0&&player.src.endsWith(recorded.clips[recorded.ids[3][phrases[key][5]]])
  },value)
  await check(()=>!job().work.finish&&!!$('timeStart')&&$('timePad').hidden)
  await tap('sayNumber','timeStart')
  await check(()=>!inDialog()&&!job().timeQuiz&&job().work.finish>0&&!$('potClock').hidden&&$('trash').disabled)
  await page.evaluate(()=>{tick(5.1);tapStation(1)})
  await check(()=>job().work.where===1&&$('potClock').hidden)
  console.log('PASS zero or one quiz, dismissal, offline audio, queue pause, retry, lookup and timer',meat,value,unit)
  await page.evaluate(()=>{shift(6,0,false);window.heard=[];talk=t=>heard.push(t)})
  const mains=await page.evaluate(()=>hotpot.tabs[0].items.map(k=>[k,labels[k]]))
  await page.tap('.memo');await tap('timeBook')
  const rows=page.locator('#timingTable .cookRow')
  assert.equal(await rows.count(),12)
  for(const [k,name] of mains){
   const row=rows.filter({hasText:name})
   assert.equal(await row.count(),1,name)
   assert.ok(await row.evaluate(el=>el.tagName==='BUTTON'&&!el.disabled),name+' row button')
   assert.equal(compact(await row.locator('.timeRange').innerText()),rangeText(ranges[k]),name)
  }
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>!inDialog())
  await page.tap('.menuLink')
  for(let p=0;p<3;p++){
   if(p)await tap('foodNext')
   assert.equal(await page.textContent('#foodPage'),(p+1)+'/3')
   const badges=await page.locator('.dishTime').allInnerTexts()
   assert.deepEqual(badges.map(compact),mains.slice(4*p,4*p+4).map(([k])=>rangeText(ranges[k])))
  }
  await page.getByRole('button',{name:'时间问答'}).click()
  await check(()=>$('timePad').children.length===10&&!job().work.item)
  await tap('timeHint')
  const practiceAnswer=(await lookup.locator('.timeRange').innerText()).match(/\d+/)[0]
  await page.keyboard.type(practiceAnswer)
  await page.keyboard.press('Enter')
  await check(()=>$('timeStart').textContent==='再练一题'&&$('timePad').hidden&&/正确|答对|对了/.test($('timePrompt').textContent))
  await tap('timeStart')
  await check(()=>!job().work.item&&!$('timePad').hidden&&!coins)
  const result=await page.evaluate(bounds=>{
   let test=''
   const check=(cond,label)=>{if(!cond)throw new Error(test+' '+label)}
   const enter=n=>{
    for(const d of String(n))document.querySelector('[data-digit="'+d+'"]').click()
    check($('timeAnswer').textContent===String(n),'entered digits '+n)
    $('timeSend').click()
   }
   let trials=0
   for(lang=0;lang<4;lang++){
    shift(6,0,false)
    for(const [meat,[unit,min,max]] of Object.entries(bounds))for(let value=min;value<=max;value++){
     test=[lang,meat,value,unit].join(' / ')
     const j=job();j.timeQuiz=true
     movement(meat,0);movement('press',0)
     const q=localized(phrases[unit==='秒'?'askSeconds':'askMinutes'],lang)
     const n=localized(phrases[hotpot.numberKey(value)],lang)
     check(inDialog()&&heard.at(-1)===q&&recorded.ids[lang][q]!=null,'question '+q)
     check(!j.work.finish&&$('timeQuestion').textContent.trim()==='听顾客提问','blind')
     $('timeText').click();$('timeGloss').click()
     check($('timeQuestion').textContent.includes(q),'subtitle '+q)
     // Exercise both adjacent invalid integers once per dish and language.
     if(value===min){
      for(const wrong of [min-1,max+1]){
       enter(wrong)
       check(inDialog()&&!$('timeStart')&&!$('timePad').hidden&&!j.work.finish&&!j.errors,'accepted '+wrong)
      }
     }
     enter(value)
     check(!!$('timeStart')&&$('timePad').hidden&&!j.work.finish&&/正确|答对|对了/.test($('timePrompt').textContent),'expected correct answer')
     check(heard.at(-1)===n&&recorded.ids[lang][n]!=null,'number only '+n)
     const count=heard.length
     $('sayNumber').click()
     check(heard.length===count+1&&heard.at(-1)===n,'replay '+n)
     $('timeStart').click()
     const w=j.work,duration=unit==='秒'?value/5:value
     const clock=$('potClock').textContent
     check(w.finish&&Math.abs(w.finish-w.start-duration)<.0001&&clock.includes(labels[meat]),'clock '+clock)
     check(clock.match(/\d+\s*[秒分]/)?.[0].replace(/\s/g,'')===value+unit[0],'wrong displayed time '+clock)
     tick(duration/2);paintFrame()
     check(!w.step&&w.finish&&!$('potClock').hidden,'too early '+meat)
     tick(duration/2+.01)
     check(w.step&&!w.finish&&$('potClock').classList.contains('done'),'done '+meat)
     movement('work',1);movement('lettuce',0);movement('press',0)
     check(!inDialog()&&w.finish,'no second quiz for vegetables')
     tick(2);movement('work',4)
     check(!w.finish&&!j.work.item&&!j.timeQuiz,'cleared food')
     trials++
    }
   }
   return trials
  },ranges)
  assert.equal(result,164)
  console.log('PASS',result,'timed meals across four languages, range limits, handbook, practice mode and keyboard')
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})

