// The outer loop uses local u increasing outwards in both wings. Keep the
// north express lane clear at z=-38.5 and the freight road open at z=38.
const pi=Math.PI
export function campusZone(x,z){
  if(Math.abs(x)>68&&z<-27)return x<0?'A 区显卡库':'B 区显卡库'
  if(z<-27)return '北环快线'
  if(z>27)return '南区货运港'
  return x<0?'西区光刻车间':'东区超算中心'
}

export function campus(k,wings,section){
  const {paint,text,fill,grain,slab,solid,glow,sign,strip,crate,rack,ink,silver,
    concrete,vent,dark,ceiling,vault,posters,nameplate,drawEye,signs}=k
  const cargo=paint(768,256,(c,w,h)=>{
    fill(c,'#272f35',0,0,w,h)
    for(let i=14;i<747;i+=31){
      fill(c,'#46515a',i,9,21,237);fill(c,'#76808b',i,9,3,237)
    }
    fill(c,ink,95,45,580,160)
    drawEye(c,114,68,159,110,'#a0e022')
    text(c,'NVIDIA',289,111,91,'#f5faff',950,363)
    text(c,'FREIGHT    /    NV-502',294,174,27,'#adfc40')
    grain(c,w,h,12)
  })
  const board=(code,label,color)=>paint(768,128,(c,w,h)=>{
    fill(c,ink,0,0,w,h);fill(c,color,0,0,120,h)
    text(c,code,60,69,94,ink,950,101,'center')
    text(c,label,149,67,62,'#f4f8f6',900,589)
    fill(c,color,144,h-9,595,5)
  })
  const dock=board('S','货运港   /   DOCKS','#ffc347')
  const express=board('N','北环   /   EXPRESS','#affd42')
  const west=board('A','西区显卡库    ↑',wings[0].accent)
  const east=board('B','东区显卡库    ↑',wings[1].accent)
  const lobby=board('E','转运口   /   LOBBY','#b0e442')
  const wafer=paint(512,512,(c,w,h)=>{
    fill(c,ink,0,0,w,h)
    c.translate(256,256)
    c.beginPath();c.arc(0,0,226,0,2*pi);c.clip()
    const g=c.createLinearGradient(-205,225,241,-200)
    for(const [n,col] of [[0,'#c9600c'],[.35,'#ffe08c'],[.5,'#e47f42'],[.65,'#ad5143'],[.86,'#ffce57'],[1,'#e13a04']])g.addColorStop(n,col)
    c.fillStyle=g;c.fillRect(-256,-256,512,512)
    for(let i=-8;i<=8;i++)for(let j=-8;j<=8;j++){
      c.strokeStyle='#391406ac';c.lineWidth=2;c.strokeRect(i*32,j*32,32,32)
      fill(c,'#803e3677',i*32+2,j*32+2,24,23)
      fill(c,'#fefdbc95',i*32+10,j*32+4,14,8)
    }
    c.lineWidth=16;c.strokeStyle='#ffbd42';c.stroke()
  })
  function container(x,z,col,lift=0){
    solid(x,z,7.4,2.6,2.75,ink,null,0,lift)
    for(const j of [-1,1]){
      sign(x,lift+1.3,z+j*1.383,7.28,2.45,j<0?pi:0,cargo)
      slab(x,lift+1.3+j*1.21,z,7.44,.17,2.8,col)
      slab(x+j*3.68,lift+1.3,z,.1,2.39,2.79,col)
      slab(x+j*3.74,lift+1.3,z,.05,1.97,2.48,'#aaaaaa',vent,1)
    }
  }
  function pier(x,z,col){
    solid(x,z,1.4,8,1.4,'#ededed',concrete,2)
    slab(x,.99,z,1.46,1.98,1.46,ink)
    glow(x,2.03,z,1.46,.1,1.46,col)
    for(const j of [-1,1])glow(x+j*.71,4.56,z,.06,3.85,.21,col)
    strip(x,.32,z+.74,1.35,.24)
  }
  function bridge(x,z,left,right,col){
    solid(x,z,.7,1.22,7.12,ink,null,0,4.97)
    sign(x-.36,5.56,z,6.82,1.13,-pi/2,left)
    sign(x+.36,5.56,z,6.82,1.13,pi/2,right)
    glow(x,4.93,z,.7,.06,6.88,col)
    for(const j of [-1,1])slab(x,7,z+j*3,.15,2,.15,silver)
  }
  // North transfer rail and the southern overhead cranes.
  for(const n of [-1,1]){
    section(n*2)
    const south=n>0,col=south?'#feb03a':'#9edb23',z=south?38:-38.5
    slab(0,8.1,n*40.5,180,.2,27,'#fff',ceiling,4)
    solid(0,n*54.25,180,8,.5,'#d4dde1',concrete,3.5)
    for(const edge of [53.93,27.56]){
      const w=edge>50?180:120
      slab(0,6.1,n*edge,w,1.02,.18,'#cecece',vent,1.9)
      glow(0,5.55,n*edge,w,.09,.2,col)
    }
    for(const j of [-1,1]){
      slab(0,7.1,z+j*3.34,180,.53,.59,south?'#d8831b':ink)
      glow(0,6.82,z+j*3.34,180,.045,.23,col)
    }
    for(let x=-84;x<=84;x+=12){
      slab(x,7.61,n*40.5,.32,.63,27,silver)
      for(const v of [31,39,49]){
        slab(x,7.16,n*v,1,.22,5.4,ink)
        glow(x,7.02,n*v,.88,.07,5.23,south?'#ffe8bb':'#c8ecff')
      }
      if(x%24===0)sign(x,3.1,n*53.96,8,4,south?pi:0,posters[+(x%48===0)])
    }
    for(const s of [-1,1]){
      for(const u of [12,50])bridge(u*s,z,south?dock:east,south?dock:west,col)
      for(const u of [12,34,50,67])for(const j of [-1,1])pier(s*u,z+j*4.23,col)
      if(south){
        for(const [u,v] of [[8,31],[20,45],[37,31],[58,44],[73,32],[80,48]])container(s*u,v,u%2?'#447e99':'#c47324')
        for(const u of [22,62]){
          container(s*u,38,'#d98518',4.06)
          for(const side of [-1,1]){
            slab(s*u+side*3.31,7.28,38,.62,.78,8.21,'#ffc33c')
            for(const end of [-1,1])slab(s*u+side*3.31,6.88,38+end*1.2,.11,.57,.11,silver)
          }
          strip(s*u,4.07,39.42,7.45,.17)
          slab(s*u,3.94,38,7.45,.16,2.74,ink)
        }
        for(const [u,v,n] of [[6,43,2],[16,34,1],[30,49,2],[40,44,2],[49,29,2],[65,49,2],[84,31,2]])crate(s*u,v,n)
        for(const u of [10,46,72]){
          solid(s*u,49,1.5,3.3,7.4,'#bdbbbb',dark,2)
          glow(s*u,3.38,49,1.58,.12,7.4,col)
        }
      }else{
        for(const [u,v,m] of [[6,32,4],[23,43,5],[32,30,3],[40,47,4],[55,32,4],[63,44,4]])rack(s*u,-v,m)
        for(const [u,v,m] of [[6,48,2],[15,43,1],[22,33,2],[31,48,1],[45,33,2],[51,48,2],[64,31,2]])crate(s*u,-v,m)
        for(const u of [18,46,60]){
          container(s*u,-50,'#729b28')
          sign(s*u,3.69,-53.96,6.63,1.11,0,express)
        }
        sign(s*35,3.62,-27.56,5.35,.89,pi,lobby)
      }
    }
    sign(0,3.1,n*27.57,9,2.25,south?0:pi,nameplate)
  }

  for(const {s,id,accent,card} of wings){
    section(s*3)
    const foundry=s<0
    const dir=s*pi/2
    const color=foundry?'#9d5225':'#185074'
    const turn=board(id,foundry?'显卡库   /   GPU   ▶':'◀   GPU   /   显卡库',accent)
    const plant=board(id,foundry?'光刻车间   /   EUV':'超算中心   /   DGX',accent)
    solid(s*90.25,0,.5,8,108,'#d7dcde',concrete,3.9)
    slab(s*89.93,1.11,0,.15,2.22,108,color)
    glow(s*89.9,2.25,0,.21,.12,108,accent)
    slab(s*75,8.1,0,30,.2,54,'#fff',ceiling,3.5)
    for(let z=-24;z<=24;z+=6){
      slab(s*75,7.52,z,30,.69,.21,silver)
      for(const u of [65,72,80,87]){
        slab(s*u,7,z,4,.23,.98,ink)
        glow(s*u,6.85,z,3.85,.055,.79,foundry?'#ffe5be':'#acf4ff')
      }
    }
    for(const u of [68,77,84]){
      slab(s*u,6.67,0,.74,.56,54,color)
      glow(s*u,6.36,0,.12,.05,54,accent)
    }
    for(const v of [-45,-28,-1,23,44])sign(s*89.8,4.55,v,8.1,4.05,-dir,posters[+foundry])
    sign(s*89.85,4.38,-17.6,8.5,1.42,-dir,turn)
    // Banks of illuminated wafers in the west and stacked compute blades in
    // the east. The cabinet is solid, with shallow surface detail on top.
    function tower(u,z){
      const x=s*u
      solid(x,z,4.55,6.1,4.55,'#c4d6e4',dark,1.65)
      slab(x,3.18,z,4.62,4.08,4.62,ink)
      for(const y of [.87,5.43])glow(x,y,z,4.68,.12,4.68,accent)
      if(!foundry){
        slab(x,3.2,z,4.66,3.75,4.66,'#e1ffff',vent,1)
        for(let m=0;m<7;m++)glow(x,1.58+m*.54,z,4.68,.086,4.68,accent)
      }
      for(const j of [-1,1]){
        for(const d of [-1,1])glow(x+j*2.3,3.17,z+d*2.3,.11,4.09,.11,accent)
        if(foundry){
          sign(x,3.2,z+j*2.32,4,4,j===1?0:pi,wafer)
          sign(x+j*2.32,3.2,z,4,4,j*pi/2,wafer)
        }else{
          sign(x,3.2,z+j*2.36,3.4,.86,j===1?0:pi,nameplate)
          sign(x+j*2.36,3.2,z,3.4,.86,j*pi/2,nameplate)
        }
      }
      slab(x,6.95,z,2.7,1.74,2.7,color)
    }
    for(const [u,z] of foundry?[[69,12],[74,-10],[86,9],[68,-26]]:[[71,10],[67,-10],[86,-11],[72,-27]])tower(u,z)
    for(const [u,z] of [[64,8],[76,23],[85,26],[77,-4],[65,-23],[85,-33]])pier(s*u,z,accent)
    for(const [u,z,n] of [[65,14,2],[77,8,2],[71,-2,3],[84,-2,2],[84,-23,3],[71,-33,3]])rack(s*u,z,n)
    for(const [u,z,n] of [[64,23,2],[72,24,1],[84,15,1],[77,13,2],[87,5,1],[64,-2,1],[70,-14,2],[77,-21,2],[74,-22,1],[83,-28,2],[76,-34,2]])crate(s*u,z,n)
    bridge(s*71,-17.6,s<0?signs[3]:plant,s<0?plant:signs[3],accent)
    for(const v of [26,-25]){
      solid(s*80,v,7.32,1.43,.3,ink,null,0,4.695)
      sign(s*80,5.41,v+.16,7,1.18,0,v<0?card:plant)
      sign(s*80,5.41,v-.16,7,1.18,pi,dock)
      glow(s*80,4.66,v,7.17,.07,.39,accent)
      for(const j of [-1,1])slab(s*80+j*3,7,v,.12,2.41,.12,silver)
    }
    // Outer pedestal backdrop remains open on both flanks and from the rear.
    const x=s*80
    solid(x,-45,13.6,7.86,1.33,'#b0c5c9',dark,2.5)
    sign(x,5.7,-44.3,11.54,2.88,0,nameplate)
    sign(x,3.13,-44.3,7.52,1.26,0,card)
    sign(x,1.43,-44.3,6.77,1.14,0,vault)
    sign(x,3.17,-45.71,10,1.66,pi,plant)
    for(const j of [-1,1]){
      const xx=x+6.35*j
      glow(xx,3.8,-44.21,.22,7.6,.22,accent)
      rack(x+j*4.82,-41.9,2)
      pier(x+j*7.19,-42.54,accent)
    }
    glow(x,4.01,-44.18,12.42,.075,.12,accent)
  }
}

export function campusMarkings(c,wings){
  c.save()
  c.lineJoin='round'
  const stroke=(points,w,color)=>{
    c.beginPath()
    for(const [u,z] of points)c.lineTo(u,z)
    c.lineWidth=w;c.strokeStyle=color;c.stroke()
  }
  function path(points,color,wide=4){
    stroke(points,wide,'#eef0e9aa')
    stroke(points,wide-.22,'#2c363cd9')
    c.setLineDash([.87,.53]);stroke(points,.11,color);c.setLineDash([])
  }
  function arrows(u,z,a,col){
    c.save();c.translate(u,z);c.rotate(a)
    for(let j=-1;j<=1;j++)stroke([[j*.54-.34,-.72],[j*.54+.24,0],[j*.54-.34,.72]],.17,col)
    c.restore()
  }
  c.fillStyle='#1523295c';c.fillRect(-90,-54,180,27)
  c.fillStyle='#71451e42';c.fillRect(-90,27,180,27)
  for(const {s,accent,id} of wings){
    c.save();c.scale(s,1)
    c.fillStyle=s<0?'#89441d52':'#14527654';c.fillRect(60,-27,30,54)
    for(const z of [3,19])path([[58,z],[80,z]],accent,3)
    for(const u of [26,42])path([[u,26],[u,38]],'#ffbf4d',3)
    path([[41,-26],[41,-38.5]],'#b0f546',3)
    path([[80,-17.6],[80,38]],accent)
    path([[52,-17.6],[80,-17.6],[80,-38.5]],accent)
    for(const u of [26,48,70,80]){
      stroke([[u-5.3,45],[u-5.3,51],[u+5.3,51],[u+5.3,45]],.16,'#ffc76b')
      stroke([[u-5.3,-43],[u-5.3,-51],[u+5.3,-51],[u+5.3,-43]],.12,'#ceddb0')
    }
    c.setLineDash([.43,.28])
    stroke([[88,51],[88,-51]],.31,'#ffd57b')
    c.setLineDash([])
    for(const u of [55,63,73,77])arrows(u,-17.6,0,accent)
    for(const z of [-21,-28,-35,-10,0,10,26])arrows(80,z,-pi/2,accent)
    c.save();c.translate(80,-40);c.scale(s,1)
    c.beginPath();c.arc(0,0,3.22,0,2*pi);c.fillStyle='#172127';c.fill()
    c.setLineDash([.19,.13]);c.strokeStyle=accent;c.lineWidth=.28;c.stroke()
    c.fillStyle=accent;c.textAlign='center';c.font='900 2.2px Arial';c.fillText(id,0,2.59)
    c.restore()
    c.restore()
  }
  for(const [z,end,col] of [[-38.5,76,'#b1f74c'],[38,81,'#ffc437']]){
    path([[-end,z],[end,z]],col,5.54)
    for(const s of [-1,1]){
      stroke([[-end,z+2.11*s],[end,z+2.11*s]],.14,col)
      for(let x=-72;x<=72;x+=12)arrows(x,z+s,s<0?0:pi,col)
    }
  }
  c.restore()
}
