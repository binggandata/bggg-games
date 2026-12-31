// Five short listening contrasts for each front desk. Runs inside the pause
// dialog, so neither a customer's patience nor work in progress is consumed.
const contrasts=[
 [['p26','p62'],['p28','p82'],['p68','p86'],['red','green'],['copyDoc','sticker']],
 [['small','large'],['hot','ice'],['plain','double'],['milk','oat'],['honey','lemon']],
 [['one','round'],['garden','park'],['bay','port'],['bike','luggage'],['fast','returnFast']],
 [['bag','backpack'],['hat','scarf'],['l1','l3'],['gloves','boots'],['fragile','waterproof']],
 [['digit3','digit8'],['lotN13','lotN30'],['lotN14','lotN40'],['lotN15','lotN50'],['lotN19','lotN90']],
 [['apple','pear'],['marketTwo','marketThree'],['tomato','potato'],['paperBag','tote'],['price2','price12']],
 [['diaolong','wuhuazhi'],['chiren','beefBall'],['riceNoodles','lettuce'],['shacha','puning'],['garlic','chili']],
 [['ycPuer','ycMix'],['ycBasket1','ycBasket2'],['ycHar','ycDumpling'],['ycBun','ycPuff'],['ycTurnip','ycGold']],
 [['gfDuck','gfHoney'],['gfOsman','gfOrchid'],['gfLao','gfFuru'],['gfRed','gfSalt'],['gfChai','gfChive']]
];
function listeningPractice(){
 const rounds=contrasts[area],missed=[];
 function roundAt(n){
  menu(areas[area][0]+' · 听辨练习');
  if(n===rounds.length){
   add('首次听对 '+(n-missed.length)+' / '+n+' 组','note');
   if(missed.length){
    add('再听听刚才容易混淆的词。它们已收进值班手册。','sub');
    for(const k of missed)option(localized(phrases[k],lang)+'　'+phrases[k][4],()=>talk(localized(phrases[k],lang),.74))
   }else add('全对！回到前台，试试只听一遍就接单。','quote');
   option('再练一轮',listeningPractice)
  }else{
   const pair=rounds[n],correct=pair[Math.random()<.5?0:1];
   const play=rate=>talk(localized(phrases[correct],lang),rate);
   add(langs[lang]+'　·　第 '+(n+1)+' / '+rounds.length+' 题　·　计时已暂停','sub');
   const caption=add('听到的是哪一个？','quote');
   const row=make('div','row');$('sheet').append(row);
   row.append(option('再听一次',()=>play(.91)),option('慢听',()=>play(.68)));
   let revealed=false;
   const answers=pair.map(k=>option(phrases[k][4],()=>{
    if(revealed){talk(localized(phrases[k],lang),.81);return}
    revealed=true;
    const right=k===correct;
    if(!right){errors.add(correct);missed.push(correct)}
    caption.textContent=(right?'听对了！':'刚才听到的是「'+phrases[correct][4]+'」。')+'点下面两项对比发音。';
    pair.forEach((key,i)=>{
     const data=phrases[key],b=answers[i];
     b.classList.toggle('main',key===correct);
     b.innerHTML=(key===correct?'✓　':'')+data[4]+'<small>'+localized(data,lang)+(annotated()?'　'+pronunciation(data,lang):'')+'</small>'
    });
    play(.78);
    nextButton.hidden=false;nextButton.focus({preventScroll:true})
   },'compare'));
   const nextButton=option(n===rounds.length-1?'看结果':'下一题',()=>roundAt(n+1),'continueDrill');
   nextButton.hidden=true;
   play(.91)
  }
  option('返回前台',dismiss)
 }
 roundAt(0)
}
