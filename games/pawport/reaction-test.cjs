// Test the standalone Teochew edition without a server. No model or network at runtime.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const page=await b.newPage({offline:true,viewport:{width:320,height:568},hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',request=>{if(/^https?:/.test(request.url()))errors.push(request.url())})
  await page.addInitScript(()=>{window.__fixedMenu=true})
  await page.goto(pathToFileURL(join(__dirname,'潮汕话版.html')).href)
  await page.waitForSelector('#app.ready')
  page.setDefaultTimeout(4500)
  const tap=async(...ids)=>{for(const id of ids)await page.tap('#'+id)}
  const check=async fn=>assert.ok(await page.evaluate(fn),fn.toString())
  const plays=async key=>page.waitForFunction(k=>speaking&&player.currentTime>0&&player.src.endsWith(recorded.clips[recorded.ids[3][phrases[k][5]]]),key)
  await check(()=>area===6&&lang===3&&blind&&!translated&&!$('line').textContent.includes('吊龙')&&!$('gloss').textContent)
  // Keep the actual cook timer but leave the duration quiz to its dedicated test.
  await page.evaluate(()=>{hotpot.timeSlots=()=>new Set();shift(6,0,false)})
  await tap('chiren','m0','m0')
  await page.waitForFunction(()=>job().work.step===1,null,{timeout:8000})
  await tap('m1','shacha','m1','tray','bell')
  await plays('wrongBeef')
  await check(()=>!$('apology').hidden&&blind&&!translated&&!$('hint').textContent.includes('吊龙')&&job().errors===1)
  await tap('blind','translate','tray','bell')
  await plays('fool')
  await check(()=>blind&&!translated&&!$('line').textContent.includes('呆')&&$('byChar').hidden&&job().errors===2)
  await tap('blind','byChar')
  await check(()=>document.querySelectorAll('.syllable').length===6)
  await page.tap('.cross')
  await tap('apology')
  await plays('sorry')
  await check(()=>blind&&!translated&&$('apology').hidden&&$('ask').textContent==='原单')
  await tap('blind')
  await check(()=>$('line').textContent.includes('pai2 sê3'))
  await tap('ask','trash')
  await check(()=>index===0&&!job().work.item&&blind&&!translated&&job().errors===2)
  await tap('diaolong','m0','m0')
  await page.waitForFunction(()=>job().work.step===1,null,{timeout:8000})
  await tap('m1','shacha','m1','tray','bell')
  const corrected=await page.evaluate(()=>repairPraise.includes(job().praise)?job().praise:null)
  assert.ok(corrected)
  await plays(corrected)
  await page.waitForFunction(()=>index===1)
  await check(()=>wins===1&&coins===20&&blind&&!translated&&job().errors===0&&!complaining())
  console.log('PASS offline touch, rejections with speech, apology, retry and successful service')
  console.log(await page.evaluate(()=>{
   sfx=false;stopVoice();const spoken=[];talk=t=>spoken.push(t)
   function check(ok,why){if(!ok)throw Error([why,lang,level,response,$('line').innerText,$('hint').textContent].join(' / '))}
   const visible=id=>$(id)?.getClientRects().length
   const blindCheck=()=>check(blind&&!translated&&$('byChar').hidden&&!$('gloss').textContent&&
      (visible('hear')||visible('firstLine')&&visible('replyLine')),'spoiler')
   let count=0
   for(lang=0;lang<4;lang++)for(let lv=0;lv<3;lv++){
    for(const [id,main,side,dip,expected] of [
     [0,'chiren',null,'shacha','wrongBeef'],
     [0,'diaolong',null,'puning','wrongDip'],
     [0,'diaolong','lettuce','shacha','extraSide'],
     [1,'beefBall',null,'shacha','noSide'],
     [6,'chiren','tofu','puning','noDip']
    ]){
     if(id>=levels[lv].total)continue
     shift(6,lv,false)
     const recipe=hotpot.request(id)
     const j=Object.assign(makeJob(6,id,lv,now),recipe,{original:recipe.keys,timeQuiz:false})
     jobs=[j];next=id+1;focusJob(id,false)
     movement(main,0);if(side)movement(side,0);movement('press',0);tick(5.1);movement('work',1);movement(dip,1)
     for(const key of [expected,'fool','madFool']){
      movement('work',3);handIn();blindCheck()
      check(complaining()&&keys()[0]===key&&!j.sold&&!coins&&j.work.where===1,'rejection')
      check(spoken.at(-1)===localized(phrases[key],lang),'incorrect speech')
      $('blind').click();$('translate').click()
      check($('gloss').textContent===phrases[key][4]&&$('line').textContent.includes(localized(phrases[key],lang)),'reveal')
      check($('line').scrollWidth<=$('line').clientWidth+1&&$('app').getBoundingClientRect().bottom<=innerHeight,'layout')
      $('apology').click();blindCheck();check(apologizing(),'apology')
      $('ask').click();blindCheck();check(!response&&spoken.at(-1)===phraseText(j.keys,lang),'order lost')
      count++
     }
     if(expected==='noSide'){movement('lettuce',0);movement('press',0);tick(5.1);movement('work',1)}
     else if(expected==='noDip')movement('chili',1)
     else {movement('work',4);movement('diaolong',0);movement('press',0);tick(5.1);movement('work',1);movement('shacha',1)}
     movement('work',3);handIn();check(j.sold&&wins===1&&repairPraise.includes(keys()[0]),'repair')
    }
    shift(6,lv,false);$('help').click();$('blind').click();$('translate').click()
    if(lv){focusJob(1,false);focusJob(0,false)}else shift(6,0,false)
    blindCheck();check(!document.querySelector('.cue'),'hint leaked')
   }
   return 'PASS '+count+' rejected orders, corrections, repeat reactions and queue resets'
  }))
  assert.deepEqual(errors,[])
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
