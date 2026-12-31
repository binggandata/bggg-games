import * as T from 'three'

// One dynamic batch. The instance matrix places each sheet in the world,
// instanceColor carries its surface type and parameters instead of an RGB tint.
const GROUND=0, LASER=1, ARMOR=2, MUZZLE=3, WEAK=4, SPARK=5
const vertexShader=`
  varying vec2 st;
  varying vec3 param;
  varying float depth;
  void main(){
    vec4 pos=modelViewMatrix*instanceMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*pos;
    depth=-pos.z;
    st=uv*2.-1.;
    param=instanceColor;
  }`
const fragmentShader=`
  varying vec2 st;
  varying vec3 param;
  varying float depth;
  uniform float clock,progress,firing;
  const vec3 red=vec3(1.,.012,.004),amber=vec3(1.,.38,.012),hot=vec3(1.,.90,.55);

  float line(float d,float w){
    float aa=max(fwidth(d)*.55,.001);
    return 1.-smoothstep(w-aa,w+aa,abs(d));
  }
  void main(){
    vec2 p=abs(st);
    float type=param.x;
    float wave=.5+.5*sin(clock*12.);
    vec3 rgb;
    float alpha;
    if(type<.5){
      // The outer edge is the gameplay radius. Arrow spacing is in metres.
      float metres=(st.y+1.)*.5*param.y;
      float track=metres+abs(st.x)*.46-clock*2.3;
      float chevron=line(fract(track*.55)-.5,.046)*(1.-smoothstep(.5,.59,p.x));
      float pulse=pow(.5+.5*cos(metres*1.75-clock*8.),5.);
      float rails=line(p.x-.944,.045);
      float edge=exp(-10.*(1.-p.x));
      float ticks=step(.76,p.x)*step(.55,fract(2.*metres-1.45*p.x));
      float band=max(chevron*.8,rails);
      rgb=mix(red,vec3(1.,.24,.05),band*(.55+.45*pulse)+.16*ticks);
      alpha=.30+.13*progress+.075*wave+.25*edge+.22*ticks+.12*pulse+.55*band+.12*firing;
    }else if(type<1.5){
      float flow=pow(.5+.5*cos(st.y*param.y*1.8-clock*26.),5.);
      float core=line(p.x,.08+.21*firing);
      rgb=mix(red,hot,core*(.52+.48*firing));
      alpha=(.68*core+(.66+.32*flow)*pow(1.-p.x,3.))*(.76+.24*progress+.3*firing);
    }else if(type<2.5){
      // Each shield facet has clipped corners, twin rails and a travelling scan.
      float edge=max(max(p.x,p.y),p.x*.33+p.y-.237);
      float rim=line(edge-.962,.013);
      float ribs=line(p.y-.82,.015)*step(.42,p.x);
      float scan=exp(-11.*abs(st.y-fract(clock*.85)*2.+1.));
      float bars=step(.83,p.x)*step(.6,fract(14.*st.y));
      float side=smoothstep(.3,1.,p.x);
      rgb=mix(red,amber,.28+.65*rim);
      alpha=(.064+.055*side+.7*rim+.46*ribs+.2*scan+.21*bars)*(1.-smoothstep(.98,1.,edge));
    }else if(type<3.5){
      float r=length(p);
      float ring=line(r-.68-.08*wave,.025)*step(.3,fract(atan(st.y,st.x)*.955+clock));
      float glow=pow(max(0.,1.-r),2.);
      rgb=mix(red,hot,1.-smoothstep(.12,.4,r));
      alpha=glow*1.85+ring*.8;
    }else if(type<4.5){
      // Warm brackets surround the vulnerable head, leaving the centre clear.
      float q=max(p.x,p.y*1.22);
      float mark=line(q-.72,.057)*smoothstep(.27,.34,min(p.x,p.y));
      float tip=line(st.y-.78*p.x-.52,.048)*step(p.x,.17)*step(.0,st.y);
      float shade=line(q-.72,.113)*smoothstep(.23,.31,min(p.x,p.y));
      float halo=exp(-9.*abs(q-.72));
      rgb=mix(amber,hot,.23*mark+.2*wave);
      rgb*=1.-.92*shade*(1.-mark);
      alpha=mark+.98*tip+.45*halo+.77*shade;
    }else{
      rgb=mix(vec3(1.,.16,.004),hot,param.y*param.y);
      alpha=(1.-p.y*p.y)*param.z;
    }
    // Looking almost along the barrel must never fill the visor with light.
    if(type>.5)alpha*=smoothstep(.36,1.36,depth);
    gl_FragColor=vec4(rgb,clamp(alpha,0.,1.));
    #include <colorspace_fragment>
  }`

export function createVaultFX(scene){
  const uniforms={clock:{value:0},progress:{value:0},firing:{value:0}}
  const material=new T.ShaderMaterial({
    vertexShader,fragmentShader,uniforms,side:T.DoubleSide,transparent:true,
    depthWrite:false,toneMapped:false,forceSinglePass:true
  })
  const batch=new T.InstancedMesh(new T.PlaneGeometry(),material,48)
  batch.name='Vault telegraphs'
  batch.frustumCulled=false
  batch.raycast=()=>{}
  batch.instanceMatrix.setUsage(T.DynamicDrawUsage)
  batch.instanceColor=new T.InstancedBufferAttribute(new Float32Array(48*3),3).setUsage(T.DynamicDrawUsage)
  scene.add(batch)
  const pose=new T.Object3D(),basis=new T.Matrix4()
  const axis=new T.Vector3(),side=new T.Vector3(),front=new T.Vector3(),eye=new T.Vector3()
  function place(type,x,y,z,w,h,length=0,opacity=1){
    const i=batch.count++
    pose.position.set(x,y,z)
    pose.scale.set(w,h,1)
    pose.updateMatrix()
    batch.setMatrixAt(i,pose.matrix)
    batch.instanceColor.setXYZ(i,type,length,opacity)
  }
  function align(){
    front.crossVectors(side,axis)
    pose.quaternion.setFromRotationMatrix(basis.makeBasis(side,axis,front))
  }
  function stripe(lane){
    const {x,z,ex,ez,radius}=lane
    axis.set(ex-x,0,ez-z)
    const length=axis.length()
    if(length<.01)return
    axis.normalize()
    side.set(axis.z,0,-axis.x)
    align()
    place(GROUND,(x+ex)*.5,.029,(z+ez)*.5,2*radius,length,length)
  }
  function laser(lane,b,cam,fire,progress){
    const {x,y,z,ex,ey,ez}=lane
    axis.set(ex-x,ey-y,ez-z)
    const length=axis.length()
    if(length<.01)return
    axis.normalize()
    // Keep the plane on the actual firing axis, facing the observer.
    eye.set(x,y,z).sub(cam.position)
    side.crossVectors(axis,eye)
    if(side.lengthSq()<.00001)side.set(1,0,0).applyQuaternion(cam.quaternion)
    side.normalize()
    align()
    const width=fire ? .83*(1-progress*.75) : .135+progress*.09
    place(LASER,(x+ex)*.5,(y+ey)*.5,(z+ez)*.5,width,length,length)
    const advance=Math.min(length,Math.max(.06,.92-Math.hypot(x-b.x,z-b.z)))
    const size=fire?1.5-progress:.35+.74*progress
    pose.quaternion.copy(cam.quaternion)
    place(MUZZLE,x+axis.x*advance,y+axis.y*advance,z+axis.z*advance,size,size)
  }
  function shield(b,t,progress){
    const radius=1.52+.1*Math.sin(t*4)
    for(let i=0;i<10;i++){
      const a=i*Math.PI/5+t*.37
      pose.rotation.set(0,a,0)
      place(ARMOR,b.x+Math.sin(a)*radius,1.92+.08*Math.sin(a*3+t*4),
        b.z+Math.cos(a)*radius,.59*radius,3.32+progress*.25)
    }
  }
  function vent(b,t,cam){
    pose.quaternion.copy(cam.quaternion)
    eye.set(b.x,3.1,b.z).sub(cam.position)
    const d=eye.length()
    if(d>1.05){
      // Offset towards the eye to clear the helmet, preserving angular size.
      eye.multiplyScalar(-.98/d)
      const size=(1-.98/d)*(1.8+.09*Math.sin(13*t))
      place(WEAK,b.x+eye.x,3.10+eye.y,b.z+eye.z,size,size)
    }
    const yaw=b.model?.root.rotation.y||0
    for(let i=0;i<22;i++){
      const q=(i*.618+t*(.92+i%3*.22))%1
      const dx=(i%2?1:-1)*(.99+.18*Math.sin(i*23+q*4))
      const dz=.11*Math.cos(i*29+q*7)
      place(SPARK,b.x+dx*Math.cos(yaw)+dz*Math.sin(yaw),2.96+q*1.27,
        b.z+dz*Math.cos(yaw)-dx*Math.sin(yaw),.066*(1-q*q),.24*(1-q)+.05,.56*(1-q),1-q*q)
    }
  }
  // Streaks behind the skates use actual velocity so they stop at cover.
  function skid(b,t){
    const speed=Math.hypot(b.vx,b.vz)
    if(!(speed>.4))return
    axis.set(b.vx/speed,0,b.vz/speed)
    side.set(0,1,0)
    align()
    for(let i=0;i<16;i++){
      const q=(i*.618+t*3.2)%1
      const trail=q*speed*.24
      const s=(i%2?1:-1)*(.34+.17*Math.cos(43*i))
      place(SPARK,b.x-axis.x*trail+s*axis.z,.095+.33*q*Math.abs(Math.sin(i*74)),
        b.z-axis.z*trail-s*axis.x,.045*(1-q*q),.11+.34*q,1-q,1-q*q)
    }
  }
  function reset(){
    batch.count=0;batch.visible=false
  }
  function update(g){
    reset()
    const b=g.boss,v=b?.vault
    if(!v||!(b.hp>0))return
    const {phase}=v
    const fire=phase==='beam'
    const progress=T.MathUtils.clamp(1-v.left/v.duration,0,1)
    uniforms.clock.value=g.t
    uniforms.progress.value=progress
    uniforms.firing.value=+fire
    if(phase==='charge'||fire){
      for(const lane of v.lanes)stripe(lane)
      if(!fire)shield(b,g.t,progress)
      for(const lane of v.lanes)laser(lane,b,g.cam,fire,progress)
    }else if(phase==='vent')vent(b,g.t,g.cam)
    else if(phase==='dash')skid(b,g.t)
    if(!batch.count)return
    batch.visible=true
    batch.instanceMatrix.needsUpdate=batch.instanceColor.needsUpdate=true
  }
  reset()
  return {reset,update}
}
