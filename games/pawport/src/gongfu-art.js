// Use the same tea tins and snack plates on the shelf, table, tray and picture menu.
function gfSprite(k,x,y,width,height){
 const tab=tabFor(8,k);if(tab<0)return;
 const i=gongfu.tabs[tab].items.indexOf(k),row=Math.floor(i/4)+(tab===2?2:0);
 const im=tab?art.gfFood:art.gfLeaves;
 const [a,b]=tab?[[.034,.25],[.27,.49],[.515,.732],[.76,.97]][row]:[[.005,.493],[.505,.996]][row];
 const sw=im.width/4;
 c.drawImage(im,i%4*sw+1,im.height*a,sw-2,im.height*(b-a),x-width/2,y-height/2,width,height)
}
gongfu.icon=k=>gfSprite(k,0,0,32,tabFor(8,k)===0?32:28);
function drawTeaCup(x,y,width,progress){
 const h=width*.85;
 c.drawImage(art.gfWare,71,746,486,413,x-width/2,y-h/2,width,h);
 if(progress<=0)return;
 // Fill each cup from below the rim. The highlights stay aligned with the porcelain.
 c.save();
 c.shadowColor='transparent';
 c.beginPath();c.ellipse(x,y-width*(.115+.085*progress),width*(.24+progress*.143),width*(.082+progress*.082),0,0,Math.PI*2);c.clip();
 c.drawImage(art.gfWare,689,118,486,413,x-width/2,y-h/2,width,h);c.restore()
}
function drawClayPot(x,y,width,angle=0){
 at(x,y,()=>{
  c.rotate(angle);c.drawImage(art.gfWare,8,105,607,427,-width/2,-width*.352,width,width*.704)
 })
}
gongfu.objectAt=(x,y,w,ghost)=>{
 at(x,y,()=>{
  if(w.pour!==3){drawClayPot(0,0,ghost?47:36);return}
  round(-26,-7,52,17,3,'#ba7331','#773f1e',.9);
  for(let i=0;i<3;i++)drawTeaCup(-20+i*9,1,10,1);
  const n=w.parts.length,gap=20/Math.max(1,n);
  w.parts.forEach((k,i)=>gfSprite(k,12+(i-(n-1)/2)*gap,(i%2)*3-2,20,17))
 })
};
function paintGongfu(w,t,progress){
 const onTray=atTray(w),pouring=gongfu.canPour(w),p=onTray?0:gongfu.progress(w),served=p===1;
 c.save();c.shadowColor='#4418088c';c.shadowBlur=9;c.shadowOffsetY=5;
 if(w.item&&!onTray)gfSprite(w.item,pouring?48:81,pouring?91:76,pouring?56:38,pouring?56:38);
 if(!pouring){
  drawClayPot(48,91,85);
  if(w.finish&&!reduced){
   for(let i=0;i<3;i++){
    const x=32+i*8,r=(t+i/3)%1;
    c.beginPath();c.moveTo(x,76);c.bezierCurveTo(x+5,65,x-6,63,x+Math.sin(t*4+i)*5,51-7*r);
    c.strokeStyle=lineColor(46,30,'#ffffec00','#fff6dda6','#fff7f030');c.lineWidth=1.7;c.stroke()
   }
  }
 }
 const cy=served?83:99;
 for(let i=0;i<3;i++)drawTeaCup(128+35*i,cy,served?26:34,p);
 if(pouring){
  const d=w.pour||0,turn=d%1,last=d>=2;
  const cup=Math.min(2,Math.floor(turn*3)),x=last?128+35*cup:163-35*Math.cos(d*Math.PI);
  const active=!!hand?.pouring;
  const tilt=active?.58:.22;
  const tipY=active?74:69,s=52,dx=s*.46,dy=-s*.15;
  drawClayPot(x-dx*Math.cos(tilt)+dy*Math.sin(tilt),tipY-dx*Math.sin(tilt)-dy*Math.cos(tilt),s,tilt);
  if(active){
   c.shadowColor='transparent';
   if(last){
    const a=(turn*9)%1;
    egg(x,tipY+a*19,1.25,2,'#ffbf43');egg(x-.4,tipY+a*19,.32,1,'#fff6bc')
   }else{
    round(x-1.3,tipY-1,2.6,20,1,'#de8217');round(x-.9,tipY,.83,19,.4,'#ffe38e')
   }
   egg(x,93,3.1,.68,'#ffdd75')
  }
  round(114,115,100,3,1.5,'#5a311e');
  if(p)round(114,115,100*p,3,1.5,'#ffdf72')
 }
 if(served){
  const n=w.parts.length,size=[0,51,48,42,35][n];
  w.parts.forEach((k,i)=>gfSprite(k,163+(i-(n-1)/2)*size,106,size,size*.76))
 }
 c.restore();
 if(onTray)objectAt(39,18,w,8)
}
function pourTea(ts){
 const w=job()?.work;
 if(!w||!gongfu.canPour(w)||ts-hand.pourStart<165)return;
 if(!hand.pouring){hand.pouring=true;note=null}
 const step=Math.floor(w.pour);
 gongfu.pour(w,Math.min(180,ts-hand.pourLast)/610);hand.pourLast=ts;
 if(Math.floor(w.pour)!==step){ding(w.pour===3?'done':'tap');render()}
 else paintFrame()
}
