const emptyWork=()=>({item:null,where:-1,origin:-1,step:0,parts:[],count:0,finish:0,start:0});
const bases=rackTabs.map(tabs=>tabs.filter(t=>t.base).flatMap(t=>t.items));
const toolsByArea=rackTabs.map(tabs=>tabs.filter(t=>!t.base).flatMap(t=>t.items));
const blank=s=>bases[s],toolsFor=s=>toolsByArea[s];
const drinkMixes=toolsFor(1).filter(k=>!['lid','sugar'].includes(k));
const copyWork=w=>({...w,parts:[...w.parts],start:0,finish:0});
const atTray=w=>w.where===3;
const ready=(s,w)=>practice[s]?practice[s].ready(w):!!(w.step&&!w.finish&&((s!==0&&s!==2)||w.parts.length));
const stampOffice=s=>s===0||s===2;
function makeJob(s,i,lv,now){
 const k=request(s,i,lv);
 const life=levels[lv].budget+(lv?(i%3)*3:0);
 const order=[[3,1,0,2,4,1,3,2,0],[1,0,2,4,3,1,0,3,2],[4,3,0,1,2,3,4,1,0],[2,1,3,4,0,2,3,1,4],[3,1,2,0,4,2,1,0,3],[1,2,3,4,0,1,2,4,3],[3,1,2,4,0,2,1,4,3],[1,3,2,0,4,2,3,1,0],[3,1,2,0,4,1,3,2,0]][s];
 return {id:i,who:order[i],...k,original:k.keys,work:emptyWork(),past:[],life,left:life,revised:false,
   askNeeded:i===2,asked:false,errors:0,arrived:now};
}
function visibleKeys(j,s){
 if(j.askNeeded&&!j.asked){
  if(s===7||s===8)return practice[s].keys(j.a.slice(1));
  if(s===4)return [...j.keys.slice(0,2),',','please'];
  const keys=j.keys.filter(k=>k!==j.answer);
  return keys.filter((k,i)=>!['.',','].includes(k)||(i>0&&i<keys.length-1&&!['.',','].includes(keys[i-1])))
 }
 return j.keys
}
function discardDrink(j){
 if(!j||j.sold||j.gone)return {bad:'这笔订单已经结束。'};
 if(!blank(1).includes(j.work.item))return {bad:'还没有杯子可以扔。'};
 if(j.work.finish)return {bad:'冲泡中，等水流停下再扔。'};
 j.work=emptyWork();j.rackTab=0;
 j.past.length=0;
 return {msg:'已丢弃。重新拿杯，给这位顾客再做一杯。'};
}
function portions(w,k){return w.parts.filter(p=>p===k).length}
function describe(s,w){
 if(practice[s])return practice[s].describe(w);
 if(s===2)return ferry.describe(w);
 if(!w.item)return '';
 if(s===3)return [(w.origin+1)+' 号',labels[w.item],...w.parts.map(k=>labels[k])].join(' ');
 if(!w.step)return labels[w.item];
 if(s===0)return ['回执 '+w.item.slice(1),...w.parts.map(k=>labels[k].replace('印章','章'))].join(' ');
 const short={sugar:'糖',milk:'奶',ice:'冰',lid:'外带'};
 const amounts=[...new Set(w.parts)].map(k=>{
  const n=portions(w,k);
  return (short[k]||labels[k])+(n>1||k==='sugar'?'×'+n:'')
 });
 // The full count for every ingredient stays visible on the relevant card.
 if(amounts.length>4)amounts.splice(3,amounts.length-3,'另 '+(amounts.length-3)+' 项');
 return [labels[w.item],w.origin?'茶':'咖啡',...amounts].join(' ')
}
function actionLabel(s,i,w){
 if(practice[s])return practice[s].actionLabel(i,w);
 if(s===2)return ferry.actionLabel(i,w);
 const here=w.where===i;
 if(!here)return devices[s][i];
 if(w.finish)return ['正在扫描','冲泡中','打印中','落锁中'][s];
 if(!w.step)return [i?'放回执':'点此扫描',i?'点此泡茶':'点此冲泡','打印 1 张','关柜取牌'][s];
 if(s===0&&i===1&&!w.parts.length)return '拖印章盖章';
 return ready(s,w)?'移到托盘':'移到右边';
}
function guide(s,j){
 if(practice[s])return practice[s].guide(j);
 if(s===2)return ferry.guide(j);
 const w=j.work;
 if(j.askNeeded&&!j.asked)return '有个细节没说，点对话框里的「追问」。';
 if(!w.item)return ['从「车牌」取一张牌，拖到扫描仪。','选杯型，把杯子拖到咖啡机或茶壶。','','从「随身」或「衣物」取物，拖进柜子。'][s];
 if(w.finish)return '设备工作中'+(s===1?'，等水流停下再拿杯。':'，稍等一下。');
 if(atTray(w))return '已放入托盘，按右边的金铃交付。';
 if(!w.step)return ['点扫描仪，查车牌并打印回执。','点刚才放杯的设备开始冲泡。','点打印机出票，每次出一张。','按需拖入「防护」用品，再点柜门上锁。'][s];
 if(s===0&&w.where===0)return '把打印出的回执拖到右边盖章台。';
 if(s===0)return !w.parts.length?'从「印章」选颜色，拖到回执上。':'按需添加「附件」，再把回执拖到托盘。';
 if(s===1)return w.parts.includes('lid')?'已盖好。再拖一次打包盖可取下。':'按需添加配料和风味，外带最后加杯盖。';
 return '把'+['回执','杯子','船票','取物牌'][s]+'拖到上方托盘。'
}
function feedback(s,j){
 if(practice[s])return practice[s].feedback(j);
 if(s===2)return ferry.feedback(j);
 const w=j.work,[x,y]=j.a;
 if(w.item!==x)return [s===0?'车牌号不对，换一张重新扫描。':s===1?'杯型不对，扔进垃圾桶再拿'+labels[x]+'。':'寄存物品不对，换一件试试。',x];
 if(s===0&&w.parts[0]!==y)return ['印章颜色不对，可以直接换章。',y];
 if(s===0||s===3){
  const t=s===0?'附件':'防护',extras=w.parts.slice(s===0?1:0);
  const extra=extras.find(k=>!j.a.includes(k));
  if(extra)return ['多了'+labels[extra]+'，再拖一次可以取下。',extra];
  const missing=j.a.slice(2).find(k=>!extras.includes(k));
  if(missing)return ['还需要「'+t+'」里的'+labels[missing]+'。',missing]
 }
 if(s===1){
  // Detect mistakes that require a fresh cup before suggesting extra ingredients.
  if(y!==['coffee','tea'][w.origin])return ['饮品不对，扔进垃圾桶再做'+(y==='coffee'?'咖啡':'茶')+'。',y];
  for(const k of drinkMixes)if(!j.a.includes(k)&&w.parts.includes(k))return ['这杯不要'+labels[k]+'，扔进垃圾桶重做吧。',k];
  const sugarWords=['plain','sugar','double','triple'];
  const wantSugar=Math.max(0,sugarWords.findIndex(k=>j.a.includes(k)));
  const sugar=portions(w,'sugar'),word=sugarWords[wantSugar];
  if(sugar>wantSugar)return [(wantSugar?'糖加多了':'这杯不要糖')+'，扔进垃圾桶重做吧。',word];
  const uncover=w.parts.includes('lid')?'先取下杯盖，':'';
  for(const k of drinkMixes)if(j.a.includes(k)&&!w.parts.includes(k))return [uncover+'还需要加'+labels[k]+'。',k];
  if(sugar<wantSugar)return [uncover+'还要加 '+(wantSugar-sugar)+' 块方糖。',word];
  if(j.a.includes('lid')!==w.parts.includes('lid'))return [j.a.includes('lid')?'客人要外带，拖入打包盖。':'这是堂食，再拖一次打包盖把它取下。','lid'];
 }
 if(s===3&&w.origin!==+y[1]-1)return ['柜号不对，直接把物品拖到新柜子。',y];
 return null;
}
// Only explicit physical movements change location. A tapped tool arms the same drop path as a drag.
function apply(s,j,source,d,now){
 if(practice[s])return practice[s].apply(j,source,d,now);
 if(s===2)return ferry.apply(j,source,d,now);
 const w=j.work;
 const bad=msg=>({bad:msg}),ok=(msg='')=>({msg});
 // A drink has no undo stack, including when moved to or from the tray.
 const remember=()=>{if(s===1)return;j.past.push(copyWork(w));if(j.past.length>22)j.past.shift()};
 if(w.finish)return bad('请等设备停下来。');
 if(source==='work'&&!w.item)return bad('先从下方取一件物品。');
 if(d===3){
  if(source!=='work'||!ready(s,w))return bad('还不能交付。'+guide(s,j));
  if(!atTray(w)){remember();w.where=3}return ok();
 }
 if(d<0||d>=devices[s].length)return bad('请对准工位再放下。');
 if(blank(s).includes(source)){
  if(s===1&&w.item)return bad('先把原来的杯子扔进垃圾桶，才能换杯。');
  if(stampOffice(s)&&d!==0)return bad('先到左侧的'+devices[s][0]+'。');
  remember();j.work={...emptyWork(),item:source,where:d,origin:d};return ok()
 }
 if(toolsFor(s).includes(source)){
  if(!w.item||d!==w.where)return bad(!w.item?guide(s,j):'请把道具拖到当前物品上。');
  if(s!==3&&!w.step)return bad(guide(s,j));
  if(s===0){
   if(w.where!==1)return bad('将回执移到右边的盖章台。');
   if(tabFor(s,source)===1){
    if(w.parts[0]===source)return bad('已盖好'+labels[source]+'。');
    remember();w.parts[0]=source;return ok()
   }
   if(!w.parts.length)return bad('请先给回执盖章，再加附件。')
  }
  if(s===0||s===3){
   const idx=w.parts.indexOf(source),count=w.parts.length-(s===0?1:0);
   if(idx<0&&count>=2)return bad('每单最多选两项，重复拖入可取下。');
   remember();
   const reopen=s===3&&w.step;
   if(reopen)w.step=0;
   if(idx<0)w.parts.push(source);else w.parts.splice(idx,1);
   return ok((idx<0?'已加上':'已取下')+labels[source]+(reopen?'，请重新上锁。':'。'))
  }
  if(s===1){
    const lid=w.parts.indexOf('lid');
    if(lid!==-1){
      if(source!=='lid')return bad('先把打包盖再拖到杯上，取下后才能加料。');
      w.parts.splice(lid,1);
      return ok('杯盖已取下，可以继续加料。')
    }
    w.parts.push(source);
    if(source==='lid')return ok('已盖好。再拖一次打包盖可取下。');
    return ok('已加'+labels[source]+' ×'+portions(w,source)+'，调好后拖到托盘。')
  }
 }
 if(source==='work'&&d!==w.where){
  if(stampOffice(s)){
   if(!w.step)return bad('先操作左侧设备。');
   if(s===0&&d===0)return bad('已扫描。请移到盖章台。');
   remember();w.where=d;if(d===0)w.parts=[];return ok()
  }
  if(s===1&&w.step&&w.origin!==d)return bad('已冲泡的饮品不能更换，扔进垃圾桶再做吧。');
  remember();w.where=d;
  if(s===3&&d!==w.origin){w.origin=d;w.step=0}
  if(s===1&&!w.step)w.origin=d;
  return ok()
 }
 if(source==='press'){
   if(w.where!==d)return bad(guide(s,j));
   if(!w.step){
     remember();w.start=now;w.finish=now+[1.35,1.95,1,.86][s];return ok()
   }
   return bad(guide(s,j))
 }
 return bad(guide(s,j));
}
