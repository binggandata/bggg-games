// Pick once per sale. Replay, language changes and reopening the desk must not redraw the compliment.
const repairPraise=['repaired','fixed','allRight'];
let praiseRecent=[];
try{
 const prior=JSON.parse(localStorage.getItem('pawport.praise'));
 if(Array.isArray(prior))praiseRecent=prior.filter(r=>r&&typeof r.key==='string').slice(0,8)
}catch{}
function choosePraise(s,j){
 const common=['great','clever','fine','careful','allRight','welcomeBack','thanks'];
 const tea=['fragrant','goodTea','teaSnack'];
 let focus=[];
 if(j.errors)focus=repairPraise;
 else if(j.revised&&[1,6,7,8].includes(s))focus=['lateAdd'];
 else if(s===8)focus=['evenTea',...tea,'skilled'];
 else if(s===7)focus=[...tea,'goodTaste','tasty','pretty'];
 else if(s===6){
  focus=['justRight','tasty','goodTaste','skilled'];
  if(j.a.some(k=>['shacha','puning','soySauce','fishSauce','chiliOil'].includes(k)))focus.push('dipGood');
  if(j.a.some(k=>['diaolong','chiren','wuhuazhi','snowBeef','leanBeef','sanhuazhi','chibing'].includes(k)))focus.push('beefTender')
 }else if(s===5)focus=['fresh','pretty','careful'];
 else if(s===1)focus=['drinkGood','justRight','skilled',...(j.a[1]==='tea'?['fragrant','goodTea']:[])];
 else focus=['careful','fine','clever','allRight'];
 if(now-j.arrived<15)common.push('servFast');
 // Prioritise a topical comment, then something new over the previous five sales.
 const recent=praiseRecent.slice(0,5).map(r=>r.key);
 const lastForGuest=praiseRecent.find(r=>r.who===j.who)?.key;
 const fresh=k=>!recent.includes(k)&&lastForGuest!==k;
 const candidates=focus.filter(fresh);
 let pool=candidates;
 if(j.errors&&!pool.length){
  pool=focus.filter(k=>k!==recent[0]&&k!==lastForGuest)
 }else if(!j.errors){
  const also=common.filter(fresh);
  if(!pool.length||(!j.revised&&also.length&&praiseRecent.length&&Math.random()<.22))pool=also
 }
 if(!pool.length)pool=focus.filter(k=>k!==recent[0]);
 if(!pool.length)pool=common.filter(k=>k!==recent[0]);
 const key=pool[Math.floor(Math.random()*pool.length)];
 praiseRecent=[{who:j.who,key},...praiseRecent].slice(0,8);
 try{localStorage.setItem('pawport.praise',JSON.stringify(praiseRecent))}catch{}
 return key
}
function praiseLink(){
 const count=record.filter(r=>r[3]).length;
 if(count)option('顾客好评 · 重听 '+count+' 句',()=>showPraise()).id='openPraise'
}
function showPraise(reveal=false,translated=false){
 menu('顾客好评 · '+shortLanguage(),!finished);
 add('点头像重听，试着听出顾客夸了什么。','sub');
 const list=make('div','praiseList');
 $('sheet').append(list);
 for(const [name,order,ok,k,who] of record.slice().reverse()){
  if(!ok||!k)continue;
  const row=make('section','praiseRow'),d=phrases[k],spoken=phraseText([k],lang);
  const head=make('button','praisePlay','<canvas width="128" height="128"></canvas><span><b>'+name+'</b><small>'+order+'</small></span><strong>▶ 重听</strong>');
  const line=make('div','praiseText',localized(d,lang)+(annotated()?'<i>'+pronunciation(d,lang)+'</i>':''));
  const gloss=make('div','praiseGloss',d[4]),actions=make('div','praiseActions');
  if(lang===3&&praiseNotes[k])gloss.append(make('small','',praiseNotes[k]));
  const play=speed=>{
   list.querySelectorAll('.current').forEach(el=>el.classList.remove('current'));
   row.classList.add('current');talk(spoken,speed)
  };
  head.onclick=()=>play(.91);
  badge(head.firstChild,who);
  const slow=make('button','praiseSlow','慢听');slow.onclick=()=>play(.68);actions.append(slow);
  function toggle(el,cls,title,show){
   const b=make('button',cls);
   function set(v){
    el.hidden=!v;b.textContent=(v?'收起':'显示')+title;b.setAttribute('aria-expanded',String(v))
   }
   set(show);b.onclick=()=>set(el.hidden);actions.append(b)
  }
  toggle(line,'praiseReveal','原文',reveal);toggle(gloss,'praiseTranslate','译文',translated);
  row.append(head,line,gloss,actions);list.append(row)
 }
 option(finished?'返回结算':'返回前台',finished?finishDay:dismiss,'main').id='closePraise'
 option('夸人怎么说 · 24 句',()=>studyPraise(true))
}

const praiseNotes={
 fragrant:'「芳」指闻起来香。',evenTea:'「平样」是一样，这里说三杯茶一样多。',
 teaSnack:'「茶配」就是喝茶时配的小吃。',drinkGood:'潮汕话里，喝茶也可以说「食茶」。',
 goodTaste:'「过」在这里表示很，「好食」就是好吃。',pretty:'「雅」可以用来夸东西漂亮。',
 servFast:'「猛」在这里是动作快。',allRight:'「着」是对，「拢总」是全部。',
 repaired:'「只摆」是这回，「着」是对。',welcomeBack:'「后摆」是下一回。'
};
const praiseSets=[
 ['茶桌','fragrant','evenTea','goodTea','teaSnack','drinkGood','skilled'],
 ['风味','goodTaste','tasty','dipGood','beefTender','fresh','justRight'],
 ['夸人','pretty','clever','fine','servFast','careful','great'],
 ['回应','lateAdd','repaired','fixed','allRight','welcomeBack','thanks']
];
function studyPraise(fromReviews=false,group=area===6||area===5?1:area===1||area>=7?0:2){
 menu('夸人怎么说 · '+shortLanguage(),!finished);
 add('先点一句听顾客怎么说，想跟读时再展开原文。','sub');
 const tabs=make('div','praiseTabs');$('sheet').append(tabs);
 const table=make('div','praiseStudy');$('sheet').append(table);
 praiseSets.forEach(([name],i)=>{
  const b=make('button','',name);
  b.setAttribute('aria-pressed',String(group===i));
  b.onclick=()=>studyPraise(fromReviews,i);tabs.append(b)
 });
 const samples=praiseSets[group].slice(1);
 samples.forEach((k,i)=>{
  const d=phrases[k],who=(group+i+3)%names.length,spoken=phraseText([k],lang);
  const card=make('section','studyCard');
  const hear=make('button','studyPlay','<canvas width="112" height="112"></canvas><b>'+d[4]+'</b><strong>▶ 听</strong>');
  badge(hear.firstChild,who);
  const reveal=make('button','studyShow','看原文');reveal.setAttribute('aria-expanded','false');
  const info=make('div','studyInfo','<b>'+localized(d,lang)+'</b>'+(annotated()?'<i>'+pronunciation(d,lang)+'</i>':''));
  info.hidden=true;
  const play=rate=>{
   table.querySelectorAll('.current').forEach(b=>b.classList.remove('current'));
   card.classList.add('current');talk(spoken,rate)
  };
  hear.onclick=()=>play(.91);
  const slow=make('button','studySlow','慢听');slow.onclick=()=>play(.68);info.append(slow);
  reveal.onclick=()=>{
   info.hidden=!info.hidden;
   if(!info.hidden&&!info.dataset.built){
    if(lang===3){
     if(praiseNotes[k])info.append(make('small','',praiseNotes[k]));
     info.append(listenCharacters(d,k))
    }
    info.dataset.built='yes'
   }
   reveal.setAttribute('aria-expanded',String(!info.hidden));reveal.textContent=info.hidden?'看原文':'收起';
   if(!info.hidden){play(.91);card.scrollIntoView({block:'nearest'})}
  };
  card.append(hear,reveal,info);table.append(card)
 });
 if(lang===3)add('点字听单字本调，再点头像听连读。','sub');
 option(fromReviews?'返回顾客好评':'返回值班手册',fromReviews?()=>showPraise():notebook,'main').id='closeStudyPraise'
}
