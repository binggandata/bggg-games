import * as T from 'three'
import {cameraSight} from './visibility.js'

const tau=Math.PI*2
const unit=x=>Math.min(1,Math.max(0,x))
const ageOf=g=>Math.max(0,g.signature.duration-g.p.special)

// Shared instanced geometry keeps the world effects to a single draw call.
// Normal depth tests hide the marks and connecting beams behind cover.
export function createSignatureFX(scene){
  const material=new T.MeshBasicMaterial({transparent:true,depthWrite:false,toneMapped:false})
  const mesh=new T.InstancedMesh(new T.BoxGeometry(),material,512)
  mesh.name='Prompt injection'
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.frustumCulled=false
  mesh.raycast=()=>{}
  scene.add(mesh)
  const pose=new T.Object3D(),tint=new T.Color()
  const source=new T.Vector3(),end=new T.Vector3(),axis=new T.Vector3()
  const side=new T.Vector3(),p=new T.Vector3(),zAxis=new T.Vector3(0,0,1)
  const ice=0x63fff1,violet=0xbe8aff,white=0xe5ffff
  function part(x,y,z,w,h,d,color){
    if(mesh.count>=mesh.instanceMatrix.count)return
    pose.position.set(x,y,z)
    pose.scale.set(w,h,d)
    pose.updateMatrix()
    mesh.setMatrixAt(mesh.count,pose.matrix)
    mesh.setColorAt(mesh.count++,tint.setHex(color))
  }
  function orbit(b,age){
    const r=.59+.29*(1-unit(age*2.6))**2
    for(let i=0;i<24;i++){
      const a=i*tau/24+age*1.4
      const tick=i%6===0
      pose.rotation.set(0,a,0)
      part(b.x+r*Math.sin(a),.06,b.z+r*Math.cos(a),r*.225,tick?.085:.038,.046,tick?white:ice)
    }
    // A second row of short contacts scans the body from boots to shoulders.
    const phase=age*.83%1
    for(let i=0;i<12;i++){
      const a=i*tau/12-age*2.3
      pose.rotation.set(0,a,0)
      part(b.x+.51*Math.sin(a),.18+phase*1.27,b.z+.51*Math.cos(a),
        .19*Math.sin(phase*Math.PI),.026,.022,i%3?violet:ice)
    }
  }
  function chip(g,b,age){
    // Face the camera and float beside the head, clear of its nameplate.
    pose.quaternion.copy(g.cam.quaternion)
    side.set(1,0,0).applyQuaternion(pose.quaternion)
    const x=b.x+.54*side.x,z=b.z+.54*side.z,y=1.71+.05*Math.sin(age*5)
    function pin(dx,dy,dz,w,h,color){
      p.set(dx,dy,dz).applyQuaternion(pose.quaternion)
      part(x+p.x,y+p.y,z+p.z,w,h,.018,color)
    }
    for(const sign of [-1,1])for(const offset of [-.084,0,.084]){
      pin(sign*.172,offset,0,.074,.026,ice)
      pin(offset,sign*.172,0,.026,.074,ice)
    }
    pin(0,0,0,.302,.302,ice)
    pin(0,0,.021,.252,.252,0x142336)
    pin(0,0,.042,.15,.15,violet)
    pin(0,0,.062,.083,.083,white)
  }
  function injection(g,b,age){
    const cam=g.cam
    end.set(b.x,1.14,b.z)
    axis.subVectors(end,cam.position)
    const depth=axis.length()
    if(depth<1||cam.getWorldDirection(p).dot(axis)<.42*depth)return
    if(g.phys.ray(cam.position,axis.normalize(),depth)<depth-.04)return
    const extent=.58*Math.tan(cam.fov*Math.PI/360)
    source.set(-extent*Math.min(.78*cam.aspect,1.05),-extent*1.16,-.58)
      .applyQuaternion(cam.quaternion).add(cam.position)
    axis.subVectors(end,source)
    const length=axis.length()
    pose.quaternion.setFromUnitVectors(zAxis,axis.normalize())
    side.set(1,0,0).applyQuaternion(pose.quaternion)
    const strength=unit((.89-age)*3)
    for(const sign of [-1,1]){
      const color=sign<0?violet:ice
      const width=.009*strength
      p.lerpVectors(source,end,.5).addScaledVector(side,.038*sign)
      part(p.x,p.y,p.z,width,width,length,color)
      for(let i=0;i<8;i++){
        const f=(i/8+age*1.65)%1
        const d=(.012+.035*f)*strength
        p.lerpVectors(source,end,f).addScaledVector(side,.038*sign)
        part(p.x,p.y,p.z,d,d,.055+.11*f,i%3?color:white)
      }
    }
  }
  function reset(){
    mesh.count=0;mesh.visible=false
  }
  function splitRay(link,t){
    const {start,end}=link
    const elapsed=(t-link.at)/.27
    axis.subVectors(end,start)
    const length=axis.length()
    pose.quaternion.setFromUnitVectors(zAxis,axis.normalize())
    p.lerpVectors(start,end,.5)
    const d=.035*(1-elapsed)
    part(p.x,p.y,p.z,d,d,length,0x41caff)
    for(let i=0;i<5;i++){
      p.lerpVectors(start,end,(elapsed+i/5)%1)
      part(p.x,p.y,p.z,d*2,d*2,.14,i%2?0x86d9ff:white)
    }
  }
  function clock(b,age){
    const y=b.y+.06
    for(let i=0;i<48;i++){
      const a=i*tau/48,big=i%4===0
      pose.rotation.set(0,a,0)
      part(b.x+.94*Math.sin(a),y,b.z+.94*Math.cos(a),
        .096,big?.12:.041,big?.18:.045,big?white:0x61ffc5)
      if(big){
        const h=.36+.26*Math.cos(i*.55-age*6)
        part(b.x+Math.sin(a),y+h/2,b.z+Math.cos(a),.035,h,.035,0x1fdda7)
      }
    }
    for(const [a,r] of [[-age*tau/6,.38],[-age*tau,.24]]){
      pose.rotation.set(0,a,0)
      part(b.x+r*Math.sin(a),y+.02,b.z+r*Math.cos(a),.088,.055,r*2,ice)
    }
  }
  function jam(g,b){
    // A crossed-out waveform to the side of the visor.
    side.set(1,0,0).applyQuaternion(g.cam.quaternion)
    const x=b.x+.56*side.x,z=b.z+.56*side.z,y=1.61
    pose.quaternion.copy(g.cam.quaternion)
    for(let i=-3;i<=3;i++){
      const h=.06+.18*Math.abs(Math.sin(g.t*7+i))
      part(x+i*.053*side.x,y,z+i*.053*side.z,.033,h,.028,0xffb4cf)
    }
    pose.rotateZ(.76)
    part(x,y,z,.56,.043,.047,0xff446b)
  }
  function embers(b,t){
    for(let i=0;i<14;i++){
      const k=(t*1.72+i*.37)%1,r=(b.boss?1.08:.46)*(1-.35*k),a=t+i*2.4
      const w=.115*(1-k)
      pose.rotation.set(.26,a,.15)
      part(b.x+r*Math.sin(a),(.39+1.47*k)*(b.boss?1.8:1),b.z+r*Math.cos(a),w,.14+w,w,i%3?0xff7325:0xffdb59)
    }
  }
  function slow(b,t){
    for(let i=0;i<16;i++){
      const a=i*tau/16-t*1.5
      pose.rotation.set(0,a,0)
      part(b.x+.54*Math.sin(a),.36+.18*Math.cos(a*2+t*5),b.z+.54*Math.cos(a),.18,.065,.04,i%4?0x56b2ff:ice)
    }
  }
  function update(g){
    const b=g.controlled
    mesh.count=0
    const age=ageOf(g)
    if(g.special(3)&&b?.hacked&&b.hp&&cameraSight(g,b)){
      orbit(b,age)
      chip(g,b,age)
      if(age<.89)injection(g,b,age)
    }
    if(g.anchor)clock(g.anchor,age)
    for(const arc of g.arcs)splitRay(arc,g.t)
    for(const u of g.bots){
      if(!u.hp||!(u.jammed||u.burn||u.slowed)||!cameraSight(g,u))continue
      if(u.jammed)jam(g,u)
      if(u.burn)embers(u,g.t)
      if(u.slowed)slow(u,g.t)
    }
    if(!mesh.count){reset();return}
    mesh.visible=true
    material.opacity=g.special(3)?unit(g.p.special*4):1
    mesh.instanceMatrix.needsUpdate=true
    mesh.instanceColor.needsUpdate=true
  }
  reset()
  return {update,reset}
}

// The overlay only occupies the sides of the visor. The simulation clock
// drives the folds, pulses and pixels, so they stop when the game pauses.
function erase(c,w,h,t){
  const fold=1-unit(t/.83)
  for(let i=0;i<5;i++){
    const y=h*(.1+i*.2)
    const r=h*(.058+fold*.022)
    const e=(t*.84+i*.39)%1
    const x=w*(.13+.18*(1-e)+fold*1.4)
    c.lineWidth=1.6;c.strokeStyle='#bcfff5b5'
    c.beginPath()
    c.moveTo(x+9,y-r);c.lineTo(x,y-r);c.lineTo(x,y+r);c.lineTo(x+9,y+r)
    c.stroke()
    for(let j=0;j<6;j++){
      const a=(e+j*.12)%1
      const dy=(j-2.5)*r*.28
      const size=w*(.2+(i+j)%3*.1)*(1-a*a)
      c.fillStyle=j%3?'#91eaffac':'#e7fffded'
      c.fillRect(x+6,y+dy,size,2)
      c.fillStyle='#55cbd78c'
      c.fillRect(x+9+size,y+dy,3,3)
    }
  }
}

function circuits(c,w,h,t){
  const r=Math.max(2,w*.028)
  for(let i=0;i<8;i++){
    const sign=i%2?1:-1,y=(i+.5)*h/8
    const x=w*(.45+.22*Math.cos(i*3.5))
    const fore=x*.45
    c.strokeStyle=i%3?'#77ffe7a8':'#efcfffcc'
    c.lineWidth=1.5;c.beginPath()
    c.moveTo(0,y);c.lineTo(fore,y);c.lineTo(x,y+(x-fore)*sign);c.stroke()
    c.strokeRect(x-r,y+(x-fore)*sign-r,2*r,2*r)
    const k=(t*1.6+.37*i)%1*x
    c.fillStyle='#f0ffff';c.fillRect(k-2,y+Math.max(0,k-fore)*sign-2,4,4)
  }
}

function quantize(c,w,h,t){
  const cell=Math.max(6,Math.round(w/11))
  const burst=(1-unit(t/.7))**2
  const n=Math.ceil(h/cell)
  for(let i=0;i<n;i++){
    const a=(i*.618+t*.52)%1
    const len=1+Math.floor(4*a)
    c.fillStyle=i%3?'#ffd77550':'#ff72a674'
    c.fillRect(0,i*cell,len*cell-1,cell-1)
    const x=cell*Math.round((1-a)*(w/cell)*(1+burst))
    const s=a>.60?cell:Math.ceil(cell*.60)
    c.fillStyle=i%5===1?'#fffadcf7':i%2?'#ffe07cd1':'#ff8bb6c9'
    c.fillRect(x,i*cell,s-1,s-1)
  }
}

// Distinct peripheral silhouettes let the player recognize an active skill
// even at spawn, with no visible target, and without obscuring the sight.
function branches(c,w,h,t){
  for(let i=0;i<5;i++){
    const y=h*(i+.5)/5
    c.strokeStyle='#86dcffbb';c.lineWidth=1.5
    for(const sign of [-1,1]){
      const r=.35+.07*Math.sin(t*5+i)
      const x=w*(r+.24),dy=sign*.35*w
      c.beginPath()
      c.moveTo(0,y);c.lineTo(r*w,y);c.lineTo(x,dy+y)
      c.stroke()
      c.fillStyle='#c3fbff'
      c.fillRect(x-2,dy+y-2,5,5)
    }
  }
}
function waveform(c,w,h,t){
  const d=Math.max(5,Math.round(h/96))
  for(let i=0;i<h/d;i++){
    const wave=Math.abs(Math.sin(i*.33+t*7)*Math.sin(i*.16-t*3))
    const end=w*(.13+.61*wave)
    c.fillStyle=i%5?'#ff789aba':'#ffdded'
    c.fillRect(0,i*d,end,d*.48)
    c.fillStyle='#fffbefc0'
    c.fillRect(end+3,i*d,3,d*.48)
  }
}
function complete(c,w,h,t){
  const step=Math.max(8,h/48)
  for(let i=0;i<h/step;i++){
    const n=Math.floor((t*5+i*.37)%5)
    for(let j=0;j<=n;j++){
      c.fillStyle=j===n?'#e1ffff':'#3df9e29c'
      c.fillRect((j+.5)*w*.13,i*step+n,Math.max(4,.1*w),j===n?step*.5:2)
    }
  }
}
function rewind(c,w,h,t){
  const r=Math.min(h*.4,w*2.6)
  for(let i=-20;i<=20;i++){
    const a=i*.059-t*.18%.059
    const x=r*(Math.cos(a)-.8),y=h*.5+Math.sin(a)*r
    c.strokeStyle=i%4?'#6dffc9aa':'#ecfff7';c.lineWidth=i%4?1.6:3
    c.beginPath()
    c.moveTo(x,y)
    const size=i%4?w*.12:w*.31
    c.lineTo(x+size*Math.cos(a),y+size*Math.sin(a));c.stroke()
  }
}
function experts(c,w,h,t,scoped){
  for(let i=0;i<8;i++){
    const a=(t*1.33+i*.37)%1
    const d=Math.min(w*.22,h*.047)*(scoped?1:-1)
    const x=w*(scoped?a:1-a)*.82,y=h*(i+.5)/8
    c.strokeStyle=i%2?'#dfccffe6':'#aa8eff'
    c.lineWidth=3
    c.beginPath()
    c.moveTo(x-d,y-d);c.lineTo(x,y);c.lineTo(x-d,y+d);c.stroke()
  }
}
function sparks(c,w,h,t){
  for(let i=0;i<42;i++){
    const k=(t*.37+i*.61)%1
    const x=w*(.42+.33*Math.sin(2*i+t*2)),size=1+(i%4)
    c.fillStyle=i%3?'#ff9855c4':'#ffeea2'
    c.fillRect(x,h*(1-k),size,size*(i%3+1))
  }
}
function flow(c,w,h,t){
  for(let i=0;i<4;i++){
    c.lineWidth=1.4+i*.6
    c.strokeStyle=i%2?'#72deffc5':'#c6f7ffcb'
    c.beginPath()
    for(let y=0;y<=h+8;y+=8)c.lineTo(w*(.22+i*.09+.15*Math.sin(y/h*21-t*5+i*1.28)),y)
    c.stroke()
  }
}

const edges=[branches,waveform,erase,circuits,quantize,complete,rewind,experts,sparks,flow]
export function drawSignature(g,c,w,h){
  const {p,agent}=g,id=agent.id
  if(!(p.special>0)||w<=0||h<=0)return
  const t=ageOf(g),edge=Math.min(w*.15,h*.15,152)
  const tone=id===2?'#47ebdd':id===3?'#9565ff':id===4?'#ff598d':g.signature.color
  c.save()
  c.globalAlpha=unit(p.special*4)*(p.active>0?.53:1)*(1-.33*(p.ads||0))
  for(const dir of [0,1]){
    c.save()
    if(dir){c.translate(w,0);c.scale(-1,1)}
    const band=c.createLinearGradient(0,0,edge,0)
    band.addColorStop(0,tone+'bf');band.addColorStop(.28,tone+'52')
    band.addColorStop(1,tone+'00')
    c.fillStyle=band;c.fillRect(0,0,edge,h)
    edges[id](c,edge,h,t,p.ads>=.5)
    c.restore()
  }
  c.restore()
}
