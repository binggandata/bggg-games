import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {world} from '../src/catalog.js'
mkdirSync('checks',{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const errors=[]
const play=async(width,height)=>{
 const p=await b.newPage({viewport:{width,height},isMobile:width<=900,hasTouch:width<=900})
 p.on('pageerror',e=>errors.push(e.stack))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,160))})
 p.setDefaultTimeout(4800)
 // Carry over card mastery from both past roster sizes and make sure a
 // current save wins over legacy data that still exists in localStorage.
 const version=width===768?2:width===844?3:1
 await p.addInitScript(({seed,version})=>{
  Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const later=window.setTimeout
  window.setTimeout=(fn,ms,...args)=>later(fn,ms>200?ms/32:ms,...args)
  localStorage.removeItem('ai-sha/mastery2')
  localStorage.removeItem('ai-sha/mastery3')
  localStorage.setItem('ai-sha/passed',JSON.stringify([0,7,8,20]))
  if(version>=2)localStorage.setItem('ai-sha/mastery2',JSON.stringify([0,7,19,20,32,46,52]))
  if(version===3)localStorage.setItem('ai-sha/mastery3',JSON.stringify([20,27,28,40,60]))
 },{seed:width+26,version})
 await p.context().setOffline(true)
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await p.evaluate(()=>document.fonts.ready)
 const shot=async(name,ms=340)=>{await p.waitForTimeout(ms);await p.screenshot({path:'checks/'+width+'-'+name+'.jpg',quality:94})}
 const btn=(a,id)=>p.locator('[data-act="'+a+'"]'+(id==null?'':'[data-id="'+id+'"]')).filter({visible:true}).last()
 const click=(...args)=>btn(...args).click()
 const controls=async()=>assert.deepEqual(await p.evaluate(()=>[...document.querySelectorAll('header button,.modes button,.dots button,.lobby .primary,.actions button,.mine,.fighter')].filter(b=>b.offsetWidth).filter(b=>{const {left,top,right,bottom}=b.getBoundingClientRect();return left<-1||top<-1||right>innerWidth+1||bottom>innerHeight+1}).map(b=>b.outerHTML.slice(0,120))),[])
 const resolve=()=>p.evaluate(()=>new Promise((resolve,reject)=>{
  const find=s=>document.querySelector(s)
  let count=0
  function step(){
   if(++count>1500)return reject(Error('timed out '+find('main').innerText))
   if(find('dialog[open] .standing'))return resolve()
   const action=find('[data-act="block"]')||find('.target')||find('[data-act="drop"]:not(:disabled)')
   if(action)action.click()
   else if(find('[data-act="drop"]'))find('.handcard:not(.raised)').click()
   else if(find('.end:not(:disabled)')){
    // Equipment descriptions also name attacks. Only match the actual card.
    const hit=[...document.querySelectorAll('.handcard:not(.dim)')].find(b=>['幻觉','算力风暴'].includes(b.querySelector('.label strong')?.textContent.trim()))
    if(hit)hit.click()
    else find('.end').click()
   }
   setTimeout(step,15)
  }
  step()
 }))
 await controls()
 await click('book');await click('tab',2)
 const earned=version===1?['GPT','Grok','幻觉','拒答']:
  version===2?['GPT','Grok','DALL·E','幻觉','拒答','NVIDIA H100','InfiniBand']:
  ['Nano Banana','可灵','幻觉','拒答','InfiniBand']
 assert.deepEqual(await p.locator('.earned span').allTextContents(),earned)
 await click('close')
 await click('roster')
 assert.equal(await p.locator('.picktile').count(),28)
 if(width===1366||width===390)assert.ok(await p.locator('.pool').evaluate(el=>el.scrollHeight<=el.clientHeight+1&&el.scrollWidth<=el.clientWidth+1))
 await shot('all')
 for(const [i,count] of [[1,13],[2,15],[3,5],[4,4]]){
  await click('filter',i)
  assert.equal(await p.locator('.picktile').count(),count)
  if(i>=3)assert.deepEqual(await p.locator('.picktile').evaluateAll(nodes=>nodes.map(el=>+el.dataset.id)),i===3?[19,20,21,22,23]:[24,25,26,27])
 }
 await click('filter',2)
 await click('preview',19);await click('confirm')
 await shot('paint')
 await click('mode',1)
 await controls()
 await click('start')
 assert.equal(await p.locator('.picktile').count(),world.heroes.length-1)
 await click('preview',13);await shot('partner')
 // Keep the skill-selection scenario on the local player's first turn.
 await p.evaluate(()=>{let s=17;Math.random=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)})
 await click('confirm')
 await controls()
 assert.match(await p.locator('.ally').innerText(),/百川/)
 assert.equal(await p.locator('.rival').count(),3)
 await shot('duo')
 await click('skill');await click('apply')
 assert.equal(await p.locator('.options button').count(),3)
 await click('option',0)
 await shot('fx',320)
 await click('objective');await click('close')
 await resolve()
 await shot('duo-end')
 await click('restart');await click('close')
 assert.ok(await p.locator('.standing').isVisible())
 await click('lobby');await click('mode',2)
 await shot('snow')
 // One reproducible draw followed by a replay, and one three-bout series.
 const replaySeed=100,threeBoutSeed=7
 const duelSeed=width===320?replaySeed:width===768?threeBoutSeed:null
 if(duelSeed)await p.evaluate(seed=>{Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)},duelSeed)
 await click('start')
 await controls()
 await shot('duel')
 const used=new Set()
 let bouts=0,prev=null,ties=0,lastLead=null
 do{
  const pair=await p.locator('.tourney strong').allTextContents()
  assert.equal(new Set(pair).size,2)
  if(prev)assert.deepEqual(pair,prev)
  else for(const n of pair){assert(!used.has(n));used.add(n)}
  await resolve()
  const score=await p.locator('.scoreline').innerText()
  await click('log')
  const opening=await p.locator('.log p').last().textContent()
  const lead=pair.findIndex(name=>opening.includes(name+' 先出牌'))
  assert.notEqual(lead,-1,opening)
  if(lastLead!==null)assert.equal(lead,1-lastLead,'alternate first turn even after draws')
  lastLead=lead
  await click('close')
  assert.equal(await p.locator('.scoreline').innerText(),score)
  if(!await btn('continue').count())break
  const tie=await btn('continue').innerText()==='原将重赛'
  if(tie)ties++
  prev=tie?pair:null
  await click('continue')
  if(!tie){
   await shot('reserve')
   assert.equal(await p.locator('.picktile').count(),world.heroes.length-used.size-1)
   await click('confirm')
  }
 }while(++bouts<10)
 assert.match(await p.locator('.scoreline').innerText(),/2/)
 if(duelSeed===replaySeed)assert(ties>0)
 if(duelSeed===threeBoutSeed)assert.equal(used.size,6)
 await shot('champion')
 await click('restart')
 assert.deepEqual(await p.locator('.tourney b').allTextContents(),['0','0'])
 await click('back');await click('lobby')
 assert.equal(await p.locator('.hero').count(),28)
 console.log('Modes passed',width,height,used.size,'distinct contestants')
 await p.close()
}
try{
 const views=process.argv.length>2?process.argv.slice(2):['1366x768','390x844','844x390','320x568','768x1024']
 for(let i=0;i<views.length;i+=3)await Promise.all(views.slice(i,i+3).map(v=>play(...v.split('x').map(Number))))
 assert.deepEqual(errors,[])
}finally{console.log(errors);await b.close()}
