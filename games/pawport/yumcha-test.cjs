// Cantonese teahouse. The full voice bank is played and decoded in voice-test.cjs.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
const url=file=>pathToFileURL(join(__dirname,file)).href
;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  const page=await browser.newPage({offline:true,viewport:{width:375,height:667},hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  await page.addInitScript(()=>{window.__fixedMenu=true})
  const tap=async(...ids)=>{for(const id of ids)await page.tap('#'+id)}
  const check=async fn=>assert.ok(await page.evaluate(fn),fn.toString())
  for(const entry of [url('index.html')+'#yumcha',url('粤语版.html')]){
   await page.goto(entry)
   await page.waitForSelector('#app.ready')
   await check(()=>area===7&&lang===2&&jyut&&blind&&!translated&&job().id===0&&$('hear')?.getClientRects().length)
  }
  page.setDefaultTimeout(4000)
  await page.evaluate(()=>{
   sfx=false;window.heard=[]
   talk=(text,speed,after)=>{window.heard.push(text);after?.()}
  })
  await check(()=>job().a.join()==='ycPuer,ycHar'&&!$('line').textContent.includes('蝦餃')&&!$('gloss').textContent)
  await tap('hear')
  await check(()=>heard.at(-1)===phraseText(keys(),2)&&heard.at(-1).includes('蝦餃'))
  await tap('translate')
  await check(()=>blind&&$('gloss').textContent.includes('虾饺')&&!$('line').querySelector('i'))
  await tap('blind')
  await check(()=>!blind&&$('line').textContent.includes('普洱')&&$('line').textContent.includes('haa1 gaau2')&&$('byChar').hidden)
  await page.locator('#line button').filter({hasText:'蝦餃'}).tap()
  await check(()=>heard.at(-1)==='蝦餃'&&$('gloss').textContent==='虾饺')
  const tabs=await page.evaluate(()=>yumcha.tabs.map(({title,items})=>({title,items})))
  assert.deepEqual(tabs.map(t=>t.title),['茶水','蒸点','煎焗'])
  assert.deepEqual(tabs.map(t=>t.items.length),[8,8,8])
  const all=tabs.flatMap(t=>t.items)
  assert.equal(new Set(all).size,24)
  const visible=()=>page.locator('#rack .supply:visible').evaluateAll(cards=>cards.map(b=>b.id))
  for(const [i,tab] of tabs.entries()){
   await tap('tab'+i)
   assert.deepEqual(await visible(),tab.items.slice(0,4))
   await check(()=>$('rackPage').textContent==='1/2'&&$('rackPrev').disabled&&!$('rackNext').disabled)
   await tap('rackNext')
   assert.deepEqual(await visible(),tab.items.slice(4))
   await check(()=>$('rackPage').textContent==='2/2'&&!$('rackPrev').disabled&&$('rackNext').disabled)
  }
  await tap('tab0')
  assert.deepEqual(await visible(),tabs[0].items.slice(4))
  await check(()=>materials[7].every(k=>$(k).textContent.includes(labels[k])&&phrases[k][2]&&phrases[k][3]))
  await page.locator('.menuLink').tap()
  const foodTabs=page.locator('#sheet .foodTab'),dishes=page.locator('#sheet .dish')
  assert.equal(await foodTabs.count(),3)
  for(const [i,tab] of tabs.entries()){
   await foodTabs.nth(i).tap()
   for(let p=0;p<2;p++){
    if(p)await tap('foodNext')
    assert.equal(await dishes.count(),4)
    const cards=tab.items.slice(p*4,p*4+4)
    assert.ok(await page.evaluate(ks=>[...document.querySelectorAll('#sheet .dish')].every((b,n)=>
     b.textContent.includes(labels[ks[n]])&&b.textContent.includes(phrases[ks[n]][3])&&!b.textContent.includes('undefined')
    ),cards),tab.title+' page '+(p+1))
    await dishes.first().tap()
    assert.ok(await page.evaluate(k=>heard.at(-1)===phrases[k][2],cards[0]))
   }
  }
  await page.tap('#sheet .cross')
  assert.deepEqual(await visible(),tabs[0].items.slice(4))
  console.log('PASS both Cantonese entries, blind listening, Jyutping and 24 items in both rack and menu')

  // Every customer owns their page position. The third one only names the tea on request.
  await page.evaluate(()=>shift(7,2,false))
  await tap('rackNext','q1')
  assert.deepEqual(await visible(),tabs[0].items.slice(0,4))
  await tap('q0')
  assert.deepEqual(await visible(),tabs[0].items.slice(4))
  await tap('q2')
  await check(()=>job().answer==='ycShou'&&!$('need').hidden&&!keys().includes('ycShou')&&!keys().includes('ycPot'))
  const short=await page.evaluate(()=>phraseText(keys(),2))
  assert.ok(short.includes('鳳爪')&&!short.includes('壽眉')&&!short.includes('一壺'))
  await tap('need')
  await check(()=>job().asked&&blind&&heard.at(-2)===qa[7][2]&&heard.at(-1)==='壽眉'&&keys().join()==='ycShou')
  await tap('firstLine')
  assert.equal(await page.evaluate(()=>heard.at(-1)),short)
  await tap('replyLine','ask')
  await check(()=>keys().join()===job().keys.join()&&heard.at(-1).includes('一壺壽眉')&&heard.at(-1).includes('鳳爪'))
  console.log('PASS remembered pages, missing tea and all three replays')

  // Isolate specific fixed recipes for touch tests. smoke.cjs plays all shifts end to end.
  const order=id=>page.evaluate(i=>{
   shift(7,1,false)
   jobs=[makeJob(7,i,1,now)];next=i+1;focusJob(i,false)
  },id)
  async function brew(tea){
   if(tabs[0].items.indexOf(tea)>=4)await tap('rackNext')
   await tap(tea,'m0','m0')
   await check(()=>job().work.finish>now&&$('trash').disabled&&$('undo').hidden)
   await page.evaluate(()=>tick(2.1))
   await tap('m1')
   await check(()=>job().work.where===1&&job().work.step===1&&!$('trash').disabled)
  }
  await order(5)
  await check(()=>job().a.join()==='ycWater,ycHar,ycHar,ycSiu'&&phraseText(keys(),2).includes('兩籠蝦餃'))
  await brew('ycWater')
  await tap('ycHar','m1','ycSiu','m1','tray','bell')
  await check(()=>!wins&&job().errors===1&&job().work.where===1&&feedback(7,job())[1]==='ycHar')
  await tap('ycHar','m1','tray')
  await check(()=>job().work.count===3&&portions(job().work,'ycHar')===2&&$('tray').textContent.includes('虾饺×2'))
  await tap('tray','tray','bell')
  await check(()=>wins===1&&job().sold&&job().errors===1)
  await order(0);await brew('ycPuer')
  await tap('ycHar','m1','ycHar','m1','tray','bell')
  await check(()=>!wins&&job().errors===1&&portions(job().work,'ycHar')===2&&!job().past.length)
  await tap('trash')
  await check(()=>!job().work.item&&!job().work.parts.length&&job().errors===1&&index===0)
  await brew('ycPuer')
  await tap('ycHar','m1','ycSiu','m1','ycPork','m1','ycFeet','m1')
  await check(()=>job().work.count===4&&job().work.parts.length===4)
  await tap('ycHar')
  await check(()=>!selected&&job().work.count===4&&portions(job().work,'ycHar')===1)
  await tap('trash')
  console.log('PASS two baskets, missing portion, return to tray, four-portion cap and whole-order disposal')

  await order(4);await brew('ycMix')
  await tap('ycPork','m1','tab2','ycTurnip','m1','tray','bell')
  await check(()=>job().revised&&!job().sold&&!wins&&job().work.parts.join()==='ycPork,ycTurnip'&&
   job().work.where===1&&response.at(-1)==='ycExtra'&&job().a.join()==='ycMix,ycPork,ycTurnip,ycTart')
  await tap('ask')
  await check(()=>keys().join()===yumcha.keys(job().a).join()&&heard.at(-1).includes('蛋撻'))
  await tap('tab2','ycTart','m1','tray','bell')
  await check(()=>wins===1&&job().sold&&!job().errors&&portions(job().work,'ycTart')===1)
  await check(()=>{
   const meals=yumcha.recipes.map(a=>[a[0],...a.slice(1).sort()].join())
   return new Set(meals).size===meals.length&&new Set(yumcha.recipes.flat()).size===24
  })
  assert.deepEqual(errors,[])
  console.log('PASS one egg tart after revision and distinct teahouse recipes')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
