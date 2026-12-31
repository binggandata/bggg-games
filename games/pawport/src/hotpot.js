// 汤底固定为牛骨清汤。每份一款主菜，配菜可以分批涮，蘸料只进右侧小碟。
const hotpot=(()=>{
 const mains=['diaolong','chiren','wuhuazhi','beefBall','snowBeef','leanBeef','sanhuazhi','tendonBall','tongue','tripe','chibing','brisket'];
 const sides=['riceNoodles','lettuce','daikon','tofu','babyCabbage','enoki','corn','beanRoll','taro','lotus','yam','vermicelli'];
 const dips=['shacha','puning','garlic','chili','soySauce','fishSauce','celery','cilantro','chiliOil','vinegar','scallion','sesame'];
 // DB4451/T 9—2024 §6.2.2 table 5. [default for automatic cooking, unit, min, max].
 // The two kinds of balls are pre-cooked. Timings are for a simulated order.
 const timing={
  diaolong:[12,'秒',10,12],chiren:[12,'秒',10,12],wuhuazhi:[15,'秒',12,15],beefBall:[3,'分钟',3,5],
  snowBeef:[12,'秒',10,12],leanBeef:[10,'秒',10,12],sanhuazhi:[15,'秒',12,15],tendonBall:[5,'分钟',3,5],
  tongue:[15,'秒',15,20],tripe:[8,'秒',8,10],chibing:[12,'秒',10,12],brisket:[3,'分钟',3,5]
 };
 const range=k=>{const [,unit,min,max]=timing[k];return min+'～'+max+' '+unit};
 const weight=k=>['beefBall','tendonBall'].includes(k)?'150～200 克':'100～125 克';
 const numberKey=n=>n<10?'digit'+n:'lotN'+n;
 Object.assign(labels,{
  diaolong:'吊龙',chiren:'匙仁',wuhuazhi:'五花趾',beefBall:'牛肉丸',
  riceNoodles:'粿条',lettuce:'生菜',daikon:'白萝卜',tofu:'豆腐',
  shacha:'沙茶酱',puning:'普宁豆酱',garlic:'蒜蓉',chili:'辣椒',
  snowBeef:'雪花肉',leanBeef:'嫩肉',sanhuazhi:'三花趾',tendonBall:'牛筋丸',
  tongue:'牛舌',tripe:'牛百叶',chibing:'匙柄',brisket:'胸口朥',
  babyCabbage:'娃娃菜',enoki:'金针菇',corn:'玉米',beanRoll:'响铃卷',
  taro:'芋头',lotus:'藕片',yam:'淮山',vermicelli:'粉丝',
  soySauce:'酱油',fishSauce:'鱼露',celery:'芹菜末',cilantro:'香菜',
  chiliOil:'辣椒油',vinegar:'香醋',scallion:'葱花',sesame:'白芝麻'
 });
 Object.assign(phrases,{
  hotpotWant:['Quiero','I’d like','我要','ngo5 jiu3','我要'],
  hotpotAnd:['y','and','同','tung4','和'],
  snowBeef:['carne veteada','marbled beef','雪花牛肉','syut3 faa1 ngau4 juk6','雪花肉'],
  leanBeef:['carne magra','lean beef','嫩牛肉','nyun6 ngau4 juk6','嫩肉'],
  sanhuazhi:['morcillo delantero','beef foreshank','三花趾','saam1 faa1 zi2','三花趾'],
  tendonBall:['albóndigas con tendón','beef tendon balls','牛筋丸','ngau4 gan1 jyun2','牛筋丸'],
  tongue:['lengua de res','beef tongue','牛脷','ngau4 lei6','牛舌'],
  tripe:['callos de res','beef tripe','牛柏葉','ngau4 paak3 jip6','牛百叶'],
  chibing:['paleta de res','flat iron steak','匙柄','ci4 beng3','匙柄'],
  brisket:['grasa de pecho','brisket fat','牛胸油','ngau4 hung1 jau4','胸口朥'],
  babyCabbage:['col china','baby napa cabbage','娃娃菜','waa1 waa1 coi3','娃娃菜'],
  enoki:['setas enoki','enoki mushrooms','金菇','gam1 gu1','金针菇'],
  corn:['maíz','corn','粟米','suk1 mai5','玉米'],
  beanRoll:['rollitos de tofu','bean curd rolls','響鈴卷','hoeng2 ling4 gyun2','响铃卷'],
  taro:['taro','taro','芋頭','wu6 tau4','芋头'],
  lotus:['raíz de loto','lotus root','蓮藕片','lin4 ngau5 pin2','藕片'],
  yam:['ñame chino','Chinese yam','淮山','waai4 saan1','淮山'],
  vermicelli:['fideos de cristal','glass noodles','粉絲','fan2 si1','粉丝'],
  soySauce:['con salsa de soja','with soy sauce','配豉油','pui3 si6 jau4','配酱油'],
  fishSauce:['con salsa de pescado','with fish sauce','配魚露','pui3 jyu4 lou6','配鱼露'],
  celery:['apio picado','chopped celery','芹菜粒','kan4 coi3 nap1','芹菜末'],
  cilantro:['cilantro','cilantro','芫茜','jyun4 sai1','香菜'],
  chiliOil:['con aceite de chile','with chili oil','配辣椒油','pui3 laat6 ziu1 jau4','配辣椒油'],
  vinegar:['con vinagre negro','with black vinegar','配香醋','pui3 hoeng1 cou3','配香醋'],
  scallion:['cebolleta','scallions','蔥花','cung1 faa1','葱花'],
  sesame:['sésamo blanco','white sesame','白芝麻','baak6 zi1 maa4','白芝麻'],
  askSeconds:['¿Cuántos segundos se cocina esta carne?','How many seconds should I cook this for?','呢碟要淥幾多秒呀？','ni1 dip6 jiu3 luk6 gei2 do1 miu5 aa3?','这盘肉要涮几秒？'],
  askMinutes:['¿Cuántos minutos tarda esto?','How many minutes does this take?','呢碟要煮幾多分鐘呀？','ni1 dip6 jiu3 zyu2 gei2 do1 fan1 zung1 aa3?','这盘要煮几分钟？'],
  lotN10:['diez','ten','十','sap6','10'],
  diaolong:['lomo de res','beef loin','吊龍','diu3 lung4','吊龙'],
  chiren:['aguja de res','chuck eye','匙仁','ci4 jan4','匙仁'],
  wuhuazhi:['jarrete de res','beef shank','五花趾','ng5 faa1 zi2','五花趾'],
  beefBall:['albóndigas de res','beef balls','牛肉丸','ngau4 juk6 jyun2','牛肉丸'],
  riceNoodles:['fideos de arroz','rice noodles','粿條','gwo2 tiu4','粿条'],
  lettuce:['lechuga','lettuce','生菜','saang1 coi3','生菜'],
  daikon:['rábano blanco','white radish','白蘿蔔','baak6 lo4 baak6','白萝卜'],
  tofu:['tofu','tofu','豆腐','dau6 fu6','豆腐'],
  shacha:['con salsa shacha','with shacha sauce','配沙茶醬','pui3 saa1 caa4 zoeng3','配沙茶酱'],
  puning:['con salsa de Puning','with Puning bean sauce','配普寧豆醬','pui3 pou2 ning4 dau6 zoeng3','配普宁豆酱'],
  garlic:['ajo picado','minced garlic','蒜蓉','syun3 jung4','蒜蓉'],
  chili:['chile','chili','辣椒','laat6 ziu1','辣椒'],
  hotpotExtra:['con ajo también','add garlic too','加埋蒜蓉','gaa1 maai4 syun3 jung4','再加蒜蓉']
 });
 const recipes=[
  ['diaolong','shacha'],
  ['beefBall','lettuce','shacha'],
  ['chiren','riceNoodles','puning'],
  ['wuhuazhi','daikon','shacha'],
  ['diaolong','tofu','puning'],
  ['beefBall','lettuce','riceNoodles','shacha'],
  ['chiren','tofu','puning','chili'],
  ['wuhuazhi','daikon','lettuce','shacha','garlic'],
  ['diaolong','riceNoodles','tofu','puning','chili'],
  ['snowBeef','babyCabbage','shacha'],
  ['leanBeef','enoki','soySauce'],
  ['sanhuazhi','corn','puning'],
  ['tendonBall','beanRoll','shacha'],
  ['tongue','lotus','chiliOil'],
  ['tripe','vermicelli','vinegar'],
  ['chibing','yam','soySauce'],
  ['brisket','taro','fishSauce'],
  ['chibing','beanRoll','puning'],
  ['leanBeef','babyCabbage','shacha'],
  ['snowBeef','lotus','shacha','scallion'],
  ['tendonBall','enoki','fishSauce','celery'],
  ['tripe','lettuce','chiliOil','sesame'],
  ['tongue','vermicelli','soySauce','cilantro'],
  ['sanhuazhi','yam','vinegar','garlic'],
  ['brisket','corn','fishSauce','chili'],
  ['leanBeef','taro','shacha','celery'],
  ['wuhuazhi','beanRoll','puning','cilantro']
 ];
 // 原单逐词点读，追问时整句答出酱和加料。
 const dipAnswers={shacha:{garlic:'hotpotShachaGarlic'},puning:{garlic:'hotpotPuningGarlic',chili:'hotpotPuningChili'}};
 for(const a of recipes){
  const [sauce,extra]=a.filter(k=>dips.includes(k));
  if(extra)(dipAnswers[sauce]??={})[extra]??='combo_'+sauce+'_'+extra
 }
 for(const [sauce,extras] of Object.entries(dipAnswers)){
  for(const [extra,key] of Object.entries(extras)){
   phrases[key]=phrases[sauce].map((text,i)=>[text,phrases.hotpotAnd[i],phrases[extra][i]].join(i===2||i===4?'':' '))
  }
 }
 const sauces=w=>w.parts.filter(k=>dips.includes(k));
 const solids=a=>a.filter(k=>!dips.includes(k));
 // parts 始终为 [主菜, ...配菜, ...蘸料]。count 只记录已经捞上盘的肉菜数量。
 const plated=w=>w.parts.slice(0,w.count);
 const inPot=w=>solids(w.parts).slice(w.count);
 const ready=w=>!!(w.item&&!w.finish&&w.step&&w.count&&!inPot(w).length&&sauces(w).length&&(w.where===1||w.where===3));
 const keys=a=>{
  const food=solids(a),[sauce,extra]=a.slice(food.length);
  const list=['hotpotWant',food[0]];
  for(let i=1;i<food.length;i++)list.push(i===food.length-1?'hotpotAnd':',',food[i]);
  list.push(sauce);
  if(extra)list.push('hotpotAnd',extra);
  return list
 };
 const answer=a=>{
  const [sauce,extra]=a.slice(solids(a).length);
  return extra?dipAnswers[sauce][extra]:sauce
 };
 function feedback(j){
  const w=j.work;
  if(w.item!==j.a[0])return ['主菜不对，丢弃这份，重新下'+labels[j.a[0]]+'。',j.a[0]];
  const extra=w.parts.find(k=>!j.a.includes(k));
  if(extra)return ['多放了'+labels[extra]+'，请丢弃整份重做。',extra];
  const missing=j.a.find(k=>!w.parts.includes(k));
  if(!missing)return null;
  return [sides.includes(missing)?'还缺'+labels[missing]+'，放到左锅烫熟再捞起。':'蘸料少了'+labels[missing]+'，加到右侧小碟。',missing]
 }
 function discard(j){
  if(!j||j.sold||j.gone)return {bad:'这笔订单已经结束。'};
  if(!j.work.item)return {bad:'还没有可以丢弃的食物。'};
  if(j.work.finish)return {bad:'请等这一锅涮好再丢弃。'};
  j.work=emptyWork();j.past.length=0;j.rackTab=0;
  return {msg:'锅里和盘里的食物已丢弃，请重新选主菜。'}
 }
 function guide(j){
  const w=j.work;
  if(j.askNeeded&&!j.asked)return '顾客没说蘸什么，点「追问」。';
  if(!w.item)return '左右翻页选主菜，拖进左边的清汤锅。';
  if(w.finish)return '正在涮煮，等煮好后再捞起。';
  if(w.where===3)return '点金铃交付，或点托盘拿回右边调整。';
  if(w.where===0){
   if(w.step)return '已煮好，点「捞起装盘」或拖到右边。';
   return w.count?'盘里的菜会保留，点铜锅烫熟新配菜。':'可一起下配菜，点左边的铜锅涮熟。'
  }
  if(!sauces(w).length)return '蘸料放右侧小碟。漏了配菜可另下左锅。';
  return '核对后移到托盘。多放了只能整份丢弃。'
 }
 function apply(j,src,d,now){
  const w=j.work,bad=msg=>({bad:msg}),ok=(msg='')=>({msg});
  if(d===4)return src==='work'?discard(j):bad('请把正在做的这份菜拖到垃圾桶。');
  if(w.finish)return bad('这一锅还在涮，请等涮好再操作。');
  if(d===3){
   if(src!=='work'||!ready(w))return bad(guide(j));
   w.where=3;return ok()
  }
  if(d!==0&&d!==1)return bad('请放到左边的铜锅或右边的装盘台。');
  if(w.where===3){
   if(src!=='work'||d!==1)return bad('先点托盘，把这份菜取回右侧。');
   w.where=1;j.rackTab=2;return ok()
  }
  if(mains.includes(src)){
   if(w.item)return bad('每份只选一道主菜。选错请丢弃整份重做。');
   if(d!==0)return bad('主菜先放到左侧的牛骨清汤锅。');
   w.item=src;w.parts.push(src);w.where=0;w.origin=1;j.rackTab=1;
   return ok()
  }
  if(!w.item)return bad('先从「主菜」选一份肉放入左锅。');
  if(sides.includes(src)){
   if(d!==0)return bad('把配菜放进左锅，烫熟后再装盘。');
   if(w.where===0&&w.step)return bad('先把煮好的捞到右边，再下新配菜。');
   if(w.parts.includes(src))return bad('已经放了'+labels[src]+'，无需重复添加。');
   const n=solids(w.parts).length;
   if(n>=3)return bad('每份最多两种配菜。选错请丢弃整份重做。');
   w.parts.splice(n,0,src);w.where=0;w.step=0;j.rackTab=1;return ok()
  }
  if(dips.includes(src)){
   if(w.where!==1||d!==1)return bad('先把锅里的菜捞到右边，蘸料放右侧小碟。');
   if(w.parts.includes(src))return bad('蘸料碟里已有'+labels[src]+'。');
   if(sauces(w).length>=2)return bad('最多两种蘸料。加错请丢弃整份重做。');
   w.parts.push(src);j.rackTab=2;return ok()
  }
  if(src==='press'&&d===0&&w.where===0&&!w.step){
   const [normal,unit]=timing[w.item],value=w.cookFor??normal;
   w.start=now;w.finish=now+(w.count?1.5:unit==='秒'?value/5:value);return ok()
  }
  if(src==='work'&&d===1&&w.where===0){
   if(!w.step)return bad('先点铜锅，涮熟后才能装盘。');
   w.count=solids(w.parts).length;w.where=1;j.rackTab=2;return ok()
  }
  if(src==='work'&&d===0&&w.where===1)return bad('熟菜留在盘里，把新配菜直接放进左锅。');
  return bad(guide(j))
 }
 function nextAction(j,choose,station,tray){
  const w=j.work;
  if(!w.item)return choose(j.a[0],0);
  const err=feedback(j);
  if(err&&err[0].includes('丢弃'))return ['trash',err[0]];
  if(w.where===0&&w.step)return station(1,'已涮好，点右侧装盘台捞起。');
  if(err&&sides.includes(err[1]))return choose(err[1],0);
  if(w.where===0)return station(0,'食材已经下锅，点左边的铜锅涮熟。');
  return err?choose(err[1],1):tray
 }
 return {
  tabs:[{title:'主菜',base:true,items:mains},{title:'配菜',base:true,items:sides},{title:'蘸料',items:dips}],
  area:['牛肉火锅店','潮汕牛肉火锅店','听部位和配菜，涮肉调蘸料','铜锅里的牛骨清汤冒着热气，来客等着你涮一盘鲜牛肉。','#ad4628'],
  devices:['牛骨清汤锅','装盘台'],
  qa:['¿Qué salsa quiere?','Which sauce would you like?','想要咩醬呀？','soeng2 jiu3 me1 zoeng3 aa3','想要什么蘸料？'],
  notes:['铜锅边的小纸条','打烊时，最后一位客人把一串数字写在菜单背面。明天去星光街，听听店主怎样念出它们。','写着号码的菜单','彩票店'],
  instructions:[
   '用两侧箭头翻页，从「主菜」里选一份放进左锅。需要配菜时，可一起放入，最多两种。',
   '点铜锅。偶尔有顾客问涮多久，按标好的单位回复范围内的整数。点「查时长」或「值班手册」查表。',
   '模拟倒计时结束后，点「捞起装盘」或把熟菜拖到右边。漏放的配菜也能另外下锅。',
   '从「蘸料」选酱料，放进右侧小碟。最多两种，先后顺序不限。',
   '整盘移到托盘后按铃交付。多放或选错时，拖到左下角垃圾桶，开盖后松手丢弃。'
  ],
  timing,range,weight,numberKey,recipes,
  timeSlots(total){
   // One 10% draw per guest until the first hit. No forced questions or rerolls.
   for(let id=0;id<total;id++)if(Math.random()<.10)return new Set([id]);
   return new Set()
  },
  request(i){const a=recipes[i].slice();return {a,keys:keys(a),answer:answer(a)}},
  changeRequest(a){return [[...a,'garlic'],'hotpotExtra']},
  answer,keys,ready,guide,feedback,apply,discard,nextAction,inPot,plated,sauces,
  describe(w){
   if(!w.item)return '';
   const short={riceNoodles:'粿条',daikon:'萝卜',shacha:'沙茶',puning:'豆酱'};
   return w.parts.map(k=>short[k]||labels[k]).join(' ')
  },
  actionLabel(i,w){
   if(!i&&w.where===0)return w.finish?'涮煮中':w.step?'捞起装盘':w.count?'烫熟配菜':'点此涮煮';
   if(i===1&&w.where===1)return ready(w)?'移到托盘':'放入蘸料';
   return hotpot.devices[i]
  },
  icon(k){hotpotIcon(k)},
  objectAt(x,y,w,ghost){hotpotOrderArt(x,y,w,ghost)}
 }
})();
practice[6]=hotpot;
areas.push(hotpot.area);devices.push(hotpot.devices);notes.push(hotpot.notes);
qa.push(hotpot.qa);rackTabs.push(hotpot.tabs);materials.push(hotpot.tabs.flatMap(t=>t.items));
lessonTopics.push('牛肉部位 · 配菜 · 蘸料 · 涮肉时间');lessonPath.push(6);
