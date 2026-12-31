function crate(v){
  return stroke(surface(24,25,()=>{
    box(2,2,20,22,'#74382b');rect(2,4,20,16,'#9f4b25');
    for(let i=0;i<4;i++){
      let x=3+i*5;rect(x,6,4,13,i%2?'#d37531':'#c86427');rect(x,6,1,13,'#f69c42');
      rect(x+2,8+(v+i)%4,1,4,'#bb5629')
    }
    const brace=(a,b,u,w)=>{
      line(a,b+1,u,w+1,'#813421',5);line(a,b,u,w,'#9f461e',5);line(a,b,u,w,'#f39a3e',3);
      line(a,b-1,u,w-1,'#ffbf60')
    }
    brace(5,7,18,18);brace(5,18,18,7);
    for(const x of [2,19]){
      rect(x,5,3,16,'#db7332');rect(x,6,1,14,'#f49941');rect(x+1,8,1,4,'#f49941')
    }
    rect(2,2,20,4,'#ffb649');rect(3,2,18,1,'#ffe284');rect(2,4,20,2,'#f29136');
    rect(4+v,3,6,1,'#ffcb61');rect(15-v,3,4,1,'#ffe480');rect(5,6,14,1,'#b95b2a');
    rect(2,19,20,3,'#e9822f');rect(2,19,20,1,'#ffb549');rect(3,22,18,1,'#ad5129');
    for(const x of [3,19])for(const y of [4,20]){rect(x,y,2,1,'#863a27');dot(x,y-1,'#ffe492')}
    dot(2,2,'#ffe179');dot(21,2,'#ffe179');
  }),'#693627')
}
function stone(v){
  return stroke(surface(24,25,()=>{
    box(2,3,20,21,'#405276',2);
    box(2,7,20,15,'#697998');rect(4,18,4,4,'#7f90ac');rect(17,17,4,5,'#546688');
    rect(5,21,13,1,'#59688a');
    box(2,2,20,17,'#596688',2);box(2,1,20,16,'#b8c9d6',2);
    box(3,1,18,14,'#dfedf0',2);box(4,3,16,13,'#a0b3ca',2);
    box(4,3,15,12,'#b1c5d7',2);
    path([3,6,3,4,5,2,11,2],'#f1f8ec');
    path([20,6,20,14,18,16,12,16],'#8b9dbd');
    if(v===1){path([15,2,13,5,15,6,13,8],'#7f92ad');rect(14,2,3,1,'#7f92ad');dot(14,7,white)}
    if(v===2||v===4){
      for(let i=0;i<4;i++){
        let x=(v===2?2:13)+i*2,y=2+(i*7)%3;
        box(x,y,4,5-i%3,'#538442');box(x,y-1,4,4-i%3,'#87b539');rect(x+1,y,2,1,'#bde150')
      }
    }
    if(v!==1){
      poly([12,6,16,9,12,13,8,9],'#cde1eb');poly([12,5,16,8,12,12,8,8],'#899fbd');
      poly([12,7,14,8,12,10,10,8],'#a0b7cf');
    }
    rect(5,11,2,1,'#93aac3');dot(7,13,'#a7bdd3');rect(15,14,2,1,'#9fadc4');
  }),'#344664')
}
const boxes=[0,1,2,3].map(crate),rocks=[0,1,2,3,4].map(stone);
