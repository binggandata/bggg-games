import {chromium} from 'playwright-core'
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {world} from '../src/catalog.js'
const b=await chromium.launch({channel:'chrome'})
const errors=[]
try{
 const p=await b.newPage({viewport:{width:1366,height:768}})
 await p.context().setOffline(true)
 p.setDefaultTimeout(3100)
 p.on('pageerror',e=>errors.push(e.stack))
 await p.addInitScript(()=>{
  window.talk=[]
  const start=AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.buffer.duration<8){
    const samples=this.buffer.getChannelData(0)
    window.talk.push([this.buffer.duration,Math.max(...samples.slice(0,70000))])
   }
   return start.apply(this,args)
  }
 })
 await p.goto(new URL('../dist/index.html',import.meta.url).href)
 const lines=JSON.parse(readFileSync('voices/lines.json','utf-8'))
 assert.equal(Object.keys(lines).length,84)
 const clips=readdirSync('voices').filter(f=>f.endsWith('.mp3'))
 const n=clips.length
 assert.equal(n,world.heroes.length*3)
 assert.equal(await p.evaluate(()=>Object.keys(VOICES).length),n)
 const stat=await p.evaluate(async()=>{
  const ctx=new OfflineAudioContext(1,24000,24000)
  const stats=[]
  for(const [key,clip] of Object.entries(VOICES)){
   const buf=await ctx.decodeAudioData(Uint8Array.from(atob(clip),c=>c.charCodeAt(0)).buffer)
   let sum=0
   for(const f of buf.getChannelData(0))sum+=f*f
   stats.push([key,buf.duration,Math.sqrt(sum/buf.length)])
  }
  return stats
 })
 assert.ok(stat.every(([key,len,rms])=>lines[key]&&len>.5&&len<7&&rms>.005))
 const nav=(a,id='')=>p.locator('[data-act="'+a+'"]'+(id!==''?'[data-id="'+id+'"]':'')).filter({visible:true}).last().click()
 await nav('book')
 for(const h of world.heroes){
  await p.evaluate(id=>document.querySelector('dialog .entry[data-id="'+id+'"]').click(),h.id)
  assert.equal(await p.locator('.profile strong').textContent(),h.name)
  assert.equal(await p.locator('.profile .epithet').textContent(),JSON.parse(readFileSync('voices/cast.json','utf8'))[h.id].role)
  assert.equal(await p.locator('.line').count(),3)
  const valid=await p.evaluate(async id=>{
   const els=[...document.querySelectorAll('.line')]
   for(const el of els){
    const key=el.dataset.line
    if(!key.startsWith(id+'-')||el.querySelector('span').textContent!==LINES[key]||el.disabled===!!VOICES[key])return false
    if(el.disabled)continue
    const n=talk.length
    el.click()
    for(let t=0;t<100&&n===talk.length;t++)await new Promise(r=>setTimeout(r,8))
    if(talk.length!==n+1||!el.classList.contains('listening'))return false
   }
   document.querySelector('dialog [data-act="tab"]').click()
   return true
  },h.id)
  assert.ok(valid,h.name)
 }
 assert.equal(await p.evaluate(()=>talk.length),n)
 const pick=stat[0][0]
 const id=Number(pick.split('-')[0])
 await nav('detail',id)
 await nav('use',id)
 await p.waitForTimeout(100)
 await nav('voices')
 await nav('start')
 const calls=await p.evaluate(()=>talk.length)
 await p.waitForTimeout(240)
 assert.equal(await p.evaluate(()=>talk.length),calls)
 assert.match(await p.locator('#caption').textContent(),new RegExp(world.heroes[id].name))
 await nav('back');await nav('lobby')
 await nav('sound')
 await nav('book');await nav('detail',id)
 await p.locator('button[data-line="'+pick+'"]').click()
 await nav('unmute')
 await p.waitForTimeout(80)
 assert.equal(await p.evaluate(()=>talk.length),calls+1)
 assert.deepEqual(errors,[])
 console.log('Decoded, read transcript and played '+n+' matching voice clips. Mute, preview and captions OK.')
}finally{await b.close()}
