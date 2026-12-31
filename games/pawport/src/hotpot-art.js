// The 4 x 4 sheet has fresh cuts, sides, condiments and the four cooked cuts.
function hotpotSprite(k,x,y,width,height,cooked=false){
 const tab=tabFor(6,k);
 if(tab<0)return;
 const i=hotpot.tabs[tab].items.indexOf(k),page=Math.floor(i/4);
 const pic=[art.ingredients,art.dishesB,art.dishesC][page],a=pic.width/4,b=pic.height/4;
 const r=cooked&&tab===0?3:tab;
 const y0=page?[.045,.038,.094,.005][r]:[.15,.04,.08,.02][r],h=page?[.95,.955,.78,.94][r]:[.84,.93,.78,.88][r];
 c.drawImage(pic,Math.floor(i%4*a)+2,Math.floor((r+y0)*b),a-4,b*h,x-width/2,y-height/2,width,height)
}
function hotpotIcon(k){
 const dip=tabFor(6,k)===2;
 hotpotSprite(k,0,0,34,dip?24:27)
}
function serveFood(list,x,y,size,ratio,done){
 const n=list.length;
 for(let i=n-1;i>=0;i--){
  const d=(i-(n-1)/2),unit=size/(1+.52*(n-1));
  const xc=x+unit*.61*d,yc=y+Math.cos(i*2.8)*unit*.04;
  hotpotSprite(list[i],xc,yc,unit,unit*ratio,done)
 }
}
function hotpotOrderArt(x,y,w,ghost){
 const plated=w.where!==0;
 const list=plated?hotpot.plated(w):hotpot.inPot(w);
 const sauces=plated?hotpot.sauces(w):[];
 at(x,y,()=>{
  if(!ghost)c.scale(.91,.91);
  egg(0,3,24,9,'#91816b');egg(0,2,24,9,'#e8d2ae');
  egg(0,1,23.5,8.5,'#fffaf0');egg(0,1,21,6.9,'#475578');egg(0,1,20.1,6.2,'#f9ecdf');
  serveFood(list,-2,-2,34,.52,!!w.step);
  sauces.forEach((k,i)=>hotpotSprite(k,18-9*i,5,12,8.5))
 })
}
function paintHotpot(w,t,p){
 if(w.where===3){objectAt(40,17.5,w,6);return}
 if(!w.item)return;
 const cooking=hotpot.inPot(w),plated=hotpot.plated(w),sauces=hotpot.sauces(w);
 if(plated.length){
  c.save();c.shadowBlur=7;c.shadowColor='#56200e88';c.shadowOffsetY=4;
  serveFood(plated,173,86,76,.46,true);c.restore()
 }
 sauces.forEach((k,i)=>hotpotSprite(k,211-i*30,115,32,20.5));
 if(!cooking.length)return;
 const boiling=p>=0&&!reduced;
 const cooked=w.step||p>.63;
 c.save();
 // Keep the ingredients behind the copper rim as they bob in the broth.
 c.beginPath();c.ellipse(63,72,49,15,0,0,Math.PI*2);c.clip();
 const y=boiling?75+1.4*Math.sin(t*11):74;
 serveFood(cooking,63,y,72,.46,cooked);
 if(!w.step){
  c.fillStyle='rgba(254,161,51,.22)';c.fill();
  egg(64,83,35,4,'#f6ae5159');
 }
 if(boiling)for(let i=0;i<22;i++){
   const x=21+i*23%84,v=(t*2.8+i*.28)%1,py=78+i*13%10-v*13;
   c.globalAlpha=Math.sin(v*Math.PI)*.7;
   egg(x,py,1.9*v,1.2*v,'#fff9ce');
   egg(x+.24,py+.3,1.4*v,1*v,'#d18236')
 }
 c.restore();
 if(boiling)for(let i=0;i<4;i++){
   c.save();c.beginPath();
   const x=38+16*i,bend=4*Math.sin(t*7+i);
   c.moveTo(x,71);c.bezierCurveTo(x-6+bend,62,x+7+bend,57,x+bend,46);
   c.strokeStyle=lineColor(46,25,'#ffffff00','#fff9df99','#ffffff00');
   c.lineWidth=2.5;c.lineCap='round';c.stroke();c.restore()
 }
}
