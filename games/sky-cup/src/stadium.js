// Highland ground. Scenic layers have different depths for parallax; the stadium itself
// is built on an elliptic plan. Maps, patterns and grandstands are drawn locally.
import * as T from 'three'

const {PI,sin,cos,abs,min,max,hypot,floor,pow,exp}=Math,TAU=2*PI,cl=x=>min(1,max(0,x))
export const gates=[[-14,13],[0,21],[14,13]],end=-140
let seed=12972
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const pick=a=>a[floor(random()*a.length)]
function bitmap(w,h,draw){
 const el=document.createElement('canvas');el.width=w;el.height=h
 draw(el.getContext('2d'),w,h)
 return el
}
function texture(el){
 const map=new T.CanvasTexture(el);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
function paint(w,h,draw){return texture(bitmap(w,h,draw))}
function linear(c,x,y,a,b,...colors){
 const g=c.createLinearGradient(x,y,a,b)
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
 return g
}
function glow(c,x,y,r,...colors){
 const g=c.createRadialGradient(x,y,0,x,y,r)
 colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
 c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)
}
function poly(c,col,...pts){
 c.beginPath();c.moveTo(pts[0],pts[1])
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.closePath();c.fillStyle=col;c.fill()
}
function stroke(c,col,width,...pts){
 c.beginPath();c.moveTo(pts[0],pts[1])
 for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1])
 c.strokeStyle=col;c.lineWidth=width;c.stroke()
}
function oval(c,col,x,y,r,b=r){
 c.beginPath();c.ellipse(x,y,r,b,0,0,TAU);c.fillStyle=col;c.fill()
}
function grain(c,w,h,s){
 const d=c.getImageData(0,0,w,h),p=d.data
 for(let j=0;j<p.length;j+=4){const v=(random()-.5)*s;p[j]+=v;p[j+1]+=v;p[j+2]+=v}
 c.putImageData(d,0,0)
}
function add(p,o,x=0,y=0,z=0){p.add(o);o.position.set(x,y,z);return o}
function mesh(p,geo,mat,...pos){return add(p,new T.Mesh(geo,mat),...pos)}
const unlit=(map,options={})=>new T.MeshBasicMaterial({map,...options})
// Each panorama follows the same circuit. The two straight stretches preserve
// perspective at both sets of hoops. The curved ends have equal texel density.
const circuit=[[0,1]]
for(let s of [-1,1]){
 for(let i=0;i<=56;i++){
  const a=i*PI/56
  circuit.push([s*(.78+.5*sin(a)),-s*cos(a)])
 }
}
circuit.push([0,1])
let perimeter=0
for(let [i,p] of circuit.entries()){
 const last=circuit[i-1]
 if(i)perimeter+=hypot(p[0]-last[0],p[1]-last[1])
 p.push(perimeter)
}
function panorama(scene,radius,base,height,width,rows,design,kind){
 const map=paint(width,rows,(c,w,h)=>design(c,w,h,radius*perimeter))
 map.wrapS=T.RepeatWrapping
 const sky=kind==='sky',rock=kind==='rock'
 const geo=new T.PlaneGeometry(1,1,circuit.length-1,sky?2:1),{position,uv}=geo.attributes
 for(let [i,[x,z,d]] of circuit.entries()){
  const u=d/perimeter
  for(let j=0;j<=(sky?2:1);j++){
   const k=i+j*circuit.length,cap=sky&&!j,top=j===(sky?1:0),r=cap?0:radius
   position.setXYZ(k,r*x,base+(cap?height*1.32:top?height:0),r*z)
   uv.setXY(k,u,cap||top?1:0)
  }
 }
 // A soft rock edge resolves the fine snowline against the bright sky.
 const layer=mesh(scene,geo,unlit(map,{fog:false,transparent:rock,depthWrite:!rock,alphaTest:rock||sky?0:.34}))
 if(rock)layer.renderOrder=-10
}
function landmark(scene,map,x,y,z,w,h){
 const obj=mesh(scene,new T.PlaneGeometry(w,h),unlit(map,{fog:false,transparent:true,depthWrite:false}),x,y,z)
 obj.renderOrder=-9
 if(z>0)obj.rotation.y=PI
}
function clouds(c,w,h,span){
 const noise=bitmap(w,h,(a)=>{
  a.fillStyle='#818181';a.fillRect(0,0,w,h)
  for(let n=0;n<7;n++){
   const d=1<<n,nx=53*d
   const tile=bitmap(nx+2,9*d,(f,A,B)=>{
    const img=f.createImageData(A,B),ar=img.data
    for(let i=0;i<ar.length;i+=4)ar[i]=ar[i+1]=ar[i+2]=random()*256,ar[i+3]=255
    // Interpolate across both ends of the noise lattice at every octave.
    const p=new Uint32Array(ar.buffer)
    for(let y=0;y<p.length;y+=A){p[y]=p[y+nx];p[y+nx+1]=p[y+1]}
    f.putImageData(img,0,0)
   })
   a.globalAlpha=[.82,.44,.27,.18,.10,.066,.042][n]
   a.drawImage(tile,-w/nx,0,w+2*w/nx,h)
  }
 }).getContext('2d').getImageData(0,0,w,h).data
 const d=c.createImageData(w,h),ar=d.data
 for(let y=0;y<h;y++){
  const q=cl(y/h*1.1),edge=cl(y/(h*.23)),fade=edge*edge*(3-2*edge)
  let r=49+q*194,b=168+q*49,g=103+q*124
  for(let x=0;x<w;x++){
   const idx=(x+y*w)*4,v=noise[idx],v2=noise[(max(y-6,0)*w+(x+w-6)%w)*4]
   const patch=cl((v-129+15*q)*.053)*fade,shade=cl(.04*(v2-107)+.025*(v2-v))
   ar[idx]=r*(1-patch)+(255-50*shade)*patch
   ar[idx+1]=g*(1-patch)+(253-41*shade)*patch
   ar[idx+2]=b*(1-patch)+(242-30*shade)*patch
   ar[idx+3]=255
  }
 }
 c.putImageData(d,0,0)
 glow(c,w*(.5-105/span),.562*h,w*93/span,'#fff6c8fc','#ffedab52','#ffe79d00')
}
function ridge(w,back,span){
 const pixels=new Uint32Array(back.buffer),size=span*2752/426,scale=size/w
 const haze=[30,20,16]
 // Quantise the number of waves around the circuit, keeping the original
 // phase above the castle. Both the skyline and its slopes close smoothly.
 const wave=f=>TAU*Math.round(size*f/TAU)/w
 const freq=[.007,.0133,.0222,.055,.142,.391].map(wave)
 const strata=[.039,.078,.195,.36,.8].map(wave)
 for(let layer=0;layer<3;layer++){
  const base=[[143,162,177],[104,134,150],[67,99,110]][layer],off=layer*58+123,phase=layer*219+1376
  const peaks=new Float32Array(w)
  for(let x=0;x<w;x++){
   const k=x-w/2
   peaks[x]=off+76*sin(freq[0]*k+.007*phase)+34*sin(freq[1]*k+.0133*phase)+19*sin(freq[2]*k+.0222*phase)+10*sin(freq[3]*k+.055*phase)+4*sin(freq[4]*k+.142*phase)+3*sin(freq[5]*k+.391*phase)+3*random()
  }
  const previous=new Int16Array(w)
  const bend=wave(.023),fault=wave(.005)
  for(let y=0;y<395;y+=3){
   for(let x=0;x<w;x++){
    const a=x-w/2
    const k=a+(phase+sin(y*.021+a*bend+1376*.023)*y*.133+sin(y*.03)*sin(a*fault+1376*.005)*y*.32)/scale
    const r=.48*sin(strata[0]*k)+.24*sin(strata[1]*k)+.15*sin(strata[2]*k)+.1*sin(strata[3]*k)+.08*sin(strata[4]*k)
    const px=peaks[x]*.65+.35*peaks[floor(k+w*1.5)%w]+y+y*.47*r
    const grad=(peaks[(x+10)%w]-peaks[(x+w-9)%w])*.54
    const snow=layer===0&&px+28*r<121?73:layer===1&&px+15*r<95?37:0
    const shade=grad+25*r+snow+11*(random()-.5),fade=cl(y/255)
    const row=max(0,floor(px)),i=(row*w+x)*4
    if(i+4>back.length)continue
    for(let j=0;j<3;j++)back[i+j]=base[j]+shade*(1-fade*.7)+fade*haze[j]
    back[i+3]=255
    if(y)for(let k=previous[x]+1;k<row;k++)pixels[k*w+x]=pixels[i/4]
    previous[x]=row
   }
  }
 }
}
function mountainMap(c,w,h,span){
 const d=c.createImageData(w,h)
 ridge(w,d.data,span)
 // Fill hairline gaps beneath sharp overhangs with the nearest rock colour.
 const rgba=new Uint32Array(d.data.buffer)
 for(let x=0;x<w;x++){
 let col=0
 for(let i=x;i<rgba.length;i+=w){if(rgba[i])col=rgba[i];else if(col)rgba[i]=col}
 }
 // Keep transparent mountain pixels pale for texture mipmaps.
 for(let x=0;x<w;x++){
 let col=0
 for(let i=x+(h-1)*w;i>=0;i-=w){
 if(rgba[i])col=rgba[i]
 else rgba[i]=col&0x00ffffff
 }}
 c.putImageData(d,0,0)
}
function fir(c,x,y,s,dark,light){
 c.save();c.translate(x,y);c.scale(s,s)
 c.fillStyle=dark;c.fillRect(-.7,-20,1.4,23)
 for(let i=0;i<22;i++){
 let q=i/22,a=22-q*20,k=q*5+.8,b=k*(.75+.79*random())
 poly(c,dark,-b,-a+2.3,0,-a-2.5,k,-a+2.7,.3,-a+1.6,0,-a+2.9)
 if(i%2===0)poly(c,light,-b,-a+2.4,-.3,-a-1.55,-.7,-a+.5)
 }
 c.restore()
}
function valley(c,w,h){
 c.fillStyle='#283c2e';c.fillRect(0,0,w,h)
 for(let i=0;i<4100;i++){
  const x=random()*w,y=random()*h
  glow(c,x,y,3+random()*26,random()<.5?'#4f62363e':'#11241e6c','#243c1300')
 }
 grain(c,w,h,12)
}
// Small stands of spruce between the seating and the painted horizon.
// All cutouts share a single draw call and one atlas.
function understory(scene){
 const ground=bitmap(768,768,valley),shade=ground.getContext('2d')
 const map=paint(1024,384,c=>{
  for(let i=0;i<4;i++){
   const x=i*256+128
   const dark=['#213634','#283d37','#1e3435','#253b35'][i]
   const light=['#4e654b','#657c58','#4a6850','#546944'][i]
   // Irregular sprays of needles keep the nearest trees from reading as cones.
   c.fillStyle='#281e18';c.fillRect(x-5,92,10,292)
   for(let j=0;j<36;j++){
    const y=28+j*8
    for(let d of [1,-1]){
     const len=(12+j*2.6)*(.59+random()*.47)
     poly(c,dark,x,y-19,x+len*d,y+21,x+d*len*.5,y+19,x,y+15)
     for(let k=0;k<9;k++){
      const q=random(),tip=x+len*d*q,b=y+q*28
      const tint=d===1?'#172833aa':random()<.56?light:'#2d4943'
      poly(c,tint,tip,b-11,tip+d*(3+random()*16),b+random()*19,tip-d*6,b+4)
     }
    }
   }
  }
 })
 const v=[],uv=[],index=[]
 for(let i=0;i<1910;i++){
  const a=random()*TAU,r=39+random()*55,x=r*sin(a),z=r*2.33*cos(a)
  if(abs(z)>91.5)continue
  const h=4+random()*8+(min(85,r)-39)*.13
  glow(shade,384+x*768/314,384+z*768/314,h*1.17,'#0a1619db','#13232370','#23342300')
  const q=floor(random()*4)/4
  for(let t of [a,a+PI*.5]){
   const k=v.length/3,dx=cos(t)*h*.215,dz=-sin(t)*h*.215
   v.push(x-dx,-.1,z-dz,x+dx,-.1,z+dz,x-dx,h,z-dz,x+dx,h,z+dz)
   uv.push(q,0,q+.25,0,q,1,q+.25,1)
   index.push(k,k+1,k+2,k+2,k+1,k+3)
  }
 }
 const forest=new T.BufferGeometry()
 forest.setAttribute('position',new T.Float32BufferAttribute(v,3))
 forest.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 forest.setIndex(index)
 mesh(scene,forest,unlit(map,{side:T.DoubleSide,alphaTest:.44}))
 const earth=mesh(scene,new T.CircleGeometry(157,64),unlit(texture(ground)),0,-.14,0)
 earth.rotation.x=-PI/2
}
function woods(c,w,h,span,near=false){
 const reference=near?1024:864,scale=span*reference*2/(near?252:301)/w
 const slope=[.011,.021].map(f=>TAU*Math.round(f*w*scale/TAU)/w)
 // Open a shallow valley under the viaduct. The dark understory follows
 // the first row of trunks all the way down to the ground.
 function bank(x,j){
  const a=x-w/2
  return 146+j*36+sin(slope[0]*a+reference*.011-j*.7)*28+sin(slope[1]*a+reference*.021+j)*13+pow(.5+.5*cos(x*TAU/w),10)*(near?48:31)
 }
 c.fillStyle=linear(c,0,122,0,h,'#496b67','#213e3b','#223a29')
 c.beginPath();c.moveTo(0,h)
 for(let i=0;i<=w;i+=4)c.lineTo(i,bank(i,0)-13)
 c.lineTo(w,h);c.fill()
 for(let j=0;j<6;j++){
  const depth=j<2?['#557577','#758e7e']:j<4?['#315457','#5d775b']:['#233e41','#53684c']
  for(let i=0;i<w*.183;i++){
   const x=random()*w,y=bank(x,j),s=1.16+random()*(1.91+j*.21),saved=seed
   fir(c,x,y,s,...depth)
   if(x<52||w-x<52){seed=saved;fir(c,x+(x<52?w:-w),y,s,...depth)}
  }
 }
}
// Distinct home-end landmark behind the near pines.
function viaduct(c,w,h){
 const deck=194
 c.save();c.translate(190,0);w=1200
 // Recessed stonework and sunlit voussoirs around each arch.
 for(let i=0;i<10;i++){
  const x=i*120
  c.fillStyle=linear(c,x-13,0,x+108,0,'#737076','#9c8d7c','#766c69','#876e60')
  c.beginPath();c.moveTo(x,deck);c.lineTo(x,h);c.lineTo(x+13,h)
  c.arc(x+60,deck+70,47,PI,TAU);c.lineTo(x+107,h);c.lineTo(x+120,h);c.lineTo(x+120,deck);c.fill()
  c.fillStyle='#434551';c.fillRect(x+12,deck+70,10,h)
  stroke(c,'#4d4a50',3,x+11,deck+70,x+11,h)
  for(let a=0;a<PI;a+=.077){
   const X=x+60-52*cos(a),Y=deck+70-52*sin(a)
   stroke(c,pick(['#877970','#756860','#b4a190','#857269']),3.5,X-4*cos(a),Y-4*sin(a),X+5*cos(a),Y+5*sin(a))
  }
  c.fillStyle=linear(c,x-10,0,x+9,0,'#a39582','#8b776c','#625c5c')
  c.fillRect(x-10,deck+15,20,h)
  for(let j=0;j<280;j++){
   c.fillStyle=j%2?'#30262b35':'#ffd19244'
   c.fillRect(x-10+random()*14,deck+21+random()*147,6,2)
  }
  c.fillStyle='#4a464d';c.fillRect(x-13,deck+62,26,6)
  c.fillStyle='#ac9782';c.fillRect(x-13,deck+62,24,2)
 }
 c.fillStyle='#4c4144';c.fillRect(0,deck-6,w,13)
 c.fillStyle='#ceb390';c.fillRect(0,deck-4,w,2)
 for(let i=1;i<=7;i++){
  const x=672-i*85
  c.fillStyle='#392e32';c.fillRect(x,deck-12,84,8)
  c.fillStyle='#813e3a';c.fillRect(x+1,deck-36,81,26)
  c.fillStyle='#363744';c.fillRect(x-1,deck-39,85,5)
  for(let j=0;j<9;j++){
   c.fillStyle=pick(['#ffd98f','#ffd37a','#988676','#c98d59'])
   c.fillRect(x+5+8*j,deck-31,6,11)
  }
 }
 for(let x=682;x<780;x+=17)oval(c,'#2a2631',x,deck-11,9)
 c.fillStyle='#4a3033';c.fillRect(670,deck-43,32,28)
 c.fillStyle='#332f38';c.fillRect(668,deck-46,36,5);c.fillRect(700,deck-35,71,20)
 c.fillRect(751,deck-53,13,22);c.fillRect(748,deck-54,19,4)
 c.fillStyle='#87524c';c.fillRect(668,deck-17,111,4)
 c.fillStyle='#ffcb7e';c.fillRect(681,deck-38,13,12)
 oval(c,'#fff2bb',772,deck-29,4)
 for(let j=0;j<58;j++){
  const q=j/58
  c.globalAlpha=(1-q)*.51
  glow(c,758-q*347,deck-51-66*Math.sqrt(q)+q*18*sin(q*13)-random()*(4+q*33),9+q*35+random()*19,'#ede4d5d4','#dfd9d286','#e0dacf00')
 }
 c.globalAlpha=1
 for(let x=0;x<w;x+=10)stroke(c,'#4b3c3d',1,x,deck-8,x,deck-2)
 stroke(c,'#433841',2,0,deck-8,w,deck-8)
 for(let side of [1,-1]){
  c.save();if(side<0){c.translate(w,0);c.scale(-1,1)}
  poly(c,'#4e6363',-164,h,-103,269,-22,155,62,158,124,201,204,338,204,h)
  for(let j=0;j<350;j++){
   const x=random()*334-155
   fir(c,x,166+pow((x-15)/165,2)*184+random()*168,1+random()*2.8,'#405455','#6d7b6c')
  }
  c.restore()
 }
 for(let j=0;j<240;j++){
  const x=random()*w
  fir(c,x,440+18*sin(x*.027)+random()*48,1.8+random()*2.8,'#284746','#456154')
 }
 c.restore();w=c.canvas.width
 c.globalCompositeOperation='source-atop'
 c.fillStyle=linear(c,0,0,0,h,'#eddcb633','#93b0be49','#93afbb8a');c.fillRect(0,0,w,h)
}
function castle(c,w,h){
 const wall='#8d7a6e',shade='#4b4a51',trim='#464554',blue='#383f55',warm='#d8bb91'
 function windows(x,y,n,size,dx){
 for(let j=0;j<n;j++){
 let X=x+j*dx,k=size
 poly(c,random()<.085?'#f6cb77':'#292932',X,y,X+k,y-k*1.1,X+k*2,y,X+k*2,y+k*4,X,y+k*4)
 stroke(c,'#faefcf87',.78,X+k*2,y,X+k*2,y+k*4,X,y+k*4)
 }}
 function tower(x,y,r,top){
 c.fillStyle=linear(c,x-r,0,x+r,0,'#b1a08c',wall,'#69616a','#534d55','#454550')
 c.fillRect(x-r,y,r*2,h-y)
 for(let i=0;i<200;i++){c.fillStyle=i%2?'#30262b21':'#fac37b1c';c.fillRect(x-r+random()*r*1.75,y+random()*(h-y),r*.25,2)}
 for(let j=0;j<5;j++){
 let Y=y+r*.35+j*r*1.28;c.fillStyle=trim;c.fillRect(x-r-1,Y,r*2+2,r*.09);c.fillStyle=warm;c.fillRect(x-r-1,Y-1,r*1.5,1)
 windows(x-r*.87,Y+.34*r,5,r*.078,.383*r)
 }
 poly(c,linear(c,x-r,0,x+r,0,'#655a5e',blue,'#252938'),x-r*1.17,y+3,x-r*.71,y-top*.19,x,y-top,x+r*.71,y-top*.19,x+r*1.2,y+3)
 stroke(c,'#e1b379',1.33,x-r*1.11,y,x-r*.7,y-top*.18,x,y-top)
 for(let j=1;j<9;j++){let k=j/9;c.fillStyle='#191b2c9f';c.fillRect(x-r*.87*k,y-top*(1-k),2*r*.87*k,1.6)}
 stroke(c,trim,1,x,y-top-16,x,y-top);oval(c,warm,x,y-top-15,2)
 if(r>22)poly(c,'#6b2629',x,y-top-14,x+26,y-top-10,x+17,y-top-8,x+22,y-top-4,x,y-top-6)
 }
 function hall(x,y,w){
 c.fillStyle=shade;c.fillRect(x,y,w,h-y)
 poly(c,blue,x-4,y,x+w*.12,y-w*.23,x+w*.87,y-w*.23,x+w+3,y)
 for(let j=0;j<10;j++)stroke(c,j===0?'#f7e4a7':'#19202d78',1.9,x+w*.012*j,y-w*.023*j,x+w-w*.012*j,y-w*.023*j)
 for(let j=0;j<w/18;j++){let X=x+18*j
 if(j%2===1) {
 poly(c,trim,X+1,y-15,X+8,y-31,X+14,y-15);c.fillStyle=wall;c.fillRect(X+3,y-15,10,15);windows(X+6,y-12,1,2,1)
 }
 
 c.fillStyle=wall;c.fillRect(X+6,y+4,12,h-y);c.fillStyle=warm;c.fillRect(X+5,y+5,2,h-y)
 windows(X+8,y+15,2,1.6,4)
 for(let i=0;i<4;i++)windows(X+9,y+42+i*25,1,2.7,3)
 poly(c,trim,X,y-2,X+3,y-11,X+9,y-1)
 }}
 for(let x=15;x<1055;x+=24) tower(x,305+57*sin(x*.013)+25*random(),6+random()*16,24+random()*44)
 hall(186,306,202);hall(505,235,178)
 tower(484,148,38,104);tower(440,205,18,80);tower(525,185,21,76)
 tower(377,211,25,101)
 hall(318,299,255);hall(597,297,220)
 for(let x of [293,326,559,588,718,814])tower(x,268+sin(x)*45,13,53)
 for(let x=90;x<1000;x+=45)tower(x,358+18*sin(x*.027),12,30)
 c.fillStyle=linear(c,0,430,0,h,'#35434000','#314341','#2c4942')
 c.fillRect(0,430,w,h-430)
 for(let j=0;j<260;j++)fir(c,random()*w,480+random()*124,2+random()*4,'#2f4650','#4c5a58')
 c.globalCompositeOperation='destination-in'
 c.fillStyle=linear(c,0,0,w,0,'#fff0','#fff','#fff','#fff','#fff','#fff','#fff','#fff','#fff','#fff0')
 c.fillRect(0,0,w,h)
 c.globalCompositeOperation='source-atop';c.fillStyle=linear(c,0,0,0,h,'#e1cba834','#a8bcc043','#a2bfc590');c.fillRect(0,0,w,h)
}
export function atmosphere(scene){
 const env=paint(512,256,(c,w,h)=>{
 c.fillStyle=linear(c,0,0,0,h,'#4d6f91','#fff9df','#acc7db','#473b2d','#6b6032','#3a3433');c.fillRect(0,0,w,h)
 c.fillStyle='#fff';c.fillRect(276,40,105,48);c.fillRect(64,89,38,41)
 })
 env.mapping=T.EquirectangularReflectionMapping;scene.environment=env;scene.environmentIntensity=.26
 scene.background=new T.Color(0xb1cde1)
 scene.fog=new T.FogExp2(0xb5cee0,.00194)
 scene.add(new T.HemisphereLight(0xfff5e7,0xbbbfc7,1.71))
 let sun=add(scene,new T.DirectionalLight(0xffeacb,2.48),-45,75,34)
 sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);sun.shadow.normalBias=.005;sun.shadow.bias=-.00021
 Object.assign(sun.shadow.camera,{near:.2,far:32,left:-2.6,right:2.6,top:2.6,bottom:-2.6});sun.shadow.camera.updateProjectionMatrix()
 scene.add(sun.target);scene.userData.key=sun
 add(scene,new T.DirectionalLight(0xffdcab,2.1),28,30,-65)
 // Keep the original view from midfield as the stadium expands. Each
 // layer retains its own depth, including the two separate forest rings.
 const valley=new T.Group()
 valley.scale.setScalar(2.4);valley.position.y=-20;scene.add(valley)
 panorama(valley,258,-23,260,4608,640,clouds,'sky')
 panorama(valley,158,-33,106,5760,688,mountainMap,'rock')
 panorama(valley,123,-33,74,4096,432,woods)
 landmark(valley,paint(1100,620,castle),-42,23.3,-110,104,58.4)
 landmark(valley,paint(1580,540,viaduct),0,20,110,189.6,64)
 panorama(valley,94,-24,56,4608,456,(...args)=>woods(...args,true))
 // Close the valley floor outside the grass, even at maximum altitude.
 const copse=new T.Group()
 copse.scale.set(2.4,1.57,2.4);scene.add(copse)
 understory(copse)
}
const red=['#8b1327','#dfa737','#d84037','#541228','G']
const green=['#17463c','#dfd8ae','#459887','#112b37','S']
function velvet(c,w,h,tone){
 c.fillStyle=tone;c.fillRect(0,0,w,h)
 for(let i=0;i<w;i++){
 let light=sin(i/w*TAU*9)+.6*cos(i/w*TAU*18)+.23*cos(i/w*TAU*37)
 c.fillStyle=light<0?'#17122b':'#ffe6a8';c.globalAlpha=abs(light)*(light<0?.32:.12);c.fillRect(i,0,1,h)
 }
 c.globalAlpha=1
}
function embroidery(c,x,y,r,t){
 c.save();c.translate(x,y);c.scale(r,r)
 for(let s of [-1,1]){
 c.save();c.scale(s,1)
 for(let j=0;j<8;j++){
 let a=j*.097-.35,b=.93-.137*j
 c.save();c.translate(.85*cos(a),b);c.rotate(.3-j*.15)
 poly(c,t[1],0,0,.15,-.24,.22,-.26,.19,-.084,0,.07)
 c.restore()
 }
 c.restore()
 }
 poly(c,t[1],0,1.34,-.6,.66,-.8,-.59,0,-.86,.8,-.59,.6,.66)
 poly(c,t[3],0,1.22,-.54,.61,-.72,-.54,0,-.78,.72,-.54,.54,.61)
 c.fillStyle=t[1];c.textAlign='center';c.font='bold 1.35px Georgia';c.fillText(t[4],0,.64)
 poly(c,t[1],-.58,-.94,-.7,-1.34,-.28,-1.1,0,-1.55,.28,-1.1,.7,-1.34,.58,-.94)
 c.restore()
}
function towerCloth(c,w,h,t){
 const steps=5,d=w/steps
 for(let j=0;j<h/d;j++)for(let i=0;i<steps;i++){
 c.fillStyle=t[(i+j)%2];c.fillRect(i*d,j*d,d+1,d+1)
 }
 for(let j=0;j<h;j+=d){
 c.fillStyle='#fff1c229';c.fillRect(0,j,w,2)
 c.fillStyle='#250f2499';c.fillRect(0,j+2,w,2)
 }
 for(let i=0;i<w;i++){
 let a=i/w*TAU*8
 let v=.42*sin(a)+.21*cos(a*2+.5)+.14*sin(7*a-.3)
 c.fillStyle=v<0?'#0c0818':'#fff6ab';c.globalAlpha=abs(v)*(v<0?.49:.27);c.fillRect(i,0,1,h)
 }
 c.globalAlpha=1;c.fillStyle=linear(c,0,0,0,h,'#08070cba','#1c061524','#150e1c15','#2a172471','#201927b4');c.fillRect(0,0,w,h)
 c.fillStyle=linear(c,0,0,w,0,'#190e1377','#15071115','#25011918','#130a277b');c.fillRect(0,0,w,h)
 for(let i of [0,w-8]){c.fillStyle='#563020';c.fillRect(i,0,8,h);c.fillStyle='#dca86c';c.fillRect(i,0,2,h)}
 grain(c,w,h,15)
}
function banner(c,w,h,t){
 velvet(c,w,h,t[0])
 c.fillStyle=t[1]
 for(let x of [8,14,w-10,w-17])c.fillRect(x,0,3,h)
 for(let y of [18,26])c.fillRect(0,y,w,3)
 embroidery(c,w*.5,216,96,t)
 for(let i=0;i<2;i++)stroke(c,t[1],5-i*2,0,356+i*14,128,454+i*14,256,356+i*14)
 c.globalCompositeOperation='destination-in';poly(c,'#fff',0,0,w,0,w,405,w/2,h,0,405)
 grain(c,w,h,11)
}
// Dimensions in metres. The stand faces the grass along the ellipse normal.
// Space bays by arc length to keep fan size consistent behind both goal lines.
const rx=74,rz=174,aspect=rz/rx,grassX=192,grassZ=432
function stands(count){
 const arc=[0],n=count*8,da=TAU/n
 for(let j=0;j<n;j++){
  const a=(j+.5)*da
  arc.push(arc[j]+hypot(rx*cos(a),rz*sin(a))*da)
 }
 const angle=u=>{
  const d=arc[n]*u/count
  let j=0
  while(j<n-1&&arc[j+1]<d)j++
  return (j+(d-arc[j])/(arc[j+1]-arc[j]))*da
 }
 return Array.from({length:count},(_,i)=>{
  const a=angle(i+.5),S=sin(a),C=cos(a)
  return {S,C,A:Math.atan2(S,C/aspect)+PI,L:hypot(C,aspect*S)*(angle(i+1)-angle(i))}
 })
}
const towers=[]
for(let s of [-1,1])for(let c of [-1,1])for(let [i,a] of [.32,.61,.84,1.03,1.2,1.35,1.5].entries()){
 const S=s*sin(a),C=c*cos(a)
 towers.push({x:S*84,z:C*196,y:[22,24,26,28,30,27,29][i],ang:Math.atan2(S,C/aspect)+PI,side:(i+(s===c?0:1))%2})
}
function grass(c,w,h){
 c.fillStyle=linear(c,0,0,w,h,'#829344','#86a44c','#59812e');c.fillRect(0,0,w,h)
 for(let i=0;i<54;i++){c.fillStyle=i%2?'#d9ec7410':'#162b2020';c.fillRect(0,i*h/54,w,h/54)}
 for(let i=0;i<3430;i++){
  const x=random()*w,y=random()*h,r=18+random()*52
  glow(c,x,y,r,random()<.45?'#a6bc6c33':'#2852261c','#243c1300')
 }
 for(let i=0;i<218000;i++){
  c.fillStyle=random()<.5?'#19151419':'#d0e88b26';c.fillRect(random()*w,random()*h,random()*3,.75+random()*2)
 }
 // Paint in the same coordinates as the goals and the flight simulation.
 c.save();c.translate(w/2,h/2);c.scale(w/grassX,h/grassZ)
 const chalk='#fff8df',faint='#fff7d4bb',edgeAt=z=>64*Math.sqrt(1-(z/158)**2)
 function circle(x,z,a,b=a,width=.4,color=chalk){
  c.strokeStyle=color;c.lineWidth=width
  c.beginPath();c.ellipse(x,z,a,b,0,0,TAU);c.stroke()
 }
 circle(0,0,64,158,.52)
 circle(0,0,65,159,.18,faint)
 stroke(c,chalk,.48,-64,0,64,0)
 // A compass at midfield and matching sector boundaries on each half.
 circle(0,0,17);circle(0,0,16.1,16.1,.18,faint);circle(0,0,4)
 for(let i=0;i<8;i++){
  c.save();c.rotate(i*PI/4)
  const len=i%2?9.7:14.2
  poly(c,'#fff3bfa6',-1.7,-5,0,-len,1.7,-5,0,-6.1)
  c.restore()
 }
 for(let s of [-1,1]){
  const z=-end*s
  const quarter=z*.5
  c.setLineDash([3,1.6])
  stroke(c,faint,.31,-edgeAt(quarter),quarter,edgeAt(quarter),quarter)
  c.setLineDash([])
  circle(0,z-s*2,23,11,.45)
  c.lineWidth=.47;c.beginPath();c.ellipse(0,z-s*2,31,26,0,s>0?PI:0,s>0?TAU:PI);c.stroke()
  for(let [x,y] of gates){
   circle(x,z,1)
   const dx=.48*y,dz=-.57*y
   stroke(c,'#12223a9c',.38,x,z,x+dx,z+dz)
   c.save();c.translate(x+dx,z+dz);c.rotate(.2);c.transform(1,0,-.75,.62,0,0)
   circle(0,0,3.8,3.8,.36,'#151a2b70');c.restore()
  }
  // Ticks every 10 metres, labelled in pairs with the distance to this goal.
  for(let d=10;d<140;d+=10){
   const y=z-s*d,x=edgeAt(y),major=d%20===0
   for(let sign of [-1,1]){
    stroke(c,major?chalk:faint,major?.47:.3,x*sign,y,(x-(major?5:2))*sign,y)
    if(!major)continue
    c.save();c.translate((x-(d>=100?10:9))*sign,y)
    c.scale(1,1.4);if(s>0)c.rotate(PI)
    c.fillStyle='#fff8d7d9';c.textAlign='center';c.textBaseline='middle'
    c.font='bold 3.2px Georgia';c.fillText(d,0,.14)
    c.restore()
   }
  }
 }
 c.save();c.scale(1,aspect)
 const outer=c.createRadialGradient(0,0,51,0,0,82)
 outer.addColorStop(0,'#04131e00');outer.addColorStop(1,'#0f1924b5')
 c.fillStyle=outer;c.fillRect(-96,-94,192,188)
 c.restore()
 for(let {x,z,y} of towers){
  const dx=y*.56,dz=y*.78
  poly(c,'#14213c60',x-5,z+2,x+5,z+2,x+dx+5,z-dz,x+dx+2,z-dz-7,x+dx-5,z-dz-2)
 }
 c.restore()
 grain(c,w,h,21)
 c.globalCompositeOperation='destination-in'
 oval(c,'#fff',w/2,h/2,85*w/grassX,199*h/grassZ)
}
function crowd(c,w,h,t){
 c.fillStyle='#170d17';c.fillRect(0,0,w,h)
 const tones=['#8b7565','#e6ae78','#c38861','#c48a56','#dfb282','#bc784a']
 const clothing=['#1d1822','#39313d','#746458','#ab9674','#39353d','#2b1725',...t.slice(0,4)]
 c.scale(w/278,h/126)
 for(let j=0;j<5;j++)for(let i=0;i<16;i++){
 let x=(i+.27+random()*.50)*278/16,y=10+j*24+random()*8,k=pick(tones),coat=pick(clothing)
 if(random()<.1)continue
 oval(c,'#0d0b0d',x-1,y+13,11,19)
 oval(c,coat,x,y+16,9,13)
 oval(c,'#180e203e',x-4,y+15,5,13)
 for(let s of [-1,1])if(random()>.79){
 let hand=x+s*(8+random()*7)
 stroke(c,coat,4,x+s*5,y+8,hand,y-5);oval(c,k,hand,y-6,2)
 }
 oval(c,coat,x,y+6,9,4);oval(c,k,x,y,5.2,6.2)
 oval(c,'#351d1790',x-2,y,2.8,6)
 oval(c,pick(['#412a28','#1b1418','#30211b','#8f6538','#2c1a13']),x,y-4.5,5.9,3.1)
 if(random()>.6){c.fillStyle=t[1];c.fillRect(x-7,y+6,14,2)}
 }
 c.fillStyle=linear(c,0,0,0,126,'#11112123','#1613214a','#130f21a3');c.fillRect(0,0,278,126)
}
// Spectator strips: distinct silhouettes on upright rows with real seat depth.
function fanRows(c,w,h,t){
 let tones=['#dca77e','#e3b28f','#a57252','#996348','#fbd8b2','#d49965']
 let clothing=['#141725','#34272c','#5c5354','#3d343e','#253442','#765b3e','#6b5d51','#93816e',t[0],t[0],t[1],t[2],t[3]]
 c.save();c.scale(w/640,h/120)
 for(let j=0;j<14;j++){
 let x=(j+.3+random()*.4)*640/14,y=39+random()*15
 let skin=pick(tones),shirt=pick(clothing),s=pick([-1,1])
 c.save();c.translate(x,y);c.rotate(.18*(random()-.5))
 oval(c,'#121718',0,44,28,39);oval(c,shirt,0,45,25,36)
 poly(c,shirt,-17,11,15,11,25,29,19,65,-22,65,-24,31)
 c.fillStyle='#0c0e2278';c.fillRect(-18,31,10,37)
 for(let a of [-1,1]){
 let lifted=random()<.29
 let hand=lifted?[a*(23+random()*16),-12-random()*19]:[a*13,43]
 let el=[a*(24+random()*4),lifted?5:40]
 stroke(c,shirt,11,a*11,19,...el,...hand)
 oval(c,skin,...hand,5.4,6.4)
 }
 oval(c,skin,0,0,12,15)
 oval(c,'#24122358',s*6,1,6,13)
 oval(c,pick(['#462c1d','#16171c','#341f21','#bf8940','#392720']),0,-10,13,8)
 if(random()>.58){
 c.fillStyle=t[0];c.fillRect(-14,-16,28,10);c.fillStyle=t[1];c.fillRect(-14,-11,28,4)
 }
 if(random()>.5){
 stroke(c,t[0],7,-14,13,0,17,16,13)
 stroke(c,t[1],4,-15,14,1,18,16,14)
 stroke(c,t[1],6,10,15,9,41)
 }
 c.restore()
 }
 c.restore()
}
function bench(c,w,h,t){
 c.fillStyle=linear(c,0,0,0,h,'#271f20','#191725','#352b29','#12131f');c.fillRect(0,0,w,h)
 for(let i=0;i<6;i++){
 c.fillStyle='#564338';c.fillRect(0,i*h/6,w,3)
 c.fillStyle='#030411';c.fillRect(0,i*h/6+4,w,6)
 }
}

function fascia(c,w,h,t){
 velvet(c,w,h,t[0]);c.fillStyle=t[1]
 c.fillRect(0,5,w,3);c.fillRect(0,h-8,w,3)
 for(let i=0;i<4;i++){
 let x=(i+.5)*w/4;embroidery(c,x,h*.52,h*.28,t)
 for(let s of [-1,1])poly(c,t[1],x+s*44,56,x+s*105,64,x+s*44,70)
 }
}
function pennant(c,w,h,t){
 velvet(c,w,h,t[0]);c.fillStyle=t[1]
 c.fillRect(0,7,w,6);c.fillRect(0,h-13,w,6)
 embroidery(c,w*.3,h*.52,34,t)
 poly(c,t[1],118,57,215,64,118,71)
 c.globalCompositeOperation='destination-in';poly(c,'#fff',0,0,w,0,w*.79,h*.5,w,h,0,h)
}
// Bake the carpentry into a handful of draw calls, even with the decorative
// braces, gold trim and thousands of audience figures.
class Kit {
 constructor(scene){this.scene=scene;this.parts=new Map();this.mtx=new T.Matrix4();this.base=new T.Matrix4();this.unit=new T.BoxGeometry();this.plane=new T.PlaneGeometry()}
 place(x,y,z,a=0){this.base.makeRotationY(a);this.base.setPosition(x,y,z)}
 emit(geo,x,y,z,mat,scale=[1,1,1],angle=[0,0,0]){
 let bucket=this.parts.get(mat)
 if(!bucket){bucket={v:[],u:[],n:[],i:[]};this.parts.set(mat,bucket)}
 let {v,u,n,i}=bucket,m=this.mtx.makeRotationFromEuler(new T.Euler(...angle));m.scale(new T.Vector3(...scale));m.setPosition(x,y,z);m.premultiply(this.base)
 let vertex=new T.Vector3(),b=new T.Matrix3().getNormalMatrix(m),attr=geo.attributes,offset=v.length/3
 for(let j=0;j<attr.position.count;j++){
 vertex.fromBufferAttribute(attr.position,j).applyMatrix4(m);v.push(vertex.x,vertex.y,vertex.z)
 vertex.fromBufferAttribute(attr.normal,j).applyNormalMatrix(b);n.push(vertex.x,vertex.y,vertex.z)
 u.push(attr.uv.getX(j),attr.uv.getY(j))
 }
 for(let j of geo.index.array)i.push(j+offset)
 }
 box(x,y,z,w,h,d,m,angle){this.emit(this.unit,x,y,z,m,[w,h,d],angle)}
 panel(x,y,z,w,h,m){this.emit(this.plane,x,y,z,m,[w,h,1])}
 build(){
 for(let [m,b] of this.parts){
 let geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(b.v,3));geo.setAttribute('normal',new T.Float32BufferAttribute(b.n,3));geo.setAttribute('uv',new T.Float32BufferAttribute(b.u,2));geo.setIndex(b.i)
 mesh(this.scene,geo,m)
 }}
}
function beamTexture(c,w,h){
 c.fillStyle=linear(c,0,0,0,h,'#c47f46','#6c3923','#562617','#381918');c.fillRect(0,0,w,h)
 for(let i=0;i<65;i++){c.fillStyle=random()<.5?'#ffb65d28':'#100a1561';c.fillRect(random()*w,random()*h,20+random()*w*.8,1)}
 grain(c,w,h,19)
}
const lit=(map,args)=>new T.MeshStandardMaterial({map,roughness:.92,...args})
const dye=(fn,w,h,t,args)=>lit(paint(w,h,(a,b,d)=>fn(a,b,d,t)),args)
export function stadium(scene){
 const flags=[],kit=new Kit(scene)
 const gold=new T.MeshStandardMaterial({color:0xffcf61,emissive:0x6e4314,metalness:.79,roughness:.23,envMapIntensity:2.3})
 const trim=new T.MeshStandardMaterial({color:0xe2aa56}),wood=dye(beamTexture,128,64),deep=new T.MeshStandardMaterial({color:0x28171b})
 const field=mesh(scene,new T.PlaneGeometry(grassX,grassZ),unlit(paint(1536,3456,grass),{alphaTest:.5}));field.rotation.x=-PI/2
 const tiers=[red,green].map(t=>({
 wall:dye(towerCloth,256,768,t),crest:dye(banner,256,512,t,{alphaTest:.4}),base:dye(fascia,1024,128,t),fans:unlit(paint(512,256,(c,w,h)=>crowd(c,w,h,t)),{side:T.DoubleSide}),
 seats:dye(bench,64,128,t),
 rows:Array.from({length:3},()=>unlit(paint(640,120,(c,w,h)=>fanRows(c,w,h,t)),{side:T.DoubleSide,alphaTest:.5,color:0xb6afaa})),
 flag:dye(pennant,256,128,t,{side:T.DoubleSide,alphaTest:.45}),roof:new T.MeshStandardMaterial({color:t[3]}),
 }))
 // Three stepped seating tiers per bay, with upright spectator rows.
 const bays=stands(120)
 for(let [i,{S,C,A,L}] of bays.entries()){
  const side=tiers[floor(i/10)%2],slope=hypot(C/aspect,S),variant=floor(random()*3)
  kit.place(rx*S,0,rz*C,A)
  kit.panel(0,1.62,0,rx*L*1.09,3.94,side.base)
  for(let tier=0;tier<3;tier++){
   const r=rx+1.57+3.18*tier,y=5.46+tier*3.74
   kit.place(r*S,0,r*C*aspect,A)
   kit.emit(kit.plane,0,y,0,side.seats,[r*L*1.09,hypot(4.4,3.18/slope),1],[-Math.atan2(3.18/slope,4.4),0,0])
   for(let j=0;j<6;j++){
    const off=(j-2.5)/6,rad=r+off*3.18,R=rad-.34
    kit.place(R*S,0,R*C*aspect,A)
    kit.panel(0,y+off*3.74+.26,.16,rad*L*1.018,1.04,side.rows[(j+variant+tier)%3])
   }
  }
  for(let tier=0;tier<4;tier++){
   const r=rx-.14+3.18*tier,y=3.35+3.8*tier
   kit.place(r*S,0,r*C*aspect,A)
   kit.box(0,y,.21,r*L*1.1,.37,.67,wood)
   kit.box(0,y+.23,.19,r*L*1.1,.09,.68,trim)
   kit.box(0,y+.65,.11,r*L*1.1,.096,.1,wood)
   for(let j=-1;j<=1;j++)kit.box(j*r*L*.333,y+.33,.11,.089,.68,.11,wood)
  }
 }
 const postTip=new T.SphereGeometry(.19,8,6),size=1.34
 const scale=new T.Vector3(size,size,size)
 for(let {x,z,y,ang,side:index} of towers){
 const side=tiers[index]
 for(let j=0;j<4;j++){
 kit.place(x,0,z,ang+j*PI/2);kit.base.scale(scale)
 kit.panel(0,y/2,3.56,7.22,y,side.wall)
 kit.panel(0,y-5.54,3.71,3.12,6.7,side.crest)
 kit.box(0,y-2.23,3.78,3.8,.123,.127,trim)
 for(let s of [-1,1]){
 kit.box(s*3.59,y*.5,3.58,.21,y,.22,wood)
 kit.box(s*3.59,y*.5,3.701,.06,y,.05,trim)
 kit.box(s*2.99,y-3.58,3.69,.23,3,.19,wood,[0,0,.39*s])
 }
 for(let h of [y-1.99,y+.09]){
 kit.box(0,h,3.72,8.05,.42,.61,wood)
 kit.box(0,h+.24,3.727,8.1,.10,.67,trim)
 }
 kit.box(0,y-.94,3.2,6.9,2,.1,deep)
 kit.emit(kit.plane,0,y-1.17,3.575,side.fans,[7,1.8,1])
 for(let j=-2;j<=2;j++){
 kit.box(1.48*j,y-.93,3.84,.17,2.18,.165,wood)
 kit.box(1.48*j,y-.39,3.84,.32,.16,.255,trim)
 }
 for(let j=-4;j<=4;j++)kit.box(j*.8,y-1.49,3.9,.088,.89,.1,wood)
 kit.box(0,y-1.23,3.9,8,.11,.13,wood)
 }
 kit.place(x,0,z,ang+PI/4);kit.base.scale(scale)
 for(let j=0;j<6;j++){
 let r=6.08-j*1.02
 kit.emit(new T.CylinderGeometry(max(.01,r-1.5),r,1.32,4),0,y+.95+j*.98,0,side.roof)
 kit.emit(new T.CylinderGeometry(r-.09,r+.051,.16,4),0,y+.33+j*.98,0,j===0?trim:wood)
 }
 for(let j=0;j<4;j++){
 let f=j*PI*.5
 kit.box(sin(f)*3.03,y+3.14,cos(f)*3.03,.092,8.3,.098,trim,[-cos(f)*.803,0,sin(f)*.803])
 }
 kit.emit(new T.CylinderGeometry(.059,.117,5,8),0,y+8,0,wood)
 kit.emit(postTip,0,y+10.58,0,gold)
 let flag=mesh(scene,new T.PlaneGeometry(6.86,2.86,16,1).translate(3.43,0,0),side.flag,x,(y+8.86)*size,z);flag.scale.copy(scale);flags.push(flag)
 }
 kit.place(0,0,0)
 const hoop=new T.TorusGeometry(4,.227,14,72),edge=new T.TorusGeometry(4,.082,8,72),gilt=new T.MeshBasicMaterial({color:0xffe581,fog:false})
 for(let z of [end,-end])for(let [x,y] of gates){
 let base=y-4
 kit.emit(new T.CylinderGeometry(.16,.34,base,16),x,base/2,z,gold)
 kit.emit(new T.CylinderGeometry(.4,.2,1.04,16),x,base-.53,z,gold)
 kit.emit(new T.CylinderGeometry(.34,.52,1.86,16),x,.93,z,deep)
 for(let h of [1.85,base-1.15,base-.76])kit.emit(new T.CylinderGeometry(.39,.39,.15,16),x,h,z,gold)
 kit.emit(hoop,x,y,z,gold);kit.emit(edge,x,y,z-Math.sign(z)*.15,gilt)
 for(let i=0;i<12;i++){let a=i*TAU/12
 kit.emit(new T.CylinderGeometry(.265,.265,.14,14),x+cos(a)*4,y+sin(a)*4,z,gold,[1,1,1],[0,0,a])
 }
 }
 kit.build()
 return t=>{
 for(let [i,m] of flags.entries()){
 let a=m.geometry.attributes.position
 for(let j=0;j<a.count;j++){
 let x=a.getX(j),f=1.4*x-4*t+i
 a.setZ(j,sin(f)*x*.112);a.setY(j,(j<17?1.43:-1.43)+cos(f)*.036*x-x*.043)
 }
 a.needsUpdate=true;m.geometry.computeVertexNormals()
 }}
}
