import {createMagic} from './magic.js'
import {BOLT_CD,WARD_CD} from './duel.js'
import {Match,RANGE,ROUND_TIME,angleDelta} from './match.js'
import {matchBall,slipstream} from './equipment.js'
import { createAudio } from './audio.js'
import {paint,T,V,PI,min,max,sin,cos,abs,hypot,clamp,group,ring,player,snitch} from './art.js'
import {atmosphere,stadium,gates,end} from './stadium.js'
const $=id=>document.getElementById(id),main=document.querySelector('main'),renderer=new T.WebGLRenderer({antialias:true,powerPreference:'high-performance'})
main.prepend(renderer.domElement)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
const scene=new T.Scene(),cam=new T.PerspectiveCamera(57,16/9,.09,1420)
function resize(){renderer.setSize(min(1920,main.clientWidth*min(devicePixelRatio,1.55)),min(1080,main.clientHeight*min(devicePixelRatio,1.55)),false)}
new ResizeObserver(resize).observe(main);resize()
atmosphere(scene);const wind=stadium(scene)
const scenery=scene.children.filter(o=>o.isMesh||o.isGroup),sky=scene.background
let backdrop
function portraitBackdrop(){
 // Separable blur keeps sunlit edges soft without blurring the 3D rider.
 const w=896,h=504
 const target=()=>new T.WebGLRenderTarget(w,h,{depthBuffer:false})
 const raw=new T.WebGLRenderTarget(w,h,{samples:4}),tmp=target(),final=target()
 const mat=new T.ShaderMaterial({
  uniforms:{src:{value:raw.texture},axis:{value:new T.Vector2(1/w,0)}},
  vertexShader:'varying vec2 tex;void main(){tex=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`varying vec2 tex;uniform sampler2D src;uniform vec2 axis;
  void main(){
    vec3 c=texture2D(src,tex).rgb*.204164;
    for(int j=1;j<=6;++j){
      float x=float(j);
      vec2 d=x*axis;
      c+=(texture2D(src,tex-d).rgb+texture2D(src,tex+d).rgb)*.204164*exp(-.131*x*x);
    }
    gl_FragColor=vec4(c,1.);
  }`})
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),mat);plane.frustumCulled=false
 renderer.setRenderTarget(raw);renderer.render(scene,cam)
 renderer.setRenderTarget(tmp);renderer.render(plane,cam)
 mat.uniforms.src.value=tmp.texture;mat.uniforms.axis.value.set(0,1/h)
 renderer.setRenderTarget(final);renderer.render(plane,cam);renderer.setRenderTarget(null)
 plane.geometry.dispose();mat.dispose();raw.dispose();tmp.dispose();return final
}
// A shallow-focus, static background for the fixed portrait camera. The hero
// still uses the full-resolution animated mesh, lighting and shadow pass.
function depthOfField(title){
 if(!title){
   if(scene.background!==sky){scene.background=sky;scenery.forEach(o=>o.visible=true)}
   return
 }
 if(!backdrop){
   const actors=scene.children.filter(o=>o.visible&&!scenery.includes(o)&&!o.isLight&&o!==scene.userData.key.target)
   actors.forEach(o=>o.visible=false)
   backdrop=portraitBackdrop()
   actors.forEach(o=>o.visible=true)
 }
 scenery.forEach(o=>o.visible=false);scene.background=backdrop.texture
}
const friends=[0,1,2].map(k=>player(scene,k)),keeper=player(scene,3),rival=player(scene,3),fly=snitch(scene),quaffle=matchBall(scene)
const marker=player(scene,3),defenders=[rival,marker]
const homeKeeper=player(scene,3,true)
const riders=[...friends,keeper,...defenders,homeKeeper],streams=riders.map((r,i)=>slipstream(scene,r,i>2&&r!==homeKeeper))
let halo=ring(scene,new T.MeshBasicMaterial({color:0xffef8a}),0,0,0,4.35,.078)
const aim=V(),temp=V()
const glint=paint(64,64,c=>{
 let g=c.createRadialGradient(32,32,0,32,32,32);g.addColorStop(0,'#fff');g.addColorStop(.21,'#ffefa8');g.addColorStop(1,'#ffc65d00');c.fillStyle=g;c.fillRect(0,0,64,64)
})
let trail=[],flare=group(scene)
const trailGeo=new T.BufferGeometry(),slots=new Float32Array(3*48)
trailGeo.setAttribute('position',new T.BufferAttribute(slots,3))
const sparks=new T.Points(trailGeo,new T.PointsMaterial({size:.42,map:glint,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
sparks.frustumCulled=false;scene.add(sparks)
for(let j=0;j<42;j++){
 let p=new T.Sprite(new T.SpriteMaterial({map:glint,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
 p.userData.a=j*2.4;p.userData.r=3+Math.random()*5;flare.add(p)
}
function extras(title,chase){
 const {phase,shot,caught,elapsed}=game
 let moving=chase||phase==='counterShot'||phase==='shot'||phase==='pass'||title
 if(moving){
 let start=(chase||title?fly:quaffle).position
 if(trail.length&&trail[0].distanceTo(start)>9)trail=[]
 trail.unshift(start.clone());trail.length=min(trail.length,15)
 for(let i=0;i<48;i++){
 let f=i/48,j=(trail.length-1)*f|0,r=(title?.055:.22)*f
 let a=trail[j]
 slots[i*3]=a.x+r*sin(i*7+t)-(title?.98*f:0);slots[i*3+1]=a.y+r*cos(i*4+t)+(title?.32*f*f:0);slots[i*3+2]=a.z+f*(title?.05:chase?2:0)
 }
 trailGeo.attributes.position.needsUpdate=true;sparks.material.size=title?.044:.32
 }else trail=[]
 sparks.visible=moving
 flare.visible=!title&&phase==='result'&&((shot?.accurate||shot?.counter)&&!shot.guard||chase&&caught)
 if(flare.visible){
 flare.position.copy(chase?fly.position:shot.b)
 for(let p of flare.children){
 let {a,r}=p.userData,d=chase?r*elapsed:4+r*elapsed
 p.position.set(sin(a)*d,cos(a)*d-elapsed**2*3,sin(a*6)*elapsed*3)
 p.scale.setScalar((chase?.36:1.25)*max(.075,1-elapsed)*(1+sin(a*2+t*8)*.42))
 }}
}
const names=['哈利·波特','罗恩·韦斯莱','赫敏·格兰杰'],perks=['追踪专长 · 飞贼捕获更快','守备专长 · 抢断范围更大','传控专长 · 投球更精准'],rounds=['学院预选赛','高地半决赛','飞行杯决赛']
const touch=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0
const pressed=new Set(),pad={x:0,y:0,id:null}
let state='menu',selection=0,t=0,fx=true,zoom=0,previousPlay=-1,wasCounter=false
const fingers=new Map()
const sound=createAudio(),defaults={crowd:.80,wind:.75,effects:.90,music:.52},levels={...defaults}
const game=new Match(sound.play),magic=createMagic(scene)
const pointer={id:null,x:0}
const forward=V(),right=V(),orbit=V(),viewDir=V()
let cameraYaw=0

function unlock(){sound.unlock()}
try{
 let prefs=JSON.parse(localStorage.getItem('cupAudio')||'{}')
 for(const name in levels)if(Number.isFinite(prefs[name]))levels[name]=clamp(prefs[name],0,1)
 fx=prefs.fx!==false
}catch{}
function saveMix(){
 sound.setMix(levels)
 try{localStorage.setItem('cupAudio',JSON.stringify({...levels,fx}))}catch{}
 for(const label of $('mixer').querySelectorAll('input')){
 const v=Math.round(levels[label.name]*100)
 label.value=v;label.nextElementSibling.value=v+'%'
 }
 $('sound').setAttribute('aria-label',fx?'静音':'打开声音');$('sound').setAttribute('aria-pressed',String(fx))
}
function audioFrame(dt){
 const {phase,tracking,ready,time,fly,player:{p,v}}=game
 // Pan and attenuate the closest incoming spell as it passes the rider.
 let projectileNear=0,projectilePan=0
 for(const b of game.bolts){
  if(!b.enemy)continue
  const delta=temp.copy(b.p).sub(p),d=delta.length(),near=clamp(1-d/25,0,1)
  if(near>projectileNear){
   projectileNear=near
   projectilePan=clamp(game.right(delta)/max(3,d*.68),-1,1)
  }
 }
 sound.update({dt,state,phase,speed:v.length(),bank:game.bank,near:ready,distance:tracking?p.distanceTo(fly):18,
  wingPan:tracking?game.pan(fly):0,seconds:time,boosting:game.boosting,turning:!!game.turn,projectileNear,projectilePan})
}
function toggleMixer(){
 unlock()
 const open=$('mixer').hidden
 $('mixer').hidden=!open;$('mix').setAttribute('aria-expanded',String(open))
 if(open&&state==='playing'){clear();state='mix';audioFrame(0);$('touch').hidden=true}
 else if(!open&&state==='mix')resume()
}
$('mix').onclick=toggleMixer
$('restore').onclick=()=>{Object.assign(levels,defaults);saveMix();sound.play('select')}
$('done').onclick=toggleMixer
for(let v of $('mixer').querySelectorAll('input')){
 v.oninput=()=>{levels[v.name]=Number(v.value)/100;saveMix()}
 v.onchange=()=>sound.play(v.name==='effects'?'receive':v.name)
}
sound.setEnabled(fx);saveMix()
function pilot(i){selection=(i+3)%3;$('name').textContent=names[selection];$('ability').textContent=perks[selection];sound.play('select')}
function resetStick(){pad.x=pad.y=0;pad.id=null;$('knob').style.transform=''}
function clear(){pressed.clear();fingers.clear();pointer.id=null;resetStick()}
function menu(){
 clear();state='menu';$('home').hidden=false;$('modal').hidden=$('game').hidden=$('pause').hidden=$('touch').hidden=true;$('tools').hidden=false
 pilot(selection)
}
function pop(title,text,actions){
 clear();state='overlay';audioFrame(0);$('modal').hidden=false;$('tools').hidden=$('touch').hidden=true
 $('heading').textContent=title;$('description').textContent=text;$('actions').replaceChildren()
 actions.forEach(([label,action],i)=>{let b=document.createElement('button');if(!i)b.className='primary';b.textContent=label;b.onclick=action;$('actions').append(b)})
}
function guide(back){
 const manual=[
  '每场 '+ROUND_TIME+' 秒，先到目标分的一方获胜。连赢三场捧杯。',
  touch?'摇杆上推前飞，左右转向，下拉掉头，按住可追人。':'W 前飞，A / D 或拖动鼠标转向，S 掉头，E / C 升降。',
  touch?'按住升降或冲刺。点传球换人，动作键投球、抢断或抓取。':'Shift 冲刺，Q 传球，空格投球、抢断或抓取飞贼。',
  '丢球后'+(touch?'下拉摇杆':'按住 S')+'追人，准星变绿就能抢断。再掉头攻门。',
  (touch?'震荡咒':'F 震荡咒')+'能击晕前方追球手，击晕后仍需近身抢球。',
  (touch?'护盾咒':'G 护盾咒')+'挡魔咒、解除减速，还能弹开贴身抢断的对手。',
  '双方进入 '+RANGE+' 米才能射门。进球 10 分，飞贼 20 分。'
 ]
 pop('飞行手册',manual.join('\n'),[['知道了',back]])
}
function resume(){clear();state='playing';$('tools').hidden=false;$('modal').hidden=true;$('touch').hidden=!touch}
function pause(){
 if(!$('mixer').hidden)toggleMixer()
 if(state==='playing')pop('比赛暂停','我方 '+game.score+'　·　对手 '+game.against+'　·　目标 '+game.target,[['继续飞行',resume],['玩法',()=>guide(pauseMenu)],['退出',menu]])
}
function pauseMenu(){resume();pause()}
function finish(){
 const {won,level,goals,attempts,steals,lost,against,score,caught}=game,final=level===2
 sound.play(won?(final?'champion':'win'):'lose')
 pop(won?(final?'飞行杯冠军':'晋级成功'):'挑战结束',rounds[level]+'　我方 '+score+'　·　对手 '+against+'\n射门 '+attempts+' 次　·　进球 '+goals+' 次　·　抢断 '+steals+' 次\n震荡命中 '+game.hits+' 次　·　格挡 '+game.parries+' 次　·　'+(caught?'已捕获金色飞贼':'未捕获飞贼'),[[won&&!final?'下一场':'再来一场',()=>start(won?(level+1)%3:level)],['回到首页',menu]])
}
function start(n=0){
 if(!$('mixer').hidden)toggleMixer()
 unlock();game.start(n,selection);previousPlay=-1
 $('pause').hidden=$('game').hidden=false;$('home').hidden=true
 resume();renderWorld(0);sound.play('start')
}
function controls(){
 const on=(...keys)=>+keys.some(k=>pressed.has(k)||[...fingers.values()].includes(k))
 const back=on('KeyS','ArrowDown')
 return {x:clamp(on('KeyD','ArrowRight')-on('KeyA','ArrowLeft')+pad.x,-1,1),
  h:on('KeyE')-on('KeyC'),forward:back?-1:clamp(on('KeyW','ArrowUp')-pad.y,-1,1),
  boost:!!on('ShiftLeft','ShiftRight')}
}
function direction(delta){
 const side=game.right(delta),ahead=game.front(delta)
 if(abs(ahead)>max(abs(side),abs(delta.y))*1.22)return ahead<0?'后方':'前方'
 if(abs(delta.y)>abs(side))return delta.y>0?'上方':'下方'
 return side>0?'右侧':'左侧'
}
function pursuit(delta){
 const ahead=game.front(delta),lateral=game.right(delta)
 if(game.turn)return '正在掉头'
 if(ahead<-.45)return touch?'下拉摇杆掉头':'按住 S 掉头追击'
 const move=[]
 if(abs(lateral)>max(2.35,ahead*.22))move.push(lateral>0?'右转':'左转')
 if(abs(delta.y)>2.4)move.push(delta.y>0?(touch?'上升':'E 上升'):(touch?'下降':'C 下降'))
 if(!move.length&&ahead>2.4)move.push(touch?'上推摇杆':'W 前飞')
 return move.join(' · ')||'保持距离'
}
function radar(target){
 const {phase,player:{p},tracking,heading}=game
 const sx=.565,sz=55/(-end)
 const point=(dot,v)=>{dot.setAttribute('cx',v.x*sx);dot.setAttribute('cy',v.z*sz)}
 const show=(container,riders)=>{
  const dots=$(container).children
  for(let i=0;i<dots.length;i++){
   const r=riders[i]
   dots[i].style.display=tracking||r===game.player?'none':''
   point(dots[i],r.p)
  }
 }
 show('friendDots',[...game.team,game.home]);show('foeDots',[...game.foes,game.keeper])
 $('bearing').setAttribute('transform','translate('+p.x*sx+' '+p.z*sz+') rotate('+heading*180/PI+')')
 point($('radarTarget'),target)
 const delta=target.clone().sub(p),side=game.right(delta),ahead=game.front(delta)
 const cue=$('turnCue')
 cue.hidden=!['chase','defend','attack'].includes(phase)||ahead>0&&abs(side)<ahead*.92
 if(!cue.hidden){
  const label=tracking?'飞贼':phase==='attack'?'球门':'持球人'
  cue.style.left=side>=0?'auto':'12%';cue.style.right=side>=0?'8%':'auto'
  cue.textContent=ahead<0&&abs(side)<-ahead*.8?'↶ '+label+'在身后':side>0?label+'  ▶':'◀  '+label
 }
}
function spellUI(){
 const {phase,telegraph,dazed,ward,casting}=game
 const can=phase==='attack'||phase==='defend'
 for(const [type,key,delay,active] of [['bolt','F',BOLT_CD,casting],['ward','G',WARD_CD,ward]]){
  const btn=$(type),cd=game[type+'Cd']
  btn.disabled=!can
  btn.classList.toggle('active',active>0)
  btn.classList.toggle('cooling',cd>0)
  btn.style.setProperty('--left',100*cd/delay+'%')
  $(type+'Cd').textContent=cd>0?(Math.ceil(cd*10)/10).toFixed(1)+'s':key
 }
 const threat=telegraph||game.bolts.some(b=>b.enemy)
 const alert=$('spellAlert')
 const shield=touch?'护盾':'G 开盾'
 if(game.windup){
  alert.textContent='对方瞄准！ '+game.windup.left.toFixed(1)+' 秒　·　'+(game.boltCd>0?'贴身抢断':touch?'震荡咒打断':'F 打断')
  $('pressure').textContent=''
  return
 }
 alert.textContent=!can?'':dazed>0?'中了减速咒 · '+(game.wardCd>0?dazed.toFixed(1)+' 秒':shield+'解咒'):
  threat&&ward<=0?'魔咒来袭！'+(game.wardCd>0?'转向闪避':shield):''
 if(alert.textContent)$('pressure').textContent=''
}
function hud(){
 const {phase,player:{p,v},owner,time,tracking,ready,fly,carrier,closest,tackleReady,elapsed}=game
 const {aim:landing,g,dist,near,aligned,inRange,guarded,pointed}=game.sight()
 const attack=phase==='attack',defend=phase==='defend'
 const onTarget=inRange&&aligned,blocked=guarded||near<3.8&&closest.stun<=0
 halo.visible=attack&&onTarget
 if(halo.visible){halo.position.set(g.x,g.y,end+.07);halo.material.color.set(blocked?0xff5529:0xffed74)}
 const mark=$('reticle')
 mark.hidden=!(attack||phase==='chase'||defend)
 const goal=V(pointed?g.x:0,pointed?g.y:21,end)
 const objective=tracking?fly:defend?carrier.p:goal
 radar(objective)
 if(!mark.hidden){
  const target=attack?landing:objective
  temp.copy(target).project(cam)
  mark.hidden=attack&&!pointed||temp.z>1||abs(temp.x)>.97||abs(temp.y)>.92
  mark.style.left=clamp(50+temp.x*50,4,96)+'%';mark.style.top=clamp(50-temp.y*50,10,90)+'%'
  mark.style.color=(tracking?ready:defend?tackleReady:onTarget&&!blocked)?'#7cffad':attack&&onTarget&&blocked?'#ff6034':'#ffe780'
 }
 $('game').dataset.phase=phase
 $('points').textContent=game.score;$('target').textContent=game.target;$('opponent').textContent='对手 '+game.against
 $('time').textContent=Math.floor(Math.ceil(time)/60)+':'+String(Math.ceil(time)%60).padStart(2,'0')
 $('stage').textContent=rounds[game.level];$('pilot').textContent=names[owner];$('pilot').dataset.number=[7,2,5][owner]
 $('msg').textContent=game.noticeTime>0?game.notice:''
 $('shoot').textContent=tracking?'抓取':defend?'抢断':'投球';$('pass').hidden=tracking||defend||phase==='counterShot'
 const speed=Math.round(v.length()),mode=game.turn?'掉头':speed<1?'悬停':game.boosting?'冲刺':'飞行'
 $('speed').textContent=mode+' '+speed+' m/s'
 $('distance').textContent=(tracking?'飞贼 ':defend?'持球人 ':'距门 ')+Math.ceil(p.distanceTo(objective))+' m'
 $('stamina').style.width=100*game.stamina+'%';$('sprintLabel').textContent=game.cooling>0?'回气':'冲刺'
 let warning='',hint=''
 const action=touch?'点按':'空格',pass=touch?'传球':'Q 传球'
 if(phase==='result')hint=game.score+' 分　·　目标 '+game.target+' 分'
 else if(phase==='shot')hint='射门！'
 else if(phase==='counterShot')hint='对方射门！'
 else if(phase==='pass')hint='传球换位'
 else if(tracking||defend){
  const delta=objective.clone().sub(p),ok=tracking?ready:tackleReady
  warning=tracking?'追逐飞贼 · '+Math.ceil(9-elapsed)+' 秒':'对手反击　·　距我方门圈 '+Math.ceil(Math.min(...gates.map(([x,y])=>hypot(carrier.p.x-x,carrier.p.y-y,carrier.p.z+end))))+' m'
  hint=ok?action+(tracking?' 抓住飞贼！':' 抢断！'):pursuit(delta)+(tracking?'　·　贴近飞贼':'　·　追上持球人')
 }else{
  if(near<11&&closest.stun<=0){
   const delta=closest.p.clone().sub(p)
   warning=direction(delta)+'逼抢 · '+Math.ceil(near)+' m'
  }
  if(game.turn)hint='快速掉头'
  else if(game.front(goal.clone().sub(p))<0)hint=touch?'下拉摇杆掉头攻门':'S 掉头攻门'
  else if(near<5.5&&closest.stun<=0)hint='贴身逼抢　·　'+(game.wardCd<=0?(touch?'护盾咒':'G 开盾'):pass)
  else if(p.z-end>RANGE+1&&cos(game.heading)>.64&&abs(p.x)<37)
   hint=p.z>0?(touch?'上推前飞　·　按住冲刺':'W 前飞　·　A / D 转向　·　Shift 冲刺'):
    (p.z>-60?'中场推进':'前场进攻')+'　·　再飞 '+Math.ceil(dist-RANGE)+' 米进入射程'
  else if(!pointed)hint=(game.right(goal.clone().sub(p))<0?'左转':'右转')+'朝向对方球门'
  else if(!inRange)hint=touch?'摇杆左右转向　·　下拉掉头':'W 前飞　·　A / D 转向　·　S 掉头　·　E / C 升降'
  else if(!aligned){
   const x=g.x-landing.x,y=g.y-landing.y
   const adjustment=abs(x)>abs(y)?(x<0?'左转':'右转'):(y>0?(touch?'上升':'E 上升'):(touch?'下降':'C 下降'))
   hint=adjustment+'对准金环　·　稳住再投'
  }else if(guarded)hint='门将封堵中　·　'+pass+'换位'
  else hint=action+' 投球！　·　注意守门员'
 }
 $('pressure').textContent=warning;$('hint').textContent=hint;spellUI()
}
// Interpolate the heading, never a chord between two camera positions. A
// half-turn therefore orbits the rider at a constant radius without clipping.
function follow(dt,opening){
 const {player:{p,v},tracking,phase,shot,elapsed,heading,bank,boosting}=game
 const defend=phase==='defend',passing=phase==='pass'
 const counter=!!shot?.counter,throwing=phase==='shot'||phase==='result'&&shot?.d&&!counter
 const snap=opening||counter!==wasCounter
 const blend=snap?1:1-Math.exp(-dt*9)
 zoom=opening?0:zoom+((passing?1:0)-zoom)*(1-Math.exp(-dt*(passing?7:4)))
 const base=p.clone()
 if(passing){
  const f=min(1,elapsed/shot.d)
  base.lerp(shot.b,f*f*(3-2*f))
 }
 const lag=angleDelta(heading,cameraYaw)
 cameraYaw=snap?heading:heading-clamp(lag*Math.exp(-dt*14),-.39,.39)
 forward.set(sin(cameraYaw),0,-cos(cameraYaw));right.set(-forward.z,0,forward.x)
 const side=(tracking||defend?1.05:2.64)*(1-zoom)
 const distance=(tracking?8.5:defend?9.7:9.25)+zoom*2.9
 if(snap)orbit.copy(base)
 else{
  orbit.lerp(base,1-Math.exp(-dt*(passing?13:19)))
  orbit.sub(base).clampLength(0,1.28).add(base)
 }
 const camera=orbit.clone().addScaledVector(forward,-distance).addScaledVector(right,side)
 camera.y+=3.32+zoom*1.8+(defend?.73:0)
 const focus=orbit.clone().addScaledVector(forward,21).addScaledVector(right,-1.53+bank*1.55)
 focus.y+=v.y*.075-.25
 if(defend||tracking){
  const target=tracking?game.fly:game.carrier.p
  if(game.front(target.clone().sub(p))>0){
   // Keep a distant break in view without pulling the lens off the rider.
   focus.add(target.clone().sub(focus).multiplyScalar(.25).clampLength(0,6))
  }
 }
 if(passing)focus.lerp(shot.b,.35)
 if(throwing){
  const f=phase==='result'?1:min(1,elapsed/shot.d)
  camera.lerp(shot.b,f*.46);camera.y+=f*1.78
  camera.addScaledVector(right,f*2.45);focus.lerp(shot.b,.93)
 }
 if(counter){
  const f=phase==='result'?1:min(1,elapsed/shot.d)
  camera.set(shot.b.x*.73+6.8,shot.b.y+5.6,-end+11.2)
  focus.copy(shot.b).lerp(shot.a,.18*(1-f))
 }else{
  // The low rows of spectators slope inward. Raise the orbit over their
  // heads at the four corners, and keep the camera in front of the posts.
  const rim=hypot(camera.x/71,camera.z/169)
  camera.y=max(camera.y,clamp((rim-.82)*52,0,16.5))
  camera.z=clamp(camera.z,end+2,-end-2)
  if(!throwing&&!passing){
   // A raised orbit, a post behind the rider or an opponent far above
   // can push the rider out of the frame. Limit pitch relative to the seat.
   const pitch=Math.atan2(camera.y-base.y,hypot(camera.x-base.x,camera.z-base.z))
   const focusDepth=hypot(camera.x-focus.x,camera.z-focus.z)
   focus.y=min(focus.y,camera.y-focusDepth*Math.tan(pitch-.26))
  }
 }
 const fov=counter?49:throwing?43:tracking||defend?60:54+zoom*4+(boosting?6:0)
 cam.fov+=(fov-cam.fov)*blend;wasCounter=counter
 cam.position.copy(camera);aim.copy(focus)
 cam.lookAt(aim);cam.rotateZ(-bank*.068)
 cam.updateMatrixWorld();cam.updateProjectionMatrix();cam.getWorldDirection(viewDir)
}
function renderWorld(dt){
 const title=state==='menu'||!$('home').hidden
 const {tracking,player:{p,v},owner,phase,elapsed,shot,sequence}=game
 const opening=!title&&previousPlay!==sequence
 const lead=friends[owner],carrier=defenders[game.thief]
 const actors=[...game.team,game.keeper,...game.foes,game.home]
 wind(t);fly.userData.wave(t);halo.visible=false
 for(const r of riders){r.visible=true;r.userData.shadow.visible=false;r.rotation.set(0,0,0,"XYZ");r.userData.head.rotation.set(0,0,0)}
 if(title){
  cam.fov=40;cam.position.set(0,19,22);cam.lookAt(0,17,-50)
  friends.forEach((a,i)=>{
   if(i===selection){
    a.position.set(-1.35,18.39+sin(t*1.5)*.036,17.49);a.rotation.set(.104,-2.36+sin(t*.65)*.032,.15);a.userData.head.rotation.set(-.147+.026*sin(t*1.38),-.381+sin(t*.88)*.051,-.071)
   }else a.visible=false
  })
  quaffle.visible=true
  fly.visible=true;fly.position.set(.164+sin(t)*.19,19.78+.108*cos(t*1.7),17.64);fly.scale.setScalar(.345)
  homeKeeper.visible=keeper.visible=rival.visible=marker.visible=false
 }else{
  if(opening){trail=[];previousPlay=sequence}
  fly.visible=tracking;fly.position.copy(game.fly);fly.scale.setScalar(game.caught?max(.22,1-2*elapsed):1)
  quaffle.visible=!tracking;quaffle.position.copy(game.ball)
  follow(dt,opening)
  for(const [i,a] of riders.entries()){
   const actor=actors[i],vel=actor.v
   a.position.copy(actor.p)
   a.visible=(!tracking||a===lead)&&(a===lead||cam.position.distanceTo(actor.p)>3.2)
   // Locate off-screen pressure with the HUD; avoid a rider filling the lens.
   if(a!==lead&&temp.copy(actor.p).sub(cam.position).dot(viewDir)<2.6)a.visible=false
   const active=a===lead,pitch=clamp(vel.y/14,-1,1)
   const bank=active?game.bank:clamp(vel.x/19,-.75,.75)
   let yaw=-game.heading
   if(!active){
    const target=vel.length()>1?Math.atan2(-vel.x,-vel.z):i>=4?PI:0
    yaw=a.userData.yaw??target
    yaw+=angleDelta(target,yaw)*(opening?1:1-Math.exp(-dt*11))
    a.userData.yaw=yaw
   }
   a.rotation.set(pitch*.37-.056+.028*cos(t*2.1+i),yaw,
     -bank*.6+.039*sin(t*2.2+i)+(actor.stun>0?.57*sin(10*t):0),'YXZ')
  }
  const save=shot?.counter?(phase==='counterShot'?min(elapsed/shot.d,1):max(0,1-elapsed*1.3)):0
  homeKeeper.rotation.set(-.09+.14*save,.17*sin(game.clock*1.5)*(1-save),-.17*game.home.v.x/10-save*(shot?.direction||1)*1.14)
  const dive=shot?.goalie?(phase==='shot'?min(elapsed/shot.d,1):max(0,1-elapsed*1.3)):0
  keeper.rotation.set(-.09+.14*dive,PI+.22*sin(game.clock*1.6)*(1-dive),-.19*game.keeper.v.x/10-dive*(shot?.direction||1)*1.16)
  hud()
 }
 cam.updateProjectionMatrix()
 const holder=title?friends[selection]:phase==='attack'?lead:phase==='defend'?carrier:null
 for(const [i,a] of riders.entries()){
  const vel=actors[i].v
  if(a.visible){
   let move=!title&&a===lead&&(phase==='shot'||phase==='pass')?sin(min(1,elapsed/.36)*PI):0
   if(!title&&a===keeper&&shot?.goalie)move=.81*(phase==='shot'?min(1,elapsed/shot.d):max(0,1-elapsed*1.3))
   if(!title&&a===homeKeeper&&shot?.counter)move=.81*(phase==='counterShot'?min(1,elapsed/shot.d):max(0,1-elapsed*1.3))
   if(!title&&a===carrier&&game.windup)move=.4*max(0,1-game.windup.left)
   if(!title&&a===carrier&&phase==='counterShot')move=sin(min(1,elapsed/.36)*PI)
   if(!title&&a===lead&&tracking&&game.caught)move=.75*sin(min(1,elapsed/.96)*PI)
   let spell=0
   if(!title&&a===lead)spell=max(sin(PI*game.casting/.36),.79*min(1,game.ward*4))
   if(!title&&game.telegraph?.caster===actors[i])spell=min(1,(.8-game.telegraph.remaining)*3.4)
   a.userData.wave(t+i*1.33,title?0:a===lead?game.bank:clamp(vel.x/17,-1,1),move,a===holder||a===keeper&&shot?.goalie,spell)
  }
  streams[i](t,cam,!title&&a!==keeper&&a!==homeKeeper&&vel.length()>2.2,opening)
 }
 if(holder)quaffle.position.copy(holder.userData.right.localToWorld(V(.232,-.155,-.202)))
 const light=scene.userData.key;light.target.position.copy(title?friends[selection].position:p);light.position.copy(light.target.position).add(V(-5,9,6))
 quaffle.rotation.x=shot?.d&&!title?.41+(phase==='shot'?elapsed:elapsed+shot.d)*7:.41
 extras(title,tracking);magic(game,t,!title);depthOfField(title);renderer.render(scene,cam)
}
$('prev').onclick=()=>pilot(selection-1);$('next').onclick=()=>pilot(selection+1);$('play').onclick=()=>start()
$('how').onclick=()=>guide(menu);$('pause').onclick=pause;$('sound').onclick=()=>{fx=!fx;sound.setEnabled(fx);saveMix();if(fx)sound.play('select')}
for(const type of ['bolt','ward']){
 const btn=$(type)
 btn.onpointerdown=e=>{if(state==='playing')game.cast(type)}
 btn.onclick=e=>{if(e.detail===0&&state==='playing')game.cast(type)}
}
$('pass').onpointerdown=()=>{if(state==='playing')game.pass(controls().x)}
$('shoot').onpointerdown=()=>{if(state==='playing')game.act()}
for(const [id,code] of [['rise','KeyE'],['sink','KeyC'],['boost','ShiftLeft']]){
 const btn=$(id)
 btn.onpointerdown=e=>{
  if(state!=='playing')return
  e.preventDefault();btn.setPointerCapture(e.pointerId);fingers.set(e.pointerId,code)
 }
 btn.onpointerup=btn.onpointercancel=btn.onlostpointercapture=e=>fingers.delete(e.pointerId)
}
function stick(e){
 if(e.pointerId!==pad.id)return
 let x=e.clientX-pad.ox,y=e.clientY-pad.oy,d=max(hypot(x,y),main.clientWidth*.041)
 pad.x=x/d;pad.y=y/d;$('knob').style.transform='translate('+pad.x*80+'%,'+pad.y*80+'%)'
}
main.addEventListener('pointerdown',e=>{
 unlock();if(!$('mixer').hidden&&!e.target.closest('#tools,#mixer')){toggleMixer();return}
 if(state!=='playing'||e.target.closest('button,#mixer'))return
 if(e.pointerType==='mouse'){
  pointer.id=e.pointerId;pointer.x=e.clientX;main.setPointerCapture(e.pointerId);return
 }
 if(!touch||pad.id!==null)return
 const r=main.getBoundingClientRect();if(e.clientX>r.left+r.width*.58)return
 const joy=$('joystick').getBoundingClientRect()
 const onPad=hypot(e.clientX-joy.left-joy.width/2,e.clientY-joy.top-joy.height/2)<joy.width*.58
 main.setPointerCapture(e.pointerId);pad.id=e.pointerId
 pad.ox=onPad?joy.left+joy.width/2:e.clientX;pad.oy=onPad?joy.top+joy.height/2:e.clientY
 stick(e)
})
main.onpointermove=e=>{
 if(e.pointerId===pointer.id){
  game.drag((e.clientX-pointer.x)*PI*1.8/main.clientWidth)
  pointer.x=e.clientX
 }else stick(e)
}
main.onpointerup=main.onpointercancel=main.onlostpointercapture=e=>{if(e.pointerId===pad.id)resetStick();if(e.pointerId===pointer.id)pointer.id=null}
window.onkeydown=e=>{
 const k=e.code
 if(k==='KeyM'&&!e.metaKey&&!e.ctrlKey&&!e.repeat){unlock();$('sound').click();return}
 if(!$('mixer').hidden){if(k==='Escape'||k==='KeyP')toggleMixer();return}
 if(e.metaKey||e.ctrlKey||e.altKey||!(/^(Arrow\w+|ShiftLeft|ShiftRight|Space|Enter|Escape|Key[WASDQPCEFG])$/.test(k)))return
 e.preventDefault();if(e.repeat)return;unlock()
 if(state==='overlay'){if(['Escape','Enter','Space','KeyP'].includes(k))$('actions').firstChild.click();return}
 if(state==='menu'){if(k==='Space'||k==='Enter')start();if(k==='ArrowLeft')pilot(selection-1);if(k==='ArrowRight')pilot(selection+1);return}
 pressed.add(k)
 if(k==='KeyS'||k==='ArrowDown')game.aboutFace()
 if(k==='KeyF')game.cast('bolt')
 if(k==='KeyG')game.cast('ward')
 if(k==='Escape'||k==='KeyP')pause();if(k==='KeyQ')game.pass(controls().x);if(k==='Space')game.act()
}
window.onkeyup=e=>pressed.delete(e.code);window.onblur=pause;document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
let prev=performance.now()
function loop(now){
 const dt=clamp((now-prev)/1000,0,.12);prev=now
 if(state==='menu'||state==='playing'){
  t+=dt
  if(state==='playing')game.advance(dt,controls())
  renderWorld(dt)
  if(state==='playing'&&game.done)finish()
 }
 audioFrame(dt)
 requestAnimationFrame(loop)
}
menu();renderWorld(.01);requestAnimationFrame(loop)
