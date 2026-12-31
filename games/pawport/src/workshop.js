// The work surface is rendered in 240 logical units. All hit testing is shared
// with the keyboard/tap workflow so physical interactions do not skip a step.
const sprites={
 red:[38,15,258,295],blue:[353,12,250,300],bell:[637,43,297,264],tray:[940,74,309,211],
 coffee:[14,318,304,302],tea:[326,339,307,275],milk:[688,324,195,302],sugar:[947,348,289,276],
 ice:[15,640,304,265],lid:[355,632,229,278],one:[631,640,303,261],round:[940,640,311,261],
 bag:[7,916,314,310],hat:[321,939,325,269],scarf:[648,911,279,320],brolly:[963,911,285,317]
};
function sprite(k,x,y,w,h=w){
 const [sx,sy,sw,sh]=sprites[k],z=Math.min(w/sw,h/sh);
 c.drawImage(art.props,sx,sy,sw,sh,x-sw*z/2,y-sh*z/2,sw*z,sh*z)
}
function plate(k,x,y){
 at(x,y,()=>{
  round(-18,-10,36,20,3,lineColor(-10,20,'#fff8dc','#f5ca63','#f6a22f'),'#603215',1);
  round(-16.5,-8.6,33,17,2,'#ffffff12','#b17728',.6);
  round(-16,-8,6,16,1,'#186873');label('A',-13,1,'white',4.8);
  label(k.slice(1),2.6,.7,'#362933',15,900);
  for(let i of [-6,6])egg(14,i,.8,.8,'#775547')
 })
}
const ferryRoutes={
 light:['A','#bb5233'],garden:['B','#3c8350'],isle:['C','#277ca0'],
 bay:['D','#12847c'],park:['E','#85539e'],port:['F','#b56b12']
};
const isPlateKey=k=>/^p\d+$/.test(k);
function paperSlip(x,y,k,seal,num=1,extras=[]){
 at(x,y,()=>{
  const plate=isPlateKey(k);
  c.rotate(-.045);
  for(let i=num-1;i>0;i--){
   round(-23+i*2,-12-i*2,46,27,2,i===2?'#e2b47b':'#ffe1ad','#704a28',.8);
  }
  round(-23,-12,46,27,2,lineColor(-12,28,'#fffae8','#ffeacf'),'#633c22',.65);
  if(plate){
   round(-22,-11,44,5,1,'#347875');label('REGISTRY',-2,-8,'white',4.2,700);
   label('A · '+k.slice(1),-5,2,'#23454b',9.4);
   if(extras.length)extras.forEach((key,i)=>at(-13+12*i,10,()=>{c.scale(.31,.31);dmvIcon(key)}));
   else for(let i=0;i<3;i++)box(-18,8+i*2,18-i*3,.6,'#987153');
   if(seal){
    const color={red:'#c62718',blue:'#196bae',green:'#167552',purple:'#794298'}[seal];
    egg(14,7,7.3,7.3,color);egg(14,7,6.2,6.2,'#fff8df');egg(14,7,5.6,5.6,color);label('✓',14,7,'#fff',8)
   }
   return
  }
  c.shadowColor='transparent';
  const [letter,color]=ferryRoutes[k];
  round(-22,-11,44,6,1,color);
  label('FERRY   '+letter+'   ×'+num,0,-7.7,'#fff7df',5,800);
  label(labels[k],-10,1.6,ink,8);
  for(let i=0;i<8;i++)box(-19+i*1.4,8,i%3===0?1.05:.55,4.6,ink);
  for(let i=0;i<6;i++)box(10,-3+i*3,.5,1.55,'#ae8051');
  if(seal==='fast'||seal==='returnFast')ferryBolt(4,1,.5);
  extras.forEach((id,i)=>at(-4+i*9,10.3,()=>{c.scale(.24,.24);ferryExtra(id)}));
  if(seal){
   const holes=seal==='one'||seal==='fast'?[4.5]:[.2,8.8];
   for(const y of holes){
    egg(16,y+.5,3.25,3.25,'#fff');egg(16,y,3.25,3.25,'#c0986a');
    egg(16,y,2.8,2.8,lineColor(y-3,6,'#1c1111','#704632'))
   }
  }
 })
}
function tagNumber(x,y,n){
 at(x,y,()=>{
  egg(0,-9,6,6,'#81551f');egg(0,-9,4,4,'#f9da91');egg(0,-9,2,2,'#644228');
  round(-12,-8,24,22,5,lineColor(-8,22,'#ffeeac','#f9bc42','#ae5e12'),'#613212',.85);label(n,0,4,'#713815',14,900)
 })
}
function route(k){
 const [letter,color]=ferryRoutes[k];
 round(-16,-12,32,24,3,'#fff4d0','#804c2c',.85);
 round(-14.5,-10.4,29,18,2,color);label(letter,0,-.4,'#fff1c4',13);
 for(let i=0;i<8;i++)box(-12+i*3.2,9,1.7,1,'#926845')
}
function ferryPath(d,fill,edge,width=.65){
 const p=new Path2D(d);
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
}
function ferryBolt(x,y,scale){
 at(x,y,()=>{
  c.scale(scale,scale);c.lineJoin='round';
  const bolt='M1 -8H6L1 -1H6L-5 9L-2 2H-7Z';
  at(0,1,()=>ferryPath(bolt,'#965019','#693811',1));
  ferryPath(bolt,lineColor(-8,17,'#fff5a0','#ffb618','#ffec63'),'#9e530c',1);
  ferryPath('M-5 .8L1.5 -7H4M1 0H4L-2 5.5',null,'#fffac4',1)
 })
}
function ferryExtra(k){
 c.lineJoin='round';c.lineCap='round';
 const brass=lineColor(-14,28,'#ffffc7','#e69927','#a44d15','#f3ba4d','#b2621a');
 if(k==='bike'){
  for(let x of [-10,10]){
   egg(x,5,8.25,8.25,lineColor(-3,16,'#635a55','#17191b','#40312a'));
   egg(x,5,6.6,6.6,'#c08a4f');egg(x,5,6,6,'#fff3d4');
   at(x,5,()=>{
    for(let n=0;n<6;n++){c.rotate(Math.PI/6);box(-.2,-6,.4,12,'#a79982')}
    ferryPath('M-6 -4Q-3 -8 2 -7',null,'#bfb3a7',.6)
   })
  }
  const frame='M-6 -5L-10 5H-1L-7 -7M-5 -4L6 -5L-1 5M10 5L5 -9H10';
  ferryPath(frame,null,'#0c4249',2.6);
  ferryPath(frame,null,lineColor(-10,16,'#93f6e2','#22bcb2','#117283'),1.55);
  round(-11,-9,7.8,2.8,1.3,lineColor(-9,3,'#c27338','#672e17'),'#522c13',.65);
  round(7,-10.5,5,2.7,1.2,'#814520','#502616',.6);
  for(let x of [-10,-1,10]){egg(x,5,1.6,1.6,'#52321b');egg(x,4.8,1,1,brass)}
  ferryPath('M-1 5L1 8H3',null,'#61432e',1.25);
  return
 }
 if(k==='luggage'){
  c.rotate(-.09);
  round(-5,-13,10,7,2.5,'#693918','#472216',1);
  round(-3.4,-11.4,6.8,5.3,1.15,'#eec677');
  for(let x of [-10,7])round(x,9,3.5,4.1,1.4,'#493025');
  round(-15,-8.5,30,19.6,4,lineColor(-8,19,'#d89653','#693216','#482414'),'#4c2c1c',.85);
  round(-14.7,-8.2,27,18,3.4,lineColor(-8,18,'#ffe3a0','#db843b','#c56123','#903b17'),'#8f4319',.85);
  round(-13,-6.5,24,14.5,2.2,'#ffffff00','#ffcc8177',.62);
  for(const x of [-10,4.5]){
   round(x,-8.3,3.3,18.7,.7,lineColor(-8,19,'#aa6937','#5f271c','#94421d'),'#673217',.5);
   round(x-.4,-1.7,4.1,4.1,.6,brass,'#6a3819',.6);
   round(x+.55,-.55,2.2,1.65,.3,'#7d411f')
  }
  at(10,-6,()=>{
   c.rotate(-.43);
   ferryPath('M0 2V-3',null,'#684226',.8);
   round(-2.75,.3,5.5,8.3,1.15,lineColor(0,8,'#87e9d9','#167e84'),'#225556',.6);
   egg(0,1.9,.7,.7,'#fdf3c3');box(-1.65,4.3,3.3,1.7,'#fff4ca')
  });
  return
 }
 // 舷窗和宠物牌用同一套黄铜包边。
 egg(0,0,14,14,'#743a13');egg(0,-.35,13.4,13.4,brass);
 egg(0,.1,11,11,'#733915');
 if(k==='pet'){
  egg(0,.3,10.3,10.3,lineColor(-10,20,'#ff9897','#c54650','#922438'));
  ferryPath('M-8 -4Q-4 -11 5 -8',null,'#ffc7ad',.65);
  const pad=lineColor(-1,9,'#fff9df','#ffcc7d');
  ferryPath('M-6 4C-6 2-2 -2 0 -2S6 2 6 4C6 9 2 6 0 6S-6 9-6 4Z',pad,'#742538',.6);
  for(let x of [-6.35,-2.3,2.3,6.35])at(x,Math.abs(x)>3?-2.2:-5.3,()=>{
   c.rotate(x*.09);egg(0,.3,2.1,2.9,'#902d2d');egg(0,0,1.92,2.6,pad);
   egg(-.4,-1.4,.88,.65,'#fff')
  });
  return
 }
 for(let n=0;n<8;n++)at(0,0,()=>{
  c.rotate(Math.PI*n/4);
  egg(0,-12,.8,.8,'#8b4514');egg(-.15,-12.25,.49,.49,'#ffecaa')
 });
 c.beginPath();c.arc(0,0,10.1,0,7);c.clip();
 box(-11,-11,22,23,lineColor(-11,12,'#3295d8','#bceef0'));
 egg(4,-4,2.5,2.5,'#ffde73');
 box(-11,1,22,10,lineColor(1,9,'#2dbac1','#134781'));
 ferryPath('M-11 5Q-5 3 1 5T11 5V11H-11Z','#10557b');
 ferryPath('M-6 1L-1 -7V1ZM0 -4L4 1H0Z','#fff7dc');
 ferryPath('M-7 2H5L2 4H-5Z','#87381b');
 ferryPath('M-8 6H0M1 7H6M6 3H10',null,'#8ae9e4',.8);
 ferryPath('M-10 -1Q-8 -10 1 -10L-10 4Z','#ffffff66')
}
function cup(x,y,w,size){
 const cold=w.parts.includes('ice'),milk=w.parts.some(k=>['milk','oat','coconut'].includes(k)),n=portions(w,'sugar');
 if(w.parts.includes('lid')){sprite('lid',x,y,size,size);return}
 const tea=w.step&&w.origin===1;
 const cx=x-size*(tea?.017:.018),cy=y-size*(tea?.128:.048);
 const rx=size*(tea?.276:.263),ry=size*(tea?.070:.082);
 if(!tea&&(cold||!w.step)){
  c.save();c.beginPath();c.rect(x-size*.5,y-size*.252,size,size*.8);c.clip();
  sprite('coffee',x,y,size);c.restore();
  egg(cx,cy-size*.053,size*.311,size*.151,lineColor(cy-size*.22,size*.29,'#fff6df','#be8850','#ffdfad'));
  egg(cx,cy-size*.045,size*.296,size*.13,lineColor(cy-size*.17,size*.25,'#b28159','#f2d6ad','#fff4df'))
 }else sprite(tea?'tea':'coffee',x,y,size);
 if(!w.step)return;
 if(milk||cold&&!tea){
  const fill=milk?(tea?['#d59047','#efc999']:['#a85f27','#ecc38e']):['#56290a','#211410'];
  egg(cx,cy,rx,ry,lineColor(cy-ry,ry*2,...fill))
 }
 if(w.parts.includes('cocoa')){
  for(let j=0;j<26;j++)egg(cx+Math.cos(j*2.4)*rx*Math.sqrt(j/26),cy+Math.sin(j*2.4)*ry*Math.sqrt(j/26),size*.014,size*.008,'#723516')
 }
 if(w.parts.includes('caramel')||w.parts.includes('honey')){
  at(cx,cy,()=>{
   c.scale(size,size);
   c.strokeStyle=w.parts.includes('caramel')?'#9b4522':'#f5b32d';c.lineWidth=.019;
   c.stroke(new Path2D('M-.19 .012Q-.21 -.065 -.04 -.018T.16 -.026Q.22 .035 .06 .015T-.09 .041'))
  })
 }
 if(cold)sprite('ice',cx-size*.06,cy-size*.045,size*.32);
 // Keep at most three cubes visible in the cup. The badge shows the full count.
 for(let i=0;i<Math.min(3,n);i++){
  const z=size*.103;
  at(cx+(i===0?.6:i===1?-.53:0)*z,cy-(i===2?1.45:.57)*z,()=>{
   c.rotate(i===1?-.15:.15);
   round(-z/2,-z/2,z,z,z*.15,lineColor(-z/2,z,'#fffdf4','#dacbbf'),'#dcd1c2',.15);
   round(-z/2,-z/2,z,z*.26,z*.1,'#fff')
  })
 }
 cafeGarnish(w,cx,cy,size)
}
const cupSizes={small:[23,31,'S'],medium:[28,35,'M'],large:[33,39,'L'],jumbo:[38,43,'XL']};
function icon(k){
 if(materials[8].includes(k))gongfu.icon(k);
 else if(materials[7].includes(k))yumcha.icon(k);
 else if(materials[6].includes(k))hotpot.icon(k);
 else if(materials[4].includes(k))lottery.icon(k);
 else if(materials[5].includes(k))market.icon(k);
 else if(isPlateKey(k))plate(k,0,0);
 else if(cupSizes[k]){
  const [size,,letter]=cupSizes[k];
  cup(0,15-size*.47,{origin:0,parts:[],step:0},size);
  round(-18,-14,letter==='XL'?12:9,7.8,2.5,lineColor(-14,8,'#3a8470','#195044'),'#fff0b2',.5);
  label(letter,letter==='XL'?-12:-13.5,-9.8,'#fff4ce',5.5,780)
 }
 else if(ferryRoutes[k])route(k);
 else if(k==='fast'||k==='returnFast'){
  sprite(k==='fast'?'one':'round',1,0,33,29);
  ferryBolt(-10,-5,1.1)
 }
 else if(ferryTabs[2].items.includes(k))at(0,0,()=>ferryExtra(k));
 else if(sprites[k])sprite(k,0,0,33,29);
 else if(materials[0].includes(k))dmvIcon(k);
 else if(materials[1].includes(k))cafeIcon(k);
 else if(materials[3].includes(k))lockerIcon(k)
}
function supply(el,k){
 el.width=200;el.height=160;canvas(el,40);at(20,16,()=>icon(k))
}
function objectAt(x,y,w,s,ghost=false){
 c.save();c.shadowColor='#2d0c0166';c.shadowBlur=6;c.shadowOffsetY=4;
 if(practice[s])practice[s].objectAt(x,y,w,ghost);
 else if(s===0||s===2){
  if(w.step)paperSlip(x,y,w.item,w.parts[0],w.count,w.parts.slice(1));else at(x,y,()=>icon(w.item))
 }else if(s===1){
  const size=cupSizes[w.item][1];
  cup(x,y,w,ghost?size*.86:atTray(w)?Math.min(34,size):size)
 }else{
  if(w.step)tagNumber(x,y,w.origin+1);
  else at(x,y,()=>{c.scale(1.17,1.17);icon(w.item)});
  w.parts.forEach((k,i)=>at(x+(w.step?14:17),y+(w.parts.length===1?6:i*14-7),()=>{
   c.shadowColor='transparent';
   round(-7.6,-7,15.2,14,3,'#fff0cb','#a26c31',.64);
   c.scale(.38,.38);lockerIcon(k)
  }))
 }
 c.restore()
}
function workArt(el,s,w,t,progress){
 canvas(el,240);
 const running=progress>=0;
 four('stations',s,0,38,240,107);
 box(0,0,240,38,lineColor(0,38,'#6d361d','#b26b3c','#98522b','#a55b33','#67311a'));
 for(let j=0;j<55;j++)box((j*107)%240,(j*19.6)%37,17+j%27,.34,j%2?'#ffc87829':'#42160031')
 box(0,1,240,1,'#f6b668');box(0,35,240,1,'#eeaa6b');box(0,37,240,4,lineColor(37,4,'#2a0f0599','#12040000'));
 round(6,3,166,30,5,lineColor(3,30,'#f9d490','#ac6829','#f5c074'),'#593013',.8);
 round(9,5,160,25.5,3,lineColor(5,26,'#814420','#b77e48'),'#9a5728',.9);
 round(10,6.4,158,22.8,2.6,lineColor(6,23,'#f5ddb1','#fcebc9'));
 sprite('bell',205,16,40,32);
 if(s===3)for(let i=0;i<3;i++)label(i+1,[51,122,193][i],64.8,'#5c280d',10,850);
 if(s===0){
  const plate=w.item?w.item.slice(1):'A-'+String((job()?.id||0)+1).padStart(2,'0');
  label(plate,63.5,63.5,running?'#ffe085':'#bcf5c6',10,650)
 }
 if(s===4){
  if(!w.item||w.where===0)for(const {key,x,y} of keypad)label(key,x,y+.1,key==='→'?'#066046':key==='⌫'?'#a0321a':'#5c3416',key==='⌫'?7.6:9,850);
  if(!w.item||w.where!==0)label('0 1 2 3 4 5 6 7 8 9',61,63,'#b3efae',6.4,650)
 }
 if(s===5&&!w.step)label(w.item?w.count+' 件':'0 件',54,117,'#24594d',7,780);
 if(s===8){paintGongfu(w,t,progress);return}
 if(s===7){paintYumcha(w,t,progress);return}
 if(s===6){paintHotpot(w,t,progress);return}
 if(!w.item)return;
 let tray=w.where===3;
 const cx=tray?43:[[62,174],[68,194],[61,154],[51,122,193],[61,172],[53,170]][s][w.where];
 const cy=tray?17.8:[[114,108],[102,112],[101,111],[102,102,102],[63,109],[75,109]][s][w.where];
 if(running&&s===1){
   const gy=progress<.95?1:.2;
   c.save();c.globalAlpha=gy;
   c.beginPath();
   if(!w.where){c.moveTo(64,81);c.lineTo(65,100)}
   else {c.moveTo(155,88);c.quadraticCurveTo(174,82,190,108)}
   c.strokeStyle=w.where?'#9d4814':'#702300';c.lineWidth=2.2;c.stroke();c.restore()
 }
 if(running&&s===3){
  c.save();c.globalAlpha=1-progress;objectAt(cx,cy+progress*8,w,s);c.restore()
 }else{
  objectAt(cx,cy,running&&s===1&&progress>.43?{...w,step:1}:w,s)
 }
 if(running&&(s===0||s===2||s===4||s===5)){
  const pos=cy-11+progress*22;
  box(cx-21,pos-2,42,4,'#1cffb642');box(cx-21,pos,42,.8,'#7affcc')
 }
}
