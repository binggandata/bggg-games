// Original arena. All dimensions are game metres, with a single traversable floor.
import * as THREE from 'three';
import {drawEye} from './eye.js';
import {campus, campusMarkings, campusZone} from './campus.js';
import {annex, markings} from './wings.js';

export function createHQ(scene) {
  const boxes = [], batches = new Map(), loop = [], PI = Math.PI;
  const group = new THREE.Group();
  group.name = 'Exhibition / 03';
  scene.add(group);
  let seed = 2525, section=0;
  const rnd = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  const green = '#93dd13', lime = '#bcff54', ink = '#161e23', silver = '#adb6b8';
  const hemi = new THREE.HemisphereLight(0xeaf5ff, 0xd3d4ce, 1.97);
  const sun = new THREE.DirectionalLight(0xfff6df, 1.57);
  sun.position.set(-5, 9, 4);
  group.add(hemi, sun);
  function paint(w, h, fn, tile=false) {
    const el = document.createElement('canvas');
    el.width=w; el.height=h;
    const c = el.getContext('2d', {alpha:false});
    fn(c,w,h);
    const t = new THREE.CanvasTexture(el);
    t.colorSpace = THREE.SRGBColorSpace;
    if(tile) t.wrapT = t.wrapS = THREE.RepeatWrapping;
    t.magFilter = THREE.NearestFilter;
    t.anisotropy = 4;
    return t;
  }
  const fill=(c,col,x,y,w,h)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  function text(c, label, x,y, size, col, weight=800, max=2048, align='left'){
    c.fillStyle=col; c.font=weight+' '+size+'px "Arial","PingFang SC","Microsoft YaHei",sans-serif';
    c.textAlign=align; c.textBaseline='middle';
    c.fillText(label,x,y,max);
  }
  function grain(c,w,h,s){
    const pix=c.getImageData(0,0,w,h);
    for(let i=0;i<pix.data.length;i+=4){
      const d=(rnd()-.5)*s;
      for(let k=i;k<i+3;k++)pix.data[k]+=d;
    }
    c.putImageData(pix,0,0);
  }
  // Append a face directly to its material buffer. Horizontal basis u points
  // right when viewed from outside, v points down. Repeated UVs stay in metres.
  function quad(x,y,z,u,v,color,map=null,lit=true,ru=1,rv=1) {
    const key = section + ':' + (map?.uuid || '-') + lit;
    let b=batches.get(key);
    if(!b){ b={pos:[],uv:[],col:[],idx:[],map,lit};batches.set(key,b); }
    const a = b.pos.length/3, tint = new THREE.Color(color);
    for(let j=0;j<4;j++){
      const s=(j&1)-.5,t=(j>>1)-.5;
      b.pos.push(x+u[0]*s+v[0]*t,y+u[1]*s+v[1]*t,z+u[2]*s+v[2]*t);
      b.uv.push((s+.5)*ru,(.5-t)*rv); b.col.push(tint.r,tint.g,tint.b);
    }
    b.idx.push(a,a+2,a+1,a+2,a+3,a+1);
  }
  function slab(x,y,z,w,h,d,col,map=null,repeat=0,lit=true){
    function face(xx,yy,zz,u,v,ww,hh){quad(xx,yy,zz,u,v,col,map,lit,repeat?ww/repeat:1,repeat?hh/repeat:1)}
    face(x,y,z+d/2,[w,0,0],[0,-h,0],w,h);
    face(x,y,z-d/2,[-w,0,0],[0,-h,0],w,h);
    face(x+w/2,y,z,[0,0,-d],[0,-h,0],d,h);
    face(x-w/2,y,z,[0,0,d],[0,-h,0],d,h);
    face(x,y+h/2,z,[w,0,0],[0,0,d],w,d);
    if(y>h/2+.001)face(x,y-h/2,z,[w,0,0],[0,0,-d],w,d);
  }
  const glow=(x,y,z,w,h,d,col)=>slab(x,y,z,w,h,d,col,null,0,false);
  const solid=(x,z,w,h,d,col,map=null,r=0,y=0)=>{
    boxes.push({x,z,w,d,h,y});slab(x,y+h/2,z,w,h,d,col,map,r);
  };
  function sign(x,y,z,w,h,angle,map,basic=true){
    quad(x,y,z,[Math.cos(angle)*w,0,-Math.sin(angle)*w],[0,-h,0],'#ffffff',map,!basic);
  }
  // Tiled materials: cast concrete, enamel metal, suspended ceiling, vent fins.
  function tile(bg,cement=false){
    return paint(256,256,(c,w,h)=>{
      fill(c,bg,0,0,w,h);
      for(let i=0;i<120;i++)fill(c,i%2?'#ffffff09':'#1d202408',rnd()*w,rnd()*h,1+rnd()*12,3+rnd()*70);
      for(let y=0;y<h;y+=128){
        fill(c,'#07090975',0,y,w,2);fill(c,'#ffffff40',0,y+2,w,1);
        for(const x of [11,242]) for(const j of [12,114]){
          fill(c,'#10141580',x,y+j,4,4);fill(c,'#ffffff73',x,y+j+4,4,1);
        }
      }
      fill(c,'#07090975',0,0,2,h);fill(c,'#ffffff50',2,0,1,h);
      if(cement)for(let i=0;i<1500;i++)fill(c,'#12172532',rnd()*w,rnd()*h,1+rnd()*2,1+rnd()*2);
      grain(c,w,h,cement?32:14);
    },true)
  }
  const concrete=tile('#bbbcb5',true), dark=tile('#4f5b60'), ceiling=tile('#393f44');
  const vent=paint(128,128,(c,w,h)=>{
    fill(c,'#171c20',0,0,w,h);
    for(let y=0;y<h;y+=6){fill(c,'#445059',0,y,w,3);fill(c,'#63717a',0,y,w,1)}
    fill(c,'#25292b',0,0,3,h);
  },true);
  const hazard=paint(128,32,(c,w,h)=>{
    fill(c,'#202424',0,0,w,h);
    for(let x=-32;x<w;x+=32){c.fillStyle='#f3bc48';c.beginPath();c.moveTo(x,0);c.lineTo(x+16,0);c.lineTo(x+44,h);c.lineTo(x+28,h);c.fill()}
    grain(c,w,h,25);
  },true);
  function strip(x,y,z,w,h){
    quad(x,y,z,[w,0,0],[0,-h,0],'#ffffff',hazard,true,w/(4*h),1)
  }
  const nameplate=paint(1536,384,(c,w,h)=>{
    fill(c,'#101714',0,0,w,h);
    for(let x=0;x<w;x+=18)fill(c,'#212b25',x,0,2,h);
    drawEye(c,82,53,345,250,'#86ca00');
    text(c,'NVIDIA',458,194,290,'#f6f8ef',950,1005);
    grain(c,w,h,6)
  });
  function flag(mark,title,reverse=false){
    return paint(768,128,(c,w,h)=>{
      fill(c,'#161d20',0,0,w,h);fill(c,green,0,0,120,h);
      text(c,mark,60,70,91,'#131819',900,108,'center');
      text(c,title,146,69,64,'#f8fcfc',800,490);
      const xx=reverse?710:667;
      for(let i=0;i<2;i++){
        const x=xx+i*28,dir=reverse?-1:1;
        c.strokeStyle=green;c.lineWidth=11;c.beginPath();c.moveTo(x,37);c.lineTo(x+dir*24,64);c.lineTo(x,91);c.stroke()
      }
    })
  }
  const signs=[flag('A','ACCESS  /  授权',true),flag('B','ACCESS  /  授权'),flag('C','CORE VAULT'),flag('E','EXIT  /  LOBBY')];
  const vault=paint(1536,256,(c,w,h)=>{
    fill(c,green,0,0,w,h);drawEye(c,37,47,224,162,ink);
    text(c,'GEFORCE RTX',300,139,179,ink,950,1195);
  });
  // Screen-printed giant fan mural on each side of the atrium.
  function billboard(title,index){
    return paint(1024,512,(c,w,h)=>{
      fill(c,'#10171a',0,0,w,h);
      for(let k=-512;k<w;k+=24){c.fillStyle='#2a3338';c.beginPath();c.moveTo(k,0);c.lineTo(k+7,0);c.lineTo(k+519,h);c.lineTo(k+512,h);c.fill()}
      c.save();c.translate(815,262);
      for(const [radius,col] of [[315,'#72817f'],[298,'#434f4f'],[287,'#101518'],[271,'#090d0d']]){
        c.fillStyle=col;c.beginPath();c.arc(0,0,radius,0,7);c.fill()
      }
      for(let i=0;i<15;i++){
        c.rotate(PI*2/15);let g=c.createLinearGradient(70,0,248,76);
        g.addColorStop(0,'#1c2b2a');g.addColorStop(1,'#637674');c.fillStyle=g;
        c.beginPath();c.moveTo(41,-33);c.quadraticCurveTo(150,-72,253,50);c.lineTo(211,136);c.quadraticCurveTo(190,24,48,10);c.fill()
      }
      c.fillStyle='#263237';c.beginPath();c.arc(0,0,74,0,7);c.fill();drawEye(c,-48,-35,96,70,green);c.restore();
      fill(c,green,0,0,17,h);text(c,'NVIDIA   /   0'+index,55,75,38,green);
      text(c,title,49,212,115,'#f5f8f0',950,449);
      text(c,'GEFORCE',52,332,75,'#f5f8f0');text(c,'RTX',48,421,115,green);
      grain(c,w,h,10);
    })
  }
  const posters=[billboard('RENDER',1),billboard('COMPUTE',2)];
  const boxTex=paint(256,256,(c,w,h)=>{
    fill(c,'#2e3435',0,0,w,h);fill(c,'#747b75',10,10,236,236);fill(c,'#464d4e',15,15,226,226);
    for(let i=0;i<4;i++){c.save();c.translate(128,128);c.rotate(i*PI/2);
      for(let x=-88;x<87;x+=22) fill(c,'#232d2e',x,-97,13,17);
      fill(c,'#252c2d',-126,-126,36,36);fill(c,'#a8a99f',-115,-116,7,7);c.restore()}
    fill(c,'#171d20',25,71,206,114);drawEye(c,37,92,92,67,green);
    text(c,'RTX',138,115,37,'#e6ebe8');text(c,'G / 50',141,150,20,green);
    fill(c,'#dddcd1',34,188,112,21);
    for(let i=0;i<31;i++)fill(c,'#222323',39+i*3,191,1+2*rnd(),14);
    fill(c,green,150,188,70,21);grain(c,w,h,22);
  });
  const serverTex=paint(256,512,(c,w,h)=>{
    fill(c,'#141a1c',0,0,w,h);fill(c,'#384049',8,8,240,496);
    for(let y=17;y<497;y+=30){
      fill(c,'#0f161a',13,y,230,28);fill(c,'#535b62',13,y,230,2);
      for(let x=47;x<181;x+=7)fill(c,'#30393d',x,y+6,4,15);
      for(let k=0;k<3;k++)fill(c,rnd()>.4?green:'#226565',199+k*11,y+6,6,6);
      fill(c,'#9da4a1',23,y+11,12,5);
    }
    grain(c,w,h,12)
  });
  function crate(x,z,n=1){
    const h=1.3*n;
    solid(x,z,1.52,h,1.52,ink);
    for(let i=0;i<n;i++){
      const y=i*1.30+.65;
      slab(x,y,z,1.54,1.27,1.54,'#ffffff',boxTex);
      slab(x,y+.57,z,1.56,.055,1.56,silver);
      slab(x,y-.55,z,1.56,.055,1.56,ink);
    }
  }
  function rack(x,z,n){
    solid(x,z,1.6*n,3.12,1.72,'#cccccc',vent,1);
    for(let k=0;k<n;k++) for(const s of [-1,1]) {
      let cx=x+(k-(n-1)/2)*1.6;
      sign(cx,1.55,z+s*.87,1.58,2.93,s===1?0:PI,serverTex,true);
      glow(cx,3.04,z+s*.88,1.52,.033,.04,green);
    }
    slab(x,3.15,z,1.6*n+.10,.12,1.85,'#798087');
    slab(x,.15,z,1.6*n+.05,.3,1.8,ink);
  }
  // Exterior shell and ceiling grid
  solid(0,-27.25,42,8,.5,'#ffffff',concrete,3.9);solid(0,27.25,42,8,.5,'#ffffff',concrete,3.9);
  for(const s of [-1,1]){
    for(const [a,b] of [[-27,-8.5],[-2.5,3],[9,16],[22,27]]){
      solid(s*21.25,(a+b)/2,.5,8,b-a,'#ffffff',concrete,3.9);
      for(const y of [.18,1.43,6.44])slab(s*20.96,y,(a+b)/2,.10,y===.18?.36:y===1.43?.17:.68,b-a,y===1.43?'#779b37':ink);
    }
    for(const y of [.18,1.43,6.44]){
      const h=y===.18?.36:y===1.43?.17:.68;
      slab(0,y,s*26.95,42,h,.1,y===1.43?'#779b37':ink)
    }
    for(const z of [-24,-18,-12,0,12,24]){
      solid(s*20.67,z,.65,7.93,.88,'#dddddd',dark,2);
      glow(s*20.313,4,z,.08,3,.13,'#e0f6ff');
    }
    for(let z of [-21,-15])sign(s*20.87,3.65,z,4.8,2.4,-s*PI/2,posters[s>0?1:0]);
  }
  slab(0,8.1,0,42,.2,54,'#ffffff',ceiling,3.2);
  for(let z=-25;z<27;z+=5){
    slab(0,7.51,z,42,.41,.23,'#323f46');
    slab(0,7.28,z,42,.09,.5,'#5c696c');
    for(let x=-18;x<=18;x+=6){
      slab(x,7.09,z,3.68,.18,.88,'#283236');
      glow(x,6.97,z,3.43,.08,.6,'#effaff');
      slab(x,6.91,z,.035,.045,.6,'#707879');
    }
  }
  for(let x of [-19,-10,10,19]){
    slab(x,7.07,0,.68,.65,54,'#d4d6d6',dark,2.2);
    for(let j=0;j<3;j++)slab(x+.58+j*.17,6.86,0,.12,.16,54,j===1?'#b26637':'#616c72');
    for(let z=-26;z<27;z+=2.8)slab(x,7.04,z,.72,.69,.075,silver);
  }
  // Atrium's freestanding tiled black wall with vertical fins.
  solid(0,10,11.6,6.93,1.06,'#a0a5a6',dark,2.15);
  for(const s of [-1,1]){
    for(let k=0;k<7;k++)slab(s*(4.26+k*.228),3.48,10.63,.119,6.93,.28,'#516155');
    glow(s*5.86,3.44,10.54,.072,6.84,.12,green);
    slab(s*5.68,3.49,10.02,.26,6.98,1.21,ink);
    slab(s*4.81,1.09,11.04,1.45,2.18,1.03,'#4a5050');
    solid(s*4.81,11.03,1.44,2.20,1.0,ink);
    sign(s*4.81,1.23,11.58,1.17,1.52,0,serverTex,true);
    // Large column wraps and suspended wayfinding.
    for(const x of [10.74,19.8]){
      solid(s*x,10,1.20,7.76,1.42,'#ffffff',concrete,2.1);
      slab(s*x,1.0,10,1.27,2.0,1.49,ink);
      glow(s*x,2.04,10,1.27,.12,1.49,green);
      strip(s*x, .33,10.76,1.24,.21)
    }
    solid(s*11.67,10.03,1.0,5,.70,'#ffffff',dark,2.2);
    solid(s*18.42,10.03,2.0,5,.70,'#ffffff',dark,2.2);
    slab(s*12.61,5.53,10,13.65,2.2,.96,'#f2f4fa',dark,2.5);
    for(let x of [8.05,14.77]){
      sign(s*x,4.01,10.53,4.14,.69,0,signs[s===1?1:0]);
      sign(s*x,4.01,9.47,4.14,.69,PI,signs[3]);
      slab(s*x,4.25,10,4.17,1.25,1.01,ink);
      glow(s*x,3.60,10,3.91,.038,.32,'#efffff');
    }
  }
  slab(0,3.69,10.63,8.4,2.3,.31,'#262b2c');
  sign(0,3.69,10.80,8.23,2.06,0,nameplate);
  glow(0,2.46,10.8,8.39,.053,.064,lime);
  glow(0,4.89,10.8,8.39,.053,.064,lime);
  sign(0,3.14,9.43,7.34,1.22,PI,vault);
  solid(0,12.31,6.36,1.04,1.05,'#ffffff',dark,1.6);
  slab(0,1.07,12.31,6.55,.11,1.20,'#dcdcd3');
  glow(0,.96,12.88,6.34,.049,.05,lime);
  sign(0,.53,12.86,3.23,.54,0,vault);
  for(let x of [-2.2,2.2]){
    slab(x,1.3,12.2,.12,.38,.13,ink);
    slab(x,1.51,12.2,.91,.49,.106,'#202627');
    sign(x,1.5,12.258,.81,.38,0,posters[x>0?0:1]);
  }
  // Loading docks either side of the player, low cover with a clear view of the centre.
  for(const s of [-1,1]){
    crate(s*5,18,s===1?1:2);crate(s*6.56,18);crate(s*5,16.44);
    crate(s*13,16,2);crate(s*13,17.57);crate(s*14.58,16);
    rack(s*10,22,3);
    rack(s*17.38,12.8,2);
    sign(s*12,3.94,26.88,8,4,PI,posters[s>0?1:0]);
  }
  // Evacuation lift, built into rear wall
  slab(0,2.7,26.88,7.17,5.4,.22,'#31373a');
  for(const s of [-1,1]){
    slab(s*1.47,2.07,26.72,2.88,4.14,.18,'#a0a6a6',dark,2);
    glow(s*3.04,2.15,26.69,.09,4.24,.21,'#91f9ee');
    slab(s*1.50,1.23,26.58,2.88,.17,.15,'#61a2a6');
  }
  sign(0,4.72,26.72,5.47,.91,PI,signs[3]);
  // Showroom and data halls. All mission stations face the lobby.
  for(const s of [-1,1]){
    for(const z of [8,-.8,-7.41]){
      solid(s*9.6,z,1.36,7.1,1.34,'#ffffff',concrete,1.4);
      slab(s*9.6,.9,z,1.41,1.8,1.39,ink);
      glow(s*9.6,1.89,z,1.42,.12,1.4,green);
    }
    rack(s*9.6,-2.17,1);rack(s*14.1,-1.1,3);
    rack(s*4.75,4.46,2);rack(s*5.32,-4.36,2);
    crate(s*18.59,1.4,2);
    crate(s*6.14,.7,2);crate(s*4.56,.7);
    // Access kiosks remain visible from the lobby approaches.
    slab(s*14,5.14,.9,5.8,2.98,.16,ink);
    sign(s*14,5.14,1,5.66,2.83,0,posters[s===1?1:0]);
    for(const a of [-2.72,2.72])slab(s*14+a,7.05,.9,.07,1.8,.07,ink);
    glow(s*14,3.62,.91,5.74,.06,.33,lime);
    // Vault thresholds
    solid(s*8.12,-10,9.18,5.21,1.05,'#e6ebec',concrete,2.57);
    solid(s*19.44,-10,3.12,5.21,1.05,'#e6ebec',concrete,2.57);
    slab(s*8.12,1,-10,9.26,2,1.13,'#dadada',dark,2.25);
    glow(s*8.12,2.01,-10,9.26,.08,1.14,green);
    for(const x of [3.54,12.62,17.95]){
      slab(s*x,2.4,-10,.3,4.8,1.2,ink);strip(s*x,1.27,-9.381,.3,.15);
    }
    sign(s*8,3.56,-9.43,6.24,1.04,0,vault);
    sign(s*8,3.43,-10.58,6.1,1.02,PI,signs[3]);
  }
  slab(0,6.37,-10,42,3.26,1.37,'#d2d2d2',dark,2.18);
  for(let x of [-15.19,0,15.19]){
    slab(x,4.87,-10,x===0?7.5:5.3,1.15,1.52,ink);
    sign(x,4.87,-9.2,5.04,.84,0,signs[2]);
    glow(x,4.25,-10,4.91,.09,.53,'#eefffd');
  }
  // Boss gallery
  for(const s of [-1,1]){
    crate(s*5.42,-13.52);crate(s*6.99,-13.52,2);
    rack(s*11.08,-17.7,2);rack(s*18.23,-18.25,2);
    rack(s*13.55,-24.44,3);
    solid(s*6.44,-22.1,1.52,7.99,1.52,'#ffffff',dark,2.2);
    glow(s*6.44,3.75,-21.31,.26,6.27,.11,green);
    for(let i=0;i<5;i++){
      slab(s*(5.8+i*1.56),3.45,-26.36,.96,6.9,.92,ink);
      glow(s*(5.8+i*1.56),3.45,-25.88,.11,5.39,.04,'#77b0ab')
    }
  }
  sign(0,4.94,-26.76,10.2,2.55,0,nameplate);
  sign(0,2.72,-26.71,8.34,1.39,0,vault);
  // The two removable doors share one painting and geometry. Their jambs
  // and lintels stay in the static batches when either door is blown out.
  const doorMap=paint(960,800,(c,w,h)=>{
    const yellow='#ffbd22', orange='#ef7817', black='#12191d';
    const rect=(col,x,y,width,height)=>fill(c,col,x,y,width,height);
    const poly=(col,coords)=>{
      c.fillStyle=col;c.beginPath();
      for(const [x,y] of coords)c.lineTo(x,y);
      c.closePath();c.fill();
    };
    rect(black,0,0,w,h);
    for(let y=70;y<h-70;y+=48){
      rect('#3b4649',23,y,w-46,44);
      rect('#656b64',23,y,w-46,4);
      rect('#242b2e',23,y+32,w-46,12);
    }
    for(const y of [10,h-74]){
      rect(black,0,y-9,w,82);
      rect(yellow,0,y,w,64);
      for(let x=-32;x<w;x+=112)poly(black,[[x,y],[x+54,y],[x+118,y+64],[x+64,y+64]]);
    }
    for(const x of [12,w-58]){
      rect(orange,x,0,46,h);
      rect(yellow,x+7,0,8,h);
      for(let y=28;y<h;y+=93)rect(black,x+20,y,13,13);
    }
    // A fragmentation grenade and safety ring silhouetted over a blast.
    c.save();c.translate(480,272);
    const burst=[];
    for(let i=0;i<24;i++){
      const a=i*Math.PI/12,r=i%2?126:185;
      burst.push([Math.sin(a)*r*1.23,Math.cos(a)*r]);
    }
    poly(yellow,burst);
    c.rotate(-.36);
    rect(black,-37,-95,74,53);
    poly(black,[[-39,-104],[65,-104],[111,5],[93,14],[49,-81],[-39,-81]]);
    c.strokeStyle=black;c.lineWidth=13;c.beginPath();c.arc(-59,-94,20,0,PI*2);c.stroke();
    c.beginPath();c.arc(0,17,87,0,PI*2);c.fillStyle=black;c.fill();
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)rect(yellow,i*38-14,j*38+3,28,28);
    c.restore();
    for(const side of [-1,1]){
      for(const offset of [0,74]){
        const x=480+side*(307+offset);
        poly(yellow,[[x,202],[x-side*65,272],[x,342],[x+side*44,342],[x-side*20,272],[x+side*44,202]]);
      }
    }
    rect(black,86,462,788,231);
    rect(yellow,97,473,766,209);
    text(c,'投弹破门',480,584,166,black,950,715,'center');
    grain(c,w,h,17);
  });
  const doorGeo=new THREE.BoxGeometry(1.4,4,4.8);
  const doorMat=new THREE.MeshBasicMaterial({map:doorMap});
  const gates=[];
  function gateFor(side){
    const door=new THREE.Mesh(doorGeo,doorMat);
    const {width:w,height:h,depth:d}=doorGeo.parameters;
    const gate={
      x:side*33,z:6,w,d,h,y:0,id:side<0?'A':'B',open:false,
      set(open){gate.open=!!open;door.visible=!gate.open}
    };
    door.name='Breach '+gate.id;
    door.position.set(gate.x,h/2,gate.z);
    group.add(door);
    gates.push(gate);boxes.push(gate);
    return gate;
  }
  const kit={paint,text,fill,grain,slab,solid,glow,sign,quad,strip,crate,rack,ink,silver,concrete,vent,dark,ceiling,vault,posters,nameplate,drawEye,signs};
  const wings=[];
  for(const side of [-1,1]){
    section=side;
    wings.push(annex(side,kit,gateFor(side)));
  }
  campus(kit,wings,id=>section=id);
  section=0;
  for(const [i,[x,z]] of [[-14,4],[14,4],[0,-23],[-80,-40],[80,-40]].entries()){
    const wing=wings[x>0?1:0];
    const accent=i===2?green:wing.accent;
    solid(x,z,1.6,.82,1.2,ink);
    slab(x,.45,z,1.57,.49,1.23,'#ffffff',vent,1.1);
    glow(x,.74,z,1.63,.083,1.23,accent);
    slab(x,.804,z,1.65,.048,1.26,silver);
    sign(x,.40,z+.625,1.46,.25,0,i<3?signs[i]:wing.card);
    if(i<2){
      sign(x,3.25,1.03,5.8,.97,0,signs[i]);
      slab(x,3.26,.90,5.82,1.02,.22,ink);
      continue;
    }
    const p=new THREE.PointLight(accent,2.2,4);
    p.position.set(x,1.4,z+1);group.add(p);loop.push(p)
  }
  const floor=paint(4096,2560,(c,w,h)=>{
    fill(c,'#798185',0,0,w,h);
    for(let x=0;x<w;x+=64)for(let y=0;y<h;y+=64){
      fill(c,'rgba(23,28,27,'+(.014+.09*rnd())+')',x,y,64,64);
      fill(c,'#10191860',x,y,64,1);fill(c,'#10191860',x,y,1,64);
      fill(c,'#eeffff25',x,y+1,64,1);fill(c,'#d8e9ec2b',x+1,y,1,64);
      if(rnd()<.26)for(let j=0;j<6;j++)fill(c,'#1d262b18',x+6+9*j,y+7,4,26);
    }
    for(let i=0;i<5000;i++)fill(c,i%2?'#0203030b':'#efffee0b',rnd()*w,rnd()*h,rnd()*3,rnd()*29);
    c.save(); c.scale(w/180,h/108);c.translate(90,54);
    for(let s of [-1,1]){
      fill(c,'#394348',s*7.74-1.82,-8,3.64,34);
      fill(c,'#b8bab2',s*7.74-1.81,-8,.08,34);fill(c,'#b8bab2',s*7.74+1.73,-8,.08,34);
      fill(c,'#343d42',s*14-2.63,-7.7,5.26,17.1);
      fill(c,'#adcb51',s*2.7-.073,14,.146,12);
      for(let z=-24;z<26;z+=.87)fill(c,'#f4c35c',s*19.47,z,.11,.59);
      for(let z=-7;z<24;z+=3){
        for(let k=0;k<2;k++){
          const x=s*7.74, y=z+.35*k;
          c.beginPath();c.lineWidth=.12;c.strokeStyle='#a1c13a';
          c.moveTo(x-.59,y+.35);c.lineTo(x,y);c.lineTo(x+.59,y+.35);c.stroke()
        }
      }
    }
    for(const wing of wings)markings(c,wing);
    campusMarkings(c,wings);
    for(let x of [-80,-14,14,80,0]){
      const z=x===0?-23:Math.abs(x)>21?-40:4;
      c.strokeStyle=x===0?'#c7fc5c':wings[x>0?1:0].accent;c.lineWidth=.1;c.beginPath();c.arc(x,z,1.85,0,7);c.stroke();
    }
    // Painted pools of light and ambient occlusion. No runtime shadow pass.
    for(let x=-84;x<=84;x+=6)for(let z=-50;z<=50;z+=5){
      const g=c.createRadialGradient(x,z,.1,x,z,4.1);
      g.addColorStop(0,'#d7f4ff42');g.addColorStop(1,'#bfdee900');fill(c,g,x-4.1,z-4.1,8.2,8.2)
    }
    for(let b of boxes){
      if(b.y>0||gates.includes(b))continue;
      c.shadowColor='#070d11be';c.shadowBlur=27;c.shadowOffsetX=10;c.shadowOffsetY=-6;
      fill(c,'#11181c',b.x-b.w/2,b.z-b.d/2,b.w,b.d);
      c.shadowBlur=10;c.shadowOffsetX=0;c.shadowOffsetY=0;
      fill(c,'#11181c',b.x-b.w/2,b.z-b.d/2,b.w,b.d)
    }
    c.restore();grain(c,w,h,23);
  });
  floor.magFilter=THREE.LinearFilter;
  quad(0,0,0,[180.03,0,0],[0,0,108.04],'#ffffff',floor);
  for(const b of batches.values()){
    const geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.Float32BufferAttribute(b.pos,3));
    geo.setAttribute('uv',new THREE.Float32BufferAttribute(b.uv,2));
    geo.setAttribute('color',new THREE.Float32BufferAttribute(b.col,3));
    geo.setIndex(b.idx);geo.computeVertexNormals();geo.computeBoundingSphere();
    const Mat = b.lit ? THREE.MeshLambertMaterial : THREE.MeshBasicMaterial;
    const m=new THREE.Mesh(geo,new Mat({vertexColors:true,map:b.map}));
    m.matrixAutoUpdate=false;group.add(m)
  }
  batches.clear();
  return {
    boxes,gates,
    zones(x,z){
      if(Math.abs(x)>60||Math.abs(z)>27)return campusZone(x,z);
      if(Math.abs(x)>21)return wings[x>0?1:0].zone(Math.abs(x),z);
      return z<-10?'核心展厅':z>21&&Math.abs(x)<4?'撤离电梯':z>10?'接待大厅':x<-8?'A 区授权厅':x>8?'B 区授权厅':'中央通廊'
    },
    tick(t){for(let i=0;i<loop.length;i++)loop[i].intensity=2.2+Math.sin(t*2.8+i)*.65}
  };
}
