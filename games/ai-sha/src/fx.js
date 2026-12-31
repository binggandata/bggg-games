import {icon,seal} from './icons.js'
import {world} from './catalog.js'

// Each drawing uses a 240-unit square, with (0,0) over the recipient.
// Rotate stationary groups around the recipient, animate the parts in local space.
const gold='#ffda7a', light='#fff9d8', ink='#211329', jade='currentColor'
const many=(n,make)=>Array.from({length:n},(_,i)=>make(i)).join('')
const at=(x,y,body,angle=0)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')">'+body+'</g>'
const spin=(angle,body)=>at(0,0,body,angle)
const move=(kind,body,style='')=>'<g class="afx-'+kind+'" style="'+style+'">'+body+'</g>'
function paint(d,fill,opacity=1){
 const path='<path d="'+d+'" stroke="none" fill="'
 const sheen=opacity>=.35&&opacity<1?path+'var(--fx-glaze)" opacity=".64"/>':''
 return path+fill+'" opacity="'+opacity+'"/>'+sheen
}
const line=(d,w=2,color=jade,kind='draw')=>'<path d="'+d+'" stroke="'+color+'" stroke-width="'+w+'"'+(kind?' pathLength="1" class="afx-'+kind+'"':'')+'/>'
const ring=(r,ry=r,color=jade,w=1.8)=>'<ellipse rx="'+r+'" ry="'+ry+'" stroke="'+color+'" stroke-width="'+w+'"/>'
const ray=(r,color=light)=>paint('M0 '+(-r)+'Q1 -1 '+r*.7+' 0Q1 1 0 '+r+'Q-1 1 '+(-r*.7)+' 0Q-1 -1 0 '+(-r)+'Z',color)
const jewel=(x,y,r=8)=>at(x,y,move('shine',paint('M0 '+(-r)+'L'+r*.65+' 0 0 '+r+' '+(-r*.65)+' 0Z',gold)+ray(r*.8,light)))
function badge(name,x,y,r,color=light){
 const glyph=typeof name==='number'?seal(name):icon(name)
 return at(x,y,'<g transform="scale('+r/12+') translate(-12 -12)" color="'+color+'">'+glyph.replace('<svg ','<svg width="24" height="24" ')+'</g>')
}
const both=make=>[-1,1].map(make).join('')
const mirror=body=>body+'<g transform="scale(-1 1)">'+body+'</g>'
const orbit=(n,r,body)=>many(n,i=>spin(360*i/n,at(0,-r,body)))
const parts=(side,body)=>move('close',body,'--side:'+side+'px')
function card(x,y,angle,symbol){
 const edge='M-14 -21H14V21H-14Z'
 return at(x,y,paint(edge,ink,.8)+line(edge,1.8,gold)+line('M-10 -16H10M-10 16H10',1,jade,'write')+badge(symbol,0,0,10),angle)
}
function lotus(plume,angle,count){
 return many(count,i=>{
  const a=(i-(count-1)/2)*angle
  return spin(a,move('fan',plume,'--fold:'+(-a)+'deg'))
 })
}
function waves(x,y,spread=1){
 return at(x,y,[6,17,10,28,18,9,21,14,5].map((z,i)=>at((i-4)*6*spread,0,move('beat',line('M0 '+(-z)+'V'+z,3,i%3?jade:light,''),'animation-delay:calc(var(--life) * '+(i%4*.04)+')'))).join(''))
}
function comet(x,y,angle,r){
 const tail='M0 0Q-3 -16 6 -68Q8 -23 0 0Z'
 return at(x,y,paint(tail,jade,.8)+line('M0 0L5 -53',1.5,light)+ray(r),angle)
}
const motifs={
 // GPT · a jade puzzle box deploys three tools on articulated arms.
 agent(){
  const box='M0 -37L34 -18V18L0 37L-34 18V-18Z'
  const tools=['eye','book','heal']
  return move('rotate',ring(65,65,gold,1)+orbit(12,65,paint('M-2 0L0 -6L2 0L0 6Z',jade)))+
   move('bloom',paint(box,'#103c36',.68)+line(box,3)+line('M-34 -18L0 1L34 -18M0 1V37',2,light)+
    line('M-16 -27L17 -9V9L0 18L-17 9V-9L16 -27',2.3,gold,'write'))+
   many(3,i=>spin(i*120,line('M0 -36V-58',3,gold)+at(0,-70,move('shine',ring(17)+badge(tools[i],0,0,12)),-i*120)))
 },
 // Claude · a bamboo manuscript opens, its last line is revised and sealed.
 protect(){
  const paper='M-63 -37Q0 -46 63 -37V40Q0 31 -63 40Z'
  const shield='M0 -27L25 -18L21 8Q19 17 0 29Q-19 17 -21 8L-25 -18Z'
  return move('open',paint(paper,'#4f1a0f',.7)+line(paper,2,gold)+
    many(9,i=>at((i-4)*13,0,line('M0 -37V35',.95)+line(i%2?'M-3 -24H4M-3 -16H4M-3 -8H4':'M-3 -21H4M-3 -13H4M-3 -5H4M-3 3H4',1.7,light,'write')))+
    mirror(line('M63 -45V45',5,gold)+line('M59 -45H67M59 45H67',3,light)))+
   at(0,20,move('shine',paint(shield,'#912916')+line(shield,3,gold)+line('M-12 0L-2 10L14 -10',4,light,'write')))+
   mirror(at(72,11,move('rise',ray(13))))
 },
 // DeepSeek · a whale breaks through the tide, leaving a double wake.
 seek(){
  const whale='M-59 9Q-45 -19 -11 -17C21 -16 31 0 51 -22Q42 -39 60 -50Q58 -37 65 -32Q76 -29 78 -17L59 -18Q51 23 13 27Q-13 29 -32 18L-21 10Q-45 18 -59 9Z'
  return move('ring',ring(82,45))+
   move('rise',paint(whale,'#1856a6',.8)+line(whale,2.8,light)+line('M-30 6Q-17 23 17 20Q36 16 48 -2',3,jade,'write')+jewel(-35,0,4)+
    line('M-29 -24Q-34 -50 -53 -43M-27 -25Q-28 -57 -10 -53',2.5))+
   line('M-96 29Q-78 8 -61 27T-27 31Q-40 52 -63 44M-36 47Q10 20 43 35T93 20',3,jade,'write')+
   line('M-66 54Q-27 39 7 48T75 44',1.5,light,'write')
 },
 // Gemini · the two orbital paths meet in a pair of stars.
 twin(){
  return move('sweep',spin(27,ring(84,34))+spin(-27,ring(84,34,gold)))+
   both(s=>parts(s*52,at(s*24,s*-14,ray(s===1?43:34,s===1?light:jade)+ring(10,10,gold))))+
   move('rotate',orbit(4,77,ray(10,gold)))+at(0,0,move('shine',ray(19)))
 },
 // Kimi · a red crescent gathers a continuous ribbon of pages.
 memory(){
  const moon='M31 -63A66 66 0 1 0 56 43Q-6 48 -10 -7Q-11 -44 31 -63Z'
  return move('rise',paint(moon,'#eb383a',.66)+line(moon,2.5,gold)+line('M-48 11Q-37 49 0 54',2,light))+
   line('M-89 38C-37 -12 35 65 93 -37',3)+line('M-80 53C-25 5 54 79 95 -16',1.3,light,'write')+
   move('open',card(-39,19,-12,'book')+card(0,27,12,'book')+card(42,19,4,'book'))+jewel(26,-32,15)
 },
 // Qwen · a feather fan opens three paths, two marked in gold.
 mix(){
  const plume='M0 0Q-27 -70 0 -115Q24 -69 0 0Z'
  return at(0,52,lotus(paint(plume,'#7b53bd',.37)+line(plume,1.8)+line('M0 0V-102M0 -61L9 -73M0 -73L-9 -85',1.4,gold,'write'),18,7))+
   move('shine',badge('sword',-54,-11,15,gold)+badge('guard',0,-36,15,gold)+badge('heal',54,-11,15))+
   line('M-54 -11L0 52V-36',2.3,light,'write')+jewel(0,52,12)
 },
 // Doubao · a ringing bell, with simultaneous incoming and outgoing signals.
 interrupt(){
  const bell='M-33 18Q-21 11 -22 -11A22 22 0 0 1 22 -11Q21 11 33 18Q0 27 -33 18Z'
  return move('swing',paint(bell,'#a85b13',.84)+line(bell,3,gold)+line('M-20 4Q0 10 20 4M-7 25Q0 39 7 25M-5 -33V-39H5V-33',2.8,light))+
   mirror(line('M42 -14Q55 0 42 14M53 -23Q73 0 53 23M65 -31Q91 0 65 31',3))+
   line('M-64 -43Q-17 -81 54 -51L41 -50M64 43Q17 81 -54 51L-41 50',2,light,'write')
 },
 // Grok · a silver hunting hawk dives on the recovered card.
 retrieve(){
  const wing='M0 2Q22 -37 85 -48L59 -28L75 -29L48 -13L57 -13L34 -3Q21 1 7 16L0 30Z'
  return line('M-90 52Q-24 6 85 -68M-71 54Q10 15 96 -54',1.5)+
   move('surge',spin(-14,mirror(paint(wing,'#c1d2ee',.49)+line(wing,2.2,light)+line('M13 2L61 -35M21 2L56 -21',2,gold,'write'))+
    paint('M-8 4L0 -12L8 3L0 14Z',gold)))+
   at(-11,41,move('shine',card(0,0,17,'prev')))
 },
 // MiniMax · a spiral shell echoes a pair of matching voiceprints.
 echo(){
  return move('bloom',line('M-29 18C-62 -36 29 -66 34 -8C39 38 -26 42 -20 0C-17 -18 9 -20 12 -4C13 8 0 12 -4 4',4)+
   line('M-29 18L-12 39Q22 45 46 20L34 -9M-24 23L-12 40M-11 26L0 38M5 27L15 37',2,gold,'write'))+
   mirror(waves(65,2,.86))+line('M-94 18C-40 -2 5 83 90 20',1.4,light,'write')+
   move('ring',ring(68,51))
 },
 // AutoGLM · sequential waypoints and a tap inside an armillary sphere.
 operate(){
  return move('rotate',ring(67,67,gold)+spin(48,ring(67,28))+spin(-48,ring(67,28))+
    orbit(4,67,ray(11)))+
   line('M-42 16L-12 -18L23 1L52 -23',3,light)+jewel(-42,16)+jewel(-12,-18)+jewel(23,1)+
   at(52,-23,move('ring',ring(31,31,light))+jewel(0,0,14))+
   move('shine',paint('M52 -23L77 -10L65 -6L62 6Z',gold))
 },
 // ERNIE · the brush fills in a masked place name beside plum blossoms.
 enrich(){
  const blossom=orbit(5,5,paint('M0 1Q-7 -8 0 -9Q7 -8 0 1Z','#f05048'))+ray(5,gold)
  return line('M-83 43Q-62 6 -44 -19L-69 -41M-59 7Q-84 -2 -78 -21M-44 -19L-39 -50L-17 -61',5,'#3e1711')+
   line('M-83 43Q-64 7 -44 -19L-39 -50L-17 -61',1.7,gold)+
   move('shine',at(-69,-39,blossom)+at(-40,-43,blossom)+at(-78,-10,blossom))+
   move('open',paint('M-39 -21H39V22H-39Z','#942711',.89)+line('M-39 -21H39V22H-39Z',2.6,light)+
    move('shine','<text x="0" y="10" font-family="Ma,serif" text-anchor="middle" font-size="30" fill="#ffeab3" stroke="none">黄河</text>'))+
   at(51,3,move('surge',badge(10,0,0,28,gold)))+line('M-44 33Q12 24 70 38',3,gold,'write')
 },
 // Hunyuan · a wireframe solid closes into layered armor.
 sculpt(){
  const plate='M0 -36L18 -49L55 -33L40 -1L29 36L0 51L-29 36L-40 -1L-55 -33L-18 -49Z'
  const shoulder='M34 -42L58 -45L81 -21L55 -14L38 -20Z'
  return move('rotate',line('M0 -77L69 -39V39L0 77L-69 39V-39Z M-69 -39L0 0L69 -39M0 0V77',1.5))+
   move('bloom',paint(plate,'#114337',.7)+line(plate,2.7,light)+mirror(line('M0 -19L39 -34M0 20L36 3M0 34L33 19',2.4,gold,'write'))+jewel(0,-4,18))+
   mirror(parts(44,paint(shoulder,'#327263')+line(shoulder,2.2,gold)+line('M45 -10L72 -6L58 1',2)))
 },
 // Spark · a flaming spear translates a spoken signal into written strokes.
 listen(){
  const fire='M-39 36Q-73 6 -50 -21Q-50 1 -33 -1Q-45 -33 -11 -56Q-17 -31 1 -17Q17 -4 2 22Q6 6 -6 7Q-6 42 -39 36Z'
  return at(-5,4,move('rise',paint(fire,'#fc501a',.67)+line(fire,2.3,gold)))+
   waves(-41,10)+move('surge',line('M-61 63L47 -45',4,gold)+paint('M21 -38L83 -76L49 -19L44 -41Z',light))+
   line('M20 -4H57M20 9H80M20 22H68',3,light,'write')+jewel(20,-4)
 },
 // Baichuan · a pulse returns as a healing lotus opens over ripples.
 clinic(){
  const petal='M0 0Q-34 -34 0 -87Q34 -34 0 0Z'
  return at(0,36,move('ring',ring(94,22))+move('bloom',ring(74,13,light,1.5))+
    lotus(paint(petal,'#39e2ce',.29)+line(petal,2.4),23,7))+
   line('M-85 4H-37L-25 -7L-15 13L0 -24L11 15L21 0H85',3.4,light,'write')+
   at(0,-49,move('rise',badge('heal',0,0,13,gold)))
 },
 // Llama · both branches of the network receive a card from the same source.
 share(){
  return move('rise',at(0,-20,ring(29,29,gold)+badge(14,0,0,19)))+
   mirror(line('M0 8V24Q12 42 57 32V17M12 18Q37 21 43 -9',2.8,jade,'write')+jewel(23,35)+
    parts(34,card(58,0,17,'sword')))+move('ring',ring(87,63,light))
 },
 // Copilot · an astrolabe locks on and the unfinished bracket is completed.
 complete(){
  return move('sweep',ring(71,71,gold)+ring(60)+orbit(16,66,line('M0 -4V4',1.9,light,''))+
    orbit(4,74,paint('M0 -12L-5 4L0 0L5 4Z',gold)))+
   line('M-18 27L-43 4L-18 -19M-7 33L8 -28',4.6)+
   line('M21 -19L47 4L21 27',5,light,'write')+jewel(47,4,9)
 },
 // Nova · short, fast comets ignite a many-pointed sun.
 swift(){
  return move('surge',at(-34,0,comet(0,0,47,12))+comet(0,17,48,19)+comet(35,19,46,9))+
   at(-10,9,move('bloom',ray(59,gold)+spin(45,ray(42))+ray(26,light))+
    move('rotate',orbit(10,38,paint('M0 0L-2 -8L0 -34L2 -8Z',jade))))+
   at(-10,9,move('ring',ring(74,74,gold)))
 },
 // Phi · the strokes compress into a tiny dragonfly among bamboo leaves.
 compact(){
  const upper='M2 0Q38 -38 71 -23Q52 -2 2 0Z'
  const lower='M2 2Q40 25 52 13Q46 1 2 2Z'
  return move('sweep',orbit(6,67,move('return',ray(13,gold))))+
   mirror(paint('M47 40Q66 10 99 9Q87 30 47 40M55 35Q85 31 94 55Q84 55 55 35',jade,.74)+
    line('M29 51Q70 25 93 22',1.5,light))+
   spin(-17,move('rise',mirror(move('beat',paint(upper,jade,.5)+paint(lower,gold,.46)+line(upper,2,light)+line(lower,2,light)))+
    line('M0 -14V17L-4 51',5,gold)+jewel(0,-16,10)))
 },
 // Perplexity · a thread of citations connects two sources and forms a lock.
 cite(){
  return both(s=>parts(s*34,at(s*54,0,
    paint('M-16 -32H16V32H-16Z','#422261',.89)+line('M-16 -34H16V34H-16Z',2.4,gold)+
    line('M-10 -17H8M-10 -7H9M-10 3H6M-10 13H0',1.5,light),s*15)))+
   line('M-56 0L0 23L56 -11M-56 18L0 -22L56 11',2.4)+
   move('shine',line('M-15 0V-10A15 15 0 0 1 15 -10V0',4,gold)+
    paint('M-23 -1H23V29H-23Z',ink)+line('M-23 -1H23V29H-23Z',2,light)+badge(18,0,14,11))+
   jewel(-57,18,7)+jewel(57,10,7)
 },
 // DALL·E · a brush leaves a painted phoenix with a three-color train.
 paint(){
  const bird='M-66 42Q-30 35 5 -2Q-42 13 -79 -36Q-45 -19 -24 -23Q-41 -33 -52 -53Q-6 -37 6 -15Q25 -48 68 -58Q51 -33 41 -27L81 -48Q62 -17 37 -11Q48 -10 64 -16Q57 -1 22 1Q39 -17 55 5L42 4Q31 25 1 22Q-30 22 -66 42Z'
  return move('rise',paint(bird,'#e45142',.82)+line(bird,2.5,gold)+
    line('M-53 -26Q-33 -11 -9 -12M17 -9Q28 -25 44 -33',2.5,light,'write')+jewel(41,0,5))+
   line('M15 9C-43 2 -31 49 -87 37',4,'#7cfcf4','write')+
   line('M27 9C-25 18 -3 62 -89 53',4,jade,'write')+
   line('M32 13C-15 26 7 74 -62 65',3,gold,'write')+
   move('surge',badge(19,55,34,26))
 },
 // Two painted slips reveal the same new subject.
 sameface(){
  return both(s=>parts(s*52,card(s*19,0,s*11,20)))+
   move('surge',ring(64,43,gold)+orbit(6,67,ray(8)))+jewel(0,-51)
 },
 retouch(){
  return move('rise',line('M-46 -21V-46H-20M20 -46H46V-21M46 21V46H20M-20 46H-46V21',4,gold)+
   line('M-66 19Q-5 -15 46 -19L-32 25Q-4 17 67 8',10,jade,'write'))+
   move('surge',badge(19,24,-23,38))+orbit(4,66,ray(10))
 },
 style(){
  return move('rise',paint('M26 -53A57 57 0 1 0 58 12Q-22 32 26 -53',jade,.74)+
   line('M26 -53A57 57 0 1 0 58 12Q-22 32 26 -53',2.2,gold))+
   move('rotate',orbit(8,69,ray(8)))+jewel(20,-18,20)+jewel(51,-36)
 },
 fusion(){
  return both(s=>parts(65*s,card(34*s,0,13*s,23)))+move('surge',
   paint('M4 -78L-27 11H-2L-15 78L30 -15H4L32 -78Z',gold)+ray(29))+
   spin(42,line('M-88 0H88',3,light,'write'))
 },
 camera(){
  return move('rotate',ring(62,37,gold)+orbit(3,63,ray(11)))+
   move('rise',badge(24,0,0,35)+line('M-90 44C-16 56 45 19 68 -30S-2 -58 -15 -36',4,jade,'write'))+
   jewel(68,-30,13)
 },
 soundtrack(){
  return move('surge',ring(57,57,gold)+ring(73,73,jade,1.5))+
   waves(0,0,1.46)+both(s=>parts(s*44,card(s*51,0,s*9,s>0?'eye':'guard')))
 },
 extend(){
  return move('rise',many(4,i=>at(0,i*9,line('M-91 19Q-44 -24 0 5T90 -17',i===0?4:2,i%2?gold:jade,'write'))))+
   move('surge',badge(26,0,-23,30))+many(4,i=>jewel(42*i-63,Math.cos(i*2)*18+2,7))
 },
 motion(){
  const arm='M0 -32L23 -18L78 -53L59 -6L21 7L3 43L0 16Z'
  return move('rise',mirror(move('beat',paint(arm,'#94501b',.86)+line(arm,2.4,gold)+line('M62 -20L23 -7L1 -16',2.1,light))))+
   jewel(0,-14,13)+move('rotate',ring(63)+orbit(12,64,ray(6,gold)))
 }
}

function sparks(inward,count){
 return many(count,i=>{
  const angle=(i*360/count)+13
  const r=63+(i*17%29)
  return spin(angle,at(0,-r,move(inward?'return':'spark',
   i%3?paint('M0 -10L1.5 0L0 7L-1.5 0Z',i%2?jade:gold):ray(6+i%5),
   'animation-delay:calc(var(--life) * '+(i%4*.035)+')')))
 })
}

let castId=0
export function skillFX({root,h,x,y,speed=1,from,to}){
 const effect=h.effect||world.heroes[h.id]?.effect
 if(!motifs[effect]||!root||!to||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 const {width,height}=to.getBoundingClientRect()
 const size=Math.max(130,Math.min(360,Math.min(width,height)*1.62))
 const compact=size<180
 const layer=document.createElement('div')
 layer.className='skill-fx'
 layer.setAttribute('aria-hidden','true')
 // Keep the emblem just below the floating result text, which rises from y.
 Object.assign(layer.style,{width:size+'px',height:size+'px',left:x+'px',top:(y+Math.min(height*.18,size*.15))+'px',color:h.color})
 layer.style.setProperty('--life',(1000/Math.sqrt(speed))+'ms')
 const glaze='ai-glaze-'+(++castId)
 layer.style.setProperty('--fx-glaze','url(#'+glaze+')')
 layer.innerHTML='<svg viewBox="0 0 240 240" xmlns="http://www.w3.org/2000/svg">'+
  '<defs><linearGradient id="'+glaze+'" x2="40%" y2="100%">'+
  '<stop stop-color="#fff6c8"/><stop offset=".32" stop-color="currentColor" stop-opacity=".27"/>'+
  '<stop offset=".68" stop-color="#2a0c22" stop-opacity=".66"/><stop offset="1" stop-color="currentColor"/></linearGradient></defs>'+
  at(120,120,sparks(from!==to||effect==='compact',compact?7:12)+motifs[effect]())+'</svg>'
 const clear=e=>{if(e.target===layer)layer.remove()}
 layer.addEventListener('animationend',clear)
 layer.addEventListener('animationcancel',clear)
 root.append(layer)
}
