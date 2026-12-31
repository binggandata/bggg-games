// 一单一壶茶。点心按份保留重复项，出餐时只核对种类和份数。
const yumcha=(()=>{
 const teas=['ycPuer','ycTie','ycShou','ycJu','ycMix','ycWater','ycJas','ycLong'];
 const steamed=['ycHar','ycSiu','ycFeet','ycPork','ycBun','ycRice','ycCustard','ycRoll'];
 const baked=['ycTurnip','ycTart','ycSpring','ycPuff','ycBall','ycTaro','ycGold','ycDumpling'];
 const tabs=[
  {title:'茶水',base:true,items:teas},
  {title:'蒸点',items:steamed},
  {title:'煎焗',items:baked}
 ];
 Object.assign(labels,{
  ycPuer:'普洱',ycTie:'铁观音',ycShou:'寿眉',ycJu:'菊花',ycMix:'菊普',ycWater:'水仙',ycJas:'香片',ycLong:'龙井',
  ycHar:'虾饺',ycSiu:'烧卖',ycFeet:'凤爪',ycPork:'排骨',ycBun:'叉烧包',ycRice:'糯米鸡',ycCustard:'流沙包',ycRoll:'鲜虾肠粉',
  ycTurnip:'萝卜糕',ycTart:'蛋挞',ycSpring:'春卷',ycPuff:'叉烧酥',ycBall:'煎堆',ycTaro:'芋角',ycGold:'马蹄糕',ycDumpling:'煎饺'
 });
 const recipes=[
  ['ycPuer','ycHar'],
  ['ycTie','ycSiu'],
  ['ycShou','ycFeet','ycTurnip'],
  ['ycJu','ycTart'],
  ['ycMix','ycPork','ycTurnip'],
  ['ycWater','ycHar','ycHar','ycSiu'],
  ['ycJas','ycRoll','ycPuff'],
  ['ycLong','ycRice','ycSpring','ycDumpling'],
  ['ycPuer','ycSiu','ycSiu','ycFeet','ycTurnip'],
  ['ycWater','ycPork'],
  ['ycMix','ycFeet'],
  ['ycJas','ycBun'],
  ['ycLong','ycRoll'],
  ['ycShou','ycCustard'],
  ['ycTie','ycRice'],
  ['ycPuer','ycTurnip'],
  ['ycJu','ycGold'],
  ['ycJas','ycHar','ycSpring'],
  ['ycLong','ycDumpling','ycGold'],
  ['ycWater','ycFeet','ycTaro'],
  ['ycMix','ycBun','ycBun','ycTart'],
  ['ycTie','ycRice','ycPork','ycSpring'],
  ['ycJu','ycCustard','ycBall','ycGold'],
  ['ycShou','ycHar','ycRoll','ycTaro','ycPuff'],
  ['ycPuer','ycBun','ycRoll','ycBall','ycTart']
 ];
 const answer=a=>a[0],keys=a=>yumchaKeys(a);
 function request(i){
  const a=recipes[i].slice();
  return {a,keys:keys(a),answer:answer(a)}
 }
 function changeRequest(a){return [[...a,'ycTart'],'ycExtra']}
 const devices=['冲茶位','点心车'];
 const limit=4;
 const unit=k=>steamed.includes(k)&&k!=='ycRoll'?'笼':'份';
 // 茶名只在 item，parts 逐份存点心。退回和改口时 origin 始终指向点心车。
 function ready(w){
  return !!(w.item&&w.step&&!w.finish&&(w.where===1||w.where===3)&&w.parts.length&&w.parts.length<=limit)
 }
 function describe(w){
  if(!w.item)return '';
  const counts=new Map();
  for(const k of w.parts)counts.set(k,(counts.get(k)||0)+1);
  return [labels[w.item],...Array.from(counts,([k,n])=>labels[k]+(n>1?'×'+n:''))].join(' ')
 }
 function actionLabel(i,w){
  if(w.where!==i)return devices[i];
  if(!i)return w.finish?'冲泡中':w.step?'移到点心车':'点此冲茶';
  return ready(w)?'移到托盘':'摆放点心'
 }
 function guide(j){
  const w=j.work;
  if(j.askNeeded&&!j.asked)return '客人还没说喝什么茶，点「追问」。';
  if(!w.item)return '从「茶水」选茶叶，拖到左边冲茶位。';
  if(w.finish)return '茶还在冲泡，等泡好再移到右边。';
  if(w.where===0)return w.step?'茶泡好了，把茶壶拖到点心车。':'点左边冲茶位，泡一壶茶。';
  if(w.where===3)return '点金铃上茶，或点托盘取回补点心。';
  if(!w.parts.length)return '从「蒸点」或「煎焗」选点心，拖到右边。';
  if(w.parts.length===limit)return '四份已满，核对后移到交付托盘。';
  return '同款可再加一份，点齐后移到交付托盘。'
 }
 function feedback(j){
  const w=j.work;
  if(w.item!==j.a[0])return ['茶选错了，丢弃整份，重新泡'+labels[j.a[0]]+'。',j.a[0]];
  // 每摆一份只划掉一份，先查错放和多放，再提示能补的缺项。
  const need=j.a.slice(1);
  for(const k of w.parts){
   const i=need.indexOf(k);
   if(i<0)return ['多放了'+labels[k]+'，请丢弃整份重做。',k];
   need.splice(i,1)
  }
  if(!need.length)return null;
  const k=need[0],n=need.filter(x=>x===k).length;
  return ['还缺'+n+unit(k)+labels[k]+'，放到右侧点心车。',k]
 }
 function discard(j){
  if(!j||j.sold||j.gone)return {bad:'这笔订单已经结束。'};
  if(!j.work.item)return {bad:'还没有可以丢弃的茶点。'};
  if(j.work.finish)return {bad:'请等冲泡结束再丢弃。'};
  j.work=emptyWork();j.past.length=0;j.rackTab=0;
  return {msg:'已丢弃整份茶点，请重新选茶。'}
 }
 function apply(j,src,d,now){
  const w=j.work,bad=msg=>({bad:msg}),ok=(msg='')=>({msg});
  if(j.sold||j.gone)return bad('这笔订单已经结束。');
  if(d===4)return src==='work'?discard(j):bad('请拖入做好的茶点，不能单扔原料。');
  if(w.finish)return bad('茶还在冲泡，请稍等。');
  if(w.where===3){
   if(src!=='work'||d!==1)return bad('先点托盘，把茶点取回点心车。');
   w.where=1;return ok()
  }
  if(d===3){
   if(src!=='work'||!ready(w))return bad(guide(j));
   w.where=3;return ok()
  }
  if(d!==0&&d!==1)return bad('请放到冲茶位或点心车。');
  if(teas.includes(src)){
   if(w.item)return bad('一单一壶茶，换茶要丢弃整份重做。');
   if(d!==0)return bad('请把茶叶放到左侧冲茶位。');
   w.item=src;w.origin=1;w.where=0;
   return ok()
  }
  if(!w.item)return bad('请先选茶叶，放到左侧冲茶位。');
  if(src==='press'&&d===0&&w.where===0&&!w.step){
   w.start=now;w.finish=now+1.8;
   return ok()
  }
  if(src==='work'&&w.where===0&&d===1){
   if(!w.step)return bad('先点左侧冲茶位泡茶。');
   w.where=1;j.rackTab=1;return ok()
  }
  if(src==='work'&&w.where===1&&d===0)return bad('茶已经泡好，不能倒回冲茶位。');
  if(steamed.includes(src)||baked.includes(src)){
   if(!w.step||w.where!==1)return bad('先泡好茶，把茶壶移到点心车。');
   if(d!==1)return bad('请把点心放到右侧点心车。');
   if(w.parts.length>=limit)return bad('点心车最多放四份，放错请丢弃整份。');
   w.count=w.parts.push(src);
   const n=w.parts.filter(k=>k===src).length;
   return ok(labels[src]+' ×'+n+'，点心共 '+w.count+' 份。')
  }
  return bad(guide(j))
 }
 function nextAction(j,choose,station,tray){
  const w=j.work;
  if(!w.item)return choose(j.a[0],0);
  const err=feedback(j);
  if(err&&err[0].includes('丢弃'))return ['trash',err[0]];
  if(w.where===0)return w.step?station(1,'茶泡好了，点右侧点心车。'):station(0,'点左侧冲茶位泡茶。');
  return err?choose(err[1],1,err[0]):tray
 }
 return {
  area:['早茶茶楼','岭南早茶茶楼','冲茶、配点心，听清每款要几份','点心车推到桌边，客人正等着开茶。','#9c442a'],
  devices,tabs,recipes,request,answer,keys,changeRequest,
  ready,describe,actionLabel,guide,feedback,discard,apply,nextAction,
  notes:['茶单上的号码','一张茶单落在蒸笼旁，背面写着几组数字。带去星光街，听听店主怎么念。','一张茶单','彩票店'],
  instructions:[
   '从「茶水」选茶叶，拖到左侧冲茶位。客人没说茶名时，点「追问」。',
   '点冲茶位，等茶泡好后，把茶壶拖到右侧点心车。',
   '从「蒸点」和「煎焗」取点心，拖到点心车。每放一次加一份，同款可重复，共放一至四份。',
   '把整份茶点移到交付托盘，按铃上茶。漏了可以补，放错或多放要拖进垃圾桶，整份重做。'
  ]
 }
})();
materials[7]=yumcha.tabs.flatMap(t=>t.items);
practice[7]=yumcha;
areas.push(yumcha.area);devices.push(yumcha.devices);notes.push(yumcha.notes);rackTabs.push(yumcha.tabs);
lessonTopics.push('茶水 · 点心 · 笼与份');lessonPath.push(7);
