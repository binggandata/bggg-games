// Registry tools, centred on the same 40 × 32 drawing grid as the other supplies.
function dmvIcon(k){
 const draw=(shape,fill,stroke,width=.6)=>{
  const p=new Path2D(shape);
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
  return p
 };
 const across=(x,w,...colors)=>{
  const g=c.createLinearGradient(x,0,x+w,0);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g
 };
 at(0,0,()=>{
  c.lineCap='round';c.lineJoin='round';
  if(k==='green'||k==='purple'){
   // Lacquered handle and brass ferrule, aligned with the two existing stamps.
   const [light,mid,deep,dark]=k==='green'
    ?['#99efad','#1f9b5b','#07583e','#052e28']
    :['#dda6fa','#9851ce','#592688','#2d1741'];
   egg(.3,13.2,10.7,1.1,'#652b144a');
   round(-10,9.5,20,4.35,1.1,lineColor(10,4,dark,deep,mid),dark,.3);
   const slab='M-10.9 10.5L-10.3 6.1Q-9.9 3.9 -7.4 3.9H7.4Q9.9 3.9 10.3 6.1L10.9 10.5Q11 11.8 9.8 11.8H-9.8Q-11 11.8 -10.9 10.5Z';
   draw(slab,across(-11,22,light,mid,deep,mid,deep,dark),'#95522f',.38);
   draw('M-10.2 7Q-9.8 4.2 -7.5 4.2H7.4Q10 4.2 10.2 7Z',lineColor(4,3,'#ffffff5c','#ffffff09'));
   round(-10.5,7.2,21,4.1,.96,lineColor(7,4.2,deep,dark,deep),'#c58848',.32);
   draw('M-10.8 10.4L-10.2 8.5Q-10.1 7.2 -8.7 7.2H6',null,'#ffecd68c',.47);
   egg(.5,5.7,5.6,1.25,'#28100482');
   round(-4.18,3.2,8.36,2.77,.72,across(-4.2,8.4,'#5c2a0c','#dc9531','#fff1a1','#ae5b16','#e6ac46','#602d14'),'#4c220e',.38);
   egg(0,3.52,4.05,.72,'#ffe49a');
   draw('M-5 -3.3Q-2 -1 -3.25 3.2Q0 4.16 3.25 3.2Q2 -1 5 -3.3Z',across(-4,8,mid,deep,light,deep,dark,deep,mid),dark,.3);
   const lacquer=c.createRadialGradient(-3.3,-10.7,.05,-.45,-9,8.3);
   [ [0,'#fffdf6'],[.1,light],[.36,mid],[.72,deep],[.94,dark],[1,mid] ].forEach(([x,color])=>lacquer.addColorStop(x,color));
   draw('M-4.54 -2.65C-9.3 -7.04 -5.72 -12.88 0 -12.88C5.9 -12.88 9.05 -6.75 4.54 -2.65Q2.12 -.9 3 1.27Q0 2 -3 1.27Q-2.12 -.9 -4.54 -2.65Z',lacquer,deep,.27);
   at(-3.2,-9.72,()=>{c.rotate(-.69);egg(0,0,1.68,.94,'#fff8e997');egg(-.2,0,1,.54,'#ffffffcf')});
   egg(4.35,-7.47,.93,1.43,'#fff7ec45');egg(5.21,-8.6,.39,.54,'#fff8db96');
   draw('M-5.6 -5.1Q-3.8 -2.1 .6 -2.54M-1.85 .02L-1.92 2.68',null,'#ffefce49',.47);
   return
  }
  if(k==='copyDoc'){
   at(2.2,-.8,()=>{
    c.rotate(.15);
    round(-9.4,-12.7,18.8,25.4,1.4,lineColor(-12,24,'#ffffff','#bcb6ac'),'#83654a',.62);
    round(-8.3,-11.5,16.6,22.1,.6,'#fffcef')
   });
   c.rotate(-.11);
   const page='M-11.6 -11.9H2L7.5 -6.4V12.7Q7.5 13.6 6.6 13.6H-11.6Q-12.5 13.6 -12.5 12.7V-11Q-12.5 -11.9 -11.6 -11.9Z';
   draw(page,lineColor(-12,26,'#fff','#fffbea','#f4dfb9'),'#926846',.74);
   draw('M2 -11.8V-6.2H7.4Z',lineColor(-11.8,5.6,'#eed9b4','#fff9df'),'#947954',.55);
   round(-10,-8.4,9.7,3.4,.6,lineColor(-8.4,3.4,'#4eaeb5','#166371'));
   for(let i=0;i<5;i++)round(-10,-2.2+i*2.9,[15,14,15,7.8,6][i],1.15,.55,i<2?'#666970':'#a28a73');
   egg(2.3,7.6,3.6,3.6,'#b64223');egg(2.3,7.6,3.05,3.05,'#ffecd5');egg(2.3,7.6,2.6,2.6,'#d25131');
   draw('M.9 7.6L2 8.8L3.85 6.54',null,'#fffae2',.85);
   return
  }
  if(k==='envelope'){
   c.rotate(-.1);
   round(-15.8,-10.15,31.6,21.6,1.65,lineColor(-10,21,'#edb354','#c58030','#b56829'),'#83401e',.7);
   round(-15.7,-10.55,31.4,20.9,1.5,lineColor(-10,21,'#ffbb54','#eda14a','#fff2ba'),'#a25422',.56);
   draw('M-15.3 9.9L0 -1.75L15.3 9.9Q14.96 10.36 14.25 10.4H-14.3Q-14.96 10.36 -15.3 9.9Z',lineColor(-1,11,'#cd7435','#ffce70','#ffebb4'),'#c4762d',.58);
   draw('M-15.3 -10.12L-1.48 2.23Q0 3.32 1.48 2.23L15.3 -10.12Z','#853711a3');
   draw('M-15.42 -10.03L-1.48 .76Q0 1.96 1.48 .76L15.42 -10.03Q14.96 -10.55 14.25 -10.55H-14.2Q-14.96 -10.55 -15.42 -10.03Z',lineColor(-10,12,'#ffffda','#ffdb85','#efad3a'),'#b66b29',.54);
   draw('M-13.6 -9.75H13.2',null,'#fffef0',.67);
   egg(.25,2.48,4.6,4.37,'#69260ba8');egg(0,1.63,4.5,4.3,lineColor(-2.7,8.6,'#f96f48','#871c20','#bf2a18'));
   egg(0,1.54,3.6,3.37,'#ff9964');egg(0,1.58,3.28,3.03,lineColor(-1.6,6.1,'#a52010','#f53623'));
   egg(0,2.55,1.44,.94,'#ffce88');for(let n=-1;n<=1;n++)egg(n*1.54,.28+Math.abs(n)*.5,.57,.76,'#ffce88');
   return
  }
  if(k==='roadMap'){
   const folds='M-16.4 -8.4L-5.3 -12L5.3 -8.8L16.4 -12.1V9.72L5.3 13L-5.3 9.5L-16.4 13Z';
   draw(folds,'#fffcdb','#85572e',.91);
   c.save();c.clip(new Path2D(folds));
   draw('M-15.4 -7.6L-5.3 -10.9L5.3 -7.7L15.4 -10.8V8.9L5.3 11.95L-5.3 8.36L-15.4 11.68Z',lineColor(-10,22,'#9bd575','#f7edac','#ade081'));
   draw('M-16 -1L-9 -3L-5 -2L0 -9L-5 -10.6L-15.4 -7.5Z M-2 6L3 2L8 5L14 3L15 8L5 11Z','#70b75d');
   draw('M-16 3Q-10 1 -8 4T2 3T16 1',null,'#fffde8',4.1);
   draw('M-16 3Q-10 1 -8 4T2 3T16 1',null,'#3fa8c0',3.1);
   draw('M-12 -10L-7 -3L-12 11M-6 -3L-1 -2L13 11M-3 10L-2 -3M10 -1L12 -11',null,'#fffcdd',1.68);
   const road='M-15.8 9.9L-4 .1L2 -.8L8 -4L15.6 -5';
   draw(road,null,'#fffef1',3.3);draw(road,null,'#e7932b',1.97);
   box(-16.5,-12,11.2,26,across(-16.5,11.2,'#80532233','#ffffe866'));
   box(-5.3,-12,10.6,26,across(-5.3,10.6,'#67462223','#5035206b'));
   box(5.3,-12,11.2,26,across(5.3,11.2,'#fffdd555','#fffbd400'));
   draw('M-5.3 -12V10M5.3 -9V13',null,'#8053288e',.48);
   c.restore();
   egg(6.9,.66,3.75,1.05,'#50301b61');
   draw('M6.55 .65C5.27 -1.95 .76 -5.13 .76 -9.1C.76 -16.8 12.33 -16.8 12.33 -9.1C12.33 -5.13 8.17 -1.95 6.55 .65Z',lineColor(-14,15,'#ff9980','#f34121','#a21b19'),'#98291c',.52);
   egg(6.55,-9.16,2.65,2.65,'#a21e12');egg(6.55,-8.84,2.19,2.19,'#fff5cc');
   draw('M2.16 -9.8Q2.5 -12.24 5.35 -13.32',null,'#fff4cc',.62);
   return
  }
  if(k==='sticker'){
   c.rotate(.08);
   egg(0,.65,13.96,13.96,'#693e22');
   egg(0,0,13.79,13.79,lineColor(-14,28,'#fffec0','#feb346','#c16a21','#f4b73b'));
   egg(0,0,12.53,12.53,'#fffbed');egg(0,0,11.33,11.33,lineColor(-11,22,'#45bea6','#0c7d86','#125169'));
   draw('M-10 -3Q-8 -10 0 -10Q7 -10 10 -3',null,'#dbffeb7a',.8);
   for(const x of [-5.4,5.4])round(x-1.24,2,2.48,3.3,.6,'#132e38');
   draw('M-7 3V-.95Q-7 -2 -5.1 -2.9L-3.7 -5.73H3.7L5.1 -2.9Q7 -2 7 -.95V3Z',lineColor(-6,9,'#fffbca','#fffdf2','#f7c456'),'#064059',.49);
   draw('M-4 -2.47L-3 -4.7H3L4 -2.47Z','#1e6680');
   for(const x of [-5.1,5.1])egg(x,.34,1.12,.89,'#f78e23');
   round(-2,.55,4,1.29,.5,'#2a5962');
   for(let i=0;i<5;i++)box(-4.6+i*1.65,6.76,.73,1.81,'#fff0b8');
   draw('M.1 13.78Q2.4 3.6 13.78 .1Q13.75 11.7 .1 13.78Z','#74452d2e');
   draw('M.1 13.78Q2.5 3.65 13.78 .1Q8.9 8.9 .1 13.78Z',lineColor(2,10,'#edd595','#fffcda','#c4965e'),'#986829',.4)
  }
 })
}
