// Pocket percussion and water Foley. Render short mono samples on this device,
// then play the samples with the audio clock, independent of the simulation RNG.
let muted=false,musicOn=true;
const islandAudio=(()=>{
  const RATE=32000, TAU=Math.PI*2;
  let ctx,main,band,fx,room,notes,scheduled=0,step=0,playing=false;
  let seed=8239451,wasMuted=false;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pitch=midi=>2**((midi-60)/12);
  const last=new Map();
  const voices=new Set();

  // The narrow resonances of blocks and the brief upward pitch of a water drop
  // are generated separately from the broadband spray.
  function sample(length,score){
    const count=Math.ceil(length*RATE);
    const buffer=ctx.createBuffer(1,count,RATE),pcm=buffer.getChannelData(0);
    function resonator(at,hz,duration,amp,end=hz,rise=.0015,bend=1){
      let phase=0,freq=hz;
      const a=Math.floor(at*RATE),n=Math.floor(duration*RATE);
      const stop=Math.min(n,count-a),fall=Math.exp(-6/n),pull=Math.exp(-bend/n);
      let decay=1;
      for(let i=0;i<stop;i++){
        phase+=TAU*freq/RATE;
        freq=end+(freq-end)*pull;
        pcm[a+i]+=Math.sin(phase)*decay*amp*Math.min(1,i/(RATE*rise));
        decay*=fall;
      }
    }
    function hiss(at,hz,q,duration,amp,attack=.002){
      const t=TAU*hz/RATE,b=Math.sin(t)/(2*q);
      const k=b/(1+b),u=2*Math.cos(t)/(1+b),v=(1-b)/(1+b);
      const a=Math.floor(at*RATE),n=Math.floor(duration*RATE),stop=Math.min(n,count-a);
      let x0=0,x1=0,y0=0,y1=0,g=1;
      const fall=Math.exp(-5/n);
      for(let i=0;i<stop;i++){
        const x=random()*2-1, y=k*(x-x1)+u*y0-v*y1;
        pcm[a+i]+=amp*y*g*Math.min(1,i/(RATE*attack));
        x1=x0;x0=x;y1=y0;y0=y;g*=fall;
      }
    }
    function drops(at,n,duration,hz,amp){
      for(let i=0;i<n;i++){
        const d=random()**1.7;
        const f=hz*(.65+random()**2*3.5);
        resonator(at+d*duration,f,.024+random()*.075,amp*(1-d*.8)*(.3+.7*random()),f*1.55,.00065,4);
      }
    }
    function pluck(time,key,level=1,d=.52){
      const f=261.626*pitch(key);
      resonator(time,f,d,level);
      resonator(time,f*2.01,d*.43,.25*level);
      resonator(time,f*4.08,d*.3,.1*level);
      hiss(time,.97*f,1,.026,.47*level,.001);
    }
    score(resonator,hiss,drops,pluck);
    let peak=.001;
    for(const x of pcm)peak=Math.max(peak,Math.abs(x));
    for(let i=0;i<count;i++)pcm[i]*=Math.min(1,(count-i)/160)/peak;
    return buffer
  }

  function library(){
    const melody=(keys,dt)=>sample(dt*keys.length+.7,(_r,_n,_d,p)=>{
      keys.forEach((k,i)=>{
        const end=i===keys.length-1;
        p(i*dt,k,end?1:.85,end?.72:.36);
        if(end){p(i*dt+.01,k-12,.35,.7);p(i*dt+.03,k-5,.2,.52)}
      })
    });
    return {
      click:sample(.09,(r,h)=>{
        r(0,1120,.048,.9,855);r(0,1890,.032,.32);h(0,2020,.8,.022,.6)
      }),
      place:sample(.29,(r,h,d)=>{
        h(0,440,.65,.19,.75);r(.006,126,.2,.7,68,.002,6);
        r(.018,260,.156,1,630,.003,4);r(.04,650,.09,.22,1160,.001,6);
        d(.015,9,.09,720,.14)
      }),
      fuse:sample(.15,(r,h)=>{
        h(0,4800,.73,.105,.58);r(.002,1060,.103,.56,1190,.001,3);
        r(.002,2070,.055,.23);r(.012,490,.095,.22)
      }),
      explode:sample(1.04,(r,h,d)=>{
        // Pressure front, reflected thump, foam and individual drops.
        h(.001,2300,.45,.13,.77,.0004);h(0,260,.62,.62,2.35,.002);
        r(.003,168,.43,.94,43,.002,16);r(.035,81,.59,.42,42,.007,5);
        h(.024,870,.48,.57,1.38,.018);h(.065,3470,.4,.71,.89,.042);
        h(.102,440,.88,.51,1.05,.044);h(.164,4600,.67,.71,.38,.03);
        d(.032,79,.59,460,.19);d(.117,46,.62,930,.11);
        for(let i=0;i<10;i++)h(.14+.46*random(),1800+3200*random(),1,.08+random()*.1,.15,.008)
      }),
      wood:sample(.51,(r,h)=>{
        for(let i=0;i<12;i++){
          const t=.37*(i/12)**1.55,f=370+random()*1100,a=1-i*.071;
          h(t,2150+random()*3400,.74,.068,.83*a,.00025);
          r(t,f,.085,.4*a,f*.82,.00045);r(t,f*1.95,.041,.25*a)
        }
        r(.006,244,.145,.55,127)
      }),
      kick:sample(.25,(r,h)=>{
        h(0,1280,.66,.16,.85,.016);h(.024,490,.46,.1,1.2);
        r(.026,210,.155,.96,78,.001,8);r(.024,690,.063,.22,370)
      }),
      trap:sample(.52,(r,h,d)=>{
        h(.002,540,.74,.39,.94);d(.014,24,.29,345,.24);
        [530,382,244,141].forEach((v,i)=>r(i*.078,v,.2,.78,1.49*v,.004,5))
      }),
      pop:sample(.29,(r,h,d)=>{
        h(0,2180,.49,.145,1.4,.0003);r(.002,780,.071,.86,98,.0004,8);
        r(.008,220,.144,.68,122,.001,8);d(.024,17,.15,910,.17)
      }),
      hurt:sample(.42,(r,h)=>{
        h(.001,353,.51,.21,1.5);r(.004,278,.23,.86,103,.003,5);
        r(.084,195,.27,.74,59,.004,6);r(.096,391,.24,.35,124,.004,6)
      }),
      rescue:sample(.83,(r,h,d,p)=>{
        d(0,22,.2,650,.14);h(0,3750,.7,.28,.24);
        [66,71,78,83].forEach((v,i)=>p(.06*i,v,.76-i*.095,.57));
        r(.113,670,.37,.18,1340,.024,4)
      }),
      pickup:melody([76,81],.075),score:melody([66,71,74,78],.09),
      start:melody([62,66,69,76,74],.086),
      win:melody([66,69,74,78,76,78,81,86],.11),
      lose:melody([71,69,66,61,59],.158),
      mallet:sample(.84,(_r,_h,_d,p)=>p(0,60,1,.79)),
      guitar:sample(.54,(r,h)=>{
        for(let i=1;i<=7;i++)r(0,261.626*i,.5/(1+i*.12),1/i,261.46*i,.0017);
        h(0,2330,.43,.041,.5)
      }),
      bass:sample(.72,(r,h)=>{
        r(0,131,.66,1,130.81,.008);r(0,262,.45,.5);r(0,392,.36,.23);h(0,220,.57,.062,.6)
      }),
      drum:sample(.34,(r,h)=>{r(0,169,.318,1,55,.004,12);h(0,290,.7,.041,.54)}),
      rim:sample(.14,(r,h)=>{h(0,2500,.41,.089,1);r(0,760,.104,.75);r(0,1066,.077,.44)}),
      shaker:sample(.13,(_r,h)=>{h(0,7300,.62,.118,1,.009);h(.017,3900,.45,.094,.3)})
    }
  }

  function gain(destination,amount){
    const g=ctx.createGain();g.gain.value=amount;g.connect(destination);return g
  }
  function enable(){
    if(muted)return;
    try{
      if(!ctx){
        ctx=new (window.AudioContext||window.webkitAudioContext)({latencyHint:'interactive'});
        const limiter=ctx.createWaveShaper(),curve=new Float32Array(2049);
        for(let i=0;i<curve.length;i++)curve[i]=.93*Math.tanh((i/1024-1)*1.33);
        limiter.curve=curve;limiter.connect(ctx.destination);
        main=gain(limiter,.83);fx=gain(main,1);band=gain(main,0);
        const echo=ctx.createDelay(.5);echo.delayTime.value=.093;
        room=gain(echo,.088);echo.connect(main);
        notes=library();
      }
      if(ctx.state!=='running')ctx.resume()?.catch(()=>{})
    }catch{}
  }

  function fire(name,when,amount,rate=1,music=false){
    if(!notes?.[name])return;
    const src=ctx.createBufferSource();
    src.buffer=notes[name];src.playbackRate.value=rate;
    const g=gain(music?band:fx,amount);
    if(!music&&!['explode','wood','fuse'].includes(name))g.connect(room);
    src.connect(g);src.start(when);
    if(!music){voices.add(src);src.onended=()=>voices.delete(src)}
  }

  const levels={click:.14,place:.38,fuse:.19,explode:.76,wood:.31,kick:.47,trap:.42,
    pop:.42,hurt:.39,rescue:.38,pickup:.24,score:.32,start:.3,win:.35,lose:.31};
  function effect(name,id){
    if(muted||!notes||!Object.hasOwn(levels,name))return;
    const t=ctx.currentTime;
    const local=id>=0&&id<mode;
    const key=name+(local?'L':'R');
    const gap=t-(last.get(key)??-10);
    // A cascade can involve many bombs, but only one pressure front is audible.
    if(gap<(name==='explode'?.088:name==='fuse'?.095:.055))return;
    last.set(key,t);
    if(voices.size>22&&!local)return;
    const named=['win','lose','score','start','click','rescue'].includes(name);
    let rate=named?1:.96+random()*.08;
    if(name==='fuse')rate=gap<.46?1.22:1;
    if(['explode','hurt','trap','win','lose'].includes(name)){
      band.gain.cancelScheduledValues(t);
      band.gain.setTargetAtTime(.29,t,.008);
      band.gain.setTargetAtTime(playing?1:0,t+.23,.14);
    }
    fire(name,t,levels[name]*(local||named?1:(name==='explode'?.5:.4)),rate)
  }

  // Sixteen bars of syncopated island percussion, muted guitar and wooden keys.
  const harmony=[
    [38,62,66,69,71],[37,61,64,69,71],[35,59,62,66,69],[31,59,62,66,67],
    [30,57,62,66,69],[40,59,62,64,67],[33,57,62,64,69],[33,57,61,64,67]
  ];
  const tune=[
    [74,0,78,0,0,81,0,78],[76,0,73,0,69,0,71,73],
    [74,0,0,71,0,66,69,0],[0,67,0,71,74,0,0,0],
    [78,0,81,78,0,76,74,0],[76,0,71,0,67,0,69,71],
    [74,0,76,0,0,81,0,78],[76,0,0,73,69,0,0,0],
    [0,69,71,74,0,78,0,81],[0,76,0,73,0,71,0,69],
    [66,0,69,0,71,74,0,71],[67,0,0,74,0,71,0,74],
    [78,0,0,81,0,78,76,74],[0,76,0,71,67,0,0,71],
    [74,0,69,0,76,0,74,0],[73,0,69,71,73,0,0,0]
  ];
  function beat(at,k,rush){
    const beat=k%8,bar=Math.floor(k/8)%16,[root,...chord]=harmony[bar%8];
    const push=at+(beat%2?.013:0);
    if(beat===0||beat===4||rush&&beat===7)fire('drum',at,.133,1,true);
    if(beat===2||beat===6)fire('rim',at,.051,.99+random()*.03,true);
    if(beat%2||rush)fire('shaker',push,.041*(beat%2?1:.58),.92+random()*.21,true);
    if(beat===0||beat===3||beat===5){
      fire('bass',push,beat===0?.123:.09,pitch(root+24+(beat===3?7:0)),true)
    }
    if(beat===1||beat===4||beat===6&&bar%2){
      chord.forEach((key,i)=>fire('guitar',push+i*.009,.043,pitch(key),true))
    }
    const key=tune[bar][beat];
    if(key)fire('mallet',push+.003,.088,pitch(key),true);
  }
  function clock(active,urgent){
    if(!ctx||!notes)return;
    const now=ctx.currentTime;
    if(muted!==wasMuted){
      main.gain.setTargetAtTime(muted?0:.83,now,.01);wasMuted=muted;
    }
    const next=!!(active&&musicOn&&!muted);
    if(next!==playing){
      band.gain.cancelScheduledValues(now);
      band.gain.setTargetAtTime(next?1:0,now,next?.09:.03);
      playing=next;
      scheduled=now+.055;
    }
    if(!playing)return;
    if(scheduled<now-.18)scheduled=now+.01;
    while(scheduled<now+.11){
      beat(Math.max(now,scheduled),step,urgent);
      scheduled+=30/(urgent?145:112);step=(step+1)%128;
    }
  }
  return {enable,effect,clock}
})();
function unlock(){islandAudio.enable()}
function sound(type,id=0){islandAudio.effect(type,id);if(typeof relaySound==='function')relaySound(type,id)}
function audioFrame(playing,urgent){islandAudio.clock(playing,urgent)}
