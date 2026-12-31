import {Vector3} from 'three'
import lines from './lines.json'
import {portraits} from './portraits.js'
import {dist} from './data.js'
import {identifyDistance} from './visibility.js'

const byName=new Map(lines.map((row,i)=>[row.name,i]))
const clips=__SPEECH__
const node=id=>document.getElementById(id)
const screen=new Vector3(),direction=new Vector3()

// A radar ping or a scan through a wall does not count as meeting a guard.
function inSight(g,u){
  if(dist(g.p,u)>identifyDistance)return false
  direction.set(u.x,1.37,u.z)
  screen.copy(direction).project(g.cam)
  if(screen.z>1||screen.z< -1||Math.abs(screen.x)>.94||Math.abs(screen.y)>.94)return false
  direction.sub(g.cam.position)
  const d=direction.length()
  return g.phys.ray(g.cam.position,direction.normalize(),d)>=d-.03
}

export function createRadio(){
  const banner=node('radio'),lastWords=node('lastWords')
  const spoken=new Set()
  let player,read=0,muted=false,enabled=true,current=null,until=0,nextLook=0,nextCall=0,speaker=null
  const has=(i,kind)=>!!clips[i+'-'+kind]
  function stop(){
    if(!speaker)return
    const active=speaker
    speaker=null
    active.cancel()
  }
  function preview(i,kind,finish){
    stop()
    if(!has(i,kind)||muted)return false
    const audio=new Audio(clips[i+'-'+kind])
    speaker={audio,cancel(){
      audio.onended=audio.onerror=null
      audio.pause()
      finish?.()
    }}
    audio.volume=.94
    function done(){if(speaker?.audio===audio)stop()}
    audio.onended=audio.onerror=done
    audio.play().catch(done)
    return true
  }
  function reset(g){
    stop()
    player=g.p
    banner.hidden=lastWords.hidden=true
    spoken.clear();read=0
    current=null;until=nextLook=nextCall=0
  }
  function say(g,u,kind){
    const i=byName.get(u.name),text=lines[i][kind],friendly=u===g.p||u.ally||u.hacked
    const end=u===g.p&&kind==='death'&&(!g.coopRoster||g.result==='lose')
    stop()
    if(enabled&&!muted&&has(i,kind)){
      const key=i+'-'+kind
      const cancel=g.gear.playLine(key,clips[key],()=>{speaker=null})
      if(cancel)speaker={cancel}
    }
    current={u,kind}
    until=g.t+Math.max(2.65,.9+text.length*.185)
    nextCall=until+1.15
    if(kind==='greet')spoken.add(u)
    if(end){
      banner.hidden=true
      lastWords.hidden=false
      lastWords.textContent=u.name+'　「'+text+'」'
      return
    }
    banner.dataset.voiced=String(has(i,kind)&&enabled&&!muted)
    banner.dataset.kind=kind
    banner.dataset.side=friendly?'ally':'foe'
    node('talkPic').src=portraits[u.name].src
    node('talkName').textContent=u.name
    node('talkTag').textContent=kind==='death'?'阵亡':u===g.p?'出击':friendly?'队友':'遭遇'
    node('talkLine').textContent=text
    banner.hidden=false
  }
  function update(g){
    if(player!==g.p)reset(g)
    if(g.result==='lose'){
      if(lastWords.hidden)say(g,g.p,'death')
      return
    }
    if(g.result){stop();banner.hidden=true;return}
    if(current&&g.t>=until&&(!speaker||g.t>until+2)){stop();banner.hidden=true;current=null}
    // The HUD feed holds four rows. The complete per-round event list also
    // covers simultaneous eliminations from blasts, split damage and burns.
    while(read<g.eliminations.length&&current?.kind!=='death'){
      const u=g.eliminations[read++]
      if((u!==g.p||g.coopRoster)&&!u.disconnected&&byName.has(u.name)){say(g,u,'death');return}
    }
    if(!g.p.hp||g.staging||g.p.glitched||g.active(2)||g.amnesiaUntil>g.t||current||g.t<nextLook||g.t<nextCall)return
    nextLook=g.t+.14
    const visible=g.bots.filter(u=>u.hp&&!u.boss&&!u.hacked&&inSight(g,u))
    if(!visible.length)return
    let who=visible.filter(u=>!u.security&&!u.stun&&!u.glitched&&!u.training&&!spoken.has(u))
      .sort((a,b)=>dist(g.p,a)-dist(g.p,b))[0]
    // The player's team only banters while an opponent is in view.
    if(!who){
      who=g.team.find(u=>u.hp&&!u.glitched&&!u.training&&!spoken.has(u)&&
        (u===g.p||dist(g.p,u)<15&&u.visible&&u.target?.hp))
    }
    if(who)say(g,who,'greet')
  }
  function pause(){
    stop();current=null;banner.hidden=true
  }
  function mute(value){muted=value;if(muted)stop()}
  const toggle=node('toggleVoices')
  toggle.onclick=()=>{
    enabled=!enabled
    toggle.setAttribute('aria-pressed',String(enabled))
    toggle.textContent=enabled?'角色语音 · 开':'角色语音 · 关'
    if(!enabled)stop()
  }
  return {has,update,preview,mute,stop,pause}
}
