import lines from './lines.json'
import {signatures} from './signature.js'
import * as T from 'three'
import {agents,factions,clamp} from './data.js'
import {portraits} from './portraits.js'
import {createBot} from './machines.js'

const $=name=>document.getElementById(name)
function element(tag,cls,text){
  const node=document.createElement(tag)
  if(cls)node.className=cls
  if(text)node.textContent=text
  return node
}

function ability(key,name,desc){
  const row=element('span','ability')
  row.append(element('kbd',null,key),element('b',null,name),element('span',null,desc))
  return row
}

// One active audition at a time. Dismissing or changing the character
// stops playback even while the audio system is still decoding a clip.
function createQuotes(radio){
  const box=element('div','quotes')
  const details=element('details','origins')
  const summary=element('summary')
  summary.append(element('span',null,'角色台词 · 戏仿创作'),element('span','sourceAction','看梗源'))
  const story=element('div','story')
  details.append(summary,story)
  details.ontoggle=()=>summary.lastChild.textContent=details.open?'收起梗源':'看梗源'
  box.append(details)
  $('kit').after(box)
  const clips=[]
  let active=null,notice=null
  function stop(){
    if(notice){
      clearTimeout(notice.timer)
      notice.state.textContent='试听'
      notice=null
    }
    if(active){
      active.finish()
      radio.stop()
    }
  }
  for(const [kind,name] of [['greet','见面'],['death','阵亡']]){
    const button=element('button','quote')
    const line=element('span','line'),state=element('span','listen')
    state.setAttribute('aria-live','polite')
    button.type='button'
    button.dataset.quote=kind
    button.append(element('span','cue',name),line,state)
    box.append(button)
    clips.push({kind,button,line,state})
  }
  function select(i){
    stop()
    const data=lines[i]
    details.open=false
    story.replaceChildren(element('div',null,data.idea))
    for(const [title,href] of [[data.source,data.url],[data.source2,data.url2]]){
      if(!href)continue
      const link=element('a',null,title+' ↗')
      link.href=href;link.target='_blank';link.rel='noopener noreferrer'
      story.append(link)
    }
    for(const {kind,button,line,state} of clips){
      const ready=radio?.has(i,kind)
      line.textContent=data[kind]
      button.disabled=!ready
      button.setAttribute('aria-pressed','false')
      state.textContent=ready?'试听':'字幕'
      button.onclick=()=>{
        const same=active?.button===button
        stop()
        if(same)return
        const clip={button,finish(){
          if(active!==clip)return
          button.setAttribute('aria-pressed','false')
          state.textContent='试听'
          active=null
        }}
        active=clip
        button.setAttribute('aria-pressed','true')
        state.textContent='停止'
        if(!radio.preview(i,kind,clip.finish)){
          clip.finish()
          state.textContent='已静音'
          notice={state,timer:setTimeout(()=>{state.textContent='试听';notice=null},1600)}
        }
      }
    }
  }
  return {select,stop}
}

export function gallery(getId,choose,radio){
  const dialog=$('gallery'),canvas=$('model')
  const quotes=createQuotes(radio)
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(32,1,.04,9)
  scene.add(new T.HemisphereLight(0xfff9f1,0xdfedff,1.86))
  for(const [x,y,z,brightness] of [[-4,5,4,1.67],[4,3,-5,2.26]]){
    const key=new T.DirectionalLight(z>0?0xfffbf7:0x7cd4ff,brightness)
    key.position.set(x,y,z);scene.add(key)
  }
  const list=[...agents.map(a=>a.name),...factions],models=new Map()
  let renderer,model,current,yaw,zoom,drag=null,id=0
  function tick(t){
    if(!dialog.open)return
    const w=canvas.clientWidth,h=canvas.clientHeight
    if(!w||!h)return
    const ratio=Math.min(2,devicePixelRatio||1)
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio)){
      renderer.setPixelRatio(ratio);renderer.setSize(w,h,false)
      camera.aspect=w/h;camera.updateProjectionMatrix()
    }
    const focus=1.03+.49*zoom
    camera.position.set(0,focus+.12,(3.95-zoom*1.85)*Math.max(1,.59/camera.aspect))
    camera.lookAt(0,focus,0)
    model.root.rotation.y=yaw
    model.update(t*.001)
    renderer.render(scene,camera)
    id=requestAnimationFrame(tick)
  }
  function show(i){
    if(!renderer)renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
    if(!dialog.open)dialog.showModal()
    if(model)scene.remove(model.root)
    quotes.select(i)
    current=i;yaw=-.31;zoom=.71
    const name=list[i],agent=agents[i]
    if(!models.has(i))models.set(i,createBot('guard',name))
    model=models.get(i);scene.add(model.root)
    for(const [j,b] of [...dialog.querySelectorAll('.pic')].entries()){
      b.classList.toggle('on',j===i)
      b.setAttribute('aria-pressed',String(j===i))
    }
    $('actor').textContent=name+(i===0?'  ·  大肥鲸鱼娘':'')
    $('side').textContent=agent?'我方  /  昇腾 950DT':'敌方  /  算力金库'
    $('side').style.color=agent?'#69e8fb':'#ff8e73'
    if(agent){
      const extra=signatures[i]
      $('kit').replaceChildren(ability('F',agent.skill,agent.desc),ability('C',extra.name,extra.desc))
    }else $('kit').textContent='守卫英伟达总部的 AI 特工。红色臂灯标识敌方阵营。'
    $('bio').scrollTop=0
    $('choose').textContent=agent?'选择 '+name:'返回选角'
    cancelAnimationFrame(id);tick(performance.now())
  }
  list.forEach((name,i)=>{
    const b=document.createElement('button')
    b.className='pic';b.title=name;b.setAttribute('aria-label',name)
    b.append(portraits[name].cloneNode())
    b.onclick=()=>show(i);$(i<10?'friends':'foes').append(b)
    if(i>=10)$('rivals').children[i-10].onclick=()=>show(i)
  })
  $('inspect').onclick=()=>show(getId())
  $('choose').onclick=()=>{
    if(current<10)choose(current)
    dialog.close()
  }
  $('dismiss').onclick=()=>dialog.close()
  dialog.onclose=()=>{
    quotes.stop()
    cancelAnimationFrame(id)
  }
  dialog.onkeydown=e=>{
    if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
      e.preventDefault()
      show((current+(e.code==='ArrowLeft'?19:1))%20)
    }
  }
  canvas.onpointerdown=e=>{canvas.setPointerCapture(e.pointerId);drag=e.clientX}
  canvas.onpointermove=e=>{if(drag!==null){yaw+=(e.clientX-drag)*.014;drag=e.clientX}}
  canvas.onlostpointercapture=()=>drag=null
  canvas.onwheel=e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.0017)}
}
