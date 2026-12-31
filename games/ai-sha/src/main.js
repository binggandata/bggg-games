import {trials,newTrial} from './trials.js'
import {newTutorial,tutorMove} from './tutorial.js'
import {lesson,coachField,highlight,tutorAllows,lessonDialog} from './guide.js'
import {skillFX} from './fx.js'
import {equipmentUI,gearBadge,bindGearHints} from './gear.js'
import {presentResult,presentTrial} from './result.js'
import {world,cards,camps,titleOf,goal,deckSize} from './catalog.js'
import {Battle,SKILL} from './engine.js'
import {autoMove} from './bot.js'
import {logo,icon,seal,wing,frame} from './icons.js'
import {createLan} from './lan.js'
import {cue,mute,say,cut,unlock,music} from './sound.js'

const $=query=>document.querySelector(query)
const root=$('#app'), popup=$('#popup'), toast=$('#toast')
const settings={
 get(key){try{return localStorage.getItem('ai-sha/'+key)}catch{return null}},
 set(key,value){try{localStorage.setItem('ai-sha/'+key,value)}catch{}}
}
let chosen=2, sound=settings.get('sound')!=='off', voices=settings.get('voices')!=='off'
let loadout=null, cardFilter=0
let mode='identity', series=null, draft=null,trialIndex=0
const cleared=new Set()
try{for(const i of JSON.parse(settings.get('trials')||'[]'))if(Number.isInteger(i)&&trials[i])cleared.add(i)}catch{}
trialIndex=Math.max(0,trials.findIndex((t,i)=>!cleared.has(i)))
const N=world.heroes.length
const formats=[
 {id:'identity',title:'五人身份',icon:'crown',action:'开始对局',intro:'一主一护，两破一策。随机分配身份，主帅先手。'},
 {id:'duo',title:'双人联阵',icon:'people',action:'挑选队友',intro:'明牌 2 对 2，随机决定先手。与对座联手击败敌军。'},
 {id:'duel',title:'单挑擂台',icon:'fight',action:'登擂挑战',intro:'一对一，三局两胜。首局随机先手，之后轮换，平局原将重赛。'},
 {id:'trial',title:'残局演武',icon:'book',action:'挑战此关',intro:'固定手牌，限一回合击败敌将。每关都可提示、重试。'}
]
let scoreOn=settings.get('music')!=='off',interacted=false
function soundtrack(){
 if(!interacted)return
 music(sound&&scoreOn?(game&&!game.over?'march':'court'):'',game&&!game.over ? .24 : .35)
}
function awaken(){
 if(sound){unlock();interacted=true;soundtrack()}
}
const format=()=>formats.find(m=>m.id===mode)
const info=h=>mode==='identity'?h.desc:({seek:'查最高费手牌，摸 2 张牌',enrich:'查最高费手牌，按其手牌补攻防',cite:'查最高费手牌，封一次技能，摸 1 张'}[h.effect]||h.desc)
const narrate=(p,kind,force=false)=>say(p,kind,sound&&voices,false,force)
let game=null, selection=null,drops=null, timer,toastTimer, speed=1, overlay=''
$('#sparks').innerHTML=Array.from({length:39},(_,i)=>'<i style="left:'+i*17.91%100+'%;top:'+i*37.3%100+'%;animation-delay:-'+(i%14)+'s;animation-duration:'+(7+i%9)+'s"></i>').join('')
function notify(text){
 toast.innerText=text
 toast.classList.add('show')
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>toast.classList.remove('show'),2000)
}
function ping(t){if(sound)cue(t)}
function button(action,label,image,classes='',extra=''){
 return '<button class="'+classes+'" data-act="'+action+'" '+extra+'>'+(image?icon(image):'')+(label?'<span>'+label+'</span>':'')+'</button>'
}
function mainButton(action,label,image='fight'){
 return '<div class="cta">'+wing+button(action,label,image,'primary')+wing+'</div>'
}
function portrait(id){
 if(id===5)id=20
 else if(id>=20)id+=4
 return '<div class="portrait" style="--art:var(--han-'+'abcdefgh'[Math.floor(id/4)]+');--x:'+(id%2*100)+'%;--y:'+(id%4>1?100:0)+'%"></div>'
}
function hearts(p){
 const n=p.max??p.hp
 return '<div class="hearts" aria-label="体力 '+p.hp+'/'+n+'">'+Array.from({length:n},(_,i)=>'<i class="'+(i<p.hp?'':'lost')+'"></i>').join('')+'</div>'
}
function head(){
 const full=document.fullscreenElement
 return `<header><div class="brand">${logo}<div><em>AI</em>杀</div></div>
 ${game?button('back',game.online?'离开房间':game.tutorial?'暂停教学':mode==='trial'?'返回选关':'返回选人','back','switch'):''}
 <nav>
 ${game?button('log','战报','log','aux')+(game.online?button('netView',lan.room.code,'people','rate net-status'):button('speed',speed+'×','speed','rate')):''}
 ${button('book',game?'图鉴':'模型图鉴','book','aux')}${button('rules',game?'规则':'玩法规则','help','aux')}
 <i class="sep"></i>${button('music','','score','round voice-switch music-switch'+(scoreOn?'':' silent'),'title="背景音乐" aria-label="'+(scoreOn?'关闭':'开启')+'背景音乐" aria-pressed="'+scoreOn+'"')}${button('voices','','voice','round voice-switch'+(voices?'':' silent'),'title="角色配音" aria-label="'+(voices?'关闭':'开启')+'角色配音" aria-pressed="'+voices+'"')}${button('sound','',sound?'music':'muted','round','aria-label="'+(sound?'关闭':'开启')+'全部声音"')}
 ${document.fullscreenEnabled?button('full','',full?'shrink':'expand','round fullscreen','aria-label="'+(full?'退出全屏':'全屏')+'"'):''}
 </nav></header>`
}
function title(text){return '<h1>'+wing+'<span>'+text+'</span>'+wing+'</h1>'}
function renderLobby(){
 hideGearHint()
 document.body.append($('#caption'))
 game=null
 soundtrack()
 clearTimeout(timer)
 cut()
 series=draft=null
 document.body.dataset.mode=mode
 document.title=world.title+' · '+format().title
 document.body.className=''
 root.className='lobby'
 root.innerHTML=head()+`
 <section class="choose">
  ${title('点将台')}
  <div class="modes">${button('tutorial','新手教学',settings.get('graduated')?'check':'book','teach-entry'+(settings.get('graduated')?' done':''),'aria-haspopup="dialog"')}${formats.map((m,i)=>button('mode',m.title,m.icon,m.id===mode?'active':'','aria-pressed="'+(m.id===mode)+'" title="'+m.intro+'" data-id="'+i+'"')).join('')}</div>
 </section>
 <section class="stage">
  ${button('prev','','prev','arrow left','aria-label="上一位"')}
  <div class="roster"></div>
  ${button('next','','next','arrow right','aria-label="下一位"')}
 </section>
 <div class="credit"><i></i>@饼干哥哥 出品</div><div class="dots">${button('roster','全将一览','grid')}<span class="position"></span>${button('random','随机选将','dice')}${button('loadout',loadout===null?'配置装备':loadout==='random'?'随机装配':shortName(loadout),'guard','gear-open'+(loadout!==null?' ready':''),'aria-label="配置装备"')}</div>${mode==='trial'?mainButton('start',format().action):'<div class="cta play-buttons">'+wing+button('start',format().action,'fight','primary')+button('lan','多人联机','people','primary lan-start')+wing+'</div>'}
 `
 if(mode==='trial')return trialMenu()
 const stage=$('.stage')
 let from=0,swipeAt=0
 stage.addEventListener('touchstart',e=>{from=e.changedTouches[0].clientX},{passive:true})
 stage.addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-from
  if(Math.abs(dx)>42){swipeAt=Date.now();pick(chosen+(dx>0?-1:1))}
 },{passive:true})
 stage.addEventListener('click',e=>{if(Date.now()-swipeAt<300)e.stopPropagation()},true)
 $('.roster').innerHTML=world.heroes.map(h=>`
 <button class="hero" data-act="pick" data-id="${h.id}" style="--accent:${h.color}" aria-label="选择${h.name}">
  <div class="face">${portrait(h.id)}
   <span class="read" data-act="detail" data-id="${h.id}">${icon("book")}</span><div class="banner">${seal(h.id)}</div>
   <div class="bio"><strong class="${h.name.length>9?'long-name':''}">${h.name}</strong>${hearts(h)}
    <div class="divider"><i></i></div>
    <b>${h.skill}</b>
    <small>${info(h)}</small>
   </div>
  </div>
  ${frame}<div class="crest">${icon('check')}</div>
 </button>`).join('')
 pick(chosen,false)
}
function trialMenu(){
 const stage=$('.stage')
 stage.className='chapters'
 stage.innerHTML=trials.map((t,i)=>`<button class="chapter" data-act="chapter" data-id="${i}" aria-pressed="${i===trialIndex}">
  <div class="cover">${portrait(t.hero)}</div>
  <b>${String(i+1).padStart(2,'0')}</b><span><strong>${t.title}</strong><small>${world.heroes[t.hero].name} · ${world.heroes[t.hero].skill}</small></span>
  ${cleared.has(i)?'<i>'+icon('check')+'</i>':''}
  </button>`).join('')
 const t=trials[trialIndex]
 $('.dots').innerHTML='<div class="chapterinfo"><b>已破 '+cleared.size+' / '+trials.length+' 关</b>　限一回合击败 '+world.heroes[t.enemy].name+'</div>'
}
function changeTrial(n){
 trialIndex=(n+trials.length)%trials.length
 for(const el of document.querySelectorAll('.chapter'))el.setAttribute('aria-pressed',Number(el.dataset.id)===trialIndex)
 $('.chapterinfo').innerHTML='<b>已破 '+cleared.size+' / '+trials.length+' 关</b>　限一回合击败 '+world.heroes[trials[trialIndex].enemy].name
 ping()
}
function pick(n,audible=true){
 chosen=(n+N)%N
 if(audible){ping();narrate(world.heroes[chosen],'enter',true)}
 document.querySelectorAll('.hero').forEach((el,i)=>{
  const d=(i-chosen+N*1.5)%N-N/2
  el.style.setProperty('--d',d)
  el.style.setProperty('--a',Math.abs(d))
  el.setAttribute('aria-pressed',d===0)
  el.classList.toggle('selected',!d)
  el.classList.toggle('far',Math.abs(d)>=2)
  el.classList.toggle('off',Math.abs(d)>2)
  el.tabIndex=Math.abs(d)>2?-1:0
  el.style.zIndex=6-Math.abs(d)
  el.inert=Math.abs(d)>2
 })
 $('.position').textContent=String(chosen+1).padStart(2,'0')+' / '+N
}
const hideGearHint=bindGearHints(root,()=>game,spell,info)
function show(kind,heading,inner,wide=false){
 hideGearHint()
 clearTimeout(timer)
 if(kind!=='result')cut()
 toast.classList.remove('show')
 overlay=kind
 popup.className=wide?'wide':''
 popup.innerHTML=button('close','','close','round x','aria-label="关闭"')+title(heading)+'<div class="content">'+inner+'</div>'
 if(!popup.open)popup.showModal()
 $('.content').scrollTop=0
}
function close(){
 if(!popup.open)return
 if(overlay==='netRoom'){lan.leave();return}
 if(overlay==='netEntry')lan.stop()
 cut();popup.close();overlay=''
 if(game?.over)result()
 else if(game)schedule()
}
function selectGear(value){
 loadout=value
 close();renderLobby();ping('play')
}
function rules(){
 const en=world.energy
 show('rules','对局规则',`
 <article>
 <h3>当前玩法 · ${format().title}</h3>
 <p>${game?.online?'联机为单局对战。房主可在结算后带全员返回房间。':format().intro}</p>
 <h3>新手教学</h3>
 <p>在点将台点「新手教学」。教学固定由你先手，用两轮练习身份、装备、进攻和防守。按金色标记操作，可以随时暂停或重新开始。</p>
 <h3>多人联机</h3>
 <p>在同一局域网内打开联机服务，从点将台进入「多人联机」。两人即可开局，空位由电脑补齐。身份战最多五人，联阵最多四人，擂台为两人单局。点房间码可以查看座次与在线状态。联机时查看图鉴不会暂停其他人的回合。</p>
 <h3>残局演武</h3>
 <p>任选一关，在本回合内击败敌将。角色、体力、手牌和牌序都由关卡指定。卡住时点「破局提示」，或者直接重试。通关后可以查看背后的 AI 原理，进度保存在本机。</p>
 <h3>双人联阵与单挑擂台</h3>
 <p>联阵局从四个席位中随机抽出先手，青龙与朱雀交替出牌。击倒对方全队即胜。擂台双方多 1 点体力。首局随机抽先手，之后每局交换先后手，平局重赛也交换。单机先赢两局夺擂，平局不计分。换将时电脑先亮将，你选一位没上过擂台的武将迎敌。联机单局结算，同一房间原班人马再战时交换先后手。</p>
 <p>联阵限 6 轮，擂台每局限 5 轮。届时先比存活者总血量，再比全队战功，相同则为平局。后手阵营每人开局获得 1 点护甲。擂台后手的起手牌还保证有「事实核查」或「反向传播」。身份全公开，攻击只能打敌人，护甲与治疗只能给己方。侦察身份改为窥探最高费手牌，「长程注意」额外摸 1 张。</p>
 <h3>五人身份 · 军机台之争</h3>
 <p>军机台只剩六轮算力。二十八位 AI 化身军师与武将，五人入局。主帅公开，其他人暗藏身份。单机和联机都随机分配身份，由主帅先手。你的武将始终在下方。</p>
 <div class="factions"><div style="color:#9ae8bb">主帅 ＋ 护军<br>守满六轮</div><div style="color:#ffac87">破军 × 2<br>击倒主帅</div><div style="color:#ebc6ff">策士 × 1<br>两军取势</div></div>
 <p>主帅多 2 点体力。守军也能靠消灭两名破军提前获胜。策士须对守军与破军都造成过伤害，并累计取得 5 点战功，可抢先独胜。每打掉敌方 1 点体力得 1 战功。若同一击达成多个目标，策士优先。出局者仍可随阵营获胜。</p>
 <h3>看座次，辨敌友</h3>
 <p>每轮从先手开始，依次行动，跳过出局者。点顶部身份栏可查看行动顺序和当前回合。左右邻座距离 1，隔人距离 2。「幻觉」默认只能打邻座，装备「长程注意」后射程变为 2。「算力风暴」与谋略无距离限制。可用「注意力」私查身份，误伤友军会相互亮明身份。</p>
 <h3>如何出牌</h3>
 <p>起手随机 5 张牌，保证有攻击牌或对抗训练，每回合有 2 点${en}，从第 2 轮起摸 2 张。点选手牌，再点发光的角色出牌。也可以把牌拖到目标上。还没轮到你时，受到攻击也能出牌响应。只作用于自己的牌点「确认使用」。再点选中牌可取消。</p>
 <p>角色技能不消耗${en}，用后隔一轮恢复。回合结束手牌上限为当前体力加 1，最低为 3，基础上限最高为 5。长上下文与 HBM3 可提升上限，超出时手动弃牌。</p>
 <h3>开局装配 · 六个槽位</h3>
 <p>点将台可选一件硬件，其他人各随机一件。也可以全员随机，或都不预装。起装从牌堆中取出。残局使用固定配置。</p>
 <p>武将左侧的技能签可以发动技能。每位武将下方都有六个装备槽。鼠标悬停可看用途和当前属性，点按可查看同槽装备，再点「返回军备」查看全场。灰色带橙点表示本次效果已用，等下个回合或下一轮刷新。点武将立绘选择出牌目标。算力、存储、互联、武器、防具、宝物各可装备一件，打出同槽新牌会弃掉原装备。换装不会重置槽位的触发次数。「模型剪枝」可以指定拆除，「安全沙箱」会自动挡下一次谋略、侦察或过拟合。</p>
 <p>例如用昇腾 910B 打出首张谋略返还 1 点算力，或用 H100 为首次风暴或群攻减费。牌面数值是战术设定，设备用途见术语牌谱。</p>
 <h3>群体与延时</h3>
 <p>「分布式训练」攻向自己和已知友军以外的角色，身份未明的队友也可能受伤。「联邦学习」为自己和已知队友补牌加甲。先侦察，再联动。「缓存命中」和「过拟合」在目标的下一回合开始时生效。</p>
 <h3>回合外也能行动</h3><p>「微调」可以在角色濒死时救回 1 点体力。「拒答」可抵消一张指向你的谋略、侦察或过拟合。「反向传播」可减伤 1，存活则回击 1 点。「对抗训练」由目标先出攻击牌，双方交替响应，先停者受到 1 点伤害，护甲可抵消。响应一律不耗算力。</p>
 <h3>手牌上有什么</h3>
 <p>共 ${cards.length} 种、${deckSize} 张牌。左上角显示实际消耗，绿色代表已减费。右上角的文、图、音代表三种输入模态，供 Gemini 发动技能时读取。牌堆抽空后会洗回弃牌。指定类型的牌若已全部在手，改为随机摸牌。</p>
 <p>点击选中的角色牌、卡面上的书或对局中的知识提示，可读真实技术背景。技能和台词为虚构设定，模型可能拥有多种能力。</p>
 <h3>抵挡与限流</h3>
 <p>每人每轮累计最多损失 2 点体力，达到上限就会触发「限流」，下一轮解除。现实中的 <a href="https://developers.openai.com/api/docs/guides/rate-limits/" target="_blank" rel="noopener noreferrer">API 限流</a>会限制一段时间内的请求量或 token 数。token 是模型处理文本的单位，可能是一个字或一个词的一部分。</p>
 <p>护甲最多 2 点，自动抵消等量伤害。每次攻击还可打出 1 张「${world.cards[1]}」再减 1 伤害。强化保留至下次打出攻击牌。</p>

 </article>`)
}
function spell(id){
 if(id>=13){
  const n=id-13
  return '<div class="spell extra" style="background-image:var(--tactics-'+'abcde'[Math.floor(n/4)]+');--sx:'+(n%2?100:0)+'%;--sy:'+(n%4>=2?100:0)+'%"></div>'
 }
 if(id>=9)return '<div class="spell extra" style="--sx:'+(id%2?0:100)+'%;--sy:'+(id>=11?100:0)+'%"></div>'
 return '<div class="spell" style="--sx:'+(id%3*50)+'%;--sy:'+[0,46.6,100][Math.floor(id/3)]+'%"></div>'
}
import {stories,terms} from './lore.js'
const facts=[...stories,...terms]
const topic=id=>id<N?world.heroes[id].name+' · '+stories[id].topic:world.cards[id-N]
let known=new Set(),questions=[],qpos=0,correct=0,choices=[],answered=false
try{
 const saved=settings.get('mastery3'),old=settings.get('mastery2')
 const ids=saved?JSON.parse(saved):old?JSON.parse(old).map(i=>i<20?i:i+N-20):JSON.parse(settings.get('passed')||'[]').map(i=>i<8?i:i+N-8)
 known=new Set(ids.filter(i=>Number.isInteger(i)&&facts[i]))
}catch{}
const categories=[
 ['全部',()=>true],['攻防',['攻击','防御','治疗','补给']],['谋略',['谋略','侦察','群攻','群援']],['应变',['响应','强化','调度','延时']],
 ['装备',c=>c.kind==='装备'&&!c.slot],['硬件',c=>!!c.slot]
]
const typeName=c=>({compute:'算力',storage:'存储',link:'互联'})[c.slot]||({10:'武器',21:'武器',22:'防具',23:'宝物'})[c.id]||c.kind
const faceName=id=>[26,27,28].includes(id)?world.cards[id].replace(/^[^ ]+ /,'<span>$&</span>'):world.cards[id]
const shortName=id=>({25:'昇腾 910B',26:'H100',27:'MI300X',28:'TPU'})[id]||world.cards[id]
function book(tab=0){
 const filter=categories[cardFilter][1]
 const filtered=cards.filter(c=>Array.isArray(filter)?filter.includes(c.kind):filter(c))
 const filters=tab===1?'<div class="card-filters">'+categories.map(([label],id)=>button('cardFilter',label,null,cardFilter===id?'on':'','data-id="'+id+'" aria-pressed="'+(cardFilter===id)+'"')).join('')+'</div>':''
 const tabs='<div class="tabs">'+['模型列传','术语牌谱','知识试炼'].map((k,i)=>button('tab',k,'',i===tab?'active':'','data-id="'+i+'"')).join('')+'</div>'
 const list=tab===1?filtered.map(c=>`<button class="entry" data-act="detail" data-id="${N+c.id}">${spell(c.id)}<section><strong style="color:${c.color}">${world.cards[c.id]}</strong>
 <small>${typeName(c)} · ${c.cost} 费 · ${c.n} 张</small><p>${game?.describe(c.id)||c.desc}</p></section></button>`):
 world.heroes.map(h=>`<button class="entry" data-act="detail" data-id="${h.id}"><div class="thumb">${portrait(h.id)}</div>
 <section><strong>${h.name}</strong> <b style="color:${h.color}">${h.skill}</b><small>${stories[h.id].maker}</small><p>「${stories[h.id].quote}」</p></section></button>`)
 const mastery=`<div class="master"><b>${known.size} / ${facts.length}</b><p>已答对的知识点</p>
 <div>${facts.map((_,i)=>button('detail',i<N?world.heroes[i].name:world.cards[i-N],known.has(i)?'check':'',known.has(i)?'earned':'','data-id="'+i+'"')).join('')}</div>
 ${mainButton('quiz','开始试炼','book')}<small>每次 3 题，优先抽取未掌握的知识点。进度保存在此浏览器。</small></div>`
 show('book','AI杀图鉴',tabs+filters+(tab===2?mastery:'<div class="catalog">'+list.join('')+'</div><p class="legend">'+(tab?'共 '+cards.length+' 种，'+deckSize+' 张。点开看战术与技术原理。':'点开阅读模型故事。角色、台词与技能均为游戏创作。')+'</p>'),true)
}
function detail(i){
 const f=facts[i],h=world.heroes[i],c=cards[i-N]
 const visual=h?'<div class="figure">'+portrait(i)+'<span class="epithet">'+EPITHETS[i]+'</span></div>':spell(i-N)
 show('detail',h?'模型列传':'术语牌谱',`<div class="profile">
 <aside>${visual}${h?hearts(h):''}</aside>
 <article>
 <strong style="color:${(h||c).color}">${h?h.name:world.cards[c.id]}</strong>
 <small>${h?f.maker:c.kind+' · '+c.cost+' 算力 · '+c.n+' 张'}</small>
 ${h?'<blockquote>「'+f.quote+'」</blockquote>':''}
 <h3>${h?f.topic:'技术原理'}</h3>
 <p>${h?f.story:f.lesson}</p>
 <h3>${h?h.skill:'牌面效果'} · ${h?info(h):game?.describe(c.id)||c.desc}</h3>
 <p>${h?f.tip:f.story}</p>
 <a href="${f.url}" rel="noopener noreferrer" target="_blank">阅读原始资料 ↗</a>
 </article></div>${h?voicePanel(i):''}<div class="choices">${button('tab','返回图鉴','book','dark','data-id="'+Number(!h)+'"')}
 ${!game&&mode!=='trial'&&h?button('use','选用 '+h.name,'check','gold','data-id="'+i+'"'):button('close','知道了','check','gold')}</div>`,true)
}
const moments=['enter','skill','death']
function voicePanel(i){
 const lines=moments.map((k,index)=>{
  const key=i+'-'+k
  if(!LINES[key])return ''
  return '<button class="line" data-act="listen" data-line="'+key+'" data-id="'+index+'" '+(!VOICES[key]?'disabled':'')+'><b>'+icon(VOICES[key]?'voice':'book')+['登场','技能','退场'][index]+'</b><span>'+LINES[key]+'</span></button>'
 })
 return '<div class="voice-panel">'+lines.join('')+'</div>'
}
function randomOrder(a){const r=a.slice();for(let j=r.length-1;j>0;j--){let k=Math.floor(Math.random()*(j+1));[r[j],r[k]]=[r[k],r[j]]}return r}
function quiz(recap=false){
 const list=recap?[...game.seen]:facts.map((_,i)=>i)
 questions=randomOrder(list).sort((a,b)=>Number(known.has(a))-Number(known.has(b))).slice(0,3)
 correct=0;qpos=0
 ask()
}
function ask(){
 if(qpos>=questions.length){
  show('quiz','试炼完成',`<div class="master"><b>${correct} / ${qpos}</b><p>本次答对 · 累计掌握 ${known.size} / ${facts.length} 个知识点</p><div class="choices">${button('quiz','再答三题','','dark')}${button('close',game?.over?'回到结算':'完成','check','gold')}</div></div>`)
  return
 }
 answered=false;choices=randomOrder([0,1,2])
 const f=facts[questions[qpos]]
 show('quiz','知识试炼',`<div class="quiz"><small>第 ${qpos+1} / ${questions.length} 题</small><h3>${f.question}</h3>
 ${choices.map((j,k)=>button('answer',String.fromCharCode(65+k)+'　'+f.answers[j],'','answer','data-id="'+k+'"')).join('')}
 <div class="feedback"></div></div>`)
}
function answer(k){
 if(answered)return
 answered=true
 const right=choices[k]===0, i=questions[qpos]
 if(right){correct++;known.add(i);settings.set('mastery3',JSON.stringify([...known]));ping('heal')}
 popup.querySelectorAll('.answer').forEach((el,n)=>{el.disabled=true;if(!choices[n])el.classList.add('right');else if(n===k)el.classList.add('wrong')})
 $('.feedback').innerHTML='<h3>'+(right?'答对了':'再记一下')+' · '+topic(i)+'</h3><p>'+facts[i].lesson+'</p>'+button('question',qpos+1===questions.length?'查看成绩':'下一题','next','gold')
}
function roster(kind='roster',group=0){
 const ally=kind==='partner',counter=kind==='counter'
 const excluded=ally?[chosen]:counter?[...series.used,series.next]:[]
 const domestic=[2,4,5,6,8,9,10,11,12,13,24,26,27]
 const pool=world.heroes.filter(h=>!excluded.includes(h.id)&&(!group||(group===3?h.id>=19&&h.id<24:group===4?h.id>=24:domestic.includes(h.id)===(group===1))))
 const tabs='<div class="tabs drafttabs">'+['全部','国内','海外','生图','视频'].map((s,i)=>button('filter',s,null,group===i?'active':'','data-id="'+i+'"')).join('')+'</div>'
 const intro=counter?'对方派出 '+world.heroes[series.next].name+' · '+info(world.heroes[series.next]):ally?'你已选 '+world.heroes[chosen].name+'，再选一位与之并肩作战。':'选择角色查看技能，再点击出战。'
 const tile=h=>'<button class="picktile '+(h.id===draft?'marked':'')+'" data-act="preview" data-id="'+h.id+'">'+portrait(h.id)+'<strong>'+h.name+'</strong><small>'+h.skill+'</small></button>'
 const h=pool.find(p=>p.id===draft)||pool.find(p=>p.id===chosen)||pool[0]
 draft=h.id
 show(kind,ally?'挑选队友':counter?'换将迎战':'全将一览',
 '<p class="legend">'+intro+'</p>'+tabs+'<div class="pool">'+pool.map(tile).join('')+'</div><div class="draftfoot"></div>',true)
 preview(h.id,false)
}
function preview(id,play=true){
 const h=world.heroes[id]
 draft=id
 if(play){
  ping()
  say(h,'enter',sound&&voices)
 }
 for(const el of document.querySelectorAll('.picktile'))el.classList.toggle('marked',+el.dataset.id===id)
 $('.draftfoot').innerHTML='<section><b>'+h.name+' · '+h.skill+'</b><small>'+info(h)+'</small></section>'+button('confirm',overlay==='partner'?'并肩出战':overlay==='counter'?'上擂应战':'选用此将','check','gold')
}
function prepare(){
 draft=null
 if(mode==='duo')return roster('partner')
 if(mode==='duel')series={points:[0,0],used:[],bouts:[],next:null,nextFirst:null}
 start()
}
let returnMode
function teachDialog(kind){
 lessonDialog(kind,{show,button,portrait,game})
}
function leaveLesson(play=false){
 popup.close();overlay=''
 mode=play?'identity':returnMode||'identity'
 returnMode=null
 if(play){series=null;start()}
 else renderLobby()
}
function start(companion=null,teaching=false){
 if(teaching){
  if(!game?.tutorial)returnMode=mode
  mode='identity';series=null;draft=null
 }
 clearTimeout(timer)
 popup.close();overlay='';selection=drops=null
 toast.classList.remove('show')
 game=teaching?newTutorial():mode==='trial'?newTrial(trialIndex):new Battle(chosen,mode,companion,loadout,null,series?.nextFirst)
 if(series){
  series.used.push(chosen,game.players[1].id)
  series.nextFirst=1-game.firstSeat
 }
 game.fallen=new Set()
 soundtrack()
 document.body.dataset.mode=mode
 document.body.className='playing'
 root.className=teaching?'battle tutoring':'battle'
 document.title='AI杀 · '+(teaching?'新手教学':format().title)
 ping('start')
 narrate(game.me,'enter',true)
 draw()
 schedule()
}
function role(p){
 const known=game.knows(game.me,p)
 return '<span class="identity" style="--camp:'+(known?camps[p.camp]:'#ddd9cd')+'">'+(known?titleOf(p):'身份未知')+'</span>'
}
function valid(){return !game.waiting&&!game.turn&&selection!==null&&!game.reason(selection)}
function skillButton(p){
 const locked=game.round<p.ready
 const armed=selection===SKILL
 const reading=game.pending||game.waiting||game.turn||drops||!p.hp
 const hint=reading?'点击查看武将列传':game.reason(SKILL)||(armed?'已选中 · 再次点击取消':'点击选择技能')
 return button('skill',p.skill,'star','power'+(armed?' armed':'')+(locked?' locked':'')+(reading?' observing':''),
  `aria-label="${p.skill}，${info(p)}，${locked?'冷却至第 '+p.ready+' 轮，':''}${hint}" aria-pressed="${armed}" data-hint="${hint}" ${p.skill.length>4?'data-long':''}`)
}
function fighter(p){
 const response=game.pending??game.waiting
 const saving=response?.kind==='save'&&response.target===p.i
 const target=valid()&&game.category(selection)!=='self'&&game.targets(selection).includes(p)&&(!game.tutorial||lesson(game,selection).id===p.i)
 const guidedAim=game.tutorial&&(selection===SKILL||game.me.hand[selection]===7?'查验':'攻击')
 const ally=p!==game.me&&game.knows(game.me,p)&&game.me.camp===p.camp
 const groupId=valid()?game.me.hand[selection]:null
 const affected=(groupId===13||groupId===14)&&game.group(groupId).includes(p)
 const klass=['fighter',affected?(groupId===13?'blast':'supply'):'',ally?'ally':'',p.i?'rival':'mine',target?'target':'',p===game.active?'acting':'',p.hp||saving?'':'out'].join(' ')
 return `<div class="${klass}" style="--accent:${p.color}" data-act="fighter" data-id="${p.i}" ${p.name.length>=9?'data-long':''}>
 <button class="fighter-hit" aria-label="${target?'选择目标':'查看'}${p.name}">
 <div class="avatar">${portrait(p.id)}</div>
 ${role(p)}
 <span class="count" title="手牌数">${icon('deck')}${p.hand.length}</span>
 <div class="buffs">${p.overfit?'<b class="sealed">过拟合</b>':''}${p.cache?'<b>缓存</b>':''}${p.reward?'<b>奖励</b>':''}${p.quant?'<b>减费</b>':''}${p.lost>=2&&p.hp?'<b>限流</b>':''}${p.armor?'<b>'+icon('guard')+p.armor+'</b>':''}${p.boost?'<b>攻 +1</b>':''}${p.muted?'<b>攻 −1</b>':''}</div>
 ${p.i&&p.hp&&game.me.hp?'<span class="seat">距'+game.distance(game.me,p)+'</span>':''}<div class="fightertext"><strong>${p.name}</strong>${hearts(p)}
 <div class="record">${p.hp?'<span>'+p.skill+'</span>':saving?'濒死':'已出局'}<span>${icon('gem')}${p.score}</span></div></div>
 ${affected?'<i class="aim">'+(groupId===13?'群攻':'群援')+'</i>':''}${target?'<i class="aim">'+(guidedAim||(selection===SKILL&&['echo','style','camera'].includes(game.me.effect)?(p.last==null?(game.me.effect==='echo'?world.cards[1]:'未出牌'):world.cards[p.last]):ally?'友军':icon('eye')))+'</i>':''}</button>
 ${p.i?'':skillButton(p)}
 ${mode==='trial'?'':gearBadge(game,p,spell)}</div>`
}
const responseCards={guard:[1,16],deny:[12],save:[2],duel:[0,5]}
// Compact reminder text. Selection and the glossary show exact targeting and limits.
const reminders={
 4:'复制一张随机手牌',5:'任意距离，伤害 2',6:'下次攻击伤害 +1',9:'轮流出攻击牌，先停受伤',
 11:'随机弃目标两张牌',12:'抵消谋略、侦察或过拟合',13:'群攻 1，避开已知友军',14:'己方各摸 1 张、护甲 +1',
 15:'拆一件装备，否则弃一张',16:'减伤 1，存活则回击 1',17:'下次造成伤害摸 2 张',18:'摸 1 张，下次付费减 1',
 19:'下回合算力 −1',20:'下回合算力 +1，多摸 2 张',
 21:'幻觉无视 1 点护甲',22:'自动拦截一次干扰',23:'发动技能补牌、加算力',24:'随机夺一张手牌',
 25:'首张谋略返 1 算力',26:'首次风暴或群攻减 1 费',27:'回合初缺牌，多摸 1 张',28:'侦察或强化可补牌',
 29:'上限 +2，装上摸 1 张',30:'结束时可回收幻觉',31:'技能触发联动摸牌',32:'每轮首次防御响应补牌'
}
function handCard(id,i){
 const c=cards[id],cost=game.cost(id,game.me),description=game.describe(id),selected=drops?drops.includes(i):i===selection
 const dim=game.waiting?true:game.pending?!responseCards[game.pending.kind].includes(id):!drops&&!game.turn&&game.reason(i)
 return `<button class="handcard ${selected?'raised':''} ${dim?'dim':''}" style="--tone:${c.color};--index:${i}" data-act="card" data-id="${i}" aria-label="${world.cards[id]}，${description}" data-kind="${typeName(c)}" data-card="${id}" title="${world.cards[id]} · ${description}" aria-pressed="${selected}">
 ${spell(id)}
 <b class="cost${cost<c.cost?' reduced':''}">${cost}</b><span class="kind">${typeName(c)}</span><i class="modeTag">${c.mode}</i>
 <div class="label"><strong>${faceName(id)}</strong><small>${reminders[id]||description}</small></div>
 ${drops&&selected?'<span class="dropmark">'+icon('check')+'</span>':''}</button>`
}
function openingHint(g){
 const p=g.me
 if(g.mode==='duo')return '与对座的 '+g.players[2].name+' 联手 · '+titleOf(g.players[(g.firstSeat+1)%4])+'开局护甲 +1'
 if(g.mode==='duel')return (g.firstSeat?'你':'对手')+'开局护甲 +1 · 五轮未决先比体力'
 if(matchMedia('(max-width:720px)').matches)return goal(p)
 return p.id===2?'先用「深度思考」验明身份，再选攻击目标':'点选手牌或发动「'+p.skill+'」'
}
function field(){
 const g=game,p=g.me,r=g.recent
 let title='',hint='',fact=p.id,buttons='',quote=''
 if(g.waiting){
  const seat=g.players[g.waiting.seat]
  title='等待 '+seat.name+' 响应'
  hint=g.waiting.kind==='save'?g.players[g.waiting.target].name+' 濒死，等待救援':(r?.name||'对局')+' · 结算中'
  fact=seat.id
 }else if(g.pending){
  const {kind,source,target,loss,answers}=g.pending
  const q=g.players[target]
  const [what,detail,k,pass,respond]={
    guard:[g.players[source].name+' · '+r.name,'将受 '+loss+' 点伤害'+(answers?.includes(16)?' · 反向传播减伤 1，存活则回击':'，可减伤 1'),N+(answers?.[0]??1),'承受伤害','事实核查 −1'],
    save:[(q.i?q.name:'你')+' 濒死','打出微调，救回 1 点体力',N+2,'放弃救援','微调救援'],
    deny:[g.players[source].name+' · '+r.name,g.describe(r.id),N+12,'让其生效','打出拒答'],
    duel:['对抗训练 · '+g.players[source].name+' 发起应战','选择攻击牌继续，或承受 1 点伤害',N+9,'停止应战','打出攻击牌']
  }[kind]
  title=what;hint=detail;fact=k
  buttons=button('pass',pass,'','dark')+(kind==='guard'?answers.map((id,n)=>button('block',world.cards[id],id===16?'fight':'guard',n?'dark':'gold','data-id="'+p.hand.indexOf(id)+'"')).join(''):button('block',respond,'guard','gold'))
 }else if(drops){
  title='弃牌阶段'
  const n=p.hand.length-g.limit
  hint='手牌上限 '+g.limit+'，请选 '+n+' 张弃置（已选 '+drops.length+' 张）'
  buttons=button('cancel','返回','','dark')+button('drop','确认弃牌','check','gold',drops.length!==n?'disabled':'')
 }else if(selection!==null){
  const skill=selection===SKILL,c=cards[p.hand[selection]],problem=g.reason(selection)
  fact=skill?p.id:c.id+N
  title=(skill?p.skill:world.cards[c.id])+' · '+(skill?p.desc:g.describe(c.id))
  hint=problem||(g.category(selection)==='self'?'作用于自己':!skill&&c.id===0?'点击金框目标 · 射程 '+(p.bow?2:1):'点击金框角色选择目标')
  if(!problem&&!skill){
   if(c.id===13||c.id===14){
    const group=g.group(c.id)
    hint=(c.id===13?'将攻击 ':'将支援 ')+group.length+' 人'+(group.some(q=>!g.knows(p,q))?' · 可能误伤友军':' · 见标记')
   }else if(c.kind==='装备'){
    const old=g.equipment(p).find(id=>typeName(cards[id])===typeName(c))
    hint=typeName(c)+'槽 · '+(old===undefined?'确认装配':'替换「'+world.cards[old]+'」')
   }
   if(g.cost(c.id,p)<c.cost)hint+=' · 已减 '+(c.cost-g.cost(c.id,p))+' 费'
  }
  buttons=button('cancel','取消','','dark')
  if(!problem&&g.category(selection)==='self')buttons+=button('apply',skill&&g.options().length?'选择手牌':'确认使用','check','gold')
 }else if(r){
  const q=g.players[r.target],src=g.players[r.source]
  fact=r.id===SKILL?src.id:r.id+N
  title=src.name+'「'+r.name+'」'+(src===q?'':' → '+q.name)
  hint=r.info+(!src.i&&r.kind==='scan'&&src.camp===q.camp?' · 友军':'')+(q.hp&&q.lost===2&&r.kind==='hit'?' · 已限流':'')
  if(r.targets&&[13,14].includes(r.id))title=src.name+'「'+r.name+'」 · '+r.targets.length+' 人'
  if(r.id===SKILL)quote=stories[src.id].quote
 }else if(mode==='trial'){
  title='一回合击败 '+g.players[1].name
  hint=trials[trialIndex].brief
 }else if(g.round===1&&g.turn===g.firstSeat){
  const lead=g.active
  fact=lead.id
  quote=stories[fact].quote
  if(g.turn){
   title=(mode==='identity'?'主帅 ':'')+lead.name+' 先手'
   hint=mode==='duel'?'你是后手 · 起始护甲 +1':'你是'+titleOf(p)+' · 第 '+(g.order(p)+1)+' 位行动'
  }else{
   title=mode==='duel'?'你先手 · '+(g.online?'单局决胜':'三局两胜'):'你是'+titleOf(p)+' · 先手'
   hint=openingHint(g)
  }
 }else if(!g.turn){
  title=g.round===1?'你的回合 · '+(mode==='duel'?'后手':titleOf(p)):'你的回合 · 已摸 '+g.turnDraw+' 张牌'
  hint=g.round===1?openingHint(g):'选择手牌或发动专属技能'
  quote=stories[p.id].quote
 }else{
  title=g.active.name+' 的回合'
  fact=g.active.id
  hint=p.hp?'正在行动…':'你已出局 · 观战中'
  quote=stories[fact].quote
 }
 // An equipped card can trigger between turns, including while defending.
 const gear=!buttons&&selection===null&&g.activations.find(event=>!event.seat)
 if(gear){
  fact=N+gear.id
  quote=''
 }
 if(g.tutorial)return coachField(lesson(g,selection),buttons)
 return `<div class="message" aria-live="polite"><b>${title}</b><span>${hint}</span></div>
 ${buttons?'<div class="choices">'+buttons+'</div>':quote?'<div class="quote">「'+quote+'」</div>':''}
 <button class="insight" data-act="detail" data-id="${fact}">${icon('book')}<span><b>${fact<N?stories[fact].topic:world.cards[fact-N]}</b>　${gear?'<em class="activation">已触发 · '+gear.info+'</em>　':''}${facts[fact].lesson}</span>${icon('next')}</button>`
}
function banner(p){
 const points=series.points[p.i]
 return '<div class="tourney" style="--camp:'+camps[p.camp]+'"><small>'+titleOf(p)+'</small><b>'+points+'</b><span>'+[0,1].map(j=>'<i class="'+(points>j?'won':'')+'">'+icon('gem')+'</i>').join('')+'</span><strong>'+p.name+'</strong></div>'
}
function trialFlank(left){
 const t=trials[trialIndex]
 return left?'<div class="tourney stageNo"><small>第 '+(trialIndex+1)+' 关</small><strong>'+t.title+'</strong><span>一回合制胜</span></div>':
 '<div class="tourney assist">'+button('hint','破局提示','eye','dark')+button('restart','重新挑战','switch','dark')+'</div>'
}
function draw(){
 const g=game,p=g.me,caption=$('#caption')
 const count=p.hand.length
 hideGearHint()
 const turn=!g.turn&&!g.over&&!g.pending&&!g.waiting&&p.hp>0
 const playable=turn&&[SKILL,...p.hand.keys()].some(i=>!g.reason(i))
 root.innerHTML=head()+`
 <button class="scorebar" data-act="objective" title="${mode==='trial'?'查看关卡提示':'查看目标与行动顺序'}"><b>第 ${g.round} / ${g.maxRounds} 轮</b><i></i><span class="own-role" style="color:${camps[p.camp]}">${titleOf(p)}${icon('next')}</span>
 <span class="team">射程 ${p.bow?2:1} · 战功 ${p.score}${p.camp===2?'/5':''}</span>
 <i></i><span class="goal">${mode==='trial'?'一回合击败对手':goal(p)}</span></button>
 <section class="rivals">${series?banner(p):mode==='trial'?trialFlank(true):''}${g.players.slice(1).map(fighter).join('')}${series?banner(g.players[1]):mode==='trial'?trialFlank(false):''}</section>
 <section class="field">${field()}</section>
 <section class="table">
 <div class="home">${fighter(p)}</div>
 <div class="middle"><div class="hand ${count>5?"crowd":""} ${count>8?"many":""}" style="--n:${count}">${p.hand.map(handCard).join('')||'<small>暂无手牌</small>'}</div>
 <div class="handfoot">${icon('deck')}手牌 ${count} / ${g.handLimit(p)}<i></i>牌堆 ${g.deck.remaining()}<i></i>弃牌 ${g.bin.length}</div></div>
 <div class="actions">
 <small>${g.pending?'等待响应':g.waiting?'等待对方响应':turn?'你的回合':g.active.name+' 行动中'}</small>
 <div class="energy">${icon('bolt')}算力 <b>${turn?g.ap:'–'}</b></div>
 ${button('end',turn?mode==='trial'?'结束挑战':'结束回合':'等待中','next','gold end '+(!playable&&turn?'important':''),turn&&!drops?'':'disabled')}
 ${button('detail','我的列传','book','dossier','data-id="'+p.id+'"')}
 </div></section>`
 $('.field').insertBefore(caption,$('.field .insight'))
 if(g.tutorial)highlight(root,lesson(g,selection))
}
function effect(){
 const g=game,r=g.recent
 if(!r)return
 const fallen=g.players.find(p=>!p.hp&&!g.fallen.has(p.id)&&!((g.pending??g.waiting)?.kind==='save'&&(g.pending??g.waiting).target===p.i))
 if(fallen){g.fallen.add(fallen.id);narrate(fallen,'death',true)}
 else if(r.id===SKILL)narrate(g.players[r.source],'skill',!r.source)
 if(sound)cue(r.id===SKILL?'magic':r.kind==='magic'?'play':r.kind,r.id===SKILL ? .84+g.players[r.source].id%8*.05 : 1)
 const from=$('.fighter[data-id="'+r.source+'"]'),to=$('.fighter[data-id="'+r.target+'"]')
 if(!to||matchMedia('(prefers-reduced-motion: reduce)').matches)return
 if(r.targets&&[13,14].includes(r.id))for(const seat of r.targets){
  const hit=$('.fighter[data-id="'+seat+'"] .avatar')
  const tone=r.id===13?'#ff7849':'#66ffde'
  hit?.animate([{boxShadow:'0 0 0 0 '+tone,filter:'brightness(1)'},{boxShadow:'0 0 24px 4px '+tone,filter:'brightness(1.55)'},{boxShadow:'0 0 1px 0 transparent',filter:'brightness(1)'}],{duration:720/speed,delay:seat*56/speed})
 }
 const a=from.getBoundingClientRect(),b=to.getBoundingClientRect()
 const x=b.x+b.width/2,y=b.y+b.height*.44
 if(r.id>=0){
  const tile=document.createElement('div')
  tile.className='fling'
  tile.innerHTML=spell(r.id)+'<b>'+r.name+'</b>'
  tile.style.cssText='left:'+x+'px;top:'+y+'px'
  root.append(tile)
  const dx=a.x+a.width/2-x,dy=a.y+a.height*.44-y
  tile.animate([{opacity:.2,transform:'translate(-50%,-50%) translate('+dx+'px,'+dy+'px) rotate(-18deg) scale(.25)'},{opacity:1,offset:.48,transform:'translate(-50%,-80%) translate('+(dx*.35)+'px,'+(dy*.35)+'px) rotate(8deg) scale(1)'},{opacity:0,transform:'translate(-50%,-50%) scale(.45)'}],{duration:540/Math.sqrt(speed)}).finished.then(()=>tile.remove())
 }
 if(from!==to){
  const dx=a.x+a.width/2-x,dy=a.y+a.height*.46-y
  const beam=document.createElement('div')
  beam.className='beam '+r.kind
  beam.style.cssText='left:'+x+'px;top:'+y+'px;transform:rotate('+Math.atan2(dy,dx)+'rad);width:'+Math.hypot(dx,dy)+'px'
  root.append(beam)
  beam.animate([{clipPath:'inset(0 0 0 100%)'},{clipPath:'inset(0)'},{clipPath:'inset(0 100% 0 0)'}],{duration:390/speed}).finished.then(()=>beam.remove())
 }
 if(r.id===SKILL)skillFX({root,h:g.players[r.source],x,y,speed,from,to})
 const tag=document.createElement('div')
 tag.className='pop '+r.kind;tag.innerText=r.info
 tag.style.cssText='left:'+x+'px;top:'+y+'px'
 root.append(tag)
 const margin=tag.offsetWidth/2+5
 tag.style.left=Math.max(margin,Math.min(innerWidth-margin,x))+'px'
 tag.animate([{opacity:0,transform:'translate(-50%,0)'},{opacity:1,offset:.14},{opacity:1,offset:.78},{opacity:0,transform:'translate(-50%,-170%)'}],{duration:980/Math.sqrt(speed)}).finished.then(()=>tag.remove())
 if(r.kind==='hit')to.animate([{translate:'0'},{translate:'5px'},{translate:'-5px',filter:'brightness(1.5)'},{translate:'0'}],{duration:280})
}
function schedule(){
 clearTimeout(timer)
 if(!game||popup.open||game.pending)return
 if(game.over){timer=setTimeout(result,640);return}
 if(game.online||!game.turn&&game.me.hp)return
 timer=setTimeout(()=>{
  if(popup.open||!game)return
  if(game.tutorial)tutorMove(game)
  else autoMove(game)
  draw()
  if(game.recent)effect()
  else if(!game.turn)ping('start')
  schedule()
 },(game.recent?1130:game.round===1&&game.turn===game.firstSeat?1900:490)/(game.me.hp?speed:3))
}
function practiceAllows(action,id){
 if(!game?.tutorial||tutorAllows(game,selection,action,id))return true
 const coach=$('.coach')
 if(coach){
  const step=lesson(game,selection)
  const aim=root.querySelector('.guided')
  if(aim){
   const label=step.action==='fighter'?game.players[step.id].name:
    step.action==='card'?world.cards[game.me.hand[step.id]]:aim.innerText.trim().replace(/\s+/g,'')
   if(label)coach.querySelector('strong').textContent='请点「'+label+'」'
  }
  coach.classList.remove('remind')
  void coach.offsetWidth
  coach.classList.add('remind')
 }
 return false
}
function select(index){
 if(!practiceAllows(index===SKILL?'skill':'card',index))return
 if(game.pending){if(responseCards[game.pending.kind].includes(game.me.hand[index]))react(true,index);else notify('请选择可响应的手牌');return}
 if(game.waiting||game.pending||game.turn||game.over||!game.me.hp)return
 if(drops){
  if(index===SKILL)return
  if(drops.includes(index))drops.splice(drops.indexOf(index),1)
  else if(drops.length<game.me.hand.length-game.limit)drops.push(index)
  else return notify('已选够弃牌，再点一次可取消')
 }else selection=selection===index?null:index
 ping();draw()
}
function options(){
 const p=game.me
 const note={sculpt:'选择一张图牌，获得 1 点护甲并摸 2 张牌',paint:'选择要生成的图牌，再摸一张牌',agent:'选择一张工具牌，另得 1 点算力',mix:'选择一对专家，获得对应的两张牌',protect:'选 1 张手牌弃掉，摸 1 张牌并获得 1 点护甲',retrieve:'取回最近三张弃牌中的一张，最新的排在前面'}
 show('options',p.skill,`<p class="legend">${note[p.effect]||p.desc}</p><div class="options">${game.options().map((group,i)=>
 '<button class="entry" data-act="option" data-id="'+i+'">'+group.map(id=>spell(id)).join('')+'<section><b>'+group.map(id=>world.cards[id]).join(' + ')+'</b><small>'+group.map(id=>game.describe(id)).join(' · ')+'</small></section></button>').join('')}</div>`)
}
function apply(target,option){
 if(!valid()||!practiceAllows(game.category(selection)==='self'?'apply':'fighter',target))return
 if(selection===SKILL&&game.options().length&&option===undefined){options();return}
 const q=game.players[target]
 if(game.me.hand[selection]===15&&option===undefined&&game.targets(selection).includes(q)&&!q.sandbox){
  const items=game.equipment(q)
  if(items.length>1){
   show('prune','模型剪枝','<p class="legend">选一件装备，从 '+q.name+' 的军备中拆除</p><div class="options">'+items.map((id,k)=>
    '<button class="entry" data-act="prune" data-id="'+(target*10+k)+'">'+spell(id)+'<section><b>'+world.cards[id]+'</b><small>'+game.describe(id)+'</small></section></button>').join('')+'</div>')
   return
  }
 }
 if(game.online){
  if(!game.targets(selection).includes(q))return notify('请选择发光的角色')
  return lan.submit({kind:'play',index:selection,target,option})
 }
 if(!game.play(selection,target,option)){
  if(q.lost>=2)return notify(q.name+' 已限流，本轮不能再被攻击')
  if(game.me.hand[selection]===0&&game.distance(game.me,q)>1&&!game.me.bow)return notify('距离太远，可以先装备长弓')
  return notify('请选择发光的角色')
 }
 selection=null;draw();effect();schedule()
}
function react(block,choice){
 if(game.online)return lan.submit({kind:'react',block,choice})
 if(!game.react(block,choice))return
 draw();effect();schedule()
}
function end(){
 if(game.turn||game.pending||game.waiting||game.over)return
 selection=null
 if(mode==='trial'){
  show('yield','结束挑战','<p class="legend">本关限一回合，结束后将判定本次挑战失败。</p><div class="choices">'+button('close','继续思考','','dark')+button('giveup','查看解法','','gold')+'</div>')
  return
 }
 if(!drops&&game.me.hand.length>game.limit){drops=[];draw();return}
 if(game.online)return lan.submit({kind:'end',drops:drops||[]})
 if(game.end(drops||[])){
  drops=null;ping('play');draw();schedule()
 }
}
function objective(g){
 const p=g.me,lead=g.players[g.firstSeat]
 const rule=g.tutorial?'教学由你先手。正式身份局由主帅先手。':
  g.openTeams?g.opening(p):'主帅 '+lead.name+' 先手。'+(p.camp===2?(p.marked.length?'已伤及'+p.marked.map(n=>world.factions[n]).join('、'):'命中阵营')+' '+p.marked.length+' / 2 · 战功 '+p.score+' / 5':'误伤友军会互相亮明身份。')
 const seats=g.players.slice().sort((a,b)=>g.order(a)-g.order(b))
 return `<h3>${titleOf(p)} · ${p.name}</h3><p>${goal(p)}</p>
 <ol class="turn-order" aria-label="本局行动顺序">${seats.map((q,i)=>{
  const out=!q.hp&&(g.pending??g.waiting)?.target!==q.i
  return `<li ${q===g.active?'aria-current="step"':''} class="${out?'out':''}">
   <small>${!i?'先手':'第 '+(i+1)+' 位'}</small>
   <div>${portrait(q.id)}</div><strong>${q.i?q.name:'你'}</strong>
   <span>${out?'已出局':q===g.active?'行动中':''}</span>
  </li>`
 }).join('')}</ol><p>${rule}</p>`
}
function report(){
 show('log','对局战报','<article class="log">'+game.log.slice().reverse().map(e=>'<p><b>第 '+e.round+' 轮</b>'+e.text+(e.fact!==undefined?button('detail','原理','book','find','data-id="'+e.fact+'"'):'')+'</p>').join('')+'</article>')
}
function trialLesson(){
 const t=trials[trialIndex]
 show('hint',t.title,'<article><h3>本回合击败 '+game.players[1].name+'</h3><p>'+t.brief+'</p><h3>破局提示</h3><p>'+t.hint+'</p></article><div class="choices">'+button('restart','重新挑战','switch','dark')+button('close','继续挑战','fight','gold')+'</div>')
}
function trialResult(win){
 if(win){cleared.add(trialIndex);settings.set('trials',JSON.stringify([...cleared]))}
 const next=trials.findIndex((_,i)=>i>trialIndex&&!cleared.has(i))
 const nextTrial=next<0?trials.findIndex((_,i)=>!cleared.has(i)):next
 const main=win&&nextTrial>=0?button('advance','下一关','next','gold','data-id="'+nextTrial+'"'):button('restart','重试此关','switch','gold')
 presentTrial({game,win,trials,trialIndex,cleared,main,show,button,portrait,icon,stories,world})
}
function result(){
 const g=game,w=g.over.camp,win=g.me.camp===w
 const mvp=g.players.slice().sort((a,b)=>b.score-a.score)[0]
 const highlights=g.log.filter(e=>/救回|出局[，。]|受到 .*点伤害/.test(e.text)).slice(-2)
 if(!g.announced){
  soundtrack();g.announced=true;ping(w===-1?'play':win?'win':'lose')
  if(series&&w!==-1){
   series.points[w]++
   series.bouts.push([g.me.name,g.players[1].name,w])
   series.next=randomOrder(world.heroes.filter(h=>!series.used.includes(h.id)))[0].id
  }
 }
 if(g.tutorial){
  if(win)settings.set('graduated','yes')
  return teachDialog('done')
 }
 if(mode==='trial')return trialResult(win)
 const more=series&&!series.points.includes(2)
 const verdict=w===-1?'平局':g.online&&mode==='duel'?(win?'对决获胜':'对决惜败'):series?(more?(win?'此局胜':'此局负'):win?'夺擂成功':'擂台惜败'):win?'阵营获胜':'惜败'
 const continuation=g.online?(lan.room.host?button('netBack','返回房间','people','gold'):button('netView','等待房主','people','gold')):more?button('continue',w===-1?'原将重赛':'换将再战','fight','gold'):button('restart',series?'再战一擂':'再来一局','fight','gold')
 presentResult({game:g,series,mode,win,more,verdict,continuation,highlights,mvp,show,button,portrait,role,icon,stories,world})
}
function dismiss(){
 if(overlay==='teachDone'){leaveLesson();return}
 if(overlay==='result'){
  if(game?.online){lan.leave();return}
  if(series&&!series.points.includes(2)){act('back');return}
  popup.close();overlay='';renderLobby();return
 }
 close()
}
const lan=createLan({show,button,icon,portrait,current:()=>({hero:chosen,mode}),notify,
 preview:id=>say(world.heroes[id],'enter',sound&&voices,true,true),
 reset(){
  if(popup.open)popup.close()
  overlay='';selection=drops=null
  renderLobby()
 },
 update(next,first,same,hostChanged){
  if(same&&game?.online){
   if(game.over&&overlay==='result'&&hostChanged)result()
   else if(!game.over)notify('房间状态已更新 · 点击房间码查看')
   return
  }
  clearTimeout(timer)
  const previous=game
  if(!first)next.fallen=previous.fallen
  if(first||next.over||next.pending||!next.turn&&previous?.turn){
   popup.close();overlay=''
  }
  game=next;mode=next.mode;series=null;draft=null;selection=drops=null
  if(first){
   chosen=game.me.id
   document.title='AI杀 · '+format().title+' · '+lan.room.code
   document.body.dataset.mode=mode
   document.body.className='playing'
   root.className='battle'
   soundtrack();ping('start');narrate(game.me,'enter',true)
  }
  draw()
  if(!first){
   if(overlay==='objective')$('.objective').innerHTML=objective(game)
   if(overlay==='gearSlot')act('gearSlot',+$('.g-compare').dataset.code)
   if(overlay==='gear')act('gear',+$('.g-seat[aria-pressed=true]').dataset.id)
   if(game.recent)effect()
   else if(!game.turn)ping('start')
  }
  schedule()
 }
})
function netView(){
 const room=lan.room
 const players=game.players.map(p=>{
  const seat=(p.i+room.seat)%game.players.length,peer=room.peers[seat]
  return '<p><b>'+(seat+1)+' 席　'+p.name+(p.i?'':'（你）')+'</b>　'+(!peer?'电脑':peer.online?peer.host?'房主':'在线':'离线 · 等待重连或托管')+'</p>'
 }).join('')
 show('netView','房间 '+room.code,'<article><h3>'+format().title+' · 局域网</h3>'+players+'</article><div class="choices">'+button('back','离开房间','back','dark')+button('close','继续对局','fight','gold')+'</div>')
}
function act(action,i){
 if(!popup.open&&!practiceAllows(action,i))return
 if(lan.action(action,i))return
 if(action==='netView')return netView()
 if(equipmentUI({game,mode,show,button,icon,portrait,spell,loadout,detail,close,selectGear})(action,i))return
 switch(action){
 case 'tutorial':teachDialog('intro');break
 case 'teachStart':case 'teachAgain':start(null,true);break
 case 'teachLobby':leaveLesson();break
 case 'teachPlay':leaveLesson(true);break
 case 'pick':if(i===chosen)detail(i);else pick(i);break
 case 'prev':pick(chosen-1);break
 case 'next':pick(chosen+1);break
 case 'mode':mode=formats[i].id;renderLobby();ping('play');if(mode!=='trial')notify(format().intro);break
 case 'chapter':changeTrial(i);break
 case 'advance':trialIndex=i;start();break
 case 'hint':trialLesson();break
 case 'giveup':game.finish(1,'未能破阵');result();break
 case 'roster':draft=chosen;roster();break
 case 'filter':roster(overlay,i);break
 case 'preview':preview(i);break
 case 'random':pick(chosen+1+Math.floor(Math.random()*(N-1)));break
 case 'confirm':
  if(overlay==='partner')start(draft)
  else if(overlay==='counter'){chosen=draft;start(series.next)}
  else{popup.close();overlay='';pick(draft)}
  break
 case 'continue':
  if(game.over.camp===-1){series.used.splice(-2);start(game.players[1].id)}
  else{draft=null;roster('counter')}
  break
 case 'start':case 'restart':prepare();break
 case 'unmute':
  sound=true;awaken();settings.set('sound','on');$('header').outerHTML=head();$('.mute-note')?.remove()
  act('listen',i);break
 case 'listen':{
  const id=+$('.line').dataset.line.split('-')[0]
  if(!sound){
   const el=$('.line')
   if(!$('.mute-note'))el.parentElement.insertAdjacentHTML('afterend','<p class="mute-note legend">已全局静音。'+button('unmute','开启声音并试听','music','find','data-id="'+i+'"')+'</p>')
   else $('[data-act="unmute"]').dataset.id=i
   return
  }
  say(world.heroes[id],moments[i],true,true);break
 }
 case 'music':
  scoreOn=!scoreOn
  settings.set('music',scoreOn?'on':'off')
  soundtrack()
  notify(!scoreOn?'已关闭背景音乐':sound?'正在播放《'+(game&&!game.over?'鸣阵':'帷幄')+'》':'已开启背景音乐，当前全局静音')
  $('header').outerHTML=head();break
 case 'voices':
  voices=!voices;cut()
  settings.set('voices',voices?'on':'off')
  notify(!voices?'角色配音已关，保留字幕':sound?'已开启角色配音':'已开启配音，当前全局静音')
  $('header').outerHTML=head()
  if(voices&&sound&&!game)narrate(world.heroes[mode==='trial'?trials[trialIndex].hero:chosen],'enter',true)
  break
 case 'use':close();pick(i);break
 case 'sound':sound=!sound;if(!sound)mute();else awaken();settings.set('sound',sound?'on':'off');ping();$('header').outerHTML=head();break
 case 'full':(document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>notify('当前环境不支持全屏'));break
 case 'objective':
  if(mode==='trial')trialLesson()
  else show('objective','本局行动顺序','<article class="objective">'+objective(game)+'</article><div class="choices">'+button('rules','查看规则','book','dark')+button('close','继续对局','','gold')+'</div>')
  break
 case 'rules':rules();break
 case 'book':cardFilter=0;book();break
 case 'cardFilter':cardFilter=i;book(1);break
 case 'tab':book(i);break
 case 'detail':detail(i);break
 case 'quiz':quiz();break
 case 'recap':quiz(true);break
 case 'question':qpos++;ask();break
 case 'answer':answer(i);break
 case 'close':dismiss();break
 case 'log':report();break
 case 'speed':speed=speed===1?2:1;$('header').outerHTML=head();schedule();break
 case 'back':
  if(game.tutorial)return teachDialog('pause')
  if(game.online){
   show('back','离开房间','<p class="legend">离开后，电脑会接管你的席位。本局无法重新加入。</p><div class="choices">'+button('close','继续对局','','dark')+button('netLeave','确认离开','back','gold')+'</div>')
   break
  }
  show('back',game.online?'离开房间':game.tutorial?'暂停教学':mode==='trial'?'返回选关':'返回选人','<p class="legend">本局进度会丢失，确定离开吗？</p><div class="choices">'+button('close','继续对局','','dark')+button('lobby','离开本局','','gold')+'</div>');break
 case 'lobby':if(game?.online){lan.leave();break}popup.close();overlay='';renderLobby();break
 case 'skill':if(game.pending||game.waiting||game.turn||drops||!game.me.hp)detail(game.me.id);else select(SKILL);break
 case 'card':if(game.turn&&!game.pending)detail(game.me.hand[i]+N);else select(i);break
 case 'fighter':
  if(valid()&&game.category(selection)!=='self')apply(i)
  else if(selection!==null&&game.reason(selection))notify(game.reason(selection))
  else detail(game.players[i].id)
  break
 case 'end':case 'drop':end();break
 case 'cancel':selection=drops=null;draw();break
 case 'apply':apply(0);break
 case 'prune':popup.close();overlay='';apply(Math.floor(i/10),i%10);break
 case 'option':popup.close();overlay='';apply(0,i);break
 case 'block':case 'pass':react(action==='block',Number.isInteger(i)?i:undefined);break
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cut()})
document.addEventListener('click',e=>{
 const el=e.target.closest('[data-act]')
 if(!el||el.disabled||el.closest('.off')||el.dataset.act==='fighter'&&e.target.closest('.g-badge'))return
 if(game?.over&&!popup.open)return
 awaken()
 act(el.dataset.act,Number(el.dataset.id))
})
popup.addEventListener('cancel',e=>{e.preventDefault();dismiss()})
popup.addEventListener('click',e=>{
 if(e.target===popup&&(e.clientX<popup.getBoundingClientRect().left||e.clientX>popup.getBoundingClientRect().right||e.clientY<popup.getBoundingClientRect().top||e.clientY>popup.getBoundingClientRect().bottom)&&overlay!=='result')close()
})
document.addEventListener('fullscreenchange',()=>{$('header').outerHTML=head()})
document.addEventListener('keydown',e=>{
 if(popup.open||game?.over||e.metaKey||e.altKey||e.ctrlKey||e.repeat)return
 awaken()
 if(!game){
  if(e.key==='ArrowLeft')mode==='trial'?changeTrial(trialIndex-1):pick(chosen-1)
  if(e.key==='ArrowRight')mode==='trial'?changeTrial(trialIndex+1):pick(chosen+1)
  if(e.key==='Enter'&&!e.target.closest('button'))prepare()
 }else if(e.key==='Escape'){
  if(selection!==null||drops)act('cancel');else act('back')
 }else if(/^[1-9]$/.test(e.key)&&+e.key<=game.me.hand.length)select(+e.key-1)
})
renderLobby()
if(location.search==='?tutorial=1')teachDialog('intro')
else lan.init()

// Dragging previews the same legal targets as tapping. Releasing outside cancels.
let drag
document.addEventListener('pointerdown',e=>{
 const card=e.target.closest('.handcard')
 if(!card||!e.isPrimary||e.button!==0||!game||game.turn||game.pending||game.waiting||game.over||drops||popup.open)return
 const i=Number(card.dataset.id)
 if(game.reason(i)||game.category(i)==='self'||game.tutorial&&!tutorAllows(game,selection,'card',i))return
 drag={i,px:e.clientX,py:e.clientY,pointer:e.pointerId,card,active:false}
})
document.addEventListener('pointermove',e=>{
 if(!drag||drag.pointer!==e.pointerId)return
 if(!drag.active){
  if(Math.hypot(e.clientX-drag.px,e.clientY-drag.py)<10)return
  drag.active=true
  selection=drag.i
  drag.clone=drag.card.cloneNode(true)
  drag.clone.className='handcard floating'
  drag.clone.removeAttribute('data-act')
  draw()
  root.append(drag.clone)
 }
 drag.clone.style.left=e.clientX+'px'
 drag.clone.style.top=e.clientY+'px'
 $('.aiming')?.classList.remove('aiming')
 document.elementFromPoint(e.clientX,e.clientY)?.closest('.target .fighter-hit')?.closest('.target')?.classList.add('aiming')
})
function release(e){
 if(!drag||drag.pointer!==e.pointerId)return
 const move=drag;drag=null
 if(!move.active)return
 move.clone.remove()
 const q=e.type==='pointerup'&&document.elementFromPoint(e.clientX,e.clientY)?.closest('.target .fighter-hit')?.closest('.target')
 if(q&&selection===move.i)apply(+q.dataset.id)
 else {selection=null;draw()}
}
document.addEventListener('pointerup',release)
document.addEventListener('pointercancel',release)
