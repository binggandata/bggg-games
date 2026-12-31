// Local u runs outwards from the lobby. Both plants share a marked service road,
// but their machinery, cover and industrial finishes are specific to the wing.
export function annex(s,k,gate){
  const {paint,text,fill,grain,slab,solid,glow,sign,quad,strip,crate,rack,ink,silver,concrete,vent,dark,ceiling,vault,posters}=k
  const west=s<0, id=west?'A':'B', angle=s*Math.PI/2
  const accent=west?'#ffaf3b':'#48defa', shade=west?'#9e5827':'#1e688a'
  const enamel=west?'#f4b154':'#78c4dd', panel=west?'#eedaca':'#c5e1ea'
  const unit=west?'WAFER FOUNDRY':'LIQUID COOLING'
  function plate(label,caption,code=id){
    return paint(1024,176,(c,w,h)=>{
      fill(c,ink,0,0,w,h);fill(c,accent,0,0,171,h)
      text(c,code,85,94,144,ink,950,145,'center')
      text(c,label,202,65,78,'#f6f7ec',950,770)
      text(c,caption,205,139,37,accent,800,710)
      for(let j=0;j<4;j++)fill(c,accent,930+j*19,121,10,34)
      grain(c,w,h,8)
    })
  }
  const entry=plate(unit,west?'晶圆铸造厂   /   先在授权厅激活终端':'液冷机房   /   先在授权厅激活终端')
  const back=plate('ACCESS HALL',id+' 区授权厅   /   返回中央大厅','E')
  const card=plate('GPU STORAGE','显卡保管区   /   GEFORCE RTX')
  const transfer=plate(west?'◀  GPU VAULT':'GPU VAULT  ▶',west?'向西进入光刻车间   /   显卡库':'向东进入超算中心   /   显卡库')
  const north=plate('NORTH EXPRESS','北环快线   /   直达两侧显卡库','N')
  const south=plate('FREIGHT DOCKS','南区货运港   /   侧翼通道','S')
  // Three clear, six-metre-wide gates, with inward and outward signage.
  for(const z of [-5.5,6,19]){
    solid(s*21.25,z,.5,3.3,6,'#dddddd',dark,2,4.7)
    slab(s*21.25,5.9,z,1.07,2.41,6.48,ink)
    sign(s*20.69,5.77,z,5.94,1.05,-angle,entry)
    sign(s*21.81,5.77,z,5.94,1.05,angle,back)
    glow(s*21.25,4.65,z,.86,.08,5.78,accent)
    for(const d of [-1,1]){
      slab(s*21.25,2.36,z+d*3.17,1.15,4.72,.34,shade)
      glow(s*21.25,2.4,z+d*2.99,1.06,3.95,.05,accent)
      for(let n=0;n<4;n++)slab(s*21.25,.28+n*.28,z+d*3.17,1.17,.12,.36,ink)
    }
  }
  // Tall enamel walls, long skylight strips and insulated overhead mains.
  slab(s*40.5,8.1,0,39,.2,54,'#ffffff',ceiling,3.5)
  // Exterior walls are cut into separate solids. A painted door alone would
  // leave the ray caster and the navigation mesh blocked.
  function portals(axis,start,end,centres,plaque){
    const out=axis===0
    const normal=out?-angle:axis<0?0:Math.PI
    function wall(low,high,arch=false){
      const mid=(low+high)/2,len=high-low
      const x=out?s*60.25:s*mid,z=out?mid:axis*27.25
      const w=out?.5:len,d=out?len:.5
      solid(x,z,w,arch?3.3:8,d,panel,concrete,3.75,arch?4.7:0)
      if(!arch){
        slab(x,1,z,w+(out?.12:0),2,d+(out?0:.12),shade)
        glow(x,2.01,z,w+(out?.14:0),.11,d+(out?0:.14),accent)
        slab(x,6.18,z,w+(out?.11:0),.65,d+(out?0:.11),'#ccc',vent,2)
        return
      }
      const dx=out?s*.36:0,dz=out?0:axis*.36
      slab(x,5.62,z,w+(out?.17:0),1.88,d+(out?0:.17),ink)
      sign(x-dx,5.57,z-dz,5.61,.98,normal,plaque)
      sign(x+dx,5.57,z+dz,5.61,.98,normal+Math.PI,back)
      glow(x,4.64,z,w,.08,d,accent)
      for(const j of [-1,1]){
        const px=x+(out?0:j*(len/2+.15)),pz=z+(out?j*(len/2+.15):0)
        slab(px,2.4,pz,out?.84:.29,4.8,out?.29:.84,ink)
        glow(px,2.26,pz,out?.90:.13,3.8,out?.13:.90,accent)
      }
    }
    let from=start
    for(const c of centres){
      wall(from,c-3);wall(c-3,c+3,true)
      from=c+3
    }
    wall(from,end)
  }
  portals(0,-27,27,[-17.6,3,19],card)
  portals(-1,21,60,[41],north)
  portals(1,21,60,[26,42],south)
  for(let z=-25;z<=25;z+=5){
    slab(s*40.5,7.5,z,39,.7,.28,'#efefef',dark,2.4)
    slab(s*40.5,7.16,z,39,.1,.54,silver)
    for(let u=24;u<=55;u+=6){
      slab(s*u,7,z,3.99,.26,1,ink)
      glow(s*u,6.85,z,3.73,.045,.77,west?'#fff1dd':'#dbf6ff')
      for(const j of [-1,1])slab(s*(u+j*.69),6.81,z,.05,.045,.86,silver)
    }
  }
  for(const u of [25,35,49,59]){
    for(let j=0;j<3;j++)slab(s*(u+j*.29),6.55,0,.23,.26,54,j===1?enamel:silver)
    for(let z=-26;z<=26;z+=4)slab(s*(u+.29),6.64,z,1,.58,.18,ink)
  }
  function column(u,z){
    solid(s*u,z,1.12,7.93,1.12,'#dddddd',concrete,1.7)
    slab(s*u,.8,z,1.22,1.6,1.22,ink)
    glow(s*u,1.68,z,1.22,.15,1.22,accent)
    slab(s*u,5.88,z,1.16,.78,1.16,shade)
    for(const d of [-1,1])glow(s*u,3.37,z+d*.57,.16,2.41,.04,'#ecfaff')
    strip(s*u,1.34,z+.62,1.17,.24)
  }
  for(const z of [-23,-12,-3,10,24])column(59.33,z)
  for(const [u,z] of [[30,23],[44,22],[56,15.35],[44,12.7],[34,-8],[48,-14.6],[56,-14.6],[37,-21],[27,-16]])column(u,z)
  for(const z of [-8,14])sign(s*59.75,4.19,z,4.24,2.12,-angle,posters[west?0:1])
  // A maintenance gallery divides the inbound and outbound roads.
  for(const [u,z,d] of [[33,5.1,13.4],[46,-7.4,12.6]]){
    const breach=s*u===gate.x
    const start=z-d/2,end=z+d/2,lo=gate.z-gate.d/2,hi=gate.z+gate.d/2
    for(const [a,b] of breach?[[start,lo],[hi,end]]:[[start,end]]){
      const mid=(a+b)/2,len=b-a
      solid(s*u,mid,1.4,5.62,len,panel,concrete,3.1)
      slab(s*u,1,mid,1.49,2,len,'#dedede',dark,2)
      glow(s*u,2.05,mid,1.5,.13,len,accent)
    }
    if(breach){
      solid(gate.x,gate.z,gate.w,5.62-gate.h,gate.d,panel,concrete,3.1,gate.h)
      slab(gate.x,gate.h+.11,gate.z,1.73,.22,gate.d+.64,ink)
      glow(gate.x,gate.h+.11,gate.z,1.75,.07,gate.d+.4,'#ffc13d')
      for(const v of [lo-.16,hi+.16]){
        slab(gate.x,gate.h/2,v,1.71,gate.h,.32,ink)
        for(const y of [.43,1.67,2.91])glow(gate.x,y,v,1.72,.66,.095,'#ffaf29')
      }
    }
    slab(s*u,5.45,z,1.81,.49,d+.27,shade)
    for(const j of [-1,1]){
      if(breach)sign(s*(u+.79*j),4.7,gate.z,5.5,.94,angle*j,entry)
      else sign(s*(u+.79*j),3.57,z,7.5,1.31,angle*j,card)
      for(const n of [-1,1]){
        const v=z+n*(d/2-1)
        slab(s*(u+.78*j),3.17,v,.26,4.3,.65,ink)
        glow(s*(u+.92*j),3.17,v,.03,3.42,.19,accent)
      }
    }
    for(let v=z-d/2;v<z+d/2;v+=1.6)slab(s*u,6.1,v,.075,1.12,.09,silver)
    for(const y of [5.96,6.54])slab(s*u,y,z,.074,.08,d,enamel)
  }
  solid(s*29,-10.65,15,4.85,1,panel,concrete,3.6)
  slab(s*29,1,-10.65,15.05,2.01,1.08,shade)
  glow(s*29,2.04,-10.65,15.05,.07,1.09,accent)
  sign(s*29,3.37,-10.09,8,1.39,0,card)
  sign(s*29,3.37,-11.21,8,1.39,Math.PI,back)
  // Transfer hall. The main vault road now continues beyond the old plinth.
  solid(s*52,-24.9,11.3,6.37,1.15,'#eeeeee',dark,2.6)
  sign(s*52,4.23,-24.25,9.65,1.68,0,transfer)
  sign(s*52,2.48,-24.25,6.8,1.12,0,vault)
  for(const d of [-1,1]){
    glow(s*(52+d*5.38),3.19,-24.23,.14,6.34,.13,accent)
    rack(s*(52+d*4.34),-21.12,2)
  }
  for(const [u,z,w] of [[52,-11,8.6],[40.9,-10.6,9],[51.3,16.7,10.8]]){
    solid(s*u,z,w,1.27,.73,ink,null,0,4.92)
    glow(s*u,4.89,z,w-.32,.065,.43,accent)
    sign(s*u,5.56,z+.39,6.82,1.18,0,card)
    sign(s*u,5.56,z-.39,6.82,1.18,Math.PI,back)
    for(const d of [-1,1])slab(s*(u+d*(w/2-.25)),6.72,z,.14,2.52,.19,silver)
  }
  rack(s*29,-20,west?3:5);rack(s*38,22.55,3)
  // Keep the central entry and the northern service lane separate until
  // the breach. The marked southern road still works without a charge.
  column(22.05,-.15)
  rack(s*27.4,-.15,6);rack(s*37,-.75,west?2:3)
  for(const [u,z,n] of [[23,11,2],[24.56,11,1],[30,18,1],[30,19.56,2],[35,10,2],
      [37,17.95,1],[44.5,18,2],[55.5,11,2],[55.5,9.44,1],[49,-3.6,1],
      [56,-8.1,2],[54.44,-8.1,1],[35,-14,1],[36.56,-14,2],[43,-21,2],[43,-22.56,1],
      [30,-8,1],[31.56,-8,2],[24,-22,2],[25.56,-22,1]])crate(s*u,z,n)
  // Distinct plant equipment. The press faces the entrance; its light comes
  // from the chamber itself. The coolant tanks have faceted jackets and bands.
  function press(u,z,w){
    solid(s*u,z,w,5.85,3.9,'#cdcccc',dark,1.8)
    for(const d of [-1,1]){
      const face=z+2*d
      slab(s*u,2.88,face,w-.45,2.89,.18,ink)
      for(let j=0;j<10;j++){
        const v=s*(u+(j-4.5)*(w-.98)/10)
        glow(v,2.76,face+d*.125,(w-.98)*.082,1.96,.07,'#ff6c21')
        glow(v,2.55,face+d*.168,(w-.98)*.046,1.52,.04,'#ffde76')
      }
      for(const y of [1.79,2.28,2.77,3.26,3.75])slab(s*u,y,face+d*.2,w-.6,.091,.095,ink)
      strip(s*u,1.15,z+2,w-.55,.29)
      slab(s*u,4.92,z+1.985*d,w-.4,.95,.1,shade)
      sign(s*u,4.9,z+2.065*d,w-1.06,(w-1.06)/6,d<0?Math.PI:0,entry)
      slab(s*(u+d*(w/2-.153)),2.99,z,.31,6,4.17,enamel)
      for(const q of [-1,1])glow(s*(u+d*(w/2+.02)),2.86,z+q*1.33,.1,4.16,.1,accent)
    }
    for(const j of [-1,1])slab(s*(u+j*w*.23),6.49,z,.87,1.46,.78,'#ededed',vent,1)
  }
  function tank(u,z){
    const x=s*u
    solid(x,z,2.72,1.05,2.72,ink)
    // Full-height collider is hidden inside the round shell.
    solid(x,z,2.54,5.08,2.54,ink,null,0,1.05)
    for(let i=0;i<14;i++){
      const a=i*Math.PI/7,dx=Math.sin(a),dz=Math.cos(a)
      function wrap(y,h,r,color,lit){
        const w=2*r*Math.tan(Math.PI/14)
        quad(x+dx*r,y,z+dz*r,[dz*w,0,-dx*w],[0,-h,0],color,null,lit)
      }
      wrap(3.49,5.11,1.54,i%2?'#11678b':'#195971',true)
      for(const y of [1.16,2.2,4.9,5.95]){
        wrap(y,.32,1.61,silver,true)
        wrap(y,.08,1.62,accent,false)
      }
      if(i%2===0){
        wrap(3.55,2.34,1.55,'#54e6fe',false)
        for(let j=0;j<5;j++)wrap(2.54+j*.16,.042,1.57,'#1885ae',true)
      }
    }
    slab(x,6.12,z,2.9,.29,2.9,'#a6bcc3')
    slab(x,6.53,z,.85,.72,.85,'#a1afc4',vent,1)
  }
  if(west){
    press(47,9,6.3);press(32,-23.9,5.2);press(51,22.5,6.6)
    rack(s*56,-1.7,2)
    for(const z of [12,17.95]){
      slab(s*42,6.25,z,32,.64,.71,enamel)
      strip(s*42,6.3,z+.37,32,.27)
      slab(s*42,5.9,z,32,.14,1.01,ink)
    }
    for(const u of [31,48]){
      slab(s*u,5.48,14.98,1.97,.62,6.93,shade)
      for(const d of [-1,1])slab(s*(u+d*.53),4.59,15,.06,1.81,.06,ink)
      slab(s*u,3.76,15,1.56,.25,.66,enamel)
      strip(s*u,3.78,15.34,1.47,.17)
    }
  }else{
    for(const [u,z] of [[46,9],[50,9],[49,22],[53,22],[32,-23.9],[56,-1.7],[24,-14.4]])tank(u,z)
    for(const z of [9,22,-23.9]){
      for(const q of [-1,1])slab(s*41,6.41,z+.21*q,37,.3,.32,q>0?'#b9d3e2':'#1a769f')
      for(let u=23;u<59;u+=2.4)slab(s*u,6.39,z,.09,.34,.83,silver)
    }
  }
  return {accent,s,card,id,zone:(u,z)=>z<-14&&u>38?id+' 区转运口':u<33?id+' 区物流廊':
    z>16?id+' 区装卸台':west?'晶圆铸造厂':'液冷机房'}
}

export function markings(c,{s,accent,id}){
  c.save()
  c.scale(s,1)
  c.fillStyle=s<0?'#4f372935':'#1b456638'
  c.fillRect(21,-27,39,54)
  c.lineJoin='round'
  const road=(points,width,color)=>{
    c.beginPath()
    for(const [u,z] of points)c.lineTo(u,z)
    c.strokeStyle=color;c.lineWidth=width;c.stroke()
  }
  const route=[[16.8,6],[27,6],[27,15],[40,15],[40,3],[52,3],[52,-17.6]]
  const service=[[18,-5.5],[41,-5.5],[41,-17.55],[49.5,-17.55]]
  // Painted threshold stays behind after the blast.
  road([[30,6],[36,6]],4.65,'#444a4b')
  for(const u of [31.27,34.73]){
    road([[u,3.76],[u,8.24]],.51,'#192225')
    for(let z=3.83;z<8.1;z+=.44)road([[u-.23,z],[u+.23,z+.22]],.19,'#ffb028')
  }
  for(const path of [route,service,[[18,19],[27,19],[27,15]]]){
    road(path,3.53,'#edf1ee99');road(path,3.33,'#333e46d6')
    c.setLineDash([.75,.49]);road(path,.1,accent);c.setLineDash([])
  }
  for(const [u,z,a] of [[20,6,0],[27,11,1.57],[34,15,0],[40,9,-1.57],[45,3,0],[52,-4,-1.57],[52,-13,-1.57],[25,-5.5,Math.PI],[37,-5.5,Math.PI]]){
    c.save();c.translate(u,z);c.rotate(a)
    for(let j=0;j<3;j++)road([[j*.45-.56,-.7],[j*.45-.18,0],[j*.45-.56,.7]],.18,accent)
    c.restore()
  }
  for(const [u,z] of [[52,-19],[40,15],[27,6]]){
    c.save();c.translate(u,z);c.scale(s,1)
    c.fillStyle=accent;c.textAlign='center';c.font='bold 2px Arial'
    c.fillText(id,2.72,1.03)
    c.restore()
  }
  for(const z of [-25.6,25.6]){
    c.setLineDash([.35,.45])
    road([[22,z],[58,z]],.42,'#ffd260')
    c.setLineDash([])
  }
  c.restore()
}
