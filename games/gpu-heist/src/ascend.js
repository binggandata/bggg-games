// Keep the last half-metre in front of the pile open for the navigation grid.
export const heapBoxes=[
  {x:-.81,z:14.34,w:1.51,d:.76,h:1.32},
  {x:.81,z:14.3,w:1.51,d:.76,h:1.13},
  {x:.15,z:15.04,w:2.03,d:.63,h:.89}
]
import * as T from 'three'

// Model-space +Z faces the cooler, -Y the PCIe edge. Both orientations use
// the same stamped plate and the same shell, brackets and exposed contacts.
function face(paint,text){
  return paint(1024,448,c=>{
    const silver=c.createLinearGradient(0,0,260,448)
    for(const [p,col] of [[0,'#e2e9ee'],[.3,'#fff'],[.7,'#e7eef1'],[1,'#a5b0b9']])silver.addColorStop(p,col)
    c.fillStyle=silver;c.fillRect(0,0,1024,448)
    c.fillStyle='#cf0726';c.fillRect(0,280,610,168)
    text(c,'华为  昇腾 950DT',302,364,548,92,'white')
    // Same red flower and silver housing as the player's power module.
    c.save();c.translate(125,36);c.scale(1.14,1.32)
    c.fillStyle='#dc0825'
    for(let j=0;j<2;j++){
      for(const path of [
        'M4 128 Q-2 37 10 0 C43 13 43 42 32 67 Q22 93 4 128',
        'M10 129 Q40 64 41 21 C82 46 72 77 10 129',
        'M15 132 Q66 91 78 55 C115 96 80 112 15 132',
        'M19 137 Q77 122 100 109 Q92 148 19 137'
      ])c.fill(new Path2D(path))
      c.scale(-1,1)
    }
    c.restore()
    text(c,'HUAWEI',420,148,320,116,'#171b20')
    c.fillStyle='#1d252b';c.fillRect(610,0,414,448)
    for(let j=613;j<1024;j+=8){c.fillStyle='#7c848c';c.fillRect(j,0,3,448)}
    for(const x of [17,592,1007])for(const y of [17,431]){
      c.beginPath();c.arc(x,y,9,0,Math.PI*2);c.fillStyle='#939da8';c.fill()
      c.fillStyle='#39404d';c.fillRect(x-6,y-2,12,4)
    }
    c.translate(817,224)
    for(const [r,col] of [[204,'#fff'],[197,'#9cabb7'],[189,'#090b13'],[180,'#ce1523'],[174,'#121921']]){
      c.beginPath();c.arc(0,0,r,0,2*Math.PI);c.fillStyle=col;c.fill()
    }
    for(let i=0;i<11;i++){
      c.rotate(Math.PI*2/11)
      const blade=c.createLinearGradient(66,-54,70,38)
      blade.addColorStop(0,'#abb8c5');blade.addColorStop(.4,'#5b6a78');blade.addColorStop(1,'#0e1218')
      c.fillStyle=blade;c.beginPath();c.moveTo(28,-16);c.quadraticCurveTo(96,-92,168,-25)
      c.lineTo(159,46);c.quadraticCurveTo(93,5,31,8);c.fill()
    }
    c.beginPath();c.arc(0,0,54,0,2*Math.PI);c.fillStyle='#bbc6cd';c.fill()
    c.beginPath();c.arc(0,0,47,0,2*Math.PI);c.fillStyle='#a20921';c.fill()
    text(c,'NPU',0,2,80,32,'#fff')
  })
}

export function ascendHeap(node,home,paint,text){
  const parts=[],plates=[]
  const matrix=new T.Matrix4(),offset=new T.Matrix4(),q=new T.Quaternion()
  const unit=new T.Vector3(),position=new T.Vector3()
  function card(x,base,z,size,pitch,yaw){
    // The bottom of every tilted card rests on the ground or a stack.
    const begin=parts.length
    q.setFromEuler(new T.Euler(-pitch,yaw,0,'YXZ'))
    matrix.compose(position.set(home.x+x,0,home.z+z-.27),q,unit.setScalar(size))
    const local=(a,b,d,w,h,l)=>matrix.clone().multiply(offset.makeScale(w,h,l).setPosition(a,b,d))
    const box=(a,b,d,w,h,l,col)=>parts.push([local(a,b,d,w,h,l),col])
    const dark='#29313a',trim='#9ba4ae',white='#f7f9fd',red='#d90727'
    box(0,0,0,2.12,.86,.225,dark)
    box(0,.015,-.112,2.14,.88,.016,trim)
    box(0,.035,.098,2.14,.875,.044,white)
    plates.push(local(0,.035,.121,2.09,.835,1))
    box(0,.443,0,2.11,.044,.185,white)
    box(-.443,.468,.006,1.12,.015,.141,red)
    for(let n=0;n<14;n++)box(.21+n*.06,.469,0,.024,.012,.155,dark)
    box(-1.064,.012,0,.065,.943,.245,trim)
    box(-1.101,.45,0,.087,.054,.24,white)
    for(let j=0;j<4;j++)box(-1.099,-.28+j*.19,0,.012,.125,.069,dark)
    box(1.052,0,-.013,.046,.785,.195,trim)
    box(.063,-.436,0,1.84,.032,.177,'#0d181c')
    box(.05,-.442,.009,1.995,.051,.118,white)
    box(-.716,-.443,.012,.48,.057,.121,red)
    box(-.08,-.46,-.083,1.42,.075,.025,'#88571f')
    for(let j=0;j<25;j++)if(j!==4)box(-.757+.056*j,-.469,-.068,.046,.061,.009,'#ffca4f')
    // Compute the lower edge from the actual bracket and pin corners.
    let low=Infinity
    for(let i=begin;i<parts.length;i++){
      const m=parts[i][0].elements
      low=Math.min(low,m[13]-(Math.abs(m[1])+Math.abs(m[5])+Math.abs(m[9]))*.5)
    }
    for(let i=begin;i<parts.length;i++)parts[i][0].elements[13]+=base-low
    plates.at(-1).elements[13]+=base-low
  }
  const flat=Math.PI/2
  for(let j=0;j<5;j++)card(-.843+.016*j,.017+j*.166,-1.29,.674,flat,[.08,.01,-.032,.05,-.082][j])
  for(let j=0;j<3;j++)card(.813,.017+j*.166,-1.33,.674,flat,[.13,-.042,.075][j])
  card(-.807,.847,-1.29,.688,.91,.14)
  card(.825,.515,-1.335,.693,.54,-.19)
  card(.173,.017,-.594,.943,.44,-.087)
  const body=new T.InstancedMesh(new T.BoxGeometry(),new T.MeshLambertMaterial(),parts.length)
  const color=new T.Color()
  parts.forEach(([m,col],i)=>{
    body.setMatrixAt(i,m)
    body.setColorAt(i,color.set(col))
  })
  const cooler=new T.InstancedMesh(new T.PlaneGeometry(),new T.MeshBasicMaterial({map:face(paint,text)}),plates.length)
  plates.forEach((m,i)=>cooler.setMatrixAt(i,m))
  const shade=paint(128,64,c=>{
    c.shadowBlur=7;c.shadowColor='#00101b'
    c.fillStyle='#00101b';c.fillRect(13,15,102,34)
  })
  const shadow=new T.Mesh(new T.PlaneGeometry(3.84,1.98),new T.MeshBasicMaterial({
    map:shade,transparent:true,opacity:.62,depthWrite:false
  }))
  shadow.rotation.x=-Math.PI/2;shadow.renderOrder=1
  shadow.position.set(home.x,.016,home.z-1.27)
  body.name='Ascend 950DT';cooler.name='Ascend coolers'
  node.add(shadow,body,cooler)
}
