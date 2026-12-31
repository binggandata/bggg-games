import {sfx} from './sound'
import {lessons,practiceSpawns} from './lessons'
const keyNames={left:'A',right:'D',down:'S',jump:'W',attack:'J',special:'K',rise:'I',shield:'L',grab:'U'}
const touchNames={left:'←',right:'→',down:'↓',jump:'跃',attack:'攻',special:'术',rise:'遁',shield:'防',grab:'投'}
const pads=()=>document.querySelectorAll('#touch .pad')
function highlight(keys=''){
 for(const pad of pads())pad.classList.toggle('needed',keys.split(' ').includes(pad.dataset.act))
}
export function hideMentor(){
 const panel=document.getElementById('mentor')
 panel.hidden=true;panel.replaceChildren()
 document.getElementById('match').classList.remove('learning','drilling')
 highlight()
}
function reminder(s,area,h){
 const [p,q]=s.fighters
 const inward=p.position.x<0?'right':'left'
 if(s.suddenDeath)return ['决胜局','击中就可能决胜。先用护盾挡住进攻。','shield']
 if(s.phase==='countdown')return ['实战开始','每人两命。把陪练击出场外两次。','']
 if(p.state==='ko'||p.respawnFrames)return ['准备返场','落地后还有短暂无敌时间，找机会反击。','']
 if(p.ledge)return ['抓住边缘','向场内跳，重新站稳。',inward+' + jump']
 if((!p.grounded&&Math.abs(p.position.x)>area.length/2)||p.position.y<0){
  if(p.jumpsRemaining&&!p.grounded)return ['空中自救','朝主台再跳一次，然后用回场技。',inward+' + jump']
  return ['尽快回场','朝场内施展'+h.arts[2].label+'，按住方向。',inward+' + rise']
 }
 if(p.grabTarget!=null)return ['投掷','抓住了！选择方向把对手扔出去。','left / right']
 if(p.shield<p.maxShield*.26)return ['护盾不足','先松开护盾，拉开距离等它恢复。','left / right']
 if(q.state==='ko'||q.respawnFrames)return ['守住主台','对手刚复活时暂时无敌，留好距离。','']
 if(s.remainingTimeMs<=10000)return ['最后十秒','剩余命数多的一方获胜，平局进入决胜。','']
 if(p.percent>=90&&s.frame%300<165)return ['小心击飞','你的百分比很高，远离边缘，及时防御。','shield']
 if(q.percent>=65)return ['击飞机会','同时按方向和攻击，按住攻击蓄力再松开。',(q.position.x<p.position.x?'left':'right')+' + attack']
 if(q.state==='shield')return ['破防','靠近后抓住对手，再按方向投出。','grab']
 if(q.position.y-p.position.y>125)return ['追上高台','跳起后再跳一次，追到对手所在的平台。','jump · jump']
 if(p.grounded&&p.position.y-q.position.y>130)return ['向下追击','在浮台上按下，可以直接穿到下一层。','down']
 if(Math.abs(p.position.x-q.position.x)>260)return ['远处消耗','面朝对手，松开方向键，施展'+h.arts[0].label+'。','special']
 return ['近身对拼','点按攻击。受击百分比越高，越容易被打飞。','attack']
}

export function makeMentor(hero,arena,practice,callbacks){
 const panel=document.getElementById('mentor')
 const padMode=matchMedia('(pointer:coarse),(max-width:1050px)')
 const book=lessons(hero)
 const index=practice??book.length,lesson=book[index]
 const ready=practice!==null&&!lesson
 let age=0,history={},done=0,displayed='',lastHelp=-100,previous
 const match=document.getElementById('match')
 match.classList.add('learning');match.classList.toggle('drilling',practice!==null)
 panel.hidden=false
 panel.className=practice===null?'live-tip':'practice-tip'
 panel.dataset.lesson=lesson?.id??(ready?'ready':'duel')
 panel.innerHTML=`<div class="coach-copy" aria-live="polite">
   <div class="coach-line"><span class="coach-number">${lesson?`修炼 ${index+1} / ${book.length}`:ready?'实战准备':'实战提示'}</span>
    <strong></strong><span class="coach-input"></span></div>
   <div class="coach-goal"></div><div class="coach-note"></div>
  </div>
  <div class="coach-controls">${practice===null?'<button id="close-tip">收起</button>':
  `<button id="practice-reset">${ready?'再练一次':'重练'}</button>${ready?'':'<button id="practice-next">跳过本课</button>'}<button id="practice-fight">${ready?'开始实战':'直接实战'}</button>`}</div>
  ${practice===null?'':`<div class="coach-progress">${book.map((l,i)=>`<i class="${i<index?'past':i===index?'now':''}"></i>`).join('')}</div>`}`
 const get=selector=>panel.querySelector(selector)
 function display(title,keys,goal,note=''){
  const touch=padMode.matches
  const stamp=[title,keys,goal,note,touch].join('|')
  if(stamp===displayed)return
  displayed=stamp
  get('strong').textContent=title
  get('.coach-goal').textContent=goal
  get('.coach-note').textContent=note
  get('.coach-input').innerHTML=keys.split(' ').map(k=>keyNames[k]?`<kbd>${(touch?touchNames:keyNames)[k]}</kbd>`:k).join(' ')
  highlight(keys)
 }
 if(practice===null){
   get('#close-tip').onclick=()=>{
     const closed=panel.classList.toggle('closed')
     get('#close-tip').textContent=closed?'提示':'收起'
     if(closed)highlight()
     else{displayed='';lastHelp=-100}
   }
 }else{
   get('#practice-reset').onclick=()=>callbacks.lesson(ready?0:index)
   if(lesson)get('#practice-next').onclick=()=>callbacks.lesson(index+1)
   get('#practice-fight').onclick=callbacks.duel
 }
 function showTask(me){
   if(ready){display('准备好了吗？','','进入实战后对手会还击。将对手击出场外两次即可获胜。','每人两命，限时 90 秒。练习成绩不会带入实战。');return}
   if(done){display(lesson.title,'','✓  完成','即将进入下一步');return}
   if(me?.grabTarget!=null&&lesson.id==='throw')display('投掷','right','抓住了！按右方向投出。',lesson.tip)
   else if(lesson.id==='jump'&&me&&!me.grounded&&me.jumpsRemaining)display('二段跳','jump','现在再跳一次！',lesson.tip)
   else if(lesson.id==='rise'&&me?.ledge)display('攀上主台','right + jump','向右跳，上主台。','攀住边缘后也能起跳。')
   else if(lesson.id==='rise'&&history.rose&&!me?.grounded)display('飞回主台','right','继续向右，落到主台上。',lesson.tip)
   else display(lesson.title,lesson.keys,lesson.goal,age>345&&age%540>240?lesson.hint:lesson.tip)
 }
 if(practice!==null)showTask()
 return {
  spawn:practice===null?null:practiceSpawns(lesson?.id,arena,[hero,callbacks.partner]),
  tick(s,controls){
    if(practice===null){
      if(panel.classList.contains('closed'))return
      const [title,goal,keys]=reminder(s,arena,hero)
      if(previous==='实战开始'||previous===title||s.frame-lastHelp>=72||['空中自救','尽快回场','抓住边缘','投掷','决胜局','准备返场'].includes(title)){
        if(title!==previous){lastHelp=s.frame;previous=title}
        display(title,keys,goal)
      }
      return
    }
    age++
    const [me]=s.fighters
    if(done){
      if(--done===0)return index+1
      return
    }
    if(s.events.some(e=>e.type==='ko'))return index
    if(!lesson)return
    const events=s.events.filter(e=>e.slot===0)
    if(lesson.check({me,events,controls,history})){
      done=48;panel.classList.add('learned')
      sfx('pick')
    }
    showTask(me)
  }
 }
}
