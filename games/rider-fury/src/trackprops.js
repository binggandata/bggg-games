import * as T from 'three'
import {Parts,group,paint,plane,unlit} from './model.js'

const pi=Math.PI,tau=2*pi
const lit=map=>new T.MeshBasicMaterial({map,side:T.DoubleSide})

// A repeating UV strip lets the light chase the rider up the ramp without redrawing the canvas.
function deckLights(jump){
  const map=paint(512,384,(c,w,h)=>{
    const edge=jump?'#ffdf22':'#13ffee',base=jump?'#ff5909':'#007dc2'
    const gradient=c.createLinearGradient(0,0,w,0)
    for(const [u,col] of [[0,edge],[.17,base],[.5,jump?'#ff8c0a':'#00c1c4'],[.83,base],[1,edge]])gradient.addColorStop(u,col)
    c.fillStyle=gradient;c.fillRect(0,0,w,h)
    for(const side of [1,-1]){
      c.save()
      if(side<0){c.translate(w,0);c.scale(-1,1)}
      c.fillStyle='#141d36';c.fillRect(0,0,45,h)
      c.fillStyle=edge;c.fillRect(3,0,5,h)
      c.fillStyle='#fcffff';c.fillRect(45,0,8,h)
      for(let i=-1;i<=4;i++){
        c.save();c.translate(12,i*h/4);c.transform(1,-1,0,1,0,0)
        c.fillStyle=edge;c.fillRect(0,0,26,52);c.restore()
      }
      c.restore()
    }
    function arrow(y,depth,color){
      c.fillStyle=color
      c.beginPath()
      c.moveTo(71,y+159);c.lineTo(w/2,y);c.lineTo(w-71,y+159)
      c.lineTo(w-71,y+159+depth);c.lineTo(w/2,y+depth);c.lineTo(71,y+159+depth)
      c.closePath();c.fill()
    }
    arrow(60,148,jump?'#a82b00':'#014992')
    arrow(44,142,edge)
    c.shadowBlur=22;c.shadowColor='#ffffce'
    arrow(30,111,'#fffefa')
  })
  map.wrapT=T.RepeatWrapping
  return lit(map)
}

// Follow the actual trajectory at both edges instead of laying a rectangular plane over a bend.
function deck(world,a,material){
  const g=group(world.root),probe=new T.Object3D()
  const pos=[],uv=[],tri=[],faces=[],sides=[]
  const n=Math.ceil(a.length),rise=a.height||0
  const at=(x,s,h)=>world.at(probe,x,s,h).position.toArray()
  for(let i=0;i<=n;i++){
    const f=i/n,s=a.s+f*a.length
    for(const sign of [-1,1]){
      const x=a.x+sign*a.width/2
      const top=at(x,s,.038+rise*f)
      pos.push(...top);uv.push(sign===1?1:0,f*Math.max(2,Math.round(a.length/3)))
      sides.push(...top,...at(x,s,-.05))
    }
    if(!i)continue
    const j=i*2
    tri.push(j-2,j-1,j,j-1,j+1,j)
    for(const k of [i*4,i*4+2])faces.push(k-4,k-3,k,k-3,k+1,k)
  }
  const k=n*4
  faces.push(k,k+1,k+2,k+1,k+2,k+3)
  function mesh(points,indices,mat){
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geo.setIndex(indices);g.add(new T.Mesh(geo,mat))
    return geo
  }
  mesh(pos,tri,material).setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  mesh(sides,faces,new T.MeshBasicMaterial({color:rise?0xa93a0c:0x06517b,side:T.DoubleSide}))
  return {g,start:a.s,end:a.s+a.length}
}

function halo(parent,hazard){
  const tex=paint(256,256,(c,w,h)=>{
    c.translate(w/2,h/2)
    const glow=c.createRadialGradient(0,0,0,0,0,127)
    glow.addColorStop(0,'#050915d4')
    glow.addColorStop(.51,hazard?'#ff500d55':'#8a41ee8c')
    glow.addColorStop(.71,hazard?'#ff93288c':'#08fcff8a')
    glow.addColorStop(1,'transparent')
    c.fillStyle=glow;c.fillRect(-128,-128,256,256)
    c.lineWidth=11;c.strokeStyle=hazard?'#ff6406':'#5a31ff'
    c.beginPath();c.arc(0,0,92,0,tau);c.stroke()
    c.lineWidth=7;c.strokeStyle=hazard?'#fff26d':'#9bffff'
    c.setLineDash([25,13]);c.beginPath();c.arc(0,0,92,0,tau);c.stroke()
  })
  return plane(parent,tex,2.58,2.58,0,.044,0,-pi/2)
}

function banana(){
  const g=group(),p=new Parts(),peel=group(g)
  halo(g,true)
  // Four curling lobes with pale flesh above and a saturated orange underside.
  for(let j=0;j<4;j++){
    const angle=j*pi/2+.71
    const point=(d,y,side)=>[Math.sin(angle)*d+Math.cos(angle)*side,y,Math.cos(angle)*d-Math.sin(angle)*side]
    const sections=[[.02,.32,.087],[.16,.28,.19],[.4,.119,.206],[.63,.094,.13],[.88,.166,.061],[.97,.246,.013]]
    const rows=sections.map(([d,y,w])=>[point(d,y,-w),point(d,y+w*.31,0),point(d,y,w),point(d,y-.071,0)])
    for(let face=0;face<4;face++){
      const points=[],v=(face+1)%4
      for(let i=1;i<rows.length;i++){
        const a=rows[i-1],b=rows[i]
        points.push(...a[face],...a[v],...b[face],...b[face],...a[v],...b[v])
      }
      const geo=new T.BufferGeometry()
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));geo.computeVertexNormals()
      p.add(geo,[0xffd50e,0xfff669,0xff9220,0xffad00][face],0,0,0)
    }
    p.ell(0x632411,...point(.96,.238,0),.039,.045,.04,0,0,0,6)
  }
  const stem=new T.CatmullRomCurve3([[0,.16,0],[-.048,.44,0],[-.01,.712,0],[.156,.924,0],[.36,1.034,0]].map(x=>new T.Vector3(...x)))
  const skin=new T.TubeGeometry(stem,12,.17,10,false)
  const v=skin.getAttribute('position')
  for(let i=0;i<=12;i++){
    const t=i/12,a=stem.getPointAt(t)
    for(let k=0;k<=10;k++){
      const n=i*11+k,scale=1.22-t*.83
      v.setXYZ(n,a.x+(v.getX(n)-a.x)*scale,a.y+(v.getY(n)-a.y)*scale,v.getZ(n)*scale)
    }
  }
  skin.computeVertexNormals()
  p.add(skin,0xffdf01,0,0,0)
  p.tube(0x47231a,[.33,1.018,0],[.42,1.066,0],.081,.064)
  p.build(peel)
  return g
}

function prize(){
  const g=group(),body=group(g),parts=new Parts()
  halo(g,false)
  const map=paint(256,256,c=>{
    const edge=c.createLinearGradient(0,0,256,256)
    edge.addColorStop(0,'#ffffae');edge.addColorStop(.25,'#56ffff');edge.addColorStop(.6,'#ff50f6');edge.addColorStop(1,'#feed6d')
    c.fillStyle=edge;c.fillRect(0,0,256,256)
    const fill=c.createLinearGradient(0,0,120,256)
    fill.addColorStop(0,'#07dff9');fill.addColorStop(.33,'#2452f8');fill.addColorStop(.73,'#6d11ca');fill.addColorStop(1,'#fa26c8')
    c.fillStyle=fill;c.fillRect(11,11,234,234)
    c.save();c.translate(128,128);c.rotate(pi/4)
    c.strokeStyle='#ffffff85';c.lineWidth=5;c.strokeRect(-67,-67,134,134);c.restore()
    c.beginPath()
    for(const [x,y] of [[131,28],[197,28],[147,102],[198,102],[75,233],[106,145],[58,145]])c.lineTo(x,y)
    c.closePath();c.strokeStyle='#170c70';c.lineWidth=14;c.lineJoin='round';c.stroke()
    c.fillStyle='#fff866';c.fill()
  })
  body.add(new T.Mesh(new T.BoxGeometry(1.24,1.24,1.24),lit(map)))
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])
    parts.add(new T.OctahedronGeometry(.132),0xffffff,x*.6,y*.6,z*.6)
  parts.build(body,unlit)
  return g
}

function ring(){
  const g=group(),p=new Parts()
  p.add(new T.TorusGeometry(1.98,.166,8,64),0xff8500,0,0,0)
  p.add(new T.TorusGeometry(1.93,.11,6,64),0xffcf11,0,0,.094)
  p.add(new T.TorusGeometry(1.9,.046,5,64),0xfff9c2,0,0,.187)
  p.add(new T.TorusGeometry(2.21,.032,5,64),0xffd437,0,0,0)
  for(let i=0;i<12;i++){
    const a=i*tau/12
    p.add(new T.TorusGeometry(2.068,.048,5,6,.236),0xfffb97,0,0,.133,0,0,a)
    if(i%3===0)p.add(new T.OctahedronGeometry(.24),0xfffdca,2.19*Math.cos(a),2.19*Math.sin(a),0,0,0,a)
  }
  p.build(g,unlit)
  return g
}

export class TrackProps{
  constructor(world,r){
    this.world=world
    this.jump=deckLights(true)
    this.boost=deckLights(false)
    this.decks=[...r.ramps.map(a=>deck(world,a,this.jump)),...r.pads.map(a=>deck(world,a,this.boost))]
    // Clones share immutable geometry and materials. Grow to peak visible count, then reuse.
    this.pool={bananas:[banana()],boxes:[prize()],rings:[ring()]}
    for(const models of Object.values(this.pool))world.root.add(models[0])
    this.update(r)
  }
  update(r){
    const t=r.time,s=r.p.s
    this.jump.map.offset.y=-(t*1.32%1)
    this.boost.map.offset.y=-(t*2.13%1)
    for(const {g,start,end} of this.decks)g.visible=start<s+227&&end>s-9
    for(const kind of ['bananas','boxes','rings']){
      const models=this.pool[kind]
      let used=0
      for(const item of r[kind]){
        if(item.taken||item.s<s-8||item.s>s+185)continue
        if(!models[used]){
          models.push(models[0].clone())
          this.world.root.add(models[used])
        }
        const g=models[used++],angle=t*3.2+item.s
        this.world.at(g,item.x,item.s,kind==='rings'?item.y:0)
        g.visible=true
        if(kind==='boxes'){
          const body=g.children[0]
          body.position.y=1.22+.126*Math.sin(angle)
          body.rotation.set(.17,t*.94+item.s,.18,'ZXY')
        }else if(kind==='bananas'){
          g.children[0].rotation.y=.22*Math.cos(angle)
          g.children[1].scale.setScalar(1+.072*Math.sin(angle))
        }else g.children[0].rotation.z=t*.84+item.s
      }
      for(let i=used;i<models.length;i++)models[i].visible=false
    }
  }
}
