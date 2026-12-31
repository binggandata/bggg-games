// All desks share tab navigation. The selected page belongs to the customer.
const tabGlyphs=[
 [
  'M3 5h18v14H3z M6 8v8 M9 11h3m3 0h3m-9 3h9',
  'M4 17v-3c0-2 2-3 5-3V8a4 4 0 1 1 6 0v3c3 0 5 1 5 3v3z M4 21h16',
  'M20 11l-9 9a6 6 0 0 1-8-8L13 2a4 4 0 0 1 6 6l-9 9a2 2 0 1 1-3-3l8-8'
 ],
 [
  'M3 8h14v6a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 9h2a3 3 0 0 1 0 6h-2 M6 2v2m4-2v2m4-2v2',
  'M8 3h8v4H8z M9 7v3l-3 4v7h12v-7l-3-4V7 M6 15h12',
  'M5 19C0 8 12 7 20 3c1 10-1 19-15 16z M3 22l12-12 M10 15h5'
 ],
 [
  'M3 20l6-3 6 3 6-3V4l-6 3-6-3-6 3z M9 4v13M15 7v13',
  'M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4z M14 5v2m0 4v2m0 4v2',
  'M4 8h16l1 13H3z M8 9V6a4 4 0 018 0v3 M9 14h6m-3-3v6'
 ],
 [
  'M3 7h18v13H3z M9 7V4h6v3 M7 7v13 M17 7v13',
  'M9 3a3 3 0 1 0 6 0l7 4-3 5-3-2v11H8V10l-3 2-3-5z',
  'M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8 11l3 3 5-5'
 ]
 ,[
  'M8 4L6 20M15 4l-2 16M3 9h17M3 15h17',
  'M8 4L6 20M15 4l-2 16M3 9h17M3 15h17',
  'M3 5h18v5a2 2 0 000 4v5H3v-5a2 2 0 000-4z M14 5v2m0 4v2m0 4v2'
 ],[
  'M12 8C1 2 1 19 8 21l4-1 4 1C23 19 23 2 12 8z M12 8Q11 3 7 3 M12 6Q12 1 18 2Q18 6 12 6Z',
  'M4 21L9 7Q14 5 17 13L4 21Z M15 9l5-6M15 9L14 2M15 9L22 8M7 14L10 16M10 9L12 11',
  'M4 8h16l1 13H3z M8 9V6a4 4 0 018 0v3'
 ]
 ,[
  'M3 10h18v4a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M7 6Q5 4 7 2M12 6Q10 4 12 2M17 6Q15 4 17 2 M1 12H3M21 12H23',
  'M4 19Q-1 9 9 7L20 3Q23 21 4 19Z M3 21L16 9 M9 15L8 10M10 14H16',
  'M2 12H22Q19 21 12 21Q5 21 2 12Z M12 12L20 3 M8 20H16 M6 6V7M10 4V5'
 ]
];
tabGlyphs.push([
 'M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6z M17 9h2a3 3 0 0 1 0 6h-2 M6 2v2m4-2v2m4-2v2 M3 21h15',
 'M3 10Q12 4 21 10V19Q12 23 3 19Z M3 10Q12 14 21 10M3 15Q12 19 21 15 M8 5Q6 3 8 1 M15 5Q13 3 15 1',
 'M3 12h15Q18 19 13 19H8Q3 19 3 12Z M17 12L22 7 M7 8Q5 6 7 4 M12 8Q10 6 12 4'
]);
tabGlyphs.push([
 'M4 7h16v12q-8 3-16 0z M4 11h16 M8 7V4h8v3 M9 17q6 0 6-4-5 0-6 4z',
 'M2 14h20Q19 21 12 21Q5 21 2 14Z M5 14Q5 7 12 7T19 14 M12 7V3 M10 3H14',
 'M12 4C6 0 2 7 4 13Q5 18 12 21Q19 18 20 13C22 7 18 0 12 4Z M12 7V16M8 9L12 12L16 9'
]);
const pagedDesk=()=>area===6||area===7||area===8;
// The restaurant drawers remember their own page for each customer.
const hotpotPageSize=4;
function hotpotPage(j,tab=j?.rackTab??0){
 return j?.rackPages?.[tab]??0
}
function itemPage(k){
 const tab=tabFor(area,k);
 return tab<0?-1:Math.floor(rackTabs[area][tab].items.indexOf(k)/hotpotPageSize)
}
function turnHotpotPage(delta){
 const j=job();if(!pagedDesk()||!j||hand)return;
 const tab=j.rackTab??0,items=rackTabs[area][tab].items,page=hotpotPage(j,tab)+delta;
 if(page<0||page*hotpotPageSize>=items.length)return;
 const focus=document.activeElement,idx=items.indexOf(focus?.dataset.tool);
 (j.rackPages??=[])[tab]=page;
 openDrawer(tab);
 // Page Up / Down keeps focus in the same slot, including a short last page.
 if(idx>=0)$(items[Math.min(page*hotpotPageSize+idx%hotpotPageSize,items.length-1)]).focus();
 else if(focus?.disabled)$('tab'+tab).focus()
}
function hotpotRackKey(e){
 if(e.altKey||e.ctrlKey||e.metaKey||hand)return;
 const dir={PageUp:-1,PageDown:1,ArrowLeft:-1,ArrowRight:1}[e.key];
 if(!dir)return;
 e.preventDefault();
 const k=e.target.dataset.tool;
 if(k&&e.key.startsWith('Arrow')){
  const items=rackTabs[area][tabFor(area,k)].items,next=items[items.indexOf(k)+dir];
  if(!next)return;
  if(itemPage(k)!==itemPage(next))turnHotpotPage(dir);
  $(next).focus()
 }else turnHotpotPage(dir)
}
function hotpotPagerButton(dir){
 const back=dir<0,label=back?'上一页':'下一页';
 const b=make('button','rackTurn','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>');
 b.id=back?'rackPrev':'rackNext';b.setAttribute('aria-label',label);b.setAttribute('aria-controls','rack');
 b.title=label+(back?' (Page Up)':' (Page Down)');b.onclick=()=>turnHotpotPage(dir);
 return b
}
function setupRack(){
 const tabs=$('tabs'),rack=$('rack'),drawers=rackTabs[area];
 tabs.replaceChildren();rack.replaceChildren();
 rack.onkeydown=pagedDesk()?hotpotRackKey:null;
 tabs.setAttribute('aria-label',areas[area][0]+'取物架');
 drawers.forEach(({title},i)=>{
  const b=make('button','drawer','<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+tabGlyphs[area][i]+'"/></svg>'+title+'<i></i>');
  b.id='tab'+i;b.setAttribute('role','tab');b.setAttribute('aria-controls','rack');
  b.onclick=()=>openDrawer(i);
  b.onkeydown=e=>{
   if(pagedDesk()&&(e.key==='PageUp'||e.key==='PageDown'))return hotpotRackKey(e);
   const count=drawers.length;
   const n={ArrowLeft:(i+count-1)%count,ArrowRight:(i+1)%count,Home:0,End:count-1}[e.key];
   if(n!==undefined){e.preventDefault();openDrawer(n);$('tab'+n).focus()}
  };
  tabs.append(b)
 });
 if(pagedDesk())rack.append(hotpotPagerButton(-1));
 materials[area].forEach(k=>{
  const b=make('button','supply','<canvas width="40" height="32"></canvas><span>'+labels[k]+'</span><i></i>');
  b.id=k;b.dataset.tool=k;b.setAttribute('aria-label',labels[k]);supply(b.firstChild,k);rack.append(b);
  handle(b,()=>k,()=>pickTool(k))
 })
 if(pagedDesk()){
  const info=make('span');info.id='rackPage';info.setAttribute('role','status');info.setAttribute('aria-atomic','true');
  rack.append(hotpotPagerButton(1),info)
 }
}
function openDrawer(i){
 const j=job();if(!j||hand||!rackTabs[area][i])return;
 j.rackTab=i;selected=null;note=null;
 ding();syncRack(j);highlight(null);updateTip()
}
function syncRack(j){
 const w=j.work,page=j.rackTab??0;
 $('rack').setAttribute('aria-labelledby','tab'+page);
 const shelf=hotpotPage(j,page);
 if(pagedDesk()){
  const total=Math.ceil(rackTabs[area][page].items.length/hotpotPageSize);
  const info=$('rackPage'),fraction=(shelf+1)+'/'+total;
  if(info.textContent!==fraction)info.textContent=fraction;
  $('rackPrev').disabled=shelf===0;$('rackNext').disabled=shelf>=total-1
 }
 rackTabs[area].forEach(({title,items,base},i)=>{
  const b=$('tab'+i),on=page===i;
  const count=items.filter(k=>k===w.item||w.parts.includes(k)).length;
  const check=(base&&area<4)||stampOffice(area)&&i===1;
  b.setAttribute('aria-selected',on);b.tabIndex=on?0:-1;
  b.querySelector('i').textContent=count?(check?'✓':count):'';
  b.setAttribute('aria-label',title+(count?(check?'，已选':'，已选 '+count+' 项'):''));
  for(const k of items){
   const btn=$(k),n=portions(w,k);
   btn.hidden=!on||(pagedDesk()&&itemPage(k)!==shelf);
   const mark=n&&((area===1&&k!=='lid')||area>=7||(area>=4&&base))?'×'+n:n||w.item===k?'✓':'';
   btn.classList.toggle('used',!!mark);btn.querySelector('i').textContent=mark;
   btn.setAttribute('aria-label',labels[k]+(mark==='✓'?'，已选':mark?'，已加'+n+'次':''))
  }
 })
}
// Follow physical moves, without taking the user away from a manually opened drawer
// while a machine runs in the background.
function followWork(j,source,d){
 if(area>=5)return;
 if(area===4){
  if(source==='work'&&d===1)j.rackTab=2;
  if(source==='work'&&d===0)j.rackTab=Math.max(0,tabFor(4,j.work.parts.at(-3)));
  return
 }
 if(stampOffice(area)){
  if(d===0)j.rackTab=0;
  if(d===1&&source==='work')j.rackTab=1
 }else if(area===1){
  if(d===4)j.rackTab=0;
  else if(j.work.finish&&!j.rackTab)j.rackTab=1
 }else if(blank(area).includes(source))j.rackTab=2
}
function showCorrection(j,key){
 if(area===1&&['double','triple','plain'].includes(key))key='sugar';
 const tab=tabFor(area,key);
 if(tab>=0){
  j.rackTab=tab;
  if(pagedDesk())(j.rackPages??=[])[tab]=itemPage(key)
 }
 else if(area===2)j.rackTab=0
}
function undoPage(w){
 if(!w.item)return 0;
 if(area===4)return w.where===0?tabFor(4,w.parts.at(-3)):2;
 if(area===5)return tabFor(5,w.parts.at(-1));
 if(area===3)return w.parts.length?2:tabFor(3,w.item);
 if(atTray(w)||w.where===1)return w.parts.length>1?2:1;
 return 0
}
