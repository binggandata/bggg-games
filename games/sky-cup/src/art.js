import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
export {T}
export const PI=Math.PI,{sin,cos,abs,min,max,hypot}=Math,V=(...a)=>new T.Vector3(...a),clamp=(x,a,b)=>max(a,min(b,x))
let seed=651
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const mats=new Map()
export function mat(c){if(c?.isMaterial)return c;if(!mats.has(c))mats.set(c,new T.MeshStandardMaterial({color:c,roughness:.78}));return mats.get(c)}
export const gold=new T.MeshStandardMaterial({color:0xffc348,emissive:0x885212,metalness:.31,roughness:.24})
export function add(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
export function group(p,...pos){return add(p,new T.Group(),...pos)}
export function mesh(p,g,c,...pos){return add(p,new T.Mesh(g,mat(c)),...pos)}
const globe=new T.SphereGeometry(1,18,12),block=new T.BoxGeometry()
export function oval(p,c,x,y,z,w,h=w,d=w){const o=mesh(p,globe,c,x,y,z);o.scale.set(w,h,d);return o}
function box(p,c,x,y,z,w,h,d){let o=mesh(p,block,c,x,y,z);o.scale.set(w,h,d);return o}
export function rod(p,c,a,b,r,s=r,n=10){
 let v=V(...b).sub(V(...a)),m=mesh(p,new T.CylinderGeometry(s,r,v.length(),n),c,...V(...a).addScaledVector(v,.5).toArray())
 m.quaternion.setFromUnitVectors(V(0,1,0),v.normalize());return m
}
export function ring(p,c,x,y,z,r,w){return mesh(p,new T.TorusGeometry(r,w,9,48),c,x,y,z)}
const solid=new T.MeshStandardMaterial({vertexColors:true,roughness:.74})
// Fine textile grain, subtle reflected sky and warm grazing light.
solid.onBeforeCompile=shader=>{
 shader.vertexShader='varying vec3 paintPosition;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\npaintPosition=position;')
 shader.fragmentShader='varying vec3 paintPosition;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
 float edge=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),3.);
 float seed=fract(sin(dot(floor(paintPosition*340.),vec3(12.9898,78.233,25.377)))*1521.858);
 float textile=(sin(paintPosition.y*492.)+sin(paintPosition.z*413.))*.014;
 float detail=1.-smoothstep(5.,19.,length(vViewPosition));
 outgoingLight*=1.+detail*((seed-.5)*.122+textile);
 outgoingLight+=vec3(.72,.48,.26)*edge*max(dot(normal,normalize(vec3(-.7,.65,.1))),0.)*.78*detail;
 #include <opaque_fragment>`)
}
function batch(p){
 p.updateWorldMatrix(true,true);let inv=p.matrixWorld.clone().invert(),list=[]
 for(const o of [...p.children]){
 if(!o.isMesh||o.material.transparent||o.material.map||o.material===gold)continue
 const geo=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();geo.deleteAttribute('uv');geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld));
 const count=geo.attributes.position.count,arr=new Float32Array(count*3)
 for(let i=0;i<count;i++)o.material.color.toArray(arr,i*3)
 geo.setAttribute('color',new T.BufferAttribute(arr,3));list.push(geo);p.remove(o)
 }
 if(list.length)mesh(p,mergeGeometries(list),solid)
}
export function paint(w,h,fn){
 const a=document.createElement('canvas');a.width=w;a.height=h;fn(a.getContext('2d'),w,h)
 let t=new T.CanvasTexture(a);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t
}
const black=0x160f14,glove=0x351d15
// Tapered swept curves: 3D locks, willow, seams and carved details.
function sweep(p,c,points,w,flat=1,taper=1,steps=10,sides=6,axis=null){
 const path=new T.CatmullRomCurve3(points.map(a=>V(...a))),pos=[],indices=[],up=axis||V(1,0,0)
 let basis=up.clone()
 for(let j=0;j<=steps;j++){
 let f=j/steps,m=path.getPoint(f),t=path.getTangent(f)
 if(abs(t.dot(basis))>.994)basis=abs(t.y)<.8?V(0,1,0):V(0,0,1)
 let b=V().crossVectors(t,basis).normalize();basis=V().crossVectors(b,t).normalize()
 let r=w*(taper?(.36+.64*Math.pow(sin(Math.pow(f,.75)*PI),.65))*(1-.98*Math.pow(f,4)):1)
 for(let i=0;i<sides;i++){
 const a=i*2*PI/sides,q=m.clone().addScaledVector(basis,cos(a)*r).addScaledVector(b,sin(a)*r*flat)
 pos.push(...q.toArray())
 if(j>0){let l=j*sides+i,h=j*sides+(i+1)%sides;indices.push(l-sides,h-sides,l,l,h-sides,h)}
 }}
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));geo.setIndex(indices);geo.computeVertexNormals()
 return mesh(p,geo,c)
}
function locks(p,k,hair,hi){
 const brown=k===2,ginger=k===1
 const strand=(path,w,axis,shade)=>{
 sweep(p,shade,path,w,.56,1,10,7,axis)
 }
 // Underlayer follows the skull and lies flat at the temples.
 oval(p,hair,0,.225,.038,.447,.332,.416)
 oval(p,hair,0,.07,.17,.429,.411,.322)
 for(let band=0;band<3;band++)for(let n=0;n<42;n++){
 let a=n/42*PI*2+band*.14,front=cos(a)<-.56
 if(front&&band>0)continue
 let start=.06+band*.54,end=start+1.15+rnd()*.35
 let path=[],side=V(cos(a),0,-sin(a)),phase=rnd()*6.28
 for(let j=0;j<6;j++){
 let f=j/5,b=a+(.24+.12*sin(phase))*sin(f*3)-.17*f,l=start+(end-start)*f
 let r=.449+.028*sin(f*PI+phase)+f*f*.04
 let y=cos(l)*.454+.104+.03*sin(phase)+f**4*.08
 let z=sin(l)*r*cos(b)+.042+.127*f**3
 path.push([sin(l)*r*sin(b),y,z])
 }
 strand(path,.057+rnd()*.033,side,n%5?hair:hi)
 if(!front&&n%2===0)sweep(p,hi,path.map(([x,y,z])=>[x*1.065,y+.024,z*1.064]),.006,.6,1,10,4,side)
 }
 // Wind-swept fringe with uneven parting.
 for(let j=0;j<42;j++){
 let f=j/41,x=(f-.5)*.83,s=x<-.09?-1:1;if(brown&&abs(x)<.19)continue
 let end=(ginger?.126:.059)+.127*rnd()-(abs(x)>.32?.18:0)+(brown?.06:0)
 let curve=ginger?.07:.125,z=-.415+x*x*.81
 let link=[[x*.48-.08,.475,.004],[x*.62-.071,.474-x*x*.64,-.164], [x-.093*s,.436+sin(j)*.016,z+.1],[x+.002,.311,z+.008],[x+s*curve*.31,.22,z-.021],[x+s*curve*.8,end,z+.004]]
 if(ginger)link=link.map(([x,y,z],j)=>[-x-.01-.048*sin(j*1.4),y-.009*cos(j+f*3),z])
 if(!k)link[5][1]+=.044*cos(21*x+.27)
 strand(link,.031+rnd()*.029,V(1,0,0),j%4?hair:hi)
 if(j%3===1)sweep(p,hi,link.map(([x,y,z])=>[x+.012,y+.017,z-.036]),.005,.75)
 }
 if(brown){
 for(let j=0;j<94;j++){let angle=(j/93-.5)*4.51,a=rnd()*6.28,path=[]
 for(let i=0;i<12;i++){
 let f=i/11,r=.433+.071*sin(23*f+a)+f*.124+.046*sin(a)
 path.push([sin(angle)*r,.36-f*(1.31+.23*sin(a)),.04+cos(angle)*r+.61*f*f+.035*sin(15*f+a)])
 }
 sweep(p,j%3?hair:hi,path,.052,.8,1,26)
 if(j%2===0)sweep(p,hi,path.map(([x,y,z])=>[x*1.079,y,z-.026]),.009,.65,1,26,5)
 }}
}
// Cylindrical facial atlas. Warm and cool glazes are blended in texture space,
// then the orbital sockets, cheeks, lips and bridge are displaced on the mesh.
function portrait(k){
 return paint(1536,768,(c,w,h)=>{
 c.fillStyle=['#eab697','#f4c2a1','#b87858','#c79573'][k];c.fillRect(0,0,w,h)
 c.translate(w/2,h/2);c.scale(768,-768)
 const wash=(x,y,rx,ry,col)=>{
  c.save();c.translate(x,y);c.scale(rx,ry)
  const a=c.createRadialGradient(0,0,0,0,0,1);a.addColorStop(0,col);a.addColorStop(1,col.slice(0,7)+'00');c.fillStyle=a;c.fillRect(-1,-1,2,2);c.restore()
 }
 function path(d,color,width=0){let line=new Path2D(d);if(width){c.strokeStyle=color;c.lineCap='round';c.lineWidth=width;c.stroke(line)}else{c.fillStyle=color;c.fill(line)}}
 let brow=['#281816','#873721','#362022','#241712'][k]
 wash(0,.34,.66,.32,'#451710ab');wash(0,-.54,.52,.199,'#6b2824b9');wash(0,.1,.27,.17,'#ffecbd42')
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 wash(.50,0,.22,.49,'#52231d80');wash(.26,-.157,.15,.096,'#c4302751');wash(.237,-.104,.097,.029,'#ffd0aa88')
 wash(.144,-.022,.142,.09,'#703423a3');wash(.17,.017,.161,.048,'#3b1e1856')
 wash(.052,-.123,.021,.114,'#84342390');wash(.06,-.187,.036,.046,'#8d362549')
 wash(.038,-.196,.025,.011,'#5a2419df');wash(.139,-.081,.084,.019,'#81352a65')
 for(let i=0;i<(k===1?115:43);i++){
 let x=.027+rnd()*.29,y=-.161+sin(i*2)*.038+rnd()*.05
 wash(x,y,.0018+rnd()*.005,.003+rnd()*.002,k===1?'#8c371399':'#85332165')}
 const eye='M.064 -.055 Q.131 .026 .218 -.038 Q.16 -.115 .064 -.055Z'
 c.save()
 c.translate(.14,-.04);c.scale(k===1?.93:1,k===1?.88:k===2?1.075:.96);c.translate(-.14,.04)
 c.save();c.clip(new Path2D(eye));c.fillStyle='#e3d8cb';c.fillRect(.04,-.115,.23,.18)
 wash(.134,-.06,.084,.043,'#fffdf5d6')
 const x=.14-s*.005,y=-.04;let iris=c.createRadialGradient(x,y,0,x,y,.039)
 for(let [a,b] of [[0,'#130d10'],[.5,'#171419'],[.57,['#729a78','#6594b1','#b57844','#544024'][k]],[.81,['#3a5e4a','#345377','#62361e','#342616'][k]],[1,'#1d1616']])iris.addColorStop(a,b)
 c.fillStyle=iris;c.beginPath();c.arc(x,y,.039,0,2*PI);c.fill()
 for(let j=0;j<28;j++)wash(x+.027*sin(j*2.4),y+.027*cos(j*2.4),.002,.005,'#ffe38377')
 wash(.143,-.011,.12,.044,'#331913bf');wash(x+.012*s,y+.01,.011,.011,'#ffffffff')
 c.fillStyle='white';c.beginPath();c.arc(x+.011*s,y+.011,.008,0,2*PI);c.fill();c.restore()
 path('M.061 -.055 Q.132 .033 .224 -.038 L.24 -.035 Q.21 -.047 .208 -.038 Q.132 .018 .061 -.055','#281415')
 path('M.071 -.06 Q.167 -.092 .216 -.039','#602b2588',.0034)
 path('M.094 -.018 Q.157 .019 .221 -.023','#652921ab',.004)
 path('M.079 -.07 Q.135 -.097 .199 -.062','#ffdab386',.003)
 c.restore()
 path('M.051 .034 C.09 .032 .167 .097 .251 .037 Q.21 .096 .147 .074 L.05 .056 Z',brow)
 for(let n=0;n<27;n++){let x=.051+.17*rnd(),y=.046+.021*sin((x-.07)*18)+.014*rnd();path('M'+x+' '+y+' l.02 '+(.014-(x-.051)*.14),brow+'88',.0025)}
 c.restore()
 }
 wash(0,-.146,.04,.035,'#ffdfbd90');wash(0,-.19,.072,.021,'#992c2486');wash(0,-.111,.016,.076,'#ffdfb285')
 wash(0,-.232,.015,.033,'#7d30235c');wash(0,-.321,.115,.022,'#78332892')
 path('M-.119 -.259 Q-.047 -.257 -.023 -.248 L0 -.254 L.026 -.247 Q.068 -.262 .122 -.255 Q.024 -.301 -.119 -.259','#a4473eb0')
 path('M-.119 -.26 Q0 -.308 .12 -.256 Q.02 -.341 -.119 -.26','#c46259ae')
 path('M-.116 -.26 Q-.053 -.278 0 -.272 Q.047 -.277 .12 -.255','#552226',.005)
 wash(-.016,-.289,.051,.007,'#ffcab8c8')
 if(k===0)path('M-.172 .26 L-.113 .177 L-.145 .181 L-.101 .091 L-.128 .171 L-.096 .166Z','#89352c')
 c.resetTransform()
 let data=c.getImageData(0,0,w,h)
 for(let i=0;i<data.data.length;i+=4){let n=rnd()*7-3;for(let j=0;j<3;j++)data.data[i+j]+=n}
 c.putImageData(data,0,0)
 })
}
function face(p,k){
 const skin=[0xe6af8d,0xedb28e,0xb77658,0xb7825e][k],hair=[0x211716,0x913610,0x331814,0x1a1312][k],hi=[0x422d21,0xce6127,0x623925,0x332923][k]
 const skull=new T.PlaneGeometry(1,1,144,90),pos=skull.attributes.position
 const profile=[[.001,.075,-.193],[.139,.147,-.18],[.245,.24,-.124],[.306,.31,-.049],[.339,.363,-.016],[.365,.393,.001],[.377,.416,.015],[.383,.422,.039],[.372,.403,.047],[.334,.365,.048],[.246,.302,.06],[.001,.001,.03]]
 const shape=new T.CatmullRomCurve3(profile.map(q=>V(...q)))
 for(let i=0;i<pos.count;i++){
 let a=pos.getX(i)*PI*2,y=pos.getY(i),q=shape.getPoint(y+.5)
 let x=sin(a)*q.x,z=-cos(a)*q.y+q.z
 const bump=(u,v,r,s)=>Math.exp(-(((abs(x)-u)/r)**2+((y-v)/s)**2))
 if(cos(a)>0){
 z+=.034*bump(.126,-.018,.087,.06)-.031*bump(.128,.05,.131,.041)-.031*bump(.192,-.127,.113,.073)
 z-=.031*bump(.124,-.045,.062,.031)+(k===2?.071:.08)*bump(0,-.1,.039,.115)+(k===1?.086:.057)*bump(0,-.164,.044,.033)+.038*bump(.042,-.18,.025,.02)
 z-=.037*bump(0,-.24,.142,.076)+.014*bump(0,-.26,.079,.015)+.019*bump(0,-.287,.078,.017)+.044*bump(0,-.371,.132,.059)
 }
 const jaw=Math.pow(clamp((-y+.04)/.44,0,1),.77)
 x*=1+([-.029,.109,-.048,.061][k])*jaw
 if(k===2&&cos(a)>0)z-=.016*bump(.176,-.107,.125,.078)
 pos.setXYZ(i,x,y*(k===1?1.032:k===2?.963:1),z)
 }
 skull.computeVertexNormals()
 const skinMap=portrait(k)
 mesh(p,skull,new T.MeshStandardMaterial({map:skinMap,emissiveMap:skinMap,emissive:0xffceb0,emissiveIntensity:.132,roughness:.72,side:T.DoubleSide}))
 for(let s of [-1,1]){
 oval(p,skin,s*.351,-.086,.01,.074,.103,.049)
 oval(p,k===2?0x88452d:0xba6c50,s*.369,-.081,-.023,.044,.067,.022)
 oval(p,skin,s*.362,-.105,-.042,.024,.037,.012)
 if(!k){
 const frame=ring(p,0x190e09,s*.147,-.046,-.417,.119,.0073);frame.rotation.y=s*-.115
 let lens=mesh(p,new T.CircleGeometry(.117,40),new T.MeshPhongMaterial({shininess:85,side:T.DoubleSide,color:0xabcbdc,transparent:true,opacity:.074,depthWrite:false}),s*.147,-.048,-.421)
 lens.rotation.y=s*-.115;lens.castShadow=false;lens.userData.lens=true
 sweep(p,black,[[s*.266,-.039,-.407],[s*.318,-.032,-.317],[s*.38,-.008,-.107],[s*.399,-.019,-.012]],.007,.96,0)
 oval(p,0xb98443,s*.269,-.031,-.412,.009)
 }}
 if(!k)sweep(p,black,[[-.032,-.034,-.422],[0,-.02,-.434],[.032,-.034,-.422]],.008,1,0)
 const scalp=group(p,0,.008,.005);scalp.scale.set(.897,.974,1.01);locks(scalp,k,hair,hi);batch(scalp);batch(p)
}
// Profiles sampled along the garment axis. The tension of each cross-section
// falls away at elbows and at the waist, leaving softer folds at those points.
function tailor(p,color,profiles,wrinkle=.01,stretch=.8){
 const a=new T.CatmullRomCurve3(profiles.map(([x,y,z])=>V(x,y,z)))
 const count=32,len=28,geo=new T.PlaneGeometry(1,1,count,len),pos=geo.attributes.position
 let across=V(1,0,0)
 for(let j=0;j<=len;j++){
 let u=j/len,tan=a.getTangent(u),dir=V().crossVectors(tan,across).normalize()
 across=V().crossVectors(dir,tan).normalize()
 let center=a.getPoint(u),i=min(profiles.length-2,Math.floor(u*(profiles.length-1))),l=profiles[i][3],radius=l+(profiles[i+1][3]-l)*(u*(profiles.length-1)-i)
 for(let b=0;b<=count;b++){
 let f=b/count*2*PI,r=radius+wrinkle*sin(u*PI)*(.65*sin(8*f+2*u)+sin(37*u+sin(f)*4+sin(f*2)))
 let q=center.clone().addScaledVector(across,r*cos(f)).addScaledVector(dir,stretch*r*sin(f))
 pos.setXYZ(j*(1+count)+b,q.x,q.y,q.z)
 }}
 // Invert the grid's default winding.
 let index=geo.index.array
 for(let j=0;j<index.length;j+=3){let x=index[j];index[j]=index[j+2];index[j+2]=x}
 geo.computeVertexNormals();return mesh(p,geo,color)
}
function cloth(p,c,width,length,drop,scarf=false){
 let map=paint(384,768,(a,w,h)=>{
 let red=p.userData.kid!==3
 let color=red?'#90152b':'#114c40',metal=red?'#f7bc53':'#eee6cc'
 a.fillStyle=scarf?metal:color;a.fillRect(0,0,w,h)
 if(scarf){a.fillStyle=color;for(let j=0;j<h;j+=134){a.fillRect(0,j,w,87);a.fillRect(0,j+94,w,7)}}
 else{
 a.strokeStyle=metal;a.lineWidth=8;a.strokeRect(6,0,w-12,h-12);a.lineWidth=2;a.strokeRect(17,0,w-34,h-22)
 a.strokeStyle='#43111e';a.lineWidth=12;a.strokeRect(25,0,w-50,h-34)
 a.textAlign='center';a.fillStyle='#ffe5a5';a.font='bold 190px Georgia';a.shadowBlur=6;a.shadowColor='#3b0506'
 a.fillText(p.userData.num,192,305);a.font='bold 40px Georgia';a.fillText(['POTTER','WEASLEY','GRANGER',''][p.userData.kid],192,126)
 a.lineWidth=2;a.strokeStyle='#ffd07666';a.setLineDash([4,4]);a.strokeRect(36,0,w-72,h-46)
 }
 for(let i=0;i<h;i+=3){a.fillStyle='#21051221';a.fillRect(0,i,w,1)}
 let dark=a.createLinearGradient(0,0,0,h);dark.addColorStop(0,'#220418b0');dark.addColorStop(.32,'#26000d00');dark.addColorStop(1,'#16071e35')
 a.fillStyle=dark;a.fillRect(0,0,w,h)
 })
 const W=28,H=26
 let geo=new T.PlaneGeometry(1,1,W,H),m=mesh(p,geo,new T.MeshStandardMaterial({map,side:T.DoubleSide,roughness:.95}))
 let pos=geo.attributes.position
 m.userData.wave=(t,bank=0)=>{
 for(let i=0;i<pos.count;i++){
 let f=Math.floor(i/(W+1))/H,v=i%(W+1)/(W*.5)-1,s=sin(f*10-t*6.4+v*.9),tuck=sin(PI*f)
 let x=v*width*(.51+.73*f+.14*tuck)+f*f*(s*.09+.36*bank)
 let y=-drop*(.7*f+.3*tuck)+f*(.1*s+.042*sin(f*15-t*7+v*5))-.12*v*v*(1+f)+.039*cos(v*12+f*4-t*2)*f
 if(!scarf)y-=(.086+.14*tuck)*v*v
 else {y+=.16*f*f;x+=.22*sin(f*2.78)*f}
 pos.setXYZ(i,x,y,length*f-.16*f*v*v-.048*tuck*sin(v*6))
 }
 pos.needsUpdate=true;geo.computeVertexNormals()
 };m.userData.wave(0);m.frustumCulled=false;return m
}
export function player(scene,k,homeKeeper=false){
 let root=group(scene),p=group(root),head=group(root,0,1.16,-.49),enemy=k===3&&!homeKeeper
 const robe=enemy?0x124439:0x6f0c1f,light=enemy?0xdae1d1:0xffb526,lining=enemy?0x256653:0x8a1622
 face(head,k);head.scale.setScalar(.546);head.position.set(0,1.103,-.792)
 // Hand-lashed broom
 let path=[[0,.13,-2.08],[0,.088,-1.9],[0,0,-1.6],[0,0,-.35],[0,.035,.83],[0,-.012,1.43]]
 sweep(p,0x7c3c19,path,.058,1,0,33,14)
 for(let j=0;j<9;j++){
 let a=j*2.4
 sweep(p,j%2?0xad6232:0x542712,path.map(([x,y,z])=>[x+.056*sin(a),y+.056*cos(a),z]),.003,1,0,30,4)
 }
 oval(p,0xe5b55d,0,.13,-2.08,.059)
 for(let i=0;i<9;i++){
 let a=i*.032;rod(p,i%3===0?0xeabb65:0x50271a,[0,.121-a*.29,-2.055+a],[0,.112-a*.29,-2.026+a],.063,.064,16)
 }
 for(let i=0;i<15;i++)rod(p,i%5===0?0xc99653:0x3b1b16,[0,0,-1.43+i*.036],[0,0,-1.396+i*.036],.069,.068,16)
 for(let i=0;i<117;i++){
 let a=i*2.4,r=.10+rnd()*.19,z=2.24+rnd()*.48,path=[]
 for(let f of [0,.26,.55,.82,1]){
 let b=a+f*.51,v=(.055+r*Math.pow(sin(f*1.68),1.33))*(1-f**5*.42)
 path.push([v*sin(b),v*cos(b)-.14*f*f,1.04+(z-1.04)*f])
 }
 sweep(p,[0x422115,0x64321d,0x854f24,0x492111,0xab692e][i%5],path,.019+rnd()*.013,.83,1,7,5)
 }
 rod(p,0x512514,[0,0,1.15],[0,-.092,2.32],.09,.16)
 for(let d of [1.18,1.35,1.47])for(let n=0;n<3;n++){
 let r=.093+(d-1.18)*.309
 rod(p,n===1?0xffc866:0x9b6025,[0,-.018,d+n*.024],[0,-.018,d+.024+n*.024],r,r+.011,24)
 }
 // Asymmetric racing stance with the right hand free to throw.
 batch(p);p.scale.set(.79,.79,1.08)
 const body=group(root),trunk=group(body),left=group(body),right=group(body)
 const jacket=0x731326,lapel=enemy?0x195345:0x9c1e2b
 tailor(trunk,robe,[[0,.127,.061,.228],[0,.231,-.018,.252],[0,.352,-.146,.232],[0,.47,-.294,.26],[0,.601,-.418,.296],[0,.684,-.55,.34],[0,.754,-.611,.292],[0,.81,-.66,.158]],.016,.79)
 oval(trunk,robe,0,.19,.00,.246,.20,.253)
 rod(trunk,k===2?0x91604a:0xd4936e,[0,.731,-.63],[0,.987,-.789],.116,.108,18)
 for(let i=0;i<3;i++){
 let h=.258+.031*i,z=-.043-i*.031
 rod(trunk,i===1?0x341c18:0x53281c,[0,h,z],[0,h+.034,z-.035],.256,.255,28)
 }
 for(let side of [-1,1]){
 let leg=group(body),s=side
 const hip=[s*.14,.195,.046],knee=[s*.286,-.17,-.423],heel=[s*.272,-.622,.148]
 tailor(leg,0xc5a375,[[...hip,.132],[s*.195,.125,-.088,.152],[s*.221,.046,-.168,.143],[s*.25,-.012,-.29,.125],[...knee,.114]],.008,.94)
 sweep(leg,0x775035,[[s*.28,.166,.008],[s*.329,.09,-.15],[s*.37,.008,-.302],[s*.4,-.18,-.43]],.008,.61,0)
 oval(leg,glove,...knee,.124)
 tailor(leg,0x381e16,[[...knee,.121],[s*.297,-.283,-.295,.128],[s*.3,-.392,-.157,.111],[s*.288,-.536,.042,.083],[...heel,.078]],.004,.93)
 let foot=group(leg,...heel);foot.rotation.x=-.15
 oval(foot,0x381d16,0,-.046,-.069,.094,.111,.206)
 oval(foot,0x21161a,0,-.104,-.081,.103,.059,.231)
 oval(foot,0x522618,0,-.064,-.211,.097,.067,.091)
 for(let j=0;j<4;j++){
 let a=V(...knee).lerp(V(...heel),.19+.215*j),b=V(...knee).lerp(V(...heel),.26+.215*j),r=[.137,.132,.117,.099][j]
 rod(leg,0x6d3a21,a.toArray(),b.toArray(),r,r-.003,18)
 box(leg,0xd89e4a,a.x+s*r,a.y-.014,a.z+.018,.017,.033,.055).rotation.x=-.69
 }
 oval(leg,0x8a4f2a,s*.289,-.156,-.486,.134,.149,.073);oval(leg,0x492216,s*.289,-.156,-.496,.125,.143,.078)
 for(let j of [-1,1])oval(leg,0xd69f50,s*.39,-.15+j*.079,-.519,.014)
 batch(leg);batch(foot)
 let arm=s===1?right:left
 const sh=[s*.268,.681,-.526],el=s===1?[.48,.327,-.372]:[-.345,.438,-.945],hand=s===1?[.526,.38,-.927]:[-.026,.043,-1.438]
 let a=V(...sh),b=V(...el),d=V(...hand)
 function band(start,stop,f,portion,r,c){
 let v=start.clone().lerp(stop,f),u=start.clone().lerp(stop,f+portion)
 rod(arm,c,v.toArray(),u.toArray(),r,r-portion*.038,20)}
 oval(arm,robe,...sh,.156,.162,.16)
 tailor(arm,robe,[[...sh,.148],[...a.clone().lerp(b,.32).toArray(),.143],[...a.clone().lerp(b,.71).toArray(),.119],[...el,.115]],.009,.94)
 for(let f of [.31,.39,.59])band(a,b,f,f===.39?.13:.03,.163-f*.045,light)
 oval(arm,lapel,...el,.123)
 tailor(arm,lining,[[...el,.115],[...b.clone().lerp(d,.3).toArray(),.107],[...hand,.078]],.005,.95)
 band(b,d,.144,.732,.124,0x4c2119)
 for(let f of [.14,.305,.654,.8]){
 band(b,d,f,.065,.139-f*.044,0x2d1a18)
 band(b,d,f,.014,.14-f*.044,0xb88044)
 }
 for(let j=0;j<9;j++){let q=b.clone().lerp(d,.374+j*.03);oval(arm,0xbe8b44,q.x+s*.106,q.y+.004,q.z,.006)}
 oval(arm,glove,...hand,.097,.069,.099)
 for(let j=0;j<4;j++){
 let [x,y,z]=hand
 if(s===1){
 let start=[x+.058-j*.034,y,z-.019]
 sweep(arm,0x522921,[start,[start[0],y+.049,z-.067],[start[0],y+.112,z-.073],[start[0],y+.14,z-.049]],.021,.86,0,7)
 }else{
 let tip=z-.066+j*.043
 sweep(arm,0x512a21,[[x,y+.041,tip],[x+.078,y+.012,tip],[x+.09,y-.048,tip],[x+.051,y-.091,tip]],.023,.86,0,6)
 }}
 oval(arm,0x643628,hand[0]+s*.052,hand[1]+.048,hand[2]-.032,.044,.041,.076)
 oval(arm,lapel,s*.323,.68,-.539,.141,.145,.139)
 for(let j=0;j<2;j++){
 let a=[];for(let n=0;n<13;n++){let f=n/12*2*PI;a.push([s*(.426+j*.014),.682+(.099-j*.014)*cos(f),-.54+(.1-j*.019)*sin(f)])}
 sweep(arm,j?light:0x602c17,a,.006,1,0,18)
 }
 for(let n=0;n<8;n++){let a=n*PI/4;rod(arm,light,[s*.466,.681,-.54],[s*.458,.681+cos(a)*(n%2?.034:.064),-.54+sin(a)*(n%2?.034:.064)],.015,.001,5)}
 batch(arm)
 arm.children[0].geometry.translate(-sh[0],-sh[1],-sh[2]);arm.position.copy(a)
 }
 // Keep the ball on the throwing hand while the other hand lifts the wand.
 const wand=group(left,.242,-.638,-.912)
 rod(wand,0x502c21,[0,0,.16],[0,0,-.95],.044,.016,12)
 rod(wand,0x201d23,[0,0,.135],[0,0,-.14],.054,.048,12)
 for(const z of [-.2,-.135,.14])rod(wand,gold,[0,0,z],[0,0,z-.026],.054)
 const tip=oval(wand,new T.MeshBasicMaterial({color:k===3?0xff7044:0x9afaff,toneMapped:false}),0,0,-.95,.05)
 // Raised rib-knit collar
 for(let j=0;j<5;j++){
 let o=ring(trunk,j===2||j===4?light:robe,0,.791+j*.022,-.669-j*.018,.193-j*.008,.038)
 o.rotation.x=1.08
 }
 for(let s of [-1,1]){
 sweep(trunk,lining,[[s*.177,.847,-.758],[s*.108,.714,-.826],[0,.519,-.67]],.05,.6)
 sweep(trunk,light,[[s*.148,.81,-.806],[s*.086,.698,-.844],[0,.52,-.692]],.007,1,0)
 }
 batch(trunk)
 body.userData.num=homeKeeper?1:[7,2,5,9][k];body.userData.kid=k
 let cape=cloth(body,robe,.577,2.25,.424);cape.position.set(0,.887,-.541)
 let scarf=cloth(body,light,.101,1.7,.206,true);scarf.position.set(.17,.95,-.55)
 let shadow=mesh(scene,new T.CircleGeometry(1,20),new T.MeshBasicMaterial({transparent:true,opacity:.29,color:0x18121c}));shadow.rotation.x=-PI/2;shadow.scale.set(.85,2.64,1)
 root.traverse(o=>{if(o.isMesh){o.castShadow=!o.userData.lens;o.receiveShadow=true}})
 root.userData={k,head,shadow,body,right,
  wave(t,bank=0,action=0,carrying=false,spell=0){
   cape.userData.wave(t,bank);scarf.userData.wave(t+.32,bank)
   let a=sin(t*2.73+k)*.012
   left.rotation.set(.82*spell,.86*spell,0,'YXZ')
   wand.visible=spell>.04
   wand.rotation.set(-.57*spell,-.58*spell,0)
   tip.scale.setScalar(.065*spell*(1+.22*sin(35*t)))
   right.rotation.x=action*1.24+(carrying?.03:-.53)+a
   right.rotation.y=action*.24+(carrying?0:.73)
   right.rotation.z=-.09*action
   body.rotation.z=-.147*bank+a
   head.position.x=.13*bank;head.position.y=1.103+a
   head.rotation.y-=.378*bank
   shadow.visible=root.visible;shadow.position.set(root.position.x,.06,root.position.z)
  }}
 return root
}
export function snitch(scene){
 let o=group(scene);mesh(o,new T.SphereGeometry(.245,44,32),gold)
 const enamel=new T.MeshStandardMaterial({color:0x9e5219,metalness:.54,roughness:.38})
 const silver=new T.MeshStandardMaterial({color:0xfff4df,metalness:.53,roughness:.32,emissive:0x594433,side:T.DoubleSide})
 const shine=paint(128,128,(c)=>{let a=c.createRadialGradient(64,64,0,64,64,64);a.addColorStop(0,'#fffa9185');a.addColorStop(.35,'#ffc93a42');a.addColorStop(1,'#ffd11900');c.fillStyle=a;c.fillRect(0,0,128,128)})
 add(o,new T.Sprite(new T.SpriteMaterial({map:shine,blending:T.AdditiveBlending,transparent:true,depthWrite:false})),0,0,.11).scale.setScalar(1.64)
 for(let k=0;k<6;k++){let r=ring(o,enamel,0,0,0,.244,.006);r.rotation.y=k*PI/6;r.rotation.x=.33}
 for(let s of [-1,1]){
 for(let d of [.209,.172,.153,.108]){
  ring(o,d===.172?enamel:gold,0,0,s*Math.sqrt(.245**2-d*d),d,.007)
 }
 for(let j=0;j<12;j++)oval(o,gold,.13*sin(j*PI/6),.13*cos(j*PI/6),s*.207,.011)
 let wing=group(o,s*.174,0,0)
 oval(wing,enamel,0,0,0,.1,.079,.059)
 for(let j=0;j<13;j++){
  let b=j/12,len=1.177-.59*b,curve=[[s*.014,-.016,.012],[s*len*.27,.187-b*.21,.04],[s*len*.68,.31-b*.37,.022],[s*len,.55-.72*b,-.028]]
  sweep(wing,silver,curve,.048-b*.023,.26,1,12,6,V(0,1,0))
  sweep(wing,j%3?gold:enamel,curve.map(([x,y,z])=>[x,y+.012,z+.014]),.006,.8,1,10,5,V(0,1,0))
 }
 sweep(wing,gold,[[0,.034,0],[s*.26,.22,.052],[s*.72,.33,.047],[s*1.18,.56,0]],.019,.92,1,21)
 o.userData[s]=wing
 }
 o.userData.wave=t=>{for(let s of [-1,1])o.userData[s].rotation.z=sin(t*23)*s*.59};return o
}
