import * as T from 'three'
import {Parts,paint,group,plane,matte,unlit,shadow} from './model.js'
import {TrackProps} from './trackprops.js'
const PI=Math.PI
import {height,pitch,heading,point,corners,curvature} from './routes.js'
import {palettes,scenery} from './scenery.js'
function asphalt(pal){
  const t=paint(1024,2048,(c,w,h)=>{
    c.fillStyle=pal.road;c.fillRect(0,0,w,h)
    for(let i=0;i<16;i++){
      let g=c.createLinearGradient(i*64,0,i*64+64,0)
      g.addColorStop(0,'#00000002');g.addColorStop(.5,'#04091126');g.addColorStop(1,'#ffffff02')
      c.fillStyle=g;c.fillRect(i*64,0,64,h)
    }
    for(let i=0;i<1300;i++){
      c.fillStyle=i%2?'#00000018':'#ffffff0d'
      c.fillRect(Math.random()*w,Math.random()*h,Math.random()*3,Math.random()*290+20)
    }
    for(let side=0;side<2;side++){
      c.fillStyle='#fafafa';c.fillRect(side?967:46,0,11,h)
      c.fillStyle=pal.rail;c.fillRect(side?986:0,0,38,h)
      c.fillStyle=pal.line
      for(let i=0;i<16;i++)c.fillRect(side?986:0,i*128,38,64)
      if(pal===palettes[3]){
        for(let i=0;i<16;i++){
          c.fillStyle=['#ee282e','#ffffff','#13bc65'][i%3]
          c.fillRect(side?986:0,i*128,38,128)
        }
        const glow=c.createLinearGradient(side?w:0,0,side?w-311:311,0)
        glow.addColorStop(0,side?'#ef249967':'#17d9ed67')
        glow.addColorStop(1,'transparent')
        c.fillStyle=glow;c.fillRect(side?w-311:0,0,311,h)
      }
    }
    for(let x of [281,512,743])for(let j=0;j<4;j++){
      c.fillStyle='#ffffffbd';c.fillRect(x-4,j*512,8,135)
      c.fillStyle='#ffda61';c.fillRect(x-4,j*512+368,8,8)
    }
    const data=c.getImageData(0,0,w,h)
    for(let i=0;i<data.data.length;i+=4){
      const n=(Math.random()-.5)*32
      for(let k=0;k<3;k++)data.data[i+k]+=n
    }
    c.putImageData(data,0,0)
  })
  t.wrapT=T.RepeatWrapping;return t
}
const step=2,from=-32
function ribbon(parent,k,end,ax,ay,bx,by,mat,repeat=32){
  const xyz=[],uv=[],idx=[]
  for(let s=from,i=0;s<=end+350;s+=step,i+=2){
    const a=point(s,k,ax),b=point(s,k,bx),base=height(s,k)
    xyz.push(a.x,base+ay,a.z,b.x,base+by,b.z);uv.push(0,s/repeat,1,s/repeat)
    if(i)idx.push(i-2,i-1,i,i-1,i+1,i)
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(idx)
  mat.side=T.DoubleSide
  const mesh=new T.Mesh(geo,mat);parent.add(mesh)
  mesh.frustumCulled=false
  return geo
}
// Only the outside of a bend carries direction boards. Aim them back at
// approaching riders, where the road is still partly hidden by the apex.
function directionBoard(dir){
  const p=new Parts()
  for(const x of [-.82,.82])p.box(0x35364b,x,.99,0,.094,1.98,.1)
  p.box(0xffce28,0,1.83,0,2.68,1.44,.13)
  p.box(0x101423,0,1.83,.073,2.55,1.32,.035)
  for(const x of [-.82,0,.82])for(const y of [-1,1]){
    p.box(0xffdf32,x,1.83+y*.213,.104,.245,.79,.046,0,0,dir*y*.83)
  }
  return p.build(null,unlit)
}
function turnBoards(world){
  const boards=[]
  for(const dir of [-1,1]){
    const prototype=directionBoard(dir)
    for(const c of corners[world.k]){
      if(c.dir!==dir)continue
      for(let s=c.start-23;s<c.end-3;s+=13){
        const obj=prototype.clone()
        world.at(obj,-dir*8.96,s)
        obj.rotation.x=0
        obj.rotation.y+=dir*.47
        world.root.add(obj)
        boards.push({obj,s,side:-dir})
      }
    }
  }
  return boards
}
function arch(world,s,finish){
  const g=world.at(group(world.root),0,s)
  const p=new Parts()
  for(const i of [-1,1]){
    p.box(0x202332,i*7.88,3,0,.43,6,.71)
    p.box(0xf7ca21,i*7.88,1.9,0,.53,3.8,.82)
  }
  p.box(0x151825,0,5.8,0,16.4,1.7,.72)
  p.build(g)
  const map=paint(1536,160,(c,w,h)=>{
    c.fillStyle='#121625';c.fillRect(0,0,w,h)
    c.fillStyle=finish?'#ffcf09':'white';c.font='italic 1000 134px Arial';c.textAlign='center'
    c.fillText(finish?'FINISH':'RIDER  FURY',w/2,126)
    for(const x of [0,w-240])for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i+j)%2===0)c.fillRect(x+i*40,j*40,40,40)
  })
  plane(g,map,16,1.6,0,5.8,.37)
  const check=paint(512,64,c=>{for(let i=0;i<32;i++)for(let j=0;j<4;j++){
    c.fillStyle=(i+j)%2?'#1e2028':'#fbfaf5';c.fillRect(i*16,j*16,16,16)
  }})
  plane(g,check,15,1.6,0,.013,0,-PI/2)
}
function car(kind){
  const g=group(),p=new Parts(),c=[0xffad08,0x0089c9,0x9ca3ab,0xf9fafa,0xb53948][kind]
  p.hull(c,[[-2.09,.23,.82,.911],[-1.76,.19,.976,1],[-.829,.19,1.08,1],[1.84,.214,1.05,.997],[2.1,.316,.997,.94]])
  p.hull(0x233143,[[-.984,.965,1.073,.858],[-.18,1.01,1.554,.868],[1.062,1,1.544,.842],[1.799,1,1.046,.766]])
  p.box(c,0,1.526,.42,1.473,.114,1.37)
  p.box(0x141927,0,.35,2.08,1.749,.108,.125)
  p.box(0xfaffff,0,.68,2.115,.502,.225,.046)
  for(const d of [-1,1]){
    p.box(0xffffcf,d*.61,.759,-2.075,.5,.167,.069)
    p.box(0xff1515,d*.64,.827,2.11,.495,.146,.064)
    for(const z of [-1.24,1.319])p.tube(0x151821,[.684*d,.353,z],[.993*d,.353,z],.36,.36,12)
  }
  p.build(g,matte);shadow(g,3.57,5.8);return g
}
function pickup(kind){
  const g=group(),p=new Parts(),green=kind==='hp',color=green?0x21e388:0x24dffa
  p.add(new T.TorusGeometry(.634,.071,5,20),color,0,0,0)
  p.tube(0x10243f,[0,0,-.098],[0,0,.006],.61,.61,20)
  if(green){
    p.box(0xffffff,0,0,.08,.265,.824,.14)
    p.box(0xffffff,0,0,.08,.82,.262,.14)
  }else{
    p.box(color,-.07,.132,.063,.223,.613,.093,0,0,-.54)
    p.box(color,.064,-.132,.063,.223,.611,.093,0,0,-.54)
    p.box(color,0,0,.084,.507,.163,.103)
  }
  p.build(g,unlit)
  return g
}
export class World{
  constructor(root,r){
    this.root=root;this.k=r.track.curve;this.pal=palettes[r.id]
    const {pal,k}=this,end=r.track.len
    this.geo=[]
    const strip=(...a)=>this.geo.push(ribbon(root,k,end,...a))
    strip(-8,0,8,0,new T.MeshBasicMaterial({map:asphalt(pal)}))
    // A wide ribbon folds over itself inside a hairpin. Keep both verges
    // narrower than the smallest radius, then join them to a low plain.
    this.boards=turnBoards(this)
    const ground=new T.MeshBasicMaterial({color:pal.ground})
    this.plain=new T.Mesh(new T.PlaneGeometry(700,700),ground)
    this.plain.rotation.x=-PI/2;root.add(this.plain)
    this.floorY=k===0?-13:k===2?-5:-1
    strip(-32,-.46,32,-.46,ground)
    for(const side of [-1,1]){
      strip(32*side,-.46,41*side,this.floorY*2.1,ground)
      const x=8.21*side
      strip(x-.17,-.5,x+.17,.04,new T.MeshBasicMaterial({color:pal.post}))
      strip(x,.16,x,.7,new T.MeshBasicMaterial({color:pal.rail}))
      strip(x-.12,.675,x+.12,.7,new T.MeshBasicMaterial({color:pal.line}))
      strip(x-.036*side,.36,x-.036*side,.44,new T.MeshBasicMaterial({color:pal.post}))
    }
    arch(this,-6,false);arch(this,end,true)
    this.scenery=[]
    for(let j=0;j<15;j++)for(const s of [-1,1]){
      const g=scenery(r.id,pal,j,s,r.track);root.add(g);this.scenery.push({j,g,side:s})
    }
    this.cars=r.cars.map(c=>car(c.kind));this.items=r.items.map(a=>pickup(a.kind))
    root.add(...this.cars,...this.items)
    this.mines=Array.from({length:7},()=>{const m=new Parts()
      m.tube(0x28293c,[0,.01,0],[0,.19,0],.55,.43)
      m.ell(0xff3044,0,.18,0,.29,.17,.29)
      return m.build(root,unlit)
    })
    this.props=new TrackProps(this,r)
  }
  at(obj,x,s,y=0){
    const pos=point(s,this.k,x)
    obj.position.set(pos.x,y+height(s,this.k),pos.z)
    obj.rotation.order="YXZ"
    obj.rotation.x=pitch(s,this.k)
    obj.rotation.y=-heading(s,this.k)
    return obj
  }
  update(r){
    this.props.update(r)
    const pos=point(r.p.s,this.k)
    this.plain.position.set(pos.x,this.floorY,pos.z)
    for(const {obj,s} of this.boards)obj.visible=s>r.p.s-12&&s<r.p.s+250
    const start=Math.floor((r.p.s-20)/20)
    for(const entry of this.scenery){
      const {j,g,side}=entry
      const s=(j+Math.ceil((start-j)/15)*15)*20
      if(s!==entry.s){
        entry.s=s
        // Separate long modules on the inside of tight curves.
        g.scale.z=1-Math.max(0,curvature(s,this.k)*side)*15
        this.at(g,0,s)
        if(g.pennant)g.pennant.visible=!this.boards.some(b=>b.side===side&&Math.abs(b.s-s)<4)
      }
      if(g.rotor)g.rotor.rotation.z=r.time*.65+j
    }
    for(const geo of this.geo)geo.setDrawRange(Math.floor((r.p.s-from-16)/step)*6,6*340/step)
    r.cars.forEach((c,i)=>{
      const g=this.cars[i];g.visible=c.s>r.p.s-10&&c.s<r.p.s+255&&c.s<r.track.len-17
      if(g.visible)this.at(g,c.x,c.s).rotation.y+=c.v<0?Math.PI:0
    })
    r.items.forEach((a,i)=>{
      const g=this.items[i];g.visible=!a.taken&&a.s>r.p.s-6&&a.s<r.p.s+245
      if(g.visible)this.at(g,a.x,a.s,1.02+.14*Math.sin(r.time*4+i)).rotation.y+=Math.sin(r.time*4)*.48
    })
    this.mines.forEach((g,i)=>{const m=r.mines[i];g.visible=!!m;if(m)this.at(g,m.x,m.s)})
  }
}
