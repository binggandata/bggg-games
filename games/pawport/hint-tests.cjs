// Click the same golden controls the player sees. The order itself is never read by the solver.
const {chromium}=require(process.env.PLAYWRIGHT_PATH||'playwright')
const {join}=require('node:path')
const {pathToFileURL}=require('node:url')
;(async()=>{
 const b=await chromium.launch({channel:'chrome'})
 try{
  const page=await b.newPage({viewport:{width:320,height:568},offline:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{window.__fixedMenu=true})
  await page.goto(pathToFileURL(join(__dirname,'index.html')).href)
  await page.waitForSelector('#app.ready')
  console.log(await page.evaluate(()=>{
   talk=()=>{};sfx=false;hotpot.timeSlots=()=>new Set();
   const check=(v,why)=>{if(!v)throw Error(why+' '+[area,level,lang,index,$('hint').innerText,$('line').innerText,JSON.stringify(job()?.work)].join(' / '))}
   const click=id=>{const el=$(id);check(el&&!el.disabled&&!el.hidden&&el.getClientRects().length,'unavailable '+id);el.click()}
   const cue=()=>document.querySelector('.cue')?.id
   let delivered=0,n=0
   const guidedItems={6:new Set(),7:new Set(),8:new Set()}
   function followHints(j){
    if(!j.coach)click('help')
    for(let t=0;t<45&&!j.sold;t++){
     if(j.work.finish){tick(j.work.finish-now+.01);continue}
     const id=cue();check(id,'no hint')
     if(guidedItems[area]&&materials[area].includes(id)){
      const tab=tabFor(area,id),page=Math.floor(rackTabs[area][tab].items.indexOf(id)/4)
      check(tab===(j.rackTab??0)&&page===hotpotPage(j,tab),'hint points to another page')
      guidedItems[area].add(id)
     }
     click(id);n++;
     if(id==='bell'&&j.revised&&!j.sold){
      check(response[0]==='wait','missing correction')
      click('ask');check(!response&&j.keys.length>2&&phraseText(keys(),lang)!==phraseText(j.original,lang),'incomplete new order')
     }
    }
    check(j.sold&&!j.errors,'unsolved order')
   }
   for(let s=0;s<areas.length;s++)for(lang=0;lang<langs.length;lang++)for(let lv=0;lv<3;lv++){
    shift(s,lv,false)
    const total=spec().total
    for(let i=0;i<total;i++){
     const j=job();check(j?.id===i,'missing order')
     if(i===2){
      if(s===4){click('tab2');click('lotBlue');check(!selected&&!document.querySelector('.canDrop'),'invalid early color')}
      check(cue()==='ask'&&!$('need').hidden,'missing inline question')
      click('need');check(j.asked&&!selected&&$('need').hidden,'question failed')
      check($('firstLine')?.getClientRects().length&&$('replyLine')?.getClientRects().length,'missing replay buttons')
     }else check($('need').hidden,'unexpected question')
     followHints(j)
     tick(1.4);delivered++
    }
    check(finished&&!lost,'unexpected timeout')
   }
   // Random shifts may omit a drawer page. Feed every item through visible hints.
   for(const [s,shop,count] of [[6,hotpot,36],[7,yumcha,24],[8,gongfu,24]]){
    lang=s===7?2:3
    for(let r=0;r<shop.recipes.length;r++){
     shift(s,0,false)
     const recipe=shop.request(r)
     const j=Object.assign(makeJob(s,0,0,now),recipe,{original:recipe.keys,timeQuiz:false})
     jobs=[j];focusJob(0,false);followHints(j)
    }
    check(guidedItems[s].size===count&&materials[s].every(k=>guidedItems[s].has(k)),'incomplete rack coverage '+s)
   }
   for(let s=0;s<areas.length;s++)for(lang=0;lang<langs.length;lang++){
    shift(s,2,false);focusJob(2,false);
    for(const variant of ['question','answer','first','reply','full','revision']){
     if(variant==='answer')click('need')
     if(variant==='first')click('firstLine')
     if(variant==='reply')click('replyLine')
     if(variant==='full')click('ask')
     if(variant==='revision'){
      const j=makeJob(s,4,2,0);j.keys=updatedKeys(s,j,changeRequest(s,j.a)[0]);jobs=[j];focusJob(4,false)
     }
     translated=true;dialogue();
     check($('app').getBoundingClientRect().bottom<=innerHeight&&$('line').scrollWidth<=$('line').clientWidth+1,'layout '+variant)
    }
   }
   lang=2;shift(5,2,false);focusJob(2,false);movement('tomato',0);movement('tomato',0);movement('press',0);tick(1.1)
   click('price');movement('work',1);movement('basket',1);movement('work',3);handIn()
   check(!response&&$('ask').innerText==='追问'&&cue()==='ask','price masked required question')
   shift(1,0,false);movement('small',0);movement('press',0);tick(2.2);movement('lid',0);click('sugar')
   check(!selected&&!document.querySelector('.canDrop')&&$('hint').innerText.includes('盖'),'blocked cup')
   shift(2,0,false);movement('light',0);movement('press',0);tick(1.2);movement('work',1);movement('one',1);movement('bike',1)
   movement('work',0);check(job().work.parts.join()==='one,bike','lost ticket')
   movement('press',0);tick(1.2);check(!job().work.parts.length,'ticket not reset')
   click('undo');check(job().work.parts.join()==='one,bike','undo ticket')
   return 'PASS '+delivered+' shift orders and '+(hotpot.recipes.length+yumcha.recipes.length+gongfu.recipes.length)+' fixed recipes using '+n+' guided actions, plus 36 hotpot, 24 yumcha and 24 gongfu items, missing information, lid & reprinting regressions'
  }))
  if(errors.length)throw Error(errors.join(' / '))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
