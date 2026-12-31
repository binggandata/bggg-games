// Direct Teochew links, dictionary cards and real pointer input for serving three cups.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {pathToFileURL}=require('node:url')
const {join}=require('node:path')
const assert=require('node:assert/strict')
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
  for(const file of ['index.html','潮汕话版.html']){
   await page.goto(pathToFileURL(join(__dirname,file)).href+'#gongfu')
   await page.waitForSelector('#app.ready')
   await check(()=>area===8&&lang===3&&pengIm&&blind&&!translated&&job().id===0&&$('hear')?.getClientRects().length)
  }
  page.setDefaultTimeout(5000)
  await page.evaluate(()=>{
   sfx=false;window.heard=[]
   talk=(text,speed,after)=>{window.heard.push(text);after?.()}
  })
  await check(()=>job().a.join()==='gfDuck,gfLao'&&!$('line').textContent.includes('鸭屎香')&&$('byChar').hidden)
  await tap('hear','translate')
  await check(()=>heard.at(-1)===phraseText(keys(),3)&&blind&&$('gloss').textContent.includes('鸭屎香'))
  await tap('blind')
  await check(()=>!blind&&$('line').textContent.includes(phrases.gfDuck[6])&&!$('byChar').hidden)
  await page.locator('#line button').filter({hasText:'鸭屎香'}).tap()
  await check(()=>heard.at(-1)===phrases.gfDuck[5]&&$('gloss').textContent===phrases.gfDuck[4])
  await tap('byChar')
  await page.locator('.syllable').filter({hasText:'鸭'}).first().tap()
  await check(()=>heard.at(-1)==='鸭'&&!!syllables[phrases.gfDuck[6].split(' ')[0]])
  await page.tap('#sheet .cross')

  const tabs=await page.evaluate(()=>gongfu.tabs.map(({title,items})=>({title,items})))
  assert.deepEqual(tabs.map(t=>t.title),['单丛','茶配','粿品'])
  assert.deepEqual(tabs.map(t=>t.items.length),[8,8,8])
  assert.equal(new Set(tabs.flatMap(t=>t.items)).size,24)
  await check(()=>materials[8].every(k=>gongfu.recipes.some(a=>a.includes(k)))&&
   new Set(gongfu.recipes.map(a=>[a[0],...a.slice(1).sort()].join())).size===gongfu.recipes.length)
  await page.locator('.menuLink').filter({hasText:'图解茶单'}).tap()
  const categories=page.locator('#sheet .foodTab'),dishes=page.locator('#sheet .dish')
  assert.equal(await categories.count(),3)
  for(const [i,{items}] of tabs.entries()){
   await categories.nth(i).tap()
   for(let p=0;p<2;p++){
    if(p)await tap('foodNext')
    assert.equal(await dishes.count(),4)
    const cards=items.slice(4*p,4*p+4)
    assert.ok(await page.evaluate(ks=>[...document.querySelectorAll('#sheet .dish')].every((b,n)=>
     b.textContent.includes(labels[ks[n]])&&b.textContent.includes(phrases[ks[n]][6])&&!b.textContent.includes('undefined')
    ),cards),'Incomplete tea menu '+cards)
    await dishes.first().tap()
    assert.ok(await page.evaluate(k=>heard.at(-1)===phrases[k][5],cards[0]))
   }
  }
  const saved=await page.evaluate(()=>JSON.stringify(job().work))
  await page.getByRole('button',{name:'分茶图解',exact:true}).tap()
  for(let i=1;i<=3;i++){
   await tap('pourDemo')
   await page.waitForFunction(n=>document.querySelectorAll('.gfPhases .filled').length===n,i)
  }
  await tap('pourDemo')
  assert.equal(await page.locator('.gfPhases .filled').count(),0)
  assert.equal(await page.evaluate(()=>JSON.stringify(job().work)),saved)
  await page.tap('#sheet .cross')
  console.log('PASS both gongfu links, Teochew blind order, character playback, 24 menu items and three-round tea lesson')

  // Set up only the target order. The full queue and all recipes run in the shared suites.
  async function order(id){
   await page.evaluate(i=>{
    shift(8,1,false)
    jobs=[makeJob(8,i,1,now)];next=i+1;focusJob(i,false)
   },id)
  }
  async function add(key){
   const tab=tabs.findIndex(t=>t.items.includes(key)),p=Math.floor(tabs[tab].items.indexOf(key)/4)
   await tap('tab'+tab)
   if(!await page.locator('#'+key).isVisible())await tap(p?'rackNext':'rackPrev')
   await tap(key,tab?'m1':'m0')
  }
  async function steep(){
   await add(await page.evaluate(()=>job().a[0]))
   await tap('m0')
   await check(()=>job().work.finish>now&&$('trash').disabled&&!gongfu.canPour(job().work))
   await page.evaluate(()=>tick(2.1))
   await tap('m1')
   await check(()=>job().work.where===1&&gongfu.canPour(job().work)&&gongfu.progress(job().work)===0)
  }
  async function threeTaps(){
   for(let n=1;n<=3;n++){
    await tap('m1')
    assert.ok(await page.evaluate(count=>{
     const w=job().work
     return w.pour===count&&Math.abs(gongfu.progress(w)-count/3)<.001&&gongfu.canPour(w)===(count<3)&&!w.parts.length
    },n),'Tap '+n+' should advance exactly one round')
   }
  }

  // Follow real touch events through pointer capture and the animation clock.
  // Release early, confirm the amount stops changing, then hold again until full.
  await steep()
  await tap('gfLao')
  await check(()=>!selected&&!job().work.parts.length&&!ready(8,job().work))
  await tap('tab1','tray')
  await check(()=>job().work.where===1&&job().work.pour===0)
  const cdp=await page.context().newCDPSession(page)
  async function holdUntil(test){
   const b=await page.locator('#m1').boundingBox()
   const finger={x:b.x+b.width/2,y:b.y+b.height/2}
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[finger]})
   try{await page.waitForFunction(test)}
   finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
   await page.waitForFunction(()=>!hand&&!document.querySelector('.dragged'))
  }
  await holdUntil(()=>gongfu.progress(job().work)>.16)
  const paused=await page.evaluate(()=>gongfu.progress(job().work))
  assert.ok(paused>0&&paused<1,'Releasing early should only partially fill the cups')
  await page.evaluate(()=>tick(.7))
  assert.equal(await page.evaluate(()=>gongfu.progress(job().work)),paused)
  await holdUntil(()=>gongfu.progress(job().work)===1)
  await check(()=>job().work.pour===3&&!gongfu.canPour(job().work)&&job().work.where===1&&!ready(8,job().work))
  await add('gfLao')
  await tap('tray','tray')
  await check(()=>job().work.pour===3&&job().work.where===1&&ready(8,job().work))
  await tap('tray','bell')
  await check(()=>wins===1&&job().sold&&!job().errors)
  console.log('PASS touch hold, release, resume, ingredient lock and tray return')

  await order(2)
  await check(()=>!$('need').hidden&&job().answer==='gfGarden'&&!keys().includes('gfGarden')&&!keys().includes('ycPot'))
  const partial=await page.evaluate(()=>phraseText(keys(),3))
  await tap('need')
  await check(()=>job().asked&&blind&&heard.at(-2)===qa[8][5]&&heard.at(-1)===phrases.gfGarden[5])
  await tap('firstLine')
  assert.equal(await page.evaluate(()=>heard.at(-1)),partial)
  await tap('replyLine','ask')
  await check(()=>keys().join()===job().keys.join()&&heard.at(-1).includes(phrases.gfGarden[5]))

  await order(4);await steep();await threeTaps()
  await add('gfCloud');await add('gfChive');await tap('tray','bell')
  await check(()=>job().revised&&!job().sold&&!wins&&job().work.pour===3&&job().work.parts.join()==='gfCloud,gfChive'&&
   job().work.where===1&&response.at(-1)==='gfExtra'&&job().a.at(-1)==='gfPeanut')
  await tap('ask')
  await check(()=>keys().join()===gongfu.keys(job().a).join()&&heard.at(-1).includes(phrases.gfPeanut[5]))
  await add('gfPeanut');await tap('tray','bell')
  await check(()=>wins===1&&job().sold&&!job().errors&&portions(job().work,'gfPeanut')===1)

  await order(5);await steep();await threeTaps()
  await add('gfLao');await add('gfSalt');await tap('tray','bell')
  await check(()=>!wins&&job().errors===1&&job().work.pour===3&&feedback(8,job())[1]==='gfLao')
  await add('gfLao');await tap('tray','bell')
  await check(()=>wins===1&&job().sold&&portions(job().work,'gfLao')===2)
  assert.deepEqual(errors,[])
  console.log('PASS three separate taps, missing tea, fifth-order addition and two pastries')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
