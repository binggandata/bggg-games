// The same fruit and herbs are drawn at full size on the shelf and small on the rim.
function cafePath(shape,fill,stroke,width=.6){
 const p=new Path2D(shape);
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function cafeShade(x,y,r,...colors){
 const g=c.createRadialGradient(x,y,0,x,y,r);
 colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g
}
function cafeSlice(){
 egg(0,1,11,11,'#b2600d');
 egg(0,.6,10.75,10.75,lineColor(-10,21,'#fffb74','#ffcc00','#ea8b0e'));
 egg(0,-.25,10.3,10.3,'#f7ac08');egg(0,-.25,9.55,9.55,'#fffacc');
 for(let i=0;i<9;i++)at(0,-.25,()=>{
  c.rotate(i*Math.PI*2/9);
  cafePath('M-.25 -1L-2.45 -7Q-2.8 -8.5 0 -8.5T2.45 -7L.25 -1Z',
   lineColor(-8,7,i%2?'#ffa70d':'#ffbc0a','#ffdf22','#fff698'));
  cafePath('M-1 -7L-.65 -5.6M.1 -6.7L0 -4',null,'#fff7aa',.58)
 });
 egg(0,-.25,1,1,'#fffdf2');
 cafePath('M-9 -4Q-7 -9 -2 -10',null,'#ffffa1',.85)
}
function cafeMint(){
 for(const [angle,scale] of [[-.91,.88],[.87,1.03],[-.12,.98]])at(0,0,()=>{
  c.rotate(angle);c.scale(scale,scale);
  cafePath('M0 0Q-5 1 -6 -5L-5 -5 -7 -9 -5.9 -9 -6.4 -13 -5.3 -12.4 -5.2 -16 -4 -15.3 -3.3 -18.4 -2.6 -18 -1.8 -20.3 -.9 -20 0 -23Q3 -20 4 -17L4.9 -17.7 5.5 -14 6.3 -14.4 6 -11 7 -11.4 6.2 -7 7 -7.3 5.1 -3.7 5.8 -3.6Q4 -.5 0 0Z',
   lineColor(-22,22,'#b9e85b','#57af38','#167545','#095436'),'#215726',.58);
  cafePath('M0 -1Q-2 -12 0 -21Q0 -12 4 -6L2 -7 4 -3Z','#11472348');
  cafePath('M0 1Q-1.5 -11 0 -21M-5.3 -8Q-2 -4 -.3 -4L5.6 -9M-5 -13Q-3 -10 -.6 -9L4.8 -14M-4 -17L-.4 -14 3 -18',null,'#d5fa8777',.72);
  cafePath('M-3.8 -14L-2.5 -17M-4.5 -10.7L-4.7 -12',null,'#e4ff96ad',1)
 });
 cafePath('M0 -1Q.25 2 -3 5',null,'#346622',1.65);
 cafePath('M-.4 -1Q-.2 2 -3.3 5',null,'#9abd44',.68)
}
function cafeGarnish(w,cx,cy,size){
 if(!w.step||w.parts.includes('lid'))return;
 at(cx,cy,()=>{
  c.shadowColor='transparent';c.lineCap='round';c.lineJoin='round';
  c.scale(size/40,size/40);
  if(w.parts.includes('lemon'))at(8.3,-2.1,()=>{
   c.rotate(.38);c.scale(.38,.47);cafeSlice();
   cafePath('M0 -1L1 11',null,'#b97514',.9)
  });
  if(w.parts.includes('mint'))at(-6,-.7,()=>{
   c.rotate(-.25);c.scale(.34,.35);cafeMint()
  })
 })
}
function cafeIcon(k){
 c.save();c.lineJoin='round';c.lineCap='round';c.shadowColor='transparent';
 const shape=cafePath;
 const gleam=(d,w=1)=>shape(d,null,'#fffde7cc',w);
 const shadow=(x,y,width)=>{
  at(x,y,()=>{c.scale(width,3);egg(0,0,1,1,cafeShade(0,0,1,'#6729057a','#67290538','#70230600'))})
 };
 if(k==='oat'){
  shadow(0,12,17);
  shape('M-12 -7L-8 -12H5L9 -7V11L3 13H-12Z',lineColor(-7,21,'#fffdf0','#ffebc3','#e9bd78'),'#844625',.72);
  shape('M3 -7H9V11L3 13Z',lineColor(-7,20,'#d6b688','#aa6c40'));
  shape('M-12 -7L-8 -12H5L3 -7Z',lineColor(-12,5,'#e5feea','#65bbab','#287974'));
  shape('M3 -7L5 -12 9 -7Z','#145858');
  round(-8.5,-14,14,2.5,.7,lineColor(-14,2,'#8ae3c2','#1d8479'),'#224f47',.58);
  shape('M-12 6Q-5 10 3 6L9 5V11L3 13H-12Z','#238378','#14594a');
  shape('M3 6L9 5V11L3 13Z','#0f5553');
  egg(-4.4,.3,5.5,5.5,'#f8bd46');egg(-4.4,.3,4.7,4.7,'#fff6d4');
  gleam('M-11 -4V5M-11 -6H2',.87);
  for(const [x,y,a,s] of [[-5,4.6,.15,.51],[2,13,.46,1.26],[2,12,.96,.9]])at(x,y,()=>{
   c.rotate(a);c.scale(s,s);
   shape('M0 0V-15',null,'#9c571a',1.15);
   for(const i of [-5,-9,-13])for(const side of [-1,1])at(0,i,()=>{
    c.scale(side,1);shape('M0 0Q-4.2 -.4 -3.4 -5Q.2 -4 0 0Z',lineColor(-5,5,'#ffed7c','#e48713'),'#8d4916',.52);
    gleam('M-2.5 -3.8L-2 -2.5',.62)
   });
   shape('M0 -15Q-3 -17 0 -21Q3 -17 0 -15',gold,'#964a14',.5)
  })
 }else if(k==='coconut'){
  shadow(-1,11.8,18);
  shape('M-16 4Q-15 -12 -3 -14Q-5 -8 -4 -6Q0 -14 10 -14L1 -4Q10 -11 17 -7Q9 1 0 3Z',lineColor(-14,16,'#98cb38','#187842','#13512d'),'#345421');
  shape('M-5 -4L7 -12M5 -3L14 -7M-10 -2L-5 -11',null,'#c8e96c99',.75);
  at(0,1,()=>{
   c.rotate(-.18);
   shape('M-15 -4C-15 17 15 17 15 -4Z',lineColor(-4,17,'#9d562a','#793715','#472413','#311911'),'#452318',.8);
   for(let i=-12;i<=12;i+=3)at(i,0,()=>{
    c.rotate(i*.05);shape('M0 1Q-1 4 0 7M1.5 5L1 8',null,'#ffbd6840',.6)
   });
   egg(0,-3.4,15.2,8.1,'#512917');egg(0,-3.5,14.3,7.25,lineColor(-11,15,'#fff','#fff7dc','#dec192'));
   egg(0,-3.2,11.1,5.15,lineColor(-8,10,'#97634b','#e6bf94','#fff6ce'));
   egg(0,-2.1,10,3.9,lineColor(-6,8,'#d1d6ca','#fffcf4','#fff'));
   gleam('M-9 -2Q-6 -5 0 -5M-11 0Q-7 3 2 2',1.15);
   shape('M4 -4Q7 -6 6 -9Q10 -6 8 -3Z','#fff9ec');
   egg(8,-10,.87,1.05,'white');egg(5.3,-8.4,.47,.59,'#fffdf1')
  })
 }else if(k==='honey'){
  shadow(-2,12,16);
  round(-14,-6,23,19,6,lineColor(-6,19,'#ffcd42','#ff9b00','#ed6900','#a94609'),'#81401d',.85);
  round(-13,2,21,9,3,lineColor(2,9,'#fff3a6','#ffc239'),'#b85c10',.6);
  shape('M-6 6L-4 3H0L2 6 0 9H-4Z',lineColor(3,6,'#ffe52f','#ef7100'),'#a75205');
  gleam('M-4.7 6L-3.3 4H-1',.67);
  gleam('M-11 -2V3M-11 6V8M2 11H-8',1.05);
  round(-12.7,-7.1,20.5,3.8,1.9,lineColor(-7,4,'#fff9ae','#ffb934','#b55704'),'#97501d');
  egg(-2.5,-6.1,9.6,1.68,'#a44509');egg(-2.5,-5.75,8.8,1.25,'#f18100');
  shape('M-1 -9C1 -8 -1 2 -3 1Q-5 0 -3 -3L-4 -9Z','#ffbd00','#c66a00',.55);
  gleam('M-2 -6V-2',.67);
  at(0,-10,()=>{
   c.rotate(-.19);
   round(-3,-1,20.7,3.6,1.65,lineColor(-1,3.6,'#fff3a0','#e79531','#8d4315'),'#8a4011');
   for(let i=-7;i<5;i+=2.7){
    const h=i===-7||i>3?6:8;
    round(i,-h/2,2.8,h,1.45,lineColor(-4,8,'#ffed7d','#ffb20a','#eb6900','#aa3e03'),'#ac4504',.6);
    gleam('M'+(i+1)+' -2v1',.83)
   }
  })
 }else if(k==='vanilla'){
  shadow(0,10,18);
  for(const [y,angle] of [[0,-.44],[2,-.12],[4,.2]])at(0,y,()=>{
   c.rotate(angle);
   const pod='M-17 3Q-15 6 -12 4C-3 2 11 -5 17 -2Q18 -1 16 -.5C5 -.6 -5 7 -13 7Q-18 7 -17 3Z';
   shape(pod,lineColor(-3,10,'#72401f','#36190f','#542513','#21110f'),'#371c10',.75);
   shape('M-13 5C-6 4 9 -3 15 -2',null,'#d48251',.65)
  });
  at(-4,-2,()=>{
   for(let i=0;i<5;i++)at(0,0,()=>{
    c.rotate(i*Math.PI*2/5+.18);
    shape('M0 1C-4 -3 -6 -10 -1 -12C5 -14 6 -7 0 1Z',lineColor(-12,12,'white','#fff9d4','#edbb62'),'#aa7839');
    shape('M0 -1Q2 -5 1 -9',null,'#f3d093',.55);
    gleam('M-2 -6Q-3 -9 -1 -11')
   });
   shape('M-3 -3Q0 -6 3 -3L5 3Q2 9 -5 4Z',lineColor(-3,8,'#fff09d','#ffdf24','#f89c1a'),'#c47722');
   egg(0,.6,2,3,'#dc6909');egg(0,-.8,1.35,1.9,'#fffab2')
  })
 }else if(k==='caramel'){
  shadow(0,11.8,19);
  for(const [x,y,a] of [[-7.7,5,.17],[7.2,5.8,-.13],[-.5,-6.8,-.23]])at(x,y,()=>{
   c.rotate(a);
   round(-7.6,-5.3,15.6,11.6,2.4,lineColor(-5,11,'#ff9f24','#d7640b','#88320a'),'#83350d',.65);
   round(-7.6,-6.5,15.6,6.3,2.4,lineColor(-6,5,'#ffd673','#ff9826'),'#c05610',.55);
   shape('M-7 -.5Q-5 -2 -3 0T1 -.5Q7 0 8 -3V2Q7 5 4 3L2 4V0Q1 3 -3 2T-7 -.5Z','#ff970e');
   shape('M-5 4V2M-2 -5Q-1 -2 0 -2Q4 -2 5 3',null,'#a73d0b',1.8);
   shape('M-3 -5Q-2 -2 0 -2Q3 -2 4 3',null,'#ffbc26',1.6);
   gleam('M-6 -3Q-6 -5 -4 -5M-.5 -2.4Q4 -3 4 .6',1.1)
  })
 }else if(k==='cocoa'){
  shadow(-1,12,17);
  at(6,-6,()=>{
   c.rotate(-.68);
   round(-9,-1.3,22.5,3.5,1.74,lineColor(-1,3,'#fff','#ccd5d4','#84776a'),'#665445',.65);
   gleam('M4 -.45H11',.6)
  });
  shape('M-16 -1Q-15 11 -6 13H5Q14 11 15 -1Z',lineColor(0,13,'#ebad74','#bc5928','#903c18','#562117'),'#734025',.76);
  shape('M-14 3Q0 10 13 3L11 7Q0 12 -12 7Z','#ffcf76');
  gleam('M-13 3Q-12 7 -9 9',1.3);
  egg(-.5,-.8,15.7,5.35,'#8c4828');egg(-.5,-1,15.3,4.95,'#ffce8e');
  egg(-.5,-1,14.2,4.1,'#602716');
  shape('M-14 0Q-11 -4 -8 -5C-6 -10 -4 -9 -1 -11Q3 -11 8 -5L13 -.2Q1 6 -14 0Z',cafeShade(-5,-8,15,'#c77940','#95431e','#592412','#33180f'),'#68321d');
  for(let i=0;i<31;i++){
   const y=i*7%11-9;
   egg((i*11%29-15)*(y+12)*.062,y,.63,.43,i%3?'#55201088':'#ffb56b91')
  }
 }else if(k==='lemon'){
  shadow(0,12,18);
  shape('M-10 -7Q-4 -19 12 -13Q3 -4 -10 -7Z',lineColor(-14,8,'#a7cf32','#39742b'),'#376026');
  shape('M-10 -7Q-4 -12 9 -13',null,'#b0d659',.8);
  at(-5,-2,()=>{
   c.rotate(.41);
   shape('M-14 0L-11 -3C-7 -14 8 -11 11 -3L14 0 11 3C6 13 -8 11 -11 3Z',cafeShade(-6,-5,14,'#fff676','#ffda02','#ee8504'),'#b36a05',.73);
   gleam('M-9 -3Q-7 -7 -3 -7',1.4)
  });
  at(6.2,2.5,()=>{c.rotate(-.27);c.scale(.97,.95);cafeSlice()})
 }else if(k==='mint'){
  shadow(0,12,14);
  at(-1,9.2,()=>{c.rotate(.04);cafeMint()});
  for(const [x,y,r] of [[-10.5,1.2,1.85],[10.5,1,1.35],[.5,-5,1.4]]){
   egg(x,y+.55,r,r,'#16633b');
   egg(x,y,r,r,cafeShade(x+.5,y+.9,r*1.6,'#f4ffe0','#93da64','#0f8043'));egg(x-.5,y-.45,r*.39,r*.39,'white')
  }
 }
 c.restore()
}
