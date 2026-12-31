import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync,unlinkSync} from 'node:fs'
import {execFileSync} from 'node:child_process'

const qa='tests/qa.html'
execFileSync(process.execPath,['build.mjs','--qa'])
mkdirSync('preview',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:810},offline:true})
  page.on('pageerror',e=>{throw e})
  const snap=async name=>page.screenshot({path:'preview/'+name+'.jpg',quality:94})
  await page.goto(pathToFileURL(qa).href)
  await page.waitForSelector('#start:not([disabled])')
  await snap('选角')
  await page.click('#start')
  await page.waitForSelector('#world')
  await page.evaluate(()=>{window.requestAnimationFrame=()=>0})
  await page.waitForTimeout(160)
  async function run(frames,scene=''){
    console.log(await page.evaluate(({frames,scene})=>{
      const {g,input,render}=testGame
      if(scene==='begin'||scene==='incoming'||scene==='enemy'||scene==='north'){
        g.reset(g.agent)
        g.gear.mute(true)
        input.keys.clear()
      }
      const p=g.p
      if(scene==='ally'){
        const a=g.allies[0]
        p.yaw=Math.atan2(-a.x,p.z-a.z);p.pitch=-.083
      }else if(scene==='incoming'){
        // Let a guard channel on the player. Isolate the encounter for the
        // capture so that friendly fire doesn't interrupt the guard.
        for(const a of g.allies){a.hp=0;a.model.root.visible=false}
        Object.assign(p,{x:-19,z:6.15,yaw:Math.PI/2,pitch:-.032})
        g.cards[0].auth.set(true)
        g.staging=false
        g.nextDrain[1]=0
      }else if(scene==='inspect'){
        if(!p.glitched)throw Error('Guard failed to distill the player')
        Object.assign(p,{x:0,z:17.5,yaw:0,pitch:-.21})
      }else if(scene==='enemy'){
        // Start on a clear sightline inside the A approach for an enemy link.
        Object.assign(p,{x:-21.5,z:6.15,yaw:Math.PI/2,pitch:-.045})
        g.cards[0].auth.set(true)
      }else if(scene==='north'){
        Object.assign(p,{x:14.65,z:-14.55,yaw:0,pitch:-.112})
      }
      for(let j=0;j<frames;j++)g.tick(1/60,input)
      for(let i=0;i<7;i++)render(.06)
      return [scene,p.glitched,p.training,p.stacks,p.link?.target.name,p.z.toFixed(1)]
    },{frames,scene}))
  }
  await run(10,'begin')
  await snap('华为显卡集群')
  await run(2,'ally')
  await page.keyboard.down('t')
  await run(51)
  await snap('蒸馏队友')
  await run(30)
  await page.keyboard.up('t')
  await snap('失智表情')
  await page.keyboard.down('Tab')
  await run(1)
  await snap('双方属性')
  await page.keyboard.up('Tab')
  await run(154,'incoming')
  await snap('失控乱射')
  await run(33,'inspect')
  await snap('集群训练')
  await run(2,'enemy')
  await page.keyboard.down('t')
  await run(46)
  await snap('蒸馏守卫')
  await page.keyboard.up('t')
  await run(8,'north')
  await snap('敌方显卡集群')
}finally{
  await browser.close()
  unlinkSync(qa)
}
