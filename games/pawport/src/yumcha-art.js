// Both tea leaves and dim sum are drawn from the same cards used in the illustrated menu.
function teaSprite(k,x,y,width,height){
 const tab=tabFor(7,k);
 if(tab<0)return;
 const i=yumcha.tabs[tab].items.indexOf(k),row=Math.floor(i/4)+(tab===2?2:0);
 const image=tab?art.teaFood:art.teaTea;
 // The steamer baskets are a little taller than the porcelain plates.
 const [top,bottom]=tab?[[.02,.265],[.266,.516],[.522,.742],[.75,.98]][row]:[[.02,.49],[.52,.99]][row];
 const x0=tab?[0,.254,.499,.748,1]:[0,.25,.50,.75,1],col=i%4;
 const sw=(x0[col+1]-x0[col])*image.width,sh=(bottom-top)*image.height;
 c.drawImage(image,Math.round(x0[col]*image.width)+2,Math.round(top*image.height),Math.floor(sw)-4,sh,x-width/2,y-height/2,width,height)
}
yumcha.icon=k=>teaSprite(k,0,0,31,tabFor(7,k)===2?25:29);
function teaCup(x,y,key,size){
 const colors=['#8f3817','#d09833','#d78d42','#ffca39','#a4461c','#ab5a2b','#e4b447','#c0ad34'];
 at(x,y,()=>{
  c.scale(size/28,size/28);
  egg(0,4,14.5,5.5,'#735335');egg(0,3,14.5,5.4,'#e5b853');egg(0,3,13.6,5,'#fffae0');
  egg(0,3,10,3.9,'#325951');egg(0,3,9.4,3.4,'#f8e8c4');
  const cup=new Path2D('M-11 -5Q-10 6 0 6Q10 6 11 -5Z');
  c.fillStyle=lineColor(-5,12,'#b67a3d','#fff7cc','#e1be95','#fff0cb');c.fill(cup);
  c.beginPath();c.moveTo(-10,-2);c.quadraticCurveTo(0,5,10,-2);c.strokeStyle='#216d57';c.lineWidth=1.65;c.stroke();
  egg(0,-5,11.3,4.6,'#9d6c2b');egg(0,-5,10.7,4.1,'#fffbda');
  egg(0,-4.5,9.6,3.3,colors[yumcha.tabs[0].items.indexOf(key)]);
  egg(3.2,-5.7,4.2,.6,'#fff2bc8f');egg(-5.8,-4.7,1.2,.63,'#fff6bc')
 })
}
yumcha.objectAt=(x,y,w,ghost)=>{
 at(x,y,()=>{
  if(!w.step){teaSprite(w.item,0,0,28,27);return}
  const list=w.parts,n=list.length;
  if(!n){teaCup(0,0,w.item,36);return}
  const gap=[0,20,15,11,9][n],size=n<3?24:21;
  round(-25,-6,50,16,4,'#326656','#bb802b',1);
  teaCup(-16,1,w.item,18);
  list.forEach((k,i)=>teaSprite(k,6+gap*(i-(n-1)/2),-1+(i%2)*2,size,size*.82))
 })
};
function paintYumcha(w,t,progress){
 if(!w.item)return;
 if(atTray(w)){objectAt(39,18,w,7);return}
 c.save();c.shadowColor='#481f178c';c.shadowOffsetY=5;c.shadowBlur=9;
 if(w.where===0){
  teaSprite(w.item,88,107,35,33);
  if(w.step)teaCup(22,115,w.item,30);
  if(progress>=0&&!reduced){
   c.shadowColor='transparent';
   for(let i=0;i<3;i++){
    const base=98+i*3,v=(t*1.1+i*.35)%1;
    c.beginPath();c.moveTo(base,66);
    c.bezierCurveTo(base+6,61,base-6,55,base+6*Math.sin(t*4+i),42+8*v);
    c.strokeStyle=lineColor(44,22,'#fffbee00','#fff7e6a0','#ffeddc00');c.lineWidth=1.6;c.stroke()
   }
  }
 }else{
  const n=w.parts.length;
  teaCup(125,106,w.item,n<3?37:29);
  const pos=[[],[[176,96,60]],[[159,97,43],[200,96,42]],[[183,84,42],[155,104,41],[201,105,39]],
    [[152,83,36],[195,83,36],[165,104,37],[207,104,36]]][n];
  w.parts.forEach((k,i)=>{
   const [x,y,size]=pos[i];teaSprite(k,x,y,size,size*(tabFor(7,k)===1?.74:.67))
  })
 }
 c.restore()
}
