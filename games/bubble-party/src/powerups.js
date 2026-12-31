// All pickup art is drawn on the same pixel grid as the original power-ups.
function extraIcon(draw){return stroke(surface(21,21,draw))}
Object.assign(icons,{
  needle:extraIcon(()=>{
    line(4,17,13,8,'#8cb2d1',2);line(4,16,13,7,white);
    oval(14,6,4,4,'#bc214a');oval(14,5,3,3,'#ff5256');rect(12,4,2,2,white)
  }),
  kick:extraIcon(()=>{
    poly([6,3,14,5,11,11,18,13,19,17,3,17,3,13],'#c53128');
    poly([7,4,12,5,10,12,16,14,5,14],'#ff7642');
    rect(5,3,10,3,'#ffd84e');rect(3,16,16,2,'#fff5ca');rect(5,18,3,1,ink);rect(14,18,2,1,ink);
    line(6,11,10,9,white,2)
  }),
  glove:extraIcon(()=>{
    box(5,4,14,11,'#b92d31',3);box(6,3,12,9,'#fa4d43',2);box(3,9,6,6,'#ff6052',2);
    rect(8,4,4,2,'#ffc194');rect(5,14,10,4,'#ffcb3c');rect(6,14,8,1,'#fff7aa')
  }),
  guard:extraIcon(()=>{
    poly([2,5,10,2,19,5,17,14,10,20,3,14],gold);
    poly([4,6,10,4,17,6,15,13,10,17,5,13],'#5463d8');
    poly([4,6,10,4,10,17,5,13],'#56caff');spark(10,10,4,white)
  }),
  jump:extraIcon(()=>{
    for(let i=0;i<3;i++){line(5,14-i*4,15,11-i*4,'#9246c6',3);line(5,15-i*4,15,12-i*4,'#e784f5',2)}
    box(2,2,17,4,'#ef446d');rect(4,2,13,1,'#ffd289');box(2,15,17,4,'#ffa91c');rect(4,15,13,1,white)
  }),
  dart:extraIcon(()=>{
    for(let j=0;j<4;j++){c.save();c.translate(10,10);c.rotate(Math.PI*j/2);
      poly([-3,-2,1,-9,2,-3,5,-2,1,1],'#5671a5');line(1,-8,-2,-2,'#e2faff',2);c.restore()}
    oval(10,10,3,3,'#f9ac36');oval(10,10,1,1,ink)
  }),
  mount:extraIcon(()=>{
    oval(10,13,8,5,'#fb9324');oval(10,12,8,4,'#ffdf3c');oval(13,7,5,5,'#fff447');
    box(16,7,4,3,'#ff903b');rect(14,5,2,3,ink);rect(5,12,6,2,white)
  }),
  curse:extraIcon(()=>{
    oval(10,9,8,7,'#c4b1e9');oval(10,8,7,6,'#fff5e3');box(6,13,9,6,'#f3edfc');
    for(const x of [5,12])box(x,7,4,5,ink);rect(10,12,1,2,ink);for(const x of [8,11])rect(x,16,1,3,ink)
  }),
  pearl:extraIcon(()=>{
    oval(10,10,8,8,'#a66cd6');oval(10,9,7,7,'#f19fef');oval(9,8,6,5,'#bdefff');oval(8,7,4,3,'#fefffd');spark(14,13,2,white)
  }),
  soccer:extraIcon(()=>{
    oval(10,10,9,9,'#c3d8eb');oval(9,9,8,8,white);
    for(const [x,y] of [[10,10],[3,8],[17,8],[10,2],[5,16],[15,16]]){
      line(x,y,10,10,'#8098b4');poly([x-2,y-1,x,y-2,x+3,y-1,x+2,y+2,x-1,y+2],ink)
    }
  }),
  wifi:surface(19,19,()=>{
    path([2,7,5,4,13,4,16,7],ink,2);path([5,10,7,8,11,8,13,10],ink,2);box(7,12,5,4,ink)
  }),
  crown:extraIcon(()=>{
    poly([2,5,7,10,10,3,14,10,19,5,17,17,4,17],'#eba231');
    poly([3,6,7,10,10,4,14,10,18,6,16,14,5,14],'#ffe338');
    rect(5,15,11,1,white);box(9,9,3,4,'#ff444c')
  })
});
const loot=Object.keys(gearNames);
const treasures=Object.fromEntries(loot.map(key=>[key,surface(22,22,()=>{
  oval(11,11,10,10,key==='curse'?'#b48be0cd':'#fff7b087');oval(11,11,8,8,'#fff6a1db');
  c.drawImage(icons[key],3,3,16,16);
  if(key==='bomb'){
    box(10,10,12,12,'#0c433d',3);box(11,11,10,10,'#00ac64',2);
    rect(12,12,8,1,'#52f4b5');rect(15,12,2,8,white);rect(12,15,8,2,white)
  }
})]));
