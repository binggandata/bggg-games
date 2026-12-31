// Each hint names an actual control. Do not disclose a missing detail before the question.
const missingDetail=['印章颜色','杯型','张数','柜号','号码','包装','蘸料','茶名','茶名'];
const needsQuestion=j=>!!(j?.askNeeded&&!j.asked&&!j.sold);
const priceOpen=()=>area===5&&response?.[0]?.startsWith('price');
const askTip=()=>['ask','还缺'+missingDetail[area]+'，先点「追问」问清楚。'];
function nextAction(j){
 const {a,work:w}=j,[x,y,z]=a;
 const station=(i,msg)=>['m'+i,msg];
 const tray=['tray','点上方交付托盘，或把成品拖进去。'];
 const choose=(k,d,msg)=>{
  const t=tabFor(area,k),item=labels[k];
  if((j.rackTab??0)!==t)return ['tab'+t,'切到「'+rackTabs[area][t].title+'」，选「'+item+'」。'];
  if(pagedDesk()&&hotpotPage(j,t)!==itemPage(k)){
   const forward=hotpotPage(j,t)<itemPage(k);
   return [forward?'rackNext':'rackPrev','点'+(forward?'右':'左')+'箭头翻到第 '+(itemPage(k)+1)+' 页，选「'+item+'」。']
  }
  if(selected===k)return station(d,'已拿起'+item+'，点「'+devices[area][d]+'」。');
  return [k,msg||'把「'+item+'」放到'+devices[area][d]+'。']
 };
 if(needsQuestion(j))return priceOpen()?['ask','先回到原单，再追问包装。']:askTip();
 if(w.finish)return [null,guide(area,j)];
 if(atTray(w))return ['bell','点金铃，把托盘上的成品交给顾客。'];
 if(pagedDesk())return practice[area].nextAction(j,choose,station,tray);
 if(area===4){
  const digits=a.slice(0,-2),got=w.parts.slice(0,-2),code=digits.map(k=>labels[k]).join('');
  const wrong=got.some((k,i)=>k!==digits[i]);
  if(wrong||digits.length>got.length){
   if(w.where===1)return station(0,'号码要改成 '+code+'，点左边「返回改号」。');
   if(wrong)return station(0,'号码应是 '+code+'，按 ⌫ 删除末位。');
   const k=digits[got.length];
   return choose(k,0,'号码 '+code+'，拖「'+labels[k]+'」到左侧或直接按键。')
  }
  if(w.where===0)return station(1,'号码 '+code+' 已输好，点右侧「送去出票」。');
  for(const n of [-2,-1])if(a.at(n)!==w.parts.at(n))return choose(a.at(n),1);
  return w.step?tray:station(1,lottery.describe(w)+'，点右侧出票机打印。')
 }
 if(area===5){
  const need=a.slice(0,-1);
  for(const k of w.parts.slice(0,w.count)){
   const i=need.indexOf(k);
   if(i<0)return ['undo','多放了'+labels[k]+'，点「撤回」逐件取出。'];
   need.splice(i,1)
  }
  if(need.length){
   if(w.where===1)return station(0,'还缺'+labels[need[0]]+'，先点左秤放回来。');
   return choose(need[0],0,'还差 '+need.filter(k=>k===need[0]).length+(['carrot','cucumber'].includes(need[0])?' 根':' 个')+labels[need[0]]+'，放到左秤。')
  }
  if(!w.step)return station(0,'数量对了，点左侧果蔬秤称重。');
  if(!w.where)return station(1,'点右侧打包台，把果蔬移过去。');
  return w.parts.at(-1)===a.at(-1)?tray:choose(a.at(-1),1)
 }
 if(area===1){
  const d=+(y==='tea');
  if(!w.item)return choose(x,d);
  if(!w.step&&w.item===x&&w.origin!==d)return station(d,'杯子还没冲泡，点'+devices[1][d]+'移过去。');
  const err=feedback(area,j);
  if(err&&err[0].includes('扔'))return ['trash',err[0]];
  if(!w.step)return station(d,'点'+devices[1][d]+(d?'泡茶。':'冲泡咖啡。'));
  if(!err)return tray;
  if(w.parts.includes('lid'))return choose('lid',d,'先把打包盖再放上去一次，取下杯盖。');
  return choose(['double','triple'].includes(err[1])?'sugar':err[1],d,err[0])
 }
 if(area===3){
  const d=+y[1]-1;
  if(w.item!==x)return choose(x,d);
  if(w.origin!==d)return station(d,'点「'+devices[3][d]+'」换柜。');
  const err=feedback(area,j);
  if(err)return choose(err[1],d,err[0]);
  return w.step?tray:station(d,'点「'+devices[3][d]+'」上锁，领取取物牌。')
 }
 if(w.item!==x)return choose(x,0);
 if(area===0){
  if(!w.step)return station(0,'点击左边扫描车牌，等待回执。');
  if(!w.where)return station(1,'点右侧盖章台，把回执移过去。');
  if(w.parts[0]!==y)return choose(y,1)
 }else{
  const n=Number(y[1]);
  if(w.count>n)return choose(x,0,'票多了，重新放入「'+labels[x]+'」航线牌。');
  if(w.count<n)return station(0,w.where?'点左侧打印机，退回补印。':'点左侧打印机，还需印 '+(n-w.count)+' 张。');
  if(!w.where)return station(1,'已印好 '+n+' 张，点右侧验票台。');
  if(w.parts[0]!==z)return choose(z,1)
 }
 const err=feedback(area,j);
 return err?choose(err[1],1,err[0]):tray
}
// Ask the same rules as the actual drop, on a copy. Invalid items never light up
// a station, even with a lid on the cup or a full scale.
function placement(j,src,d){
 if(!j||j.sold||!src)return {bad:'没有选中物品。'};
 const w=j.work;
 if(w.finish)return {bad:'设备还在工作，请稍等。'};
 if(d===4&&!pagedDesk())return area===1&&src==='work'&&w.item?{}:{bad:'请把杯子拖进垃圾桶。'};
 if(src==='work'&&w.where===d)return {bad:'已放回原处。'};
 const probe={...j,work:copyWork(w),past:[]};
 return apply(area,probe,src,d,now)
}
function blockedReason(j,k){
 const w=j.work;
 if(needsQuestion(j))return askTip()[1];
 if(w.finish)return '设备还在工作，请稍等。';
 if(area===1&&blank(area).includes(k)&&w.item)return '已有杯子，想换杯请先丢弃原杯。';
 if(atTray(w))return '先点托盘取回成品，再调整。';
 if(area===4){
  if(blank(4).includes(k))return w.where===1?'先点「返回改号」，再输入数字。':'最多六位，按 ⌫ 删除末位。';
  return w.item?'先把号码送到右侧，再选票种。':'先输入号码，送到右侧后再选票种。'
 }
 if(area>=7)return placement(j,k,tabFor(area,k)?1:0).bad||guide(area,j);
 if(area===6)return placement(j,k,tabFor(6,k)===2?1:0).bad||guide(area,j);
 if(area===5&&tabFor(5,k)===2)return !w.step?'先放果蔬、点秤称重，再选包装。':'先把果蔬挪到右侧，再选包装。';
 if(!w.item)return guide(area,j);
 return placement(j,k,w.where).bad||guide(area,j)
}
function refreshTip(j){
 const guided=!!j.coach&&!j.sold;
 const missing=needsQuestion(j)&&!priceOpen();
 const btn=$('help');
 btn.disabled=!!j.sold;
 btn.setAttribute('aria-pressed',String(guided));
 btn.querySelector('span').textContent=guided?'收起':'提示';
 let target=null,msg=note?.msg||guide(area,j),style=note?.kind||'';
 if(missing){
  [target,msg]=askTip();style='prompt'
 }else if(guided&&!priceOpen()){
  [target,msg]=nextAction(j);style='prompt';
  if(selected&&selected!==target&&target&&!msg.startsWith('已拿起')){
   msg='先点「'+labels[selected]+'」放回，再按提示操作。';target=selected
  }
 }else if(selected&&!note){
  const valid=devices[area].filter((_,i)=>!placement(j,selected,i).bad);
  msg=valid.length?'已选'+labels[selected]+'，点'+valid.join('或')+'。':blockedReason(j,selected)
 }
 if(!j.sold&&!missing&&priceOpen()&&!note)msg='点「原单」回到购物清单。';
 document.querySelectorAll('.cue').forEach(b=>{if(b.id!==target)b.classList.remove('cue')});
 if(target)$(target)?.classList.add('cue');
 $('hint').textContent=msg;$('hint').className=style
}
function toggleHints(){
 const j=job();if(!j||j.sold)return;
 j.coach=!j.coach;selected=null;note=null;
 if(priceOpen()){stopVoice();newLine();dialogue()}
 highlight(null);updateTip()
}
