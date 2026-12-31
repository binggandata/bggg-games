// Stage music uses the same audio context as speech. Only the current loop
// is kept decoded. The sequence number guards asynchronous scene changes.
let desired='',track=null,request=0,loadingTrack='',level=.32
function retireTrack(seconds){
 if(!track)return
 const {bus,source,gain}=track
 const t=bus.currentTime
 gain.gain.cancelScheduledValues(t)
 gain.gain.setTargetAtTime(0,t,seconds/5)
 source.stop(t+seconds)
 track=null
}
function volume(){
 if(!track)return
 const {bus,gain}=track
 const duck=actor||Date.now()<duckUntil
 gain.gain.setTargetAtTime(document.hidden?0:level*(duck?.26:1),bus.currentTime,duck?.05:.32)
}
export function music(scene,amount=.32){
 level=amount
 desired=scene
 if(!scene||document.hidden||!ctx||ctx.state==='closed'){
  request++;loadingTrack='';retireTrack(.25);return
 }
 if(typeof SCORE==='undefined'||!SCORE[scene])return
 if(track?.scene===scene){volume();return}
 if(loadingTrack===scene)return
 const bus=ctx,seq=++request
 loadingTrack=scene
 retireTrack(.7)
 const data=Uint8Array.from(atob(SCORE[scene]),c=>c.charCodeAt(0))
 bus.decodeAudioData(data.buffer).then(buffer=>{
  if(ctx!==bus||seq!==request||document.hidden)return
  const source=bus.createBufferSource(),gain=bus.createGain()
  gain.gain.value=0
  source.loop=true;source.buffer=buffer
  source.connect(gain).connect(bus.destination)
  track={scene,source,bus,gain};source.start()
  loadingTrack=''
  volume()
 }).catch(()=>{if(seq===request)loadingTrack=''})
}
document.addEventListener('visibilitychange',()=>{
 if(!document.hidden&&desired&&ctx?.state==='suspended')ctx.resume().catch(()=>{})
 music(desired,level)
})
let ctx,bank,loading,duckUntil=0,lastIntro=-1,introAt=0
const clips={
 pick:[.13,.36,.44],start:[2.12,1.36,.58],play:[.135,.4,.67],hit:[4.06,.91,.65],
 defend:[6.04,1,.44],heal:[8.02,1.67,.66],scan:[9.80,1.72,.34],
 magic:[12.33,1.58,.56],win:[13.97,1.98,.68],lose:[16.01,1.95,.72],warn:[4.06,.55,.34]
}
export async function cue(type='pick',rate=1){
 try{
  if(!window.AudioContext)return
  ctx||=new AudioContext()
  const bus=ctx
  if(bus.state==='suspended')await bus.resume()
  if(bus!==ctx)return
  loading||=bus.decodeAudioData(Uint8Array.from(atob(SOUND),c=>c.charCodeAt(0)).buffer)
  const decoded=await loading
  if(bus!==ctx)return
  bank=decoded
  const [offset,length,vol]=clips[type]||clips.play
  const t=ctx.currentTime,s=ctx.createBufferSource(),g=ctx.createGain()
  s.buffer=bank;s.playbackRate.value=rate
  const level=vol*(actor||Date.now()<duckUntil ? .25 : .82)
  g.gain.setValueAtTime(0,t)
  g.gain.linearRampToValueAtTime(level,t+.012)
  g.gain.setValueAtTime(level,t+length*.74/rate)
  g.gain.exponentialRampToValueAtTime(.0001,t+length*.997/rate)
  s.connect(g).connect(ctx.destination)
  s.start(t,offset,length)
 }catch{}
}
export function mute(){music("");cut();if(ctx?.state==='running')ctx.close().catch(()=>{});ctx=null;bank=null;loading=null}

// One speaker at a time. Replacing a line also invalidates a pending MP3 decode.
let actor=null,token=0,busy=0,subTimer
const cache=new Map()
function clearCaption(){
 document.querySelector('#caption').classList.remove('on')
 document.querySelectorAll('.listening').forEach(el=>el.classList.remove('listening'))
}
export function cut(){
 token++
 if(actor){
  const {s,g}=actor
  try{g.gain.setTargetAtTime(0,ctx.currentTime,.015);s.stop(ctx.currentTime+.06)}catch{}
  actor=null
 }
 lastIntro=-1;duckUntil=0;busy=0;clearTimeout(subTimer);clearCaption();volume()
}
export function unlock(){
 try{
  if(!window.AudioContext)return
  ctx||=new AudioContext()
  if(ctx.state==='suspended')ctx.resume().catch(()=>{})
 }catch{}
}
export async function say(p,kind,enabled,preview=false,force=false){
 const key=p.id+'-'+kind,text=LINES[key]
 if(!text||(!force&&!preview&&busy>Date.now()))return
 // A roster preview, confirming the pick and starting a match may happen back to back.
 if(kind==='enter'&&!preview&&lastIntro===p.id&&Date.now()-introAt<5500)return
 cut()
 if(kind==='enter'){lastIntro=p.id;introAt=Date.now()}
 const current=token
 const caption=document.querySelector('#caption')
 if(!preview){
  const who=document.createElement('b')
  who.textContent=p.name
  who.style.color=p.color
  caption.replaceChildren(who,document.createTextNode(text))
  caption.classList.add('on')
 }else document.querySelector('[data-line="'+key+'"]')?.classList.add('listening')
 busy=Date.now()+2200
 subTimer=setTimeout(clearCaption,2600)
 if(!enabled||!VOICES[key]||document.hidden)return
 duckUntil=Date.now()+500;volume()
 try{
  unlock()
  if(!ctx)return
  const bus=ctx
  if(!cache.has(key))cache.set(key,bus.decodeAudioData(Uint8Array.from(atob(VOICES[key]),c=>c.charCodeAt(0)).buffer))
  const sound=await cache.get(key)
  if(current!==token||bus!==ctx)return
  const s=bus.createBufferSource(),g=bus.createGain()
  s.buffer=sound
  g.gain.value=.94
  s.connect(g).connect(bus.destination)
  actor={s,g};volume()
  busy=Date.now()+1000*sound.duration
  clearTimeout(subTimer)
  subTimer=setTimeout(clearCaption,Math.max(2100,1000*sound.duration+180))
  s.onended=()=>{if(current===token){actor=null;busy=0;volume()}}
  s.start()
 }catch{cache.delete(key);duckUntil=0;volume()}
}
