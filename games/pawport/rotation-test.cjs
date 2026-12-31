// Exercise the production roster (no fixed tutorial flag) in the offline game.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const assert=require('node:assert/strict')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const game=file=>pathToFileURL(join(__dirname,file)).href
const desks=['dmv','cafe','ferry','locker','lottery','market','hotpot','yumcha','gongfu']

async function checkReload(page,file,hash,desk){
 await page.goto(game(file)+hash)
 const ready=()=>page.waitForFunction(s=>document.querySelector('#app.ready')&&area===s&&job()?.id===0,desk)
 await ready()
 const snapshot=()=>page.evaluate(()=>{
  const j=job()
  if(window.__fixedMenu||index!==0||roster.length!==5||$('name').textContent!==names[j.who])throw Error('Invalid starting focus')
  return {dish:area>=6?j.a[0]:j.a.join(','),who:j.who}
 })
 const before=await snapshot()
 await page.reload()
 await ready()
 const after=await snapshot()
 assert.notEqual(before.dish,after.dish,file+hash+' repeated its opening order after reload')
 assert.notEqual(before.who,after.who,file+hash+' repeated its first customer after reload')
}

// Run in the built HTML. Check the exact strings passed to the original voice bank, including
// tappable words, the original incomplete request, the reply and the new full request.
function sampleRosters(){
 const check=(pass,message)=>{if(!pass)throw Error(message)}
 const clips=new Set(),lines=new Set()
 function clip(l,text){
  const id=recorded.ids?.[l]?.[text]
  check(!!recorded.clips[id],'Missing '+langs[l]+' audio: '+text)
  clips.add(l+'|'+id)
 }
 function line(tokens){
  const signature=tokens.join('|')
  if(lines.has(signature))return
  lines.add(signature)
  for(let l=0;l<4;l++){
   const text=phraseText(tokens,l)
   clip(l,text)
   for(const k of words(tokens,l))if(k!=='.'&&k!==',')clip(l,localized(phrases[k],l))
  }
 }
 const random=Math.random
 let seed=137,samples=0
 // A repeatable sweep is independent of the native random draws used for page.reload().
 Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 try{
  check(areas.length===9,'Incomplete desk list')
  for(let s=0;s<areas.length;s++){
   const openings=[]
   let priorWho
   for(let l=0;l<4;l++)clip(l,localized(qa[s],l))
   for(let n=0;n<40;n++)for(let lv=0;lv<3;lv++){
    const count=levels[lv].total,menu=nextRoster(s,lv,count),where=[s,lv,n].join('/')
    const first=s>=6?menu[0].a[0]:menu[0].a.join(',')
    check(!openings.slice(s>=6?-5:-2).includes(first),'Repeated opener '+where+' '+first)
    check(menu[0].who!==priorWho,'Repeated first customer '+where)
    priorWho=menu[0].who;openings.push(first)
    check(menu.length===count&&new Set(menu.map(j=>j.a.join(','))).size===count,'Duplicate or missing orders '+where)
    check(new Set(menu.slice(0,5).map(j=>j.who)).size===5,'Repeated guest in first five '+where)
    menu.forEach((j,i)=>{
     check(names[j.who]&&j.who!==menu[i-1]?.who,'Invalid or adjacent duplicate customer '+where)
     check(j.original.join()===j.keys.join()&&phrases[j.answer],'Bad order '+where)
     line(j.keys);line([j.answer])
     if(i===2){
      const firstLine=visibleKeys({...j,askNeeded:true,asked:false},s)
      check(!firstLine.includes(j.answer)&&firstLine.join()!==j.keys.join(),'Leaked answer '+where)
      line(firstLine)
     }
     if(i===4){
      const [a,change]=changeRequest(s,j.a),updated=updatedKeys(s,j,a)
      check(a.join()!==j.a.join()&&updated.join()!==j.keys.join(),'Ineffective revision '+where)
      line(['wait','better',change]);line(updated)
      line([practice[s]?practice[s].answer(a):s===1?a[0]:a[1]])
     }
     samples++
    })
   }
  }
 }finally{Math.random=random}
 return {samples,lines:lines.size,recordings:clips.size}
}

// Follow visible controls through the live random shifts. The duration challenge
// has its own test, so only the normal hotpot countdown runs here.
function playShifts(){
 sfx=false;talk=()=>{};hotpot.timeSlots=()=>new Set()
 const check=(v,msg)=>{if(!v)throw Error(msg+' '+[area,level,index,job()?.a,$('hint').textContent].join(' / '))}
 function focused(i){
  const j=job(),expected=roster[i]
  // After the first five, a queued guest can legitimately displace the planned face.
  check(j?.id===i&&names[j.who]&&(i>=5||j.who===expected.who)&&j.a.join()===expected.a.join(),'Wrong focused order')
  check(new Set(jobs.map(q=>q.who)).size===jobs.length,'Duplicate face in queue')
  check($('name').textContent===names[j.who]&&$('numb').textContent.endsWith(String(i+1).padStart(2,'0')),'Wrong guest label')
  if(level)check(document.querySelector('.queue.chosen')?.id==='q'+i&&$('q'+i).title.includes(names[j.who]),'Wrong queue selection')
 }
 let delivered=0
 for(let s=0;s<areas.length;s++)for(let lv=0;lv<3;lv++){
  lang=(s+lv)%4;shift(s,lv,false)
  focused(0)
  if(lv){
   $('blind').click();$('translate').click()
   $('q1').click();focused(1)
   check(blind&&!translated&&!response&&!selected,'Previous guest state leaked')
   $('q0').click();focused(0)
  }
  for(let i=0;i<spec().total;i++){
   focused(i)
   const j=job()
   check(j.askNeeded===(i===2)&&$('need').hidden===(i!==2),'Wrong question slot')
   if(i===2){
    const initial=keys().join()
    $('need').click()
    check(j.asked&&j.beforeAsk.join()===initial&&keys()[0]===j.answer,'Missing reply')
    $('firstLine').click();check(keys().join()===initial,'Wrong first line')
    $('ask').click();check(keys().join()===j.original.join()&&keys().join()!==initial,'Missing complete order')
   }
   $('help').click()
   for(let n=0;n<48&&!j.sold;n++){
    if(j.work.finish){tick(j.work.finish-now+.01);continue}
    const target=document.querySelector('.cue')
    check(target&&!target.disabled&&target.getClientRects().length,'Missing action')
    target.click()
    if(target.id==='bell'&&j.revised&&!j.sold){
     check(i===4&&response?.[0]==='wait','Wrong revision slot')
     $('ask').click()
     check(!response&&keys().join()!==j.original.join(),'Original order after revision')
    }
   }
   check(j.sold&&!j.errors&&j.revised===(i===4),'Failed order')
   delivered++;tick(1.3)
  }
  check(finished&&wins===spec().total&&!lost,'Incomplete shift')
 }
 return delivered
}

// Hold the first two customers in line while newer ones leave first. Force both
// sixth and seventh arrivals to request a face that is still visible in the queue.
function queueRefills(){
 sfx=false;talk=()=>{}
 for(let s=0;s<areas.length;s++)for(const lv of [1,2]){
  shift(s,lv,false)
  const waiting=jobs.slice(0,2).map(j=>j.who)
  roster[5].who=waiting[0];roster[6].who=waiting[1]
  for(let id=jobs.length;id<=6;id++){
   if(jobs.length===spec().cap)jobs.at(-1).left=.01
   tick(spec().gap+.01)
   const incoming=jobs.at(-1),faces=jobs.map(j=>j.who)
   const cards=Array.from(document.querySelectorAll('#rail .queue'))
   const fail=why=>{throw Error(why+' '+[s,lv,id,faces].join(' / '))}
   if(incoming.id!==id||jobs.length!==spec().cap||!waiting.every((who,i)=>jobs[i].id===i&&jobs[i].who===who))fail('Unexpected refill')
   if(new Set(faces).size!==faces.length||new Set(cards.map(b=>b.title)).size!==faces.length||cards.length!==faces.length)fail('Duplicate queue portraits')
   if(id<5)continue
   if(!names[incoming.who]||incoming.who===waiting[id-5]||incoming.a.join()!==roster[id].a.join())fail('Failed guest substitution')
   $('q'+id).click()
   if(job()!==incoming||$('name').textContent!==names[incoming.who]||!$('q'+id).title.includes(names[incoming.who]))fail('Wrong substitute in focus')
   $('q0').click()
  }
 }
}

function storageFallback(){
 talk=()=>{};sfx=false
 for(let s=0;s<areas.length;s++)for(let lv=0;lv<3;lv++){
  shift(s,lv,false)
  for(let i=0;i<3;i++){
   const before=job(),blocks=window.blocks
   $('pause').click()
   Array.from($('sheet').querySelectorAll('button')).find(b=>b.textContent==='本班重来').click()
   const after=job()
   if(inDialog()||index!==0||area!==s||level!==lv||after.who===before.who||after.a.join()===before.a.join()||window.blocks===blocks)
    throw Error('Failed restart without storage '+[s,lv,i])
  }
 }
}

;(async()=>{
 const browser=await chromium.launch({channel:'chrome'})
 const errors=[]
 async function open(){
  const page=await browser.newPage({offline:true,viewport:{width:375,height:667},reducedMotion:'reduce'})
  page.on('pageerror',e=>errors.push(e.message))
  return page
 }
 try{
  const page=await open()
  for(const [i,desk] of desks.entries())await checkReload(page,'index.html','#'+desk,i)
  await checkReload(page,'潮汕话版.html','',6)
  await checkReload(page,'潮汕话版.html','#gongfu',8)
  await checkReload(page,'粤语版.html','',7)
  console.log('PASS actual reloads for all counters and Teochew/Cantonese editions')
  console.log('PASS shuffled menus and four-language coverage',await page.evaluate(sampleRosters))
  assert.equal(await page.evaluate(playShifts),189)
  console.log('PASS 189 live deliveries, focus, questions and revisions')
  await page.evaluate(queueRefills)
  console.log('PASS 36 forced portrait conflicts across both queue sizes')
  await page.close()
  const blocked=await open()
  await blocked.addInitScript(()=>{
   window.blocks=0
   Object.defineProperty(window,'localStorage',{get(){window.blocks++;throw new DOMException('Blocked','SecurityError')}})
  })
  await blocked.goto(game('index.html'))
  await blocked.waitForSelector('#app.ready')
  await blocked.evaluate(storageFallback)
  assert.deepEqual(errors,[])
  console.log('PASS 81 same-page restarts with blocked localStorage')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
