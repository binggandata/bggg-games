// 潮汕工夫茶。每份一款单丛，三杯共分一泡，茶点按份保留重复项。
const gongfu=(()=>{
 const teas=['gfHouse','gfDuck','gfHoney','gfGarden','gfOrchid','gfOsman','gfMagnolia','gfAlmond'];
 const treats=['gfLao','gfFuru','gfMung','gfCloud','gfSugar','gfPeanut','gfBergamot','gfOlive'];
 const cakes=['gfRed','gfChive','gfSalt','gfRat','gfPeach','gfChai','gfPng','gfTaro'];
 const tabs=[
  {title:'单丛',base:true,items:teas},
  {title:'茶配',items:treats},
  {title:'粿品',items:cakes}
 ];
 Object.assign(labels,{
  gfHouse:'凤凰单丛',gfDuck:'鸭屎香',gfHoney:'蜜兰香',gfGarden:'黄枝香',gfOrchid:'芝兰香',gfOsman:'桂花香',gfMagnolia:'玉兰香',gfAlmond:'杏仁香',
  gfLao:'朥饼',gfFuru:'腐乳饼',gfMung:'绿豆饼',gfCloud:'云片糕',gfSugar:'束砂',gfPeanut:'花生糖',gfBergamot:'老香黄',gfOlive:'甘草榄',
  gfRed:'红桃粿',gfChive:'韭菜粿',gfSalt:'咸水粿',gfRat:'鼠壳粿',gfPeach:'无米粿',gfChai:'菜头粿',gfPng:'甜粿',gfTaro:'芋粿'
 });
 const recipes=[
  ['gfDuck','gfLao'],
  ['gfHoney','gfMung'],
  ['gfGarden','gfFuru','gfRed'],
  ['gfHouse','gfSalt'],
  ['gfOrchid','gfCloud','gfChive'],
  ['gfOsman','gfLao','gfLao','gfSalt'],
  ['gfMagnolia','gfPeanut','gfRat'],
  ['gfAlmond','gfOlive','gfRed','gfChai'],
  ['gfDuck','gfMung','gfMung','gfPng','gfTaro'],
  ['gfOsman','gfCloud'],
  ['gfOrchid','gfFuru'],
  ['gfMagnolia','gfRed'],
  ['gfAlmond','gfSugar'],
  ['gfGarden','gfBergamot'],
  ['gfHouse','gfPeach'],
  ['gfDuck','gfChive'],
  ['gfHoney','gfOlive'],
  ['gfHoney','gfSugar','gfChai'],
  ['gfOsman','gfMung','gfTaro'],
  ['gfAlmond','gfBergamot','gfPng'],
  ['gfHouse','gfFuru','gfFuru','gfPeach'],
  ['gfGarden','gfLao','gfBergamot','gfRat'],
  ['gfMagnolia','gfCloud','gfOlive','gfSalt'],
  ['gfOrchid','gfPeanut','gfSugar','gfRed','gfChive']
 ];
 const devices=['冲罐','茶盘'],snacks=[...treats,...cakes],limit=4;
 function changeRequest(a){return [[...a,'gfPeanut'],'gfExtra']}
 const keys=a=>gongfuKeys(a);
 const answer=a=>a[0];
 function request(i){
  const a=recipes[i].slice();
  return {a,keys:keys(a),answer:answer(a)}
 }
 // 前两轮巡茶，末轮点茶。三杯同时上涨，长按逐帧累加，轻点每次推进一轮。
 const rounds=3;
 const poured=w=>w.pour??0;
 const progress=w=>poured(w)/rounds;
 const canPour=w=>!!(w.item&&w.where===1&&w.step&&!w.finish&&poured(w)<rounds);
 function pour(w,amount=1){
  if(!canPour(w)||!Number.isFinite(amount)||amount<=0)return poured(w);
  const volume=Math.min(rounds,poured(w)+amount),whole=Math.round(volume);
  // 避免逐帧累加得到 1.999999… 时仍显示第一轮进度。
  w.pour=whole&&Math.abs(whole-volume)<1e-8?whole:volume;
  return w.pour
 }
 function ready(w){
  return !!(w.item&&w.step&&!w.finish&&(w.where===1||w.where===3)&&poured(w)===rounds&&w.parts.length&&w.parts.length<=limit)
 }
 function describe(w){
  if(!w.item)return '';
  const amounts=new Map();
  for(const k of w.parts)amounts.set(k,(amounts.get(k)||0)+1);
  const items=Array.from(amounts,([k,n])=>labels[k]+(n>1?'×'+n:''));
  return [labels[w.item],...items].join(' ')
 }
 function actionLabel(i,w){
  if(w.where!==i)return devices[i];
  if(!i)return w.finish?'冲泡中':w.step?'移到茶盘':'点此冲水';
  if(canPour(w))return (poured(w)<2?'按住巡茶':'按住点茶')+' '+Math.floor(poured(w))+'/3';
  return ready(w)?'移到托盘':'摆放茶点'
 }
 function guide(j){
  const w=j.work;
  if(j.askNeeded&&!j.asked)return '客人还没说喝什么茶，点「追问」。';
  if(!w.item)return '选茶叶，拖到左侧冲罐。';
  if(w.finish)return '正在泡茶，等茶泡好再出汤。';
  if(w.where===0)return w.step?'茶泡好了，把冲罐移到右侧分茶。':'点左侧冲罐，冲水泡茶。';
  if(w.where===3)return '点金铃上茶，或点托盘取回补茶点。';
  if(canPour(w))return poured(w)<2?'按住右侧自动分茶，也可轻点三次。':'还差最后一轮，点茶分匀三杯。';
  if(!w.parts.length)return '从「茶配」或「粿品」选茶点摆到右侧。';
  if(w.parts.length===limit)return '茶点已满，核对后移到交付托盘。';
  return '同款可再加一份，点齐后移到交付托盘。'
 }
 function feedback(j){
  const w=j.work;
  if(w.item!==j.a[0])return ['茶选错了，丢弃整份，重新泡'+labels[j.a[0]]+'。',j.a[0]];
  const need=j.a.slice(1);
  for(const k of w.parts){
   const i=need.indexOf(k);
   if(i<0)return ['多放了'+labels[k]+'，请丢弃整份重做。',k];
   need.splice(i,1)
  }
  if(!need.length)return null;
  const k=need[0],n=need.filter(x=>x===k).length;
  return ['还缺'+n+'份'+labels[k]+'，摆在右侧。',k]
 }
 function discard(j){
  if(!j||j.sold||j.gone)return {bad:'这笔订单已经结束。'};
  if(!j.work.item)return {bad:'还没有可以丢弃的茶点。'};
  if(j.work.finish)return {bad:'请等泡好茶再丢弃。'};
  j.work=emptyWork();j.past.length=0;j.rackTab=0;
  return {msg:'已丢弃整份茶点，请重新选茶。'}
 }
 function apply(j,src,d,now){
  const w=j.work,bad=msg=>({bad:msg}),ok=(msg='')=>({msg});
  if(j.sold||j.gone)return bad('这笔订单已经结束。');
  if(d===4)return src==='work'?discard(j):bad('请拖入整份茶点，不能单扔原料。');
  if(w.finish)return bad('茶还在冲泡，请稍等。');
  if(w.where===3){
   if(src!=='work'||d!==1)return bad('先点托盘，把茶点取回右侧。');
   w.where=1;return ok()
  }
  if(d===3){
   if(src!=='work'||!ready(w))return bad(guide(j));
   w.where=3;return ok()
  }
  if(d!==0&&d!==1)return bad('请放到冲罐或右侧茶盘。');
  if(teas.includes(src)){
   if(w.item)return bad('换茶要丢弃整份重做。');
   if(d!==0)return bad('请把茶叶放到左侧冲罐。');
   w.item=src;w.origin=1;w.where=0;w.pour=0;
   return ok()
  }
  if(!w.item)return bad('请先选茶叶，放到左侧冲罐。');
  if(src==='press'&&d===0&&w.where===0&&!w.step){
   w.start=now;w.finish=now+1.8;
   return ok()
  }
  if(src==='work'&&w.where===0&&d===1){
   if(!w.step)return bad('先点冲罐，冲水泡茶。');
   w.where=1;j.rackTab=1;return ok()
  }
  if(src==='press'&&d===1&&canPour(w)){
   pour(w);return ok()
  }
  if(src==='work'&&w.where===1&&d===0)return bad('泡好的茶不能倒回冲罐。');
  if(snacks.includes(src)){
   if(!w.step||w.where!==1)return bad('先泡好茶，把冲罐移到右侧。');
   if(canPour(w))return bad('先按住右侧分满三杯，再上茶点。');
   if(d!==1)return bad('请把茶点放到右侧。');
   if(w.parts.length>=limit)return bad('茶点已满，放错请丢弃整份。');
   w.count=w.parts.push(src);
   const n=w.parts.filter(k=>k===src).length;
   return ok(labels[src]+' ×'+n+'，茶点共 '+w.count+' 份。')
  }
  return bad(guide(j))
 }
 function nextAction(j,choose,station,tray){
  const w=j.work;
  if(!w.item)return choose(j.a[0],0);
  const err=feedback(j);
  if(err&&err[0].includes('丢弃'))return ['trash',err[0]];
  if(w.where===0)return w.step?station(1,'茶泡好了，点右侧茶盘。'):station(0,'点左侧冲罐，冲水泡茶。');
  if(canPour(w))return station(1,'按住右侧分茶，或轻点至三杯都满。');
  return err?choose(err[1],1,err[0]):tray
 }
 return {
  area:['工夫茶馆','潮汕工夫茶馆','听茶名，分三杯，配茶点','茶炉上的水刚烧开，客人围坐在茶盘旁。','#8c502d'],
  devices,tabs,recipes,request,answer,keys,changeRequest,
  canPour,pour,progress,ready,describe,actionLabel,guide,feedback,discard,apply,nextAction,
  notes:['茶盘下的号码','客人把几组数字记在茶单上，托你送去星光街的练习票柜台。','一张茶单','彩票店'],
  instructions:[
   '选茶叶拖到左侧冲罐。客人没说茶名时，点「追问」。',
   '点冲罐冲水，等茶泡好，把冲罐移到右侧茶盘。',
   '按住茶盘分茶，松手暂停。也可轻点三次，巡茶两轮、点茶一轮，三杯分匀。',
   '从「茶配」和「粿品」取一至四份茶点摆到右侧，移到交付托盘后按铃。漏放可以补，放错或多放请整份丢弃。'
  ]
 }
})();
materials[8]=gongfu.tabs.flatMap(t=>t.items);
practice[8]=gongfu;
areas.push(gongfu.area);devices.push(gongfu.devices);notes.push(gongfu.notes);rackTabs.push(gongfu.tabs);
lessonTopics.push('茶叶 · 分茶 · 茶点');lessonPath.push(8);
