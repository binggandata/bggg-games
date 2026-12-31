bindClick('#pause',pause);bindClick('#help',help);bindClick('#close',hideDialog);bindClick('#action',restart);
bindClick('#sound',soundMenu);bindClick('#room',roomMenu);
bindClick('#chooseMap',settings);bindClick('#modeName',settings);bindClick('#level',settings);
bindClick('#humans',()=>{if(online.role)return roomMenu();prefs.humans=3-mode;lobby()});
$$('.switch').forEach((el,i)=>el.onclick=()=>{
  if(phase!=='ready'||online.role==='guest')return;
  el.blur();unlock();sound('click');prefs.rule=ruleIDs[(ruleIDs.indexOf(prefs.rule)+(i?1:-1)+ruleIDs.length)%ruleIDs.length];lobby()
});
const plantingKeys=new Map();
const actionKeys={
  Space:[0,'plant'],Enter:[1,'plant'],NumpadEnter:[1,'plant'],
  KeyQ:[0,'cycle'],Period:[1,'cycle'],KeyE:[0,'use'],Slash:[1,'use'],NumpadDivide:[1,'use'],
  Digit1:[0,'pick-guard'],Digit2:[0,'pick-jump'],Digit3:[0,'pick-dart']
};
const legalActions=new Set(['plant','stop','use','cycle',...activeTools.flatMap(k=>['pick-'+k,'tap-'+k])]);
function perform(id,action){
  if(dialog||phase!=='play'||!game.players[id]||!legalActions.has(action))return;
  if(online.role==='guest'){online.send({type:'action',action});return}
  const p=game.players[id];
  if(action==='stop')return setLaying(p,false);
  if(!live(p))return;
  if(action==='plant'){
    setLaying(p,!p.trapped);plant(p)
  }
  else if(action==='use')useTool(p);
  else if(action==='cycle')equip(p,p.bag[0]);
  else{
    const [method,kind]=action.split('-');
    if(p.trapped){if(method==='tap')useTool(p);return}
    if(p.tool===kind){if(method==='tap')useTool(p);else notice(p,gearNames[kind]+' · 已选')}
    else if(p.bag.includes(kind)){
      equip(p,kind);
      if(method==='tap')notice(p,gearNames[kind]+' · 再点使用')
    }
    else notice(p,'未拾取 · '+gearNames[kind])
  }
}
function pressBomb(code,id){
  if(plantingKeys.has(code))return;
  plantingKeys.set(code,id);perform(id,'plant')
}
function releaseBomb(code){
  const id=plantingKeys.get(code);
  if(id==null)return;
  plantingKeys.delete(code);
  if(![...plantingKeys.values()].includes(id))perform(id,'stop')
}
const bindings={KeyS:[0,0],KeyD:[0,1],KeyW:[0,2],KeyA:[0,3],ArrowDown:[1,0],ArrowRight:[1,1],ArrowUp:[1,2],ArrowLeft:[1,3]};
const heldDirs=new Map();
function pressMove(code,id,d){
  const p=game.players[id];
  p.tap=null;
  heldDirs.set(code,[id,d,game.time,pos(p)]);
  updateDirs();syncGuest()
}
function releaseMove(code,complete=true){
  const held=heldDirs.get(code);
  if(!held)return;
  heldDirs.delete(code);updateDirs();
  const [id,d,time,from]=held,p=game.players[id];
  const tap=complete&&!dialog&&phase==='play'&&!keys[id].length&&live(p)&&game.time-time<.125&&pos(p)===from;
  if(tap)p.tap={from,d,until:game.time+.44};
  syncGuest(tap?d:null)
}
function updateDirs(){
  keys=[[],online.role==='host'?remoteKeys:[]];
  for(const [id,d] of heldDirs.values())keys[id].unshift(d)
}
window.addEventListener('keydown',e=>{
  if(e.metaKey||e.altKey||e.ctrlKey)return;
  const code=e.code;
  if(dialog){
    if(!e.repeat&&(code==='Escape'||code==='KeyP')&&dialog!=='end'&&e.target.tagName!=='INPUT'){
      e.preventDefault();if(dialog==='remote')online.send({type:'pause'});else hideDialog()
    }
    return;
  }
  if((code==='Space'||code==='Enter')&&e.target.tagName==='BUTTON'&&phase==='ready')return;
  if(code==='Escape'||code==='KeyP'){if(!e.repeat)pause();return}
  if(!bindings[code]&&!actionKeys[code])return;
  e.preventDefault();if(e.repeat)return;
  if(phase==='ready'){start();if(!bindings[code])return}
  if(phase!=='play'||dialog)return;
  if(bindings[code]){
    const [id,d]=bindings[code];pressMove(code,localDouble()?id:mySeat(),d)
  }else{
    const [seat,action]=actionKeys[code],id=localDouble()?seat:mySeat();
    if(action==='plant')pressBomb(code,id);else perform(id,action)
  }
});
window.addEventListener('keyup',e=>{releaseMove(e.code);releaseBomb(e.code)});
function blurGame(){
  resetInput();syncGuest();if(!dialog&&phase==='play'&&!online.paired)pause()
}
window.addEventListener('blur',blurGame);
document.addEventListener('visibilitychange',()=>{if(document.hidden)blurGame()});
const fingers=new Map(),second=$('.touch').cloneNode(true);
$('.pads').append(second);
$$('.touch').forEach((touch,n)=>{
  const pad=touch.querySelector('.pad'),drop=touch.querySelector('.drop'),key='pad'+n;
  function steer(e){
    if(fingers.get(n)!==e.pointerId)return;
    const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width/2,y=e.clientY-b.top-b.height/2;
    const d=abs(x)>abs(y)?(x>0?1:3):(y>0?0:2);
    if(Math.hypot(x,y)<b.width*.085){releaseMove(key,false);pad.dataset.move='';return}
    if(heldDirs.get(key)?.[1]!==d)pressMove(key,localDouble()?n:mySeat(),d);
    pad.dataset.move=String(d)
  }
  function release(e){
    if(fingers.get(n)!==e.pointerId)return;
    releaseMove(key,e.type==='pointerup');fingers.delete(n);pad.dataset.move=''
  }
  pad.onpointerdown=e=>{
    if(phase==='ready')start();
    if(fingers.has(n)||dialog||phase!=='play')return;
    fingers.set(n,e.pointerId);pad.setPointerCapture(e.pointerId);steer(e)
  };
  pad.onpointermove=steer;
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=release;
  drop.onpointerdown=e=>{
    if(phase==='ready')start();
    if(dialog||phase!=='play')return;
    drop.setPointerCapture(e.pointerId);drop.classList.add('held');pressBomb('drop'+n,localDouble()?n:mySeat())
  };
  drop.onpointerup=drop.onpointercancel=drop.onlostpointercapture=()=>{drop.classList.remove('held');releaseBomb('drop'+n)}
});
function init(){
  paint($('#logo'),logo());paint($('#swords'),icons.swords);paint($('#clock'),icons.clock);
  for(const key of ['sound','help','pause','close'])paint($('#'+key+' canvas'),icons[key]);
  paint($('#room canvas'),icons.wifi);
  $$('.switch canvas').forEach(el=>paint(el,icons.arrow));$$('.drop canvas').forEach(el=>paint(el,icons.bomb));
  lobby();makeSea();
  let last=performance.now(),accum=0,time=0,seaTime=-1;
  window.addEventListener('resize',()=>{makeSea();drawSea(time)});
  function animate(now){
    const dt=Math.max(0,Math.min(.12,(now-last)/1000));last=now;
    if(!dialog||online.role==='guest'){
      time+=dt;
      if(phase==='play'&&!dialog&&online.role!=='guest'){
        accum+=dt;
        while(accum>=1/120&&!dialog){tick(1/120);accum-=1/120}
      }
      refreshHUD();showTime();drawBoard(time)
    }
    audioFrame(!dialog&&phase==='play',game.limit>0&&game.limit-game.time<=30);
    netFrame(now);
    if(time-seaTime>.055){drawSea(time);seaTime=time}
    requestAnimationFrame(animate)
  }
  requestAnimationFrame(animate)
}
init();
