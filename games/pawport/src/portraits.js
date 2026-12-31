// Hand-drawn counter portraits in a shared 360 × 480 coordinate system.
// The coat is drawn in layers before the glassy eyes, nose and smile.
function drawGuest(name,upset=false){
 const page=document.createElement('canvas'),zoom=2;
 page.width=360*zoom;page.height=480*zoom;
 let ctx=page.getContext('2d',{willReadFrequently:true});
 function init(){ctx.scale(zoom,zoom);ctx.lineJoin='round';ctx.lineCap='round'}
 init();
 let state=8956;
 const rnd=()=>((state=state*16807%2147483647)/2147483647);
 const grad=(a,cs)=>{cs.forEach((col,i)=>a.addColorStop(i/(cs.length-1),col));return a};
 const rad=(x,y,r,...colors)=>grad(ctx.createRadialGradient(x,y,0,x,y,r),colors);
 const lin=(x,y,x1,y1,...colors)=>grad(ctx.createLinearGradient(x,y,x1,y1),colors);
 const v=(y,h,...colors)=>lin(0,y,0,y+h,...colors);
 function pos(x,y,a,fn,sx=1,sy=1){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.scale(sx,sy);fn();ctx.restore()}
 function paint(d,fill,stroke,w=1){
  const p=typeof d==='string'?new Path2D(d):d;
  if(fill){ctx.fillStyle=fill;ctx.fill(p)}
  if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=w;ctx.stroke(p)}
  return p
 }
 function line(d,stroke,w){return paint(d,null,stroke,w)}
 function o(x,y,a,b,color,rot=0){const p=new Path2D();p.ellipse(x,y,a,b,rot,0,Math.PI*2);return paint(p,color)}
 function within(p,fn){ctx.save();ctx.clip(p);fn();ctx.restore()}
 function shade(x,y,rx,ry,col,rot=0){
  pos(x,y,rot,()=>o(0,0,1,1,rad(0,0,1,col,col+'00')),rx,ry)
 }
 function coat(ox,oy,len,fn){
  const orig=ctx,layer=document.createElement('canvas');
  layer.width=page.width;layer.height=page.height;
  ctx=layer.getContext('2d',{willReadFrequently:true});init();
  fn();ctx=orig;
  ctx.save();ctx.setTransform(1,0,0,1,0,0);
  ctx.drawImage(layer,0,0);
  const g=layer.getContext('2d'),pix=g.getImageData(0,0,layer.width,layer.height).data;
  for(let i=0;i<175000;i++){
   const x=Math.floor(rnd()*layer.width),y=Math.floor(rnd()*layer.height),idx=4*(x+y*layer.width);
   if(pix[idx+3]<135)continue;
   const dx=x/zoom-ox,dy=y/zoom-oy,a=Math.atan2(dy,dx)+.42*Math.sin(dx/90)+(rnd()-.5)*.8;
   const l=(len*(.32+rnd()*.87))*zoom,ex=Math.cos(a)*l,ey=Math.sin(a)*l;
   const light=(rnd()-.47)*85+(dx<0?6:0);
   ctx.lineWidth=.65+rnd()*1.35;
   ctx.strokeStyle='rgba('+(pix[idx]+light)+','+(pix[idx+1]+light)+','+(pix[idx+2]+light)+','+(.13+rnd()*.43)+')';
   ctx.beginPath();ctx.moveTo(x,y);ctx.quadraticCurveTo(x+ex*.57,y+ey*.3,x+ex,y+ey);ctx.stroke()
  }
  ctx.restore()
 }
 function eye(x,y,r,side,colors,opening=1,tilt=0,lashes=false){
  if(upset){tilt=-side*.38;opening=.46}
  pos(x,y,tilt,()=>{
   shade(0,-3,48,46,'#291420');shade(-2,12,42,29,'#5d2c32');
   const top=32*opening;
   const lid='M-35 5 C-32 '+(-top*1.38)+' 25 '+(-top*1.4)+' 35 6';
   const d=lid+' C26 36 -25 36 -35 5';
   const e=paint(d,rad(-6,12,49,'#fffef9','#fffaf0','#dad0cc','#91747d'));
   within(e,()=>{
    const ix=-side*5+5,iy=opening<.7?1:0;
    pos(ix,iy,0,()=>{
     o(0,0,23.8,26,'#1f1924');o(0,0,21.8,24,v(-24,48,'#100c20',colors[0],colors[1]));
     for(let i=0;i<100;i++)pos(0,0,i*.06283,()=>line('M0 16 L1 22',i%2?'#fff7ce33':'#39152344',rnd()*1.45));
     o(0,-3,15.9,20.5,rad(-4,-9,23,'#363145','#0e0b1c','#050612'));
     o(-2,-9,18,11,v(-20,20,'#e6eeff49','#d5e0ff00'));
     o(-9,-10,5.9,6.6,'#fffdf3');o(-12,-8,8,8,'#fff7ca25');
     o(7,8,2.55,2.55,'#fffbdc');o(-14,13,2.4,1.6,'#fffce7bc')
    });
    shade(0,-top,65,top*.42,'#372838')
   });
   line(lid,'#261728',lashes?4.65:3.85);
   if(lashes)pos(0,0,0,()=>paint('M23 -18 Q34 -10 40 -18 Q41 -12 34 -8 Q40 -6 44 -9 Q42 -2 34 1 L29 0 Z','#211725'),side,1);
   line('M-30 12 Q-2 44 31 12','#542d2745',1.9)
  },r/35,r/35)
 }
 function brow(x,y,side,a,col){
  if(upset){
   const height={fox:-29,rabbit:-33,cat:-56,sloth:-35};
   pos(x,height[name],-side*.49,()=>{
    paint('M-31 -4 Q-40 6 -28 9 Q-2 8 30 -6 Q5 -4 -31 -4',col);
    line('M-29 -9 Q-15 -8 -4 -9',col+'88',2.6)
   },side,1);
   return
  }
  pos(x,y,a,()=>paint('M-25 4 C-28 -10 10 -13 27 1 C7 -3 -4 -4 -16 5 Q-22 10 -25 4',col),side,1)
 }
 function nose(x,y,scale,pink=false){
  pos(x,y,0,()=>{
   shade(0,8,30,18,'#602525');
   paint('M-20 -5 C-18 -15 18 -15 20 -5 Q20 4 4 12 Q0 14 -5 12 Q-20 4 -20 -5',rad(-5,-10,23,...(pink?['#ffc1a7','#ee8f96','#a33c56','#661f34']:['#79626e','#46303c','#221323','#150e1b'])));
   o(-6,-7,7,2.8,'#fff4d36b',-.08);o(-12,2,4,1.5,'#240e255f',.62);o(12,2,4,1.5,'#240e255f',-.62)
  },scale,scale)
 }
 function smile(x,y,w,h,teeth=false){
  if(upset){
   pos(x,y+.26*h,0,()=>{
    shade(0,7,46,18,'#b07461');
    const mouth=paint('M-37 9 C-29 -16 18 -20 37 7 Q39 15 29 13 C13 8 -10 8 -28 15 Q-41 18 -37 9',v(-14,33,'#321629','#6d2435','#8f343d'),'#542129',2.8);
    within(mouth,()=>{
     paint('M-32 -14 L28 -16 L23 -5 Q-4 -8 -21 0Z','#fff3d9');
     o(1,17,23,12,v(5,16,'#ff9993','#d55d66'))
    });
    line('M-42 10 Q-41 4 -36 1 M34 0 Q40 3 41 8','#763a2e',2)
   },w/87,Math.min(1,h/30));
   return
  }
  pos(x,y,0,()=>{
   shade(0,14,46,30,'#9b5f4f');
   const m=paint('M-39 -4 Q-2 12 38 -8 Q22 29 0 31 Q-24 32 -39 -4',v(-4,38,'#341527','#55162b','#ac4649'),'#582834',2);
   within(m,()=>{
    o(3,32,26,14,v(16,13,'#fe9290','#c85160'));
    if(teeth)paint('M-14 -6 H14 V10 Q11 14 -11 12 Q-15 11 -14 -6',v(0,13,'#d6bfa7','#fffdf7'))
    else paint('M-39 -4 Q-1 9 40 -8 Q3 19 -39 -4','#fff7e1')
   });
   line('M-43 0 Q-42 -7 -35 -6 M34 -9 Q40 -11 42 -5','#6b3629',2.5)
  },w/80,h/35)
 }
 function uniform(y,big=false){
  pos(180,y,0,()=>{
   const shirt=lin(-90,40,99,80,'#d0e4ee','#74a8d7','#426e9e','#265080','#5f8fc8');
   paint('M-38 0 Q-106 12 -111 58 L-120 189 H120 L113 69 Q106 9 41 0Z',shirt);
   paint('M-88 18 L-50 2 H44 L87 20 Q67 71 88 158 H-88 Q-65 71 -88 18',lin(-80,30,75,80,'#3d5983','#253857','#162641','#101932'),'#182337',3);
   paint('M-46 -4 L-55 31 L-33 48 L-2 16 L37 48 L55 24 L45 -9Z',v(3,48,'#26406e','#669cce','#a9dcfc'));
   paint('M-16 27 L14 27 L9 42 L18 79 L-17 79 L-9 41Z','#152344');
   line('M-77 87 H76 M-78 95 H76','#a3c6d341',2);
   shade(0,0,117,61,'#061029');
   line('M-82 40Q-62 104 -83 154 M84 40 Q70 104 83 154','#7997ad55',2.3);
   line('M-64 112 h40 v23 h-40z M23 112 h40 v23 h-40z','#718bac55',1.8);
   for(let i=0;i<3;i++)o(0,98+21*i,3,3,rad(-1,97+21*i,4,'#7f8fa8','#17334b','#071827'));
   pos(47,74,-.13,()=>{
    const metal=lin(-17,-19,10,20,'#9b5a12','#ffe9a0','#cd8a23','#fff1a3','#985416');
    paint('M-18 -14 L-6 -15 L0 -21 L6 -15 L18 -14 Q19 9 0 20 Q-19 10 -18 -14',metal,'#382524',1.8);
    o(0,-2,11.5,12.5,'#64552c');o(0,-2,10,11,'#265b7b');
    paint('M0 -13 L3 -5 H10 L5 0 L7 7 L0 3 L-7 7 L-5 0 L-10 -5 H-3Z',metal)
   },big?.79:1,big?1.08:1)
  },big?1.63:1,big?1.16:1)
 }
 function collar(y,fox){
  pos(180,y,0,()=>{
   const cloth=lin(-112,0,155,47,...(fox?['#d3de64','#b0c152','#798c31','#49612c']:['#d0cd9b','#a3b685','#6c8b64','#455d48']));
   paint('M-31 0 C-133 34 -119 54 -153 234 H163 Q157 30 48 0Z',cloth);
   if(fox)for(let i=0;i<36;i++){
    const x=rnd()*203-100,y=50+rnd()*157;
    pos(x,y,rnd()*6,()=>{for(let j=0;j<5;j++)pos(0,0,j*1.26,()=>o(0,7,3.4,6,'#39542b31'))})
   }
   const tie=paint('M-19 36L18 35L12 65L26 210H-20L-11 65Z',v(36,135,'#131935','#375473','#152336'));
   within(tie,()=>{for(let q=0;q<8;q++)line('M-32 '+(64+q*23)+' l68 -33',fox?'#728cbd':'#e2822a',7)});
   paint('M-57 -9 L-87 13 L-50 90 L-16 42 L-57 -9 M57 -10 L87 16 L50 90 L15 42Z',v(0,93,'#555f2b',fox?'#d8e776':'#bbce97'),'#485331',2);
   shade(0,1,144,72,'#271710')
  },fox?1:1.29,1)
 }
 function folded(fox){
  const coat=fox?['#f18a3a','#99512b','#733520','#432323']:['#9ebee2','#6091c4','#406b95','#284c74'];
  const fur=fox?['#975842','#532e2a','#331e21']:['#dcd9d5','#8b8b9b','#535569'];
  pos(180,fox?440:477,fox?.005:-.09,()=>{
   shade(0,-6,137,74,'#14101d');
   paint('M-115 2 Q-125 -18 -99 -39 L42 3 L77 45 L-48 47 Q-109 46 -115 2',v(-20,65,...coat));
   paint('M-83 -12 Q-83 -36 -67 -40 C-31 -33 12 -17 62 -31 L48 34 Q-16 37 -83 -12',v(-32,64,...fur));
   paint('M-50 -15 Q-81 -39 -93 -34 C-110 -27 -111 3 -82 16 L-51 3Z',v(-33,52,...fur));
   for(let i=0;i<3;i++){
    const x=-86+i*10,y=-32-i*4;
    o(x,y,9,16,rad(x-4,y-5,21,...fur),-.54)
   }
   paint('M-71 -18 C-2 -30 50 -27 102 -49 Q141 16 79 31 Q10 51 -57 30Z',v(-38,81,...coat));
   if(fox){
    paint('M65 -66 Q105 -89 126 -52 L139 -20 Q123 -4 89 -4Z',lin(76,-22,132,-53,'#7c942b','#c6d76e','#acbc51'));
    paint('M-67 -15 Q-59 -7 -53 33 L-38 34 L-46 -19Z','#4b2327');
    o(-50,9,16,20,'#533e2d',-.22);o(-51,7,15,18,v(-10,34,'#faf3cc','#948977','#dac8a5'),-.22);
    o(-51,7,11,14,'#f8e8c2',-.22);
    line('M-55 1 L-51 7 L-44 11','#563629',2)
   }else{
    paint('M-70 -16 L-46 -21 L-33 34 L-58 34Z',v(-23,58,'#405783','#203457','#17243c'));
    line('M-53 -13 L-42 28','#758eaf',1.6)
   }
  },fox?1:.86,fox?1:.83)
 }
 function snack(){
  pos(89,422,-.23,()=>{
   shade(10,8,84,73,'#151324');
   const ring='M-56 1 A56 53 0 1 0 56 1 A56 53 0 1 0 -56 1 M-16 0 A16 15 0 1 1 16 0 A16 15 0 1 1 -16 0';
   paint(ring,rad(-9,-11,68,'#754125','#ffd78d','#e9983e','#84452b'));
   paint('M-51 -4 C-54 -65 48 -63 51 -7 Q53 9 41 9 Q42 24 32 21 Q29 34 18 28 Q8 38 0 26 Q-13 38 -19 25 Q-34 35 -34 13 Q-54 15 -51 -4 M-15 0 A15 15 0 1 0 15 0 A15 15 0 1 0 -15 0',v(-48,86,'#ffcfdd','#ff88a9','#eb578f','#a83163'));
   line('M-15 1 Q-13 18 1 16 Q12 15 15 1','#d8833a',3);
   for(let n=0;n<23;n++)pos(0,0,n*.2-2.25,()=>{
    const y=-22-rnd()*17;
    line('M-2 '+y+' l5 '+(rnd()*8-5),['#fff2bf','#8f4c39','#5ab8c6','#ffee41'][n%4],3.6)
   });
   o(-15,56,43,42,rad(-24,30,55,'#ffd887','#cb752a','#73331d'));
   for(let i=0;i<3;i++){
    const x=-45+i*20,y=22+10*i;
    o(x,y,14,21,rad(x-4,y-9,26,'#fff0c8','#f2bd72','#af591f'),-.6)
   }
  })
 }
 function bunny(){
  uniform(352);
  coat(173,249,6,()=>{
   pos(181,269,-.085,()=>{
    for(const side of [-1,1])pos(47*side,-62,side*(side<0?.22:.30),()=>{
     const ear=paint('M-23 27 C-19 -37 -55 -134 -24 -179 Q-1 -219 24 -179 C54 -132 20 -43 21 18Z',lin(-36,-50,37,-50,'#fff2ca','#9494a0','#6f6c7b','#4a4659','#aea8a8'));
     within(ear,()=>o(0,-177,57,58,v(-183,70,'#302e40','#393a4d','#38394d00')));
     paint('M-4 -18 C-24 -68 -36 -159 0 -170 Q33 -154 11 -48 L4 -19Z',rad(0,-102,86,'#ffa399','#c17884','#673d56','#443448'));
     shade(-6,-91,14,68,'#ffb6a8');shade(0,-14,38,39,'#2c2532')
    })
    const face=paint('M-101 -10 C-94 -78 -45 -92 1 -91 Q87 -90 102 -16 Q127 45 93 72 Q57 103 3 103 C-63 101 -135 70 -101 -10',rad(-30,-48,154,'#d6d0c5','#9b9ba8','#7c7c8c','#5e5b6c','#343144'));
    within(face,()=>{
     shade(-107,12,35,120,'#ffe5bd');shade(95,34,38,89,'#dad2ee');
     paint('M-120 21 C-82 3 -48 54 -12 25 Q5 11 22 25 Q47 41 88 20 Q112 11 124 18 V112 H-120Z',rad(5,26,104,'#fff9ef','#ebe5db','#afa9ab','#797787'));
     for(const side of [-1,1]){
      shade(side*50,-11,47,44,'#51444c');
      shade(side*69,40,41,18,'#e99387');
      shade(side*32,37,38,23,'#fff9e7')
     }
    });
    shade(4,11,22,19,'#dcd5cb');
    for(let i=0;i<5;i++)paint('M'+(-31+i*8)+' -80 q0 -10 -8 -18 q23 5 30 19','#a6a4a8')
   })
  });
  pos(181,269,-.085,()=>{
   for(let s of [-1,1]){
    eye(s*48,-3,37,s,['#553494','#c4a8ff'],.99,s*.02,true);
    brow(s*59,s<0?-48:-52,s,s*.14,'#433744');
    for(const [a,b,r] of [[29,40,2],[40,43,1.7],[36,34,1.9],[50,37,1.5]])o(s*a,b,r,r,'#7647449c');
    for(let i=0;i<3;i++)line('M'+(s*54)+' '+(45+i*5)+' q'+(s*36)+' -3 '+(s*75)+' '+(i*9-11),'#4739447a',.78)
   }
   smile(2,51,64,28,true);nose(2,28,.74,true)
  });folded(false)
 }
 function cheetah(){
  uniform(307,true);
  coat(182,215,6,()=>{
   pos(180,200,.048,()=>{
    for(let side of [-1,1]){
     pos(side*108,-103,side*.52,()=>{
      o(0,0,41,48,rad(4,4,48,'#bd7343','#9f5228','#482638','#2d2030'));
      o(0,5,29,33,rad(4,8,38,'#8e4d38','#613139','#f5ba65'))
     })
    }
    const face=paint('M-140 -21 C-139 -92 -87 -144 -6 -148 Q115 -148 142 -32 C186 64 146 130 27 142 Q-42 153 -109 122 Q-190 83 -140 -21',rad(-41,-78,229,'#ffd583','#f9bd52','#ce7b28','#975025','#663425'));
    within(face,()=>{
     shade(-144,21,47,164,'#fff3a4');shade(130,16,28,113,'#ffce65');
     for(let s of [-1,1]){
      for(let [x,y,r] of [[6,-128,4],[36,-117,6],[64,-125,11],[87,-108,8],[113,-84,7],[102,-55,9],[128,-41,12],[12,-96,5],[117,-20,6],[139,-4,7],[130,28,11],[109,68,9],[104,34,7],[120,4,8],[151,47,8],[93,5,6]]){
       o(s*x,y+rnd()*6,r,r*(.74+rnd()*.32),'#4c2d29',s*rnd())
      }
      shade(s*52,-40,58,55,'#66311b');
      shade(s*52,-61,48,34,'#fff6be')
     }
     paint('M-174 41 C-107 72 -111 43 -66 19 Q-26 0 0 13 C39 -8 68 7 93 32 Q112 58 169 56 V168 H-174Z',rad(-7,36,137,'#fffce9','#f8e5c5','#d7b99a','#a47963'));
     shade(6,82,94,28,'#995041');
     for(let s of [-1,1]){
      shade(s*47,26,69,55,'#fffdec');
      shade(s*95,29,34,20,'#fb9876')
     }
     shade(-10,-22,31,39,'#ffdb86')
    })
   })
  });
  pos(180,200,.048,()=>{
   for(let s of [-1,1]){
    eye(s*51,-29,34,s,['#709066','#d9ed8d'],1.06,s*.09);
    brow(s*54,s<0?-84:-74,s,s*.2,'#432520');
    for(let [a,b] of [[43,23],[56,28],[67,17],[74,32],[59,40]])o(s*a,b,2.35,2.1,'#5c3928bd')
   }
   smile(3,51,96,47);nose(4,10,1.63)
  });snack()
 }
 function fox(){
  collar(302,true);
  coat(182,224,7,()=>{
   pos(177,216,.088,()=>{
    for(let s of [-1,1])pos(s*87,-70,s*(s<0?-.05:.18),()=>{
     const ear=paint('M-44 55 Q-57 -3 -26 -86 Q6 -188 38 -60 Q69 67 31 109Z',v(-136,166,'#271d27','#45252a','#984122','#fa7b2a'));
     within(ear,()=>{
      paint('M-34 4 Q-20 -83 1 -87 Q32 -63 33 22 L27 60Z',rad(4,-2,93,'#ffc789','#c27d65','#5d2f36','#332030'));
      for(let i=0;i<7;i++)paint('M-32 13 Q-22 6 '+(36-rnd()*56)+' '+(-17-rnd()*52)+' Q25 -12 31 36','#ffefc766')
     })
    });
    const face=paint('M-113 -37 Q-69 -106 -6 -89 Q95 -103 126 -22 L145 7 L132 8 L160 34 L141 34 L151 51 Q81 46 59 91 Q27 135 -2 130 Q-26 129 -56 97 Q-110 58 -155 66 L-139 51 L-165 54 L-141 35 L-156 31 Q-125 19 -113 -37',rad(-36,-49,179,'#ffbb5c','#ee7225','#ce511b','#913224','#602623'));
    within(face,()=>{
     shade(-133,0,51,96,'#ffdd93');
     for(let s of [-1,1]){
      shade(s*53,-7,60,56,'#652124');
      shade(s*53,-46,54,24,'#ffcf7a');
     }
     paint('M-172 27 C-88 -7 -48 50 7 41 Q76 -2 177 22 V152 H-174Z',rad(7,36,123,'#fff4d1','#fae9c3','#dfb694','#a97156'));
     shade(15,85,78,27,'#9f5440');
     shade(20,14,40,52,'#ffa944');
     for(let s of [-1,1])shade(s*48,47,55,38,'#fff9db')
    });
    for(let i=0;i<4;i++)paint('M'+(-32+i*15)+' -80 q-6 -10 -23 -19 q40 3 55 21','#eb7b34')
   })
  });
  pos(177,216,.088,()=>{
   for(let s of [-1,1]){
    eye(9+s*54,-2,35,s,['#5c9146','#ccf473'],s<0?.28:.44,-s*.18);
    brow(7+s*57,s<0?-30:-49,s,s*.07-.17,'#542720');
    for(let [a,b] of [[36,52],[46,43],[48,59],[58,51]])o(14+s*a,b,1.8,1.85,'#89593b9f')
   }
   if(upset)smile(19,75,105,31);
   else pos(10,72,-.195,()=>{
    line('M-62 -12 C-37 11 9 19 58 -9','#532521',5);
    line('M-66 -6 Q-64 -17 -53 -17 M52 -13 Q60 -15 64 -6','#652f20',3);
    paint('M-30 2 Q10 15 49 -4 Q6 29 -30 2','#672e26');
    paint('M-19 7 Q8 14 41 1 Q12 16 -19 7','#ffeed7')
   });
   nose(27,43,1.28)
  });folded(true)
 }
 function slow(){
  collar(297,false);
  coat(182,205,9,()=>{
   pos(182,191,-.18,()=>{
    const face=paint('M-135 -25 Q-117 -132 -17 -141 C92 -150 145 -75 144 -1 Q150 111 56 144 Q-46 171 -124 87 Q-154 42 -135 -25',rad(-78,-77,245,'#efe3b2','#ae9171','#80614a','#563c36','#352629'));
    within(face,()=>{
     paint('M0 -60 C-43 -133 -133 -69 -127 19 Q-134 119 -12 126 C69 137 115 83 120 18 C136 -70 39 -115 0 -60',rad(-32,-39,173,'#fff1cf','#ddc6a9','#b59576','#78543d'));
     for(let s of [-1,1])pos(s*60,-11,0,()=>{
      paint('M-29 -9 C-10 -64 35 -48 60 -4 Q73 13 82 26 Q48 14 1 27 Q-33 31 -29 -9',rad(0,-5,74,'#412b2a','#52382c','#94795d'));
      shade(1,1,45,28,'#261422');
     },s,1);
     o(-7,49,72,55,rad(-21,16,86,'#f2d5ae','#bfa383','#8a6c56'));
     shade(-8,22,52,31,'#342027')
    })
   })
  });
  pos(182,191,-.18,()=>{
   for(let s of [-1,1]){
    eye(s*59,-10,29,s,['#8b471d','#f5a938'],.4,s*.17);
    brow(s*63,s<0?-63:-60,s,s*.32,'#634539')
   }
   pos(-10,66,-.065,()=>smile(0,0,85,19));nose(-13,25,1.51)
  })
 }
 ;({rabbit:bunny,cat:cheetah,fox,sloth:slow})[name]();
 return page
}
