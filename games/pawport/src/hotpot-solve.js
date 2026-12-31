// Used by the smoke test only. The caller rings the bell and handles revisions.
function solveHotpot(j,move,tick){
 const [main,...rest]=j.a,side=hotpot.tabs[1].items;
 if(!j.work.item)move(main,0);
 for(const k of rest)if(side.includes(k)&&!j.work.parts.includes(k))move(k,0);
 if(j.work.where===0){
  if(!j.work.step){move('press',0);tick(5.1)}
  move('work',1)
 }
 for(const k of rest)if(!side.includes(k)&&!j.work.parts.includes(k))move(k,1);
 move('work',3)
}
