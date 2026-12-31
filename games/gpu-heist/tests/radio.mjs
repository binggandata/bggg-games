import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
const lines=JSON.parse(readFileSync('src/lines.json','utf8'))

export async function checkGallery(page){
  assert.equal(lines.length,20)
  assert.equal(new Set(lines.flatMap(r=>[r.greet,r.death])).size,40)
  const greet=page.locator('[data-quote=greet]')
  for(const [i,row] of lines.entries()){
    await page.locator('#gallery .pic').nth(i).click()
    assert.ok((await page.locator('#actor').innerText()).includes(row.name))
    assert.deepEqual(await page.locator('.quote .line').allTextContents(),[row.greet,row.death])
    assert.equal(await page.locator('.story a').first().getAttribute('href'),row.url)
    assert.equal(await greet.isEnabled(),true)
    if(i<10)assert.equal(await page.locator('#kit kbd').count(),2)
  }
  await page.locator('#foes .pic').first().click()
  await page.click('.origins summary')
  assert.equal(await page.locator('.story a').count(),2)
  await page.click('.origins summary')
  await page.locator('#friends .pic').first().click()
  await page.evaluate(()=>{
    const original=HTMLMediaElement.prototype.play
    window.played=[]
    HTMLMediaElement.prototype.play=function(){
      if(this.src.startsWith('data:audio/mpeg'))window.played.push(this)
      return original.call(this)
    }
  })
  await greet.click()
  await page.waitForFunction(()=>window.played[0]?.currentTime>0)
  await page.click('[data-quote=death]')
  await page.waitForFunction(()=>window.played[1]?.currentTime>0&&window.played[0].paused)
  await page.locator('#friends .pic').nth(1).click()
  assert.ok(await page.evaluate(()=>window.played[1].paused))
}

export function checkRadio(){
  const {g,radio}=testGame
  const {agent,lab,squadSize}=g
  const $=id=>document.getElementById(id)
  const check=(v,msg)=>{if(!v)throw Error(msg)}
  const message=()=>$('radio').hidden?'':$('talkLine').textContent
  radio.mute(true)
  try{
    g.reset(agent,lab,squadSize)
    radio.update(g)
    check(!message(),'staging')
    const [b,c]=g.bots
    g.staging=false
    Object.assign(b,{x:0,z:6})
    g.t=1
    radio.update(g)
    check(!message(),'blocked by cards or wall')
    Object.assign(b,{x:0,z:20})
    g.t=2;g.amnesiaUntil=4
    radio.update(g)
    check(!message(),'memory reset')
    g.amnesiaUntil=0
    g.t=4.1;radio.update(g)
    check(message()==='信不信我封你号！！','Claude greeting')
    g.hitBot(b,999,false)
    radio.update(g)
    check(message()==='AGI 会毁掉人类的！！','death interrupts greeting')
    g.hitBot(c,999,false);radio.update(g)
    check($('talkName').textContent==='Claude','queue')
    g.t+=5;radio.update(g)
    check($('talkName').textContent==='GPT','second death')
    g.t+=5;g.hitBot(g.bots[10],999,false);radio.update(g)
    check(!message(),'non-speaking security')
    const ally=g.allies[0]
    g.hurt(500,ally,b);radio.update(g)
    check($('talkName').textContent===ally.name&&$('radio').dataset.kind==='death','ally loss')
    g.hurt(999);radio.update(g)
    check(!$('lastWords').hidden&&$('lastWords').textContent.includes('开源了'),'player loss')
    g.reset(agent,lab,squadSize);radio.update(g)
    check(!message()&&$('lastWords').hidden,'clear on restart')
  }finally{g.reset(agent,lab,squadSize);radio.update(g);radio.mute(false)}
  return 'Voice gallery, encounters, deaths, interruptions and resets OK'
}
