const $=id=>document.getElementById(id),make=(tag,cls='',html='')=>{const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e};
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let area=0,lang=0,level=0,now=0,jobs=[],next=0,arrival=0,index=0,wins=0,lost=0,coins=0,combo=0,record=[],seen=new Set(),errors=new Set(),trades=0;
let response=null,blind=true,jyut=true,translated=false,speaking=false,selected=null,note=null,noteEnd=0,finished=false,sfx=true;
let hand=null,ghost=null,prev=null;
const authorMark=()=>make('span','author','<img alt="" src="'+creator+'">@饼干哥哥 出品');
const shortLanguage=()=>['西语','英语','粤语','潮汕话'][lang];
let pengIm=true;
const annotated=()=>lang===2?jyut:lang===3&&pengIm;
const disposable=()=>area===1||pagedDesk();
const job=()=>jobs.find(j=>j.id===index);
const spec=()=>levels[level],inDialog=()=>$('modal').open;
let ctx;
function ding(type='tap'){
 if(!sfx||!window.AudioContext)return;
 try{
  ctx??=new AudioContext();if(ctx.state==='suspended')ctx.resume();
  const tunes={tap:[475],error:[250,160],bell:[780,1220,1560],click:[350,480],done:[600,855],press:[214,263,285]};
  tunes[type].forEach((freq,n)=>{
   const osc=ctx.createOscillator(),g=ctx.createGain(),a=ctx.currentTime+.069*n;
   osc.type=type==='bell'?'sine':'triangle';osc.frequency.value=freq;
   g.gain.setValueAtTime(.0001,a);g.gain.exponentialRampToValueAtTime(.03,a+.008);g.gain.exponentialRampToValueAtTime(.0001,a+(type==='bell'?.54:.12));
   osc.connect(g);g.connect(ctx.destination);osc.start(a);osc.stop(a+.58)
  })
 }catch{}
}
const keys=()=>response||(job()?.sold?[job().praise]:visibleKeys(job(),area));
const firstPlaying=j=>!!j.beforeAsk&&response===j.beforeAsk;
const replyPlaying=j=>response?.length===1&&response[0]===j.answer&&!firstPlaying(j);
function reviewLine(first){
 const j=job();
 if(!j?.beforeAsk||j.sold||$('review').hidden)return;
 const same=first?firstPlaying(j):replyPlaying(j);
 if(!same){newLine(first?j.beforeAsk:[j.answer]);dialogue()}
 replay()
}
// An explicit reveal belongs only to this one utterance.
function newLine(line=null){
 response=line;blind=true;translated=false
}
const complaining=()=>complaintKeys.has(response?.[0]);
const apologizing=()=>response?.[0]==='sorry';
function apologize(){
 if(!job()||job().sold||!complaining())return;
 newLine(['sorry']);seen.add('sorry');
 notify('点「原单」重听要求，或直接动手改正。','ok',5);
 dialogue();render();replay()
}
function replay(speed=.91){
 if(!job())return;
 const line=phraseText(keys(),lang);
 talk(line,speed)
}
function dialogue(){
 if(!job())return;
 const j=job(),ln=$('line');
 const angry=complaining(),mine=apologizing();
 $('hero').classList.toggle('complaint',angry);
 $('apology').hidden=!angry;
 $('name').textContent=mine?'我 · 道歉':names[j.who];$('numb').textContent='№ '+String(j.id+1).padStart(2,'0');
 const first=firstPlaying(j),reply=replyPlaying(j);
 const review=j.beforeAsk&&!j.sold&&(!response||first||reply);
 $('review').hidden=!review;
 $('review').classList.toggle('split',!!(review&&blind&&(first||reply)));
 $('firstLine').setAttribute('aria-pressed',String(first));
 $('replyLine').setAttribute('aria-pressed',String(reply));
 $('animal').setAttribute('aria-label',j.sold?'重听顾客好评':mine?'重听道歉':angry?'重听顾客的抱怨':reply?'播放补充回答':'重听顾客的要求');
 $('translate').classList.toggle('on',translated);$('translate').setAttribute('aria-pressed',String(translated));
 $('blind').classList.toggle('on',!blind);$('blind').textContent=blind?'显示原文':'收起原文';
 $('blind').setAttribute('aria-expanded',String(!blind));
 $('need').hidden=!needsQuestion(j)||!!priceOpen();
 $('need').textContent='还缺'+missingDetail[area]+'，点这里追问 ›';
 $('ask').classList.toggle('on',needsQuestion(j)||!!response);
 $('ask').textContent=j.sold?'好评':first||reply?'听整单':response?'原单':review?'再问':'追问';
 $('gloss').textContent=translated?phraseText(keys(),4):'';
 $('byChar').hidden=lang!==3||blind||priceOpen();
 ln.className=isDialect(lang)?'yue':'';ln.lang=['es','en','yue-Hant','nan-Hans'][lang];ln.replaceChildren();
 ln.hidden=!!(review&&blind&&(first||reply));
 if(ln.hidden)return;
 if(priceOpen()&&!j.priceSolved&&blind&&!translated){
  priceQuestion(ln,j);return
 }
 if(blind){
  const caption=angry?(j.errors>1?'顾客发火了':'顾客不满意'):mine?'听我道歉':j.sold?(j.errors?'顾客满意了':'听顾客好评'):response?.[0]==='wait'?'顾客改口了':priceOpen()?'重听价格':review?'听完整订单':response?'听顾客回答':'听顾客说话';
  const b=make('button','ear','<span class="voiceWave" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></span>'+caption);
  b.id='hear';b.lang='zh-CN';b.onclick=()=>replay();ln.append(b);return
 }
 const list=words(keys(),lang);
 const length=phraseText(keys(),lang).length;
 if(annotated()&&length>15)ln.classList.add('longTeo');
 if(area>=7&&!isDialect(lang)&&length>75)ln.classList.add('longOrder');
 list.forEach((key,i)=>{
  if(key===','||key==='.'){if(!isDialect(lang))ln.append(key);return}
  if(i&&!isDialect(lang))ln.append(' ');
  const data=phrases[key],text=localized(data,lang);
  const end=isDialect(lang)&&i===list.length-1&&!/[!！?？]$/.test(text)?'。':'';
  const b=make('button','',text+end+(annotated()?'<i>'+pronunciation(data,lang)+'</i>':''));
  b.onclick=()=>{
   seen.add(key);translated=false;$('translate').classList.remove('on');$('translate').setAttribute('aria-pressed','false');
   ln.querySelectorAll('button').forEach(a=>a.classList.remove('mark'));b.classList.add('mark');
   $('gloss').textContent=data[4];talk(localized(data,lang),.78)
  };
  ln.append(b)
 });
 if(!isDialect(lang)&&!/[!！?？]$/.test(localized(phrases[list.at(-1)],lang)))ln.append('.')
}
function ask(){
 const j=job();if(!j)return;
 if(j.sold){showPraise();return}
 selected=null;note=null;highlight(null);
 if(response){newLine();dialogue();render();replay();return}
 const question=qa[area];
 const answer=j.answer;
 // Capture what actually played before asked=true fills the missing detail.
 j.beforeAsk??=visibleKeys(j,area).slice();
 j.asked=true;newLine([answer]);
 if(area===4&&!j.work.item)j.rackTab=0;
 dialogue();render();
 notify('点「重听原话」听第一句，点「听整单」听完整要求。','ok',6);
 talk(localized(question,lang),.9,()=>talk(localized(phrases[answer],lang)))
}
let roster=[],timeSlots=new Set();
function createJob(){
 if(next>=spec().total||jobs.length>=spec().cap)return;
 const id=next++,j=makeJob(area,id,level,now);
 if(roster[id]){
  Object.assign(j,roster[id]);
  // Serving the queue out of order must not put the same face at two counters.
  if(jobs.some(q=>q.who===j.who)){
   const free=names.map((_,i)=>i).filter(i=>!jobs.some(q=>q.who===i));
   j.who=free[Math.floor(Math.random()*free.length)]
  }
 }
 if(area===6)j.timeQuiz=timeSlots.has(id);
 jobs.push(j);arrival=now+spec().gap
}
function shift(s,lv,voice=true){
 stopVoice();dismiss();clearHand();area=s;level=lv;
 roster=window.__fixedMenu?[]:nextRoster(area,level,spec().total);
 if(area===6)timeSlots=hotpot.timeSlots(spec().total);
 now=0;next=0;index=0;coins=wins=lost=combo=0;record=[];seen.clear();errors.clear();jobs=[];finished=false;
 for(let i=0;i<[1,2,3][level];i++)createJob();
 document.body.style.setProperty('--focus',(s>=6?50:s%2?100:0)+'% '+(s===2||s===3?100:0)+'%');
 document.body.style.setProperty('--city','url('+(s===8?atlas.gfBG:s===7?atlas.teaBG:s===6?atlas.hotpot:s>=4?atlas.street:atlas.places)+')');
 $('app').dataset.desk=s;
 $('area').querySelector('span').textContent=areas[area][0];$('level').textContent=spec().name;$('lang').textContent=shortLanguage();
 $('machines').replaceChildren();
 $('undo').hidden=disposable();$('trash').hidden=!disposable();
 $('trash').setAttribute('aria-label',pagedDesk()?'垃圾桶，丢弃当前餐品':'垃圾桶，丢弃当前杯');
 $('trash').title=pagedDesk()?'点按或拖入餐品，丢弃整份重做':'点按或拖入杯子，丢弃后不能撤回';
 setupRack();
 devices[area].forEach((dev,i)=>{
  const b=make('button','machine drop','<span></span>');b.id='m'+i;b.dataset.d=i;
  const bounds=[[0,48,100],[0,64,100],[0,48,100],[0,35,66,100],[0,49,100],[0,45,100],[0,50,100],[0,42,100],[0,43,100]][area];
  b.style.left=bounds[i]+.5+'%';b.style.width=(bounds[i+1]-bounds[i]-1)+'%';
  b.setAttribute('aria-label',dev);$('machines').append(b);
  handle(b,()=>job()?.work.where===i?'work':null,e=>tapStation(i,e))
 });
 focusJob(0,voice);
}
function focusJob(id,voice=true){
 if(!jobs.some(j=>j.id===id))return;
 index=id;selected=null;note=null;newLine();job().coach=false;stopVoice();clearHand();render();dialogue();
 if(voice)replay();
}
function queue(){
 const rail=$('rail');rail.replaceChildren();
 rail.append(make('div','orderNo','<small>'+(level?'叫号':'今日')+'</small>'+(Math.min(spec().total,wins+lost+1))+'/'+spec().total));
 if(level===0){
  const dots=make('div','dots');
  for(let i=0;i<5;i++)dots.append(make('i',i<wins?'pass':i===wins?'current':''));
  rail.append(dots,authorMark());
  if(pagedDesk()){const food=make('button','menuLink',menuNames[area]);food.onclick=()=>foodMenu();rail.append(food)}
  let b=make('button','memo','值班手册');b.onclick=notebook;rail.append(b)
 }else{
  for(const q of jobs){
   let b=make('button','queue'+(q.id===index?' chosen':''),'<canvas width="112" height="112"></canvas><span class="time"><span></span><i><b></b></i></span>');
   badge(b.firstChild,q.who);b.id='q'+q.id;b.title=names[q.who]+' · 点击接待';b.setAttribute('aria-label','切换到'+names[q.who]);
   b.onclick=()=>{if(!hand)focusJob(q.id)};rail.append(b)
  }
  bars()
 }
}
function bars(){
 if(!level)return;
 for(const q of jobs){
  const b=$('q'+q.id);if(!b)continue;
  b.querySelector('.time span').textContent=q.sold?'✓':Math.ceil(q.left)+'s';
  b.querySelector('i b').style.width=Math.max(0,100*q.left/q.life)+'%';
  b.classList.toggle('urgent',q.left<12);b.classList.toggle('busy',!!q.work.finish);
  b.classList.toggle('prepared',!q.sold&&!q.work.finish&&!!q.work.step);
  b.dataset.state=q.work.finish?'…':q.work.step?'✓':'';
 }
}
function notify(msg,kind='',seconds=4){
 note={msg,kind};noteEnd=now+seconds;updateTip()
}
function updateTip(){
 const j=job();if(!j)return;
 if(note&&noteEnd<=now)note=null;
 refreshTip(j)
}
function render(){
 const j=job();if(!j)return;
 $('score').querySelector('span').textContent=coins;
 queue();
 const w=j.work;
 $('price').hidden=area!==5||!w.step||!!w.finish||!!j.sold;
 if(!$('price').hidden)$('price').textContent=blind||!j.priceSolved?'听价格':'总价 · $'+marketTotal(w);
 $('tray').textContent=atTray(w)?describe(area,w):'﹢　交付托盘';
 $('tray').classList.toggle('full',atTray(w));$('bell').classList.toggle('lit',atTray(w));
 $('undo').disabled=disposable()||!j.past.length||!!w.finish||!!j.sold;
 $('trash').disabled=!disposable()||!w.item||!!w.finish||!!j.sold;
 syncRack(j);
 devices[area].forEach((dev,i)=>{
  const b=$('m'+i);
  b.querySelector('small')?.remove();
  b.classList.toggle('busy',!!w.finish&&w.where===i);
  b.classList.toggle('go',w.where===i&&!w.finish&&(!w.step||ready(area,w)||pagedDesk()&&!i||area===8&&gongfu.canPour(w)));
  const action=actionLabel(area,i,w);
  b.querySelector('span').textContent=action;
  b.setAttribute('aria-label',action===dev?dev:dev+'，'+action);
  if(w.where===i&&w.item&&!(area===4&&i===0)){
   const detail=make('small','',describe(area,w));
   if(area===8&&gongfu.canPour(w))detail.className='pourLabel';
   b.append(detail)
  }
 });
 highlight(ghost?hand?.src:selected);updateTip();paintFrame()
}
let frameKey='',workKey='';
function paintFrame(){
 const j=job();if(!j)return;
 const t=reduced?1.7:now,w=j.work,busy=w.finish?Math.max(0,Math.min(1,(now-w.start)/(w.finish-w.start))):-1;
 const hero=$('hero');const desired=Math.round(960*hero.clientHeight/hero.clientWidth);
 if($('world').height!==desired)$('world').height=desired;
 const angry=!j.sold&&(complaining()||j.left<12&&!!level);
 const a=[area,j.id,j.who,!!j.sold,speaking,angry,desired].join(',');
 if(frameKey!==a){
   frameKey=a;panorama($('world'),area,t,j.who,j.sold,speaking,angry,j.id+1)
 }
 const b=area+'|'+j.id+'|'+JSON.stringify(w)+(area===8&&hand?.pouring?'|pour':'');
 if(workKey!==b||w.finish){workArt($('work'),area,w,t,busy);workKey=b}
 if(w.finish)$('m'+w.where).style.setProperty('--p',Math.round(100*busy)+'%');
 updatePotClock(w,busy)
}
function movement(source,d){
 const j=job();if(!j||j.sold)return;
 if(area===6&&source==='press'&&d===0&&j.timeQuiz&&j.work.item&&j.work.where===0&&!j.work.count&&!j.work.step&&!j.work.finish){
  j.timeQuiz=false;
  askCookingTime(j);return
 }
 selected=null;note=null;
 const bin=disposable()&&d===4;
 const result=bin&&area===1?(source==='work'?discardDrink(j):{bad:'请把做错的杯子拖到垃圾桶。'}):apply(area,j,source,d,now);
 if(result.bad){notify(result.bad,'warn');ding('error')}
 else{
  if(result.msg)notify(result.msg,'ok');
  ding(j.work.finish?'press':atTray(j.work)?'done':'click');
  followWork(j,source,d);
  if(complaining()||apologizing()||(response?.[0]==='wait'&&d===4)){
   newLine();stopVoice();dialogue()
  }
  if(area===5&&!j.work.step)j.priceSolved=false;
  if(priceOpen()&&!j.work.step){newLine();stopVoice();dialogue()}
  const trg=$(bin?'trash':d===3?'tray':'m'+d);
  if(!reduced&&toolsFor(area).includes(source)){
    const fx=make('canvas','fx');fx.width=40;fx.height=32;supply(fx,source);
    trg.append(fx);
    fx.animate([{transform:'translate(-50%,-150%) rotate(-15deg)',opacity:1},{transform:'translate(-50%,-45%) scale(.88)',opacity:1,offset:.52},{transform:'translate(-50%,-90%) scale(1.04)',opacity:0}],{duration:450}).onfinish=()=>fx.remove()
  }
  if(bin)dropIntoBin();
  else if(!reduced)trg.animate([{transform:'translateY(1px)'},{transform:'translateY(-3px)'},{transform:'translateY(0)'}],{duration:260});
 }
 render()
}
function pickTool(k){
 const j=job();if(!j||j.sold)return;
 selected=selected===k?null:k;note=null;
 if(selected&&!devices[area].some((_,i)=>!placement(j,k,i).bad)){
  selected=null;notify(blockedReason(j,k),'warn');
  // A second tap meant to drop a rejected item must not lock the cabinet or send a drink.
  if(j.work.item&&toolsFor(area).includes(k)&&j.work.where!==3)note.rejectedAt=j.work.where;
  ding('error')
 }else if(selected){
  const destinations=devices[area].filter((_,i)=>!placement(j,k,i).bad);
  notify('已选'+labels[k]+'，点'+destinations.join('或')+'。','ok',5);ding()
 }else ding();
 highlight(selected);updateTip()
}
function tapStation(i,e){
 const j=job();if(!j||j.sold)return;
 if(selected){movement(selected,i);return}
 const w=j.work;
 if(area===8&&i===1&&gongfu.canPour(w)){movement('press',1);return}
 if(area===4&&i===0&&e?.detail&&(!w.item||w.where===0)&&lotteryKey(e))return;
 if(note?.rejectedAt===i&&e?.target===e?.currentTarget&&noteEnd-now>2.6){
  delete note.rejectedAt;return
 }
 if(area===4&&!i&&w.where===0&&e?.detail&&e.target===e.currentTarget){
  notify('按面板数字键输入，按 ⌫ 删末位。');return
 }
 if(w.item&&area===1&&!w.step&&w.where!==i){movement('work',i);return}
 if(w.item&&area===4&&w.where!==i){movement('work',i);return}
 if(w.item&&(area===5||pagedDesk())&&w.where!==i&&w.step){movement('work',i);return}
 if(w.where===i&&w.item){
  if(!w.step||(area===2&&i===0&&w.count<3)){movement('press',i);return}
  if(!ready(area,w)&&i===1&&(stampOffice(area)||area===5||pagedDesk())){notify(guide(area,j));return}
  if(w.finish){notify('请等设备停下。');return}
  if(!i&&(stampOffice(area)||area===5||pagedDesk())){movement('work',1);return}
  if(ready(area,w)){movement('work',3);return}
  notify(guide(area,j));return
 }
 if(w.where!==i&&(w.step||area===3&&w.item)&&((i===1&&stampOffice(area))||(area===2&&i===0&&w.where===1)||atTray(w)||area===3)){movement('work',i);return}
 notify(guide(area,j))
}
function highlight(src){
 document.querySelectorAll('.supply').forEach(e=>e.classList.toggle('sel',e.id===src));
 const j=job();
 document.querySelectorAll('.drop').forEach(b=>{
  const hot=!!src&&!b.disabled&&!placement(j,src,+b.dataset.d).bad;
  b.classList.toggle('canDrop',hot);
  if(!ghost||!hot)b.classList.remove('over')
 })
}
function clearHand(){
 hand=null;ghost?.remove();ghost=null;highlight(selected)
}
function dropIntoBin(){
 if(reduced)return;
 const bin=$('trash'),lid=bin.querySelector('.bin-cover');
 const tossed=ghost?.classList.contains('to-bin');
 if(tossed){
  const plate=ghost;ghost=null;
  plate.animate([{transform:'translate(-50%,-160%) scale(.64)'},{transform:'translate(-50%,-50%) scale(.13)',opacity:0}],{duration:170,easing:'ease-in',fill:'forwards'}).onfinish=()=>plate.remove()
 }
 const open={transform:'rotate(-68deg)'},closed={transform:'rotate(0deg)'};
 lid.animate([tossed?open:closed,open,{...open,offset:.52},closed,{transform:'rotate(-7deg)'},closed],{duration:410});
 bin.querySelector('svg').animate([{transform:'scale(1)'},{transform:'scale(1.1,.84)'},{transform:'scale(.97,1.06)'},{transform:'scale(1)'}],{duration:245,delay:155})
}
function handle(b,source,tap){
 let skip=false;
 b.onclick=e=>{if(!skip||!e.detail)tap(e);skip=false};
 b.onpointerdown=e=>{
  const j=job();if(!j||j.sold||!e.isPrimary||e.button!==0)return;
  skip=false;
  const src=source();if(!src)return;
  hand={x:e.clientX,y:e.clientY,id:e.pointerId,src,from:j.id};
  if(area===8&&b.id==='m1'&&!selected&&gongfu.canPour(j.work)){
   hand.pourStart=performance.now();hand.pourLast=hand.pourStart
  }
  b.setPointerCapture(e.pointerId)
 };
 b.onpointermove=e=>{
  if(!hand||hand.id!==e.pointerId||hand.from!==index)return;
  if(hand.pouring)return;
  if(!ghost){
   if(Math.hypot(e.clientX-hand.x,e.clientY-hand.y)<6)return;
   selected=null;highlight(hand.src);
   ghost=make('canvas','dragged');ghost.width=280;ghost.height=180;
   ghost.style.width=$('app').clientWidth*.18+'px';canvas(ghost,56);
   const w=job().work;
   if(hand.src!=='work')at(28,18,()=>icon(hand.src));
   else objectAt(28,18,w,area,true);
   document.body.append(ghost);
  }
  ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
  const above=document.elementFromPoint(e.clientX,e.clientY)?.closest('.drop');
  document.querySelectorAll('.drop').forEach(a=>a.classList.toggle('over',a===above&&a.classList.contains('canDrop')))
  const bin=$('trash');
  ghost.classList.toggle('to-bin',bin.classList.contains('over'));
  if(ghost.classList.contains('to-bin')){
   const rect=bin.getBoundingClientRect();
   ghost.style.left=rect.left+rect.width/2+'px';ghost.style.top=rect.top+rect.height*.18+'px'
  }
 };
 b.onpointerup=e=>{
  if(!hand||e.pointerId!==hand.id)return;
  if(hand.pouring){skip=true;clearHand();render();return}
  if(ghost){
   skip=true;
   const to=document.elementFromPoint(e.clientX,e.clientY)?.closest('.drop');
   if(to&&hand.src==='work'&&job()?.work.where===+to.dataset.d)notify('已放回原处。');
   else if(to)movement(hand.src,+to.dataset.d);
   else notify('已放回原处。拖到目标区域再松手。')
  }
  clearHand()
 };
 b.onpointercancel=()=>{skip=true;clearHand()};b.onlostpointercapture=()=>{if(hand)clearHand()}
}
// A rejected delivery returns automatically. Consume its matching tray move
// so the first Undo changes the item. The market remembers only produce.
function removeTrayStep(j){
 if(area!==5&&j.past.length&&j.past.at(-1).where!==3)j.past.pop()
}
function handIn(){
 const j=job();if(!j||j.sold)return;
 const w=j.work;
 if(!atTray(w)){ding('error');notify('请先把成品拖到交付托盘。','warn');return}
 if(needsQuestion(j)){newLine();stopVoice();dialogue();notify(askTip()[1],'warn');return}
 selected=null;newLine();note=null;
 const err=feedback(area,j);
 if(err){
  combo=0;j.errors++;errors.add(err[1]);if(level)j.left=Math.max(0,j.left-spec().wrong);
  removeTrayStep(j);
  w.where=stampOffice(area)?1:w.origin;
  if(area===4){
   w.where=tabFor(4,err[1])===2?1:0;w.step=0
  }
  showCorrection(j,err[1]);
  const key=rejectionKey(area,j,err[1]);
  newLine([key]);seen.add(key);
  const repair=pagedDesk()?(err[0].includes('丢弃')?'把这份菜拖到左下角垃圾桶重做。':'漏放的可以补，点「原单」重听。'):
   area===1&&err[0].includes('垃圾桶')?'这杯要重做，先扔进垃圾桶。':'点「原单」重听，或点「提示」看怎么改。';
  notify(repair,'warn',6);
  ding('error');dialogue();render();replay();
  if(!reduced)$('hero').querySelector('aside').animate([{translate:'0'},{translate:'-1.1cqw',offset:.18},{translate:'.85cqw',offset:.4},{translate:'-.48cqw',offset:.68},{translate:'0'}],{duration:340});
  return
 }
 if(j.id===4&&!j.revised){
  j.revised=true;
  j.beforeAsk=null;
  const [newA,key]=changeRequest(area,j.a);
  removeTrayStep(j);
  j.keys=updatedKeys(area,j,newA);j.a=newA;newLine(['wait','better',key]);j.answer=practice[area]?practice[area].answer(newA):area===1?newA[0]:newA[1];w.where=stampOffice(area)?1:w.origin;
  if(area!==3)j.rackTab=(area===5||pagedDesk())?2:area===4?tabFor(4,newA.at(-3)):1;
  if(area===7)(j.rackPages??=[])[2]=0;
  if(area===8)showCorrection(j,'gfPeanut');
  if(area===4)w.step=0;
  if(level)j.left+=10;
  notify('客人改口了！听听最后一句，别急着交付。','warn',5);
  ding('click');dialogue();render();replay();return
 }
 const bonus=20+Math.min(5,combo)*5;
 combo++;wins++;coins+=bonus;
 j.praise=choosePraise(area,j);
 record.push([names[j.who],describe(area,w),true,j.praise,j.who]);j.sold=now+1.18;
 notify('交付成功　+'+bonus+' 金币　·　连续完成 '+combo+' 单','ok',1.18);
 newLine([j.praise]);ding('bell');dialogue();render();replay();
 if(!reduced)$('bell').animate([{rotate:'0deg'},{rotate:'-9deg'},{rotate:'9deg'},{rotate:'0deg'}],{duration:350})
}
function tick(dt){
 if(inDialog()||document.hidden||finished)return;
 now+=dt;let refresh=false,departed='',update=false;
 for(const j of jobs){
  if(j.sold)continue;
  if(level){
   j.left-=dt;
   if(j.left<=10&&!j.angry){
    j.angry=true;
    if(j===job()&&!j.sold){
      notify(names[j.who]+' 快没耐心了！','warn',2.7);ding('error');
      if(!speaking)talk(localized(phrases.hurry,lang))
    }
   }
   if(j.left<=0){j.gone=true;lost++;combo=0;departed=names[j.who];record.push([departed,'等太久离开了',false]);continue}
  }
  const w=j.work;
  if(w.finish&&now>=w.finish){
    w.finish=0;w.step=1;if(area===2)w.count++;
    if(j===job()){note=null;ding('done');update=true}else bars()
  }
 }
 const before=jobs.length;
 jobs=jobs.filter(j=>!j.gone&&(!j.sold||j.sold>now||j===job()&&speaking&&now<j.sold+6));
 if(before!==jobs.length)refresh=true;
 if(next<spec().total&&jobs.length<spec().cap&&(!jobs.length||now>=arrival)){
   createJob();refresh=true
 }
 if(!jobs.length){finishDay();return}
 if(!job()){focusJob(jobs[0].id,true);if(departed)notify(departed+' 等太久离开了。','warn',2.5)}
 else if(refresh||update){render();if(departed)notify(departed+' 已离队，抓紧时间！','warn',2.6)}
 if(note&&now>=noteEnd)updateTip();
}
const instructions=[
 ['把顾客念的车牌从物品架拖进扫描仪。','点一下扫描仪，等指示条走完。','把回执拖到盖章台，从「印章」选颜色。再按要求拖入「附件」，最多两件。重复拖入可取下。','把盖好的回执拖上托盘，按金铃交付。'],
 ['从「杯型」选小杯、中杯、大杯或特大杯，拖到咖啡机或茶壶下。','点击刚放杯的设备冲泡，等杯子装满。','从「配料」添加奶、糖和冰，再到「风味」选蜂蜜、薄荷等。每拖一次加一份，只能加不能减。外带最后从「配料」取打包盖，再拖一次可取下。','把成品拖上托盘，按铃交付。做错了，把杯子拖到左下角垃圾桶，开盖后松手。也可以直接点桶重做。'],
 ['从「航线」选目的地，拖到打印机。每点一次印一张，最多三张。','把票移到右侧验票台，从「票务」拖入普通或快船的单程、往返票钳。','客人有额外要求时，切到「加购」，把服务拖到票上。每单最多两项，再拖一次可以取消。','把票拖到托盘，按铃交付。切换标签或顾客会保留票面上的选择。'],
 ['在「随身」或「衣物」找到物品，拖到指定柜子。','需要时从「防护」拖入用品，最多两项，重复拖入可取下。点柜门上锁。锁好后修改防护会开柜，需要再锁一次。','把掉出来的取物牌拖到上方托盘。','按金铃交付。如果客人换柜，直接拖到新柜再上锁。'],
 lottery.instructions,market.instructions,hotpot.instructions,yumcha.instructions,gongfu.instructions
];
function dismiss(){
 stopVoice();
 if(inDialog())$('modal').close();
 prev=performance.now()
}
function menu(title,close=true){
 stopVoice();clearHand();const root=$('sheet');
 root.innerHTML='<div class="modalHead"><h2>'+title+'</h2>'+(close?'<button class="cross" aria-label="返回">×</button>':'')+'</div>';
 if(close)root.querySelector('.cross').onclick=dismiss;
 if(!inDialog())$('modal').showModal();
 $('modal').scrollTop=0
}
function add(html,cls=''){const p=make('p',cls,html);$('sheet').append(p);return p}
function option(html,action,cls=''){
 const b=make('button','choice '+cls,html);b.onclick=action;$('sheet').append(b);return b
}
function beginDesk(s,l){
 // Only change the language when arriving. Replays and difficulty changes keep the learner's choice.
 if(s===7&&area!==7)lang=2;
 if(s===8&&area!==8)lang=3;
 shift(s,l)
}
function switchTo(s,l){
 if(!finished&&(wins||lost||jobs.some(q=>q.work.item))){
  menu('开始新班次？');
  add('当前班次的金币和制作进度会重置。下一班是「'+areas[s][0]+' · '+levels[l].name+'」。');
  option('开始新班',()=>beginDesk(s,l),'main');option('继续当前班次',dismiss)
 }else beginDesk(s,l)
}
function mapMenu(){
 menu('爪城 · 选择前台',!finished);
 add('点一处前台开始值班。查看地图时，计时暂停。','sub');
 const grid=make('div','lessonGrid');$('sheet').append(grid);
 [8,7,6,...lessonPath.filter(s=>s<6)].forEach(s=>{
  const [,title]=areas[s],description=lessonTopics[s];
  const b=option('<canvas width="336" height="204"></canvas><div>'+title+(s===area?'　◀':'')+'<small>'+description+'</small></div>',()=>switchTo(s,level),'place '+(s===8?'featured ':'')+(s===area?'main':''));
  grid.append(b);placePreview(b.querySelector('canvas'),s)
 });
 option(finished?'返回结算':'继续当前班次',finished?finishDay:dismiss);$('sheet').append(authorMark())
}
function languages(){
 menu('练习语言');
 const langNames=['Español','English','粤拼 Jyutping','潮拼 Pêng-im'];
 langs.forEach((l,i)=>{
  option(l+'　'+langNames[i]+(i===3?'<small>潮州府城音注音 · 可拆字听本调</small>':''),()=>{
   lang=i;$('lang').textContent=shortLanguage();newLine(response);job().coach=false;note=null;dismiss();dialogue();render();replay()
  },i===lang?'main':'')
 });
 if(isDialect(lang))option((lang===3?'潮拼':'粤拼')+'注音　'+(annotated()?'已开启':'已关闭'),()=>{
  if(lang===3)pengIm=!pengIm;else jyut=!jyut;
  dialogue();languages()
 });
 if(lang===3){
  add('先点「显示原文」，再点「拆字听」对比单字和连读。','sub');
  option('语音来源及许可',voiceCredits)
 }else if(hasBank())option((systemVoice?'系统语音':'内置语音 · '+['Dora','Heart','芷晴'][lang])+'<small>点此换成'+(systemVoice?'内置':'系统')+'语音并试听</small>',()=>{
  systemVoice=!systemVoice;
  try{localStorage.setItem('pawport.voice',systemVoice?'system':'clips')}catch{}
  dismiss();replay()
 });
 add('切换语言会保留当前订单。同一种语言下，所有顾客用同一个声音。内置语音可离线播放。','sub')
}
function difficulties(){
 menu('排队难度');
 levels.forEach((l,i)=>option(l.name+'　'+l.total+' 位顾客<small>'+l.desc+'</small>',()=>i===level?dismiss():switchTo(area,i),i===level?'main':''));
 add('点队列头像可随时切换，顾客各有自己的工位。机器会继续运转。耐心耗尽时，客人会离开。','sub')
}
function guideMenu(){
 menu(areas[area][1]);
 add('本关练习 '+lessonTopics[area]+'。先听顾客说话，需要时再点「显示原文」或「译文」。','sub');
 const ol=make('ol','',instructions[area].map(str=>'<li>'+str+'</li>').join(''));$('sheet').append(ol);
 add('也可以先点物品，再点目标位置。切标签或换顾客会保留已做的步骤。'+(pagedDesk()?'多放的材料无法取回，请丢弃整份重做。':area===1?'杯子一旦丢弃就不能找回，订单会保留。':'改数量或换材料时可以用「撤回」。')+'点顾客说的短语可以听读、看释义。','sub');
 if(level)add('点倒计时旁的头像，可以先接另一位。机器不会因此停工。','sub');
 option('听辨练习 · 5 题',listeningPractice);
 option('明白了，回到前台',dismiss,'main');option('查看城市地图',mapMenu)
}
function notebook(){
 menu('值班手册');
 praiseLink();
 option('夸人怎么说 · 24 句',()=>studyPraise()).id='studyPraise';
 if(area===6)timeBookLink();
 if(area===8){option('图解茶单 · 单丛与茶配',()=>foodMenu());option('分茶图解 · 巡茶与点茶',gongfuGuide)}
 if(area===7){option('图解餐牌 · 听音找茶点',()=>foodMenu());option('填点心纸 · 壶、笼和份',teaLesson)}
 option('听辨练习 · 5 题',listeningPractice);
 add('交付 '+wins+' 单　·　离队 '+lost+' 位　·　'+coins+' 金币','note');
 if(!record.length)add('交付记录会写在这里。点顾客说的词，收进本班词本。','sub');
 record.forEach(([a,b,ok])=>add((ok?'✓ ':'× ')+a+'　'+b,'sub'));
 if(seen.size||errors.size){
  add('<b>查过或做错的短语</b>');
  [...new Set([...errors,...seen])].forEach(k=>{const data=phrases[k];option(localized(data,lang)+(annotated()?'<i class="jy">'+pronunciation(data,lang)+'</i>':'')+'<small>'+data[4]+'</small>',()=>talk(localized(data,lang),.76))})
 }
 option('返回前台',()=>{stopVoice();dismiss()},'main')
}
function pause(){
 menu('爪城前台 · 暂停中');
 add(areas[area][1]+'　/　'+langs[lang]+'　/　'+spec().name,'sub');
 praiseLink();
 if(area===6)timeBookLink();
 if(area===8){option('图解茶单 · 单丛与茶配',()=>foodMenu());option('分茶图解 · 巡茶与点茶',gongfuGuide)}
 if(area===7)option('图解餐牌 · 听音找点心',()=>foodMenu());
 option('继续值班',dismiss,'main');if(area===6)option('图解菜单 · 听音找菜 · 时间问答',()=>foodMenu());option('听辨练习 · 5 题',listeningPractice);option('操作图解',guideMenu);option('值班手册 · 查词记录',notebook);
 option('城市地图 · 换个前台',mapMenu);option('设备音效　'+(sfx?'开':'关'),()=>{sfx=!sfx;pause()});option('本班重来',()=>switchTo(area,level));$('sheet').append(authorMark())
}
function finishDay(){
 finished=true;selected=null;response=null;menu('下班啦！',false);
 add(areas[area][1]+'　·　'+spec().name+'　·　'+langs[lang],'sub');
 $('sheet').append(make('div','stats','<span>完成 '+wins+'/'+spec().total+'</span><span>离开 '+lost+'</span><span>'+coins+' 金币</span>'));
 if(wins){const [title,story]=notes[area];add('<b>'+title+'</b><br>'+story,'quote')}
 else add('可以先从初级开始熟悉每个工位。多位顾客等待时，点击头像就能切换。');
 praiseLink();
 const cards=[...new Set([...errors,...seen])].slice(0,5);
 for(const k of cards){
  const d=phrases[k];add('<b>'+localized(d,lang)+'</b>　'+d[4]+(annotated()?'<i class="jy">'+pronunciation(d,lang)+'</i>':''),'quote')
 }
 option('下一站 · '+areas[nextLesson(area)][1],()=>beginDesk(nextLesson(area),level),'main');
 option('再上一班',()=>shift(area,level));option('城市地图',mapMenu)
}
$('modal').addEventListener('cancel',e=>{if(finished)e.preventDefault();else stopVoice()});
$('area').onclick=mapMenu;$('lang').onclick=languages;$('level').onclick=difficulties;$('help').onclick=toggleHints;$('need').onclick=ask;$('pause').onclick=pause;
$('listen').onclick=$('animal').onclick=()=>replay();
$('slow').onclick=()=>replay(.68);$('translate').onclick=()=>{translated=!translated;dialogue()};
$('blind').onclick=()=>{blind=!blind;dialogue();render()};
$('apology').onclick=apologize;
$('price').onclick=()=>{
 selected=null;highlight(null);
 const j=job();if(area!==5||!j||!j.work.step||j.sold)return;
 if(response?.[0]?.startsWith('price')){replay();return}
 const key='price'+marketTotal(j.work);newLine([key]);seen.add(key);dialogue();
 notify('点「原单」回到购物清单。','ok',3);replay()
};
$('byChar').onclick=syllableLesson;
$('firstLine').onclick=()=>reviewLine(true);$('replyLine').onclick=()=>reviewLine(false);
$('ask').onclick=ask;$('bell').onclick=handIn;
$('trash').onclick=()=>{if(disposable()&&!$('trash').disabled)movement('work',4)};
$('undo').onclick=()=>{
 if(disposable())return;
 const j=job();if(!j||!j.past.length||j.work.finish||j.sold)return;
 j.work=j.past.pop();j.priceSolved=false;if(response){newLine();stopVoice();dialogue()}j.rackTab=undoPage(j.work);selected=null;note=null;ding();render()
};
handle($('tray'),()=>job()&&atTray(job().work)?'work':null,()=>{
 if(!job())return;
 if(atTray(job().work)){movement('work',stampOffice(area)||area===4?1:job().work.origin);return}
 movement(selected||'work',3)
});
document.addEventListener('visibilitychange',()=>{prev=performance.now();if(document.hidden){stopVoice();if(level&&!finished&&!inDialog())pause()}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!inDialog()&&!finished){e.preventDefault();pause()}});
photo($('listen').firstChild,'speaker');
let last=0;
function loop(ts){
 if(prev!==null)tick(Math.min(1,Math.max(0,(ts-prev)/1e3)));prev=ts;
 if(hand?.pourStart!==undefined&&!ghost&&area===8&&hand.from===job()?.id&&!finished&&!inDialog()&&!document.hidden)pourTea(ts);
 if(!inDialog()&&!finished&&ts-last>=75){last=ts;paintFrame();bars()}
 requestAnimationFrame(loop)
}
const entryDesk=()=>{const n=['#dmv','#cafe','#ferry','#locker','#lottery','#market','#hotpot','#yumcha','#gongfu'].indexOf(location.hash);return n<0?(yueEdition?7:teoEdition?6:4):n};
loadArt().then(()=>{
 document.body.style.setProperty('--city','url('+atlas.places+')');
 if(entryDesk()===8)lang=3;
 else if(entryDesk()===7||yueEdition&&entryDesk()!==6)lang=2;
 else if(teoEdition||location.hash==='#hotpot')lang=3;
 shift(entryDesk(),0,false);
 window.addEventListener('hashchange',()=>{if(entryDesk()!==area)switchTo(entryDesk(),level)});
 requestAnimationFrame(loop);$('app').classList.add('ready')
});

// Optional listening check. A wrong guess never removes fruit or penalizes a customer.
function priceQuestion(line,j){
 const total=marketTotal(j.work),start=Math.max(1,Math.min(13,total-((j.id+total*2)%3)));
 const row=make('div','amounts');
 line.append(make('div','priceTitle','听一听，一共多少钱？'),row);
 for(let amount=start;amount<start+3;amount++){
  const b=make('button','amount','$'+amount);
  b.onclick=()=>{
   if(amount===total){
    j.priceSolved=true;dialogue();render();replay();
    notify('答对了！一共 '+total+' 元。点「原单」回到购物清单。','ok',4)
   }else{
    b.disabled=true;errors.add(response[0]);replay(.68);
    notify('再慢听一次，试试别的价格。','warn',3)
   }
  };
  row.append(b)
 }
}
