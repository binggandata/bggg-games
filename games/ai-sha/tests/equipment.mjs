import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {world,hardware,deckSize} from '../src/catalog.js'

// Use the packaged game offline. Seeded deals put the test player in the
// commander seat. All equipment and card actions use the browser UI.
const browser=await chromium.launch({channel:'chrome'})
const file=new URL('../dist/index.html',import.meta.url).href
mkdirSync('checks',{recursive:true})

async function run(width,height){
 const touch=width<1000
 const page=await browser.newPage({viewport:{width,height},hasTouch:touch,isMobile:touch})
 page.setDefaultTimeout(5500)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
 await page.context().setOffline(true)
 const visible=selector=>page.locator(selector).filter({visible:true})
 const action=(key,i)=>visible('[data-act="'+key+'"]'+(i==null?'':'[data-id="'+i+'"]')).last()
 const press=loc=>touch?loc.tap():loc.click()
 const click=(...args)=>press(action(...args))
 const hand=()=>page.locator('.hand .handcard .label strong').allTextContents()
 const card=id=>page.locator('.hand .handcard[data-card="'+id+'"]').first()
 const ap=async()=>Number(await page.locator('.energy b').innerText())
 const badge=seat=>page.locator('.fighter[data-id="'+seat+'"] > .g-badge[role="group"]')
 const item=(seat,id)=>badge(seat).locator('.g-equipped[data-item="'+id+'"]')
 const gearCount=seat=>badge(seat).getAttribute('data-count').then(Number)
 const slotTypes=[[25,26,27,28],[29,30],[31,32],[10,21],[22],[23]]
 const slot=(seat,k)=>badge(seat).locator('button.g-slot[data-slot="'+k+'"]')
 const gearBar=async(seat,expected)=>{
  const bar=badge(seat)
  const count=Array.isArray(expected)?expected.length:expected
  assert.equal(await bar.getAttribute('data-id'),String(seat))
  assert.equal(await bar.getAttribute('data-count'),String(count),'gear count at seat '+seat)
  const name=await page.locator('.fighter[data-id="'+seat+'"] .fightertext strong').innerText()
  const slots=await bar.locator('button.g-slot[data-act="gearSlot"]').evaluateAll(nodes=>nodes.map(el=>({
   id:el.dataset.item==null?null:Number(el.dataset.item),code:el.dataset.id,slot:el.dataset.slot,
   label:el.getAttribute('aria-label')||'',equipped:el.matches('.g-equipped'),vacant:el.matches('.g-vacant')
  })))
  assert.equal(slots.length,6,'every fighter should have a fixed six-slot bar')
  const items=slots.filter(it=>it.equipped)
  assert.equal(items.length,count,'number of displayed items at seat '+seat)
  if(Array.isArray(expected))assert.deepEqual(items.map(it=>it.id).sort((a,b)=>a-b),expected)
  slots.forEach((it,k)=>{
   assert.equal(it.slot,String(k))
   assert.equal(it.code,String(seat*10+k))
   assert.equal(it.equipped,!it.vacant)
   assert.ok(it.label.includes(name)&&it.label.includes(['算力','存储','互联','武器','防具','宝物'][k]),'wrong owner or slot: '+it.label)
   if(it.vacant){
    assert.equal(it.id,null)
    assert.match(it.label,/空|未装/)
   }else{
    assert.ok(slotTypes[k].includes(it.id),'item must use its designated slot')
    assert.ok(it.label.includes(world.cards[it.id])&&it.label.length>world.cards[it.id].length+5,'incomplete description: '+it.label)
   }
  })
 }
 const spent=async(seat,id)=>{
  const button=item(seat,id)
  const used=await button.evaluate(el=>el.classList.contains('g-spent'))
  assert.equal(await button.locator('.g-mark').isVisible(),used,'the spent dot must match the cooldown')
  assert.equal((await button.getAttribute('aria-label')).includes('已用'),used)
  return used
 }
 // Clicking a slot must open its details directly. Return through the
 // inventory to verify that the original seat and worn equipment survive.
 const inspectSlot=async(seat,k,id=null)=>{
  const button=slot(seat,k)
  const before=await hand(),energy=await ap()
  await press(button)
  const panel=page.locator('.g-compare[data-code="'+(seat*10+k)+'"]')
  await panel.waitFor()
  assert.equal(await visible('#gear-tip').count(),0,'hover note must not cover details')
  assert.equal(await panel.locator('.g-spec').count(),slotTypes[k].length)
  if(id===null)assert.equal(await panel.locator('.g-spec.current').count(),0)
  else assert.equal(await panel.locator('.g-spec.current').getAttribute('data-id'),String(id))
  await press(panel.locator('.g-foot [data-act=gear]'))
  await page.locator('.g-inventory').waitFor()
  assert.equal(await page.locator('.g-seat[aria-pressed=true]').getAttribute('data-id'),String(seat))
  assert.equal(await ap(),energy,'inspecting equipment must not spend compute')
  assert.deepEqual(await hand(),before,'inspecting equipment must not play a card')
 }
 const inspectItem=(seat,id)=>inspectSlot(seat,slotTypes.findIndex(ids=>ids.includes(id)),id)
 const power=async()=>{
  const skill=page.locator('.mine > .power[data-act=skill]')
  await skill.waitFor()
  assert.ok(await skill.evaluate(el=>{
   const r=el.getBoundingClientRect(),f=el.parentElement.getBoundingClientRect()
   return r.left>=f.left-1&&r.top>=f.top-1&&r.right<=f.right+1&&r.bottom<=f.bottom+1&&
    el.contains(document.elementFromPoint(r.left+r.width/2,r.top+r.height/2))
  }),'my skill must be clickable inside the portrait')
 }
 const equip=async id=>{await press(card(id));await click('apply')}
 const leave=async()=>{await click('back');await click('lobby')}
 const start=async seed=>{
  await page.evaluate(({seed,deckSize})=>{
   // In card-deck's Fisher–Yates shuffle there is one draw per card.
   // During the following role shuffle keep index 0 (commander) in place.
   // This preserves the rare hardware combinations in the original deals.
   let draws=0
   Math.random=()=>{
    const value=(seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
    const remaining=5-(draws++-deckSize)
    return remaining>1&&remaining<=5?(1+value*(remaining-1))/remaining:value
   }
  },{seed,deckSize})
  await click('start')
  await badge(0).waitFor()
  assert.equal(await page.locator('.mine.acting .identity').textContent(),'主帅')
 }
 const shot=async name=>{
  await page.waitForTimeout(260)
  await page.screenshot({path:'checks/'+width+'-gear-'+name+'.jpg',quality:94})
 }
 const bounds=async selector=>{
  await page.waitForTimeout(220)
  const issues=await page.locator(selector).evaluateAll(nodes=>nodes.filter(el=>{
   const r=el.getBoundingClientRect()
   if(!r.width||!r.height)return false
   if(r.left<-.5||r.top<-.5||r.right>innerWidth+.5||r.bottom>innerHeight+.5)return true
   // Check the public equipment bar's outer bounds separately from its items.
   return !el.matches('.g-badge')&&el.scrollWidth>el.clientWidth+1
  }).map(el=>el.outerHTML.slice(0,140)))
  assert.deepEqual(issues,[],width+'px, controls outside the viewport')
 }
 try{
  await page.goto(file)
  await page.evaluate(()=>document.fonts.ready)
  await click('loadout')
  assert.equal(await page.locator('.g-device').count(),hardware.length)
  assert.equal(await action('gearPick',-1).getAttribute('aria-pressed'),'true')
  const sprites=await page.locator('.g-device .spell').evaluateAll(nodes=>nodes.map(el=>{
   const style=getComputedStyle(el)
   return style.backgroundImage==='none'?'':style.backgroundImage.slice(-160)+style.backgroundPosition
  }))
  assert.equal(new Set(sprites.filter(Boolean)).size,hardware.length,'each device needs its own sprite')
  await click('gearPick',25)
  assert.match(await page.locator('.g-feature').innerText(),/谋略/)
  await shot('loadout')
  await click('gearPick',26)
  await click('gearDetail',26)
  assert.equal(await page.locator('.profile strong').innerText(),world.cards[26])
  await click('gearReturn')
  assert.equal(await action('gearPick',26).getAttribute('aria-pressed'),'true')
  await bounds('.g-setup,.g-device,.g-feature,.g-foot button')
  await click('gearConfirm')
  assert.equal(await page.locator('dialog[open]').count(),0)

  // The first draw from HBM3 supplies the replacement processor.
  await start(21766)
  assert.deepEqual(await hand(),[15,9,10,5,29].map(id=>world.cards[id]))
  for(let seat=0;seat<5;seat++)await gearBar(seat,seat===0?[26]:seat===1?[28]:1)
  assert.equal(await spent(0,26),false)
  await bounds('.fighter .g-badge,.fighter .g-slot')
  await power()
  const skillText=await page.locator('.mine > .power').getAttribute('aria-label')
  assert.match(skillText,/深度思考/)
  assert.match(skillText,/查明/)
  await shot('hand')
  if(!touch){
   const tip=page.locator('body > #gear-tip')
   const hover=async control=>{
    await control.hover()
    await tip.waitFor({state:'visible'})
    assert.equal(await page.locator('#gear-tip').count(),1)
    await bounds('#gear-tip')
    return tip.innerText()
   }
   for(const seat of [0,1,4]){
    const gear=badge(seat).locator('.g-equipped').first()
    const text=await hover(gear)
    assert.ok(text.includes(world.cards[Number(await gear.getAttribute('data-item'))]))
    if(seat===0){
     assert.match(text,/算力风暴|分布式训练/)
     await shot('tooltip')
    }
   }
   assert.match(await hover(slot(0,5)),/宝物/)
   assert.match(await hover(page.locator('.mine > .power')),/深度思考|查明/)
   await page.mouse.move(1,1)
   await tip.waitFor({state:'hidden'})
  }
  const overlap=await page.locator('.fighter').evaluateAll(fighters=>fighters.some(el=>{
   const badge=el.querySelector('.g-badge').getBoundingClientRect()
   return [...el.querySelectorAll('.identity,.seat,.hearts')].some(other=>{
    const r=other.getBoundingClientRect()
    return r.width&&r.height&&badge.left<r.right&&r.left<badge.right&&badge.top<r.bottom&&r.top<badge.bottom
   })
  }))
  assert.equal(overlap,false,'equipment control overlaps health, identity or distance')
  await inspectItem(0,26)
  assert.equal(await page.locator('.g-seat').count(),5)
  assert.equal(await page.locator('.g-cell').count(),6)
  assert.match(await page.locator('.g-cell.occupied').innerText(),/NVIDIA H100/)
  await press(page.locator('.g-inventory .g-cell[data-id="0"]'))
  assert.equal(await page.locator('.g-spec').count(),4)
  await click('gearDetail',27)
  assert.match(await page.locator('.profile strong').innerText(),/MI300X/)
  await click('gearReturn')
  assert.equal(await page.locator('.g-spec').count(),4)
  await press(page.locator('.g-compare .g-foot [data-act=gear]'))
  await press(page.locator('.g-seat[data-id="1"]'))
  assert.match(await page.locator('.g-summary').innerText(),/百川/)
  assert.match(await page.locator('.g-cell.occupied').innerText(),/Google TPU/)
  await click('close')
  assert.equal(await card(5).locator('.cost').innerText(),'1')
  await press(card(5))
  await click('fighter',3)
  assert.equal(await ap(),1,'H100 should reduce the cost of the first storm')
  assert.equal(await spent(0,26),true,'the H100 discount should appear spent')
  if(!touch){
   await item(0,26).hover()
   const note=page.locator('body > #gear-tip')
   await note.waitFor({state:'visible'})
   assert.match(await note.innerText(),/本回合已用/)
   await page.mouse.move(1,1)
  }
  assert.match(await page.locator('.insight').innerText(),/H100.*已触发/)
  await click('detail',world.heroes.length+26)
  assert.equal(await page.locator('.profile strong').innerText(),world.cards[26])
  await click('close')
  assert.equal(await page.locator('.rival[data-id="3"] .hearts .lost').count(),2)
  await equip(29)
  assert.match(await page.locator('.insight').innerText(),/HBM3.*已触发/)
  assert.equal(await gearCount(0),2)
  await gearBar(0,[26,29])
  assert.equal(await spent(0,29),false,'the HBM3 hand limit remains active after the draw')
  assert.match(await item(0,29).getAttribute('aria-label'),/上限常驻/)
  assert.equal((await hand()).length,4,'equipping HBM3 in play should replace itself with a draw')
  assert.match(await page.locator('.handfoot').innerText(),/4\s*\/\s*7/)
  await equip(25)
  assert.equal(await gearCount(0),2,'replacement must not create a second compute slot')
  await gearBar(0,[25,29])
  assert.equal(await spent(0,25),true,'the replacement inherits the compute slot cooldown')
  assert.equal(await spent(0,29),false)
  await bounds('.fighter .g-badge,.fighter .g-slot')
  await shot('replacement')
  await inspectItem(0,29)
  assert.deepEqual(await page.locator('.g-cell.occupied .g-item b').allTextContents(),[world.cards[25],world.cards[29]])
  assert.match(await page.locator('.g-summary').innerText(),/NVIDIA H100/)
  await bounds('.g-cell,.g-seat,.g-summary,.g-inventory .g-foot button')
  await shot('inventory')
  await click('close')
  await press(card(15))
  await shot('prune-target')
  // Opening a target's loadout must never spend the selected card.
  await inspectItem(1,28)
  assert.match(await page.locator('.g-cell.occupied .g-item b').innerText(),/Google TPU/)
  await click('close')
  assert.equal(await gearCount(1),1)
  assert.equal(await ap(),1)
  assert.equal(await page.locator('.rival.target[data-id="1"]').count(),1)
  await click('fighter',1)
  assert.equal(await gearCount(1),0,'pruning should remove the opposing TPU')
  await gearBar(1,[])
  await gearBar(0,[25,29])
  await shot('pruned')
  await inspectSlot(1,0)
  assert.equal(await page.locator('.g-cell.occupied').count(),0)
  await click('close')
  assert.equal(await ap(),0,'swapping hardware must not grant a second compute trigger')
  await leave()

  // Exercise an actual volley with two guarding bots and a reward.
  await click('loadout')
  await click('gearPick',26)
  await click('gearConfirm')
  await start(868)
  await equip(17)
  assert.equal(await card(13).locator('.cost').innerText(),'1')
  await press(card(13))
  assert.equal(await page.locator('.rival.blast .aim').count(),4)
  await shot('volley')
  await click('apply')
  assert.equal(await ap(),1)
  assert.equal(await page.locator('.rival[data-id="3"] .hearts .lost').count(),1)
  assert.equal((await hand()).length,5,'the first damaging hit should draw two cards once')
  await click('log')
  const log=await page.locator('.log').innerText()
  for(const name of ['强化学习','分布式训练','事实核查','NVIDIA H100'])assert.ok(log.includes(name),name)
  assert.equal(log.match(/用「事实核查」抵消/g)?.length,2)
  await click('close')
  await leave()

  // Let Nova equip a second device. Explicitly choose which one to prune.
  await start(37668)
  await click('end')
  await page.locator('.end:not(:disabled)').waitFor({timeout:38000})
  assert.equal(await gearCount(1),2)
  await gearBar(1,[27,30])
  await press(card(15))
  await click('fighter',1)
  assert.deepEqual(await page.locator('[data-act=prune] b').allTextContents(),[world.cards[27],world.cards[30]])
  await shot('prune')
  await click('prune',11)
  assert.equal(await gearCount(1),1)
  await gearBar(1,[27])
  await inspectItem(1,27)
  assert.equal(await page.locator('.g-cell.occupied .g-item b').innerText(),world.cards[27])
  await click('close')
  await leave()

  // Counter a hit with backpropagation when the cheaper guard is also held.
  await start(5296)
  await click('end')
  await action('block').waitFor({timeout:16000})
  assert.equal(await visible('[data-act=block]').count(),2)
  await shot('counter')
  await press(card(16))
  await click('log')
  const report=await page.locator('.log').innerText()
  assert.match(report,/DeepSeek 用「反向传播」抵消 1 点伤害/)
  assert.match(report,/DALL·E 受到 1 点伤害，DeepSeek 获得 1 枚战功/)
  await click('close')
  await leave()

  for(const [option,count] of [[-2,1],[-1,0]]){
   await click('loadout')
   await click('gearPick',option)
   await click('gearConfirm')
   await start(647)
   for(let seat=0;seat<5;seat++)await gearBar(seat,count)
   await leave()
  }
  await click('mode',3)
  await click('start')
  await power()
  assert.equal(await page.locator('.fighter .g-badge').count(),0,'trials must not display equipment bars')
  assert.deepEqual(errors,[])
  console.log('Equipment flow OK',width,height)
 }catch(error){
  await shot('failure')
  console.error('Equipment flow failed',width,height,errors,await page.locator('body').innerText().then(s=>s.slice(-650)))
  throw error
 }finally{
  await page.close()
 }
}
try{
 const views=process.argv.length>2?process.argv.slice(2):['1366x768','390x844','320x568','844x390']
 for(let i=0;i<views.length;i+=2)await Promise.all(views.slice(i,i+2).map(size=>run(...size.split('x').map(Number))))
}finally{
 await browser.close()
}
