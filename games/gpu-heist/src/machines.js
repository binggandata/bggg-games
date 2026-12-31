import * as T from 'three';
import { agents } from './data.js';
import { humanHead } from './heads.js';
import { security } from './security.js';
import { drawEye } from './eye.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const PI = Math.PI, TURN=PI*2, sides=[-1,1];
const templates=new Map(), ink=0x12171e, iron=0x343c46, steel=0xaab6c2, black=0x080b10, acid=0xb6ff2c;
const metal=new T.MeshPhongMaterial({vertexColors:true,specular:0x6a717b,shininess:36});
const light=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
const signal=new T.MeshBasicMaterial({color:0xff3916, toneMapped:false});
function paint(w,h,fn){
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d');
  fn(c,w,h);
  const tex=new T.CanvasTexture(canvas);
  tex.colorSpace=T.SRGBColorSpace;
  tex.anisotropy=4;
  return tex;
}
// Painted studio highlights keep brushed metal readable under the menu lights.
let satin;
function brushed(){
  if (!satin) satin=new T.MeshMatcapMaterial({
    vertexColors:true,
    matcap:paint(256,256,c=>{
      const g=c.createLinearGradient(65,0,190,256);
      for(const [a,v] of [[0,'#656c6f'],[.16,'#e6eff5'],[.22,'#fcffff'],[.25,'#abb8c6'],[.45,'#687889'],[.56,'#cfdae4'],[.565,'#36434d'],[.72,'#617082'],[.82,'#f8faff'],[.855,'#5f6a79'],[1,'#141d29']])g.addColorStop(a,v);
      c.fillStyle=g;c.fillRect(0,0,256,256);
    })
  });
  return satin;
}
function node(parent,x=0,y=0,z=0,name=''){
  const o=new T.Group();o.position.set(x,y,z);o.name=name;parent.add(o);return o;
}
// Assemble each independently moving part into one draw per surface finish.
function kit(parent){
  const sets=new Map();
  function add(geo,c,x,y,z,m=metal,rz=0,rx=0,ry=0){
    if(geo.index)geo=geo.toNonIndexed();
    const a=new T.Color(c);
    const cols=new Float32Array(geo.attributes.position.count*3);
    for(let i=0;i<cols.length;i+=3)a.toArray(cols,i);
    geo.setAttribute('color',new T.BufferAttribute(cols,3));
    if(rx)geo.rotateX(rx); if(ry)geo.rotateY(ry);if(rz)geo.rotateZ(rz);
    geo.translate(x,y,z);
    if(!sets.has(m))sets.set(m,[]);
    sets.get(m).push(geo);
  }
  function box(x,y,z,w,h,d,col,m,rz,rx,ry){add(new T.BoxGeometry(w,h,d),col,x,y,z,m,rz,rx,ry)}
  function disc(x,y,z,r,d,c,m,n=24,ang=0,rx=0,ry=0){
    const geo=new T.CylinderGeometry(r,r,d,n);geo.rotateX(PI/2);
    add(geo,c,x,y,z,m,ang,rx,ry);
  }
  function ring(x,y,z,r,t,c,m,n=36){
    add(new T.RingGeometry(r-t,r,n),c,x,y,z,m);
  }
  function poly(x,y,z,pts,d,color,m,b=0){
    const shape=new T.Shape(pts.map(([u,v])=>new T.Vector2(u,v)));
    const g=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:b>0,bevelThickness:b,bevelSize:b,bevelSegments:1,steps:1});
    add(g,color,x,y,z-d/2,m);
  }
  function panel(x,y,z,w,h,d,cut,c,m,b){
    w*=.5;h*=.5;const a=w-cut,q=h-cut;
    poly(x,y,z,[[-w,-q],[-a,-h],[a,-h],[w,-q],[w,q],[a,h],[-a,h],[-w,q]],d,c,m,b);
  }
  function finish(){
    for(const [material,g] of sets){
      const o=new T.Mesh(mergeGeometries(g),material);parent.add(o);
      g.forEach(a=>a.dispose());
    }
    sets.clear();
  }
  return {add,box,disc,ring,panel,poly,finish};
}
function label(parent,x,y,z,w,h,tex,rx=0,rz=0){
  const o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:tex,transparent:true,alphaTest:.1,toneMapped:false}));
  o.position.set(x,y,z);o.rotation.set(rx,0,rz);parent.add(o);
  return o;
}
function textTexture(str,color='#f4f6f8'){
  return paint(768,112,(c,w,h)=>{
    c.fillStyle=color;c.font='900 92px Arial, sans-serif';c.textAlign='center';c.textBaseline='middle';
    c.fillText(str,w/2,h*.53,w-12);
  });
}
// Revolving impeller. Curved blades have separate flat faces, leading edges and a fixed hub.
function fan(parent,k,x,y,z,r,n=11,boss=false){
  const base=node(parent,x,y,z,'fan');
  const a=kit(base), mat=brushed();
  k.disc(x,y,z-.07*r,r*1.05,.08*r,black,metal,48);
  k.ring(x,y,z+.074*r,r*1.09,r*.04,0x9ca9b5,mat,48);
  k.ring(x,y,z+.075*r,r*1.03,r*.016,0x22262e,metal,48);
  for(let i=0;i<n;i++){
    const angle=i*TURN/n, p=(u,v)=>[r*(Math.cos(angle)*u-Math.sin(angle)*v),r*(Math.sin(angle)*u+Math.cos(angle)*v)];
    const points=[p(.16,-.053),p(.41,-.07),p(.72,.018),p(.98,.18),p(.945,.32),p(.85,.5),p(.76,.385),p(.54,.205),p(.35,.13),p(.18,.095)];
    a.poly(0,0,0,points,.038*r,0x384351,mat,.012*r);
    a.poly(0,0,.035*r,[p(.25,-.04),p(.41,-.041),p(.72,.041),p(.956,.18),p(.71,.09),p(.46,.007)],.006*r,0x66717a,mat);
  }
  a.finish();
  k.disc(x,y,z+.046*r,.31*r,.124*r,0x11161c,metal,36);
  k.ring(x,y,z+.111*r,r*.285,r*.018,boss?0xffffff:0x82909c,boss?signal:mat);
  k.disc(x,y,z+.121*r,.23*r,.018*r,0x333c44,mat,24);
  for (let s of sides) k.box(x+.068*r*s,y,z+.14*r,.072*r,.25*r,.012*r,boss?0xffffff:acid,boss?signal:light,-.45);
}
function cardTemplate(){
  const root=new T.Group(), k=kit(root), alu=brushed();
  k.panel(0,0,0,1.52,.603,.15,.055,ink,metal,.008);
  k.panel(0,0,-.087,1.51,.587,.024,.047,0x748085,alu,.005);
  k.panel(0,0,.087,1.527,.601,.028,.053,0xc9d2d8,alu,.007);
  k.panel(0,0,.108,1.503,.571,.016,.049,0x161a1e,metal,.003);
  // Louvered heatsink visible through the open front and the top fascia.
  for (let i=0;i<100;i++){
    const x=-.714+i*.0144;
    const col=i%4===0?0x727e86:0x434950;
    k.box(x,0,.117,.006,.54,.007,col,alu);
    if(Math.abs(x)>.275) k.box(x,.307,-.006,.005,.013,.123,col,alu);
  }
  for(const s of sides){
    k.box(0,s*.306,.093,1.42,.011,.053,0xbec5ca,alu);
    k.box(0,s*.304,-.077,1.41,.012,.023,steel,alu);
    k.box(0,s*.306,.061,1.32,.006,.008,acid,light);
    const x=s*.442;
    fan(root,k,x,0,.134,.241);
    for (const j of sides) {
      k.poly(0,0,.134,[[s*.048,j*.006],[s*.251,j*.279],[s*.142,j*.279],[s*.022,j*.12]],.04,0xc9d5df,alu,.003);
      k.box(s*.171,j*.161,.156,.011,.244,.004,0x41474e,alu,s*j*.645);
      k.box(s*.207,j*.205,.158,.009,.121,.004,acid,light,s*j*.645);
      k.poly(0,0,.135,[[s*.591,j*.278],[s*.703,j*.278],[s*.745,j*.235],[s*.745,j*.127]],.035,0x626c77,alu,.004);
      const u=s*.698,v=j*.228;
      k.disc(u,v,.157,.017,.012,black,metal,12);
      k.disc(u,v,.165,.012,.006,0xc7cdd3,alu,8);
      k.disc(u,v,.169,.006,.002,ink,metal,6);
      k.poly(0,0,-.11,[[s*.062,j*.02],[s*.67,j*.17],[s*.70,j*.245],[s*.28,j*.245]],.015,iron,metal);
    }
    for(let i=0;i<6;i++)k.box(s*.50,i*.044-.11,-.122,.31,.022,.014,black,metal,-s*.15);
  }
  k.panel(0,0,.158,.267,.235,.053,.038,0x252b30,metal,.006);
  k.panel(0,0,.188,.246,.204,.012,.028,0x0d1115,metal,.003);
  k.box(0,-.079,.198,.177,.006,.005,acid,light);
  const badge=paint(384,304,(c,w,h)=>{
    c.fillStyle='#fff';c.textAlign='center';c.font='bold 60px Arial';c.fillText('GEFORCE',w/2,83,346);
    c.font='900 152px Arial';c.fillText('RTX',w/2,226,340);
  });
  label(root,0,0,.197,.216,.173,badge);
  k.box(0,.313,0,.566,.02,.156,0x212426,metal);
  label(root,0,.324,0,.52,.085,textTexture('GEFORCE RTX'),-PI/2);
  k.box(-.389,.314,-.014,.135,.023,.065,black);
  for(let i=0;i<6;i++)for(const s of sides)k.box(-.439+.02*i,.326,-.014+s*.013,.014,.002,.017,0x676f70,alu);
  k.box(.754,0,0,.025,.464,.178,0x737e89,alu);
  for(let i=0;i<10;i++)k.box(.77,i*.042-.18,0,.012,.019,.126,black);
  // PCI bracket, ventilation punch-outs, ports and gold contacts.
  k.box(-.771,-.016,.01,.016,.66,.20,steel,alu);
  k.box(-.798,.314,.01,.068,.011,.2,steel,alu);
  for(let i=0;i<4;i++){
    k.box(-.784,-.215+.126*i,.024,.018,.097,.039,0x1e2122);
    k.box(-.794,-.215+.126*i,.024,.003,.065,.015,0xb8a783);
  }
  for(let i=0;i<11;i++)k.box(-.781,-.231+i*.044,-.04,.006,.019,.052,black);
  k.box(-.194,-.318,-.07,.831,.051,.013,0x172120);
  for(let i=0;i<63;i++){
    if(i===11||i===12)continue;
    k.box(-.60+.013*i,-.344,-.071,.010,.052,.018,i%3===0?0xe1ad50:0xf6c76c,metal);
  }
  k.finish();return root;
}
export function createGPU(){
  if(!templates.has('gpu'))templates.set('gpu',cardTemplate());
  const root=templates.get('gpu').clone(), rotors=root.children.filter(o=>o.name==='fan');
  function update(t){rotors.forEach((o,i)=>{o.rotation.z=t*(i===0?1.55:-1.73)})}
  return {root,update};
}

const paints={
  Claude:[0xff6c24,0xffedd7],GPT:[0x1bc896,0xd9fff1],Gemini:[0x6b5dff,0xa3d4ff],Grok:[0xdb2469,0x33303b],
  DeepSeek:[0x1678fa,0xbdeaff],Kimi:[0x396fff,0xe3efff],GLM:[0x00bcdf,0xc0f8ff],MiniMax:[0xf03562,0xfeeed4],
  Qwen:[0xa177ff,0xceccff],豆包:[0xfa7599,0xfff4ef],
  文心:[0x038279,0xffcd68],混元:[0xd3e8ff,0x4382f3],星火:[0xff4320,0xffda54],百川:[0x12b7ee,0xc6ffed],
  Llama:[0xf7bb62,0x9e412b],Copilot:[0x129bb9,0xfbea64],Nova:[0x8348df,0xffabe6],
  Phi:[0x94e441,0xeefed7],Perplexity:[0x126668,0x72f2e2],'DALL·E':[0xb62346,0xffbb4c]
};
const squad=new Set(agents.map(a=>a.name));
function shadow(parent,w,d){
  if(!templates.has('shade')){
    const shade=paint(64,64,c=>{
      const g=c.createRadialGradient(32,32,0,32,32,32);
      g.addColorStop(0,'#020306d8');g.addColorStop(.50,'#03061082');g.addColorStop(1,'#03060a00');
      c.fillStyle=g;c.fillRect(0,0,64,64);
    });
    templates.set('shade',new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}));
  }
  const m=new T.Mesh(new T.PlaneGeometry(w,d),templates.get('shade'));m.position.y=.018;m.rotation.x=-PI/2;
  m.name='contact';m.raycast=()=>{};parent.add(m);
}
const hipHeight=.913, legSegment=.428, soleHeight=.106;
// A short capsule along the segment between two joint centres.
function sleeve(k,start,end,r,c,simple=false){
  const a=new T.Vector3(...start), b=new T.Vector3(...end), v=b.clone().sub(a);
  const g=new T.CapsuleGeometry(r,Math.max(.001,v.length()-r),simple?1:3,simple?7:10);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),v.normalize()));
  const mid=a.lerp(b,.5);
  k.add(g,c,mid.x,mid.y,mid.z);
}
// White ceramic accelerator with a red die, gold contacts and a printed rail.
function chipModule(rifle,r){
  const ceramic=0xf7f6ee, red=0xe42538, gold=0xf3bb56;
  r.box(0,.006,.474,.093,.087,.204,ceramic);
  r.box(0,.018,.303,.091,.078,.139,red);
  r.box(0,.007,.571,.101,.094,.029,red);
  r.box(0,.009,.623,.055,.058,.078,ceramic);
  r.disc(0,.009,.674,.035,.054,red,metal,12);
  r.box(0,-.173,.336,.06,.031,.089,ceramic,metal,0,-.18);
  for(const s of sides){
    r.box(s*.048,.017,.304,.007,.068,.071,ceramic);
    r.box(s*.053,.017,.304,.005,.05,.053,red);
    r.box(s*.056,.017,.304,.002,.026,.029,gold);
    for(let i=-2;i<=2;i++){
      r.box(s*.049,.017+i*.012,.348,.008,.005,.014,gold);
      r.box(s*.049,.017+i*.012,.26,.008,.005,.014,gold);
    }
  }
  if(!templates.has('chipMark')){
    const map=paint(512,128,(c,w,h)=>{
      c.fillStyle='#f7f6ee';c.fillRect(0,0,w,h);
      c.fillStyle='#c6122b';c.font='900 108px Arial, sans-serif';
      c.textAlign='center';c.textBaseline='middle';c.fillText('HUAWEI',w*.5,h*.53,w-18);
    });
    templates.set('chipMark',new T.MeshBasicMaterial({map,toneMapped:false}));
  }
  const decals=mergeGeometries(sides.map(s=>
    new T.PlaneGeometry(.169,.045).rotateY(s*PI/2).translate(s*.048,.024,.469)
  ));
  rifle.add(new T.Mesh(decals,templates.get('chipMark')));
}

function securityBadge({id,trim}){
  const key='security-'+id;
  if(!templates.has(key)){
    const map=paint(192,54,c=>{
      c.fillStyle='#11161b';c.fillRect(0,0,192,54);
      drawEye(c,5,10,53,35,'#9cdb24');
      c.fillStyle=trim;c.font='900 41px Arial';c.fillText('NV',64,42);
      c.fillStyle='#fff';c.fillText(id,133,42);
    });
    templates.set(key,new T.MeshBasicMaterial({map,toneMapped:false}));
  }
  return templates.get(key);
}

function guard(faction){
  const root=new T.Group(),body=node(root,0,0,0,'body'),k=kit(body);
  const uniform=security[faction];
  const [team,pale]=uniform?[uniform.suit,uniform.trim]:paints[faction]||paints.Claude;
  const cloth=new T.Color(team).multiplyScalar(.18).lerp(new T.Color(0x343d4a),.52);
  const nylon=0x38404b, web=0x222934, rubber=0x11171e, buckle=0x788492;
  shadow(root,1.22,1.10);

  // Team-colour field jacket, soft collar, webbing and belt.
  const friendly=squad.has(faction);
  const fabric=new T.Color(team).multiplyScalar(.70);
  k.add(new T.CapsuleGeometry(.207,.166,5,14).scale(1,1,.71),cloth,0,1.112,0);
  k.add(new T.CylinderGeometry(.251,.208,.34,14).scale(1,1,.70),team,0,1.198,0);
  k.add(new T.SphereGeometry(.25,14,8).scale(1,.389,.71),team,0,1.346,0);
  k.add(new T.CylinderGeometry(.125,.14,.066,12).scale(1,1,.89),fabric,0,1.402,0);
  k.box(0,1.192,.165,.012,.32,.015,cloth);
  k.poly(0,0,.173,[[-.103,1.407],[0,1.269],[.103,1.407]],.015,ink);
  for(const s of sides){
    k.poly(0,0,.19,[[s*.094,1.43],[s*.146,1.382],[s*.079,1.30],[s*.065,1.344],[0,1.268]],.016,pale);
    k.box(s*.179,1.232,.112,.047,.394,.032,web,metal,-s*.065);
    k.box(s*.191,1.406,-.006,.048,.039,.252,web);
    k.box(s*.17,1.171,.138,.052,.038,.013,buckle);
    k.box(s*.17,1.171,.15,.035,.023,.012,web);
    k.box(s*.097,1.116,.151,.103,.071,.021,fabric,metal,-s*.14);
    k.box(s*.097,1.125,.168,.106,.009,.008,pale,metal,-s*.14);
    k.panel(s*.204,.998,.024,.088,.138,.161,.019,nylon);
    k.box(s*.222,1.019,.05,.061,.038,.127,ink);
  }
  k.panel(0,.986,0,.427,.078,.308,.017,rubber);
  k.box(0,.987,.159,.084,.058,.024,buckle);
  k.box(0,.987,.174,.056,.034,.012,iron);
  k.panel(-.02,1.23,.183,.292,.091,.015,.012,ink);
  k.box(-.02,1.283,.188,.21,.012,.009,0xffffff,signal);
  k.panel(0,1.231,-.191,.349,.33,.099,.05,fabric,metal,.013);
  k.panel(0,1.27,-.255,.318,.105,.016,.015,ink);
  k.box(0,1.343,-.256,.23,.024,.016,0xffffff,signal);
  k.box(0,1.134,-.255,.264,.008,.016,pale);
  k.box(-.103,1.122,-.271,.012,.028,.012,buckle);

  // One atlas and one draw for both ID patches.
  const patch=uniform?null:paint(384,108,(c,w,h)=>{
    c.fillStyle='#101319';c.fillRect(0,0,w,h);
    c.fillStyle='#fff';c.font='900 90px Arial, "PingFang SC", "Microsoft YaHei", sans-serif';
    c.textAlign='center';c.textBaseline='middle';c.fillText(faction.toUpperCase(),w*.5,h*.54,w-20);
  });
  const badges=mergeGeometries([
    new T.PlaneGeometry(.28,.079).translate(-.02,1.23,.193),
    new T.PlaneGeometry(.30,.086).rotateY(PI).translate(0,1.27,-.266)
  ]);
  const badge=new T.Mesh(badges,uniform?securityBadge(uniform):new T.MeshBasicMaterial({map:patch,toneMapped:false}));
  if(uniform){
    badge.name='securityBadge';
    for(const s of sides){
      k.box(s*.161,1.311,.138,.047,.172,.054,pale,metal,-s*.065);
      k.box(s*.12,1.111,-.25,.046,.08,.03,pale,metal,s*.42);
    }
    for(let i=-1;i<=1;i++){
      k.box(i*.085,1.11,.174,.074,.119,.056,ink);
      k.box(i*.085,1.14,.205,.079,.047,.016,nylon);
      k.box(i*.085,1.134,.215,.03,.015,.006,pale);
    }
  }
  body.add(badge);

  humanHead(k,faction);
  k.finish();

  // The gun and both arms move together around the shoulder on recoil.
  const guns=node(body,0,1.35,.065,'guns'), rig=node(guns,0,-1.35,-.065);
  const a=kit(rig);
  for(const s of sides){
    const shoulder=[s*.282,1.37,.014];
    const elbow=s>0?[.343,1.112,.119]:[-.235,1.16,.29];
    const hand=s>0?[.137,1.282,.315]:[.082,1.294,.555];
    sleeve(a,shoulder,elbow,.093,team,uniform);
    sleeve(a,elbow,hand,.075,fabric,uniform);
    a.add(new T.SphereGeometry(.094,10,7),fabric,...elbow);
    a.add(new T.SphereGeometry(.075,10,7).scale(.95,1,1.14),rubber,...hand);
    a.add(new T.SphereGeometry(.106,12,8).scale(.96,1.08,1),team,...shoulder);
    // Armbands are visible from the sides even while the rifle is raised.
    const start=new T.Vector3(...shoulder),end=new T.Vector3(...elbow);
    const direction=end.clone().sub(start).normalize();
    const rotation=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),direction);
    const band=(offset,radius,length,col,mat)=>{
      const center=start.clone().addScaledVector(direction,offset);
      a.add(new T.CylinderGeometry(radius,radius,length,12).applyQuaternion(rotation),col,center.x,center.y,center.z,mat);
    };
    band(.126,.099,.077,web);
    band(.126,.101,.041,0xffffff,signal);
    band(.169,.097,.012,pale);
    if(uniform)band(.061,.109,.059,pale);
  }
  a.finish();
  const rifle=node(rig,.178,1.369,.106),r=kit(rifle);
  rifle.name='rifle'
  rifle.rotation.y=-.213;
  r.box(0,-.009,.087,.073,.105,.151,web);
  r.box(0,-.019,.014,.08,.129,.04,black);
  r.box(0,0,.257,.078,.104,.229,ink);
  r.box(0,.046,.328,.069,.023,.339,nylon);
  r.box(0,-.092,.212,.043,.124,.061,black,metal,0,.26);
  r.box(0,-.11,.325,.054,.159,.082,iron,metal,0,-.18);
  r.box(0,-.174,.336,.058,.029,.087,team,metal,0,-.18);
  r.box(0,.009,.467,.076,.078,.199,iron);
  r.disc(0,.009,.621,.022,.156,ink,metal,10);
  r.disc(0,.009,.725,.034,.093,rubber,metal,10);
  r.disc(0,.009,.774,.027,.012,iron,metal,10);
  r.disc(0,.009,.781,.017,.005,black,metal,10);
  r.panel(0,.091,.266,.071,.073,.084,.014,rubber);
  r.disc(0,.096,.311,.021,.012,0x65383b,metal,10);
  r.box(0,.06,.559,.026,.069,.028,ink);
  for(let i=0;i<5;i++)r.box(0,.013,.396+.036*i,.08,.027,.019,black);
  if(friendly)chipModule(rifle,r);
  if(uniform)r.box(0,.028,.47,.086,.021,.189,pale);
  r.finish();
  node(rifle,0,.009,.792,'muzzle');

  // Articulated legs let the boot soles stay level during the planted phase.
  for(const s of sides){
    const hip=node(root,s*.129,hipHeight,0,'leg'),thigh=kit(hip);
    const knee=node(hip,0,-legSegment,0,'knee'),shin=kit(knee);
    const ankle=node(knee,0,-legSegment,0,'ankle'),boot=kit(ankle);
    sleeve(thigh,[0,.023,0],[0,-legSegment,0],.108,cloth,uniform);
    thigh.box(s*.089,-.211,0,.074,.152,.176,nylon);
    thigh.box(s*.096,-.167,0,.084,.042,.181,team);
    thigh.box(0,-.303,0,.197,.025,.179,web);
    thigh.finish();
    sleeve(shin,[0,.02,0],[0,-legSegment+.035,0],.092,cloth,uniform);
    if(uniform){
      shin.panel(0,-.051,.099,.154,.157,.043,.035,web);
      shin.box(0,-.028,.123,.098,.022,.009,pale);
    }
    shin.add(new T.SphereGeometry(.1,10,7).scale(.97,1.09,1.06),cloth,0,-.016,.014);
    shin.box(s*.085,-.098,0,.009,.189,.037,team);
    shin.finish();
    boot.panel(0,.036,0,.175,.181,.201,.021,web);
    boot.panel(0,-.043,.045,.182,.091,.295,.023,rubber,metal,.005);
    boot.box(0,-.089,.045,.185,.034,.307,black);
    boot.box(0,-.027,.167,.176,.049,.071,ink);
    for(let j=0;j<3;j++)boot.box(0,.029*j+.015,.105,.091,.01,.014,nylon);
    boot.finish();
  }
  return root;
}

function march(body,guns,limbs,cycle,t,moving,firing,hurt){
  const stride=Math.sin(cycle)*moving;
  const bob=.004*Math.sin(t*3+cycle*.02)+.012*Math.cos(2*cycle)*moving-.018*hurt;
  body.rotation.set(-hurt*.112-firing*.018,.063*stride,.014*stride);
  // Keep the torso pivot at the belt so a hit does not shift the hip joints.
  body.position.set(0,-hipHeight,0).applyQuaternion(body.quaternion);
  body.position.x+=.021*stride;
  body.position.y+=hipHeight+bob;
  guns.position.z=.065-.056*firing;
  guns.rotation.x=-.088*firing+.017*stride;
  for(const {hip,knee,ankle,side} of limbs){
    const z=side*(.047+.245*stride);
    const lift=Math.max(0,side*Math.cos(cycle))**2*moving*.152;
    const height=hipHeight+bob-soleHeight-lift;
    const swing=Math.atan2(z,height);
    const bend=Math.acos(Math.min(1,Math.hypot(z,height)/(2*legSegment)));
    hip.position.set(side*.129+.021*stride,hipHeight+bob,0);
    hip.rotation.x=-swing-bend;
    knee.rotation.x=2*bend;
    ankle.rotation.x=swing-bend;
  }
}

// The leather's broad reflected strips stay visible in the dark vault.
// Bake them once per boss template so sleeves read as curved fabric.
function jacketMaterial(){
  const matcap=paint(256,256,(c,w,h)=>{
    const g=c.createLinearGradient(0,0,0,h);
    for(const [p,v] of [[0,'#b8bec7'],[.09,'#434e5a'],[.22,'#788798'],[.31,'#303846'],[.48,'#11151c'],[.64,'#090b10'],[.8,'#303742'],[1,'#090b0f']])g.addColorStop(p,v);
    c.fillStyle=g;c.fillRect(0,0,w,h);
    c.globalCompositeOperation='screen';
    for(const x of [24,195]){
      const strip=c.createLinearGradient(x,0,x+49,0);
      for(const [p,v] of [[0,'#000'],[.38,'#27303a'],[.48,'#626c77'],[.68,'#353b42'],[1,'#000']])strip.addColorStop(p,v);
      c.fillStyle=strip;c.fillRect(0,0,w,h);
    }
  });
  return new T.MeshMatcapMaterial({vertexColors:true,matcap});
}

function mechHead(k,chrome){
  // The face and white swept crest remain inside the existing head marker.
  const pearl=new T.MeshPhongMaterial({vertexColors:true,emissive:0x718296,specular:0x6b757e,shininess:22});
  const frost=0xfafdff,ice=0xc0d3eb;
  k.panel(0,2.695,0,.53,.361,.512,.07,ink);
  k.panel(0,2.966,.029,.815,.517,.637,.131,iron,metal,.034);
  k.panel(0,2.982,.363,.822,.309,.172,.071,black,metal,.016);
  k.panel(0,2.82,.39,.412,.20,.214,.061,0x29303a,chrome,.012);
  k.poly(0,0,.502,[[-.151,2.829],[0,2.934],[.151,2.829],[.108,2.744],[-.108,2.744]],.034,black,metal,.007);
  for(let j=-2;j<=2;j++) k.box(.043*j,2.805,.522,.018,.105-.014*Math.abs(j),.014,steel,chrome);
  for(const s of sides){
    // Angular cheeks frame two independent optical sensors, not a single visor.
    const plate=(z,points,d,c,m,b=0)=>k.poly(0,0,z,points.map(([x,y])=>[s*x,y]),d,c,m,b);
    plate(.445,[[.064,2.924],[.32,2.959],[.411,3.025],[.368,2.869],[.204,2.758],[.16,2.856]],.074,0x616e7a,chrome,.009);
    plate(.485,[[.177,2.899],[.359,2.935],[.259,2.866],[.19,2.851]],.016,ink,metal);
    plate(.472,[[.038,3.016],[.315,3.093],[.37,3.072],[.298,2.986],[.11,2.96]],.029,0xffffff,signal,.006);
    k.box(s*.202,3.021,.498,.208,.027,.009,0xffdfac,light,s*.25);
    k.disc(s*.195,3.021,.501,.036,.014,0xfff6d1,light,10);
    k.disc(s*.452,2.997,.001,.168,.126,black,metal,12,0,0,PI/2);
    k.disc(s*.525,2.997,.001,.122,.042,steel,chrome,10,0,0,PI/2);
    k.disc(s*.55,2.997,.001,.085,.02,ink,metal,10,0,0,PI/2);
    k.disc(s*.562,2.997,.001,.047,.016,0xffffff,signal,8,0,0,PI/2);
  }
  // Taper each curved lock to a point. The side and nape rows also give
  // a recognisable silhouette when the player flanks the mech.
  function lock(root,bend,tip,r,c=frost){
    const path=new T.QuadraticBezierCurve3(...[root,bend,tip].map(a=>new T.Vector3(...a)));
    const geo=new T.TubeGeometry(path,7,1,7),pos=geo.attributes.position;
    const point=new T.Vector3(),profile=[.48,.8,.97,1,.88,.65,.34,.01];
    for(let i=0;i<8;i++){
      const centre=path.getPointAt(i/7);
      for(let j=0;j<8;j++){
        const n=i*8+j;
        point.fromBufferAttribute(pos,n).sub(centre).multiplyScalar(r*profile[i]).add(centre);
        pos.setXYZ(n,point.x,point.y,point.z);
      }
    }
    geo.computeVertexNormals();
    k.add(geo,c,0,-.0087,0,pearl);
  }
  k.add(new T.SphereGeometry(1,14,9).scale(.48,.258,.422),ice,0,3.115,-.026,pearl);
  for(const s of sides){
    for(let j=0;j<4;j++){
      const x=s*(.026+j*.107),y=3.34-.018*j;
      lock([x,y,.035],[x*1.16,y+.037,-.443],[x*1.55,2.852+.059*j,-.394+.039*j],.12,j%2?frost:ice);
    }
    for(let j=0;j<3;j++){
      const z=.243-.188*j;
      lock([s*.262,3.285,z],[s*.568,3.275,z],[s*(.527+.032*j),2.82+.132*j,z-.138],.109,j===1?frost:ice);
    }
  }
  lock([.08,3.282,-.17],[-.21,3.431,.041],[-.502,3.26,-.183],.089);
  lock([-.037,3.26,.007],[.27,3.431,.082],[.548,3.313,-.128],.083,ice);
  lock([-.206,3.239,.041],[-.559,3.321,.193],[-.56,3.002,.246],.115);
  lock([.1,3.213,.139],[.507,3.412,.224],[.569,3.103,.32],.11);
  lock([.03,3.252,.213],[-.063,3.224,.379],[-.392,3.036,.376],.119,ice);
  lock([.194,3.224,.2],[.454,3.293,.347],[.467,2.94,.337],.103);
  lock([.132,3.298,.1],[.229,3.319,.493],[.399,3.077,.475],.119,ice);
  lock([-.108,3.29,.13],[-.477,3.242,.338],[-.427,2.94,.364],.116,ice);
  lock([.142,3.32,.065],[-.139,3.365,.482],[-.515,3.081,.392],.122);
  lock([.094,3.303,.142],[-.002,3.286,.49],[-.34,3.079,.485],.117,ice);
  lock([.188,3.241,.172],[.091,3.266,.50],[-.059,3.022,.523],.104);
}

function mech(){
  const root=new T.Group(),body=node(root,0,0,0,'body'),k=kit(body),chrome=brushed();
  const hide=jacketMaterial(),leather=0xbfc5cb,padded=0x31353b,stripe=0xeb5a1d;
  shadow(root,3.23,2.38);
  mechHead(k,chrome);
  // A fitted biker jacket over a ribbed liner. Leave the rotating core
  // exposed between the folded lapels and above the diagonal zip.
  k.panel(0,2.016,-.036,1.38,1.146,.84,.191,leather,hide,.073);
  k.panel(0,1.478,.02,1.21,.263,.944,.064,ink,metal,.021);
  k.panel(0,1.478,.519,.724,.20,.075,.03,steel,chrome,.009);
  k.panel(0,1.478,.567,.672,.16,.025,.023,black);
  label(body,0,1.48,.584,.595,.102,textTexture('BLACK JACKET','#ffdfb8'));
  k.panel(0,2.399,.425,.722,.525,.121,.07,0x101417,metal,.015);
  for(let i=0;i<10;i++)k.box(0,2.185+.047*i,.492,.607,.015,.016,iron);
  k.disc(0,2.357,.504,.242,.049,0x909aa2,chrome,16);
  k.ring(0,2.357,.531,.222,.016,0xffffff,signal,32);
  fan(body,k,0,2.357,.562,.18,10,true);
  k.panel(0,2.101,-.542,.961,.922,.165,.109,ink,metal,.023);
  for(let i=-4;i<=4;i++)k.box(0,2.1+.087*i,-.636,.645,.052,.08,black);
  // Keep zipper teeth, cover flaps and fasteners ahead of the folds.
  k.box(.057,1.821,.486,.077,.479,.043,black,metal,-.33);
  for(let i=0;i<18;i++){
    const u=i/17;
    k.box(-.015+u*.145,1.614+.412*u,.513,.056,.014,.018,steel,chrome,-.33);
  }
  k.panel(.144,2.045,.57,.083,.088,.022,.011,steel,chrome,.004);
  k.box(.138,1.988,.589,.047,.114,.021,0xc0c6cd,chrome,-.124);
  k.box(.134,1.968,.606,.021,.043,.009,ink);
  for(const s of sides){
    const x=.985*s;
    const flap=(z,points,d,c,b=.012)=>k.poly(0,0,z,points.map(([x,y])=>[s*x,y]),d,c,hide,b);
    flap(.376,[[.21,2.61],[.648,2.886],[.853,2.535],[.603,2.348],[.321,2.426]],.279,0x878e98);
    flap(.504,[[.261,2.59],[.669,2.828],[.819,2.548],[.464,2.41]],.068,0xf6f6f6,.02);
    flap(.504,[[.353,2.497],[.67,2.365],[.139*s,2.05],[.257,2.278]],.076,0xe8edf2,.024);
    k.box(s*.49,2.686,.561,.384,.012,.009,0x6b7480,metal,s*.526);
    k.disc(s*.676,2.573,.565,.046,.027,steel,chrome,12);
    k.disc(s*.676,2.573,.581,.022,.012,iron,metal,10);
    k.disc(s*.447,2.357,.579,.031,.021,steel,chrome,10);
    k.box(s*.474,1.955,.469,.328,.065,.037,black,metal,s*.72);
    k.box(s*.474,1.955,.492,.30,.015,.01,steel,chrome,s*.72);
    k.box(s*.585,2.025,.501,.034,.112,.017,steel,chrome);
    k.box(s*.43,1.48,.515,.077,.226,.042,leather,hide);
    k.box(s*.564,1.473,.524,.104,.068,.029,stripe);
    // Rounded, quilted upper sleeves and chromed shoulder snaps.
    k.add(new T.SphereGeometry(1,16,12).scale(.364,.47,.448),leather,x,2.404,0,hide);
    k.panel(x,2.514,.38,.448,.314,.116,.061,0xe5e5e5,hide,.032);
    for(let j=-1;j<=1;j++)k.box(x+j*.108,2.505,.474,.051,.158,.015,0xffffff,signal,-s*.44);
    for(let j=0;j<3;j++){
      const arm=new T.CylinderGeometry(.358-.018*j,.346-.023*j,.072,16).scale(1,1,1.258);
      k.add(arm,0xf6f6f6,x,2.313-j*.088,0,hide);
    }
    k.disc(s*1.32,2.532,0,.159,.049,steel,chrome,12,0,0,PI/2);
    k.disc(s*1.347,2.532,0,.119,.012,black,metal,12,0,0,PI/2);
    k.disc(s*1.356,2.532,0,.053,.015,0xffffff,signal,10,0,0,PI/2);
    k.panel(x,2.022,-.001,.378,.533,.409,.075,iron,metal,.015);
    k.disc(x,1.847,.078,.247,.511,black,metal,14,0,0,PI/2);
    k.box(s*.405,2.128,-.669,.047,.617,.046,0xff4c19,light);
    const foot=node(root,s*.443,.03,0,'leg'), a=kit(foot);
    a.panel(0,1.095,.011,.477,.756,.55,.069,iron,metal,.032);
    a.panel(0,.703,.078,.557,.427,.645,.105,ink,metal,.024);
    a.panel(0,.764,.424,.444,.296,.085,.062,padded,metal,.026);
    a.box(0,.728,.484,.31,.061,.021,stripe);
    a.panel(0,.429,0,.435,.585,.472,.075,iron,metal,.022);
    a.box(0,.408,.25,.246,.221,.071,black);
    for(let j=-1;j<=1;j++)a.box(0,.41+j*.062,.291,.164,.033,.01,steel,chrome);
    a.panel(0,.145,.11,.632,.262,.918,.062,ink,metal,.014);a.finish();
  }
  k.finish();
  const guns=node(body,0,0,0,'guns'),g=kit(guns);
  for(const s of sides){
    const x=s*.984;
    g.panel(x,1.778,.408,.57,.58,.903,.106,iron,metal,.03);
    g.box(x,2.081,.53,.249,.064,.571,padded);
    g.disc(x,1.784,.894,.256,.26,black,metal,12);
    g.disc(x,1.784,1.031,.238,.059,steel,chrome,12);
    g.disc(x,1.784,1.074,.201,.066,ink,metal,12);
    g.ring(x,1.784,1.11,.157,.049,0xffffff,signal,24);
    g.disc(x,1.784,1.115,.077,.012,black);
    g.box(x+s*.318,1.789,.412,.03,.31,.623,black);
    for(let j=0;j<4;j++)g.box(x+s*.339,1.789,.206+j*.133,.021,.204,.048,j===3?stripe:steel,chrome,0,-.267);
  }
  g.finish();node(guns,.984,1.784,1.14,'muzzle');return root;
}
export function createBot(type='guard',faction='Claude'){
  const boss=type==='boss', friendly=!boss&&squad.has(faction), uniform=!boss&&security[faction];
  const key=boss?'boss':uniform?'guard-'+uniform.variant:'g-'+faction;
  if(!templates.has(key))templates.set(key,boss?mech():guard(faction));
  const root=templates.get(key).clone(),body=root.getObjectByName('body'),guns=root.getObjectByName('guns');
  if(uniform)body.getObjectByName('securityBadge').material=securityBadge(uniform);
  const muzzle=root.getObjectByName('muzzle'),fans=body.children.filter(o=>o.name==='fan');
  const legs=root.children.filter(o=>o.name==='leg'),shell=metal.clone(),led=signal.clone(),phase=Math.random()*TURN;
  const limbs=boss?[]:legs.map((hip,i)=>({hip,side:sides[i],knee:hip.getObjectByName('knee'),ankle:hip.getObjectByName('ankle')}));
  if(!boss)shell.specular.setHex(0x282e33);
  root.traverse(o=>{
    if(o.name==='contact')o.raycast=()=>{};
    if(o.material===metal)o.material=shell;
    if(o.material===signal)o.material=led;
  });
  // A visible barrel poking out of cover should not damage its owner.
  root.getObjectByName('rifle')?.traverse(o=>{o.raycast=()=>{}})
  function update(t,moving=0,firing=0,hurt=0,rage=false){
    const cycle=t*8+phase;
    if(boss){
      const step=Math.sin(cycle)*moving;
      body.position.y=Math.abs(step)*.071;
      body.rotation.x=-(hurt*.106+firing*.033);
      body.rotation.z=step*.03;
      guns.position.z=-firing*.22;
      legs.forEach((leg,i)=>{const q=i?1:-1;leg.position.z=step*.258*q;leg.position.y=.03+Math.max(0,Math.cos(cycle)*moving*q)*.128;});
      fans.forEach(f=>{f.rotation.z=t*(rage?-9:-2.2)});
    }else march(body,guns,limbs,cycle,t,moving,firing,hurt);
    const blink=.032*(1+Math.sin(t*(rage?15:5)));
    if(friendly)led.color.setRGB(.015+.12*firing,.87+blink,1);
    else if(boss)led.color.setRGB(1,.045+.6*firing+blink,.009+firing*.28);
    else led.color.setRGB(1,.028+blink+.095*firing,.012+firing*.041);
    shell.emissive.setRGB(hurt*.76+(rage ? .06 : 0),hurt*.13,hurt*.04);
  }
  if(!boss) update(0);
  return {root,muzzle,update};
}
