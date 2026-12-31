import {chromium} from 'playwright-core'
import {pathToFileURL} from 'node:url'
import {mkdirSync,unlinkSync,writeFileSync,readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {agents} from '../src/data.js'

const qa='tests/qa.html'
const cues=[
  '蓝色扫描线扫过视野，虚线框标出掩体后的守卫。',
  '金色蜂巢和气泡围住视野。挡弹时亮起方向弧，顶部累计格挡次数。',
  '蓝紫色光幕笼住视野，武器也会出现隐身光效。',
  '紫色震波向外扩散，被眩晕的守卫头顶浮起星环。',
  '粉红色光带加速流动，右下角显示无限 Token。',
  '绿色十字向上飘，生命条旁显示实际恢复量，顶部提示减伤。',
  '队友身边浮起蓝色十字，顶部显示全队实际恢复的生命值。',
  '队友两侧展开青绿护甲，视野边缘亮起分段护板。',
  '队友的枪口和肩头泛起火光，视野两侧飘起火星。',
  '蓝色速度线随移动拉长，生命条旁累计显示恢复量。'
]
execFileSync(process.execPath,['build.mjs','--qa'])
mkdirSync('preview',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const items=[]
const signatureCues={
  0:'蓝色分叉光束从首个命中目标连到附近的敌人，顶部显示累计分流次数。',
  1:'红色声波从两侧涌入，禁枪中的守卫旁会出现划掉的声波图标。',
  2:'青蓝色光幕扫过视野，全队解除锁定。已经飞出的 Token 仍能命中。',
  3:'紫色光束连到目标。守卫名称转为青色，并出现「策反」标记。',
  4:'粉色像素沿边缘闪动。视角降低，枪身和受击范围同步缩小。',
  5:'两侧滚动代码，顶部显示返还数。打空仍然消耗 Token。',
  6:'地面绿色时钟标出回溯点。再次发动可主动返回，受致命伤时自动返回。',
  7:'侧边箭头随开镜切换方向，顶部显示当前加成。画面中已开镜。',
  8:'命中后目标周围燃起火星，顶部显示灼烧中的敌人数量。',
  9:'蓝色波纹沿屏幕流动，减速中的守卫脚边会出现蓝环。'
}
function addFrame(name,key,skill,color,desc,cue,pic){
  const title=name+' · '+key+' '+skill
  items.push('<article style="--tint:'+color+'"><button aria-label="放大'+title+'"><img alt="'+title+'" width="1280" height="720" src="data:image/jpeg;base64,'+pic.toString('base64')+'"></button><h2>'+name+' <span>'+key+' · '+skill+'</span></h2><p>'+cue+'</p><small>'+desc+'</small></article>')
}
try{
  const page=await browser.newPage({viewport:{width:1280,height:720},offline:true})
  await page.goto(pathToFileURL(qa).href)
  const order=[1,0,2,3,4,5,6,7,8,9]
  for(const id of order){
    if(items.length){
      await page.evaluate(()=>testGame.pause())
      await page.click('#menu')
    }
    await page.locator('.agent').nth(id).click()
    await page.click('#start')
    await page.waitForSelector('#world')
    if(!items.length){
      await page.evaluate(()=>{window.requestAnimationFrame=()=>0})
      await page.waitForTimeout(180)
    }
    // Place the player at the A entrance for a live shield impact. Stage
    // a stun target and injuries in separate runs; use the normal F key.
    await page.evaluate(id=>{
      const {g}=testGame
      g.reset(g.agent)
      g.gear.mute(true)
      if(id===1){
        Object.assign(g.p,{x:-16.5,z:6.15,yaw:Math.PI/2,pitch:-.022})
        g.cards[0].auth.set(true)
      }
      if(id===3)Object.assign(g.bots[0],{x:.65,z:18})
      if([5,6,9].includes(id))g.p.hp-=48
      if(id===6)g.allies[0].hp-=19
    },id)
    await page.keyboard.press('f')
    console.log(await page.evaluate(id=>{
      const {g,input,render}=testGame
      if(g.agent.id!==id||!g.active(id))throw Error('skill activation')
      if(id===1){
        for(let j=0;j<270&&!g.skillStats.blocks;j++)g.tick(1/60,input)
        if(!g.skillStats.blocks||g.p.hp!==110)throw Error('missing impact')
      }
      if(id===9)input.keys.add('KeyW')
      const frames=id===1?14:id===3?24:id===9?72:36
      for(let j=0;j<frames;j++)g.tick(1/60,input)
      input.keys.clear()
      for(let j=0;j<4;j++)render(.07)
      const s=g.skillStats
      return [g.agent.name,g.p.hp,s.blocks,s.hits,s.healed]
    },id))
    const pic=await page.screenshot({type:'jpeg',quality:93})
    if(id===1||id===2)writeFileSync('preview/'+(id===1?'豆包护盾':'Kimi隐身')+'.jpg',pic)
    const {name,skill,color,desc}=agents[id]
    addFrame(name,'F',skill,color,desc,cues[id],pic)
    // Stage C separately. Actual impacts produce the split, refund and burn.
    {
      const extra=await page.evaluate(id=>{
        const {g}=testGame
        g.reset(g.agent)
        if(id===6){
          g.p.z=20
          g.camera()
        }else if(id!==4){
          Object.assign(g.p,{x:-19.75,z:6.15,yaw:Math.PI/2,pitch:-.047})
          g.cards[0].auth.set(true)
          Object.assign(g.bots[0],{x:-24.95,z:6.15})
          Object.assign(g.bots[1],{x:-27,z:3.55})
          for(const b of g.bots)b.model.root.position.set(b.x,0,b.z)
          g.camera()
        }
        return g.signature
      },id)
      await page.keyboard.press('c')
      await page.evaluate(id=>{
        const {g,input,render}=testGame
        if(!g.p.special)throw Error(g.agent.name+' C activation')
        if(id===0||id===5||id===8)g.shoot(false)
        if(id===6){
          input.keys.add('KeyS')
          g.p.pitch=-.33
        }
        input.aim=id===7
        const frames=id===0?6:id===8?11:id===6?48:29
        for(let i=0;i<frames;i++)g.tick(1/60,input)
        input.aim=false
        input.keys.clear()
        for(let j=0;j<4;j++)render(.05)
        const b=g.bots[0]
        const active=[g.arcs.length,b.jammed,g.amnesiaUntil>g.t,b.hacked,
          g.p.scale<1,g.refunds,g.anchor&&g.p.z>23,g.p.ads>.5,b.burn,b.slowed]
        if(!active[id])throw Error(g.agent.name+' C effect missing')
      },id)
      const special=await page.screenshot({type:'jpeg',quality:93})
      writeFileSync('preview/'+extra.name+'.jpg',special)
      addFrame(name,'C',extra.name,extra.color,extra.desc+' · 冷却 '+extra.cool+' 秒',signatureCues[id],special)
    }
  }
  const gallery=readFileSync('tests/skill-gallery.html','utf8').replace('<!--ITEMS-->',()=>items.join('\n'))
  writeFileSync('preview/技能一览.html',gallery)
}finally{
  await browser.close()
  unlinkSync(qa)
}
