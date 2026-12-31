import * as T from 'three'
import {ascendHeap} from './ascend.js'

// The training pads share their exact centres and radii with the rules and map.
// Keep the friendly pile behind the training centre. Leave all existing
// colliders unchanged, including the lift, combat lanes and C pedestal.
export const homes=[
  {x:0,z:15.9,r:2.5,name:'我方显卡集群'},
  {x:14.65,z:-20.65,r:2.5,name:'敌方显卡集群'}
]
const turn=2*Math.PI
const ink='#07171f',light='#f2ffff'

function paint(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function cross(c,x,y,s,color){
  c.fillStyle=color
  c.fillRect(x-s,y-s/3,s*2,s*2/3)
  c.fillRect(x-s/3,y-s,s*2/3,s*2)
}
function text(c,word,x,y,w,size,color){
  c.textAlign='center';c.textBaseline='middle'
  c.font='900 '+size+'px Arial,"PingFang SC","Microsoft YaHei",sans-serif'
  c.fillStyle=color;c.fillText(word,x,y,w)
}
function display(name,hue){
  return paint(1024,256,c=>{
    c.fillStyle=ink;c.fillRect(0,0,1024,256)
    c.fillStyle=hue;c.fillRect(15,14,227,228)
    cross(c,128,128,76,ink)
    text(c,name,635,81,706,111,light)
    text(c,'训练   /   回血  ·  净化',635,192,694,69,hue)
    c.fillStyle=hue
    for(let i=0;i<8;i++)c.fillRect(983,24+i*27,11,18)
  })
}

// The six impellers per bank are printed onto the replaceable card faces.
function cardFace(hue){
  return paint(512,224,c=>{
    c.fillStyle='#161f29';c.fillRect(0,0,512,224)
    for(let i=9;i<508;i+=7){c.fillStyle='#39424b';c.fillRect(i,6,2,210)}
    for(const y of [7,210]){
      c.fillStyle=hue;c.fillRect(0,y,512,6)
    }
    for(const x of [109,403]){
      c.save();c.translate(x,112)
      for(const [r,col] of [[104,'#909da7'],[100,ink],[95,hue],[92,'#070e17']]){
        c.beginPath();c.arc(0,0,r,0,turn);c.fillStyle=col;c.fill()
      }
      for(let i=0;i<9;i++){
        c.rotate(turn/9)
        const s=c.createLinearGradient(44,-29,48,25)
        s.addColorStop(0,'#a4b6c6');s.addColorStop(.4,'#4b606e');s.addColorStop(1,'#0d1922')
        c.fillStyle=s;c.beginPath();c.moveTo(15,-4)
        c.quadraticCurveTo(64,-50,88,-10);c.lineTo(80,21)
        c.quadraticCurveTo(57,5,15,8);c.fill()
      }
      c.fillStyle=ink;c.beginPath();c.arc(0,0,24,0,turn);c.fill()
      cross(c,0,0,15,hue);c.restore()
    }
    c.fillStyle=ink;c.fillRect(202,55,108,114)
    text(c,'RTX',256,96,98,45,light);text(c,'GPU',256,142,98,29,hue)
  })
}

function pad(hue){
  return paint(512,512,c=>{
    c.translate(256,256)
    const fill=c.createRadialGradient(0,0,0,0,0,256)
    for(const [u,alpha] of [[0,'6a'],[.65,'25'],[.91,'5e'],[1,'df']])fill.addColorStop(u,hue+alpha)
    c.beginPath();c.arc(0,0,256,0,turn);c.fillStyle=fill;c.fill()
    for(const [r,col,w] of [[250,light,6],[218,hue,3],[111,hue,4]]){
      c.beginPath();c.arc(0,0,r,0,turn);c.lineWidth=w;c.strokeStyle=col;c.stroke()
    }
    for(let i=0;i<64;i++){
      c.rotate(turn/64)
      c.fillStyle=i%8?hue:light;c.fillRect(-5,224,10,i%8?10:18)
      if(i%8===0)cross(c,0,177,18,light)
    }
    cross(c,0,0,85,ink);cross(c,0,0,75,light)
  })
}
function halo(hue){
  // One wraparound film for the luminous perimeter, including the inner view.
  const map=paint(256,256,c=>{
    const fill=c.createLinearGradient(0,256,0,0)
    for(const [u,alpha] of [[0,'df'],[.14,'68'],[.65,'15'],[1,'00']])fill.addColorStop(u,hue+alpha)
    c.fillStyle=fill;c.fillRect(0,0,256,256)
    for(let i=0;i<7;i++){
      c.fillStyle=hue+'4f'
      const h=82+(i*137)%152
      c.fillRect(20+i*37,256-h,3,h)
    }
    cross(c,128,122,18,hue);cross(c,128,122,15,light)
  })
  map.wrapS=T.RepeatWrapping;map.repeat.x=9
  return map
}

function build(group,home,i){
  const hue=i?'#ff6855':'#39faff'
  const node=new T.Group()
  node.name=home.name
  group.add(node)
  function panel(map,x,y,z,w,h,flat=false){
    const m=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({
      map,transparent:flat,depthWrite:!flat
    }))
    m.position.set(x,y,z)
    if(flat)m.rotation.x=-Math.PI/2
    node.add(m);return m
  }
  const sx=i?13.55:0,sy=i?2.32:1.78,sz=i?-23.53:10.87
  // Countersunk trays, end caps and backlit status bars in a single batch.
  const parts=[]
  const box=(x,y,z,w,h,d,color)=>parts.push([x,y,z,w,h,d,color])
  box(sx,sy,sz-.07,4.37,1.17,.13,'#384752')
  panel(display(home.name,hue),sx,sy,sz,4.28,1.07)
  const M=new T.Matrix4(),C=new T.Color()
  if(!i)ascendHeap(node,home,paint,text)
  else{
    const cy=1.06,cz=-23.47,cw=1.51
    box(sx,cy,cz-.083,3*cw+.09,.98,.157,ink)
    const blades=new T.InstancedMesh(new T.PlaneGeometry(cw-.10,.80),
      new T.MeshBasicMaterial({map:cardFace(hue)}),3)
    for(let j=-1;j<=1;j++){
      const x=sx+j*cw
      box(x,cy,cz,cw-.048,.86,.055,'#657680')
      blades.setMatrixAt(j+1,M.makeTranslation(x,cy,cz+.03))
      for(const s of [-1,1]){
        box(x,cy+s*.46,cz,cw-.09,.035,.075,hue)
        box(x+s*(cw/2-.05),cy,cz+.04,.065,.63,.05,'#384653')
      }
    }
    node.add(blades)
  }
  const steel=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length)
  parts.forEach(([x,y,z,w,h,d,color],idx)=>{
    steel.setMatrixAt(idx,M.makeScale(w,h,d).setPosition(x,y,z))
    steel.setColorAt(idx,C.set(color))
  })
  node.add(steel)
  const {x,z,r}=home
  const floor=panel(pad(hue),x,.015,z,2*r,2*r,true)
  const wall=new T.Mesh(new T.CylinderGeometry(r,r,1,72,1,true),new T.MeshBasicMaterial({
    map:halo(hue),side:T.DoubleSide,transparent:true,depthWrite:false
  }))
  wall.material.forceSinglePass=true
  wall.position.set(x,0,z)
  node.add(wall)
  return (t,on)=>{
    const pulse=.5+.5*Math.sin(t*4)
    floor.material.opacity=on?1:.76+.14*pulse
    const height=on?1.74+.46*pulse:.36+.14*pulse
    wall.scale.y=height;wall.position.y=height/2
    wall.material.opacity=on?.92:.58
    wall.rotation.y=t*(on?.44:.08)
  }
}

export function createClusters(scene){
  const group=new T.Group()
  group.name='GPU training'
  group.visible=false;scene.add(group)
  let states
  function reset(enabled){
    group.visible=!!enabled
    if(!enabled)return
    if(!states)states=homes.map((home,i)=>build(group,home,i))
    for(const draw of states)draw(0,false)
  }
  function update(g){
    if(!!g.lab!==group.visible)reset(g.lab)
    if(!group.visible)return
    states[0](g.t,g.team.some(training))
    states[1](g.t,g.bots.some(training))
  }
  const training=u=>u.training&&u.hp>0
  return {update,reset}
}
