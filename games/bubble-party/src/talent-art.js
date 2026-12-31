// Small effects stay at the edges of the sprite so faces, badges and fuses remain legible.
const drawTalent=(()=>{
  const honey=stroke(surface(8,7,()=>{
    path([1,3,2,1,5,1,6,3,5,5,2,5,1,3],'#ffdb47');rect(2,1,3,1,white)
  }),'#bd692ecd');
  const moon=stroke(surface(11,11,()=>{
    oval(5,5,4,4,gold);
    c.globalCompositeOperation='destination-out';oval(7,3,4,4,white);
    c.globalCompositeOperation='source-over';path([2,4,2,6,4,8],white);spark(7,3,1,'#fff6a3')
  }),'#442a87');
  const bubble=surface(31,33,()=>{
    const edge=[15,1,20,2,26,6,29,12,29,20,26,26,20,30,15,31,10,30,4,26,1,20,1,12,4,6,10,2,15,1];
    path(edge,'#ffec6866',3);path(edge,'#ffb528');
    path([3,10,5,6,8,4],white,2);path([22,29,26,26,28,22],'#fff79e');
    box(7,5,4,3,'#fff9c4');dot(6,10,white)
  });
  const ward=surface(31,32,()=>{
    for(const side of [-1,1]){
      const x=d=>15+side*d;
      for(const plate of [
        [x(4),2,x(10),4,x(14),4,x(14),11],
        [x(14),16,x(13),22,x(10),26,x(4),29]
      ]){
        path(plate,'#136daa',3);path(plate,'#35ffeb',2);path(plate,'#caffff')
      }
      rect(x(14),13,1,2,'#68fff3')
    }
    poly([15,26,19,29,15,32,11,29],'#1773b8');spark(15,29,2,'#71fff4')
  });
  function rush(p,x,y,t){
    const [dx,dy]=dirs[p.dir],a=actors[p.hero].accent;
    for(const side of [-1,1])for(let i=0;i<2;i++){
      const step=(t*4+i*.48+(side+1)*.13)%1;
      const lag=round(step*7+6),len=round(4+4*(1-step));
      const u=x-dx*lag+dy*side*(11+i*3),v=y-dy*lag-dx*side*(4+i*4);
      line(u,v,u-dx*len,v-dy*len,a,2);
      line(u,v,u-dx*round(len*.65),v-dy*round(len*.65),white)
    }
  }
  return function drawTalent(p,x,y,t){
    const now=game.time;
    y-=4;
    let marked=false;
    if(p.shield>0&&p.teamWard>now){
      blit(ward,x-15,y-15);
      for(const s of [-1,1])spark(x+14*s,y+round(Math.sin(t*6)*5)*s,1,white);
      marked=true
    }else if(p.hero===1&&p.shield>0){
      blit(bubble,x-15,y-16);
      const pulse=round(Math.sin(t*6)*2);
      blit(honey,x-16,y-6+pulse);blit(honey,x-13,y-1+pulse);blit(honey,x+8,y+1-pulse);
      spark(x+12,y-8+pulse,2,white);
      marked=true
    }
    if((p.hero===9||p.hero===13)&&p.rushUntil>now){
      rush(p,x,y,t);marked=true
    }
    if(p.hero===2&&game.bombs.get(pos(p))?.owner===p.id){
      blit(moon,x-16,y-14+Math.sin(t*4));
      for(let i=0;i<3;i++){
        const a=t*2.3+i*2.09;
        const u=x+Math.cos(a)*13,v=y+Math.sin(a)*12;
        spark(u,v,1,i===1?'#7e6cff':'#86caff');dot(u,v,white)
      }
      marked=true
    }
    if(!marked&&p.talentUntil>now){
      const age=1-Math.min(1,(p.talentUntil-now)/.7);
      for(let i=0;i<4;i++){
        const u=x+(i%2?1:-1)*(10+5*age),v=y+(i<2?4:-6)-age*7;
        spark(u,v,age<.7?2:1,actors[p.hero].accent);dot(u,v,white)
      }
    }
  }
})();
