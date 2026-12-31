import air from '../assets/audio/air.wav'
import brake from '../assets/audio/brake.wav'
import chain from '../assets/audio/chain.wav'
import clack from '../assets/audio/clack.wav'
import crush from '../assets/audio/crush.wav'
import electric from '../assets/audio/electric.wav'
import grind from '../assets/audio/grind.wav'
import high from '../assets/audio/high.wav'
import idle from '../assets/audio/idle.wav'
import kick from '../assets/audio/kick.wav'
import latch from '../assets/audio/latch.wav'
import link from '../assets/audio/link.wav'
import low from '../assets/audio/low.wav'
import mid from '../assets/audio/mid.wav'
import pass from '../assets/audio/pass.wav'
import road from '../assets/audio/road.wav'
import rush from '../assets/audio/rush.wav'
import siren from '../assets/audio/siren.wav'
import thud from '../assets/audio/thud.wav'

// Mono PCM16, bundled into the app so local file URLs need no fetch or codec.
const files={air,brake,chain,clack,crush,electric,grind,high,idle,kick,latch,link,low,mid,pass,road,rush,siren,thud}
export function samples(ctx){
  const buffers={}
  for(const [name,bytes] of Object.entries(files)){
    const pcm=new DataView(bytes.buffer,bytes.byteOffset,bytes.length)
    const buf=ctx.createBuffer(1,pcm.getUint32(40,true)/2,pcm.getUint32(24,true))
    const signal=buf.getChannelData(0)
    for(let j=0;j<signal.length;j++)signal[j]=pcm.getInt16(44+j*2,true)/32768
    buffers[name]=buf
  }
  return buffers
}
