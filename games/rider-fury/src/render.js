import {pose} from './pose.js'
import {moves,KICK} from './combat.js'
import * as T from 'three'
import {dispose,motorcycle,Parts,unlit} from './model.js'
import {height,pitch,heading,point} from './routes.js'
import {World} from './world.js'
import {weapons,clamp,damp} from './race.js'
const PI=Math.PI
function lights(scene,night=false){
  scene.add(new T.HemisphereLight(night?0xc3cfff:0xfffaff,night?0x9285e3:0xc1bcd0,night?1.13:1.61))
  const sun=new T.DirectionalLight(night?0xb7f6ff:0xfff4df,2.02)
  sun.position.set(-6,9,4);scene.add(sun)
  const fill=new T.DirectionalLight(night?0xff3dc2:0xd7eaff,1.7)
  fill.position.set(4,4,-4);scene.add(fill)
}
const renderer=canvas=>new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'high-performance'})
export class Garage{
  constructor(canvas,spec){
    this.renderer=renderer(canvas)
    this.canvas=canvas
    this.scene=new T.Scene();lights(this.scene)
    this.camera=new T.PerspectiveCamera(30,1,.1,20)
    this.camera.position.set(0,1.54,4.73)
    this.camera.lookAt(0,.90,0)
    this.angle=2.08;this.drag=false
    canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);this.drag=true;this.x=e.clientX}
    canvas.onpointermove=e=>{if(this.drag){this.angle+=(e.clientX-this.x)*.013;this.x=e.clientX}}
    canvas.onlostpointercapture=()=>this.drag=false
    this.select(spec)
  }
  select(spec){
    if(this.bike)dispose(this.bike.root)
    this.bike=motorcycle(this.scene,spec,true,true)
    this.angle=spec.uniform?.59:2.05
    this.canvas.parentElement.dataset.number=spec.no
  }
  render(dt){
    const w=this.canvas.clientWidth,h=this.canvas.clientHeight
    if(w!==this.w||h!==this.h){
      this.w=w;this.h=h
      this.renderer.setPixelRatio(Math.min(devicePixelRatio,2))
      this.renderer.setSize(w,h,false)
      this.camera.aspect=w/h;this.camera.updateProjectionMatrix()
    }
    if(!this.drag)this.angle+=dt*.18
    this.bike.root.rotation.y=this.angle
    this.renderer.render(this.scene,this.camera)
  }
  dispose(){dispose(this.scene);this.renderer.dispose();this.renderer.forceContextLoss()}
}
export class RaceView{
  constructor(canvas,effects,sky){
    this.canvas=canvas;this.layer=effects;this.ctx=effects.getContext('2d')
    this.sky=sky
    this.renderer=renderer(canvas)
    this.camera=new T.PerspectiveCamera(56,1,.065,350)
    this.camera.rotation.order='YXZ'
  }
  reset(r){
    this.clear()
    const scene=this.scene=new T.Scene()
    this.race=r;this.k=r.track.curve
    this.world=new World(scene,r)
    scene.fog=new T.Fog(this.world.pal.fog,r.id===2?21:50,r.id===2?149:237);lights(scene,r.id===3)
    this.riders=[r.p,...r.bots].map((b,i)=>{
      return motorcycle(scene,i?{color:b.color,trim:[0x272838,0xede8ee][i%2],no:[21,45,17,28,88,96,11][i-1]}:r.bike,true,!i)
    })
    const patrol=motorcycle(scene,{color:0x162749,trim:0xeceff4,no:'01',police:true},true,false)
    patrol.root.visible=false
    patrol.lights=[-1,1].map(d=>{
      const p=new Parts()
      p.box(d<0?0xff2147:0x259bff,d*.31,1.012,.714,.2,.108,.212)
      p.box(0xf6feff,d*.31,1.019,.82,.178,.033,.016)
      return p.build(patrol.frame,unlit)
    })
    this.riders.push(patrol)
    for(const m of this.riders)scene.add(m.shade)
    const bubble=this.bubble=new T.Mesh(new T.SphereGeometry(1.28,32,18),new T.MeshBasicMaterial({
      color:0x50eeff,transparent:true,opacity:.17,depthWrite:false,blending:T.AdditiveBlending}))
    this.riders[0].root.add(bubble)
    bubble.position.y=.93
    bubble.scale.set(1,1.04,1.23)
    this.sky.style.backgroundPositionY=r.id*100/3+'%'
    this.fxs=[];this.camX=0;this.impact=0;this.boost=0;this.yaw=0;this.punch=0;this.widen=0;this.pull=0
    this.resize()
  }
  clear(){
    if(this.scene){dispose(this.scene);this.scene=null;this.renderer.renderLists.dispose()}
    this.world=null;this.riders=null;this.race=null
  }
  resize(){
    const w=this.w=innerWidth,h=this.h=innerHeight
    this.ratio=Math.min(1.8,devicePixelRatio,Math.sqrt(3500000/(w*h)))
    this.renderer.setPixelRatio(this.ratio);this.renderer.setSize(w,h,false)
    this.camera.aspect=w/h;this.layer.width=w*this.ratio;this.layer.height=h*this.ratio
    this.layer.style.width=w+'px';this.layer.style.height=h+'px'
    this.ctx.setTransform(this.ratio,0,0,this.ratio,0,0)
    this.scale=Math.min(h/825,w/1080)
    this.skyH=Math.max(h*.535,w*.335)
    this.sky.style.height=this.skyH+'px'
  }
  event(e){
    if(e.type==='damage')this.impact=1
    if(e.type==='ring')this.fxs.push({type:e.type,age:0,dur:.52})
    if(e.type==='hit')this.punch=e.ko||e.w===KICK||e.chain?1:.58
    if(e.type==='swing'){
      if(!moves[e.w]&&e.w!==6)this.fxs.push({...e,age:0,dur:[.46,.16,0,.52][e.w-4]})
    }else if(['damage','hit','clash','scrape','boom'].includes(e.type)){
      const b=e.type==='damage'?this.race.p:e.b
      this.fxs.push({...e,b,age:0,dur:e.type==='scrape'?.23:e.ko?.79:.53})
    }
  }
  project(x,s,y=1){
    const pos=point(s,this.k,x)
    const v=new T.Vector3(pos.x,y+height(s,this.k),pos.z).project(this.camera)
    return {x:(v.x+1)*.5*this.w,y:(1-v.y)*.5*this.h,behind:v.z>1||v.z<0}
  }
  render(dt){
    const {race:r,scene,camera,world,sky,w,h}=this,p=r.p
    world.update(r)
    const t=r.time
    this.boost=damp(this.boost,p.nitro||p.surge?1:0,5,dt)
    this.impact=Math.max(0,this.impact-dt*2.7)
    this.punch=Math.max(0,this.punch-dt*4.3)
    const shake=this.impact*this.impact+this.punch*this.punch*.63
    const close=r.bots.some(b=>!b.done&&Math.abs(b.s-p.s)<2.8&&Math.abs(b.x-p.x)<3.9)
    this.widen=damp(this.widen,p.out?2.5:close?1:0,6,dt)
    this.pull=damp(this.pull,p.out?1:Math.max(.9*p.drift,Math.min(1,p.y*.25)),6,dt)
    this.camX=damp(this.camX,p.x,9,dt)
    const up=pitch(p.s,this.k)
    const pos=point(p.s,this.k,this.camX),lift=Math.min(p.y/5,1)
    const dist=4.64+p.v*.002+this.boost*.32+this.widen*.54-this.punch*.23+this.pull*.72
    this.yaw=damp(this.yaw,heading(p.s+9,this.k),14,dt)
    const bounce=.12*Math.sin(4*PI*p.land)
    const eye=height(p.s,this.k)+p.y*.94-Math.sin(up)*dist+2.29+this.pull*.57+shake*Math.cos(159*t)*.13-bounce
    camera.position.set(pos.x-Math.sin(this.yaw)*dist,eye,pos.z+Math.cos(this.yaw)*dist)
    camera.rotation.set(-.167+up-.074*lift,-this.yaw,-p.lean*.05+Math.sin(103*t)*shake*.04,'YXZ')
    this.bubble.visible=p.shield>0
    this.bubble.material.opacity=.16+.04*Math.sin(t*(p.shield<2?22:6))
    camera.fov=53.5+this.boost*6+Math.max(0,1.19-w/h)*27;camera.updateProjectionMatrix()
    const horizon=h*(.5-Math.tan(.167-up*.5+.074*lift)*.5/Math.tan(camera.fov*PI/360))
    sky.style.top=Math.min(-h*.025,horizon-this.skyH*[.852,.878,.758,.827][r.id])+'px'
    sky.style.backgroundPositionX=([38,73,33,73][r.id]+Math.sin(this.yaw)*23)+'%'
    sky.style.transform='rotate('+(-p.lean*2.6)+'deg)'
    const all=[p,...r.bots]
    if(!r.patrol)this.riders.at(-1).root.visible=this.riders.at(-1).shade.visible=false
    all.forEach((a,i)=>{
      const m=this.riders[i]
      m.shade.visible=m.root.visible=!(i&&a.s<p.s-1.9&&Math.abs(a.x-p.x)<1.1)&&a.s-p.s>=-4.8&&a.s-p.s<215&&!a.done
      if(!m.root.visible)return
      world.at(m.root,a.x,a.s,a.y)
      const turn=a.slip?a.skidDir*(1-a.slip/.73):a.trick*a.trick*(3-2*a.trick)
      const yaw=-clamp((a.vx+a.push*.6)/56,-.32,.32)-a.driftDir*a.drift*.44+2*PI*turn
      m.root.rotation.y+=yaw
      m.root.rotation.z=-.31*Math.sin(a.trick*PI)
      const rampPitch=a.ramp?Math.atan2(a.ramp.height,a.ramp.length):0
      if(a.air)m.root.rotation.x=clamp(Math.atan2(a.vy,Math.max(24,a.v)),-.24,.29)
      else m.root.rotation.x+=rampPitch-.055*Math.sin(a.land*4*PI)
      world.at(m.shade,a.x,a.s,(a.ramp?a.y:0)+.022)
      m.shade.rotation.y+=yaw
      m.shade.rotation.x+=rampPitch-PI/2
      m.shade.material.opacity=a.air?.94/(1+a.y*.21):.94
      pose(m,a,i,t,this.boost)
      if(m.lights)m.lights.forEach((l,j)=>l.visible=(Math.floor(t*7)%2===j)&&!a.retire&&!a.out)
    })
    this.renderer.render(scene,camera)
    this.drawFX(dt)
  }
  drawFX(dt){
    const {w,h,race:r,ctx:c}=this,p=r.p,scale=Math.max(.64,this.scale)
    c.clearRect(0,0,w,h)
    const msg=(x,y,str,color,size)=>{
      c.font='italic 950 '+size+'px Arial, "PingFang SC", sans-serif';c.textAlign='center'
      c.lineWidth=size*.19;c.strokeStyle='#090d1b';c.strokeText(str,x,y)
      c.fillStyle=color;c.fillText(str,x,y)
    }
    const line=(a,b,color,n)=>{
      c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.strokeStyle=color;c.lineWidth=n;c.stroke()
    }
    if(this.boost>.02||this.impact){
      const g=c.createRadialGradient(w/2,h/2,h*.21,w/2,h/2,Math.hypot(w,h)*.54)
      g.addColorStop(0,'transparent');g.addColorStop(1,this.impact?'rgba(255,23,24,'+this.impact+')':'rgba(0,187,255,'+this.boost*.56+')')
      c.fillStyle=g;c.fillRect(0,0,w,h)
    }
    if(p.drift||p.slip||p.land){
      const wheel=this.project(p.x-p.driftDir*.35,p.s-.72,.11)
      const color=p.slip?'#ff942f':p.drift>=.45?'#ffd222':'#38dcff'
      for(let j=0;j<30;j++){
        const u=(j*.232+r.time*4)%1, dx=(Math.sin(j*2.92)-p.driftDir*.36)*u*h*.23
        const dy=(u*.18-.12*Math.sin(u*PI)*(j%6)/6)*h
        line({x:wheel.x+dx*.72,y:wheel.y+dy*.72},{x:wheel.x+dx,y:wheel.y+dy},j%3?color:'#fff',scale*(3-u*2))
      }
    }
    if(p.v>52){
      const count=p.nitro?64:24;c.globalAlpha=p.nitro?.56:.22
      for(let i=0;i<count;i++){
        const angle=i*19.31,rate=(i*4.24+r.time*(1.37+i%4))%1
        const x=Math.cos(angle)*w,y=Math.sin(angle)*h
        const a={x:w*.5+x*(.41+rate*.22),y:h*.4+y*(.41+rate*.22)}
        line(a,{x:a.x+x*.087,y:a.y+y*.087},'#eaffff',scale*(i%3+1))
      }
      c.globalAlpha=1
    }
    const targets=p.out?[]:r.targets(r.weapon,p.warn&&p.swing===r.weapon?p.side:0)
    const danger=b=>b.warn>0&&b.target===p
    const kickable=p.out||r.kickCD||p.attack||p.stun?[]:r.targets(KICK,Math.sign(p.steer))
    const steal=r.stealTarget(p.steer)
    const wrongSide=steal&&(steal.x-p.x)*p.steer<0
    let rear=0
    const sides=[null,null],bars=[]
    for(const b of r.bots){
      const ds=b.s-p.s
      if(b.done||b.out||b.retire||ds>53||ds< -12)continue
      const a=this.project(b.x,b.s,2.06+b.y)
      if(a.behind||ds< -1.85||a.x<24||a.x>w-24){
        if(ds<0)rear++
        if(ds<6){
          const index=b.x<p.x?0:1,d=Math.hypot(ds,b.x-p.x),old=sides[index]
          if(!old||(danger(b)&&!danger(old.b))||d<old.d&&!danger(old.b))sides[index]={b,d}
        }
        continue
      }
      const lock=!b.guard&&targets.includes(b)&&(targets[0]===b||r.weapon===0&&(b.x-p.x)*(targets[0].x-p.x)>0||r.weapon===7||r.weapon===4)
      const size=clamp(1.22-ds*.024,.4,1.24)*scale
      const len=size*62, col=danger(b)?'#ff2e24':lock?'#ffda22':'#ed4740'
      for(let i=0;i<bars.length;i++){
        const old=bars[i]
        if(Math.abs(a.x-old.x)<(len+old.len)*.5+3&&Math.abs(a.y-old.y)<32*size){
          a.y=old.y-34*size;i=-1
        }
      }
      bars.push({...a,len})
      c.fillStyle='#0a0e1bed';c.fillRect(a.x-len/2-2,a.y-2,len+4,size*6+4)
      c.fillStyle=col;c.fillRect(a.x-len/2,a.y,len*b.hp/90,size*6)
      if(danger(b)){
        let str='！'+moves[b.swing].label
        if(b===steal){
          const hint=matchMedia('(pointer: coarse), (max-width: 760px)').matches?'直拳夺械':'F 夺械'
          str=b.x<p.x?'← '+hint:hint+' →'
        }
        const width=b===steal?size*100:len*1.26
        c.fillStyle=b===steal&&!wrongSide?'#008165':'#d71a13';c.fillRect(a.x-width*.5,a.y-29*size,width,25*size)
        c.fillStyle='#fff';c.fillRect(a.x-width*.5,a.y-6*size,width*(1-b.warn/b.wind),3*size)
        msg(a.x,a.y-11*size,str,'#fff',16*size)
      }else if(ds<24){
        const ready=!b.guard&&kickable.includes(b)
        msg(a.x,a.y-7*size,b.stun>.22?'麻痹':ready?'可踹':b.grudge&&b.rival===p?'追击 · '+b.name:b.name,ready?'#83fff2':lock?'#ffda22':'#fff',15*size)
      }
      if(lock){
        c.fillStyle=col;c.beginPath();c.moveTo(a.x-8*size,a.y+10*size);c.lineTo(a.x,a.y+19*size);c.lineTo(a.x+8*size,a.y+10*size);c.fill()
      }
    }
    sides.forEach((item,i)=>{
      if(!item)return
      const {b,d}=item,sign=i?1:-1,x=i?w-24*scale:24*scale,y=h*.56
      const threat=danger(b),active=!p.out&&!b.guard&&(targets.includes(b)||r.weapon===6)
      const color=b===steal&&!wrongSide?'#83fff2':threat?'#ff4837':active?'#ffcf19':'#f1f6ff'
      c.save();c.translate(x,y);c.scale(sign*scale,scale)
      c.beginPath();c.moveTo(12,0);c.lineTo(-11,-17);c.lineTo(-6,0);c.lineTo(-11,17);c.closePath()
      c.lineWidth=4;c.strokeStyle='#061423';c.stroke();c.fillStyle=color;c.fill()
      c.restore()
      msg(x-sign*7*scale,y+37*scale,b===steal?'夺械':threat?moves[b.swing].label+'!':Math.round(d)+'m',color,16*scale)
    })
    if(r.patrol&&!r.patrol.retire){
      const cop=r.patrol,ds=cop.s-p.s,blue=Math.floor(r.time*7)%2===1
      const color=blue?'#4ab9ff':'#ff594c'
      const y=w<=h?h*.09+4.1*Math.max(12,Math.min(.0275*w,18)):h*.155,half=105*scale
      c.save();if(w<=h)c.translate(w*.218,0)
      c.fillStyle='#0b1125dd';c.fillRect(w/2-half,y-16*scale,half*2,30*scale)
      c.fillStyle=color
      c.fillRect(w/2-half,y-16*scale,6*scale,30*scale)
      c.fillRect(w/2+half-6*scale,y-16*scale,6*scale,30*scale)
      msg(w/2,y+5*scale,'追缉中  '+Math.round(Math.hypot(ds,cop.x-p.x))+' m   /   '+Math.ceil(cop.until-r.time)+' s','#fff',17*scale)
      c.restore()
      if(ds>=-2&&ds<15){
        const a=this.project(cop.x+(blue?.31:-.31),cop.s-.73,1.01+cop.y)
        if(!a.behind){
          const rad=clamp(305/(ds+4),12,63)*scale
          const g=c.createRadialGradient(a.x,a.y,0,a.x,a.y,rad)
          g.addColorStop(0,'white');g.addColorStop(.22,color);g.addColorStop(1,color+'00')
          c.fillStyle=g;c.fillRect(a.x-rad,a.y-rad,rad*2,rad*2)
        }
      }
    }
    if(rear&&r.weapon===6)msg(w*.5,h*.92,'后方 × '+rear,'#ffcb12',19*scale)
    if(p.inv&&!p.out&&p.hit<=0){
      c.strokeStyle='#91faff';c.lineWidth=2;c.globalAlpha=.4+.28*Math.cos(r.time*23)
      c.beginPath();c.ellipse(w*.5,h*.86,h*.123,h*.028,0,0,PI*2);c.stroke();c.globalAlpha=1
    }
    // Glowing oncoming headlights, skid sparks and a short trail along the asphalt.
    for(const car of r.cars){
      const gap=car.s-p.s
      if(car.v>0||gap>102||gap<2||car.s>=r.track.len-17)continue
      for(const sign of [-1,1]){
        const a=this.project(car.x+sign*.61,car.s-2.12,.77)
        if(a.behind)continue
        const rad=scale*clamp(920/(gap+6),6,48)
        const g=c.createRadialGradient(a.x,a.y,0,a.x,a.y,rad)
        g.addColorStop(0,'#ffffff');g.addColorStop(.3,'#fffbb269');g.addColorStop(1,'#ffb81900')
        c.fillStyle=g;c.fillRect(a.x-rad,a.y-rad,rad*2,rad*2)
      }
    }
    for(const b of [p,...r.bots]){
      if(b.s-p.s< -2||b.s-p.s>38||(!b.out&&Math.abs(b.push)<7))continue
      const a=this.project(b.x+(b.out?b.spin*.57:0),b.s-.52,.09)
      if(a.behind)continue
      for(let j=0;j<14;j++){
        const f=(r.time*3+j*.237)%1
        const dx=scale*Math.sin(j*24.37)*74*f,dy=scale*(72*f*f-30*Math.sin(j*13)*f)
        line({x:a.x+dx*.65,y:a.y+dy*.65},{x:a.x+dx,y:a.y+dy},j%2?'#ff9827':'#fff6bf',scale*2.3)
      }
    }
    this.fxs=this.fxs.filter(fx=>{
      fx.age+=dt
      const u=fx.age/fx.dur
      if(u>1)return false
      const color=weapons[fx.w]?.color||'#ff6239'
      c.save()
      c.globalAlpha=Math.min(1,(1-u)*3)
      if(fx.type==='ring'){
        for(let j=0;j<29;j++){
          const a=j*2.41,d=(.18+u*.57)*(1-.07*(j%4))*h
          const x=w*.5+d*Math.cos(a),y=h*.6+d*Math.sin(a)
          const l=(4+j%4*3)*scale
          line({x:x-l,y},{x:x+l,y},'#ffcb27',3*scale)
          line({x,y:y-l*1.5},{x,y:y+l*1.5},'#fff4a7',3*scale)
        }
      }else if(fx.b){
        const b=fx.b,dir=fx.dir||1,player=b===p,other=fx.type==='clash',scrape=fx.type==='scrape'
        const a=this.project(b.x-dir*.28,b.s,b.y+(scrape?.68:fx.w===KICK?1.03:1.31))
        if(a.behind||a.x<0||a.x>w){
          if(other||scrape){c.restore();return false}
          a.x=clamp(a.x,w*.18,w*.82);a.y=h*.57
        }
        const tint=player?'#ff5447':fx.w===KICK?'#ffcf24':color
        const size=scale*clamp(1-(b.s-p.s)*.023,.39,1)
        const v=Math.min(1,u*1.9)
        c.globalAlpha=(1-v)*(scrape?.75:1)
        for(let j=0;j<(scrape?8:23);j++){
          const rad=(37+j*4)*size,dx=rad*(Math.cos(j*11.68)+dir*.32),dy=rad*Math.sin(j*11.68)*.84
          line({x:a.x+dx*v*.64,y:a.y+dy*v*.64},{x:a.x+dx*(v+.22),y:a.y+dy*(v+.22)},j%2?'#fff':tint,(1-v)*(j%3+2)*size)
        }
        if(!scrape&&!player){
          c.globalAlpha=Math.min(1,(1-u)*3)
          const label=fx.ko?(fx.chain?'连环击倒!':'击倒!'):(fx.chain?'撞击 ':fx.steal?'夺械 ':fx.counter?'反制 ':fx.w===KICK?'侧踹 ':'')+'−'+fx.damage
          msg(a.x,a.y-u*105*size,label,fx.ko?'#ffcb24':tint,(other?19:fx.ko?36:26)*size)
        }
      }else if(fx.type==='boom'||fx.w===7){
        const mid=fx.mine||p,a=this.project(mid.x,Math.max(p.s-1,mid.s),.32)
        c.shadowBlur=16;c.shadowColor=color
        c.strokeStyle=color;c.lineWidth=(1-u)*14
        c.beginPath();c.ellipse(a.x,a.y,w*.68*u,h*.5*u,0,0,PI*2);c.stroke()
      }else if(fx.w!==6){
        const start=this.project(p.x+fx.side*.56,p.s+.11,1.33+p.y)
        const b=fx.targets[0],end=b?this.project(b.x,b.s,1.22+b.y):this.project(p.x+fx.side*.45,p.s+24,1)
        if(end.behind||end.y>h)Object.assign(end,{x:fx.side>0?w:0,y:h*.72})
        c.lineCap='round'
        if(fx.w===5){
          c.shadowColor=color;c.shadowBlur=22;line(start,end,color,12*scale);line(start,end,'white',4*scale)
        }else{
          const f=Math.sin(u*PI)
          c.translate(start.x+(end.x-start.x)*f,start.y+(end.y-start.y)*f)
          c.rotate(30*u)
          for(let j=0;j<3;j++){c.rotate(PI*2/3);line({x:0,y:0},{x:22*scale,y:2},color,10*scale)}
        }
      }
      c.restore()
      return true
    })
  }
}
