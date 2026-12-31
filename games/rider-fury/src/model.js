import {scooter,costume,print} from './custom.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const PI=Math.PI,white=0xfffaf2,black=0x101322,rubber=0x14161d,metal=0x9fabbb,steel=0x444b5b,gold=0xffae28,navy=0x142458
const surface=new T.MeshPhongMaterial({vertexColors:true,shininess:36,specular:0x333339,side:T.DoubleSide})
export const matte=new T.MeshLambertMaterial({vertexColors:true,flatShading:true,side:T.DoubleSide})
export const unlit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
export function group(parent){
  const obj=new T.Group()
  if(parent)parent.add(obj)
  return obj
}
// Bake small colored parts into a single static mesh per moving component.
export class Parts{
  parts=[]
  add(geo,c,x,y,z,rx=0,ry=0,rz=0){
    if(geo.index)geo=geo.toNonIndexed()
    geo.deleteAttribute('uv')
    geo.rotateX(rx);geo.rotateY(ry);geo.rotateZ(rz);geo.translate(x,y,z)
    const color=new T.Color(c)
    const a=new Float32Array(geo.attributes.position.count*3)
    for(let i=0;i<a.length;i+=3)color.toArray(a,i)
    geo.setAttribute('color',new T.BufferAttribute(a,3))
    this.parts.push(geo)
  }
  box(c,x,y,z,w,h,d,...rot){this.add(new T.BoxGeometry(w,h,d),c,x,y,z,...rot)}
  ell(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,n=12){this.add(new T.SphereGeometry(1,n,Math.max(5,n/2)).scale(w,h,d),c,x,y,z,rx,ry,rz)}
  tube(c,a,b,r,R=r,n=10){
    const v=new T.Vector3(...a),u=new T.Vector3(...b).sub(v)
    const g=new T.CylinderGeometry(R,r,u.length(),n)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),u.normalize()))
    this.add(g,c,...a.map((n,i)=>(n+b[i])/2))
  }
  // bodywork defined by cross-sections [longitudinal position, bottom, top, half-width]
  hull(c,rings,dx=0){
    const points=rings.map(([z,l,h,w])=>[
      [dx-w*.72,l,z],[dx+w*.72,l,z],[dx+w,l+(h-l)*.42,z],[dx+w*.72,h,z],[dx-w*.72,h,z],[dx-w,l+(h-l)*.42,z]])
    const vertices=[]
    for(let j=1;j<points.length;j++)for(let i=0;i<6;i++){
      const a=points[j-1],b=points[j],k=(i+1)%6
      vertices.push(...a[i],...b[i],...b[k],...a[i],...b[k],...a[k])
    }
    for(const face of [points[0],points.at(-1).slice().reverse()]){
      for(let j=1;j<5;j++)vertices.push(...face[0],...face[j],...face[j+1])
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geo.computeVertexNormals()
    this.add(geo,c,0,0,0)
  }
  build(parent,material=surface){
    const geo=mergeGeometries(this.parts)
    const obj=new T.Mesh(geo,material)
    if(parent)parent.add(obj)
    this.parts=[]
    return obj
  }
}
export function paint(w,h,fn){
  const el=document.createElement('canvas');el.width=w;el.height=h
  fn(el.getContext('2d'),w,h)
  const tex=new T.CanvasTexture(el);tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=4
  return tex
}
export function plane(parent,map,w,h,x,y,z,rx=0,ry=0,rz=0,opacity=1){
  const mat=new T.MeshBasicMaterial({map,transparent:true,opacity,depthWrite:false})
  const obj=new T.Mesh(new T.PlaneGeometry(w,h),mat)
  obj.position.set(x,y,z);obj.rotation.set(rx,ry,rz);parent.add(obj)
  return obj
}
function label(str,color,bg,w=256,h=128){
  return paint(w,h,ctx=>{
    ctx.fillStyle=bg;ctx.fillRect(0,0,w,h)
    ctx.fillStyle=color;ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='italic 1000 '+h*.98+'px Arial';ctx.fillText(str,w*.48,h*.55,w*.95)
  })
}
export function shadow(parent,w,h,x=0,z=0,opacity=.94){
  return plane(parent,paint(64,64,c=>{
    const g=c.createRadialGradient(32,32,0,32,32,32)
    g.addColorStop(0,'rgba(4,6,14,.95)');g.addColorStop(.63,'rgba(5,8,20,.53)');g.addColorStop(1,'rgba(5,7,20,0)')
    c.fillStyle=g;c.fillRect(0,0,64,64)
  }),w,h,x,.016,z,-PI/2,0,0,opacity)
}
function wheel(root,z,front,hero,trim){
  const p=new Parts(),width=front?.079:.114
  const n=hero?44:16
  const geo=new T.LatheGeometry([[.225,-width*.83],[.276,-width],[.312,-width*.89],[.335,-width*.54],[.341,0],[.335,width*.54],[.312,width*.89],[.276,width],[.225,width*.83]].map(a=>new T.Vector2(...a)),n)
  p.add(geo,rubber,0,0,0,0,0,PI/2)
  p.tube(steel,[-.14,0,0],[.14,0,0],.045)
  for(let i=0;i<6;i++){
    const a=PI*2*i/6
    p.box(steel,0,.13*Math.cos(a),.13*Math.sin(a),.055,.23,.036,a+.24)
  }
  for(const side of [-1,1]){
    const x=width*side
    p.add(new T.TorusGeometry(.224,.022,6,n),black,x*.7,0,0,0,PI/2)
    p.add(new T.TorusGeometry(.23,.007,5,n),trim,x*.94,0,0,0,PI/2)
    if(!hero)continue
    const r=front?.156:.12
    p.tube(metal,[x*.94,0,0],[x,0,0],r,r,28)
    p.tube(steel,[x,0,0],[x*1.02,0,0],r*.7,r*.7,20)
    for(let i=0;i<15;i++){
      const a=PI*2*i/15, l=r*.86
      p.tube(black,[x,l*Math.cos(a),l*Math.sin(a)],[x*1.04,l*Math.cos(a),l*Math.sin(a)],.009,.009,5)
    }
  }
  const wheel=p.build(root);wheel.position.set(0,.342,z);return wheel
}
export function motorcycle(parent,spec,driver=true,hero=true){
  const root=group(parent), tilt=group(root),frame=group(tilt),p=new Parts()
  const {color:red,trim:blue,no}=spec
  const wheels=[wheel(frame,-.75,true,hero,red),wheel(frame,.74,false,hero,red)]
  const number=label(no,'#142758','#fffdf4',184,132)
  const brand=label(spec.police?'POLICE':no===53?'ZXMOTO':'FURY','#ffffff','transparent',480,104)
  if(spec.electric)scooter(frame,p,wheels,spec)
  else{
  p.hull(black,[[-.64,.33,.72,.15],[-.32,.19,.93,.27],[.18,.18,.82,.26],[.49,.54,.76,.14],[.9,.91,.98,.12]])
  p.hull(red,[[-.58,.73,.93,.20],[-.32,.7,1.045,.265],[-.08,.67,1.018,.24],[.15,.72,.862,.176]])
  p.hull(black,[[.036,.767,.868,.15],[.24,.78,.86,.177],[.51,.86,.983,.21],[.75,.94,.99,.12]])
  p.hull(red,[[.29,.724,.82,.15],[.59,.815,1.01,.23],[.94,.974,1.052,.166],[1,.996,1.028,.125]])
  p.hull(blue,[[.33,.731,.765,.147],[.62,.824,.914,.222],[.94,.969,1.005,.172]])
  p.hull(black,[[-1.048,.86,.925,.104],[-.89,.744,1.035,.268],[-.61,.714,1.12,.31]])
  p.hull(red,[[-1.09,.89,.937,.116],[-.9,.818,1.07,.308],[-.62,.80,1.147,.314],[-.48,.71,.93,.285]])
  p.hull(0x24394c,[[-.9,1.039,1.055,.143],[-.68,1.083,1.19,.177],[-.46,1.118,1.25,.144]])
  p.hull(red,[[-1.08,.534,.594,.06],[-.83,.62,.718,.109],[-.61,.59,.68,.112],[-.476,.446,.534,.092]])
  p.tube(steel,[-.375,.982,-.406],[.375,.982,-.406],.025)
  p.tube(metal,[0,.99,-.135],[0,1.036,-.135],.068)
  for(const side of [-1,1]){
    const s=side
    p.tube(steel,[.145*s,.34,.74],[.158*s,.48,.05],.036,.077)
    p.tube(metal,[.163*s,.52,.18],[.145*s,.344,.72],.027,.012)
    p.tube(steel,[.14*s,.34,-.75],[.14*s,.95,-.503],.023)
    p.tube(gold,[.14*s,.472,-.703],[.14*s,.951,-.5],.036)
    p.box(red,.126*s,.411,-.622,.055,.139,.07,.21)
    p.tube(steel,[.27*s,.397,.34],[.105*s,.55,.18],.022)
    p.tube(metal,[.2*s,.564,.17],[.14*s,.88,.616],.023)
    p.tube(0x292f40,[.22*s,.453,.067],[.269*s,.453,.067],.119)
    p.tube(metal,[.27*s,.453,.067],[.278*s,.453,.067],.087)
    p.tube(black,[.28*s,.453,.067],[.282*s,.453,.067],.076)
    p.hull(red,[[-.89,.768,.92,.022],[-.66,.69,1.003,.084],[-.416,.35,.938,.105],[-.16,.51,.846,.085],[.08,.69,.804,.055]],.215*s)
    p.hull(blue,[[-.616,.294,.45,.023],[-.492,.23,.654,.065],[-.364,.196,.669,.093],[.01,.187,.5,.076],[.257,.251,.35,.026]],.223*s)
    p.hull(white,[[-.587,.49,.58,.034],[-.4,.651,.717,.081],[-.079,.737,.773,.02]],.247*s)
    p.hull(navy,[[-.49,.245,.314,.051],[-.356,.182,.298,.081],[.245,.205,.34,.046]],.215*s)
    p.box(black,s*.337,.98,-.406,.11,.046,.055)
    p.box(black,s*.212,.912,-.992,.197,.072,.047,.21,-s*.45,s*.22)
    p.box(0xfffbd1,s*.217,.917,-1.018,.152,.026,.02,.21,-s*.45,s*.22)
    p.box(black,s*.142,.926,.849,.06,.045,.239,-.36)
    p.box(0xfe0b16,s*.089,.967,.951,.16,.044,.041,0,s*.23,s*.21)
    p.box(0xff9060,s*.091,.968,.969,.134,.017,.02,0,s*.23,s*.21)
    if(hero)plane(frame,brand,.387,.076,.324*s,.44,-.303,0,s*PI/2,s*.16)
  }
  p.tube(steel,[.22,.242,.046],[.289,.387,.501],.045)
  p.tube(black,[.282,.358,.387],[.3,.629,.943],.064,.098)
  p.tube(metal,[.288,.381,.448],[.304,.606,.897],.067,.092)
  p.tube(steel,[.303,.594,.88],[.307,.618,.922],.094)
  p.tube(black,[.30,.626,.94],[.30,.646,.979],.069)
  p.tube(0x06070a,[.30,.64,.972],[.30,.657,.989],.056)
  plane(frame,number,.241,.174,0,1.014,-1.011,.959,PI)
  plane(frame,number,.173,.115,0,1.05,.858,-1.67)
  if(spec.police)for(const d of [-1,1]){
    p.box(white,d*.308,.788,.694,.24,.32,.52)
    p.box(navy,d*.308,.805,.705,.247,.106,.52)
    p.box(black,d*.308,.945,.694,.248,.043,.535)
  }
  p.build(frame)
  }
  const shade=shadow(root,1.3,2.7)
  const flame=new Parts()
  flame.tube(0x35bcff,[.3,.649,.974],[.315,.883,1.69],.073,.001)
  flame.tube(0xe5ffff,[.3,.649,.98],[.307,.760,1.42],.067,.013)
  const jet=flame.build(tilt,unlit);jet.visible=false
  let upper,driverRoot,arms=[],legs=[]
  if(driver){
    const service=spec.uniform
    const red=service?spec.skin.suit:spec.color
    const blue=service?spec.skin.accent:spec.trim
    const pants=service||spec.electric?0x1e2430:red
    driverRoot=group(tilt)
    const hips=new Parts()
    for(const s of [-1,1]){
      const ev=spec.electric
      const hip=[s*.122,.922,.244]
      const knee=ev?[s*.198,.785,-.212]:[s*.33,.634,-.103]
      const ankle=ev?[s*.176,.401,-.125]:[s*.286,.447,.25]
      const thigh=new Parts(),shin=new Parts(),shoe=new Parts()
      thigh.tube(black,hip,knee,.144,.104)
      thigh.tube(pants,[s*.156,.893,.225],knee,.137,.105)
      thigh.ell(black,...knee,.115,.108,.124)
      thigh.ell(blue,knee[0]+s*.062,knee[1],knee[2],.067,.081,.086)
      shin.tube(ev?pants:white,knee,ankle,.098,.072)
      shin.tube(ev?black:pants,knee.map((v,i)=>v*.65+ankle[i]*.35),ankle,.096,.076)
      shoe.ell(black,0,-.01,-.063,.093,.084,.174)
      shoe.ell(blue,0,.013,.013,.087,.084,.088)
      shoe.box(0x292939,0,-.069,-.064,.156,.048,.269)
      for(let k=-2;k<3;k++)shoe.box(metal,0,-.094,-.065+k*.052,.148,.009,.015)
      const boot=shoe.build(driverRoot);boot.position.set(...ankle)
      legs.push({upper:segment(thigh,driverRoot,hip,knee),lower:segment(shin,driverRoot,knee,ankle),boot})
    }
    hips.ell(black,0,.959,.238,.245,.134,.196)
    hips.ell(pants,0,.998,.222,.248,.116,.193)
    hips.build(driverRoot)
    upper=group(driverRoot);upper.position.set(0,1,.218)
    const body=new Parts()
    body.tube(black,[0,0,0],[0,.368,-.395],.169,.239)
    body.tube(red,[0,.064,-.045],[0,.369,-.366],.19,.246)
    body.tube(white,[0,.105,-.087],[0,.196,-.183],.204,.215)
    body.tube(blue,[0,.126,-.113],[0,.171,-.157],.21,.216)
    body.ell(red,0,.413,-.36,.312,.16,.165,-.59)
    body.ell(black,0,.502,-.432,.159,.147,.138)
    if(!service){
    body.ell(white,0,.63,-.495,.189,.206,.218,-.2,0,0,20)
    body.ell(red,0,.636,-.494,.192,.198,.221,-.2,0,0,20)
    body.ell(white,0,.66,-.49,.131,.187,.23,-.2,0,0,20)
    body.ell(blue,0,.68,-.483,.069,.17,.227,-.16,0,0,20)
    body.ell(0x08132b,0,.639,-.573,.198,.113,.161,.09,0,0,20)
    body.ell(0x256781,0,.689,-.605,.18,.058,.127)
    }else costume(upper,spec)
    body.tube(black,[0,.475,-.49],[0,.503,-.49],.149,.166)
    for(const s of [-1,1]){
      body.ell(red,s*.278,.38,-.355,.115,.118,.121)
      body.ell(service?blue:white,s*.28,.41,-.345,.103,.102,.109)
    }
    body.build(upper)
    if(service){
      plane(upper,print(spec.skin.name,spec.skin.ink),.383,.091,0,.47,-.108,-.741)
      plane(upper,print(spec.skin.name,spec.skin.ink),.293,.066,0,.117,-.415,.7,Math.PI)
    }else{
    plane(upper,number,.253,.178,0,.472,-.115,-.741)
    plane(upper,brand,.235,.048,0,.563,-.208,-.741)
    }
    for(const s of [-1,1]){
      const arm=group(upper);arm.position.set(.278*s,.378,-.352)
      const ap=new Parts()
      ap.tube(red,[0,0,0],[s*.183,-.251,.038],.102,.079)
      ap.tube(blue,[s*.0805,-.1104,.0167],[s*.1263,-.1732,.0262],.101,.096)
      ap.ell(black,s*.177,-.25,.04,.086,.089,.085)
      const elbow=[s*.177,-.25,.04],fist=[s*.052,-.392,-.248]
      arm.top=segment(ap,arm,[0,0,0],elbow)
      ap.tube(red,[s*.178,-.258,.026],[s*.062,-.39,-.248],.084,.056)
      ap.tube(white,[s*.142,-.293,-.049],[s*.086,-.356,-.182],.082,.066)
      ap.ell(black,s*.052,-.392,-.248,.086,.069,.083)
      ap.ell(blue,s*.087,-.39,-.249,.069,.054,.072)
      arm.fore=segment(ap,arm,elbow,fist)
      arms.push(arm)
      if(spec.electric)arm.rotation.x=.19
    }
  }
  if(spec.electric){
    if(upper)upper.rotation.x=.31
    jet.position.set(-.3,-.33,-.15)
  }
  return {root,tilt,shade,frame,wheels,driverRoot,legs,upper,arms,jet,electric:spec.electric}
}
export function dispose(root){
  root.traverse(o=>{
    if(!o.isMesh)return
    o.geometry.dispose()
    if(![matte,surface,unlit].includes(o.material)){
      o.material.map?.dispose()
      o.material.dispose()
    }
  })
  root.removeFromParent()
}

// Rigid limb sections rotate around their joints. Keep their physical length throughout a strike.
function segment(parts,parent,a,b){
  const mesh=parts.build(parent),start=new T.Vector3(...a)
  mesh.position.copy(start)
  mesh.geometry.translate(-start.x,-start.y,-start.z)
  const axis=new T.Vector3(...b).sub(start),length=axis.length()
  return {mesh,start,axis:axis.normalize(),length,end:new T.Vector3(...b)}
}
