import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {security} from './security.js'

// Scalp, accent and iris colors. Each operative has an individual silhouette.
const palette={
  DeepSeek:[0x234daf,0x50c6ff,0x1972ba],豆包:[0x4b2c38,0xe83b44,0x864032],
  Kimi:[0x171c48,0xe9c76c,0x4941a1],Qwen:[0x713498,0xc689ff,0x6731ac],
  MiniMax:[0xec386a,0xffc336,0xb52852],GLM:[0xbde5f4,0x1ab7df,0x1279af],
  文心:[0x115252,0xf3c664,0x147663],混元:[0xb3d4ff,0x517bff,0x4548b0],
  星火:[0xdb3626,0xffbc38,0xbe4012],百川:[0x136cd6,0x50eafa,0x2857b0],
  Claude:[0xf06b23,0xffc33a,0xb44b19],GPT:[0x119681,0x71f6cd,0x0c6247],
  Gemini:[0x488cf6,0xc787ee,0x533688],Grok:[0x242138,0xf5307e,0xaa0e63],
  Llama:[0xf6c483,0xf5e5aa,0x994f2b],Copilot:[0x1e3559,0xffce55,0x136758],
  Nova:[0x7835a4,0xffdb6d,0xa550b4],Phi:[0xb3ccc9,0xaeed4b,0x4e893f],
  Perplexity:[0x1c3046,0x48e4de,0x144754],'DALL·E':[0xd76038,0xd92546,0x377251]
}
const cloth=new T.MeshLambertMaterial({vertexColors:true})
const ink=0x251925,eye=0x211626,white=0xfff8eb,gold=0xffc34a
const color=(c,k)=>new T.Color(c).multiplyScalar(k)
const pi=Math.PI
export function humanHead(k,name){
  const guard=security[name]
  const [hair,accent,iris]=guard?[guard.hair,guard.trim,guard.iris]:palette[name]
  const is=(...list)=>list.includes(name)
  const mocha=is('Nova','Copilot')||guard?.variant===1,tan=is('Llama','星火','DALL·E')||guard?.variant===2
  const skin=guard?guard.skin:mocha?0xbd7654:tan?0xe9a572:0xffd2b3
  const shade=mocha?0xab564a:tan?0xe48362:0xf7a186
  const short=is('GLM','混元','Copilot','星火','Phi','Grok')
  const split=name==='Gemini'
  const side=s=>split&&s>0?0x9860cc:hair
  function oval(x,y,z,w,h,d,c,rz=0,rx=0,ry=0,n=10){
    if(guard)n=Math.min(n,7)
    k.add(new T.SphereGeometry(1,n,Math.max(5,Math.floor(n*.66))).scale(w,h,d),c,x,y,z,cloth,rz,rx,ry)
  }
  function rod(a,b,r,c,end=r){
    const p=new T.Vector3(...a),q=new T.Vector3(...b),dir=q.clone().sub(p)
    const obj=new T.CylinderGeometry(end,r,dir.length(),8)
    obj.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()))
    p.lerp(q,.5);k.add(obj,c,p.x,p.y,p.z,cloth)
  }
  function curl(x,y,z,w,h,c,dir=1){
    oval(x,y,z,w,h,w*.83,c,-dir*.13)
    rod([x,y-h*.33,z],[x+dir*w*.86,y-h*1.35,z+.02],w*.88,c,.002)
  }
  function flower(x,y,z,c){
    for(let i=0;i<6;i++)oval(x+.032*Math.sin(i*pi/3),y+.032*Math.cos(i*pi/3),z,.017,.021,.012,c,-i*pi/3)
    oval(x,y,z+.016,.021,.021,.015,0xfff2ad)
  }
  function gem(x,y,z,size,c){
    k.add(new T.OctahedronGeometry(size),c,x,y,z,cloth)
  }
  const m=cloth
  // An oval cranium tapering below the cheeks to a shaped chin.
  oval(0,1.448,0,.081,.103,.078,color(skin,.87))
  const face=new T.SphereGeometry(1,guard?14:24,guard?10:18),pos=face.attributes.position
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i)
    pos.setXYZ(i,pos.getX(i)*.177*(1+Math.min(0,y+.26)*.20),y*.185,pos.getZ(i)*.168-Math.min(0,y+.28)*.045)
  }
  face.computeVertexNormals()
  k.add(face,skin,0,1.641,.03,m)
  oval(0,1.555,.188,.015,.015,.013,color(skin,.96))
  for(const s of [-1,1]){
    if(!guard){
      oval(s*.166,1.588,.025,.029,.046,.021,skin)
      oval(s*.179,1.59,.04,.01,.021,.01,shade)
    }
    const x=s*.070,rot=s*.42
    oval(x,1.601,.179,.043,.035,.009,white,0,0,rot,16)
    oval(x,1.6,.186,.026,.034,.009,eye,0,0,rot,16)
    oval(x,1.597,.19,.022,.028,.008,iris,0,0,rot)
    oval(x,1.605,.195,.013,.022,.005,eye,0,0,rot)
    oval(x-.007,1.617,.201,.0078,.0085,.003,0xffffff)
    oval(x+.008,1.583,.198,.004,.004,.002,white)
    oval(x,1.631,.181,.05,.009,.009,ink,s*.06,0,rot)
    rod([s*.104,1.627,.166],[s*.127,1.64,.149],.01,ink,.001)
    oval(x,1.660,.184,.04,.006,.008,color(hair,.38),s*.19,0,rot)
    oval(s*.102,1.554,.146,.025,.009,.005,shade,0,0,s*.68)
    rod([0,1.516,.171],[s*.033,1.522,.171],.0055,mocha?0x6b2e26:0x983f43,.003)
    if(!short&&!guard)gem(s*.183,1.541,.061,.013,accent)
  }
  if(guard){
    // Keep the helmet, ear defenders and headset on the same moving
    // head as the expression. The visor is raised, exposing the face.
    const shell=guard.suit,rim=0x151a25
    oval(0,1.645,-.05,.19,.18,.161,hair)
    const cap=new T.SphereGeometry(1,14,6,0,2*pi,0,pi*.53).scale(.221,.193,.223)
    k.add(cap,shell,0,1.706,0,m)
    k.add(new T.CylinderGeometry(.22,.224,.031,14),rim,0,1.691,0,m)
    k.add(new T.CylinderGeometry(.216,.223,.026,14),accent,0,1.726,0,m)
    k.panel(0,1.686,.185,.346,.027,.139,.012,rim,m)
    k.box(0,1.751,.22,.107,.073,.033,rim,m)
    k.box(0,1.75,.239,.067,.023,.008,0xff4e25,m)
    if(guard.variant%2)k.box(0,1.888,0,.046,.02,.163,accent,m)
    for(const s of [-1,1]){
      oval(.155*s,1.666,.105,.038,.092,.036,hair,s*.26)
      rod([s*.06,1.7,.165],[s*.135,1.651,.134],.035,hair,.003)
      k.box(.187*s,1.617,0,.064,.153,.129,rim,m)
      k.box(.217*s,1.614,.009,.027,.114,.103,shell,m)
      k.box(.232*s,1.613,.009,.01,.022,.073,accent,m)
    }
    const side=guard.variant%2?1:-1
    rod([side*.197,1.579,.061],[side*.07,1.517,.201],.009,rim)
    k.box(side*.067,1.517,.199,.053,.025,.03,rim,m)
    if(guard.variant>1)rod([side*.191,1.662,-.066],[side*.23,1.919,-.108],.009,rim,.005)
    return
  }
  // Short cap, back volume, and swept fringe. Leave the expression uncovered.
  oval(0,1.669,-.043,.199,.213,.175,color(hair,.77),0,0,0,16)
  oval(0,1.762,.029,.202,.135,.175,hair,0,0,0,16)
  for(const s of [-1,1]){
    const col=side(s),sweep=split?0:is('豆包','Claude','Grok','Kimi')?.057:-.026
    oval(s*.165,1.686,.071,.044,.121,.057,col,s*.19)
    oval(s*.14,1.757,.131,.054,.115,.057,col,s*.74)
    oval(s*.082+sweep*.6,1.759,.158,.065,.112,.049,col,s*.97)
    rod([s*.056+sweep*.6,1.747,.175],[s*.149,1.663,.143],.047,col,.002)
    oval(s*.17,1.628,.111,.023,.079,.024,col,s*.11)
    oval(s*.087,1.81,.178,.032,.006,.006,color(col,1.65),-s*.4,0,s*.35)
    if(!short&&!is('Nova','Llama','DALL·E')){
      const long=is('Claude','Kimi','DeepSeek','百川','Gemini','Qwen')
      curl(.156*s,long?1.542:1.59,-.06,.068,long?.18:.125,col,s)
      oval(s*.106,1.577,-.147,.087,.167,.079,color(col,.84))
    }
  }
  if(!split){
    const offset=is('豆包','Claude','Kimi','Grok')?.052:-.014
    rod([offset,1.793,.17],[offset-.079,1.671,.205],.062,hair,.004)
    oval(offset-.019,1.771,.189,.071,.053,.039,hair,.61)
  }
  if(is('DeepSeek')){
    // Soft whale hood with a white belly, flippers and a raised forked tail.
    const blue=0x3178eb
    oval(0,1.86,-.018,.223,.138,.205,blue,0,0,0,16)
    oval(0,1.838,.13,.2,.057,.105,0xe4f7ff,0,0,0,16)
    for(const s of [-1,1]){
      oval(.109*s,1.906,.153,.016,.018,.013,ink)
      oval(.104*s,1.913,.162,.005,.005,.005,white)
      oval(.225*s,1.806,.017,.079,.027,.066,blue,-s*.40)
      oval(.201*s,1.477,-.035,.04,.107,.04,accent,.20*s)
      oval(.184*s,1.832,-.003,.028,.05,.074,0xd5fbff)
    }
    rod([.106,1.903,-.133],[.201,2.013,-.176],.066,blue,.027)
    oval(.17,2.034,-.16,.066,.03,.045,blue,-.56)
    oval(.24,2.031,-.16,.067,.028,.041,blue,.51)
    oval(-.048,1.973,.078,.036,.012,.015,0x93e4ff)
  }
  if(is('Gemini','百川','MiniMax')){
    for(const s of [-1,1]){
      const c=split?(s>0?accent:0x67beff):hair
      oval(s*.192,1.745,-.079,.092,.094,.105,c)
      curl(s*.215,1.569,-.136,.075,.164,c,s)
      gem(s*.19,1.691,.082,.028,gold)
    }
  }
  if(is('Claude','文心'))flower(.164,1.771,.138,is('Claude')?accent:0xffabc5)
  if(is('文心','GPT')){
    oval(0,1.882,-.092,.105,.103,.101,hair)
    rod([-.138,1.859,-.07],[.171,1.91,-.087],.009,gold)
    for(let i=0;i<5;i++)oval(-.17-.017*Math.sin(i*3),1.647-i*.069,-.14,.061,.065,.06,color(hair,1+i*.08))
    if(is('GPT')){
      oval(.154,1.75,.142,.072,.046,.028,0xcafff1)
      for(const s of [-1,1])oval(.155+s*.025,1.748,.168,.006,.013,.004,ink)
    }
  }
  if(is('Grok','Qwen','Llama')){
    for(const s of [-1,1]){
      const u=is('Llama')?.055:0
      rod([s*.139,1.787,.017],[s*.217,1.924+u,-.005],.073,hair,.009+u*.26)
      rod([s*.149,1.8,.052],[s*.202,1.899+u,.019],.044,is('Grok')?0xdf5893:0xf5a5a0,.004)
    }
    if(is('Grok'))rod([.094,1.843,.153],[-.05,1.684,.22],.024,accent,.005)
  }
  if(is('豆包','Kimi','DeepSeek')){
    oval(0,1.447,-.025,.189,.053,.16,accent)
    oval(0,1.418,.078,.145,.055,.083,color(accent,.81))
    if(is('Kimi')){oval(.128,1.786,.161,.043,.043,.017,gold);oval(.111,1.803,.167,.035,.036,.014,hair)}
  }
  if(is('混元','星火','Phi','GLM')){
    for(let i=-2;i<=2;i++)rod([.062*i,1.827,.027],[.086*i+.049,1.929-Math.abs(i)*.028,.069],.061,hair,.001)
    if(is('混元'))k.add(new T.TorusGeometry(.161,.009,5,22).rotateX(1.49),gold,0,1.983,0,m)
  }
  if(is('星火','Copilot','MiniMax')){
    for(const s of [-1,1]){
      oval(s*.195,1.641,0,.039,.063,.061,accent)
      k.ring(.067*s,1.778,.203,.06,.011,accent,m,16)
      k.disc(.067*s,1.778,.196,.05,.012,0x202d48,m,16)
      oval(.067*s-.02,1.795,.205,.017,.008,.005,0x97d4ef,.4)
    }
  }
  if(is('Nova','DALL·E','Llama')){
    for(let i=0;i<11;i++){
      const a=i*2*pi/11,r=is('Nova')?.104:.071
      oval(.191*Math.sin(a),1.698+.155*Math.cos(a),-.06,r,r,r*1.23,color(hair,1+.12*(i%3)))
    }
    if(is('DALL·E')){
      oval(0,1.868,0,.235,.075,.203,accent,.21)
      rod([.16,1.702,.103],[.225,1.941,.145],.01,gold)
    }
    if(is('Nova'))flower(-.16,1.79,.129,accent)
  }
  if(is('Phi')){
    for(const s of [-1,1])k.ring(.069*s,1.605,.211,.057,.009,ink,m,16)
    k.box(0,1.612,.209,.035,.008,.012,ink,m)
  }
  if(is('Perplexity','GLM','混元','百川'))gem(.16,1.745,.147,.036,accent)
}

// The head kit batches all hair and features into one mesh with its own
// material. Keep that draw untouched during normal play, and add a shared
// expression only on first use. Its geometry never changes the hitbox.
let expressionArt
function makeExpression(){
  const paint=new T.MeshBasicMaterial({vertexColors:true})
  const pieces=[]
  function oval(x,y,z,w,h,d,c,ry=0,rz=0){
    const geo=new T.SphereGeometry(1,16,10).scale(w,h,d).rotateY(ry).rotateZ(rz).translate(x,y,z)
    const tint=new T.Color(c),n=geo.attributes.position.count,colors=new Float32Array(n*3)
    for(let i=0;i<n;i++)tint.toArray(colors,i*3)
    geo.setAttribute('color',new T.BufferAttribute(colors,3))
    pieces.push(geo)
  }
  function batch(){
    const mesh=new T.Mesh(mergeGeometries(pieces),paint)
    pieces.length=0
    return mesh
  }
  const face=new T.Group()
  face.name='Dazed expression'
  const path=[]
  for(let i=0;i<=42;i++){
    const u=i/42,a=u*pi*3.54,r=.002+u*.036
    path.push(new T.Vector3(r*Math.cos(a),r*Math.sin(a),.008+.022*Math.sqrt(1-(r/.052)**2)))
  }
  const spiral=new T.TubeGeometry(new T.CatmullRomCurve3(path),48,.0057,5)
  const iris=new T.MeshBasicMaterial({color:0x271337})
  for(const side of [-1,1]){
    const x=side*.07,y=1.601,z=.194,angle=side*.36
    oval(x,y,z,.059,.059,.021,ink,angle)
    oval(x+.002*side,y,z+.006,.052,.052,.022,0xfff9ed,angle)
    const pupil=new T.Mesh(spiral,iris)
    pupil.name=side<0?'left':'right'
    pupil.position.set(x,y,z)
    pupil.rotation.order='YXZ';pupil.rotation.y=angle
    face.add(pupil)
  }
  oval(0,1.513,.181,.048,.027,.015,0x471d36)
  oval(-.004,1.503,.19,.031,.015,.009,0xff718a)
  oval(-.013,1.507,.199,.011,.003,.002,0xffd3c0)
  face.add(batch())

  // A hanging drop anchored to the lip, with two highlights that stretch
  // as one so the tip stays connected through the wobble.
  oval(0,-.02,0,.015,.029,.012,0x1896d3)
  oval(0,-.049,.004,.012,.043,.010,0x1896d3)
  oval(0,-.09,.005,.021,.027,.018,0x1896d3)
  oval(0,-.034,.007,.010,.042,.010,0x72e8ff)
  oval(0,-.085,.011,.017,.023,.016,0x72e8ff)
  oval(-.004,-.032,.016,.003,.023,.003,0xf8ffff)
  oval(-.006,-.088,.026,.005,.008,.003,0xf8ffff)
  const drop=batch()
  drop.name='Drool'
  drop.position.set(.022,1.505,.204)
  face.add(drop)
  return face
}

export function dazedHead(root){
  const head=root.getObjectByName('body')?.children.find(node=>node.material===cloth)
  if(!head)return null
  if(!expressionArt)expressionArt=makeExpression()
  const face=expressionArt.clone()
  face.traverse(obj=>{obj.raycast=()=>{}})
  head.add(face)
  const left=face.getObjectByName('left'),right=face.getObjectByName('right'),drop=face.getObjectByName('Drool')
  const neck=new T.Vector3(0,1.44,0)
  function update(t){
    face.visible=true
    const tilt=.22+.14*Math.sin(t*3.2)
    head.rotation.set(.03+.09*Math.cos(t*4.75),.1*Math.sin(t*3.5),tilt)
    head.position.copy(neck).applyQuaternion(head.quaternion).negate().add(neck)
    left.rotation.z=t*5.25
    right.rotation.z=-t*5.25+pi*.35
    drop.rotation.z=-tilt+.069*Math.sin(t*6.5)
    drop.scale.y=1+.24*Math.sin(t*5.1)
  }
  function reset(){
    if(!face.visible)return
    face.visible=false
    head.rotation.set(0,0,0)
    head.position.set(0,0,0)
  }
  reset()
  return {update,reset}
}
