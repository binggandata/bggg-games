// The coast is cached. Water glints, birds and the little sailboat move separately.
let backdrop, waves=[], seaW,seaH;
function fade(y,h,start,end){
  const g=c.createLinearGradient(0,y,0,y+h);
  g.addColorStop(0,start);g.addColorStop(1,end);rect(0,y,seaW,h,g)
}
function cloud(x,y,size){
  const col=['#b2ebfa','#e4fbff','#fffef5'];
  for(let i=0;i<3;i++){
    const f=col[i];
    for(const [dx,r] of [[-29,7],[-21,10],[-9,14],[3,19],[16,13],[26,8],[34,4]]){
      let n=round(size*r),ox=x+round(size*dx);
      oval(ox,y-floor(n*.42)-i*2,n,n,f)
    }
    box(x-round(39*size),y-i*3,round(80*size),5,f,2)
  }
}
function palm(x,y,s,angle){
  const leafColors=['#104e4b','#11755b','#109857','#45bc4e','#92dc49','#ddf55b'];
  function limb(t,n,f){
    let pt=[];
    for(let i=0;i<=n;i++){
      const a=i/n;const [dx,dy]=f(a);pt.push([round(t[0]+dx*s),round(t[1]+dy*s)])
    }
    return pt
  }
  const trunk=limb([x,y],36,a=>[angle*(28*a-8*a*a),-62*a]);
  for(let part=0;part<2;part++)trunk.forEach(([px,py],i)=>{
    let r=Math.max(1,round((7-i/11)*s));if(!part)oval(px,py,r+1,r+1,'#744133');
    else{
      oval(px,py,r,r,i%5===0?'#9e5031':'#c96d32');rect(px-r*.5,py,r,2*s,'#e89640');
      if(i%5===3)rect(px-r*.25,py+1,r,2*s,'#ffbd59')
    }
  });
  let last=trunk[36],leaves=[
    [-35,-31,8], [20,-39,6], [-51,-11,10],[48,-13,10],
    [37,17,12],[-49,25,15],[15,32,12],[-21,31,12]
  ];
  leaves.forEach(([dx,dy,depth],j)=>{
    const arc=limb(last,42,a=>[dx*a,dy*a-(j<2?22:66)*a*(1-a)]);
    for(let layer=0;layer<3;layer++){
      arc.forEach(([px,py],k)=>{
        let a=k/42;
        let len=round((3+depth*Math.sin(a*Math.PI)-a*4)*s);
        if((k===14||k===26||k===34)&&s>.6)len=round(len*.36);
        const tilt=Math.sign(dx)*floor(len*.52);
        const light=j===6||j===4||j===1;
        if(!layer)line(px,py,px+tilt,py+len,leafColors[0],Math.ceil(4*s));
        if(layer===1)line(px,py,px+tilt,py+len,leafColors[light?2:1],Math.ceil(s*2));
        if(layer===2){
          line(px,py,px+tilt*.8,py+floor(len*.72),leafColors[light?3:2],Math.ceil(s*1.5));
          line(px,py,px+tilt*.5,py+floor(len*.36),leafColors[light?4:3],Math.ceil(s*1.5));
          if(k<32)rect(px,py,Math.ceil(2*s),Math.ceil(1.6*s),leafColors[light?5:4])
        }
      })
    }
  });
  for(const [u,v] of [[-7,3],[5,2],[0,8]]){
    let r=round(s*5);oval(last[0]+u*s,last[1]+v*s,r+1,r+1,'#633439');oval(last[0]+u*s,last[1]+v*s,r,r,'#a3532b');
    oval(last[0]+u*s-1,last[1]+v*s-1,round(r*.57),round(r*.62),'#cb742e')
  }
}
function starfish(x,y){
  for(const [a,b] of [[-5,-4],[2,-6],[6,0],[2,5],[-5,4]]){
    line(x,y,x+a,y+b,'#da613d',3);line(x,y-1,x+a,y+b-1,'#ff8347',2);
    dot(x+a*.7,y+b*.7-1,'#ffcb73')
  }
  oval(x,y-1,3,2,'#ff924f');dot(x+1,y-2,'#ffe899');dot(x-1,y,'#ffe899')
}
function island(x,y,n){
  oval(x,y+1,n+4,3,'#7fefec');oval(x,y,n,3,'#ffe79e');rect(x-n+4,y-3,n*2-8,3,'#c98e59');
  for(let i=-n+9;i<n-4;i+=5){
    const a=floor(Math.sin(i)*3)+6;
    oval(x+i,y-5,a,round(a*.7),'#218d71');oval(x+i,y-7,a-1,round(a*.6),'#4abc5c');rect(x+i-2,y-7-round(a*.6),4,1,'#a5df52')
  }
}
function makeSea(){
  const w=seaW=round(innerWidth/Math.max(.8,parseFloat(getComputedStyle(document.documentElement).fontSize)));
  const h=seaH=round(innerHeight*w/innerWidth),edge=round(h*.24);
  const r=rng(888),margin=Math.max(24,(w-523)/2),s=Math.min(1.35,.6+margin*.004);
  backdrop=surface(w,h,()=>{
    fade(0,edge+8,'#47b9fa','#a4efff');
    for(let x=-60;x<w+70;x+=52){
      cloud(x,edge-3-r()*12,.52+r()*.66)
    }
    cloud(w*.22,36,1.2);cloud(w*.71,46,.9);cloud(w*.86,32,.8);
    cloud(7,48,.81);cloud(w-7,56,1.18);
    fade(edge,h-edge,'#159fdf','#5cf5db');rect(0,edge,w,2,'#f6ffff');
    for(let j=0;j<h*1.1;j++){
      const x=r()*w,y=edge+r()**2*(h-edge);
      rect(x,y,2+r()*17,1+r()*1.1,r()<.55?'#0e8fd51e':'#92fff652')
    }
    for(let j=0;j<2;j++){
      c.save();if(j){c.translate(w,0);c.scale(-1,1)}
      const x=round(margin*(j?.54:.36)),y=edge+(j?15:9);
      island(x,y,round(26*s));palm(x-4,y-7,.29*s,-1);palm(x+8,y-6,.2*s,1);
      for(let i=0;i<5;i++)rect(x+r()*44-23,y+r()*6+3,r()*12+3,1,'#92fff5');
      c.restore()
    }
    // Surf and warm shallow sand along the bottom of the viewport.
    const shore=x=>{
      let v=x/w;
      return round(h*(.66+.32*Math.sin(Math.PI*v)+.033*Math.cos(24*v)+.009*Math.sin(x/8))+.9*Math.sin(x/2))
    };
    for(let x=0;x<w;x++){
      let y=shore(x);
      rect(x,y-23,1,h,'#79f8da77');rect(x,y-13,1,h,'#abf9dfbb');rect(x,y-8,1,h,'#f4ffea');
      rect(x,y-3,1,h,'#ffc56f');rect(x,y,1,h,'#ffda88');rect(x,y+7,1,h,'#ffe79b')
    }
    for(let j=0;j<w;j++){
      let x=floor(r()*w),y=shore(x)+r()*h*.35+1;
      rect(x,y,r()*3+1,r()+.6,r()>.5?'#fff2b4':'#f8c26a');
      if(r()>.64)rect(x,shore(x)-8-r()*12,r()*4+1,1,'#f7ffed')
    }
    for(let j=0;j<2;j++){
      c.save();if(j){c.translate(w,0);c.scale(-1,1)}
      let z=margin*.56;
      starfish(z,h*.79+(j?15:0));starfish(margin+27,h-13);
      const x=round(z*1.2),y=round(h*.87);
      oval(x,y,5,2,'#e9a961');oval(x,y-2,4,3,'#ffa88b');rect(x-2,y-5,5,2,white);
      for(let t=-1;t<2;t++)line(x+t,y,x+t*3,y-4,'#ffecd5');
      palm(-8,h*.92+(j?12:0),s*1.2,1);
      // Foreground beach plants.
      for(let i=0;i<margin+30;i+=14){
        const sy=h-round(42*Math.max(0,1-i/(margin+25)));
        oval(i,sy+22,20,20,'#17735b');oval(i,sy+22,19,18,'#18965a');
        for(let k=0;k<7;k++){
          let xx=i+r()*28-14,yy=sy+r()*15;
          oval(xx,yy,6,8,'#108553');oval(xx,yy-2,5,6,'#5fc743');oval(xx,yy-4,4,3,'#bade4e');
        }
        if(i%42===0){
          for(let k=0;k<5;k++)oval(i+4*Math.sin(1.257*k),sy+12+4*Math.cos(1.257*k),3,3,'#fa5552');
          oval(i,sy+12,2,2,gold)
        }
      }
      c.restore()
    }
  });
  const sea=$('#sea');sea.width=w;sea.height=h;
  waves=Array.from({length:floor(w*.32)},()=>[r()*w,edge+3+r()*(h*.425-4),1+r()*5,r()*44])
}
function drawSea(t){
  c=$('#sea').getContext('2d');c.imageSmoothingEnabled=false;blit(backdrop,0,0);
  for(const [x,y,n,s] of waves){
    const a=Math.sin(t*2.3+s*6);
    if(a>.45){
      rect(x+Math.sin(t+s)*3,y,n*a,1,'#b8fffa');if(a>.96&&n>4)spark(x,y,2,'#fffdea')
    }
  }
  const w=seaW,h=seaH,m=Math.max(24,(w-523)/2);
  for(const [x,y] of [[m*.72,h*.12],[m*.52,h*.1],[w-m*.5,h*.11],[w-m*.78,h*.16]]){
    const xx=round(x+Math.sin(t*.39+y)*7),yy=round(y+Math.sin(t*.72+x)*2);
    const k=round(Math.sin(3*t+y)*1.4);
    path([xx-4,yy-k,xx-2,yy-1,xx,yy+1,xx+2,yy-1,xx+4,yy-k],'#3878ac',1)
  }
  const x=round(m*.43+Math.sin(t*.24)*7),y=round(h*.45+Math.sin(t*2));
  c.save();c.translate(x,y);
  oval(0,3,17,2,'#1687c3');rect(-18,2,13,1,'#d4fff1');rect(7,3,12,1,'#a1fff8');
  poly([-14,-3,14,-3,9,3,-8,3],'#963c30');rect(-12,-2,24,2,'#fda33a');rect(-14,-4,28,2,'#fff3c7');
  rect(0,-30,2,26,'#b66638');poly([-1,-27,-1,-6,-13,-6],'#fffdf0');poly([3,-24,12,-7,3,-7],'#fffde5');
  poly([3,-24,12,-7,8,-7],'#ffa746');poly([0,-31,0,-26,-9,-29],'#ff4e3b');c.restore()
}
