import * as T from 'three'

// All geometry, glows and particles are local. Each pool grows only to the
// maximum number of simultaneous effects and never retains a match object.
export function createMagic(scene){
 const root=new T.Group(),forward=new T.Vector3(0,0,1),dir=new T.Vector3(),tmp=new T.Object3D()
 const dirColor=new T.Color(),tau=Math.PI*2,clamp=x=>Math.min(1,Math.max(0,x))
 const ice=0x16ccff,fire=0xff280b,white=0xfffdfa,gold=0xffca3a
 const group=parent=>{const g=new T.Group();parent.add(g);return g}
 const basic=(color,opacity=1,extra={})=>new T.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,toneMapped:false,...extra})
 function mesh(parent,geo,mat){
  const m=new T.Mesh(geo,mat);parent.add(m);return m
 }
 scene.add(root);root.visible=false;root.name='Spell effects'
 const sphere=new T.SphereGeometry(1,18,12),gem=new T.OctahedronGeometry(1)
 const ring=new T.TorusGeometry(1,.018,6,72)
 const c=document.createElement('canvas');c.width=c.height=128
 const canvas=c.getContext('2d'),grad=canvas.createRadialGradient(64,64,0,64,64,64)
 for(const [p,a] of [[0,1],[.16,.79],[.36,.35],[.67,.095],[1,0]])grad.addColorStop(p,'rgba(255,255,255,'+a+')')
 canvas.fillStyle=grad;canvas.fillRect(0,0,128,128)
 const glow=new T.CanvasTexture(c)
 function halo(parent,color,width,opacity=1){
  const h=new T.Sprite(new T.SpriteMaterial({map:glow,color,opacity,transparent:true,depthWrite:false,toneMapped:false,blending:T.AdditiveBlending}))
  h.scale.setScalar(width);parent.add(h);return h
 }
 function pool(make){
  const entries=[];let used=0
  return {take(){const s=entries[used]??(entries[used]=make(group(root)));s.g.visible=true;used++;return s},
   finish(){for(let i=used;i<entries.length;i++)entries[i].g.visible=false;used=0}}
 }

 // The shield is a thin glass skin. Fresnel shading preserves visibility of
 // the rider at the centre, with travelling wavefronts across the outside.
 const shield=mesh(root,new T.SphereGeometry(1,64,40),new T.ShaderMaterial({
  transparent:true,depthWrite:false,toneMapped:false,
  uniforms:{clock:{value:0},strength:{value:0},impact:{value:0}},
  vertexShader:`
    varying vec3 n,eye,local;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      local=position;n=normalMatrix*normal;eye=-p.xyz;
      gl_Position=projectionMatrix*p;
    }`,
  fragmentShader:`
    varying vec3 n,eye,local;
    uniform float clock,strength,impact;
    void main(){
      float facing=max(dot(normalize(n),normalize(eye)),0.);
      float rim=pow(1.-facing,2.9);
      float angle=dot(local,vec3(.43,.88,.22));
      float ripple=pow(.5+.5*cos(angle*24.-clock*5.),13.);
      float arc=pow(.5+.5*cos(angle*8.+clock*3.+.9*sin(local.x*6.)),20.);
      float wave=max(ripple*.52,arc)*(.20+rim);
      vec3 tint=mix(vec3(.005,.38,.82),vec3(.42,1.,1.),min(1.,rim*2.+wave+.42*impact));
      gl_FragColor=vec4(tint,strength*min(.93,.045+rim*1.18+wave+.12*impact));
      #include <colorspace_fragment>
    }`
 }))
 const hoops=group(root)
 for(let i=0;i<2;i++){
  const a=mesh(hoops,new T.TorusGeometry(1,.006,5,64,Math.PI*1.36),basic(i?0xc4ffff:ice,.85))
  a.rotation.set(1.13+i*.92,.28+i*.28,i*3.2)
 }
 const path=new T.CatmullRomCurve3(Array.from({length:33},(_,i)=>{
  const f=i/32,r=.13+.084*Math.sin(Math.PI*f)
  return new T.Vector3(r*Math.cos(f*11),r*Math.sin(f*11),-f*4.3)
 }))
 const spiral=new T.TubeGeometry(path,45,.026,4,false)
 const tail=new T.ConeGeometry(.12,4.7,10).rotateX(-Math.PI/2).translate(0,0,-2.35)
 const firedAt=new WeakMap(),hostileCasts=new WeakMap()
 const bolts=pool(g=>{
  const skin=mesh(g,sphere,basic(ice,.92));skin.scale.set(.24,.24,.52)
  const core=mesh(g,sphere,basic(white));core.scale.set(.149,.149,.56);core.position.z=.105;core.renderOrder=2
  const shine=halo(g,ice,2.5),trail=group(g)
  const thread=mesh(trail,tail,basic(ice,.94)),edge=mesh(g,new T.TorusGeometry(.31,.029,5,28),basic(ice,.89))
  edge.position.z=-.19
  const beam=mesh(trail,tail,basic(white,.89));beam.scale.set(.44,.44,.71);beam.renderOrder=1
  const a=mesh(trail,spiral,basic(ice,.81)),b=mesh(trail,spiral,basic(white,.64));b.rotation.z=Math.PI
  return {g,skin,shine,thread,a,edge,trail}
 })

 // Expanding ring, small flash and a single instanced draw for all shards.
 const count=34,axes=Array.from({length:count},(_,i)=>{
  const z=1-(i+.5)*2/count,r=Math.sqrt(1-z*z)
  return new T.Vector3(r*Math.cos(i*2.4),r*Math.sin(i*2.4),z)
 })
 const bursts=pool(g=>{
  const sparks=new T.InstancedMesh(gem,basic(white),count)
  sparks.frustumCulled=false;sparks.instanceMatrix.setUsage(T.DynamicDrawUsage);g.add(sparks)
  const flash=halo(g,white,3),wave=mesh(g,ring,basic(white))
  return {g,flash,wave,sparks}
 })
 const star=new T.Shape()
 for(let k=0;k<10;k++){
  const angle=k*tau/10,r=k%2?.085:.203
  star[k?'lineTo':'moveTo'](r*Math.sin(angle),r*Math.cos(angle))
 }
 star.closePath()
 const starGeo=new T.ShapeGeometry(star),starMat=basic(0xffdf53,1,{side:T.DoubleSide})
 const stuns=pool(g=>{
  const orbit=mesh(g,ring,basic(gold,.85));orbit.rotation.x=1.29;orbit.scale.setScalar(.79)
  const stars=Array.from({length:3},()=>mesh(g,starGeo,starMat))
  return {g,stars}
 })
 function stunned(r,seconds,t,yaw){
  if(!(seconds>0))return
  const {g,stars}=stuns.take()
  g.position.copy(r.p);g.position.y+=2.05
  g.scale.setScalar(clamp(seconds*5));g.rotation.y=yaw
  stars.forEach((s,i)=>{
   const a=t*5+i*tau/3
   s.position.set(.79*Math.cos(a),.23*Math.sin(a),.76*Math.sin(a));s.rotation.z=-a*1.65
  })
 }
 const warning=group(root),iris=group(warning)
 const red=basic(0xff321b),lit=basic(0xffe282)
 for(let i=0;i<3;i++){
  const edge=mesh(iris,new T.TorusGeometry(1,.049,6,24,1.44),red)
  edge.rotation.z=tau*i/3
  const tip=mesh(iris,gem,lit)
  tip.position.set(Math.cos(edge.rotation.z),Math.sin(edge.rotation.z),0);tip.rotation.z=edge.rotation.z;tip.scale.set(.22,.095,.06)
 }
 const heat=halo(warning,fire,3),heart=mesh(warning,sphere,lit)
 return function update(game,t,visible=true){
  root.visible=Boolean(visible&&game?.player?.p)
  if(!root.visible)return
  const {player,ward,telegraph}=game,yaw=-(game.heading||0)
  let impact=0
  for(const evt of game.bursts||[]){
   const {kind,p,age}=evt,f=clamp(age/.6),small=kind==='cast',block=kind==='block'
   // Classify once as the caster can move away while a flash is fading.
   if(small&&!hostileCasts.has(evt))hostileCasts.set(evt,player.p.distanceToSquared(p)>9)
   const hostile=kind==='hurt'||small&&hostileCasts.get(evt)
   const color=hostile?fire:block?0x71faff:ice
   if(block)impact=Math.max(impact,(1-f)**3)
   const {g,flash,wave,sparks}=bursts.take()
   g.position.copy(p);g.scale.setScalar(small?.48:block?1.16:1)
   flash.scale.setScalar(5+3*f);flash.material.color.set(color);flash.material.opacity=(1-f)**5
   wave.scale.setScalar(.36+3.15*(1-(1-f)**3));wave.material.color.set(color);wave.material.opacity=.98*(1-f)**3
   wave.rotation.set(.19,yaw+.26*Math.cos(t),0)
   sparks.count=small?12:count;sparks.material.opacity=1-f*f
   for(let i=0;i<sparks.count;i++){
    const d=axes[small?i*2+4:i],speed=.48+.49*Math.abs(Math.cos(i*94.6))
    tmp.position.copy(d).multiplyScalar(.19+speed*3.52*(1-(1-f)**2))
    tmp.position.y-=f*f*1.18
    tmp.quaternion.setFromUnitVectors(forward,d)
    tmp.scale.set(.051,.051,.11+.34*speed).multiplyScalar(1-f*.92);tmp.updateMatrix()
    sparks.setMatrixAt(i,tmp.matrix);sparks.setColorAt(i,dirColor.set(i%4===0?white:block&&i%3===0?gold:color))
   }
   sparks.instanceMatrix.needsUpdate=sparks.instanceColor.needsUpdate=true
  }
  bursts.finish()
  shield.visible=hoops.visible=ward>0
  if(ward>0){
   const strength=clamp(ward*7)
   shield.position.copy(player.p);shield.position.y+=.53
   shield.scale.setScalar(1.88+.043*Math.sin(8*t)+.13*impact)
   const u=shield.material.uniforms
   u.clock.value=t;u.strength.value=strength;u.impact.value=impact
   hoops.position.copy(shield.position);hoops.scale.copy(shield.scale).multiplyScalar(1.015)
   hoops.rotation.y=t*2.8
   for(const arc of hoops.children)arc.material.opacity=.82*strength
  }
  for(const bolt of game.bolts||[]){
   const {g,skin,shine,thread,a,edge,trail}=bolts.take(),color=bolt.enemy?fire:ice
   // Grow the streak from the launching hand instead of through the rider.
   if(!firedAt.has(bolt))firedAt.set(bolt,t)
   trail.scale.z=clamp((.012+t-firedAt.get(bolt))*bolt.v.length()/4.7)
   skin.scale.x=skin.scale.y=bolt.enemy?.285:.24
   g.position.copy(bolt.p);g.quaternion.setFromUnitVectors(forward,dir.copy(bolt.v).normalize());g.rotateZ(t*14)
   for(const m of [skin,shine,thread,a,edge])m.material.color.set(color)
   shine.scale.setScalar(2.6+.25*Math.cos(t*31))
  }
  bolts.finish()
  for(const foe of game.foes||[])stunned(foe,foe.stun,t,yaw)
  stunned(player,game.dazed,t,yaw);stuns.finish()
  warning.visible=Boolean(telegraph?.caster)
  if(warning.visible){
   const f=clamp(1-telegraph.remaining/.75)
   warning.rotation.y=yaw;warning.position.copy(telegraph.caster.p);warning.position.y+=1.98
   iris.scale.setScalar(1.65-f*.98);iris.rotation.z=t*4+f*f*2
   heart.scale.setScalar(.09+.24*f)
   heat.scale.setScalar(2+f*2.7+.42*Math.sin(32*t));heat.material.opacity=.56+.44*f
  }
 }
}
