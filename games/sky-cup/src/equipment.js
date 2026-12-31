import {T,PI,V,mesh,group,paint,clamp,min,max,cos,sin} from './art.js'

// Four curved leather handholds. The depressions and the stitching on their
// rims share spherical coordinates so the raised edges catch the sidelight.
export function matchBall(scene){
 const ball=group(scene),surface=new T.SphereGeometry(.238,128,80)
 const pockets=[[1,1,1],[-1,-1,1],[1,-1,-1],[-1,1,-1]].map(a=>V(...a).normalize())
 const sample=V(),pos=surface.attributes.position
 function measure(n){return Math.sqrt(max(0,2-2*Math.max(...pockets.map(d=>n.dot(d)))))}
 for(let i=0;i<pos.count;i++){
  const n=sample.fromBufferAttribute(pos,i).normalize(),d=measure(n)
  const z=clamp(1-(d/.447)**2,0,1)
  pos.setXYZ(i,...n.multiplyScalar(.238*(1-.245*z*z+.026*Math.exp(-(((d-.447)/.042)**2)))).toArray())
 }
 surface.computeVertexNormals()
 const leather=paint(1024,512,(c,w,h)=>{
   let image=c.createImageData(w,h)
   for(let y=0;y<h;y++){
    const theta=y*PI/h
    for(let x=0;x<w;x++){
     const a=x*PI*2/w,dir=sample.set(-cos(a)*sin(theta),cos(theta),sin(a)*sin(theta)),d=measure(dir),i=(y*w+x)*4
     const border=Math.abs(d-.454)
     let shade=(1-.51*max(0,1-d/.45)-.58*Math.exp(-(((border-.036)/.009)**2))+.22*Math.exp(-((border/.018)**2)))*(1+Math.random()*.174+.038*cos(a*4+theta*6))
     image.data[i]=shade*139;image.data[i+1]=shade*27;image.data[i+2]=shade*13;image.data[i+3]=255
    }
   }
   c.putImageData(image,0,0)
   for(const n of pockets){
    const u=n.clone().cross(V(0,1,0)).normalize(),v=n.clone().cross(u).normalize()
    for(let j=0;j<74;j++){
     let a=j*PI/37,r=.503,q=n.clone().multiplyScalar(cos(r)).addScaledVector(u,sin(r)*cos(a)).addScaledVector(v,sin(r)*sin(a))
     let x=Math.atan2(q.z,-q.x)*w/(2*PI),y=Math.acos(q.y)*h/PI
     c.fillStyle='#e59a58';c.beginPath();c.arc((x+w)%w,y,1.51,0,2*PI);c.fill()
    }
   }
 })
 mesh(ball,surface,new T.MeshStandardMaterial({map:leather,bumpMap:leather,bumpScale:.016,roughness:.48}))
 ball.rotation.set(.41,.218,-.29);ball.children[0].castShadow=ball.children[0].receiveShadow=true
 return ball
}

// Each ribbon is sampled in world space, keeping the previous path of a turn.
export function slipstream(scene,rider,green){
 const length=24,geo=new T.PlaneGeometry(1,1,1,length),pos=geo.attributes.position
 const tint=green?'#4dfff1':'#ff632e',core=green?'#bcfffc':'#fff4ad'
 const map=paint(128,256,(c,w,h)=>{
  const a=c.createLinearGradient(0,0,w,0)
  for(const [x,t] of [[0,tint+'00'],[.23,tint+'43'],[.32,tint+'bb'],[.37,tint+'33'],[.48,core+'bf'],[.5,core],[.52,core+'bf'],[.63,tint+'33'],[.68,tint+'bb'],[.77,tint+'43'],[1,tint+'00']])a.addColorStop(x,t)
  c.fillStyle=a;c.fillRect(0,0,w,h)
  const b=c.createLinearGradient(0,0,0,h);b.addColorStop(0,'#ffffff00');b.addColorStop(.1,'white');b.addColorStop(1,'#ffffff00')
  c.globalCompositeOperation='destination-in';c.fillStyle=b;c.fillRect(0,0,w,h)
 })
 const ribbon=mesh(scene,geo,new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending}))
 ribbon.frustumCulled=false
 let points=[],lastTime=0
 const axis=V(),side=V(),dir=V(),tip=V()
 return function update(time,cam,active,reset){
  ribbon.visible=active&&rider.visible
  if(!ribbon.visible){points=[];return}
  rider.localToWorld(tip.set(0,-.142,2.58))
  if(reset||time-lastTime>.24||points[0]?.distanceTo(tip)>5)points=[]
  lastTime=time
  const tail=axis.set(0,0,1).applyQuaternion(rider.quaternion)
  if(!points.length)for(let j=0;j<=length;j++)points.push(tip.clone().addScaledVector(tail,j*.129))
  if(points[0].distanceTo(tip)>.086)points.unshift(tip.clone())
  points.length=length+1
  for(let j=0;j<=length;j++){
   let a=j?points[j]:tip,b=points[min(length,j+1)],c=points[max(j-1,0)],f=j/length
   dir.subVectors(b,c).normalize();side.subVectors(cam.position,a).cross(dir).normalize()
   if(side.x<0)side.negate()
   side.multiplyScalar(.32*(1-f*.94))
   for(let i=0;i<2;i++){
    let s=i*2-1
    pos.setXYZ(j*2+i,a.x+side.x*s,a.y+side.y*s,a.z+side.z*s)
   }
  }
  pos.needsUpdate=true
 }
}
