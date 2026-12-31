import {point,heading} from './routes.js'
import {upcoming} from './arcade.js'

// Share the centre line with the road renderer. Zoom follows the bounds of the
// next few seconds of track, so a full hairpin fits in the same small panel.
export class MiniMap{
  constructor(button){
    this.button=button
    this.c=button.querySelector('canvas').getContext('2d')
    this.label=button.querySelector('b')
    this.tip=button.querySelector('strong')
    this.full=false
  }
  toggle(){
    this.full=!this.full
    this.button.setAttribute('aria-pressed',this.full)
    this.button.classList.toggle('full',this.full)
  }
  draw(r){
    const {c,full}=this,{p,id:k,track:{len}}=r
    const corner=upcoming(r),ramp=r.ramps.find(a=>a.s>p.s)
    let tip='直道',warn=false
    if(p.air||p.ramp)tip=p.trick?'空中回旋':'腾空特技'
    else if(corner&&corner.start-p.s<200){
      const d=Math.ceil(corner.start-p.s)
      const dir=corner.dir>0?'右':'左'
      warn=p.v>corner.speed+4&&d<110
      tip=(corner.dir>0?'↱ ':'↰ ')+dir+(corner.angle>130?'发卡弯':corner.angle>=90?'急弯':'弯')
      tip+=d>0?'  '+d+' m':warn?'  减速':'  '+corner.angle+'°'
    }else if(ramp&&ramp.s-p.s<=260){
      tip=(ramp.x===0?'中':ramp.x>0?'右':'左')+'跳台  '+Math.ceil(ramp.s-p.s)+' m'
    }else if(len-p.s<=300)tip='终点  '+Math.ceil(len-p.s)+' m'
    this.tip.textContent=tip
    this.tip.classList.toggle('warn',warn)
    this.label.textContent=full?'全程':'路段'
    const ahead=Math.min(len,Math.max(536,p.s+345))
    const min=full?0:Math.max(0,Math.min(p.s-65,len-320)),max=full?len:ahead
    const goal=point(len,k),h=full?Math.atan2(goal.z,goal.x):heading(p.s,k)
    const co=Math.cos(h),si=Math.sin(h),sample=(s,x=0)=>{
      const pt=point(s,k,x)
      return {x:co*pt.x+si*pt.z,y:co*pt.z-si*pt.x,s}
    }
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
    const path=[]
    for(let s=min;;s=Math.min(s+(full?12:5),max)){
      const node=sample(s)
      path.push(node)
      x0=Math.min(x0,node.x);x1=Math.max(x1,node.x)
      y0=Math.min(y0,node.y);y1=Math.max(y1,node.y)
      if(s>=max)break
    }
    const scale=Math.min(171/(x1-x0),107/(y1-y0))
    const xy=a=>[100+(a.x-(x0+x1)*.5)*scale,69+(a.y-(y0+y1)*.5)*scale]
    c.setTransform(2,0,0,2,0,0);c.clearRect(0,0,200,138)
    c.lineJoin=c.lineCap='round'
    const stroke=(color,width,points)=>{
      c.strokeStyle=color;c.lineWidth=width;c.beginPath()
      for(const a of points)c.lineTo(...xy(a))
      c.stroke()
    }
    stroke('#060e21',full?9:17,path)
    stroke('#8ca3bc',full?5:12,path)
    stroke('#455c75',full?3:8,path)
    const rest=[sample(p.s),...path.filter(a=>a.s>p.s)]
    stroke('#e1feff',full?5:12,rest)
    stroke('#00b4e8',full?3:8,rest)
    if(corner)stroke('#ff893c',full?4:8,rest.filter(a=>a.s>=corner.start&&a.s<=corner.end))
    const locate=(a,off=0)=>{
      c.save()
      c.translate(...xy(sample(a.s,off)))
      c.rotate(heading(a.s,k)-h)
    }
    for(const a of r.ramps){
      if(a.s<Math.max(min,p.s)||a.s>max)continue
      locate(a)
      if(full)c.scale(.68,.68)
      else if(a.s-p.s<105)c.translate((a.x>0?1:-1)*22*(1-(a.s-p.s)/105),0)
      for(const y of [-4,3]){
        c.beginPath();c.moveTo(-6,y+3);c.lineTo(0,y-1);c.lineTo(6,y+3)
        c.lineWidth=6;c.strokeStyle='#542810';c.stroke()
        c.lineWidth=3.3;c.strokeStyle='#ffdf35';c.stroke()
      }
      c.restore()
    }
    if(max===len){
      const [x,y]=xy(sample(len))
      c.fillStyle='#0c162b';c.fillRect(x-10,y-7,20,14)
      c.fillStyle='white'
      for(let j=0;j<12;j++)if((j+Math.floor(j/4))%2)c.fillRect(x-8+(j%4)*4,y-6+Math.floor(j/4)*4,4,4)
    }
    for(const b of r.bots){
      if(b.retire||b.done||b.s<min||b.s>max)continue
      // Offset near rivals by lane to keep the player and the pack legible.
      locate(b)
      const side=Math.sign(b.x-p.x)||1
      const close=!full&&Math.abs(b.s-p.s)*scale<13
      const dx=full?0:close?side*(9+Math.abs(b.x)*1.4):b.x*.89
      c.beginPath();c.arc(dx,0,full?3.7:5,0,Math.PI*2)
      c.fillStyle=b.police?'#378aff':b.out?'#7c829c':'#ff4253';c.fill()
      c.lineWidth=1.6;c.strokeStyle='#fff';c.stroke()
      c.restore()
    }
    locate(p,full?0:p.x)
    c.beginPath();c.moveTo(0,-12);c.lineTo(8.5,9);c.lineTo(0,5);c.lineTo(-8.5,9);c.closePath()
    c.strokeStyle='#050b19';c.lineWidth=6;c.stroke()
    c.strokeStyle='#fff';c.lineWidth=2.2;c.stroke()
    c.fillStyle='#ffce0b';c.fill()
    c.restore()
  }
}

// Rotate the end-to-end vector horizontally, just like the full race map.
export function routePreview(k,len){
  const end=point(len,k),a=Math.atan2(end.z,end.x),co=Math.cos(a),si=Math.sin(a)
  const pts=[]
  for(let s=0;;s=Math.min(len,s+12)){
    const {x,z}=point(s,k)
    pts.push([x*co+z*si,z*co-x*si])
    if(s===len)break
  }
  const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1])
  const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y
  const f=Math.min(168/w,55/h)
  const path=pts.map(([u,v])=>[(90+(u-x-w*.5)*f).toFixed(1),(34+(v-y-h*.5)*f).toFixed(1)])
  const dot=(q,color)=>'<circle cx="'+q[0]+'" cy="'+q[1]+'" r="5.1" fill="'+color+'" stroke="#0b1325" stroke-width="1.8"/>'
  return '<svg class="route-preview" role="img" aria-label="赛道全程预览" viewBox="0 0 180 68">'+
    '<polyline stroke="#53e3ff" stroke-linejoin="round" stroke-width="3.6" fill="none" points="'+path.join(' ')+'"/>'+
    dot(path[0],'#ffcb1e')+dot(path.at(-1),'#fff')+'</svg>'
}
