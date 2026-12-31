const assert=require('node:assert/strict')
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
const url=pathToFileURL(join(__dirname,'index.html')).href
;(async()=>{
const b=await chromium.launch({channel:'chrome'})
try{
 const p=await b.newPage({viewport:{width:393,height:852},hasTouch:true})
 let errors=[]
 p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(3000)
 await p.addInitScript(()=>{
  window.__fixedMenu=true
  localStorage.setItem('pawport.voice','system');window.spoken=[];
  Object.defineProperty(speechSynthesis,'getVoices',{value:()=>[]})
  speechSynthesis.speak=u=>{spoken.push(u.text);u.onstart();u.onend()};speechSynthesis.cancel=()=>{}
 })
 await p.goto(url); await p.waitForSelector("#app.ready")
 // The random duration question has a dedicated test. Still run the actual cook timer.
 await p.evaluate(()=>{hotpot.timeSlots=()=>new Set()})
 const click=async(...arr)=>{for(const id of arr)await p.tap('#'+id)}
 const menu=async str=>p.locator('#sheet button').filter({hasText:str}).first().tap()
 const check=async fn=>assert.ok(await p.evaluate(fn),fn.toString())
 const checkBlind=()=>check(()=>{
  const visible=id=>$(id)?.getClientRects().length
  return blind&&!translated&&!visible('byChar')&&(visible('hear')||visible('firstLine')&&visible('replyLine'))
 })
 const drag=async (a,z)=>p.dragAndDrop('#'+a,'#'+z)
 const advance=async seconds=>p.evaluate(v=>tick(v),seconds)
 await check(()=>area===4&&lang===0&&langs.length===4&&areas.length===9&&document.querySelector('#rail .author').textContent==='@饼干哥哥 出品'&&document.querySelector('#rail .author img').naturalWidth>0)
 await checkBlind()
 await click('translate')
 await check(()=>blind&&translated&&$('gloss').textContent===phraseText(keys(),4)&&!$('line').textContent.includes(phrases.lotNumber[0]))
 await click('translate');await checkBlind()
 await click('area');await check(()=>document.querySelectorAll('.lessonGrid button').length===9);await menu('咖啡馆');await check(()=>area===1&&job().id===0)
 await click('area');await menu('车管所');await checkBlind()
 await click('blind','translate','lang');await menu('英语');await check(()=>lang===1&&spoken.at(-1).includes('plate number'))
 await checkBlind()
 await click('translate');await check(()=>blind&&translated&&$('gloss').textContent.includes('26'));await click('translate')
 const beforeReveal=await p.evaluate(()=>spoken.length)
 await click('blind');await check(()=>!blind&&$('line').textContent.includes('plate number'))
 await click('blind');await checkBlind()
 assert.equal(await p.evaluate(()=>spoken.length),beforeReveal,'Revealing or hiding the order must not speak')
 await p.locator('#hear,.ear').first().tap();await check(()=>spoken.at(-1)===phraseText(keys(),1)&&blind)
 await click('blind')
 await drag('p26','m1');await check(()=>!job().work.item)
 await drag('p26','m0');await click('m0');await check(()=>job().work.finish>0);await advance(1.5);
 await drag('m0','m1');await drag('blue','m1');await drag('m1','tray');await click('bell');await check(()=>job().errors===1&&!wins&&job().work.where===1)
 await drag('red','m1');await drag('m1','tray');await click('bell');await check(()=>wins===1);await advance(1.4);await check(()=>job().who===1)
 await checkBlind();await click('blind','translate','level');await menu('中级');await menu('开始新班');await check(()=>jobs.length===2)
 await checkBlind();await click('p26','m0','m0','blind','translate','q1');await check(()=>index===1&&!job().work.item);await checkBlind();await advance(2);
 await check(()=>$('q0').classList.contains('prepared')&&jobs[0].work.step===1);
 await click('q0','m1','red','m1','tray','bell');await check(()=>wins===1)
 await advance(16);await check(()=>jobs.length===2)
 await click('pause');let saved=await p.evaluate(()=>now);await advance(200);assert.equal(await p.evaluate(()=>now),saved);await menu('继续值班')
 await click('level');await menu('高级');await menu('开始新班');await advance(8);await check(()=>jobs.length===4);
 await advance(31);await check(()=>lost>=1&&index===1);
 await click('lang');await menu('粤语');await check(()=>lang===2&&$('hint').textContent.includes('粤语'))
 if(await p.evaluate(()=>blind))await click('blind')
 await check(()=>!!$('line').querySelector('i'))
 await p.evaluate(()=>{talk=()=>{};sfx=false;shift(1,0,false)})
 // Native touch event path through Pointer Events and pointer capture
 const touch=await p.context().newCDPSession(p)
 async function swipe(from,to){
  const pos=async sel=>{const z=await p.locator('#'+sel).boundingBox();return {x:z.x+z.width/2,y:z.y+z.height/2}}
  const a=await pos(from),d=await pos(to);
  const point=(type,pts)=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:pts})
  await point('touchStart',[a])
  for(let i=1;i<=5;i++)await point('touchMove',[{x:a.x+(d.x-a.x)*i/5,y:a.y+(d.y-a.y)*i/5}])
  await point('touchEnd',[])
 }
 await swipe('large','m1');await check(()=>job().work.item==='large'&&job().work.origin===1)
 await check(()=>!$('undo').getClientRects().length&&$('undo').disabled&&$('trash').getClientRects().length)
 await swipe('small','m0');await check(()=>job().work.item==='large'&&job().work.where===1)
 await swipe('m1','trash');await check(()=>!job().work.item&&!job().past.length&&job().id===0)

 // A mistake stays in the cup through covering, moving, returning and a rejected order.
 await click('small','m0','m0')
 await check(()=>job().work.finish>0&&discardDrink(job()).bad&&job().work.item==='small')
 await advance(2.2)
 for(let n=1;n<=4;n++){
   if(n%2)await swipe('sugar','m0');else await click('sugar','m0')
   assert.equal(await p.evaluate(()=>portions(job().work,'sugar')),n)
 }
 await check(()=>$('m0').textContent.includes('糖×4')&&!job().past.length)
 await click('lid','m0');await swipe('sugar','m0');await swipe('milk','m0')
 await check(()=>job().work.parts.join(' ')==='sugar sugar sugar sugar lid')
 await click('lid','m0','tab0');await swipe('large','m1');await swipe('m0','m1')
 await check(()=>job().work.item==='small'&&job().work.where===0&&job().work.parts.join(' ')==='sugar sugar sugar sugar')
 await swipe('m0','tray');await check(()=>atTray(job().work)&&$('tray').textContent.includes('糖×4'))
 await click('tray');await check(()=>job().work.where===0&&portions(job().work,'sugar')===4&&!job().past.length)
 await click('tray','bell')
 await check(()=>!wins&&job().errors===1&&job().work.where===0&&portions(job().work,'sugar')===4&&$('hint').textContent.includes('垃圾桶'))
 await click('trash');await check(()=>job().id===0&&job().errors===1&&!job().work.item&&!job().past.length)
 await swipe('small','m0');await click('m0');await advance(2.2);await swipe('m0','tray');await click('bell');await check(()=>wins===1)
 await check(()=>job().sold&&discardDrink(job()).bad&&job().work.item==='small')
 await advance(1.4)
 await click('small','m1','m1');await advance(2.2);await click('tray','bell')
 await check(()=>job().id===1&&job().errors===1&&job().work.where===1&&feedback(1,job())[1]==='sugar')
 await click('sugar','m1','tray','bell');await check(()=>wins===2)
 await p.evaluate(()=>shift(1,1,false))
 await click('small','m0','m0','q1','large','m1');await advance(2.2)
 await click('q0','milk','m0','milk','m0','ice','m0','ice','m0','tray')
 await check(()=>atTray(job().work)&&portions(job().work,'milk')===2&&portions(job().work,'ice')===2)
 await swipe('tray','trash');await check(()=>!job().work.item&&!job().work.parts.length&&!job().past.length)
 await click('q1');await check(()=>job().work.item==='large'&&job().work.where===1)
 console.log('PASS additive ingredients, lid, tray, rejection, remake and per-customer disposal')

 // Use the actual mobile tabs and controls. Each queued customer retains a separate page.
 await p.evaluate(()=>shift(2,2,false))
 const rackItems=()=>p.locator('.supply:visible').evaluateAll(buttons=>buttons.map(b=>b.id))
 const checkTab=async n=>assert.deepEqual(await rackItems(),await p.evaluate(i=>{
  const items=rackTabs[area][i].items
  if(area<6)return items
  const page=hotpotPage(job(),i),cards=items.slice(page*4,page*4+4),total=area===6?3:2
  if(items.length!==total*4||cards.length!==4||$('rackPage').textContent!==(page+1)+'/'+total||
     $('rackPrev').disabled!==(page===0)||$('rackNext').disabled!==(page===total-1))throw Error('Invalid shelf '+area+' tab '+i+' page '+page)
  return cards
 },n))
 await checkTab(0);await check(()=>!$('trash').getClientRects().length&&$('undo').getClientRects().length)
 await click('light','m0','undo');await check(()=>!job().work.item)
 await click('q2','ask','ask');await check(()=>job().asked&&job().a.join(' ')==='isle t2 one bike')
 await swipe('isle','m0');await click('m0');await advance(1.2)
 await click('m0');await advance(1.2);await check(()=>job().work.count===2)
 await swipe('m0','m1');await checkTab(1)
 await click('tab2');await checkTab(2);await swipe('bike','m1')
 await check(()=>job().work.where===1&&!job().work.parts.length)
 await click('tab1','one','m1');await checkTab(1)
 await click('tab2','q0');await checkTab(0)
 await click('tab1','q2');await checkTab(2)
 await check(()=>job().work.parts.join(' ')==='one'&&job().work.count===2)
 await click('tray','bell');await check(()=>!wins&&job().errors===1&&job().work.where===1)
 await click('tab2');await swipe('bike','m1');await click('pet','m1')
 await check(()=>job().work.parts.join(' ')==='one bike pet')
 await click('pet','m1','tab1','round','m1');await check(()=>job().work.parts.join(' ')==='round bike')
 await swipe('one','m1');await swipe('m1','tray');await click('bell');await check(()=>wins===1&&job().sold)
 await click('q0');await checkTab(1);await click('tab0');await checkTab(0)
 await click('park','m0')
 for(let n=1;n<=3;n++){
   await click('m0');await advance(1.2)
   assert.equal(await p.evaluate(()=>job().work.count),n)
 }
 await swipe('m0','m1');await checkTab(1)
 await check(()=>job().work.item==='park'&&job().work.count===3&&job().work.where===1)
 console.log('PASS touch tabs, switching customers, add-ons, ticket changes and three copies')
 console.log('PASS drag, touch, stamp correction, switch desks, expiry and pause')
 // A new item from each desk requires a cross-tab interaction.
 await p.evaluate(()=>shift(0,2,false))
 await click('q2','ask','ask');await swipe('p82','m0');await click('m0');await advance(1.5)
 await swipe('m0','m1');await checkTab(1);await click('tab2');await swipe('copyDoc','m1')
 await check(()=>!job().work.parts.length)
 await click('tab1','green','m1','tray','bell');await checkTab(2)
 await check(()=>job().errors===1&&job().work.parts.join()==='green')
 await swipe('copyDoc','m1');await click('tab1','purple','m1')
 await check(()=>job().work.parts.join()==='purple,copyDoc')
 await click('green','m1','tray','bell');await check(()=>wins===1&&job().sold)
 await p.evaluate(()=>shift(1,2,false))
 await click('q2','ask','ask','medium','m1','m1');await checkTab(1)
 await click('tab2','q0');await checkTab(0);await advance(2.2);await click('q2');await checkTab(2)
 await swipe('honey','m1');await click('lemon','m1','tab1','lid','m1','tab2')
 await swipe('mint','m1');await check(()=>job().work.parts.join()==='honey,lemon,lid')
 await click('tab1','lid','m1','tray','bell');await check(()=>wins===1)
 await click('q0','small','m0','m0');await advance(2.2);await click('oat','m0','tab2','cocoa','m0','tray','bell')
 await check(()=>!job().sold&&job().errors===1&&job().work.parts.join()==='oat,cocoa')
 await click('trash');await checkTab(0)
 await p.evaluate(()=>shift(3,2,false))
 await click('q1','tab1','hat','m1');await checkTab(2);await click('q2','ask','ask')
 await swipe('camera','m2');await checkTab(2);await click('m2');await advance(1);await click('tray','bell')
 await check(()=>job().errors===1&&job().work.step&&job().work.where===2)
 await swipe('fragile','m2');await check(()=>!job().work.step&&job().work.parts[0]==='fragile')
 await click('strap','m2','waterproof','m2');await check(()=>job().work.parts.join()==='fragile,strap')
 await click('strap','m2','m2');await advance(1);await click('tray','bell');await check(()=>wins===1&&job().sold)
 await click('q1');await checkTab(2);await check(()=>job().work.item==='hat'&&!job().work.parts.length)
 console.log('PASS stamp attachments, flavoured drinks, clothing, reopening and protection')
 await p.evaluate(()=>{lang=0;shift(4,0,false)})
 const keyTap=async(x,y)=>{
   const r=await p.locator('#work').boundingBox()
   await p.touchscreen.tap(r.x+x*r.width/240,r.y+y*r.height/144)
 }
 await keyTap(52,110);await keyTap(70,83)
 await check(()=>job().work.parts.join()==='digit0,digit3,lotRed,lotOne')
 await keyTap(70,110);await check(()=>job().work.parts[0]==='digit0'&&job().work.parts.length===3)
 await keyTap(88,110);await checkTab(2);await click('m1');await advance(1.2);await swipe('m1','tray');await click('bell')
 await check(()=>job().errors===1&&job().work.where===0&&!job().work.step)
 await keyTap(70,110);await swipe('digit3','m0');await swipe('m0','m1');await checkTab(2)
 await click('m1');await advance(1.1);await click('tray','bell');await check(()=>wins===1)
 await p.evaluate(()=>{lang=2;shift(5,0,false)})
 await swipe('apple','m0');await click('apple','m0','m0');await advance(1.1)
 await click('price');await check(()=>document.querySelectorAll('.amount').length===3&&!$('price').textContent.includes('$'))
 await p.locator('.amount',{hasText:'$4'}).tap()
 if(await p.evaluate(()=>blind))await click('blind')
 await check(()=>job().priceSolved&&$('line').innerText.includes('四蚊')&&job().work.count===2)
 await click('ask');await swipe('m0','m1');await checkTab(2);await swipe('paperBag','m1');await click('tray','bell')
 await check(()=>job().errors===1&&!wins)
 await click('undo');await check(()=>job().work.count===1&&!job().work.step&&$('price').hidden)
 await click('m0');await advance(1.1);await checkBlind();await click('price')
 await p.locator('.amount',{hasText:'$3'}).tap()
 await check(()=>!job().priceSolved&&job().work.count===1&&!!document.querySelector('.amount:disabled'))
 await p.locator('.amount',{hasText:'$2'}).tap()
 await click('ask','m1','paperBag','m1','tray','bell')
 await check(()=>wins===1&&job().sold)
 console.log('PASS credit, number keypad, backspace, reprinting, weighing, blind price quiz and undo')
 // Check the wrong sauce before delivery. The rejection dialogue has its own test.
 await p.evaluate(()=>shift(6,0,false))
 await click('lang');await menu('潮汕话')
 await checkBlind();await click('translate')
 await check(()=>blind&&translated&&$('gloss').textContent===phraseText(keys(),4)&&!$('byChar').getClientRects().length)
 await click('translate','blind');await check(()=>!blind&&$('byChar').getClientRects().length>0)
 await check(()=>lang===3&&$('line').textContent.includes(phrases.hotpotWant[5])&&$('line').querySelector('button i')?.textContent===phrases.hotpotWant[6])
 await p.locator('#line button').first().tap();await check(()=>$('gloss').textContent===phrases.hotpotWant[4])
 await click('translate');await check(()=>$('gloss').textContent===phraseText(keys(),4));await click('translate')
 await checkTab(0);await check(()=>$('undo').hidden&&!$('trash').hidden&&$('trash').disabled)
 // All three drawers remember their own page when switching categories.
 for(let t=0;t<3;t++){
  await click('tab'+t);await checkTab(t)
  for(let page=1;page<=2;page++){
   await click('rackNext');await checkTab(t)
   assert.equal(await p.evaluate(i=>hotpotPage(job(),i),t),page)
  }
 }
 for(let t=2;t>=0;t--){
  await click('tab'+t);await checkTab(t)
  assert.equal(await p.evaluate(i=>hotpotPage(job(),i),t),2)
  await click('rackPrev','rackPrev');await checkTab(t)
  assert.equal(await p.evaluate(i=>hotpotPage(job(),i),t),0)
 }
 await swipe('diaolong','m0');await checkTab(1)
 await swipe('m0','m1');await check(()=>job().work.where===0&&!job().work.step)
 await click('m0');await check(()=>job().work.finish>0&&$('trash').disabled);await advance(5.1)
 await swipe('m0','m1');await checkTab(2);await swipe('puning','m1')
 await check(()=>!wins&&job().work.where===1&&feedback(6,job())[1]==='puning')
 await swipe('m1','trash');await checkTab(0)
 await check(()=>!job().work.item&&!job().work.parts.length&&!job().past.length&&job().errors===0)
 await click('diaolong','m0','m0');await advance(5.1);await click('m0','shacha','m1')
 await swipe('m1','tray');await click('bell');await check(()=>wins===1&&job().sold);await advance(1.3)
 await click('beefBall','m0','m0');await advance(5.1);await click('m1','shacha','m1','tab1')
 await swipe('lettuce','m0')
 await check(()=>hotpot.inPot(job().work).join()==='lettuce'&&hotpot.plated(job().work).join()==='beefBall'&&hotpot.sauces(job().work).join()==='shacha'&&!ready(6,job().work))
 await click('m0');await advance(5.1);await swipe('m0','m1')
 await check(()=>ready(6,job().work)&&job().work.count===2&&hotpot.inPot(job().work).length===0)
 await click('tray','bell');await check(()=>wins===2&&job().sold);await advance(1.3)
 await check(()=>index===2&&!keys().includes('puning'));await checkBlind()
 await click('blind','translate','ask');await checkBlind()
 await check(()=>$('firstLine').getClientRects().length&&$('replyLine').getClientRects().length)
 await click('blind');await check(()=>!blind&&$('byChar').getClientRects().length>0)
 await check(()=>job().asked&&keys()[0]==='puning'&&$('line').textContent.includes(phrases.puning[5])&&$('line').textContent.includes(phrases.puning[6]))
 await click('translate','ask');await checkBlind();await check(()=>keys().includes('chiren')&&keys().includes('puning'))
 console.log('PASS Teochew script and pronunciation, hotpot disposal, second batch and sauce question')
 for(const file of ['lottery-solve.js','market-solve.js','hotpot-solve.js'])await p.addScriptTag({path:join(__dirname,'src',file)})
 await p.evaluate(()=>{
   for(let s=0;s<areas.length;s++)for(lang=0;lang<langs.length;lang++){
    shift(s,1,false);const line=$('line').innerText,prior=now;
    listeningPractice();
    for(let i=0;i<5;i++){
     const answers=document.querySelectorAll('.compare'),button=document.querySelector('.continueDrill')
     if(answers.length!==2||!button.hidden||answers[0].innerText===answers[1].innerText)throw Error('Missing question')
     answers[0].click();answers[1].click();tick(2)
     if(button.hidden||!$('sheet').querySelector('.compare.main')||!answers[1].querySelector('small'))throw Error('Missing comparison')
     button.click()
    }
    if(!$('sheet').innerText.includes('首次听对'))throw Error('No results')
    dismiss()
    if(now!==prior||line!==$('line').innerText)throw Error('Practice changed live orders')
   }
   lang=0;shift(4,0,false)
 })
 console.log('PASS 180 quick listening questions, comparisons, results and frozen queue')
 let totals=await p.evaluate(()=>{
   let tested=0;const used=materials.map(()=>new Set());
   const ok=(v,why)=>{if(!v)throw Error([why,area,lang,level,index,JSON.stringify(job()),$('line').innerText,$('hint').innerText].join(' | '))};
   const press=(src,d)=>movement(src,d)
   function solveTea(j,move,tick){
    const [tea,...dishes]=j.a
    if(!j.work.item){
     move(tea,0);move('press',0)
     ok(j.work.finish>now,'missing infusion')
     tick(j.work.finish-now+.01);move('work',1)
     if(area===8){
      for(let n=1;n<=3;n++){
       ok(gongfu.canPour(j.work),'cannot pour cup '+n)
       move('press',1);ok(j.work.pour===n,'cup count '+n)
      }
      ok(gongfu.progress(j.work)===1&&!gongfu.canPour(j.work),'three cups complete')
     }
    }
    // A revision adds just the missing portion to the already prepared tea.
    for(const dish of dishes.slice(j.work.parts.length))move(dish,1)
    ok(j.work.item===tea&&j.work.parts.join()===dishes.join(),'tea or dim sum quantity')
    move('work',3)
   }
   for(let s=0;s<areas.length;s++)for(lang=0;lang<langs.length;lang++)for(let lv=0;lv<levels.length;lv++){
    shift(s,lv,false);
    const n=spec().total;
    for(let i=0;i<n;i++){
     let j=job();ok(j&&j.id===i,'not at order');
     ok(!/undefined| ,|, ,/.test(phraseText(keys(),lang)),'bad script')
     ok(blind&&!translated&&$('byChar').hidden&&$('hear')?.getClientRects().length,'new customer must start in listening mode')
     $('blind').click()
     ok(!blind&&$('byChar').hidden===(lang!==3),'source text or by-character control')
     if(lang===2)ok($('line').querySelectorAll('i').length>0,'jyutping');
     if(lang===3){
      const phraseKeys=words(keys(),lang).filter(k=>k!==','&&k!=='.')
      const chunks=[...$('line').querySelectorAll('button')]
      ok(chunks.length===phraseKeys.length&&chunks.every((el,n)=>{
       const p=phrases[phraseKeys[n]];
       return p[5]&&p[6]&&el.textContent.includes(p[5])&&el.querySelector('i')?.textContent===p[6]
      }),'Teochew text or pronunciation')
     }
     if(i===2){
      ok(!visibleKeys(j,area).includes(j.answer),'ask hidden')
      $('translate').click();ask();ok(j.asked&&blind&&!translated&&$('byChar').hidden,'ask in listening mode')
      $('blind').click();ask();ok(blind&&!translated&&$('byChar').hidden,'original order in listening mode')
     }
     for(const key of j.a)used[s].add(key)
     if(practice[s]){
      const solve=({4:solveLottery,5:solveMarket,6:solveHotpot,7:solveTea,8:solveTea})[s]
      const initial=j.a.slice()
      solve(j,press,tick);handIn()
      if(i===4){
       ok(j.revised&&!j.sold,'revision')
       if(s===6)ok(j.a.join()!==initial.join()&&j.keys.join()===hotpot.keys(j.a).join()&&j.work.where===1,'hotpot revision')
       if(s===7)ok(j.a.join()===[...initial,'ycTart'].join()&&j.keys.join()===yumcha.keys(j.a).join()&&j.work.where===1,'yumcha revision')
       if(s===8)ok(j.a.join()===[...initial,'gfPeanut'].join()&&j.keys.join()===gongfu.keys(j.a).join()&&j.work.where===1&&j.work.pour===3,'gongfu revision')
       solve(j,press,tick);handIn()
      }
      ok(j.sold,'practice payment');tested++;tick(1.3);continue
     }
     const [x,y,z,...extras]=j.a,base=s===1?+(y==='tea'):s===3?+y[1]-1:0;
     press(x,base);
     if(s===3)for(const k of j.a.slice(2))press(k,base);
     press('press',base);tick(2.2);
     if(s===2)for(let copy=1;copy<+y[1];copy++){press('press',0);tick(1.2)}
     if(s===0||s===2){press('work',1);press(s===0?y:z,1)}
     if(s===2)for(const k of extras)press(k,1)
     if(s===0)for(const k of j.a.slice(2))press(k,1)
     if(s===1)for(let k of j.a.slice(2)){
      if(k==='double'||k==='triple'){for(let n=0;n<(k==='triple'?3:2);n++)press('sugar',base)}
      else if(!['hot','plain'].includes(k))press(k,base)
     }
     press('work',3);handIn()
     if(i===4){
      ok(j.revised&&!j.sold,'revision');
      if(s===0)press(j.a[1],1);
      if(s===1)press('lid',base);
      if(s===2)press(j.a[2],1);
      if(s===3){const d=+j.a[1][1]-1;press('work',d);press('press',d);tick(1.1)}
      press('work',3);handIn()
     }
     ok(j.sold,'payment');tested++;tick(1.3);
    }
    ok(finished&&wins===n&&!lost,'complete')
   }
   // Menu draws after the first three guests vary. Also serve every recipe deliberately.
   let recipesTested=0
   for(const [s,shop,solve] of [[6,hotpot,solveHotpot],[7,yumcha,solveTea],[8,gongfu,solveTea]]){
    for(lang=0;lang<langs.length;lang++)for(let r=0;r<shop.recipes.length;r++){
     shift(s,0,false)
     const recipe=shop.request(r)
     const j=Object.assign(makeJob(s,0,0,now),recipe,{original:recipe.keys,timeQuiz:false})
     jobs=[j];focusJob(0,false)
     ok(j.a.join()===shop.recipes[r].join(),'wrong recipe '+r)
     for(const key of j.a)used[s].add(key)
     solve(j,press,tick);handIn()
     ok(j.sold&&wins===1&&!j.errors,'menu item '+r)
     recipesTested++
    }
   }
   for(let s=0;s<areas.length;s++)for(const key of materials[s]){
    ok(used[s].has(key),'unused item '+key);
    ok(phrases[key]?.every(Boolean)&&phrases[key].length===7,'missing translation '+key)
   }
   lang=0;shift(0,0,false);return {tested,recipesTested,recipeCount:hotpot.recipes.length+yumcha.recipes.length+gongfu.recipes.length}
 })
 assert.equal(totals.tested,756)
 assert.equal(totals.recipesTested,totals.recipeCount*4)
 console.log('PASS',totals.tested,'deliveries across 108 settings and',totals.recipesTested,'fixed restaurant recipe checks')
 for(const [width,height] of [[320,568],[375,667],[390,844],[430,932],[1280,720],[1440,900]]){
   await p.setViewportSize({width,height})
   let res=await p.evaluate(()=>{
    let mx=0,mw=0,over=0,subject;
    for(let s=0;s<areas.length;s++)for(lang=0;lang<langs.length;lang++){
     shift(s,2,false);
     const shop=s>=6?practice[s]:null,size=shop?shop.recipes.length:levels[2].total
     for(let i=0;i<size;i++)for(const hidden of [true,false]){
      const j=makeJob(s,shop?0:i,2,now)
      if(shop)Object.assign(j,shop.request(i),{timeQuiz:false})
      jobs=[j];index=j.id;j.asked=true;blind=hidden;translated=true;dialogue();
      let h=$('app').getBoundingClientRect().bottom;
      if(h>mx){subject=[s,lang,i,hidden];mx=h}
      over=Math.max(over,$('line').scrollWidth-$('line').clientWidth)
      mw=Math.max(mw,document.body.scrollWidth)
     }
    }
    lang=0;shift(0,0,false);return {mx,mw,over,subject}
   })
   console.log(width,height,res);assert(res.mw<=width&&res.over<2&&res.mx<=height)
 }
 await p.goto(url+'#ferry')
 await p.waitForSelector('#tab0')
 await check(()=>area===2&&$('tab0').getAttribute('aria-selected')==='true')
 await p.focus('#tab0');await p.keyboard.press('ArrowRight')
 await check(()=>document.activeElement.id==='tab1'&&$('tab1').getAttribute('aria-selected')==='true')
 await p.goto(url+'#hotpot')
 await p.waitForFunction(()=>area===6&&!!document.getElementById('diaolong'))
 await check(()=>job().id===0&&$('tab0').getAttribute('aria-selected')==='true'&&!$('trash').hidden)
 for(const [id,hash] of [[7,'yumcha'],[8,'gongfu']]){
  await p.goto(url+'#'+hash)
  await p.waitForFunction(s=>area===s&&!!$('rackPage'),id)
  await check(()=>job().id===0&&$('undo').hidden&&!$('trash').hidden&&$('trash').disabled)
  for(let tab=0;tab<3;tab++){
   await click('tab'+tab);await checkTab(tab)
   await click('rackNext');await checkTab(tab)
   await click('rackPrev');await checkTab(tab)
  }
 }
 await p.goto(url+'#cafe')
 await p.waitForFunction(()=>area===1&&!$('trash').hidden)
 await check(()=>area===1&&$('trash').disabled)
 await p.evaluate(()=>{movement('small',0);movement('press',0);tick(2.2);for(let i=0;i<30;i++)movement('sugar',0)})
 await check(()=>portions(job().work,'sugar')===30&&$('sugar').innerText.includes('×30')&&$('undo').disabled)
 await click('trash');await check(()=>!job().work.item)
 console.log('PASS direct desk links, keyboard tabs and 30 consecutive sugar additions')
 assert.deepEqual(errors,[])
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
