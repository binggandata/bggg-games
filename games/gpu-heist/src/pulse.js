import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=T.Vector3, UP=new V(0,1,0), OUT=new V(0,0,1)
const STEP=1/48, G=16.25, RANGE=21.92, RADIUS=6, TAU=Math.PI*2
export {RADIUS as pulseRadius}
const clamp=x=>Math.min(1,Math.max(0,x))
const random=(lo,hi)=>lo+(hi-lo)*Math.random()
function mesh(parent,geo,mat){
  const m=new T.Mesh(geo,mat);parent.add(m);return m
}
function simple(color,opts={}){
  return new T.MeshBasicMaterial({color,fog:false,...opts})
}
function ring(parent,r,color,opacity=1){
  return mesh(parent,new T.RingGeometry(r,1,64),
    simple(color,{side:T.DoubleSide,transparent:true,depthWrite:false,opacity}))
}

// A ceramic pulse cell with an illuminated core and six separate steel ribs.
// Batch the rigid parts by material once, including the recessed end caps.
function cell(parent){
  const group=new T.Group();parent.add(group)
  const steel=new T.MeshStandardMaterial({color:0x282936,roughness:.44,metalness:.34})
  const amber=new T.MeshStandardMaterial({color:0xff6008,emissive:0xbc3200,emissiveIntensity:.58,roughness:.39})
  const silver=new T.MeshStandardMaterial({color:0xcbd2dc,roughness:.32,metalness:.26})
  const hot=simple(0xffeeae)
  const parts=new Map([[steel,[]],[amber,[]],[silver,[]],[hot,[]]])
  function band(material,y,r,h){
    parts.get(material).push(new T.CylinderGeometry(r,r,h,12).translate(0,y,0))
  }
  band(steel,0,.105,.21)
  band(hot,0,.107,.039)
  for(const s of [-1,1]){
    band(amber,s*.092,.126,.113)
    band(steel,s*.15,.118,.034)
    band(steel,s*.122,.128,.022)
    band(silver,s*.143,.127,.009)
    band(silver,s*.042,.127,.009)
    band(hot,s*.165,.092,.009)
    band(steel,s*.171,.077,.01)
    band(amber,s*.178,.048,.012)
    band(hot,s*.186,.025,.006)
  }
  band(steel,.202,.042,.032)
  band(hot,.224,.032,.012)
  parts.get(silver).push(new T.TorusGeometry(.046,.008,6,18).translate(.052,.252,.012))
  for(let i=0;i<6;i++){
    const a=TAU*i/6
    parts.get(steel).push(new T.BoxGeometry(.031,.273,.025).translate(0,0,.12).rotateY(a))
    parts.get(hot).push(new T.BoxGeometry(.013,.053,.007).translate(0,0,.134).rotateY(a))
    for(const s of [-1,1]){
      parts.get(silver).push(new T.CylinderGeometry(.009,.009,.01,6)
        .rotateX(Math.PI/2).translate(0,s*.091,.133).rotateY(a))
      for(let j=-1;j<=1;j++){
        parts.get(steel).push(new T.BoxGeometry(.011,.024,.006)
          .rotateZ(-.44).translate(.019*j,s*.078,.123).rotateY(a+Math.PI/6))
      }
    }
  }
  for(const [mat,geos] of parts){
    mesh(group,mergeGeometries(geos),mat)
    for(const geo of geos)geo.dispose()
  }
  return group
}

function clouds(dust){
  const c=document.createElement('canvas')
  c.width=c.height=128
  const x=c.getContext('2d')
  const count=dust?56:1
  for(let i=0;i<count;i++){
    const a=i*2.4,r=dust?Math.sqrt(i/count)*36:0
    const px=64+Math.cos(a)*r,py=64+Math.sin(a)*r,size=dust?random(13,28):64
    const gradient=x.createRadialGradient(px,py,0,px,py,size)
    gradient.addColorStop(0,dust?'#ffffff50':'#ffffffff')
    gradient.addColorStop(.45,dust?'#ffffff2d':'#ffffff4e')
    gradient.addColorStop(1,'#ffffff00')
    x.fillStyle=gradient;x.fillRect(0,0,128,128)
  }
  return new T.CanvasTexture(c)
}
function sprite(parent,map,color,glow=true){
  const m=new T.Sprite(new T.SpriteMaterial({map,color,fog:false,depthWrite:false,
    blending:glow?T.AdditiveBlending:T.NormalBlending}))
  parent.add(m);return m
}
function instances(parent,geometry,material,n){
  const batch=new T.InstancedMesh(geometry,material,n)
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.frustumCulled=false
  parent.add(batch)
  return batch
}

// All smoke sprites, sparks and shock fronts are shared across throws.
function shock(parent,glow,light){
  const root=new T.Group();parent.add(root);root.visible=false
  const core=sprite(root,glow,0xffbc42)
  core.renderOrder=3
  const shell=mesh(root,new T.SphereGeometry(1,28,18),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,
    uniforms:{strength:{value:0}},
    vertexShader:`
      varying float rim;
      void main(){
        vec4 pos=modelViewMatrix*vec4(position,1.);
        rim=1.-abs(dot(normalize(normalMatrix*normal),normalize(pos.xyz)));
        gl_Position=projectionMatrix*pos;
      }`,
    fragmentShader:`
      uniform float strength; varying float rim;
      void main(){
        gl_FragColor=vec4(1.,.53,.18,(.035+pow(max(0.,rim),3.))*strength);
      }`
  }))
  const waves=[ring(root,.935,0xff8018),ring(root,.971,0xffed8c)]
  const smokeTex=clouds(true)
  const smoke=Array.from({length:13},()=>({
    m:sprite(root,smokeTex,0x5f5147,false),speed:new V()
  }))
  const flecks=instances(root,new T.OctahedronGeometry(1),simple(0xffffff),64)
  const sparks=Array.from({length:64},(_,i)=>{
    flecks.setColorAt(i,new T.Color(i%3?0xffb02d:0xfff7cf))
    return {speed:new V()}
  })
  const tr=new T.Object3D(),dir=new V()
  let age=0
  function scatter(v,n,speed){
    v.set(random(-1,1),random(-1,1),random(-1,1))
    if(v.dot(n)<0)v.reflect(n)
    v.normalize().multiplyScalar(speed)
  }
  function burst(pos,normal){
    root.position.copy(pos)
    root.visible=true;age=0
    for(const w of waves)w.quaternion.setFromUnitVectors(OUT,normal)
    for(const p of sparks){
      scatter(p.speed,normal,random(5,17))
      p.life=random(.23,.69)
    }
    for(const p of smoke){
      scatter(p.speed,normal,random(.6,2.65))
      p.m.material.rotation=random(0,TAU)
      p.life=random(.74,1.4)
    }
    light.position.copy(pos).addScaledVector(normal,.4)
    update(0)
  }
  function update(dt){
    if(!root.visible)return
    const t=age+=dt
    if(t>1.42){root.visible=false;light.intensity=0;return}
    const flash=clamp(1-t/.3)
    light.intensity=89*flash*flash
    core.scale.setScalar(4+8*(1-flash))
    core.material.opacity=flash
    shell.visible=t<.44
    shell.scale.setScalar(.14+(RADIUS-.14)*(1-(1-clamp(t/.44))**2))
    shell.material.uniforms.strength.value=clamp(1-t/.44)
    for(let i=0;i<waves.length;i++){
      const k=clamp((t-.055*i)/.47)
      waves[i].scale.setScalar(.23+(RADIUS-.23)*(1-(1-k)**2))
      waves[i].material.opacity=clamp((1-k)*2)
      waves[i].visible=k>0&&k<1
    }
    for(const p of smoke){
      const k=clamp(t/p.life)
      p.m.visible=k<1
      p.m.position.copy(p.speed).multiplyScalar(1-(1-k)**3)
      p.m.position.y+=1.55*k
      p.m.material.opacity=Math.min(1,t*12)*(1-k)**2*.72
      p.m.material.rotation+=.25*dt
      p.m.scale.setScalar(1.05+2.55*k)
    }
    flecks.visible=t<.7
    if(!flecks.visible)return
    for(let i=0;i<sparks.length;i++){
      const p=sparks[i],k=clamp(t/p.life)
      tr.position.copy(p.speed).multiplyScalar(t*(1-.55*t))
      tr.position.y-=5.7*t*t
      dir.copy(p.speed).multiplyScalar(1-1.1*t);dir.y-=11.4*t
      tr.quaternion.setFromUnitVectors(UP,dir.normalize())
      tr.scale.set(.023,.25,.023).multiplyScalar(1-k*k)
      tr.updateMatrix();flecks.setMatrixAt(i,tr.matrix)
    }
    flecks.instanceMatrix.needsUpdate=true
  }
  function reset(){root.visible=false;light.intensity=0}
  return {burst,update,root,reset}
}

// Intersect a moving point's path with the upright guard volumes. These are
// deliberately separate from the level mesh so allies never block a throw.
function guardHit(a,dir,b,max){
  const x=a.x-b.x,z=a.z-b.z,y=a.y-(b.y||0)
  const radius=b.boss?1.03:.43,height=b.boss?3.56:1.95
  const h=dir.x*dir.x+dir.z*dir.z,d=x*dir.x+z*dir.z
  const c=x*x+z*z-radius*radius
  let lo=0,hi=max
  if(h<1e-9){
    if(c>0)return Infinity
  }else{
    const disc=d*d-h*c
    if(disc<0)return Infinity
    const root=Math.sqrt(disc)
    lo=Math.max(lo,(-d-root)/h);hi=Math.min(hi,(-d+root)/h)
  }
  if(Math.abs(dir.y)<1e-9){
    if(y<0||y>height)return Infinity
  }else{
    const base=-y/dir.y,top=(height-y)/dir.y
    lo=Math.max(lo,Math.min(base,top));hi=Math.min(hi,Math.max(base,top))
  }
  return lo<=hi?lo:Infinity
}

export function createPulse(scene){
  const root=new T.Group(),preview=new T.Group(),target=new T.Group()
  root.name='Pulse'
  scene.add(root);root.add(preview);preview.add(target)
  const model=cell(root),glow=clouds(false)
  const halo=sprite(model,glow,0xff860e)
  halo.scale.setScalar(.94)
  const light=new T.PointLight(0xff8425,0,9,1.5);root.add(light)
  const fx=shock(root,glow,light)
  const blasts=[fx]
  const stroke=new T.CylinderGeometry(1,1,1,8)
  const dashes=instances(preview,stroke,simple(0xff6400),128)
  const inlay=instances(preview,stroke,simple(0xfff3aa,{depthTest:false,depthWrite:false,transparent:true}),128)
  inlay.renderOrder=2
  ring(target,.86,0xff6b00)
  const inner=ring(target,.85,0xfff2a5)
  inner.scale.setScalar(.74)
  const ripple=ring(target,.961,0xffae28)
  const beacon=sprite(target,glow,0xff9a17)
  beacon.scale.setScalar(1.4)
  const pin=mesh(target,new T.ConeGeometry(.26,.5,4),simple(0xff6a00))
  pin.rotation.x=-Math.PI/2
  const cap=mesh(target,new T.ConeGeometry(.22,.29,4),simple(0xfff0b6))
  cap.rotation.x=-Math.PI/2
  const tail=instances(root,new T.SphereGeometry(1,6,4),simple(0xffb63b),8)
  const tr=new T.Object3D()
  const origin=new V(),eye=new V(),velocity=new V(),flight=new V(),right=new V()
  const a=new V(),b=new V(),dir=new V(),normal=new V(),axis=new V()
  const nodes=Array.from({length:146},()=>new V())
  let aiming=false,flying=false,age=0,index=0,end=0,instant=false

  // Both preview and flight use the same piecewise parabolic path. The first
  // short segment checks the offset from the eye to the visible launch point.
  function hit(g,start,stop){
    dir.subVectors(stop,start)
    const len=dir.length()
    if(len<1e-8)return false
    dir.multiplyScalar(1/len)
    let distance=g.phys.ray(start,dir,len+1e-5),actor=false
    for(const bot of g.bots){
      if(bot.hp<=0)continue
      const d=guardHit(start,dir,bot,distance)
      if(d<distance){distance=d;actor=true}
    }
    if(distance>len)return false
    stop.copy(start).addScaledVector(dir,Math.max(0,distance-.012))
    normal.copy(dir).negate()
    if(!actor){
      // Probe each incident axis from the free side of the surface to orient
      // the impact circle against floors, ceilings and vertical barriers.
      for(const key of ['y','x','z']){
        if(Math.abs(dir[key])<1e-6)continue
        axis.set(0,0,0);axis[key]=Math.sign(dir[key])
        if(g.phys.ray(stop,axis,.025)<.025){normal.copy(axis).negate();break}
      }
    }
    return true
  }

  function path(g,forecast){
    const yaw=g.p.yaw,pitch=g.p.pitch+(g.p.kick||0)
    const angle=Math.min(1.48,.23+.86*pitch)
    const cs=Math.cos(yaw),sn=Math.sin(yaw)
    eye.copy(g.cam.position)
    right.set(cs,0,-sn)
    const forward=.52*Math.cos(pitch)+.22*Math.sin(pitch)
    origin.set(-sn*forward,.52*Math.sin(pitch)-.22*Math.cos(pitch),-cs*forward)
      .addScaledVector(right,-.245).add(eye)
    instant=hit(g,eye,origin)
    nodes[0].copy(origin);end=0
    if(instant)return
    // Ease back the speed for high arcs so the projected landing stays in
    // range even when jumping from a platform. Also bound every 3-D sample.
    const reach=Math.sqrt(Math.max(0,RANGE*RANGE-eye.y*eye.y))-.65
    const drop=origin.y+reach*Math.tan(angle)
    const speed=drop>0?Math.min(18.5,reach/Math.sqrt(2*drop/G)/Math.cos(angle)):18.5
    const flat=speed*Math.cos(angle)
    velocity.set(-sn*flat,speed*Math.sin(angle),-cs*flat).addScaledVector(right,flat*.0175)
    for(let i=1;i<nodes.length;i++){
      const p=nodes[i],t=i*STEP
      p.copy(origin).addScaledVector(velocity,t);p.y-=.5*G*t*t
      const capped=p.distanceToSquared(eye)>=RANGE*RANGE
      if(capped)p.sub(eye).setLength(RANGE).add(eye)
      end=i
      if(forecast&&hit(g,nodes[i-1],p))break
      if(capped||p.y<0){
        // Clip the terminal sample too, even on an open test plane.
        if(p.y<0){
          const prev=nodes[i-1]
          p.lerp(prev,-p.y/(prev.y-p.y))
          p.y=0
        }
        if(forecast)normal.copy(UP)
        break
      }
    }
  }

  function guide(g){
    path(g,true)
    const t=g.t||0
    model.visible=!instant
    model.position.copy(origin);model.scale.setScalar(.33)
    model.rotation.set(.47,g.p.yaw+t*.94,.41)
    let count=0
    for(let i=0;i<end;i++){
      a.copy(nodes[i]);b.copy(nodes[i+1])
      dir.subVectors(b,a)
      const len=dir.length()
      if(len<.002)continue
      tr.quaternion.setFromUnitVectors(UP,dir.normalize())
      const radius=.006+.0027*eye.distanceTo(a)
      const segments=i<2?4:i<4?2:1
      for(let j=0;j<segments&&count<128;j++){
        tr.position.lerpVectors(a,b,(j+.5)/segments)
        tr.scale.set(radius,len*.66/segments,radius)
        tr.updateMatrix();dashes.setMatrixAt(count,tr.matrix)
        tr.scale.multiplyScalar(.60)
        tr.updateMatrix();inlay.setMatrixAt(count,tr.matrix)
        count++
      }
    }
    dashes.count=inlay.count=count
    dashes.instanceMatrix.needsUpdate=inlay.instanceMatrix.needsUpdate=true
    target.position.copy(nodes[end]).addScaledVector(normal,.015)
    target.quaternion.setFromUnitVectors(OUT,normal)
    target.scale.setScalar(Math.min(.8,eye.distanceTo(nodes[end])*.095))
    const wave=(t*1.5)%1
    ripple.scale.setScalar(1+wave*.55)
    ripple.material.opacity=1-wave
    pin.position.z=.48+Math.sin(t*6)*.05
    cap.position.z=pin.position.z+.165
  }

  function aim(g){
    if(flying)return false
    aiming=preview.visible=true;guide(g)
    return true
  }
  function cancel(){
    aiming=preview.visible=false
    if(!flying)model.visible=false
  }
  function release(g){
    if(flying)return false
    cancel()
    path(g,false)
    age=index=0
    flying=true
    model.visible=!instant
    model.position.copy(origin);model.scale.setScalar(.33)
    model.rotation.set(.47,g.p.yaw+(g.t||0)*.94,.41)
    return true
  }
  function detonate(g){
    flying=model.visible=tail.visible=false
    fx.burst(model.position,normal)
    g.detonate(model.position.clone())
  }
  // Reproduce a host-confirmed blast without spending another grenade,
  // invoking g.detonate, or cancelling the local player's aiming preview.
  function explodeAt(position){
    if(!position||![position.x,position.y,position.z].every(Number.isFinite))return
    // Up to three players can detonate in the same snapshot. Only allocate
    // another emitter when two blasts actually overlap in time.
    let emitter=blasts.find(s=>!s.root.visible)
    if(!emitter&&blasts.length<3){
      const flash=light.clone()
      root.add(flash)
      emitter=shock(root,glow,flash)
      blasts.push(emitter)
    }
    if(!emitter)emitter=fx
    emitter.burst(position,UP)
  }
  function tick(g,dt){
    for(const blast of blasts)blast.update(dt)
    if(aiming)guide(g)
    if(!flying)return
    if(instant){detonate(g);return}
    const next=age+dt
    while(age<next&&index<end){
      const time=Math.min(next,(index+1)*STEP)
      flight.lerpVectors(nodes[index],nodes[index+1],clamp(time/STEP-index))
      const struck=hit(g,model.position,flight)
      model.position.copy(flight)
      if(struck){detonate(g);return}
      age=time
      if(time>=(index+1)*STEP)index++
    }
    if(index===end){normal.copy(UP);detonate(g);return}
    model.scale.setScalar(.33+.67*clamp(age/.135))
    model.rotation.x+=dt*9;model.rotation.z+=dt*4.5
    halo.material.opacity=.72+.23*Math.sin(age*38)
    if(!fx.root.visible){
      light.position.copy(model.position);light.intensity=1.7
    }
    tail.visible=true;tail.count=0
    for(let i=1;i<=8;i++){
      const sample=(age-i*.012)/STEP
      if(sample<0)break
      const j=Math.floor(sample)
      tr.position.lerpVectors(nodes[j],nodes[j+1],sample-j)
      tr.scale.setScalar(.072-i*.008)
      tr.updateMatrix();tail.setMatrixAt(tail.count++,tr.matrix)
    }
    tail.instanceMatrix.needsUpdate=true
  }
  function reset(){
    flying=aiming=instant=preview.visible=model.visible=tail.visible=false
    for(const blast of blasts)blast.reset()
    age=end=index=0
  }
  reset()
  return {aim,cancel,release,tick,reset,explodeAt,get aiming(){return aiming}}
}
