import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {trials} from '../src/trials.js'
import {mkdirSync} from 'node:fs'
mkdirSync('checks',{recursive:true})
const b=await chromium.launch({channel:'chrome'})
const errors=[]
async function exercise(width,height){
 const p=await b.newPage({viewport:{width,height},hasTouch:width<950,isMobile:width<950})
 p.on('pageerror',e=>errors.push(e.stack))
 p.setDefaultTimeout(3600)
 await p.context().setOffline(true)
 const click=(a,id)=>p.locator('[data-act="'+a+'"]'+(id!=null?'[data-id="'+id+'"]':'')).filter({visible:true}).last().click()
 const card=async(name,self=false)=>{
  await p.locator('.handcard').filter({hasText:name}).first().click()
  await (self?click('apply'):click('fighter',1))
 }
 const skill=async(enemy=false,option='')=>{
  await click('skill')
  await (enemy?click('fighter',1):click('apply'))
  if(option)await p.locator('.options button').filter({hasText:option}).first().click()
  assert(await p.locator('.power.locked').count())
 }
 const shot=async(n,t=320)=>{await p.waitForTimeout(t);await p.screenshot({path:'checks/'+width+'-'+n+'.jpg',quality:93})}
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 await click('mode',3)
 await shot('trial')
 assert.equal(await p.locator('.chapter').count(),8)
 await click('chapter',0);await click('start')
 await shot('challenge')
 await click('hint');await click('close')
 await click('end');await click('giveup')
 assert.match(await p.locator('dialog h1').innerText(),/再试/)
 await click('restart')
 for(let i=0;i<trials.length;i++){
  assert.match(await p.locator('.stageNo').innerText(),new RegExp(trials[i].title))
  switch(i){
   case 0:await skill();await shot('gemini',260);await card('算力风暴');break
   case 1:await card('幻觉');await skill(true);await card('算力风暴');break
   case 2:await skill(false,'注意力');await card('注意力');await card('上下文压缩');await card('算力风暴');break
   case 3:await skill(true);await card('思维链',true);await card('幻觉');await card('算力风暴');break
   case 4:await skill(false,'对抗训练');await card('思维链',true);await card('幻觉');await card('对抗训练');break
   case 5:await card('注意力');await card('幻觉');await skill();await card('算力风暴');break
   case 6:await skill(false,'知识蒸馏');await card('知识蒸馏');await card('对抗训练');await click('block');await card('幻觉');break
   case 7:await card('注意力');await card('对抗训练');await click('block');await skill(true);await card('幻觉');break
  }
  await p.waitForSelector('dialog[open] .mvp')
  assert.match(await p.locator('dialog h1').innerText(),/破阵成功|全关告破/)
  if(i===0)await shot('solved')
  if(i<trials.length-1)await click('advance')
 }
 await click('lobby')
 assert.equal(await p.locator('.chapter i').count(),8)
 await p.reload();await click('mode',3)
 assert.equal(await p.locator('.chapter i').count(),8)
 console.log(width,'all 8 trials solved, progress saved')
 await p.close()
}
try{
 await Promise.all([[1366,768],[390,844],[844,390]].map(a=>exercise(...a)))
 assert.deepEqual(errors,[])
}finally{console.log(errors);await b.close()}
