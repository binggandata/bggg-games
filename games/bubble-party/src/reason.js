// Information belongs to the local pilot. A network guest only controls seat 1.
function localPilot(hero){
  const p=game.players[mySeat()];
  if(p.hero===hero)return p;
  if(localDouble()&&game.players[1].hero===hero)return game.players[1];
  return null
}
// GPT's reticle uses the same ray cast as a real blast, including crate stops.
function promptTargets(p){
  const k=pos(p);
  if(!live(p)||p.trapped||!pass(k)||game.fires.has(k)||!ammo(p))return [];
  return cast(k,p.fire).filter(j=>game.map[j]===1||game.bombs.has(j))
}
function drawPrompt(t){
  const p=localPilot(11);
  if(!p)return;
  for(const k of promptTargets(p)){
    const bomb=game.bombs.has(k),r=bomb?10:5+round(Math.sin(t*4));
    const x=tileX(k),y=tileY(k)-1;
    for(const dx of [-1,1])for(const dy of [-1,1]){
      const a=x+r*dx,b=y+r*dy,corner=[a-3*dx,b,a,b,a,b-3*dy];
      path(corner,'#035e58',3);path(corner,'#54ffcd')
    }
    if(!bomb){spark(x,y,2,'#035e58');spark(x,y,1,'#dcfff3')}
  }
}
// Breadth first search for the nearest place where the player can actually stop.
// Time each half step separately so a rail or belt cannot inflate later moves.
function reasonRoute(p,danger=forecast()){
  const start=pos(p),now=game.time,env=ground(start);
  if(p.trapped||!live(p)||danger[start]===Infinity||danger[start]<=now)return [];
  const first=slideDirection(p,start,p.slide);
  const pace=speed(p)/(env?.rail?1.8:1);
  const rate=(tile,d)=>pace*(tile?.rail?1.8:1)*(tile?.dir===d?1.5:tile?.dir===(d+2)%4?.55:1);
  const queue=[{k:start,at:now,slide:first,steps:[start]}],seen=new Map();
  for(const {k,at,slide,steps} of queue){
    const from=ground(k);
    if(k!==start&&danger[k]===Infinity&&slide<0&&from?.dir==null)return steps;
    for(let i=0;i<4;i++){
      const d=(p.dir+i)%4,j=neighbor(k,d);
      if(slide>=0&&d!==slide||j===start||!pass(j)||game.fires.has(j)||game.items.get(j)==='curse')continue;
      const [dx,dy]=dirs[d],x=p.x-cx(k),y=p.y-cy(k);
      const length=k===start?.5-x*dx-y*dy+abs(x*dy+y*dx):.5;
      const exit=at+length/rate(from,d),to=ground(j),arrival=exit+.5/rate(to,d);
      // Leave a small input margin, and never suggest traversing a closing tile.
      if(exit+.07>=danger[k]||arrival+.07>=danger[j]||to?.hurt||to?.warning)continue;
      const future=arenaEffect(game.arena,j,arrival,game.limit||180,game.rule);
      if(future?.block||future?.hurt||future?.warning)continue;
      const coast=slideDirection(p,j,d),state=j+(coast+1)*N;
      if(seen.has(state)&&seen.get(state)<=arrival)continue;
      seen.set(state,arrival);queue.push({k:j,at:arrival,slide:coast,steps:[...steps,j]})
    }
  }
  return []
}
function drawReason(t){
  if(phase!=='play')return;
  drawPrompt(t);
  const p=localPilot(0);
  if(!p||!live(p)||p.trapped||!game.bombs.size)return;
  const danger=forecast(),deadline=danger[pos(p)];
  if(deadline===Infinity||deadline<=game.time)return;
  const marked=k=>k>=0&&danger[k]!==Infinity&&danger[k]>game.time+.55;
  // Only outline the perimeter of each connected blast. The final .55s use
  // the regular yellow and orange warnings instead of doubling up.
  for(let k=0;k<N;k++)if(marked(k)){
    const x=tileX(k),y=tileY(k);
    rect(x-12,y-12,24,24,'#6350ef44');
    for(let d=0;d<4;d++)if(!marked(neighbor(k,d))){
      const [dx,dy]=dirs[d];
      for(const n of [-8,0,8]){
        const a=x+dx*11+dy*n,b=y+dy*11+dx*n;
        rect(a-(dy?2:0),b-(dx?2:0),dy?5:1,dx?5:1,'#4721af');
        rect(a-dx-(dy?2:0),b-dy-(dx?2:0),dy?5:1,dx?5:1,'#b4bcff')
      }
    }
  }
  const x=24+p.x*24,y=24+p.y*24;
  for(const sign of [-1,1]){
    const a=x+sign*12,b=y-2+sign*7*Math.sin(t*5);
    spark(a,b,2,'#7041ef');spark(a,b,1,'#dcffff')
  }
  const steps=reasonRoute(p,danger);
  if(!steps.length)return;
  const green=p.id?'#78fff3':'#adff79',shade='#005b4b';
  for(let i=1;i<steps.length;i++){
    const k=steps[i-1],j=steps[i],dx=cx(j)-cx(k),dy=cy(j)-cy(k);
    const a=tileX(k)+dx*15,b=tileY(k)+dy*15;
    const arrow=[a-3*dy-3*dx,b-3*dx-3*dy,a,b,a+3*dy-3*dx,b+3*dx-3*dy];
    path(arrow,shade,4);path(arrow,green,2)
  }
  const goal=steps[steps.length-1],a=tileX(goal),b=tileY(goal);
  if(game.items.has(goal)||game.objective?.k===goal){
    for(const dx of [-1,1])for(const dy of [-1,1]){
      const corner=[a+dx*6,b+dy*10,a+dx*10,b+dy*10,a+dx*10,b+dy*6];
      path(corner,shade,3);path(corner,green)
    }
    return
  }
  box(a-6,b-6,13,13,shade,3);box(a-5,b-5,11,11,'#02aa65',3);
  path([a-3,b,a-1,b+2,a+3,b-2],white,2)
}
