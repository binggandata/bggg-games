// Acoustic gearing only. Racing physics and recorded lap times are independent of audio.
const ratios=[23,34,45,55,66,83]
const idle=1480
export class Powertrain {
  constructor(){
    this.rpm=idle
    this.gear=1
    this.shift=0
    this.load=0
    this.lift=false
  }
  advance(race,input,countdown,dt){
    const {p,bike}=race
    this.changed=0
    const throttle=!p.out&&!input.brake&&(input.gas||p.nitro)
    const load=p.out||input.brake?0:throttle?1:p.v<bike.top*.80?.57:.18
    this.lift=this.load>.74&&load<.35&&p.v>25&&!bike.electric
    this.load+=(load-this.load)*(1-Math.exp(-dt*13))
    this.shift=Math.max(0,this.shift-dt)
    if(bike.electric){this.rpm=0;return}
    if(p.out){this.gear=1;this.shift=0}
    if(!countdown&&!this.shift&&!p.out){
      const ratio=p.v/(bike.top/71)
      if(this.gear<6&&ratio>ratios[this.gear-1])this.changed=1
      else if(this.gear>1&&ratio<ratios[this.gear-2]*.83)this.changed=-1
      if(this.changed){this.shift=.145;this.gear+=this.changed}
    }
    const fraction=Math.min(1.12,p.v*71/bike.top/ratios[this.gear-1])
    let target=idle+fraction*10050+this.load*530
    if(countdown){
      const blip=Math.exp(-((countdown-2.21)**2)/.091)+.72*Math.exp(-((countdown-1.36)**2)/.067)
      target=idle+this.load*(420+blip*2890+Math.max(0,.88-countdown)*3640)
    }
    if(p.out)target=idle
    this.rpm+=(target-this.rpm)*(1-Math.exp(-dt*(this.shift?27:12)))
  }
}
