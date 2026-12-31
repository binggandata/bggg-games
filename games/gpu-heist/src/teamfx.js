import * as T from 'three'

const TAU=2*Math.PI, sides=[-1,1]
const clamp=x=>Math.max(0,Math.min(1,x))

function stamp(size,paint){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=size
  const ctx=canvas.getContext('2d')
  ctx.scale(size/256,size/256)
  paint(ctx)
  const tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}

// Each panel wraps around a flank. Keep the centre, face and weapon clear.
function shieldFilm(c){
  const path=(points,color,width)=>{
    c.beginPath()
    for(const [x,y] of points)c.lineTo(x,y)
    c.closePath()
    if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke()}
    else{c.fillStyle=color;c.fill()}
  }
  const hull=[[7,38],[32,11],[224,11],[249,38],[235,213],[189,244],[67,244],[21,213]]
  path(hull,'#08bf9a4d')
  c.save();c.clip()
  for(let row=0;row<9;row++)for(let col=0;col<8;col++){
    const x=col*36+row%2*18,y=row*31.18
    path([[x,y-20],[x+17,y-10],[x+17,y+10],[x,y+20],[x-17,y+10],[x-17,y-10]],'#8effee82',1.4)
  }
  c.restore()
  path(hull,'#20ffd5da',7)
  path(hull,'#c7fffaee',2)
  const crest=[[128,74],[172,90],[165,140],[150,156],[128,171],[106,156],[91,140],[84,90]]
  path(crest,'#087c71cc')
  path(crest,'#d6fff6',5)
  path([[128,90],[156,100],[151,134],[128,154],[105,134],[100,100]],'#54ffce')
  for(const x of [27,217]){
    c.fillStyle='#bdfff2'
    for(let i=0;i<3;i++)c.fillRect(x,56+i*14,12,7)
  }
}

function waveFilm(c){
  const grad=c.createRadialGradient(128,128,82,128,128,128)
  for(const [pos,color] of [[0,'#843aff00'],[.7,'#9149ff77'],[.91,'#c679ffff'],[.95,'#ffe9ff'],[1,'#9450ff00']]){
    grad.addColorStop(pos,color)
  }
  c.fillStyle=grad;c.fillRect(0,0,256,256)
  for(const [r,w,color] of [[103,1.3,'#ddaaffcc'],[111,3.6,'#e1afff']]){
    c.beginPath();c.arc(128,128,r,0,TAU)
    c.strokeStyle=color;c.lineWidth=w;c.stroke()
    c.setLineDash([8,3])
  }
}

function cross(){
  const shape=new T.Shape()
  shape.moveTo(-1,3)
  for(const [x,y] of [[1,3],[1,1],[3,1],[3,-1],[1,-1],[1,-3],[-1,-3],[-1,-1],[-3,-1],[-3,1],[-1,1]])shape.lineTo(x,y)
  const geo=new T.ExtrudeGeometry(shape,{depth:.45,bevelThickness:.2,bevelSize:.32,bevelSegments:1})
  const pos=geo.attributes.position
  const colors=new Float32Array(pos.count*3)
  const trim=new T.Color(0x03bcfc),top=new T.Color(0xcaffff)
  for(let i=0;i<pos.count;i++)(pos.getZ(i)>.5?top:trim).toArray(colors,3*i)
  geo.setAttribute('color',new T.BufferAttribute(colors,3))
  return geo.scale(.047,.047,.047)
}

export function createTeamFX(scene){
  const group=new T.Group(), pose=new T.Object3D(), muzzle=new T.Vector3()
  group.name='Squad skills'
  scene.add(group)

  // Each kind of geometry is submitted at most once for the entire team.
  // Depth testing remains enabled against the architecture and character bodies.
  function pool(name,geometry,count,options){
    const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false,...options})
    mat.forceSinglePass=true
    const mesh=new T.InstancedMesh(geometry,mat,count)
    mesh.name=name
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.raycast=()=>{}
    group.add(mesh)
    return mesh
  }
  const wave=pool('Shockwave',new T.RingGeometry(.64,1,128).rotateX(-Math.PI/2),1,{map:stamp(512,waveFilm),side:T.DoubleSide})
  const halo=pool('Stun',new T.TorusGeometry(.42,.019,6,40).rotateX(Math.PI/2),11,{color:0xbb72ff})
  const stars=pool('Stun sparks',new T.OctahedronGeometry(.075),33,{color:0xf5d7ff})
  const plus=pool('Recovery',cross(),18,{vertexColors:true})
  const panels=pool('Shield',new T.CylinderGeometry(.68,.56,1.18,16,1,true,-.89,1.78),18,{
    map:stamp(256,shieldFilm),side:T.DoubleSide
  })
  const glow=pool('Ignition',new T.PlaneGeometry(1,1),27,{map:stamp(64,c=>{
    const g=c.createRadialGradient(128,128,0,128,128,128)
    g.addColorStop(0,'#fff5a4');g.addColorStop(.21,'#ffb221f0')
    g.addColorStop(.44,'#ff550393');g.addColorStop(1,'#ff5f0200')
    c.fillStyle=g;c.fillRect(0,0,256,256)
  }),blending:T.AdditiveBlending})
  const embers=pool('Embers',new T.OctahedronGeometry(1),108,{color:0xffb627})
  const victims=[]
  let id=-1,at=0,cx=0,cz=0

  function put(mesh,x,y,z,w,h=w,d=w){
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  function reset(){
    id=-1
    group.visible=false
    victims.length=0
    for(const m of group.children){m.visible=false;m.count=0}
  }
  function cast(g){
    reset()
    const skill=g.agent.id
    if(skill!==3&&skill!==6&&skill!==7&&skill!==8)return
    id=skill;at=g.t;cx=g.p.x;cz=g.p.z
    if(id===3)for(const b of g.bots){
      if(!b.hacked&&b.hp>0&&b.stun>0&&Math.hypot(b.x-cx,b.z-cz)<=11)victims.push(b)
    }
    update(g)
  }
  function pulse(age){
    if(age<1.05){
      const radius=11*(1-(1-Math.min(1,age/.86))**2)
      pose.rotation.set(0,age*.65,0)
      put(wave,cx,.03,cz,radius,1,radius)
      wave.material.opacity=clamp((1.05-age)/.29)
    }
    for(const b of victims){
      if(!b.hp||b.stun<=0)continue
      const size=(b.boss?1.8:1)*clamp(b.stun*5),spin=age*4.7+b.i
      const y=(b.boss?3.59:2.04)+.03*Math.sin(spin)
      pose.rotation.set(.17,spin,0,'YXZ')
      put(halo,b.x,y,b.z,size)
      for(let i=0;i<3;i++){
        const a=spin+i*TAU/3,r=.42*size
        pose.rotation.set(0,a,0)
        put(stars,b.x+r*Math.cos(a),y+.06*Math.sin(a+spin),b.z+r*Math.sin(a),size,size*1.4,size)
      }
    }
  }
  function restore(g,a,age){
    const c=Math.cos(g.p.yaw),s=Math.sin(g.p.yaw)
    pose.quaternion.copy(g.cam.quaternion)
    for(const side of sides){
      const t=clamp((age-.06*(a.i%4)-(side>0?.52:0))/1.25)
      if(t<=0||t>=1)continue
      const offset=side*(.43+.085*Math.sin(t*Math.PI))
      put(plus,a.x+c*offset,.28+1.32*t,a.z-s*offset,clamp(Math.min(t,1-t)*5)*(side>0?.73:1))
    }
  }
  function shield(a,age){
    const size=.83+.17*clamp(age*5)+a.bump*.08
    const sway=Math.sin(age*2.4+a.i)
    for(const side of sides){
      pose.rotation.set(0,a.model.root.rotation.y+side*Math.PI/2+.12*sway,0)
      put(panels,a.x,.91+.04*sway,a.z,size)
    }
  }
  function ignite(g,a,age){
    const yaw=a.model.root.rotation.y
    a.model.muzzle.getWorldPosition(muzzle)
    for(let source=-1;source<=1;source++){
      const x=source?a.x+Math.cos(yaw)*source*.36:muzzle.x
      const y=source?1.32:muzzle.y,z=source?a.z-Math.sin(yaw)*source*.36:muzzle.z
      if((x-g.p.x)**2+(z-g.p.z)**2<1.3)continue
      const phase=age*1.78+a.i*.51+source*.31
      pose.quaternion.copy(g.cam.quaternion)
      put(glow,x,y,z,(source?.37:.51)+.06*Math.sin(phase*5)+a.flash*.15)
      for(let i=0;i<4;i++){
        const t=(phase+i*.25+1)%1,angle=i*2.4+phase*1.54
        const r=.03+t*.16,d=.023*(1-t*t)
        pose.rotation.set(.43*Math.cos(angle),0,.36*Math.sin(angle))
        put(embers,x+Math.sin(angle)*r,y-.06+t*.34,z+Math.cos(angle)*r,d,d*3.2,d)
      }
    }
  }
  function update(g){
    if(id<0)return
    if(g.p.active<=0||id!==g.agent.id||g.t<at){reset();return}
    const age=g.t-at
    for(const m of group.children){m.count=0;m.material.opacity=clamp(g.p.active*5)}
    if(id===3)pulse(age)
    else for(const a of g.allies){
      if(!a.hp||(a.x-g.p.x)**2+(a.z-g.p.z)**2<1.65)continue
      if(id===6)restore(g,a,age)
      if(id===7)shield(a,age)
      if(id===8)ignite(g,a,age)
    }
    group.visible=true
    for(const m of group.children){
      m.visible=m.count>0
      if(m.visible)m.instanceMatrix.needsUpdate=true
    }
  }
  reset()
  return {cast,update,reset}
}
