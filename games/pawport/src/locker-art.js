// 绘制在以物品中心为原点的 40 × 32 区域内，拖动时和物料栏共用。
function lockerIcon(k){
 const shape=(d,fill,edge,width=.7)=>{
  const p=new Path2D(d);
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.lineWidth=width;c.strokeStyle=edge;c.stroke(p)}
 };
 const line=(d,edge,w)=>shape(d,null,edge,w);
 const across=(x,width,...colors)=>{
  const g=c.createLinearGradient(x,0,x+width,0);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g
 };
 const silver=(y,h)=>lineColor(y,h,'#747278','#fffff4','#cbc5b8','#75695e','#e7dcc4');
 const brass=(y,h)=>lineColor(y,h,'#ffec9d','#e99e28','#97501b','#ffdb74');
 const stud=(x,y,r=.78)=>{
  egg(x,y+.16,r,r,'#623319');egg(x,y,r*.81,r*.81,brass(y-r,2*r));egg(x-r*.24,y-r*.36,r*.33,r*.23,'#fff8d1')
 };
 const buckle=(x,y,w,h)=>{
  round(x,y,w,h,.85,brass(y,h),'#692e15',.48);
  round(x+.86,y+.82,w-1.72,h-1.64,.35,'#683314');
  round(x+w*.45,y+.4,.65,h*.56,.27,'#ffe890')
 };
 c.save();c.shadowColor='transparent';c.lineCap='round';c.lineJoin='round';
 at(0,12.4,()=>{
  c.scale(1,.175);
  const shade=c.createRadialGradient(0,0,1,0,0,16);
  shade.addColorStop(0,'#4b1e0477');shade.addColorStop(1,'#6e350000');
  egg(0,0,16,16,shade)
 });
 switch(k){
 case 'suitcase':{
  c.rotate(-.07);
  for(let x of [-4.2,3])round(x,-13.5,1.4,7,.4,across(x,1.4,'#575757','#fff','#827d77'),'#484744',.44);
  round(-5.1,-14.7,10.5,2.5,1.2,lineColor(-15,3,'#8d7760','#372b24'),'#442518',.55);
  for(const x of [-6.8,6.8]){
   egg(x,11.6,1.8,2.2,'#221815');egg(x-.35,11.6,.88,1.36,silver(10,3))
  }
  round(-10.8,-8.8,22.5,20.8,4.4,across(-11,23,'#154267','#429ca4','#063848','#48949d','#062d40'),'#1d3039',.8);
  round(-11.2,-8.95,19.2,20.2,4,lineColor(-9,20,'#a6eded','#2399ae','#15699b','#143e68'),'#18324c',.67);
  round(-10.5,-8.22,17.7,18.8,3.45,'#ffffff00','#a4edeea1',.55);
  for(const x of [-8,-4.25,-.5,3.25]){
   round(x,-5.92,1.88,14.7,.94,'#90dae1aa');
   round(x+.4,-5.92,1.65,14.13,.8,across(x+.4,1.65,'#0e5874','#144b6d','#39a8bc'))
  }
  line('M9 -7V10','#0b2835',.6);
  at(8.6,-6.6,()=>{
   c.rotate(-.33);line('M0 2Q-3 -3-1 -3.5T1 1','#8b5b26',.9);
   shape('M-3 2L-1.4 0H1.4L3 2V8H-3Z',brass(0,10),'#834219',.53);
   egg(0,1.45,.64,.64,'#67341f');round(-2.2,3.2,4.4,3.7,.35,'#fff2b3')
  });
  break
 }
 case 'backpack':{
  const leather=across(-11,22,'#762b20','#df6433','#c94824','#772116');
  line('M-3 -9Q-4 -17 2 -13L4 -9','#5d2b1c',2.3);
  line('M-3 -11Q-2 -15 1 -13','#edb15d',.65);
  for(const x of [-12,7]){
   round(x,-7,6,18,3,'#52251e','#391f19',.6);
   round(x,-.5,6,11,2.5,across(x,6,'#8b2520','#d25326','#71201a'),'#5f271d',.6);
   round(x-.3,-1,6.6,2.6,1,'#713019','#552217',.53)
  }
  shape('M-10 9L-9 -4Q-8 -12 0 -12T10 -4L10 9Q9 13 0 13T-10 9Z',leather,'#582618',.9);
  round(-9,1,18,11.2,3,lineColor(1,12,'#70251e','#d96739','#a8351d'),'#5e241b',.7);
  round(-7.3,4,14.6,6.9,1.8,'#c6452700','#ffb65a99',.45);
  shape('M-9 -7Q-7 -12 0 -12Q9 -11 9 -7L9 -1Q6 3 0 3T-9 -1Z',
   lineColor(-12,15,'#ff9c52','#df5c2f','#94281a'),'#742317',.8);
  line('M-7.4 -7Q-6 -11 1 -10.7M-7 0Q0 4 7 0','#ffb980',.6);
  for(let x of [-5.6,5.6]){
   round(x-1.33,-4.1,2.66,12.6,1.25,lineColor(-4,13,'#7a3418','#572115','#944724'),'#5b2717',.54);
   buckle(x-2.1,.5,4.2,4.3);stud(x,6.63,.54)
  }
  at(0,-5,()=>{c.rotate(.78);round(-2,-2,4,4,.5,'#ffce75','#82341b',.45);round(-.9,-.9,1.8,1.8,.3,'#7f341d')});
  break
 }
 case 'camera':{
  c.rotate(-.075);
  round(-13,-11.4,6,3.6,.72,silver(-12,5),'#30201a',.55);
  round(8,-11.5,4.7,3.4,.9,'#352820','#342215',.5);
  shape('M-6 -8L-3.4 -12.4H4L6.5 -8Z',silver(-13,6),'#3a332c',.75);
  round(-15.8,-9.2,31.6,20.5,3.15,silver(-10,22),'#352921',.9);
  round(-15.8,-4.6,31.6,13.8,1.3,across(-16,32,'#211e20','#504740','#352927','#181314'),'#171518',.6);
  round(-15.3,-5.4,6.8,14.8,2.1,across(-15,7,'#231c1c','#615757','#211912'),'#211913',.8);
  for(let n=0;n<5;n++)line('M-14 '+(-2+n*2.1)+'h4','#322727',.72);
  round(8.7,-8.1,4.7,2.68,.6,'#26384b','#352920',.45);
  line('M9.5 -7.4H11.3','#93d8ff',.6);egg(-11.9,-6.9,1.12,1.12,'#bb2c13');
  at(1.4,1,()=>{
   egg(1,.9,10.7,10.3,'#1b1311');
   egg(0,0,10.2,10.2,silver(-10.2,20.4));egg(0,0,9.1,9.1,'#302b2b');
   egg(0,0,7.9,7.9,lineColor(-8,16,'#605957','#1c1617','#756053'));
   egg(0,0,6.8,6.8,'#0b111e');
   egg(0,0,5.97,5.97,lineColor(-6,12,'#55729e','#102445','#39275e','#4bcde0'));
   egg(0,0,3.73,3.73,'#0b1024');
   egg(-2.38,-2.75,1.86,1.47,'#d3ffffdd');egg(.63,-3.62,.73,.73,'white');
   line('M1 5Q4 4 4.7 1','#9eefff',.66)
  });
  break
 }
 case 'violin':{
  c.translate(0,-.6);c.rotate(.89);
  const body='M-1 -8Q-8 -8-6 -2Q-3 1-7 4C-13 13-4 16 0 16S13 13 7 4Q3 1 6 -2Q8 -8 1 -8Z';
  at(.8,.8,()=>shape(body,'#562011','#3c2113',.92));
  shape(body,across(-9,18,'#833015','#f69d36','#da7221','#a73d14','#602311'),'#87350e',.72);
  at(0,.5,()=>{c.scale(.92,.91);line(body,'#ffd260',.49)});
  for(const side of [-1,1])at(0,0,()=>{
   c.scale(side,1);
   line('M3.7 1C2 -.5 2.4 7 3.8 6.4','#351710',.76);
   egg(3.58,.75,.72,.72,'#351710');egg(3.65,6.18,.72,.72,'#351710');
   for(const y of [-17,-14.4])round(0,y,3.65,1.4,.65,'#482318')
  });
  shape('M-1.5 -18H1.4L2 0H-2Z',across(-2,4,'#1c1618','#5c4941','#21191a'),'#291b13',.5);
  egg(0,-17.6,1.98,2.1,lineColor(-20,5,'#7b3216','#fca643','#72230a'));
  shape('M-2.4 8H2.4L.54 15H-.55Z','#241b18','#4f2515',.46);
  round(-2.3,4.15,4.6,1.2,.4,'#ffe59c','#70351a',.4);
  line('M-.54 -14L-1.18 9M.54 -14L1.18 9','#fff2ba',.33);
  line('M-6.7 8Q-7 12-3 13','#ffd886',.8);
  break
 }
 case 'coat':{
  const cloth=across(-11,22,'#714023','#f9b75f','#d47a2e','#f4a74c','#8c4417');
  shape('M-6 -11L-12 -8L-16 5L-11 7L-7 -2H7L11 7L16 5L12 -8L6 -11Z',cloth,'#713313',.78);
  shape('M-8 -9L-7 1L-11 12Q-1 15 11 12L7 1L8 -9L3 -12H-3Z',cloth,'#743710',.8);
  shape('M-4 -12H4L0 -4Z','#643121');
  for(const side of [-1,1])at(0,0,()=>{
   c.scale(side,1);
   shape('M4 -13L8 -9L5 -8L6 -6L0 -1L.5 -7Z',lineColor(-13,11,'#ffe5a4','#e99039'),'#98501f',.6);
   shape('M4 5L8 4L8.3 5.8L4.4 6.7Z','#a9541b','#8b491f',.47);
   line('M11 3L15 1M4 8L4.8 12','#94461b',.65);
   for(const y of [-3,4,8])stud(2.35,y,.84)
  });
  line('M0 -1V13','#7d3e1f',.62);
  round(-8,-.7,16,2.95,.75,lineColor(-1,4,'#985125','#69321a'),'#682f15',.5);
  buckle(-2.6,-1.25,5.2,4.1);
  break
 }
 case 'gloves':{
  for(const side of [-1,1])at(side*7.35,side*-1.2,()=>{
   c.scale(side,1);c.rotate(.33);
   const mitten='M-6 8L-9 0Q-9 -6 -5 -3L-4 -1V-7C-4 -15 7 -15 7 -7V0L5 8Z';
   shape(mitten,across(-8,15,'#7e152e','#e44758','#fd6d6a','#a31e3b'),'#7c182f',.78);
   line('M1 -10Q5 -10 5 -6M-6 -1L-4 2','#ffa299',.73);
   at(1,-2,()=>{
    for(let i=0;i<3;i++){c.rotate(Math.PI/3);line('M0 -3.7V3.7','#fff2d0',.93)}
    egg(0,0,1.3,1.3,'#fff5d8')
   });
   round(-6.8,6,13,5.14,2.2,lineColor(6,5,'#fff9e9','#f9dbae','#ca965f'),'#8b452e',.65);
   for(let n=0;n<6;n++)round(-5.45+n*1.94,6.5,1.23,3.52,.6,'#fff9e99a')
  });
  break
 }
 case 'boots':{
  for(const side of [-1,1])at(side*6.1,side*1.62,()=>{
   c.scale(side,1);
   shape('M-5 7L11 8V11H1L-1 10V11H-5Z','#30221e','#281911',.65);
   shape('M-5 -13H5L4 1Q4 3 8 4Q12 5 11 9H-5Z',
    across(-5,16,'#42211a','#9f4727','#5a281b','#ba6137','#61331e'),'#43201a',.8);
   round(-5.6,-13.4,11.45,4,1.1,lineColor(-14,5,'#ffbb6d','#a84421','#762c17'),'#632817',.52);
   line('M-3 -8V-3M7 5Q10 5.5 10 7','#ffc587',.77);
   round(-5.1,-1.1,9.7,2.7,.65,'#472317','#341812',.5);buckle(-.6,-1.96,4.4,4.24);
   line('M-4 8H10','#cf8744',.63)
  });
  break
 }
 case 'fragile':{
  c.rotate(-.17);
  round(-12,-11,25,24,3.6,'#92401c','#753417',.62);
  round(-12.6,-12,25.3,24,3.5,lineColor(-12,24,'#fffdf0','#ffd794'),'#a94e1d',.62);
  round(-11,-10.5,22,21,2.3,lineColor(-10,21,'#ff7153','#db3224','#a11b17'));
  shape('M-5 -7H0L-2 -4L.7 -2L-1 1L3 -2L.4 -4L2.3 -7H5V-3Q5 2 1 2.5V6L4 7H-4L-1 6V2.5Q-5 2 -5 -3Z','#fff8dc');
  shape('M5 11L12 4Q6 4 5 11Z',lineColor(4,7,'#fff8db','#e3ab64'),'#a9552c',.6);
  line('M-9 -7Q-9 -9 -7 -9H-2','#ffc595',.8);
  break
 }
 case 'waterproof':{
  c.rotate(.07);
  shape('M-11 -10H11L13 11Q1 14 -13 11Z',lineColor(-10,23,'#e4fffd','#8ddfe9','#3497cf','#1160a8'),'#185271',.86);
  line('M-9 -6L-10.8 9Q-3 11 8 10M9 -6L10 4','#baf9ff',.76);
  round(-12.5,-12.8,25,5.2,1.35,lineColor(-13,5,'#c2fbff','#198bcd','#084e80'),'#18435c',.63);
  line('M-10.5 -10.4H10.5','#bbecf9',.77);round(4,-13.3,5,5.25,1,silver(-13,6),'#274862',.54);
  shape('M0 -6Q6 1 6 3C6 10 -6 10 -6 3Q-6 1 0 -6Z',lineColor(-5,14,'#7cc6ff','#1768c4','#022e84'),'#e3fbff',1.05);
  line('M-2.8 1Q-5 4 -2 5','#fff',1.33);egg(2,6,1.4,.58,'#85e4ff');
  break
 }
 case 'dustCover':{
  c.translate(0,.45);
  line('M0 -7V-10Q4 -11 2 -14Q0 -16 -2 -13','#5b3b26',1.8);
  line('M0 -8V-10Q4 -11 2 -14Q0 -16 -2 -13','#ffd16d',.9);
  shape('M-12 -4Q-11 -8 -2 -10H2Q11 -8 12 -4V12Q1 15 -12 12Z',
   across(-12,24,'#60316e','#b184ca','#9560b2','#c599e3','#69337d'),'#442451',.87);
  line('M-10 9V-3Q-9 -7 -2 -8M2 -8Q8 -7 10 -3V9M-10 11Q0 13 10 11','#e7caf4',.66);
  round(-1.03,-9.5,2.06,22.7,.72,'#5c3768');line('M0 -8V12','#ffdd96',.82);
  round(-1.57,-8.7,3.14,5.9,.89,brass(-9,6),'#653e25',.5);
  egg(0,-4.37,.83,.91,'#6a3720');
  round(3,-2,5.6,4.4,.71,'#ffeece','#845477',.48);
  line('M4 -.5H7.6M4 .7H6.8','#a96555',.46);
  break
 }
 case 'strap':{
  c.rotate(-.24);
  const hide=lineColor(-10,22,'#ec9955','#a74d24','#753015','#4b2519');
  egg(-2,-2,13,8.58,'#5d2818');egg(-2,-2,12.3,7.8,hide);
  for(let i=0;i<3;i++){
   egg(-2,-1,11-i*1.85,6.3-i*1.25,'#50271b');
   egg(-2,-.28,10.63-i*1.85,5.93-i*1.25,i===2?'#301917':'#ca7641')
  }
  shape('M-15 -2Q-12 6 11 -1V7Q-14 15 -15 5Z',hide,'#552119',.86);
  shape('M-8 3L14 .5L17 4L14 8L-7 11Z',lineColor(1,10,'#eba65c','#ac4d20','#632915'),'#572415',.75);
  line('M2 3L13 1.8M4 8.5L13 7','#ffbd73',.55);
  for(let x of [4,8,12]){egg(x,5.9-.11*x,1.07,1.1,'#ffc081');egg(x,5.6-.11*x,.87,.92,'#441a10')}
  round(-11,1,4,9.4,1,across(-11,4,'#7e3b22','#c46a37','#7c301c'),'#552415',.62);
  buckle(-7.4,.55,9.6,11.28);round(-5,3.5,4.83,5.44,.5,'#ac5a2a');
  round(-3.25,1.1,1.62,6,.53,brass(1,5),'#63331a',.5);
  break
 }
 }
 c.restore()
}
