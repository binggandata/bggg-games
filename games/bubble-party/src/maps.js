// Layouts and physics are plain data. Canvas resources are created only by the renderer.
const {arenas, arenaLayout, arenaEffect, arenaBase, arenaBlock, drawHazards}=(()=>{
  const arenas=[
    {name:'阳光海岛',desc:'草坪与石墙，适合练习连爆和救援'},
    {name:'海盗码头',desc:'潮水交替淹没栈桥，黄灯亮时快离开'},
    {name:'冰雪乐园',desc:'冰面有惯性，提前找好转弯位置'},
    {name:'糖果工厂',desc:'传送带顺着箭头运送角色'},
    {name:'地下矿洞',desc:'踏上矿车轨道加速穿行'},
    {name:'火山遗迹',desc:'岩浆逐圈逼近，红色预警后撤向中央'}
  ];
  // Mirror each quadrant including its centre lines to give all four corners equal exits.
  // . floor   + breakable   # permanent
  const quarters=[
    ['...+..+.','.#.#+#.#','..+..+.+','+#.#.#+#','.++.+...','.#.#+#..'],
    ['...+.#.+','.#.#.#+.','..+....#','+#.#.#+#','..+.+#..','+#.#+...'],
    ['...+.#.+','.#.+#.+#','..+....+','+#.#.+#.','.+..#+..','.#.+.#..'],
    ['...+#.++','.#..+.#.','..+.....','+#..#+.#','..+.++..','#.+..#..'],
    ['...+#.+#','.#.#.+#.','..+.....','+#.+#.#.','..++.+..','+#.#+#..'],
    ['...+.+.+','.#.#.#.#','..+...+.','+#.+#+.#','..++....','+#..+#..']
  ];
  const layouts=quarters.map(rows=>Array.from({length:165},(_,k)=>{
    const x=k%15,y=Math.floor(k/15);
    return '.+#'.indexOf(rows[Math.min(y,10-y)][Math.min(x,14-x)]);
  }));
  function arenaLayout(index){return (layouts[index]||layouts[0]).slice()}
  const blocked={block:true},warning={warning:true},ice={ice:true},rail={rail:true},lava={hurt:true};
  const belt=[0,1,2,3].map(dir=>({dir}));
  function eruption(r,duration){
    const limit=Number.isFinite(duration)&&duration>0?duration:120;
    const start=Math.min(60,limit*.50);
    return start+r*Math.min(24,(limit-start)/2.7);
  }
  function arenaEffect(index,k,time=0,duration=180,rule=''){
    if(!index||k<0||k>=165)return null;
    const x=k%15,y=Math.floor(k/15),a=Math.min(x,14-x),b=Math.min(y,10-y);
    if(index===1&&a===5&&b===2){
      // One diagonal closes at a time. The middle bridge always stays open.
      const phase=(time+((x<7)===(y<5)?0:10))%20;
      return phase<6?null:phase<8?warning:phase<14?blocked:null;
    }
    if(index===2&&(a===5||a===7||b===5))return null;
    if(index===2&&((b===2&&a>=2)||(a===2&&b>=2)||(b===4&&a>=5))){
      return layouts[2][k]===2?null:ice;
    }
    if(index===3){
      if(y===2&&x>=3&&x<11)return belt[1];
      if(x===11&&y>=2&&y<8)return belt[0];
      if(y===8&&x>3&&x<=11)return belt[3];
      if(x===3&&y>2&&y<=8)return belt[2];
    }
    if(index===4&&((b===2&&a>=2)||(x===7&&b>=2)))return rail;
    if(index===5){
      // Leave a bidirectional path to both home flags, or the full three-tile goal mouth.
      if((rule==='pearl'&&a<=3&&b<=3)||(rule==='soccer'&&b>=4))return null;
      const r=Math.min(a,b);
      if(r<3){
        const remaining=eruption(r,duration)-time;
        return remaining<=0?lava:remaining<=3?warning:null;
      }
    }
    return null;
  }
  // Drawing is cached by theme. The two original wood and stone sprites remain intact.
  const bases=[],faces=new Map(),animated=new Map();
  const clearTiles=[82,0,14,150,164];
  function arenaBase(index){
    if(bases[index])return bases[index];
    const random=rng(33);
    return bases[index]=surface(384,288,(w,h)=>{
      if(index===0||index===1)woodFrame(w,h,random);
      else rim(index,w,h);
      for(let k=0;k<165;k++){
        const x=k%15,y=Math.floor(k/15),dark=(x+y)%2;
        c.save();c.translate(12+x*24,12+y*24);
        switch(index){
          case 0:grass(random,dark,k);break;
          case 1:deck(random,k,x,y);break;
          case 2:snow(random,dark,k,x,y);break;
          case 3:wafer(random,dark,k);break;
          case 4:mine(random,dark,k,x,y);break;
          case 5:basalt(random,dark,k);break;
        }
        c.restore();
      }
      const shade=['#25684055','#7339404b','#265f9342','#9317584b','#1e173961','#24112670'][index];
      rect(12,12,360,3,shade);rect(12,12,2,264,shade);rect(370,12,2,264,shade);
    })
  }
  function woodFrame(w,h,random){
    box(0,0,w,h,ink,3);box(2,1,w-4,h-3,'#793e2b',2);
    box(2,2,w-4,h-6,'#efa144',2);
    box(3,2,w-6,h-8,'#ffcf66',2);
    box(4,4,w-8,h-11,'#eba04c',1);
    box(5,6,w-10,h-11,'#d77b37',1);
    rect(10,9,w-20,h-19,'#783e26');
    for(let side=0;side<2;side++){
      const y=side?h-11:2;
      rect(6,y,w-12,2,'#ffd779');
      for(let x=24;x<w-16;x+=48){
        rect(x,y,1,8,'#9c532c');rect(x+1,y,1,7,'#f8be65')
      }
      for(let i=0;i<48;i++){
        let x=10+floor(random()*(w-32));rect(x,y+2+random()*4,random()*10+2,1,i%2?'#f5b654':'#bc642e')
      }
      const x=side?w-10:2;
      rect(x,9,7,h-19,'#e89842');rect(x,9,2,h-19,'#ffbc5f');rect(x+6,9,2,h-19,'#bd662e');
      for(let y=24;y<h-16;y+=48){rect(x,y,8,1,'#91432b');rect(x,y+1,7,1,'#ffd279')}
      for(let i=0;i<26;i++){
        rect(x+2+random()*3,12+random()*(h-33),1,random()*10+2,i%2?'#f9b958':'#ca7333')
      }
    }
    for(const x of [0,w-13])for(const y of [0,h-13]){
      box(x,y,13,13,ink,2);box(x+1,y+1,11,10,'#af5029',2);box(x+1,y+1,11,9,'#ffa63f',2);
      rect(x+3,y+1,7,2,'#ffdf75');
      box(x+4,y+4,5,5,'#723a2d');box(x+5,y+4,3,4,'#e99138');rect(x+5,y+4,2,2,'#ffe99f')
    }
    rect(10,10,364,268,'#613529');rect(11,11,362,266,'#364c30');
  }
  function grass(random,dark,k){
    const x=0,y=0;
      rect(x,y,24,24,dark?'#81cd50':'#9adc5c');
      const down=dark?'#69b94a':'#80c54d',up=dark?'#97d95d':'#b2e96b';
      for(let n=0;n<8;n++)rect(x+2+random()*19,y+random()*22,1+random()*1.6,1,n<4?down:up);
      if(random()<.54){
        let u=x+5+floor(random()*15),v=y+4+floor(random()*15);
        rect(u,v,3,1,down);rect(u-1,v-2,1,2,down);rect(u+1,v-3,1,2,down);dot(u+3,v-1,down);rect(u,v+1,3,1,up)
      }
      if(!layouts[0][k]&&random()<.16&&!clearTiles.includes(k)){
        let u=x+5+round(random()*12),v=y+5+round(random()*12);
        for(let i=0;i<2;i++){rect(u-1+i*4,v+1+i*3,3,2,'#70b145');spark(u+i*4,v+i*3,1,i?'#fffad7':'#fff691');dot(u+i*4,v+i*3,'#ffad37')}
      }
    }
  function rim(index,w,h){
    const [base,lip,shine,shadow,deep,trim]=[
      [],[],
      ['#5fbbe8','#a5ebff','#f0fcff','#5676ba','#28497e','#fbfdfd'],
      ['#ef6684','#ff9fb4','#ffe6eb','#b9356d','#6f274d','#fff2ce'],
      ['#796585','#ad9db2','#dfd4d7','#5b466a','#372740','#4ef8df'],
      ['#a55339','#e58144','#ffd57e','#693345','#392035','#ffcb48']
    ][index];
    box(0,0,w,h,ink,3);box(2,1,w-4,h-4,deep,2);
    box(2,2,w-4,h-5,base,2);box(4,4,w-8,h-9,lip,2);
    for(let j=0;j<4;j++){
      c.save();c.translate([0,w,w,0][j],[0,0,h,h][j]);c.rotate(j*Math.PI/2);
      const length=j%2?h:w;
      rect(8,2,length-16,2,shine);
      rect(8,7,length-16,3,base);rect(8,9,length-16,2,shadow);
      for(let x=12;x<length-11;x+=24){
        if(index===3){
          for(const dx of [4,16])poly([x+dx,2,x+dx+5,2,x+dx,10,x+dx-5,10],trim)
        }else{
          rect(x,2,1,8,shadow);rect(x+1,3,1,5,shine);
          if(index===2)poly([x+12,2,x+20,2,x+15,7,x+7,7],'#d5f9ff')
          else{
            box(x+6,3,13,6,shadow);box(x+7,4,11,4,deep);
            rect(x+9,5,7,2,trim);rect(x+9,5,6,1,shine)
          }
        }
      }
      c.restore()
    }
    rect(10,10,364,268,deep);rect(11,11,362,266,ink);
    for(const x of [0,w-13])for(const y of [0,h-13]){
      box(x,y,13,13,ink,2);box(x+1,y+1,11,11,shadow,2);
      box(x+1,y+1,11,9,lip,2);rect(x+3,y+1,7,2,shine);
      box(x+3,y+4,7,6,deep,2);box(x+4,y+4,5,5,trim,2);
      rect(x+5,y+4,3,2,shine)
    }
  }
  function deck(r,k,x,y){
    const bridge=x===5||x===9;
    if(bridge)rect(0,0,24,24,'#2384aa');
    const a=bridge?1:0;
    for(let z=0;z<24;z+=8){
      let plank=r()>.5?'#e9bb75':'#deb36f';
      rect(a,z,24-a*2,8,'#9b6240');rect(a,z,24-a*2,7,plank);
      rect(a,z,24-a*2,1,'#ffda85');
      rect(3+r()*7,z+2,7+r()*6,1,'#f8c97f');
      rect(5+r()*9,z+4,5+r()*3,1,'#cd965e');
      if(bridge||((x+y+z/8)%2===0)){
        rect(a,z,1,8,'#a86a46');rect(2+a,z+3,2,1,'#ab744d')
      }
    }
    if(bridge){
      for(const dy of [0,20]){
        rect(0,dy,24,4,'#663e34');rect(0,dy+1,24,2,'#ffdf8e');
        for(let i=0;i<6;i++)line(i*4,dy+1,i*4+1,dy+2,'#bc7b46')
      }
    }else if(r()<.1&&!layouts[1][k]){
      // Brass rings inlaid in the deck
      oval(16,13,3,2,'#b07247');oval(16,12,3,2,'#ffe696');oval(16,12,2,1,'#cb8a56');
    }
  }
  function snow(r,dark,k,x,y){
    if(arenaEffect(2,k)===ice){
      rect(0,0,24,24,dark?'#68cfe7':'#76d8eb');
      rect(0,0,24,1,'#a3e8f4');rect(0,0,1,24,'#a3e8f4');
      for(let n=0;n<3;n++){
        const u=2+floor(r()*9),v=9+floor(r()*14);
        line(u,v,u+6,v-6,n?'#98ebf3':'#bcf7fb',n?1:2)
      }
      if(arenaEffect(2,k-15)!==ice)rect(0,0,24,2,'#3c97c6');
      if(arenaEffect(2,k+15)!==ice)rect(0,22,24,2,'#caeffa');
      if(arenaEffect(2,k-1)!==ice)rect(0,0,1,24,'#3c97c6');
      if(arenaEffect(2,k+1)!==ice)rect(23,0,1,24,'#3c97c6');
      return
    }
    rect(0,0,24,24,dark?'#c6e2f0':'#d6f0f6');
    for(let j=0;j<5;j++)rect(2+r()*18,2+r()*20,1+r()*2,1,'#b4d9ed');
    if(r()<.3){
      const u=5+floor(r()*13),v=4+floor(r()*15);
      spark(u,v,2,'#fff');dot(u+4,v-3,'#fff');
      path([u-3,v+3,u,v+4,u+3,v+3],'#afd6e8')
    }
  }
  function wafer(r,dark,k){
    rect(0,0,24,24,'#dd89aa');box(0,0,23,23,dark?'#f9adb7':'#ffbfc7',2);
    rect(2,0,19,1,'#ffe1d1');rect(0,2,1,19,'#ffd9bb');
    for(let i=5;i<22;i+=6)for(let j=5;j<22;j+=6){
      rect(i-1,j-1,2,2,dark?'#ec9db3':'#f5adbb');dot(i,j,'#ffd3c3')
    }
    if(r()<.25){
      line(6,5,8,6,'#ffe46f',2);line(18,14,17,16,'#9de9eb',2)
    }
    const d=arenaEffect(3,k)?.dir;
    if(d!==undefined){
      orient(d);
      rect(0,0,24,24,'#57406f');rect(0,3,24,18,'#41608a');
      for(let i=0;i<24;i+=8)rect(i,3,1,18,'#334a74');
      for(const y of [0,21]){
        rect(0,y,24,2,'#f5c881');rect(0,y+2,24,1,'#9e6474');
        for(let i=1;i<24;i+=6)rect(i,y,3,2,'#873d72');
      }
    }
  }
  function orient(d){c.translate(12,12);c.rotate((1-d)*Math.PI/2);c.translate(-12,-12)}
  function mine(r,dark,k,x,y){
    rect(0,0,24,24,dark?'#796886':'#897690');
    for(let j=0;j<8;j++)rect(1+r()*20,1+r()*20,r()*2+1,1,j%2?'#6b587e':'#a18aa1');
    if(r()<.3){
      const u=5+floor(r()*13),v=3+floor(r()*15);
      box(u,v,6,4,'#604f75');box(u,v-1,6,3,'#967f9d');rect(u+1,v-1,3,1,'#b19bb6')
    }
    if(arenaEffect(4,k)!==rail)return;
    function track(){
      rect(0,2,24,20,'#473959');
      for(let j=1;j<24;j+=8){
        rect(j,1,6,22,'#33243e');rect(j+1,1,4,21,'#9c593d');rect(j+1,2,2,18,'#de8b4b');
      }
      for(const n of [4,16]){
        rect(0,n,24,4,'#282639');rect(0,n,24,3,'#8d93ad');rect(0,n,24,1,'#dde0ed');
        for(let j=3;j<24;j+=8)dot(j,n+1,'#443047')
      }
    }
    if(x===7){c.save();orient(2);track();c.restore()}
    if(y===2||y===8)track();
    if(x===7&&(y===2||y===8)){
      box(3,3,18,18,'#33233d',2);box(4,4,16,16,'#9e94ae',2);
      box(5,5,14,14,'#574769',2);
      poly([12,5,18,12,12,19,6,12],'#78eee1');poly([12,8,15,12,12,16,9,12],'#447690')
    }
  }
  function basalt(r,dark,k){
    rect(0,0,24,24,'#653237');box(0,0,23,23,dark?'#994741':'#a45248',2);
    rect(2,0,19,1,'#c06449');rect(0,2,1,19,'#c06449');
    if(r()<.42){
      path([6,23,8,18,7,16,10,12],'#763b43');
      path([7,16,5,15,4,13],'#763b43');dot(9,18,'#cb6b4b')
    }
    for(let n=0;n<6;n++)rect(2+r()*17,2+r()*17,1+r()*2,1,n%2?'#894044':'#bb6753')
  }
  // All breakable boxes have a crossed brace, even in the mines and the candy factory.
  function arenaBlock(index,k,type){
    const v=(k*13+floor(k/15)*3)%5;
    if(!index)return type===2?rocks[v]:boxes[k%4];
    const channel=index===1&&(k%15===5||k%15===9);
    const key=[index,v,type,channel].join('/');
    if(faces.has(key))return faces.get(key);
    const tile=surface(24,25,()=>{
      if(type===1){
        blit(boxes[v%4],0,0);
        if(index===2){
          box(2,1,20,4,'#a4cff3');box(1,1,18,3,'#effcff');
          rect(6,4,3,2,'#b2edf9');rect(16,4,2,3,'#c6f5ff');
        }else if(index===3){
          // Caramel wafer with crossed vanilla icing.
          for(const [a,b] of [[6,18],[18,6]]){
            line(5,a,18,b,'#b94c50',3);line(5,a,18,b,'#fff1bd',2)
          }
          box(8,9,8,7,'#9e345c',2);box(9,9,6,6,'#e7396d',2);
          rect(10,10,2,2,'#fff7ff');rect(12,8,3,1,'#5ba463')
        }else{
          if(index===1){
            // Waxed cargo crates on the pier.
            rect(4,9,16,6,'#85382e');rect(4,10,16,4,'#df7125');
            box(8,8,8,9,'#6a392a');box(9,9,6,7,'#ffdf65');
            rect(9,14,6,2,'#f5ae32');box(10,10,4,4,'#704331');rect(11,12,2,3,'#704331');
          }
          for(const x of [2,18])for(const y of [3,18]){
            box(x-1,y-1,6,6,'#5b3030');
            rect(x,y,4,4,index===4?'#ae9bb0':'#f7aa3d');rect(x,y,4,1,index===4?'#e5d9d7':'#ffe185');
            rect(x+1,y+2,2,1,'#885140')
          }
        }
        return
      }
      if(channel){
        rect(0,1,24,24,'#00789b');rect(2,1,20,24,'#0c96b8');rect(4,1,16,24,'#0da9c3');
        for(let i=0;i<4;i++)rect(2+((v+3*i)%14),3+6*i,6,1,'#65dfdc');
        // Rope and red-white harbour markers clearly fence off the water.
        for(const x of [1,20]){
          rect(x,1,3,24,'#77402f');rect(x+1,1,1,24,'#ffe1a4');
          for(const y of [1,20]){
            box(x-1,y,5,5,'#6e3b38');box(x,y,3,4,'#e99751');rect(x,1+y,3,1,'#ffe2a4')
          }
        }
        oval(12,14,8,7,'#205579');oval(12,12,7,7,'#be4452');oval(12,11,7,6,'#ff6359');
        rect(10,5,4,13,'#ffffdf');rect(5,9,15,4,'#ffffdf');
        oval(12,11,4,3,'#903c46');oval(12,12,3,3,'#087295');oval(12,13,3,2,'#13b6ca');
        rect(7,7,2,1,'#ffcb9e');return
      }
      const [edge,shade,side,base,bright,lit]=[
        [],['#283251','#294555','#45718b','#557f99','#7ba7b7','#b6d8d3'],
        ['#364d92','#4067ac','#568fc9','#60b1e1','#8de5fb','#e3feff'],
        ['#5c2047','#75263d','#994949','#b35748','#dc8362','#ffc686'],
        ['#271c3e','#372b51','#48365b','#57456c','#77658c','#a698b1'],
        ['#321a36','#36213e','#4a2a49','#604056','#7b5260','#b37866']
      ][index];
      box(1,1,22,24,edge,2);box(2,3,20,20,shade,2);box(2,3,19,19,side,2);
      rect(5,16,2,6,base);rect(16,16,3,6,shade);
      box(2,2,20,17,shade,2);box(2,1,20,16,bright,2);box(3,2,18,14,base,2);
      rect(4,2,15,1,lit);rect(3,3,2,10,bright);rect(4,3,2,2,lit);
      if(index===1){
        for(const x of [5,17])for(const y of [5,13])dot(x,y,shade);
        if(v%2===0){
          oval(12,6,3,3,edge);oval(12,6,2,2,'#ffe18c');dot(12,6,shade);
          path([7,11,9,14,14,14,17,11],edge,3);
          path([7,11,9,13,14,13,17,11],'#ffcd70',2);
          rect(11,7,2,7,'#ffcd70');rect(8,8,8,2,'#ffde93')
        }else{
          rect(5,8,15,2,shade);rect(9,3,1,5,shade);rect(15,10,1,6,shade);
          rect(5,8,15,1,side);rect(13,12,2,1,bright)
        }
      }
      if(index===2){
        poly([4,12,13,3,18,3,6,15],bright);
        poly([13,15,20,7,20,11,16,15],bright);
        path([3,6,3,4,6,2,13,2],lit,2);
        line(6,9,10,5,lit);line(11,12,13,10,'#d6faff');
        box(1,1,22,5,'#c6f7ff',2);box(2,1,19,3,'#fff');rect(3,2,8,3,'#fff');
        rect(4,16,5,3,bright);rect(6,17,2,4,'#d1f8ff');
        if(v%2){
          rect(15,5,3,4,'#b9f5ff');rect(15,5,2,2,lit);
          rect(5,13,2,1,bright)
        }else spark(16,7,2,'#fff')
      }
      if(index===3){
        if(v===0||v===3){
          // Peppermint pinwheels.
          oval(12,10,8,7,edge);oval(12,9,7,7,'#fffcdf');
          for(let i=0;i<4;i++){
            c.save();c.translate(12,9);c.rotate(i*Math.PI/2);
            poly([0,0,0,-4,2,-7,5,-5,3,-4],'#eb2a60');
            c.restore()
          }
          rect(11,8,2,2,'#f13675');dot(8,5,'#fff');
        }else{
          // Segmented chocolate bar, with berry sprinkles.
          for(const x of [4,12])for(const y of [3,10]){
            box(x,y,8,7,shade);box(x+1,y,6,5,bright);rect(x+2,y+1,3,1,lit);rect(x+2,y+2,4,3,base)
          }
          rect(5,6,3,1,'#ffbdc9');rect(16,12,1,2,'#ffe57d')
        }
      }
      if(index===4){
        const tone=v%2?['#5644a8','#ac7df9','#dec4ff']:['#1d72a2','#41e9e0','#beffed'];
        poly([3,12,7,5,13,4,19,10,17,16,7,17],shade);
        for(const [x,y,t] of [[7,10,-1],[16,10,1],[12,6,0]]){
          poly([x-3,y+2,x+t*2,y-3,x+3,y+2,x+2,15,x-2,15],tone[0]);
          poly([x-2,y+1,x+t*2,y-3,x+2,y+2,x,14],tone[1]);
          line(x-1,y+1,x+t*2,y-2,tone[2]);rect(x-1,y+2,1,3,tone[2]);
        }
        rect(6,16,8,1,bright);dot(18,6,lit)
      }
      if(index===5){
        rect(4,7,16,8,shade);rect(4,6,16,1,bright);
        poly([4,7,10,9,9,12,6,11],'#ff6a20');poly([14,9,20,7,18,11,14,12],'#ff6a20');
        rect(7,9,2,2,'#ffee7f');rect(15,9,2,2,'#ffee7f');
        rect(11,7,2,7,base);rect(11,7,2,3,bright);rect(6,13,3,1,side);rect(15,13,3,1,side);
        for(let j=0;j<3;j++){rect(8+j*3,15,3,3,shade);rect(8+j*3,15,2,2,bright)}
        if(v>2)path([12,1,10,3,13,4,12,6],'#ff9d34')
      }
    });
    faces.set(key,tile);return tile
  }
  function animation(id,frame,draw){
    const key=id*100+frame;
    if(!animated.has(key))animated.set(key,surface(24,24,()=>draw(frame)));
    return animated.get(key)
  }
  function flood(f){
    rect(0,0,24,24,'#04759d');rect(0,1,24,22,'#0dafbc');
    for(let n=0;n<4;n++){
      const x=(f+5*n)%7-2,y=4+n*5;
      path([x-3,y,x,y-2,x+3,y,x+7,y,x+9,y-2,x+12,y,x+16,y,x+18,y-2,x+22,y,x+25,y],'#92fff2',2)
    }
    for(const a of [1,19]){
      rect(a,0,4,24,'#74394c');
      for(let y=0;y<24;y+=6){
        rect(a,y,4,3,'#f36b58');rect(a,3+y,4,3,'#ffe2ce');rect(a,y,1,6,'#b74044')
      }
    }
    box(6,6,12,12,'#92293d',2);box(7,7,10,10,'#ed4242',2);rect(8,11,8,2,'#fff')
  }
  function current(f){
    for(let x=f-12;x<24;x+=12){
      path([x,7,x+5,12,x,17],'#22536a',4);
      path([x,6,x+5,11,x,16],'#82fad7',3);
      path([x,6,x+5,11,x,16],'#e4ffe6')
    }
  }
  function magma(f){
    rect(0,0,24,24,'#dc3c18');
    for(let n=0;n<3;n++){
      const x=(n*5+f*2)%14-5,y=n*9;
      path([x-7,y,x+2,y+3,x+8,y,x+13,y,x+17,y+3,x+21,y+3,x+26,y],'#ff6d11',4);
      path([x-7,y,x+2,y+3,x+8,y,x+13,y,x+17,y+3,x+21,y+3,x+26,y],'#ffc321');
    }
    box(4+f,6,8,5,'#9c2432',2);rect(6+f,9,4,1,'#ef4d19');
    box(11-f,16,5,3,'#b8321b');
    rect(4+f,12,2,1,'#fff090');rect(16,17-f,4,1,'#ffbd48')
  }
  function signal(x,y,blink,red){
    const hue=red?'#ff453e':'#ffe358';
    rect(x,y,24,24,red?(blink?'#ef352591':'#ffb3005f'):'#ffb60b75');
    for(const t of [0,22]){
      rect(x+t,y,2,24,hue);rect(x,y+t,24,2,hue)
    }
    box(x+8,y+5,8,14,'#541f3e',2);
    rect(x+11,y+7,2,6,blink?'#fff':hue);rect(x+11,y+15,2,2,hue)
  }
  const focus=arenas.map((_,index)=>Array.from({length:165},(_,k)=>k).filter(k=>{
    const x=k%15,y=Math.floor(k/15);
    if(index===5)return Math.min(x,14-x,y,10-y)<3;
    if(index===1)return (x===5||x===9)&&(y===2||y===8);
    return !!arenaEffect(index,k)
  }));
  function drawHazards(index,time=0,duration=180,rule=''){
    const tiles=focus[index];
    if(!tiles||!tiles.length)return;
    const tick=Math.floor(time*12),blink=!(Math.floor(time*4)%2);
    for(const k of tiles){
      const fx=arenaEffect(index,k,time,duration,rule);
      if(!fx)continue;
      const x=12+24*(k%15),y=12+24*floor(k/15);
      if(fx.warning){signal(x,y,blink,index===5);continue}
      if(fx.block)blit(animation(1,tick%7,flood),x,y);
      if(fx.hurt){
        blit(animation(5,(Math.floor(time*5)+k)%7,magma),x,y);
        if(k>=15&&!arenaEffect(5,k-15,time,duration,rule)?.hurt)rect(x,y,24,2,'#ffec58');
        if(k<150&&!arenaEffect(5,k+15,time,duration,rule)?.hurt)rect(x,y+22,24,2,'#ffec58');
        if(k%15!==0&&!arenaEffect(5,k-1,time,duration,rule)?.hurt)rect(x,y,2,24,'#ffec58');
        if(k%15!==14&&!arenaEffect(5,k+1,time,duration,rule)?.hurt)rect(x+22,y,2,24,'#ffec58')
      }
      if(fx.dir!==undefined){
        c.save();c.translate(x,y);orient(fx.dir);
        blit(animation(3,tick%12,current),0,0);c.restore()
      }
      if(fx.ice){
        const n=(tick+k*19)%37;
        if(n<6)spark(x+6+k%12,y+5+(k*7)%12,n<3?1:2,'#fff')
      }
      if(fx.rail){
        const tx=k%15,ty=floor(k/15);
        if(tx===7&&(ty===2||ty===8))continue;
        if((tick+2*k)%15<3){
          if(tx===7){rect(x+5,y+9,2,6,'#78fbe2');rect(x+17,y+9,2,6,'#78fbe2')}
          else{rect(x+9,y+5,6,2,'#78fbe2');rect(x+9,y+17,6,2,'#78fbe2')}
        }
      }
    }
  }
  return {arenas,arenaLayout,arenaEffect,arenaBase,arenaBlock,drawHazards};
})();
