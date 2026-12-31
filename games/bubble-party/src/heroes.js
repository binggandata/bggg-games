// Original chibi counterparts to the AI teams. All costumes share the collision anchor.
const actors = [
  // Model, call sign, hair, accessory, iris, outerwear, starting loadout.
  ['DeepSeek','鲸鱼娘','#214dc3','#62e3ff','#1565c8','#2286ea',22],
  ['豆包','豆包','#512735','#ff3e3a','#a13941','#e53844',21],
  ['Kimi','月影','#212454','#ffe16d','#5644b6','#38439b',22],
  ['Qwen','千问','#8030b6','#efafff','#743ec4','#a656dd',31],
  ['MiniMax','小麦','#ec3466','#ffca37','#cf3168','#eb3471',31],
  ['GLM','智谱','#b3dbef','#13d7ef','#157da4','#1ca2d5',21],
  ['文心','文心','#115650','#ffbc48','#19936b','#168068',21],
  ['混元','混元','#a6c9ff','#4777fc','#4b5ccf','#3e6be3',21],
  ['星火','星火','#e0351e','#ffbd31','#bc3c16','#ed5226',31],
  ['百川','百川','#1669da','#4fe4ff','#206dae','#197bdd',22],
  ['Claude','克劳德','#ef601e','#ffda49','#b64725','#ec702e',31],
  ['GPT','小智','#07826e','#70f3c6','#0b7159','#12a27e',21],
  ['Gemini','双子','#4780f5','#eea1ff','#803da6','#8b59da',22],
  ['Grok','格洛克','#2e2142','#ff287c','#c32b74','#494059',31],
  ['Llama','羊驼','#f1bb73','#ffe3a0','#9c5423','#df772d',21],
  ['Copilot','领航','#213659','#ffcd42','#107568','#2685dd',22],
  ['Nova','新星','#793cac','#ffde68','#a043bd','#9d3fd1',31],
  ['Phi','小菲','#b9dfd1','#a4f333','#438855','#60a65b',21],
  ['Perplexity','探知','#26344e','#3de9e5','#12666f','#087e8d',22],
  ['DALL·E','小画家','#c95a30','#e91e4f','#388962','#df345a',31]
].map(([name,nick,hair,accent,iris,color,kit],id)=>({
  id,name,nick,hair,accent,iris,color,bomb:1,fire:Math.floor(kit/10)%10,boot:kit%10
}));

const {heroSprite,heroPortrait}=(()=>{
  const miniHeads=new Map(), heads=new Map(), sprites=new Map(), portraits=new Map();
  const black='#2e1935',cream='#fff7de',sun='#ffcc47',pale='#ffef9f';
  const mix=(a,b,t)=>{
    const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);
    let v=0;
    for(let i=0;i<24;i+=8)v|=Math.round(((x>>i)&255)*(1-t)+((y>>i)&255)*t)<<i;
    return '#'+v.toString(16).padStart(6,'0')
  };
  function colors(id,skin){
    const a=actors[id],t=id===15||id===16?2:[8,14,19].includes(id)?1:0;
    const hair=skin?mix(a.hair,'#543297',.49):a.hair;
    const alt=skin?['#20f6ff','#ff7ad3','#ffc85b','#c2fb72'][id%4]:a.accent;
    const coat=skin?'#39297a':a.color, lining=skin?sun:mix(a.color,'#fff9ee',.77);
    const fringe=skin?mix(alt,hair,.29):mix(hair,'#fff8ed',.48);
    return {hair,iris:a.iris,coat,lining,fringe,alt,
      shade:mix(hair,black,.48),border:mix(hair,black,.76),
      skin:['#ffe1be','#ffc38b','#c9865d'][t],shadow:['#f5a486','#e4865d','#9e5046'][t],
      cheek:['#ff8c8b','#f97a69','#bc564a'][t], lip:['#903540','#863232','#641f30'][t]
    }
  }
  function gem(x,y,r,col){
    poly([x,y-r-2,x+r+2,y,x,y+r+3,x-r-2,y],black);
    poly([x,y-r,x+r,y,x,y+r+1,x-r,y],col);
    poly([x,y-r,x,y+1,x-r,y],cream)
  }
  function star(x,y,r,col){
    poly([x,y-r,x+2,y-2,x+r,y,x+2,y+2,x,y+r+1,x-2,y+2,x-r,y,x-2,y-2],col);
    rect(x-1,y-1,2,2,cream)
  }
  function flower(x,y,col,petals=6){
    for(let i=0;i<petals;i++){
      const a=i*2*Math.PI/petals;
      oval(x+4*Math.cos(a),y+4*Math.sin(a),2,2,col)
    }
    oval(x,y,2,2,'#c34433');rect(x-1,y-1,3,2,pale)
  }
  function both(fn){
    for(const left of [true,false]){
      c.save();if(!left){c.translate(52,0);c.scale(-1,1)}
      fn(left);c.restore()
    }
  }
  function curls(x,y,r,col){
    oval(x,y,r,r,black);
    oval(x,y-1,r-1,r-1,mix(col,black,.32));oval(x,y-2,r-1,r-2,col);
    path([x-r+2,y-2,x-r+4,y-r+2,x+1,y-r+2],mix(col,cream,.48),2)
  }
  function goggles(x,col){
    path([x-18,14,x,12,x+18,14],black,5);
    for(const edge of [-1,1]){
      const dx=x+edge*8;
      oval(dx,12,7,6,black);oval(dx,12,6,5,col);oval(dx,12,4,4,'#26304b');
      line(dx-2,12,dx+1,9,'#76cbeb',2);rect(dx+1,12,2,2,'#4982b4')
    }
  }
  function whaleHood(night,front,dx){
    const body=night?'#534acd':'#2676f2',shade=night?'#392a86':'#163a9c',light=night?'#95f1ff':'#71cfff';
    poly([36,11,42,6,39,1,45,2,46,5,50,2,50,7,45,9,43,14],shade);
    poly([38,11,44,6,41,2,45,3,46,6,50,3,49,6,44,8,42,13],body);
    rect(41,2,3,1,light);
    oval(25,13,20,10,black);oval(25,12,19,9,shade);
    oval(24,11,18,8,body);
    rect(14,6,8,2,light);rect(18,5,8,1,light);rect(15,6,4,2,cream);
    if(front){
      oval(25+dx,17,15-dx,4,'#acd9fa');
      oval(24+dx,16,14-dx,4,'#ecffff');
      for(const s of [-1,1]){
        const u=25+dx*2+(12-dx)*s;
        oval(u,11,2,2,black);rect(u-1,10,2,1,'#ffffff');rect(u-2,14,4,1,'#ff899a')
      }
      const u=25+dx*2;
      path([u-2,13,u-1,14,u+1,14,u+2,13],black);
    }
    both(()=>{
      poly([6,11,1,15,1,17,6,19,11,17,10,14],black);
      oval(6,15,4,2,body);rect(4,14,4,1,light)
    })
  }
  function buildHead(id,facing,expression,night){
    const {hair,iris,shade,fringe,border,alt,skin,shadow,cheek,lip}=colors(id,night);
    const side=facing===1,back=facing===2,d=side?4:0,ox=26+d;
    const is=(...list)=>list.includes(id);
    const long=is(0,2,3,9,10,12,18);
    const split=id===12,short=is(5,7,8,13,15,17);
    const right=split?(night?'#df56cc':'#9d50d4'):hair;
    const result=surface(52,48,()=>{
      // Back hair determines the silhouette, including buns, braids, spikes and ears.
      both(left=>{
        const base=left?hair:right;
        if(long||is(1,4,11,6)){
          const end=long?46:40;
          poly([8,15,16,23,22,33,16,end,8,end-2,3,end,5,35,4,28],border);
          poly([8,16,15,25,17,34,11,end-3,6,end-2,8,36,6,31],base);
          poly([9,33,11,36,13,end-4,9,end-2],fringe)
        }
        if(is(4,9,12)){
          const col=split?mix(base,cream,.16):base;
          poly([3,14,13,11,11,37,3,43,1,39,3,33,1,23],border);
          oval(6,29,4,10,col);rect(3,26,2,9,mix(col,cream,.27));
          curls(9,13,8,col)
        }
        if(is(3,13,14)){
          const bunny=id===14;
          poly(bunny?[5,20,2,7,4,1,8,2,16,13]:[4,20,3,3,14,7,19,15],border);
          poly(bunny?[6,18,4,7,5,3,7,4,15,18]:[6,18,5,6,15,10,17,18],hair);
          poly(bunny?[8,15,6,5,12,13]:[8,16,7,8,14,14],id===13?alt:'#ff9299')
        }
      });
      if(is(6,11)){
        curls(24-d,10,9,hair);rect(15-d,9,11,2,sun);
        line(9-d,13,37-d,6,black,4);line(9-d,12,37-d,5,sun,2);
        for(let j=0;j<4;j++)curls(9-j%2,25+j*5,5,hair)
      }
      if(is(5,7,8,17)){
        for(let i=-2;i<=2;i++){
          const u=23+i*7,v=4+abs(i)*2+(id===7?3:0);
          poly([u-7,16,u+6,v-2,u+6,v+4,u+9,20],border);
          poly([u-5,16,u+5,v,u+4,v+6,u+7,19],hair)
        }
      }
      if(is(14,16,19)){
        for(let i=0;i<11;i++){
          const a=2*Math.PI*i/11;
          curls(26+17*Math.sin(a),23+14*Math.cos(a),id===16?8:6,mix(hair,cream,(i%3)*.06))
        }
      }
      oval(25,24,19,17,border);
      oval(25,23,18,16,shade);
      oval(24,21,17,14,hair);
      if(split){
        c.save();c.beginPath();c.rect(26+d,0,28,44);c.clip();
        oval(25,23,18,16,mix(right,black,.4));oval(25,21,18,14,right);c.restore()
      }
      const glint=(x,y,col)=>{
        path([x,y+3,x+3,y,x+8,y-1],col,2);rect(x+3,y+1,3,2,col);rect(x+10,y-2,2,2,col)
      };
      if(!back){
        // Warm cheeks, individual irises and hand-placed catchlights.
        oval(ox-15,31,3,4,border);oval(ox-15,31,2,3,shadow);
        oval(ox,30,16,13,black);
        oval(ox,30,15,12,shadow);
        oval(ox,30,14,11,skin);
        rect(ox-8,39,16,2,skin);
        const eyeShift=side?3:0;
        if(id===5){
          box(ox-14,24,29,11,'#6eafd4');box(ox-13,25,27,9,'#ade6ed');
          line(ox-12,27,ox+11,27,'#e3ffff',2)
        }
        for(const s of [-1,1]){
          const x=ox+eyeShift+(side?6:7)*s,y=29;
          const col=split&&s===-1?'#126fe4':iris;
          if(expression===5){
            path([x-2*s,27,x+2*s,30,x-2*s,32],black,2);
            rect(x-1,33,3,3,'#76dffa');dot(x,33,cream);
          }else if(expression===3||expression===6){
            path([x-3,y+2,x-2,y,x+1,y,x+3,y+2],black,2)
          }else{
            oval(x,29,3,4,'#fff9f4');rect(x-2,26,5,7,black);rect(x-1,29,4,4,col);
            rect(x-1,27,3,4,black);rect(x-3,25,7,2,black);
            rect(x-2,26,2,2,'#ffffff');rect(x+1,31,2,1,mix(col,cream,.72));
            if(!short)rect(x+s*4,24,2,2,black);
          }
          if(expression!==5)rect(x+2*s-2,34,4,2,cheek);
          line(x-2*s,is(8,13,18)?24:23,x+2*s,22,border,2);
        }
        const mouth=ox+eyeShift;
        if(expression===5){oval(mouth,37,1,2,lip);dot(mouth,38,'#ff989c')}
        else if(expression===6||is(1,4,8,14,19)){
          box(mouth-3,35,6,4,lip);rect(mouth-1,37,3,2,'#ff8390')
        }else{
          rect(mouth-2,36,4,2,lip);rect(mouth-3,35,2,2,lip);rect(mouth+1,35,2,2,lip)
        }
        // Layered fringe. A centre part and a swept fringe have different silhouettes.
        const comb=ox+(is(1,2,10,13)?5:split?0:-3);
        both(left=>{
          const center=left?comb:52-comb,outer=left?ox-17:52-ox-17;
          const base=left?hair:right,edge=mix(base,black,.5);
          const light=left?fringe:mix(base,cream,.47);
          poly([outer,19,outer+6,12,center,12,center+1,20,center-3,19,center-7,24,center-8,20,outer+6,26,outer+3,33,outer,29],edge);
          poly([outer-1,19,outer+4,12,center,11,center,17,center-5,22,center-5,17,outer+4,26,outer+2,30,outer-1,27],base);
          if(left||!side)glint(outer+3,14,light);
          if(!short&&!is(0,4,9,12))rect(outer,33,2,4,sun)
        });
        if(id===17){
          // Thin rectangular frames leave the eyes visible.
          for(const edge of [-1,1]){
            const x=mouth+edge*(side?6:7);
            path([x-5,24,x-5,32,x-3,34,x+3,34,x+5,32,x+5,24,x-5,24],black,2);
            rect(x-4,25,3,1,cream)
          }
          rect(mouth-2,26,5,2,black)
        }
      }else{
        // Back view keeps a directional hairline and scarf clear.
        oval(25,26,17,15,hair);
        if(split)poly([26,10,40,16,43,23,42,33,36,40,26,42],right);
        glint(13,15,fringe);
        for(let i=0;i<5;i++){
          let x=10+i*7;
          poly([x-1,28,x+4,38,x+2,42,x-1,40],i<3?shade:mix(right,black,.35))
        }
        if(night)star(27,30,6,sun)
      }
      // Signature accessories stay readable at board scale.
      if(is(4,8,15)){
        both(()=>{
          box(4,23,7,11,black);box(5,24,5,9,alt);rect(6,26,3,5,border)
        })
      }
      if(id===0)whaleHood(night,!back,side?3:0);
      if(id===1){
        if(!back){
          path([8,22,16,16,26,14],fringe,2);
          line(10,18,14,21,alt,2);line(12,16,16,19,alt,2)
        }
      }
      if(id===2&&!back){
        oval(36,12,7,7,border);oval(36,12,6,6,alt);oval(34,10,5,5,hair);
        star(32,12,3,pale);star(12,17,3,alt)
      }
      if(id===3&&!back){gem(13,15,3,alt);rect(7,8,3,2,cream)}
      if(is(4,8)&&!back)goggles(ox,alt);
      if(id===5){
        both(()=>{line(6,28,3,13,border,3);line(6,28,3,13,alt);oval(4,12,2,2,alt);box(3,22,6,11,border);rect(5,24,3,7,alt)});
        if(!back)gem(36,15,4,alt)
      }
      if(id===6&&!back){flower(38,15,'#ff8fab');rect(41,20,2,6,sun)}
      if(id===7){
        oval(26,5,15,4,border);oval(26,5,14,3,sun);oval(26,5,11,1,alt);
        if(!back)gem(36,18,3,alt)
      }
      if(id===8){poly([19,7,22,1,24,5,28,0,31,7],alt);rect(24,4,3,2,pale)}
      if(id===9){both(()=>{gem(9,18,4,alt)});if(!back)rect(17,10,14,2,'#d3faff')}
      if(id===10&&!back){
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          line(37,14,37+Math.round(Math.cos(a)*6),14+Math.round(Math.sin(a)*6),alt,2)
        }
        oval(37,14,3,3,pale);oval(37,14,1,1,'#fc8235')
      }
      if(id===11&&!back){
        box(32,11,12,9,border,2);box(33,12,10,7,'#dbfff1',2);
        rect(35,14,2,3,black);rect(39,14,2,3,black)
      }
      if(id===12){star(11,17,6,'#a7fbff');star(40,16,6,'#ffe3ff')}
      if(id===13&&!back){
        poly([35,8,39,11,29,16,31,17,18,23,27,15,24,14],alt);
        rect(39,31,2,4,alt)
      }
      if(id===14&&!back){rect(8,17,4,3,'#ff7a49');rect(39,17,4,3,'#ff7a49')}
      if(id===15){
        box(9,5,34,13,border,3);
        const colors=['#12cbe3','#477ef0','#af63f6','#fc467d','#f9bf33'];
        for(let i=0;i<5;i++)poly([10+i*6,7,16+i*6,7,19+i*6,16,13+i*6,16],colors[i]);
        if(!back){box(11+d,15,34,6,black,2);rect(13+d,16,30,3,'#357ac0')}
      }
      if(id===16){
        for(let i=0;i<4;i++)curls(11+i*9,12+(i%3?0:3),6,hair);
        flower(11,13,alt,5);star(39,16,3,cream)
      }
      if(id===17)poly([35,15,34,9,42,5,41,11],alt);
      if(id===18){
        path([10,17,25,10,38,14],alt,2);gem(36,15,5,alt);
        box(5,26,4,7,black);rect(6,27,2,5,alt)
      }
      if(id===19){
        oval(24,10,19,7,border);oval(24,9,18,6,alt);rect(25,2,4,4,alt);
        rect(13,6,9,2,mix(alt,cream,.57));star(36,11,5,sun);
        line(40,24,45,8,black,4);line(40,24,45,8,sun,2);
        oval(45,8,2,4,'#2adad4');rect(44,8,3,2,cream)
      }
      if(night){
        star(id===16?39:11,19,4,sun);rect(36,18,2,2,cream)
      }
    });
    return result
  }
  function head(id,dir,pose,skin){
    const expression=[3,5,6].includes(pose)?pose:0;
    const key=[id,dir,expression,skin].join('/');
    if(!heads.has(key))heads.set(key,buildHead(id,dir,expression,skin));
    return heads.get(key)
  }
  // Paint the miniature face separately so each single-pixel highlight is deliberate.
  function miniHead(id,dir,skin){
    const key=[id,dir,skin].join('/');
    if(!miniHeads.has(key)){
      const h=surface(26,24,()=>c.drawImage(head(id,dir,0,skin),0,0,26,24));
      miniHeads.set(key,stroke(h,black))
    }
    return miniHeads.get(key)
  }
  function heroSprite(id,facing=0,pose=0,skin=0){
    const key=[id,facing,pose,skin].join('/');
    if(sprites.has(key))return sprites.get(key);
    let sprite;
    if(facing===3)sprite=flip(heroSprite(id,1,pose,skin));
    else{
      const p=colors(id,skin),coat=p.coat,lining=p.lining,side=facing===1,back=facing===2;
      const a=pose===1?1:0,b=pose===2?1:0,kick=pose===4,up=pose===6,panic=pose===5;
      const scarf=skin?sun:id===1?'#ff263b':p.alt;
      sprite=surface(26,30,()=>{
        // Boots and short, squared movement silhouettes.
        for(const dir of [-1,1]){
          const lift=dir===1?b:a;
          const x=13+dir*(4+lift),y=26-(dir===1?a:b)*2;
          if(dir===1&&kick&&!back){
            path([15,25,18,24,22,22],black,6);line(15,25,19,23,coat,3);
            box(20,20,5,6,black);rect(21,21,2,3,lining)
          }else{
            box(x-3,y-1,6,4,black);rect(x-2,y,4,2,coat);rect(x-1,y+1,3,1,lining)
          }
        }
        box(6,19,14,8,black,2);box(7,19,12,7,coat,2);
        const z=side?16:13;
        if(!back){
          rect(z-2,20,4,6,lining);rect(z-1,22,2,2,scarf);
          rect(z-5,25,9,1,p.border);rect(z-1,25,2,1,sun)
        }else{rect(11,22,4,3,scarf);dot(12,23,cream)}
        for(const sign of [-1,1]){
          const swing=sign===1?a:b;
          const x=13+sign*(7+swing+(up||panic?2:0)),y=up?16:panic?19:22-swing;
          line(13+sign*5,22,x,y,black,5);line(13+sign*5,22,x,y,coat,3);
          box(x-2,y-1,5,5,black);box(x-1,y,3,3,p.skin)
        }
        const y=a+b-(up?1:0);
        blit(miniHead(id,facing,skin),0,y);
        if(!back){
          const u=side?17:13;
          const darkEye='#301a32';
          if(id===0){
            const wh=side?15:13;
            for(const dx of [-1,1]){
              const x=wh+dx*(side?4:6);
              box(x-1,4+y,3,3,darkEye);dot(x-1,5+y,'#fff');dot(x,4+y,darkEye);
              rect(x-1,7+y,2,1,'#ffabb8')
            }
            rect(wh-1,7+y,2,1,black);
            rect(8,3+y,3,1,'#98e4ff');dot(7,4+y,cream)
          }
          box(u-4,15+y,8,5,p.skin);
          for(const s of [-1,1]){
            const x=side?(s===1?19:13):(s===1?16:9);
            const wide=side&&s===1?2:3;
            const base=id===5?'#ade6ed':p.skin;
            rect(x-1,y+12,wide,1,base);
            rect(x-2,y+13,wide+1,4,base);
            if(!side||s!==1)rect(x+2,y+13,1,4,base);
            if(panic){
              rect(x-1,y+14,wide,1,darkEye);dot(x+s,y+13,darkEye);dot(x+s,y+15,darkEye);
              rect(x,y+16,1,2,'#54c8ff')
            }else if(up)path([x-1,y+15,x,y+14,x+1,y+14,x+2,y+15],darkEye);
            else if(pose===3)rect(x-1,y+15,3,1,darkEye);
            else{
              rect(x-1,y+13,wide,3,darkEye);
              dot(x-1,y+14,'#ffffff');
              rect(x,y+15,wide-1,1,id===12&&s===-1?'#328bff':p.iris);
              dot(x,y+15,mix(p.iris,cream,.44))
            }
            if(id===17){
              const xx=x-2;
              rect(xx,y+12,5,1,black);rect(xx,y+16,5,1,black);
              rect(xx,y+12,1,5,black);rect(xx+4,y+12,1,5,black)
            }else if(!panic)rect(x+s-1,y+17,2,1,p.cheek)
          }
          const smile=[1,4,8,14,19].includes(id);
          rect(u-1,y+18,2,1,p.lip);
          if(panic||up||smile){
            rect(u-1,y+18,2,2,p.lip);rect(u-1,y+19,2,1,'#ff9394')
          }
        }
        rect(9,21+y,8,1,scarf);
        if([0,1,2,14].includes(id)||skin){
          rect(8,21+y,10,2,scarf);rect(9,21+y,5,1,mix(scarf,cream,.4));
          const x=back?15:8;
          path([x,22+y,x-2,24,side?2:x-3,24-a],scarf,2)
        }
        if(kick){
          const x=back?6:side?19:16;
          line(13,25,x+2,24,black,5);line(13,25,x+2,24,coat,3);
          box(x,21,7,6,black);box(x+1,22,5,4,lining);
          rect(x+1,24,5,1,coat);rect(x+2,22,3,1,cream)
        }
        if(up||panic)for(const s of [-1,1]){
          const x=13+10*s,y=up?15:18;
          box(x-2,y-2,5,5,black);box(x-1,y-1,3,3,p.skin)
        }
      })
    }
    sprites.set(key,sprite);
    return sprite
  }
  function heroPortrait(id,skin=0){
    const key=id*2+Number(skin);
    if(portraits.has(key))return portraits.get(key);
    const p=colors(id,skin),scarf=skin?sun:p.alt;
    const portrait=surface(56,56,()=>{
      // The portrait and sprite deliberately share a single face drawing.
      poly([8,56,10,49,22,43,34,43,46,49,48,56],black);
      poly([10,56,12,50,21,46,34,46,44,50,46,56],p.coat);
      poly([20,47,28,49,36,47,32,56,24,56],p.lining);
      path([13,53,17,50,20,51],p.fringe,2);path([36,51,39,50,43,53],p.fringe,2);
      blit(stroke(head(id,0,0,skin),black),2,1);
      if([0,1,2,14].includes(id)||skin){
        box(17,44,22,8,black,2);box(18,45,20,6,scarf,2);
        rect(20,46,11,2,mix(scarf,cream,.4));
        poly([20,48,23,50,17,56,12,56],scarf)
      }else{
        path([20,46,28,50,35,46],p.lining,3);gem(28,51,3,scarf)
      }
    });
    portraits.set(key,portrait);return portrait
  }
  return {heroSprite,heroPortrait}
})();

// Talents piggyback on placing, dodging, breaking crates, rescuing and using items.
const talents=[
  ['深度推理','踏入爆炸范围，预判连爆并指向最近的安全格。'],
  ['气泡护盾','护盾多持续 1 秒。救人时双方获得 2.4 秒保护。'],
  ['月影穿行','可以穿过自己放的炸弹，随时折返。'],
  ['千问脉冲','每个方向的水柱都可穿过第一只木箱。'],
  ['极限超频','炸弹仅需 1.65 秒引爆，放下后尽快撤离。'],
  ['自我修复','每炸开 3 只木箱，立即获得 2 秒护盾。'],
  ['协同计算','捡到主动道具时给队友也送一份。单人混战赠送另一种。'],
  ['坚壁阵列','使用护盾时，队友也有 1.5 秒保护。混战中额外抵挡反向。'],
  ['燎原之势','自己的炸弹被其他水柱提前引爆时，射程加 2 格。'],
  ['奔流不息','每次放弹后加速 28%，持续 1.4 秒。'],
  ['上下文缓存','每种主动道具首次使用时保留，下一次才消耗。'],
  ['提示工程','放弹前，标出水柱能击中的木箱和炸弹。'],
  ['双子联动','一弹炸开至少 2 只木箱时，每只必掉道具。'],
  ['反向思考','自带踢鞋，吃到反向道具改为加速 4 秒。'],
  ['轻量化','每次捡取速度鞋提升 2 级，最高 5 级。'],
  ['自动瞄准','飞镖未对准时，自动锁定十字线内最近的炸弹。'],
  ['新星爆发','每放 3 颗炸弹，第 3 颗的水柱延伸 2 格。'],
  ['小步快跑','弹簧可跳过 2 格，落点被挡时退回普通跳距。'],
  ['检索增强','炸箱没有掉落时，补上一件缺少的主动道具。'],
  ['生成重绘','自带拳套。重复的主动道具变为缺少的另一种。']
].map(([name,desc])=>({name,desc}));
