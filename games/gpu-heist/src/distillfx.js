import * as T from 'three'
import {dazedHead} from './heads.js'

const axis=new T.Vector3(0,0,1)
const radius=t=>.011+.105*Math.sin(Math.PI*t)
const angle=t=>t*4*Math.PI

// A unit-length double helix. Along local +Z, the first end is the
// victim and the last end is the siphoner. Taper the strands into both
// sockets so the near end never fans across the first-person reticle.
function strands(){
  const vertices=[],indices=[],colors=[]
  const point=new T.Vector3(),tint=new T.Color()
  const samples=64,sides=5
  for(const sign of [-1,1]){
    tint.setHex(sign>0?0xebc8ff:0xba74ff)
    for(let i=0;i<=samples;i++){
      const t=i/samples,r=radius(t),a=angle(t),w=.006+.011*Math.sin(t*Math.PI)
      point.set(sign*r*Math.cos(a),sign*r*Math.sin(a),t)
      const first=vertices.length/3
      for(let j=0;j<sides;j++){
        const theta=j*2*Math.PI/sides
        vertices.push(point.x+w*Math.cos(theta),point.y+w*Math.sin(theta),point.z)
        colors.push(tint.r,tint.g,tint.b)
        if(!i)continue
        const p=first+j,q=first+(j+1)%sides
        indices.push(p-sides,q-sides,p, q-sides,q,p)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(indices)
  return geo
}

export function createDistillFX(scene){
  const group=new T.Group()
  group.name='Distillation'
  scene.add(group)
  const faces=new Map()
  let enabled=false
  const pose=new T.Object3D(),rotation=new T.Quaternion()
  const start=new T.Vector3(),end=new T.Vector3(),direction=new T.Vector3()
  const links=36,tokens=9
  function pool(name,geo,n,material){
    const mesh=new T.InstancedMesh(geo,new T.MeshBasicMaterial(material),n)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.name=name;mesh.frustumCulled=false;mesh.count=0
    group.add(mesh)
    return mesh
  }
  const rails=pool('Transfer',strands(),links,{vertexColors:true,side:T.DoubleSide})
  const mist=pool('Glow',new T.CylinderGeometry(.029,.029,1,8,1,true).rotateX(Math.PI/2).translate(0,0,.5),links,
    {color:0xcc84ff,transparent:true,opacity:.36,depthWrite:false,blending:T.AdditiveBlending})
  const motes=pool('Packets',new T.OctahedronGeometry(1),links*tokens,{color:0xffe675})
  function put(mesh){
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count++,pose.matrix)
  }
  function anchor(g,u,out){
    if(u!==g.p)return out.set(u.x,(u.y||0)+1.29,u.z)
    const cam=g.cam,h=Math.tan(cam.fov*Math.PI/360)*.6
    return out.set(-h*Math.min(1.12,.71*cam.aspect),-h*1.22,-.6).applyQuaternion(cam.quaternion).add(cam.position)
  }
  function beam(g,source){
    const {target,elapsed,duration}=source.link
    if(!target?.hp||target.boss||rails.count>=links)return
    anchor(g,target,start)
    anchor(g,source,end)
    direction.subVectors(end,start)
    const distance=direction.length()
    if(distance<.1)return
    direction.normalize()
    const progress=T.MathUtils.clamp(elapsed/duration,0,1)
    const size=(.86+progress*.48)*Math.min(1,distance*.62)
    rotation.setFromUnitVectors(axis,direction)
    pose.quaternion.copy(rotation)
    pose.rotateZ(-elapsed*4)
    pose.position.copy(start)
    pose.scale.set(size,size,distance)
    put(rails)
    put(mist)
    rotation.copy(pose.quaternion)
    for(let i=0;i<tokens;i++){
      const t=(i/tokens+elapsed*.85)%1,r=radius(t)*size*(i%2?1:-1),a=angle(t)
      pose.position.set(r*Math.cos(a),r*Math.sin(a),distance*t).applyQuaternion(rotation).add(start)
      const s=(.012+.031*Math.sin(t*Math.PI))*size
      pose.scale.set(s,s,s*1.8)
      put(motes)
    }
  }
  function reset(){
    enabled=false
    for(const face of faces.values())face?.reset()
    for(const mesh of group.children)mesh.count=0
    group.visible=false
  }
  function update(g){
    if(!g.lab){
      if(enabled)reset()
      return
    }
    enabled=true
    for(const mesh of group.children)mesh.count=0
    for(const side of [g.team,g.bots])for(const u of side){
      if(u.boss)continue
      const root=u.model?.root
      if(root&&u.glitched&&u.hp){
        if(!faces.has(root))faces.set(root,dazedHead(root))
        faces.get(root)?.update(g.t+(u.i||0)*.53)
      }else if(root&&faces.has(root))faces.get(root)?.reset()
      if(u.hp&&u.link)beam(g,u)
    }
    group.visible=rails.count>0
    if(group.visible)for(const mesh of group.children)mesh.instanceMatrix.needsUpdate=true
  }
  reset()
  return {update,reset}
}
