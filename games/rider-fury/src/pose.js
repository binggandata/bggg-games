import * as T from 'three'
import {group,Parts,unlit} from './model.js'
import {moves,KICK,FIST,phase} from './combat.js'

const pi=Math.PI, axis=new T.Vector3(), tmp=new T.Vector3(), origin=new T.Vector3()
function bend(bone,start,x,y,z,f){
  // Blend from the rest vector to a normalized target, then solve the next joint.
  axis.copy(bone.axis).lerp(tmp.set(x,y,z).normalize(),f).normalize()
  bone.mesh.position.copy(start)
  bone.mesh.quaternion.setFromUnitVectors(bone.axis,axis)
  return bone.end.copy(start).addScaledVector(axis,bone.length)
}
function smooth(t){
  const v=Math.max(0,Math.min(1,t))
  return v*v*(3-2*v)
}
function arsenal(parent){
  const rack=group(parent),gears=[]
  for(let w=0;w<4;w++){
    const mount=group(rack),part=new Parts()
    gears.push(mount)
    part.tube(0x202335,[-.107,0,0],[.19,0,0],.038)
    for(let j=-1;j<3;j++)part.tube(0xffb327,[j*.063,0,0],[j*.063+.021,0,0],.04)
    if(!w){
      for(let j=0;j<17;j++){
        const t=j/16
        part.add(new T.TorusGeometry(.053,.017,5,10).scale(1.46,1,1),j%2?0xe6f1ff:0x8092a8,.19+t*2,-.17*Math.sin(t*pi),.3*t*t,j%2?1.13:0,0,-.25*Math.cos(t*pi))
      }
      part.ell(0xff7a15,2.26,0,.312,.137,.125,.124)
      part.tube(0x393645,[2.237,0,.31],[2.291,0,.31],.144)
    }else if(w===1){
      part.tube(0xffb044,[.155,0,0],[1.07,0,0],.035,.079)
      part.tube(0xf7fbff,[.86,0,0],[.95,0,0],.078)
      part.tube(0x263241,[.98,0,0],[1.014,0,0],.08)
    }else if(w===2){
      part.tube(0x202941,[.14,0,0],[.87,0,0],.067)
      for(let j=0;j<5;j++)part.tube(0x27faff,[.31+j*.137,0,0],[.373+j*.137,0,0],.072)
    }else{
      part.tube(0xd0dae3,[.14,0,0],[1.036,0,0],.045)
      part.box(0x252c40,.98,0,0,.263,.454,.26)
      part.box(0xff6332,.98,0,0,.277,.16,.277)
      for(const i of [-1,1])part.box(0xb2bccc,.98,i*.227,0,.277,.065,.28)
    }
    part.build(mount,w===2?unlit:undefined)
  }
  rack.gears=gears
  return rack
}
function fall(m,a,age){
  const d=m.driverRoot,f=smooth(age/.43),side=a.spin
  if(d.parent!==m.root)m.root.add(d)
  // Roll the rider about the hips, traveling beyond the slower sliding motorcycle.
  const lift=Math.max(0,Math.sin(Math.min(pi,age*5.4)))*.65+.12*Math.max(0,Math.sin((age-.58)*14))*(age>.58&&age<.8)
  d.rotation.set(-f*1.47,side*f*1.16,side*(Math.sin(f*pi)*.66+.18*f),'YXZ')
  d.position.set(-side*f*1.14,1+lift-f*.55,-1.5*f).sub(tmp.set(0,1,0).applyQuaternion(d.quaternion))
  m.tilt.rotation.z=-side*smooth(age/.32)*1.4
  m.tilt.position.y=f*.22
  m.tilt.rotation.y=side*smooth(age/.95)*1.68
}
export function pose(m,a,i,t,boost){
  const s=a.side,w=a.swing,u=phase(a),kick=w===KICK
  const open=smooth(u/.8)*(1-smooth((u-1.18)/.82))
  const drive=smooth((u-.38)/.61)*(1-smooth((u-1.09)/.63))
  const flinch=Math.sin(a.hit*10)*a.spin,crash=a.out>0
  const aim=drive*(a.aim||0)
  const tumble=crash?smooth(((i?2.2:2.6)-a.out)/.26):0
  const d=m.driverRoot
  if(crash)fall(m,a,(i?2.2:2.6)-a.out)
  else{
    if(d.parent!==m.tilt)m.tilt.add(d)
    d.position.set(kick?s*.112*drive:0,0,0)
    d.rotation.set(0,0,0)
    m.tilt.rotation.set(0,0,-a.lean*.68-flinch*.23+Math.sin(a.hit*63)*a.hit*.22)
    m.tilt.position.y=.045*Math.abs(a.lean)
  }
  m.upper.rotation.x=(m.electric?.31+boost*.069:i?.05:.11+boost*.21)+Math.sin(t*32)*.006+open*.28+a.hit*.47
  m.upper.rotation.z=-a.lean*.25-flinch*.42+s*open*(kick?.53:-.21)
  m.upper.rotation.y=kick?0:s*(open*.56-drive*.69)
  m.jet.visible=!!(a.nitro||a.surge)&&Math.cos(t*48)>-.75
  for(const wheel of m.wheels)wheel.rotation.x=-a.s/.339
  if(!m.rack)m.rack=arsenal(m.upper)
  const show=u>0&&w!==FIST&&!kick&&!crash&&moves[w]
  m.rack.visible=!!show
  for(let j=0;j<2;j++){
    const sign=j?1:-1,active=sign===s
    const leg=m.legs[j],arm=m.arms[j]
    const raise=crash?tumble*(.47+sign*a.spin*.24):active&&kick?open:0,extend=crash?tumble*.4:active&&kick?drive:0
    const knee=bend(leg.upper,leg.upper.start,sign*(.65+.35*extend),.32-.18*extend,-.84+.72*extend-aim,raise)
    const heel=bend(leg.lower,knee,sign*(.35+.65*extend),-.8+.94*extend,.44-.64*extend-aim,raise)
    leg.boot.position.copy(heel)
    leg.boot.rotation.set(-raise*.31,sign*.18*raise,sign*extend*1.62)
    const lift=crash?tumble*(.62-sign*a.spin*.21):active&&!kick?open:0
    const elbow=bend(arm.top,origin,sign,.25-.37*drive,.83-.92*drive-aim,lift)
    const hand=bend(arm.fore,elbow,sign*(.43+.57*drive),.88-.88*drive,-.25-.12*drive-aim,lift)
    arm.rotation.x=(m.electric?.19:0)*(1-lift)
    if(active&&show){
      const rack=m.rack
      rack.gears.forEach((g,id)=>g.visible=w===id)
      rack.position.copy(arm.position).add(hand)
      const follow=smooth((u-1)/.7)
      rack.rotation.set(0,(s<0?pi:0)+s*(-.9*(1-drive)+follow*1.98+aim),1.26*(1-drive)-follow*1.85,'YXZ')
      rack.scale.setScalar(.23+open*.77)
    }
  }
}
