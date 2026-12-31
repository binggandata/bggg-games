// node demo.mjs [比赛实机.mp4] [replay.json]
// WIDTH=1920 node demo.mjs for 1080p. All inputs are timestamped KeyboardEvent.code
// transitions from the replay file. The game and its audio graph are never edited.
import {chromium} from 'playwright-core'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,readFileSync,writeFileSync,rmSync,copyFileSync} from 'node:fs'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'

const movie=process.argv[2]||fileURLToPath(new URL('比赛实机.mp4',import.meta.url))
const replayFile=process.argv[3]||new URL('replay.json',import.meta.url)
const {duration,keys}=JSON.parse(readFileSync(replayFile,'utf8'))
const fps=30,width=Number(process.env.WIDTH||1280),height=width*9/16,rate=48000
if(!Number.isFinite(duration)||duration<10||duration>45)throw Error('duration must be 10–45 seconds')
if(!Number.isInteger(width)||width<320||height%2)throw Error('Use 1280 or 1920 for WIDTH, or any multiple of 32 ≥ 320')
if(!Array.isArray(keys))throw Error('keys must be an array')
keys.forEach((entry,i)=>{
 if(!Array.isArray(entry)||entry.length!==3)throw Error('Invalid keys['+i+']')
 const [at,code,down]=entry
 if(!Number.isFinite(at)||at<0||at>duration||typeof code!=='string'||!code||typeof down!=='boolean')throw Error('Invalid keys['+i+']')
})
keys.sort((a,b)=>a[0]-b[0])
const frames=Math.round(duration*fps),seconds=frames/fps,samples=frames*(rate/fps)
const dir=mkdtempSync('/tmp/flying-cup-')
let enc,chrome,exit=1
try {
 chrome=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader','--autoplay-policy=no-user-gesture-required']})
 const tab=await chrome.newPage({viewport:{width,height}})
 let error
 tab.on('pageerror',e=>{error=e})
 const cdp=await tab.context().newCDPSession(tab)
 await tab.addInitScript(({fps,rate,keys,samples})=>{
   let queue=[],clock=0,cursor=0
   performance.now=()=>1000*clock
   window.requestAnimationFrame=fn=>queue.push(fn)
   window.AudioContext=class extends OfflineAudioContext {
     constructor(){
       super(2,samples,rate)
       window.mix=this
       window.loaded=[]
     }
     get currentTime(){return clock}
     resume(){return Promise.resolve()}
     decodeAudioData(...args){
       const task=super.decodeAudioData(...args)
       window.loaded.push(task)
       return task
     }
   }
   window.nextFrame=i=>{
     clock=i/fps
     // Apply each key exactly once, before the first frame at/after its timestamp.
     while(cursor<keys.length&&keys[cursor][0]<=clock+1e-9){
       const [,code,down]=keys[cursor++]
       window.dispatchEvent(new KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}))
     }
     const tasks=queue;queue=[]
     for(const fn of tasks)fn(clock*1000)
     return cursor
   }
   window.audioBytes=async()=>{
     const buf=await window.mix.startRendering()
     const left=buf.getChannelData(0),right=buf.getChannelData(1),interleaved=new Float32Array(samples*2)
     for(let j=0;j<samples;j++){interleaved[2*j]=left[j];interleaved[2*j+1]=right[j]}
     const data=new Uint8Array(interleaved.buffer),str=[]
     for(let j=0;j<data.length;j+=16384)str.push(String.fromCharCode(...data.subarray(j,j+16384)))
     return btoa(str.join(''))
   }
 },{fps,rate,keys,samples})
 await cdp.send('Emulation.setDeviceMetricsOverride',{width,height,screenWidth:width,screenHeight:height,deviceScaleFactor:1,mobile:false,dontSetVisibleSize:false})
 await tab.goto(new URL('index.html',import.meta.url).href)
 if(error)throw error
 // Unlock the sound graph on an empty surface without synthesizing extra game keys.
 await tab.evaluate(async()=>{
   document.querySelector('main').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true}))
   if(!window.mix)throw Error('Game audio was not initialized')
   await Promise.all(window.loaded)
   await document.fonts.ready
 })
 enc=spawn('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),'-vcodec','mjpeg','-i','pipe:0','-vf','scale=in_range=full:out_range=tv:in_color_matrix=bt601:out_color_matrix=bt709,format=yuv420p','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709','-c:v','libx264','-preset','fast','-crf','18',dir+'/video.mp4'],{stdio:['pipe','ignore','inherit']})
 const closed=new Promise(resolve=>{
   enc.on('error',e=>{error=e;resolve(-1)})
   enc.stdin.on('error',e=>{error=e})
   enc.once('close',code=>resolve(code))
 })
 const start=Date.now()
 for(let i=0;i<frames;i++){
   if(error)throw error
   const count=await tab.evaluate(j=>window.nextFrame(j),i)
   if(i%(fps*3)===0)console.log((i/fps).toFixed(2)+' s',count+'/'+keys.length+' keys',Math.round((Date.now()-start)/1000)+'s elapsed')
   const {data}=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:95,fromSurface:true,optimizeForSpeed:true})
   if(error)throw error
   if(!enc.stdin.write(Buffer.from(data,'base64')))await once(enc.stdin,'drain')
 }
 if(error)throw error
 enc.stdin.end()
 const sound=await tab.evaluate(()=>window.audioBytes())
 writeFileSync(dir+'/audio.pcm',Buffer.from(sound,'base64'))
 if(await closed!==0)throw Error('Video encode failed')
 execFileSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-i',dir+'/video.mp4','-f','f32le','-ar',String(rate),'-ac','2','-i',dir+'/audio.pcm','-c:v','copy','-c:a','aac','-b:a','224k','-af','afade=t=out:st='+(seconds-.6)+':d=0.6','-movflags','+faststart',dir+'/demo.mp4'])
 const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries','stream=codec_type,duration,nb_frames,width,height,sample_rate','-of','json',dir+'/demo.mp4']))
 const video=probe.streams.find(s=>s.codec_type==='video'),audio=probe.streams.find(s=>s.codec_type==='audio')
 if(video?.width!==width||video.height!==height||+video.nb_frames!==frames||+audio?.sample_rate!==rate||[video,audio].some(s=>!(Math.abs(+s.duration-seconds)<=1/fps)))throw Error('Unexpected media stream data: '+JSON.stringify(probe))
 copyFileSync(dir+'/demo.mp4',movie)
 exit=0
 console.log(movie,width+'×'+height,seconds.toFixed(3)+' s',frames+' frames',audio.sample_rate+' Hz')
} catch(e){
 console.error(e)
} finally {
 if(enc?.exitCode===null)enc.kill('SIGKILL')
 rmSync(dir,{recursive:true,force:true})
 // Some Chromium builds lose the final close acknowledgement. After mux, probe,
 // file copy and cleanup there are no pending writes, even if Playwright stalls.
 const shutdown=setTimeout(()=>process.exit(exit),2500)
 try{await chrome?.close()}catch(e){console.error(e.message)}
 clearTimeout(shutdown)
 process.exit(exit)
}
