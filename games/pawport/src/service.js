// A table question temporarily pauses the counter. It never replaces the order audio.
function askCookingTime(j,practiceDish,origin=foodMenu){
 const practice=!j,meats=hotpot.tabs[0].items;
 const dish=practice?(practiceDish||meats[Math.floor(Math.random()*meats.length)]):j.work.item;
 const [value,unit,min,max]=hotpot.timing[dish];
 const key=unit==='秒'?'askSeconds':'askMinutes',q=phrases[key];
 let answer;
 const sayQuestion=(speed=.91)=>talk(localized(q,lang),speed);
 const sayAnswer=()=>talk(localized(answer,lang));
 const customer=j||job();
 let digits='',solved=false,retry=false;
 menu(practice?'涮肉时间练习':'顾客问涮肉时间');
 const panel=make('div','timePanel',
  '<div class="atTable"><canvas width="152" height="152"></canvas><b>'+names[customer.who]+'</b><span><canvas></canvas>'+labels[dish]+'</span></div>'+
  '<button id="timeQuestion" title="重听问题"></button>'+
  '<div class="timeActions"><button id="timeReplay">▶ 重听</button><button id="timeSlow">慢听</button><button id="timeText" aria-expanded="false">显示原文</button><button id="timeGloss" aria-pressed="false">译文</button></div>'+
  '<div class="timeEntry"><span>我的回答</span><output id="timeAnswer" aria-label="输入的数字"></output><b>'+unit+'</b><button id="timeErase" aria-label="退格">⌫</button></div>'+
  '<div class="timePrompt" role="status" id="timePrompt"></div>'+
  '<div id="timeLookup" hidden>'+labels[dish]+' · '+hotpot.weight(dish)+'　<b class="timeRange">'+hotpot.range(dish)+'</b><br>回复一个范围内的整数，例如 '+value+'。</div>'+
  '<div id="timePad"></div>'+
  '<div class="timeSubmit"><button id="timeHint" aria-controls="timeLookup" aria-expanded="false">查时长</button><button id="timeSend" disabled>回复数字</button></div>'+
  '<div class="timeResult" hidden><b id="timeResultText"></b><button id="sayNumber">▶ 再听数字</button></div>'+
  '<div id="timeDone" hidden></div>'+
  '<small>值班手册可查涮肉时间表。游戏计时会加速。</small>');
 $('sheet').append(panel);
 badge(panel.querySelector('.atTable canvas'),customer.who);
 supply(panel.querySelector('span canvas'),dish);
 const prompt=$('timePrompt'),question=$('timeQuestion'),out=$('timeAnswer');
 function showQuestion(){
  const original=$('timeText').getAttribute('aria-expanded')==='true',gloss=$('timeGloss').getAttribute('aria-pressed')==='true';
  question.innerHTML=(original?localized(q,lang)+(annotated()?'<i>'+pronunciation(q,lang)+'</i>':''):'<span class="voiceWave" aria-hidden="true"><b></b><b></b><b></b><b></b><b></b></span> 听顾客提问')+(gloss?'<small>'+q[4]+'</small>':'');
  $('timeText').textContent=original?'收起原文':'显示原文'
 }
 function display(){
  out.textContent=digits||'—';
  $('timeSend').disabled=!digits||solved;
  $('timeErase').disabled=!digits||solved;
  if(!solved)prompt.textContent='只填数字，不确定就点「查时长」。'
 }
 function enter(n){
  if(solved)return;
  if(retry||digits==='0'||digits.length===2)digits='';
  retry=false;digits+=n;display()
 }
 function erase(){if(!solved){retry=false;digits=digits.slice(0,-1);display()}}
 function send(){
  if(!digits||solved)return;
  if(+digits<min||+digits>max){
   retry=true;errors.add(key);ding('error');
   prompt.textContent=(+digits>max?'太久了，试试小一点的数字。':'时间太短，再多一点。');
   return
  }
  const number=hotpot.numberKey(+digits);answer=phrases[number];
  solved=true;seen.add(number);seen.add(key);display();
  prompt.textContent='答对了！'+labels[dish]+'的参考时间是 '+hotpot.range(dish)+'。';
  $('timeLookup').hidden=$('timePad').hidden=panel.querySelector('.timeSubmit').hidden=$('timeErase').hidden=true;
  panel.querySelector('.timeResult').hidden=$('timeDone').hidden=false;
  $('timeResultText').innerHTML=localized(answer,lang)+(annotated()?'<i>'+pronunciation(answer,lang)+'</i>':'');
  $('sayNumber').onclick=sayAnswer;
  const start=make('button','choice main',practice?'再练一题':'开始涮煮');
  start.id='timeStart';
  start.onclick=()=>{
   if(practice){
    const other=meats.filter(k=>k!==dish);askCookingTime(null,other[Math.floor(Math.random()*other.length)],origin);return
   }
   if(j!==job()||j.work.item!==dish)return;
   if(inDialog())$('modal').close();
   prev=performance.now();j.work.cookFor=+digits;movement('press',0)
  };
  $('timeDone').append(start);
  if(practice){
   const back=make('button','choice',origin===timingBook?'返回时间表':'返回图解菜单');back.onclick=()=>origin();$('timeDone').append(back)
  }
  start.focus({preventScroll:true});sayAnswer()
 }
 for(const digit of '1234567890'){
  const b=make('button','',digit);b.dataset.digit=digit;b.onclick=()=>enter(digit);$('timePad').append(b)
 }
 $('timeReplay').onclick=question.onclick=()=>sayQuestion();
 $('timeSlow').onclick=()=>sayQuestion(.68);
 $('timeText').onclick=e=>{const b=e.currentTarget;b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));showQuestion()};
 $('timeGloss').onclick=e=>{const b=e.currentTarget;b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true'));showQuestion()};
 $('timeHint').onclick=()=>{
  const lookup=$('timeLookup');lookup.hidden=!lookup.hidden;
  $('timeHint').setAttribute('aria-expanded',String(!lookup.hidden));
  $('timeHint').textContent=lookup.hidden?'查时长':'收起'
 };
 $('timeSend').onclick=send;$('timeErase').onclick=erase;
 panel.tabIndex=-1;panel.focus({preventScroll:true});
 panel.onkeydown=e=>{
  if(e.ctrlKey||e.metaKey||e.altKey||solved)return;
  if(/^\d$/.test(e.key)){e.preventDefault();enter(e.key)}
  else if(e.key==='Backspace'){e.preventDefault();erase()}
  else if(e.key==='Enter'&&digits&&!e.repeat){e.preventDefault();send()}
 };
 showQuestion();display();sayQuestion()
}
function updatePotClock(w,busy){
 const clock=$('potClock');
 const show=area===6&&w.where===0&&w.item&&(w.finish||w.step);
 if(!show){if(!clock.hidden)clock.hidden=true;return}
 clock.hidden=false;
 const [normal,unit]=w.count?[1.5,'秒']:hotpot.timing[w.item],value=w.count?normal:w.cookFor??normal;
 const name=w.count?'配菜':labels[w.item],rate=w.count?1:unit==='秒'?5:60;
 const left=Math.ceil(value*(unit==='秒'?1:60)*(1-busy));
 const remaining=unit==='秒'?left+' 秒':Math.floor(left/60)+' 分 '+String(left%60).padStart(2,'0')+' 秒';
 const text=w.finish?name+'　'+remaining+'　·　模拟 ×'+rate:name+' 涮好了，捞起装盘';
 if(clock.textContent!==text)clock.textContent=text;
 clock.classList.toggle('done',!w.finish);
 clock.style.setProperty('--cooked',(w.finish?Math.round(busy*100):100)+'%')
}
function timeBookLink(){
 const k=job()?.work.item;
 option('涮肉时间表'+(k?'<small>当前主菜 · '+labels[k]+'　'+hotpot.range(k)+'</small>':'<small>查 12 种主菜，练习用数字回答</small>'),timingBook,'timeBook').id='timeBook'
}
function timingBook(){
 menu('值班手册 · 涮肉时间表');
 add('点菜名听读音。顾客问时间时，按标好的单位，答范围内的任意整数都可以。','sub');
 const table=make('div');table.id='timingTable';$('sheet').append(table);
 const order=['tripe','tongue','diaolong','snowBeef','chiren','chibing','leanBeef','sanhuazhi','wuhuazhi','brisket','beefBall','tendonBall'];
 for(const k of order){
  const cooked=k==='beefBall'||k==='tendonBall';
  const row=make('button','cookRow','<canvas></canvas><b>'+(cooked?'熟':'')+labels[k]+'</b><span class="timeRange">'+hotpot.range(k)+'</span>');
  supply(row.firstChild,k);row.classList.toggle('inUse',job()?.work.item===k);
  row.onclick=()=>{seen.add(k);talk(localized(phrases[k],lang))};table.append(row)
 }
 add('鲜切肉、百叶和胸口朥按每份 100～125 克，熟丸按 150～200 克。秒数含吊汤时间。','sub');
 add('参考 <a target="_blank" rel="noopener noreferrer" href="https://dbba.sacinfo.org.cn/portal/online/ea30bd60105310be4692353bc73953f12080202fca4e64bf5a5ebe83f2de97d5">潮州地方标准 DB4451/T 9—2024 表 5</a>。游戏会加速计时，实际食用请按店家指引彻底煮熟。','sub');
 const actions=make('div','row');$('sheet').append(actions);
 actions.append(option('时间问答',()=>askCookingTime(null,null,timingBook),'main'),option('返回前台',dismiss))
}
