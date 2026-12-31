// Pixel drawing primitives and the interface sprites. Coordinates are in source pixels.
const $=s=>document.querySelector(s), $$=s=>Array.from(document.querySelectorAll(s));
const ink='#392133', dark='#472434',white='#fffbe0',gold='#ffcf39';
const round=Math.round, floor=Math.floor, abs=Math.abs;
function rng(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
let c;
function surface(w,h,draw){
  const el=document.createElement('canvas');el.width=w;el.height=h;
  const prev=c;c=el.getContext('2d');c.imageSmoothingEnabled=false;
  if(draw)draw(w,h);c=prev;return el;
}
function paint(el,s,scale=4){
  el.width=s.width*scale;el.height=s.height*scale;
  const ctx=el.getContext('2d');ctx.imageSmoothingEnabled=false;
  ctx.drawImage(s,0,0,el.width,el.height);
}
function blit(s,x,y){c.drawImage(s,round(x),round(y))}
function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h))}
function dot(x,y,color){rect(x,y,1,1,color)}
function box(x,y,w,h,color,r=1){
  rect(x+r,y,w-r*2,h,color);rect(x,y+r,w,h-r*2,color);
  if(r>1)rect(x+1,y+1,w-2,h-2,color)
}
function oval(x,y,rx,ry,color){
  for(let i=-ry;i<=ry;i++){
    const dx=floor((rx+.48)*Math.sqrt(1-i*i/((ry+.4)**2)));
    rect(x-dx,y+i,dx*2+1,1,color);
  }
}
function line(x,y,X,Y,color,w=1){
  const n=Math.max(1,abs(X-x),abs(Y-y)),d=floor(w/2);
  for(let i=0;i<=n;i++)rect(x+(X-x)*i/n-d,y+(Y-y)*i/n-d,w,w,color);
}
function path(points,color,w=1){
  for(let i=2;i<points.length;i+=2)line(points[i-2],points[i-1],points[i],points[i+1],color,w)
}
function poly(a,color){
  const ys=a.filter((v,i)=>i%2);
  for(let y=Math.min(...ys);y<Math.max(...ys);y++){
    let xs=[];
    for(let i=0,j=a.length-2;i<a.length;j=i,i+=2){
      if((a[i+1]<=y)!=(a[j+1]<=y))xs.push(round(a[i]+(a[j]-a[i])*(y-a[i+1])/(a[j+1]-a[i+1])))
    }
    xs.sort((a,b)=>a-b);
    for(let i=0;i<xs.length;i+=2)rect(xs[i],y,xs[i+1]-xs[i],1,color);
  }
}
function tint(s,color){
  return surface(s.width,s.height,(w,h)=>{blit(s,0,0);c.globalCompositeOperation='source-in';rect(0,0,w,h,color)})
}
function stroke(s,col=ink,r=1){
  let mask=tint(s,col);
  return surface(s.width,s.height,()=>{
    for(let i=-r;i<=r;i++)for(let j=-r;j<=r;j++)if(i*i+j*j<=(r+.36)**2)blit(mask,i,j);
    blit(s,0,0)
  })
}
function flip(s){return surface(s.width,s.height,w=>{c.translate(w,0);c.scale(-1,1);blit(s,0,0)})}
function spark(x,y,n,col){rect(x-n,y,2*n+1,1,col);rect(x,y-n,1,2*n+1,col);if(n>2)rect(x-1,y-1,3,3,col)}
const glyph={
  '0':'0eee0/e00ee/e00ee/e0e0e/ee00e/ee00e/0eee0',
  '1':'00ee0/0eee0/00ee0/00ee0/00ee0/00ee0/0eeee',
  '2':'eeee0/000ee/000ee/0eee0/ee000/ee000/eeeee',
  '3':'eeee0/000ee/000ee/0eee0/000ee/000ee/eeee0',
  '4':'e00ee/e00ee/e00ee/eeeee/000ee/000ee/000ee',
  '5':'eeeee/ee000/ee000/eeee0/000ee/000ee/eeee0',
  '6':'0eeee/ee000/ee000/eeee0/ee0ee/ee0ee/0eee0',
  '7':'eeeee/000ee/000ee/00ee0/00ee0/0ee00/0ee00',
  '8':'0eee0/ee0ee/ee0ee/0eee0/ee0ee/ee0ee/0eee0',
  '9':'0eee0/ee0ee/ee0ee/0eeee/000ee/000ee/eeee0',
  ':':'00/ee/ee/00/ee/ee/00',
  'P':'eeee0/ee0ee/ee0ee/eeee0/ee000/ee000/ee000',
  'C':'0eeee/ee000/ee000/ee000/ee000/ee000/0eeee',
  'U':'ee0ee/ee0ee/ee0ee/ee0ee/ee0ee/ee0ee/0eee0',
  'x':'00000/00000/e000e/0e0e0/00e00/0e0e0/e000e'
}
function pixelText(str,color,spacing=1){
  const chars=[...str].map(k=>glyph[k].split('/'));
  return surface(chars.reduce((w,a)=>w+a[0].length+spacing,-spacing),7,()=>{
    let x=0;
    for(const rows of chars){
      rows.forEach((row,i)=>[...row].forEach((v,j)=>{if(v==='e')dot(x+j,i,color)}));
      x+=rows[0].length+spacing;
    }
  })
}
function bombIcon(){
  return stroke(surface(21,21,()=>{
    path([11,6,12,3,15,3,17,4], '#cb8745',2);
    rect(10,4,4,4,'#49415a');rect(10,4,3,1,'#aaa4ab');
    oval(9,12,7,7,'#262139');oval(8,11,6,6,'#423d5d');oval(8,10,5,4,'#525575');
    path([4,11,5,9,7,8],'#acb9d9',2);rect(5,9,2,2,'#fff');rect(12,15,2,1,'#887086');
    box(15,2,4,4,'#ff6116');spark(17,3,2,'#ffae14');spark(17,3,1,'#fff38b')
  }))
}
function heart(empty=false){
  return stroke(surface(11,10,()=>{
    const base=empty?'#cba988':'#cc2348',top=empty?'#e6caa3':'#ff4548';
    box(1,1,4,4,base);box(6,1,4,4,base);
    for(let i=0;i<5;i++)rect(1+i,4+i,9-i*2,1,base);
    box(1,1,4,4,top);box(6,1,4,4,top);
    rect(2,3,7,2,top);rect(3,5,4,1,top);dot(4,6,top);
    if(!empty){rect(2,2,2,1,'#fff2de');dot(2,3,'#ffb78c')}
  }),empty?'#976c58':'#59243a')
}
const icons={
 bomb:bombIcon(),heart:heart(),empty:heart(true),
 fire:stroke(surface(21,21,()=>{
   poly([2,14,3,7,6,10,9,6,9,1,14,5,15,9,17,7,19,13,17,17,14,19,7,19,4,17],'#ed3e22');
   poly([4,13,6,11,7,12,11,6,14,12,16,10,17,15,14,19,7,19],'#ff9616');
   poly([7,16,9,13,10,14,12,10,14,16,12,19,9,19],'#fff151');rect(10,16,2,3,white)
 }), '#642239'),
 boot:stroke(surface(21,21,()=>{
   poly([7,4,17,4,14,13,18,14,19,18,3,18,3,14],'#1f69cb');
   poly([8,6,15,6,13,12,9,14,5,14],'#38caff');
   box(7,4,11,3,'#ffd940');rect(8,4,8,1,white);
   rect(3,16,16,2,'#ffe768');rect(4,16,14,1,white);
   path([14,13,17,13,18,14],'#89e7ff',2);
   path([13,9,15,9],white);path([12,11,14,11],white);
   poly([1,7,6,8,10,10,8,14,3,13,5,12,2,11,4,10],'#efffff');rect(4,12,4,1,'#9ce5fc')
 })),
 sound:surface(17,17,()=>{
   rect(1,6,4,6,ink);poly([3,6,9,1,9,17,3,12],ink);
   path([11,6,12,8,11,11],ink,2);path([14,4,16,7,16,10,14,13],ink,2)
 }),
 mute:surface(17,17,()=>{
   rect(1,6,4,6,ink);poly([3,6,9,1,9,17,3,12],ink);line(11,6,16,11,'#be323a',2);line(16,6,11,11,'#be323a',2)
 }),
 pause:surface(17,17,()=>{box(2,2,5,13,ink);box(10,2,5,13,ink)}),
 help:surface(17,17,()=>{path([4,6,4,4,6,2,11,2,13,4,13,7,9,9,9,10],ink,3);rect(7,13,4,3,ink)}),
 close:surface(13,13,()=>{line(2,2,10,10,ink,3);line(2,10,10,2,ink,3)}),
 arrow:stroke(surface(13,13,()=>poly([4,2,6,2,11,7,6,12,4,12],'#ffdf54'))),
 play:stroke(surface(15,15,()=>{poly([3,1,5,1,13,7,13,9,5,14,3,14],'#fffef0')}),ink,2),
 reset:surface(15,15,()=>{path([12,11,10,13,5,13,2,10,2,5,5,2,10,2,13,5],ink,3);poly([7,7,15,0,15,8],ink)}),
 clock:stroke(surface(19,19,()=>{
   box(6,1,7,3,'#ff614b');rect(8,3,3,2,'#c27b50');line(14,5,16,4,'#ffcd69',2);
   oval(9,10,7,7,'#f78a38');oval(9,10,6,6,'#ffda61');oval(9,10,5,5,'#fff6da');
   path([9,7,9,11,12,11],ink,2)
 })),
 swords:stroke(surface(19,19,()=>{
   for(let i=0;i<2;i++){
     c.save();if(i){c.translate(19,0);c.scale(-1,1)}
     line(4,15,10,9,'#95422c',2);
     poly([6,10,14,2,17,2,17,5,9,13],'#8d9ec1');line(7,10,15,2,'#fffee8');line(8,10,16,2,'#cfefff');
     line(5,10,9,14,ink,4);line(5,10,9,14,gold,2);box(2,14,3,3,gold);c.restore()
   }
 }))
};
// Hand-lettered title. Several layers give the lettering a bright face and a deep extrusion.
function logo(){
  const letters=[
    [[5,3,5,16,2,22],[2,8,2,12],[8,7,6,10],[6,17,9,21],[14,2,10,10],[13,6,23,6],[16,7,16,22],[16,12,22,12],[16,18,23,18]],
    [[2,4,8,4,8,10,3,10,3,15,8,15,7,22,4,22],[13,2,14,4],[22,2,21,4],[12,7,23,7,23,15,12,15,12,7],[13,11,23,11],[18,7,18,23],[11,19,24,19]],
    [[2,4,23,4],[7,2,7,6],[18,2,18,6],[3,9,10,9,10,19,3,19,3,9],[3,14,10,14],[12,22,14,18,14,9,23,9,23,22,20,22],[14,13,22,13],[14,17,22,17]],
    [[13,1,10,4],[7,12,7,5,21,5,21,10,18,10],[12,8,15,9],[7,13,23,13,22,22,19,22],[3,17,3,21,17,21,17,17],[10,16,10,21]]
  ];
  const title=surface(164,45,()=>{
    letters.forEach((paths,i)=>{
      const tile=surface(28,28,()=>{
        paths.forEach((p,j)=>{
          const thin=[[1,2,3],[1,2,4],[5,6],[2]][i].includes(j);
          path(p,white,thin?2:3)
        });
        c.globalCompositeOperation='source-atop';
        rect(0,0,28,28,i<2?'#ffdd39':'#fffbe9');
        rect(0,15,28,13,i<2?'#ffb422':'#9cf5fc');
        rect(0,21,28,7,i<2?'#ff8c1c':'#49cce9');
        rect(0,0,28,5,i<2?'#fff583':'#fff');
      });
      const offset=[10,6,8,5][i];
      for(let y=0;y<28;y++)c.drawImage(tile,0,y,28,1,37+i*29+floor((25-y)/7),offset+y,28,1);
    })
  });
  const edge=stroke(title,ink,2);
  return surface(164,45,()=>{
    blit(tint(stroke(edge,ink),'#261b32'),0,3);blit(stroke(edge,ink),0,1);
    const shadow=tint(title,'#9c4123');
    const blue=tint(title,'#20769e');
    c.drawImage(shadow,0,0,94,45,0,1,94,45);
    c.drawImage(blue,94,0,70,45,94,1,70,45);
    blit(title,0,0);
    c.save();c.translate(37,2);c.scale(-1,1);c.drawImage(icons.bomb,0,0,38,40);c.restore();
    const star=stroke(surface(15,15,()=>{spark(7,7,6,'#ff8e16');spark(7,7,4,gold);spark(7,7,2,'#fff9bb')}));
    blit(star,-1,0);blit(star,149,24);
    spark(32,6,3,white);spark(157,8,2,white);
  });
}
