// Run against a built index.html. Exercise pointer capture and real SVG hit testing.
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const url=pathToFileURL(join(__dirname,'index.html')).href

async function pointer(page,touch){
 const cdp=touch&&await page.context().newCDPSession(page)
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 const center=async selector=>{
  const box=await page.locator(selector).boundingBox()
  assert.ok(box,'Missing drag target '+selector)
  return {x:box.x+box.width/2,y:box.y+box.height/2}
 }
 let pos
 return {
  async start(selector){
   pos=await center(selector)
   if(touch)await send('touchStart',[pos])
   else {await page.mouse.move(pos.x,pos.y);await page.mouse.down()}
  },
  async move(selector){
   const end=await center(selector)
   if(touch){
    for(let i=1;i<=5;i++)await send('touchMove',[{x:pos.x+(end.x-pos.x)*i/5,y:pos.y+(end.y-pos.y)*i/5}])
   }else await page.mouse.move(end.x,end.y,{steps:5})
   pos=end
  },
  async end(cancel=false){
   if(touch)await send(cancel?'touchCancel':'touchEnd',[])
   else await page.mouse.up()
   await page.waitForFunction(()=>!hand&&!document.querySelector('.dragged')&&!$('trash').classList.contains('over'))
  }
 }
}

async function checkDesk(page,drag,touch,desk){
 const cafe=desk===1,tea=desk>=7,gongfu=desk===8
 const leaf=gongfu?'gfDuck':'ycPuer',snack=gongfu?'gfLao':'ycHar'
 const label=(touch?'touch':'mouse')+' '+({1:'cafe',6:'hotpot',7:'yumcha',8:'gongfu'})[desk]
 const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id)[touch?'tap':'click']()}
 const snapshot=()=>page.evaluate(()=>{
  const j=job()
  return {area,index,id:j.id,who:j.who,a:j.a,keys:j.keys,asked:j.asked,errors:j.errors,
   sold:!!j.sold,wins,lost,coins,work:j.work,past:j.past}
 })
 const bin=page.locator('#trash'),cover=bin.locator('svg .bin-cover')
 await page.evaluate(s=>shift(s,0,false),desk)
 const empty=await snapshot()
 assert.ok(await bin.isDisabled()&&await cover.isVisible(),label+' empty bin')
 // Wait for both CSS transitions and the Web Animations API bounce after release.
 const pose=async()=>{
  await page.waitForFunction(()=>!document.querySelector('#trash svg .bin-cover').getAnimations().length)
  return cover.evaluate(el=>{
   const css=getComputedStyle(el)
   return [css.transform,css.rotate,css.translate].join(' ')
  })
 }
 const shut=await pose()
 async function hover(selector,open,source,saved){
  await drag.move(selector)
  await page.waitForFunction(({open,source})=>hand?.src===source&&!!document.querySelector('.dragged')&&
   $('trash').classList.contains('over')===open,{open,source})
  assert.equal(await bin.evaluate(el=>el.classList.contains('canDrop')),source==='work',label+' drop eligibility')
  assert.equal(await bin.locator('.bin-note').isVisible(),open,label+' release prompt')
  assert.equal(await page.locator('.dragged.to-bin').count(),Number(open),label+' item centered over bin')
  assert.equal((await pose())!==shut,open,label+' cover over '+selector)
  assert.deepEqual(await snapshot(),saved,label+' changed before release')
 }
 async function discarded(){
  await page.waitForFunction(()=>!job().work.item&&$('trash').disabled)
  assert.deepEqual(await snapshot(),empty,label+' discard must clear only the current item')
  assert.equal(await pose(),shut,label+' cover after discard')
 }
 async function prepare(){
  if(cafe)await tap('small','m0','m0')
  else if(tea)await tap('tab0',leaf,'m0','m0')
  else await tap('diaolong','m0','lettuce','m0','m0')
  assert.ok(await bin.isDisabled(),label+' bin locked while cooking')
  await page.evaluate(()=>tick(5.1))
  if(cafe)await tap('sugar','m0','sugar','m0')
  else if(tea){
   await tap('m1')
   if(gongfu)await tap('m1','m1','m1')
   await tap('tab1',snack,'m1',snack,'m1','tab1')
  }
  else await tap('m1','shacha','m1')
  const saved=await snapshot()
  if(gongfu)assert.equal(saved.work.pour,3,label+' three cups')
  assert.deepEqual(saved.work.parts,cafe?['sugar','sugar']:tea?[snack,snack]:['diaolong','lettuce','shacha'],label+' prepared item')
  assert.ok(await bin.isEnabled(),label+' enabled bin')
  return saved
 }
 const saved=await prepare(),station=cafe?'#m0':'#m1',raw=cafe?'sugar':tea?snack:'shacha'
 // A loose ingredient is not the whole order, even if a prepared item exists.
 await drag.start('#'+raw)
 await hover('#trash svg',false,raw,saved)
 await drag.end()
 assert.deepEqual(await snapshot(),saved,label+' dropped a loose ingredient')

 // Enter and exit twice without releasing. Releasing outside must leave the order intact.
 await drag.start(station)
 for(let i=0;i<2;i++){
  await hover('#trash svg',true,'work',saved)
  await hover('#tab1',false,'work',saved)
 }
 await drag.end()
 assert.deepEqual(await snapshot(),saved,label+' released away from bin')
 if(touch){
  await drag.start(station)
  await hover('#trash svg',true,'work',saved)
  await drag.end(true)
  assert.equal(await pose(),shut,label+' cover after touchCancel')
  assert.deepEqual(await snapshot(),saved,label+' cancelled touch')
 }
 // The same order survives discards from the station, the tray, and the button.
 await drag.start(station)
 await hover('#trash svg',true,'work',saved)
 await drag.end()
 await discarded()
 await prepare()
 await tap('tray')
 const onTray=await snapshot()
 assert.equal(onTray.work.where,3,label+' tray')
 await drag.start('#tray')
 await hover('#trash',true,'work',onTray)
 await drag.end()
 await discarded()
 if(tea)await tap('tab0')
 await tap(cafe?'large':tea?leaf:'beefBall','m0','trash')
 await discarded()
 console.log('PASS',label,'lid, drag out, ingredient, release, retry, tray, tap'+(touch?', touchCancel':''))
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 try{
  for(const touch of [false,true]){
   const page=await browser.newPage({offline:true,hasTouch:touch,viewport:touch?{width:375,height:812}:{width:1280,height:820}})
   const errors=[]
   page.on('pageerror',e=>errors.push(e.message))
   await page.addInitScript(()=>{window.__fixedMenu=true})
   await page.goto(url)
   await page.waitForSelector('#app.ready')
   page.setDefaultTimeout(4000)
   await page.evaluate(()=>{talk=()=>{};sfx=false;hotpot.timeSlots=()=>new Set()})
   const drag=await pointer(page,touch)
   for(const desk of [1,6,7,8])await checkDesk(page,drag,touch,desk)
   assert.deepEqual(errors,[])
   await page.close()
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
