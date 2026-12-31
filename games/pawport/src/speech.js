const synth=window.speechSynthesis;
let voiceList=[],utter=null,serial=0,timeout=0;
function voices(){voiceList=synth?.getVoices()||[]}
voices();synth?.addEventListener('voiceschanged',voices);
let systemVoice=false,player=null;
try{systemVoice=localStorage.getItem('pawport.voice')==='system'}catch{}
const hasBank=()=>Object.keys(recorded.ids[lang]).length>0;
function stopVoice(){
 serial++;clearTimeout(timeout);speaking=false;if(utter){utter=null;synth?.cancel()}
 if(player){player.onended=player.onerror=player.onplaying=null;player.pause();player.removeAttribute('src')}
 $('listen').classList.remove('on')
}
function bestVoice(){
 voices();
 const voicesOk=voiceList.filter(v=>[/^es[-_]/i,/^en[-_]/i,/^(yue|zh[-_]HK|zh[-_]Hant[-_]HK)/i][lang].test(v.lang));
 const pref=['es-es','en-us','zh-hk'][lang];
 const rate=v=>(v.localService?20:0)+(v.lang.toLowerCase()===pref?5:0)+(/^(Eddy|Mónica|Alex|Samantha|Daniel|Karen|Tom|Ava|Serena|Reed|Flo|Paulina)/i.test(v.name)?6:0);
 return voicesOk.sort((a,b)=>rate(b)-rate(a))[0]
}
// One player is reused so a tap can unlock the second half of a question on mobile.
function talk(text,speed=.91,after=null,clip=null){
 stopVoice();
 const id=serial;
 function start(){if(id===serial){speaking=true;$('listen').classList.add('on')}}
 function end(){
  if(id!==serial)return;
  clearTimeout(timeout);utter=null;speaking=false;$('listen').classList.remove('on');
  if(after)timeout=setTimeout(()=>{if(id===serial)after()},240)
 }
 function fail(){
  if(id!==serial)return;
  stopVoice();
  notify(lang===3?'这段潮汕话暂时无法播放，点「听」再试。':'设备暂时无法朗读'+langs[lang]+'，请看原文或切换语音。','warn',5)
 }
 let fallback=false;
 function system(){
  if(id!==serial||fallback)return;
  fallback=true;clearTimeout(timeout);
  if(player){player.onended=player.onerror=player.onplaying=null;player.pause()}
  if(lang===3||clip){fail();return}
  const v=bestVoice();
  if(!synth||!window.SpeechSynthesisUtterance||(!v&&(lang===2||voiceList.length))){fail();return}
  const u=utter=new SpeechSynthesisUtterance(text);
  u.lang=v?.lang||['es-ES','en-US','zh-HK'][lang];if(v)u.voice=v;u.rate=speed;
  u.onstart=start;u.onerror=fail;u.onend=end;
  try{timeout=setTimeout(fail,20000);synth.speak(u)}catch{fail()}
 }
 const clipId=recorded.ids[lang][text],src=clip||recorded.clips[clipId];
 if((systemVoice&&lang!==3&&!clip)||!src||!window.Audio){system();return}
 try{
  player??=new Audio();
  player.dataset.clipId=clip?'':clipId;
  player.src='data:audio/mpeg;base64,'+src;
  // Normal listening plays the original track at 1×. Slow listening keeps its pitch.
  player.preservesPitch=true;
  player.playbackRate=speed/.91;
  player.onplaying=start;player.onended=end;player.onerror=system;
  timeout=setTimeout(system,22000);
  player.play()?.catch(e=>{
   if(id!==serial)return;
   if(e.name==='NotAllowedError'){
    stopVoice();notify('点一下「听」播放当前句。','ok',4)
   }else system()
  })
 }catch{system()}
}
