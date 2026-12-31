let terrain,terrainKey=-1;
const tileX=k=>cx(k)*24+24,tileY=k=>cy(k)*24+24;
const teams=['#1582f4','#ff454d','#33b769','#a762ec'];
const badges=['P1','P2'].map(txt=>teams.map(color=>stroke(surface(20,14,()=>{
  box(1,1,18,10,color,2);rect(4,1,12,1,'#ffffff91');blit(pixelText(txt,white),5,3);
  poly([7,10,14,10,10,14],color);
}))));
const hotBomb=surface(21,21,()=>{blit(icons.bomb,0,0);c.globalCompositeOperation='source-atop';rect(2,6,15,14,'#ff4029bd')});
const digitsSmall=Array.from({length:10},(_,i)=>stroke(surface(9,11,()=>blit(pixelText(String(i),'#fff'),2,2))));
function splash(k,t){
  const x=tileX(k),y=tileY(k),s=game.fires.get(k);
  const life=(s.end-game.time)/BURN;
  const scale=Math.min(1,life*4,Math.max(.25,(1-life)*8+.28-distance(k,s.origin)*.24));
  for(let i=0;i<4;i++){
    const width=round(scale*(10-i*2.7+Math.sin(t*40+k*2)*.8)),
      color=['#175bbd','#0699ff','#68faff','#f7fff5'][i];
    if(width<1)continue;
    oval(x,y,width,width,color);
    for(let j=0;j<4;j++)if(game.fires.has(neighbor(k,j))){
      const [a,b]=dirs[j];
      rect(x+(a<0?-12:a===0?-width:0),y+(b<0?-12:b===0?-width:0),a?13:2*width+1,b?13:2*width+1,color)
    }
  }
  for(let l=0;l<4;l++){
    const a=t*6+l*1.57+k,rx=round(Math.cos(a)*11),ry=round(Math.sin(a)*11);
    oval(x+rx,y+ry,1,2,'#74ebff');dot(x+rx,y+ry-1,'#fff')
  }
  spark(x+round(5*Math.sin(k+t*36)),y-3,3,white)
}
function marker(k,color,facing){
  const x=tileX(k),y=tileY(k);
  const xx=x+10*facing;
  rect(xx-1,y-10,3,21,ink);rect(xx,y-10,1,20,white);
  poly([xx,y-10,xx-10*facing,y-6,xx,y-2],color)
}
function showObjective(t){
  const g=game,o=g.objective;
  if(!o)return;
  if(g.rule==='pearl'){
    for(const p of g.players)marker(p.home,teams[p.team],p.team===0?-1:1)
  }else{
    for(const i of [0,1]){
      const x=i?368:12;
      rect(x,130,4,52,ink);rect(x+1,132,2,48,teams[i]);
      for(let y=132;y<181;y+=8)rect(x,y,4,3,white)
    }
  }
  if(o.reset>0||o.carrier>=0)return;
  const x=tileX(o.k),y=tileY(o.k);
  oval(x,y+7,8,2,'#23404c6b');blit(icons[g.rule],x-10,y-12+Math.sin(t*5));
  if(g.rule==='soccer')blit(digitsSmall[Math.max(0,Math.min(9,Math.ceil(o.expire-g.time)))],x+5,y-16);
  else for(let j=0;j<3;j++)spark(x+Math.sin(t*3+j*2)*11,y+Math.cos(t*3+j*2)*10,2,white)
}
function drawFuse(x,y,life){
  rect(x-9,y+8,18,3,ink);
  rect(x-8,y+9,Math.max(0,Math.min(16,Math.ceil(16*life/FUSE))),1,life<.65?'#ff6941':gold)
}
function drawBoard(t){
  const g=game;
  if(terrainKey!==g.arena){terrain=arenaBase(g.arena);terrainKey=g.arena}
  c=$('#game').getContext('2d');c.setTransform(3,0,0,3,0,0);c.imageSmoothingEnabled=false;
  c.clearRect(0,0,384,288);blit(terrain,0,0);
  const shake=g.shake*9;
  c.save();c.beginPath();c.rect(12,12,360,264);c.clip();
  c.translate(round(shake*Math.cos(t*134)),round(shake*Math.sin(t*163)));
  drawHazards(g.arena,g.time,g.limit||180,g.rule);
  for(let k=0;k<N;k++)if(g.map[k]){
    const x=tileX(k)-12,y=tileY(k)-12;
    box(x+1,y+3,23,23,'#15553955',2);box(x+2,y+4,20,21,'#2b422c66');
    blit(arenaBlock(g.arena,k,g.map[k]),x,y-1)
  }
  for(const [k,kind] of g.items){
    if(g.fires.has(k)||g.bombs.has(k)||g.objective?.k===k)continue;
    const x=tileX(k),y=tileY(k),bob=round(1.25*Math.sin(t*3+k));
    oval(x,y+6,6,2,'#2367376b');blit(treasures[kind],x-11,y-13+bob);
    if(g.drops.some(drop=>drop.k===k)){
      for(let j=0;j<4;j++){
        const a=t*3+j*Math.PI/2;
        spark(x+Math.cos(a)*10,y+Math.sin(a)*9,2,'#d9a1ff')
      }
    }
    spark(x+7,y-7+bob,Math.sin(t*6+k)>0?2:1,white);dot(x-8,y+1,white)
  }
  showObjective(t);drawReason(t);
  if(g.bombs.size){
    const danger=forecast();
    for(let k=0;k<N;k++){
      const left=danger[k]-g.time;
      if(left<=0||left>.55)continue;
      const x=tileX(k)-12,y=tileY(k)-12;
      rect(x,y,24,24,left<.22?'#ff5d227d':'#ffb62458');
      for(const i of [1,19])for(const j of [1,19]){
        rect(x+i,y+(j===1?1:22),4,1,'#fff2a4');rect(x+(i===1?1:22),y+j,1,4,'#fff2a4')
      }
    }
  }
  for(const b of g.bombs.values()){
    const x=tileX(b.k),y=tileY(b.k),life=remainingFuse(b),h=Math.max(0,(b.travel-g.time)/.16);
    const bx=x+(b.from>=0?(tileX(b.from)-x)*h:0),by=y+(b.from>=0?(tileY(b.from)-y)*h-(b.toss?16:4)*Math.sin(h*Math.PI):0)-(b.sky?Math.max(0,.27-g.time+b.born)*170:0);
    const pulse=Math.sin(life*(life<.7?32:15))>0;
    oval(x,y+7,9,3,'#174b3575');
    const r=life<.7&&pulse?13:11+Math.sin(life*7)*.65;
    c.drawImage(life<1.1&&pulse?hotBomb:icons.bomb,round(bx-r),round(by-r-1),round(r*2),round(r*2));
    spark(bx+7,by-9,pulse?3:2,white);drawFuse(x,y,life)
  }
  for(const k of g.fires.keys())splash(k,t);
  c.restore();
  const order=g.players.slice().sort((a,b)=>a.y-b.y);
  for(const p of order)drawCharacter(p,t);
  const colors={wood:['#b25625','#ffcf63','#ee8537'],burst:['#47bcff','#b1ffff','#fff'],bubble:['#45e5ff',white,'#467cff'],star:[white,'#faff73','#ffdf16'],hurt:['#ff4382',white,'#fa1536']};
  for(const a of g.fx){
    const col=colors[a.type][a.n];
    if(a.type==='star')spark(a.x,a.y,Math.max(0,round(2-a.t*3)),col);
    else if(a.type==='wood'||a.type==='hurt')rect(a.x,a.y,2+a.n,2,col);
    else oval(round(a.x),round(a.y),1,1+a.n%2,col)
  }
}
function drawCharacter(p,t){
  if(!p.hp)return;
  const g=game,k=pos(p);
  let x=p.x*24+24,y=p.y*24+24;
  if(p.jumping>0){
    const z=p.jumping/.25;
    x+=(tileX(p.jumpFrom)-x)*z;y+=(tileY(p.jumpFrom)-y)*z-18*Math.sin(z*Math.PI)
  }
  x=round(x*3)/3;y=round(y*3)/3;
  if(p.revive>0){
    const sy=round(y-9-Math.sin(p.revive*2)*5);
    c.globalAlpha=.72;oval(round(x),sy,7,7,'#fffce7');rect(x-7,sy,15,8,white);
    rect(x-4,sy-1,2,3,ink);rect(x+2,sy-1,2,3,ink);c.globalAlpha=1;return;
  }
  const r=p.boss?1.25:1;
  const pose=p.trapped?5:p.cheer>0?6:p.kicking>0?4:p.walk?[1,0,2,0][floor(t*12)%4]:(t*.3+p.id*.32)%1>.965?3:0;
  const bounce=p.walk?(pose?1:0):round(.7*Math.sin(t*3+p.id));
  const team=teams[p.team];
  oval(round(x),round(y)+7,11,4,'#18253f7d');
  if(g.rule!=='free'){oval(round(x),round(y)+7,10,3,team);oval(round(x),round(y)+7,7,2,'#41294b')}
  if(p.shield>0){oval(x,y-3,12,13,'#e7ffff8c');spark(x-11,y-6,2,white);if(floor(p.shield*9)%2)c.globalAlpha=.55}
  if(p.trapped)oval(x,y-5,14,15,'#16baff9c');
  c.drawImage(heroSprite(p.hero,p.dir,pose,p.skin),x-13*r,y-19*r+bounce-(p.mount?4:0),26*r,30*r);c.globalAlpha=1;
  drawTalent(p,round(x),round(y),t);
  if(p.mount)c.drawImage(icons.mount,x-10,y-7,21,19);
  if(p.boss)c.drawImage(icons.crown,x-9,Math.max(0,y-33),18,15);
  if(p.trapped){
    c.save();c.strokeStyle='#e5ffff';c.lineWidth=1.35;c.beginPath();c.arc(x,y-5,14.2,0,Math.PI*2);c.stroke();
    c.lineWidth=2;c.strokeStyle='#61d6ff';c.beginPath();c.arc(x,y-5,12.5,.4,2.5);c.stroke();c.restore();
    rect(x-10,y-15,5,2,white);rect(x-11,y-14,2,4,white);
    blit(digitsSmall[Math.ceil(p.trapped)],x+5,y-8)
  }
  if(p.dartTime>0)line(x,y,tileX(p.dartEnd),tileY(p.dartEnd),'#ffdb50',2);
  const under=g.bombs.get(k);
  if(under){
    const life=remainingFuse(under),bx=tileX(k),by=tileY(k);
    c.drawImage(life<.7?hotBomb:icons.bomb,bx+1,by-4,12,12);drawFuse(bx,by,life)
  }
  if(p.id<mode){
    const markerY=Math.max(0,round(y-34+bounce));
    blit(badges[p.id][p.team],x+(y<32?(x>192?-27:7):-10),markerY);
  }else if(!p.boss&&g.rule!=='free'){
    box(x+6,y-17,8,8,ink);
    if(p.team)poly([x+10,y-17,x+14,y-13,x+10,y-9,x+6,y-13],team);
    else rect(x+7,y-16,6,6,team)
  }
  if(g.objective?.carrier===p.id)c.drawImage(icons.pearl,x+3,y-17,13,13);
  if(p.curse>0)c.drawImage(icons.curse,x-14,y-8,11,11);
  if(p.noticeEnd>g.time&&p.id<mode){
    c.save();c.font='bold 8px sans-serif';c.textAlign='center';c.fillStyle='#fff7c3';c.strokeStyle=ink;c.lineWidth=2.3;
    const tx=Math.max(38,Math.min(346,x)),ty=y<50?y+21:y-35;
    c.strokeText(p.notice,tx,ty);c.fillText(p.notice,tx,ty);c.restore()
  }
}
