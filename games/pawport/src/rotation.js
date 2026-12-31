// A shuffled pool of complete recordings retains the intended follow-up and revision at 3 and 5.
const repeatHistory=new Map();
function nextRoster(desk,lv,count){
 const storage='pawport.recent.'+desk;
 let recent=repeatHistory.get(desk)||{};
 if(!repeatHistory.has(desk)){
  try{const v=JSON.parse(localStorage.getItem(storage));if(Array.isArray(v?.first))recent=v}catch{}
 }
 const pick=pool=>pool[Math.floor(Math.random()*pool.length)];
 const shuffle=pool=>{
  const res=[];
  while(pool.length)res.push(pool.splice(Math.floor(Math.random()*pool.length),1)[0]);
  return res
 };
 const different=pool=>{
  const last=recent.first||[];
  const fresh=pool.filter(id=>!last.includes(id));
  return pick(fresh.length?fresh:pool.filter(id=>id!==last[0]))
 };
 let ids=Array.from({length:count},(_,i)=>i),orders,opening;
 if(desk===6){
  // Start with a single sauce. Rotate the cut as well as the vegetables.
  const basic=[0,1,3,4,9,10,11,12,13,14,15,16,17,18];
  const main=r=>hotpot.recipes[r][0];
  const take=(pool,prioritizeNew=true)=>{
   const choices=pool.filter(r=>!ids.includes(r));
   const varied=choices.filter(r=>!ids.some(i=>main(i)===main(r)));
   return pick(prioritizeNew&&varied.length?varied:choices)
  };
  opening=different([...new Set(basic.map(main))]);
  ids=[pick(basic.filter(r=>main(r)===opening)),,2];
  ids[4]=take([4,17,18]);
  ids[1]=take(lv?basic:[0,1,3,4]);
  ids[3]=take([9,10,11,12,13,14,15,16]);
  const specials=[19,20,21,22,23,24,25,26];
  if(count>5){ids.push(take(specials));ids.push(take([5,6,7,8]))}
  if(count>7){ids.push(take(basic));ids.push(take(specials))}
  orders=ids.map(i=>hotpot.request(i))
 }else if(desk===7||desk===8){
  // A one-dish opener, then a tea clarification, a late addition and larger tables.
  const simple=[0,1,3,9,10,11,12,13,14,15,16],pair=[4,17,18,19];
  const tea=i=>practice[desk].recipes[i][0];
  opening=different([...new Set(simple.map(tea))]);
  ids=[pick(simple.filter(i=>tea(i)===opening)),,2,,pick(pair)];
  const take=pool=>{
   const fresh=pool.filter(i=>!ids.includes(i));
   const otherTea=fresh.filter(i=>!ids.some(k=>tea(k)===tea(i)));
   return pick(otherTea.length?otherTea:fresh)
  };
  ids[1]=take(simple);
  ids[3]=take([6,...pair]);
  if(count>5)ids.push(take([5,20]),take([7,21,22]));
  if(count>7)ids.push(take(desk===7?[8,23,24]:[8,23]),take([5,20]));
  orders=ids.map(i=>practice[desk].request(i))
 }else if(desk===4){
  // Reuse natural spoken numbers. Keep the designated code correction in each level.
  orders=ids.map(i=>request(desk,i,lv));
  const short=[request(4,0,0),request(4,1,0),request(4,0,1),request(4,0,2)];
  const pool=lv?[...short,orders[1]]:short;
  opening=different(pool.map(x=>x.a.join(',')));
  orders[0]=pool.find(x=>x.a.join(',')===opening);
  if(!lv||orders[1].a.join(',')===opening)orders[1]=pick(pool.filter(x=>x.a.join(',')!==opening));
  if(count>5)orders.splice(5,count-5,...shuffle(orders.slice(5)))
 }else{
  const pool=[0,1,3];
  // Keep the first beginner cafe shift simple before adding the longer flavor order.
  const firsts=!lv&&desk===1&&!recent.first?[0,1]:pool;
  opening=different(firsts);
  const front=[opening,...shuffle(pool.filter(i=>i!==opening))];
  pool.forEach((slot,i)=>ids[slot]=front[i]);
  if(count>5)ids.splice(5,count-5,...shuffle(ids.slice(5)));
  orders=ids.map(i=>request(desk,i,lv))
 }
 const who=[];
 while(who.length<count){
  const first=pick([0,1,2,3,4].filter(n=>n!==(who.at(-1)??recent.who)));
  who.push(first,...shuffle([0,1,2,3,4].filter(n=>n!==first)))
 }
 const entry={first:[opening,...(recent.first||[])].slice(0,desk>=6?5:2),who:who[0]};
 repeatHistory.set(desk,entry);
 try{localStorage.setItem(storage,JSON.stringify(entry))}catch{}
 return orders.map((order,i)=>({...order,who:who[i],original:order.keys}))
}
