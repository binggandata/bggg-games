Object.assign(labels,{
 bay:'海湾',park:'公园',port:'港口',
 one:'单程',round:'往返',fast:'快船单程',returnFast:'快船往返',
 bike:'自行车',luggage:'行李',pet:'宠物',windowSeat:'靠窗'
});
Object.assign(phrases,{
 bay:['a la bahía','to the bay','去海灣','heoi3 hoi2 waan1','去海湾'],
 park:['al parque','to the park','去公園','heoi3 gung1 jyun2','去公园'],
 port:['al puerto','to the port','去港口','heoi3 gong2 hau2','去港口'],
 t3:['Tres billetes','Three tickets','三張飛','saam1 zoeng1 fei1','三张票'],
 fast:['solo ida en ferry rápido','one way by fast ferry','快船單程','faai3 syun4 daan1 cing4','快船单程'],
 returnFast:['ida y vuelta en ferry rápido','round trip by fast ferry','快船來回','faai3 syun4 loi4 wui4','快船往返'],
 bike:['con bici','with a bike','帶單車','daai3 daan1 ce1','带自行车'],
 luggage:['con equipaje','with luggage','帶行李','daai3 hang4 lei5','带行李'],
 pet:['con mascota','with a pet','帶寵物','daai3 cung2 mat6','带宠物'],
 windowSeat:['junto a la ventana','by the window','想坐窗邊','soeng2 co5 coeng1 bin1','想坐靠窗位']
});
// 前五单练出票、追问和改口，中级增加三张票和快船往返，高级有两项加购。
jobData[2]=[
 'light t1 one','garden t2 round','isle t2 one bike','bay t1 fast pet','light t2 one',
 'park t3 round luggage','port t1 returnFast windowSeat',
 'bay t2 fast pet windowSeat','port t3 returnFast bike windowSeat'
];

const ferry={
 request(i){
  const a=jobData[2][i].split(' '),[route,count,...choices]=a;
  return {a,keys:[count,route,...choices.flatMap(k=>[',',k])],answer:count}
 },
 describe(w){
  if(!w.item)return '';
  if(!w.step)return labels[w.item];
  return [labels[w.item]+'×'+w.count,...w.parts.map(k=>labels[k])].join(' ')
 },
 actionLabel(i,w){
  if(i===0&&w.where!==0&&w.count>=3)return '已满 3 张';
  if(w.where!==i)return devices[2][i];
  if(w.finish)return '打印中';
  if(i===0)return !w.count?'打印 1 张':w.count<3?'再印 1 张':'移到验票台';
  return w.parts.length?'移到托盘':'选择票种'
 },
 guide(j){
  const w=j.work;
  if(j.askNeeded&&!j.asked)return '客人没说要几张票，点「追问」。';
  if(!w.item)return '从「航线」拖一张航线牌到打印机。';
  if(w.finish)return '正在打印第 '+(w.count+1)+' 张票。';
  if(atTray(w))return '船票已放好，按右边的金铃交付。';
  if(!w.step)return '点打印机出票，每次一张，最多三张。';
  if(w.where===0&&w.parts.length)return '补印会清空票种和加购。不补印可移到托盘。';
  if(w.where===0)return w.count<3?'点打印机可加印，印好后拖到验票台。':'已满三张，移到验票台。印多了可点「撤回」。';
  if(!w.parts.length)return '从「票务」拖一种票到验票台打孔。';
  return w.parts.length===1?'可拖入「加购」服务，或把票拖到托盘。':'再拖一次可取消加购。核对后移到托盘。'
 },
 feedback(j){
  const w=j.work,[route,count,type,...extras]=j.a;
  if(w.item!==route)return ['目的地不对，换成「'+labels[route]+'」航线重印。',route];
  if(w.count!==+count[1])return [w.count<+count[1]?'张数不够，拖回打印机补印。':'票印多了，逐步「撤回」或重放航线牌。',count];
  if(w.parts[0]!==type)return ['票种不对，换成「'+labels[type]+'」，加购会保留。',type];
  const extra=w.parts.slice(1).find(k=>!extras.includes(k));
  if(extra)return ['多选了「'+labels[extra]+'」，再拖一次可取消。',extra];
  const missing=extras.find(k=>!w.parts.includes(k));
  if(missing)return ['还要从「加购」拖入「'+labels[missing]+'」。',missing];
  return null
 },
 apply(j,source,d,now){
  const w=j.work;
  const bad=msg=>({bad:msg}),ok=(msg='')=>({msg});
  const remember=()=>{j.past.push(copyWork(w));if(j.past.length>22)j.past.shift()};
  if(w.finish)return bad('请等船票打印完。');
  if(d===3){
   if(source!=='work'||!ready(2,w))return bad(ferry.guide(j));
   if(!atTray(w)){remember();w.where=3}
   return ok()
  }
  if(d!==0&&d!==1)return bad('请对准工位再放下。');
  if(ferryTabs[0].items.includes(source)){
   if(d!==0)return bad('请把航线牌放入左侧打印机。');
   remember();j.work={...emptyWork(),item:source,where:0,origin:0};return ok()
  }
  if(!w.item)return bad(ferry.guide(j));
  if(toolsFor(2).includes(source)){
   if(!w.step)return bad('先点打印机出票。');
   if(w.where!==1||d!==1)return bad('请把船票和道具都拖到验票台。');
   // 首位是票种，后面是整单的附加服务，改票时保留。
   if(ferryTabs[1].items.includes(source)){
    if(w.parts[0]===source)return bad('已经是「'+labels[source]+'」了。');
    remember();w.parts[0]=source;return ok()
   }
   if(!w.parts.length)return bad('先在「票务」里选票种，再加购。');
   const index=w.parts.indexOf(source);
   if(index!==-1){
    remember();w.parts.splice(index,1);return ok('已取消「'+labels[source]+'」。')
   }
   if(w.parts.length===3)return bad('最多加购两项，再拖一次可取消。');
   remember();w.parts.push(source);return ok('已加购「'+labels[source]+'」，再拖一次可取消。')
  }
  if(source==='work'){
   if(d===w.where)return ok();
   if(!w.step)return bad('请先点打印机出票。');
   if(d===0&&w.count>=3)return bad('已满三张。要减张数，请逐步「撤回」或重放航线牌。');
   remember();w.where=d;
   if(d===0&&w.parts.length)return ok('票种和加购已保留。点「再印 1 张」才会清空。');
   return ok()
  }
  if(source==='press'&&w.where===0&&d===0){
   if(w.count>=3)return bad('已满三张，移到验票台。印多了可点「撤回」。');
   remember();
   const reset=w.parts.length>0;
   w.parts=[];w.start=now;w.finish=now+1;
   return ok(reset?'补印已清空票种和加购，印好后请重新选择。':'')
  }
  return bad(ferry.guide(j))
 }
};
