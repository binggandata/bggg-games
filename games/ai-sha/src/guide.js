import {SKILL} from './engine.js'
import {world} from './catalog.js'

// Read the battle itself. Cancelling a selection or opening the glossary can
// never advance the lesson, and there is no second copy of the game state.
export function lesson(g,selection){
 const me=g.me
 const step=(n,title,text,action='',id=null)=>({n,title,text,action,id})
 const card=(n,title,id,tip,target,aim)=>selection===null?
  step(n,title,tip,'card',me.hand.indexOf(id)):
  step(n,title,aim,target?'fighter':'apply',target||null)
 if(g.over)return step(7,'护卫成功','两名破军已出局，主帅安全。')
 if(g.pending)return step(5,'抵挡攻击','豆包打出「幻觉」！点「事实核查」减免这 1 点伤害。','block')
 if(g.turn)return g.recent?.kind==='defend'
  ?step(5,'防守成功','抵挡成功，体力没有减少。其他人行动后就轮到你。')
  :step(5,'轮流行动',g.turn===1?'轮到豆包了。留意她的进攻，准备打出防御牌。':'其余武将正在结束回合，下一轮会恢复算力。')
 if(g.round===1){
  if(!g.knows(me,g.players[2]))return selection===SKILL?
   step(1,'查明身份','点击上方的 Grok。技能会让你看见他的身份，再摸 2 张牌。','fighter',2):
   step(1,'先辨敌友','你是护军，要保护主帅。点左下角的「深度思考」查身份，技能不消耗算力。','skill')
  if(!me.bow)return card(2,'装备长弓',10,'Grok 是破军，距离 2。你的射程只有 1，点手牌「长程注意」。',0,'左上角的 0 表示不耗算力。点「确认使用」，把长弓装进武器槽。')
  if(g.players[2].hp)return card(3,'远程出击',0,'长弓已装备，射程变为 2。点「幻觉」，这张攻击牌要花 1 点算力。',2,'红心代表体力。Grok 只剩 1 点，点击他的立绘打出「幻觉」。')
  return step(4,'留牌防守','还剩 1 点算力，也能结束行动。留好「事实核查」，点右下方「结束回合」。','end')
 }
 if(!g.knows(me,g.players[1]))return card(6,'找到第二名破军',7,'新一轮摸 2 张，算力恢复到 2。技能还在冷却，点「注意力」侦察。',1,'点击豆包。攻击过你的人未必是破军，用这张牌核实身份。')
 return card(7,'最后一击',5,'豆包是破军，还剩 2 点体力。点「算力风暴」，花 2 点算力造成 2 点伤害。',1,'点击豆包的立绘。清除两名破军，主帅和护军就能获胜。')
}

export function coachField(step,buttons){
 const marks=Array.from({length:7},(_,i)=>'<i class="'+(i<step.n-1?'done':i===step.n-1?'now':'')+'"></i>').join('')
 return '<div class="coach" aria-live="polite"><div class="coach-title"><span>新手教学　'+step.n+' / 7</span><strong>'+step.title+'</strong><div class="coach-progress" aria-hidden="true">'+marks+'</div></div><p>'+step.text+'</p></div>'+
  (buttons?'<div class="choices">'+buttons+'</div>':'')
}
export function highlight(root,step){
 if(!step?.action)return
 const selector='[data-act="'+step.action+'"]'+(step.id==null?'':'[data-id="'+step.id+'"]')
 const dest=root.querySelector(selector)
 dest?.classList.add('guided')
 if(step.action==='block')root.querySelector('.handcard[data-card="1"]')?.classList.add('guided')
}

// Only the indicated moves change the lesson. Inspection, sound controls
// and cancel still work at every step.
export function tutorAllows(g,selection,action,id){
 const s=lesson(g,selection)
 if(s.action===action&&(s.id===null||s.id===id))return true
 if(action==='card'&&s.action==='block'&&g.me.hand[id]===1)return true
 if(action==='skill'&&selection===SKILL||action==='card'&&selection===id)return true
 return !['skill','fighter','card','end','apply','block','pass','drop'].includes(action)
}

export function lessonDialog(kind,{show,button,portrait,game}){
 const btn=(act,text,img,cls='dark')=>button(act,text,img,cls)
 if(kind==='pause'){
  show('teachPause','暂停教学','<p class="legend">可继续当前步骤，也可以从头演练。</p><div class="choices teach-actions">'+btn('teachLobby','退出教学','back')+btn('teachAgain','重新开始','switch')+btn('close','继续教学','next','gold')+'</div>')
  return
 }
 const done=kind==='done'
 const character='<div class="guide-portrait">'+portrait(2)+'<b>护军 · '+world.heroes[2].name+'</b></div>'
 const intro='<h3>两轮实战，学会第一局</h3><p>你是护军 DeepSeek，负责保护主帅 Gemini。红心代表体力，牌左上角的数字是出牌要花的算力。</p><p>这一局，每回合有 2 点算力。跟着金色提示，找出藏在三名武将中的两名破军，将他们击败。</p><small>教学由你先手，使用固定手牌。点错可以重试，随时可以退出。</small>'
 const victory=done?'<h3>主帅与护军获胜</h3><p>你查明了 Grok 和豆包的身份，用长弓扩大射程，挡下一次攻击，累计造成 '+game.me.stats.damage+' 点伤害。</p><p>正式身份局会随机分配身份，由主帅先手。点顶部身份栏查看目标和行动顺序，再决定帮谁、打谁。</p><small>主帅和护军也能靠守满 6 轮获胜。破军要击败主帅，策士须伤及双方且战功达到 5 点。</small>':''
 const buttons=done?btn('teachLobby','返回选人','back')+btn('teachAgain','再练一次','switch')+btn('teachPlay','五人身份战','fight','gold'):btn('close','返回选人','back')+btn('teachStart','开始教学','fight','gold')
 show(done?'teachDone':'teachIntro',done?'教学完成':'新手教学','<div class="guide-intro">'+character+'<div>'+(done?victory:intro)+'</div></div><div class="choices teach-actions">'+buttons+'</div>')
}
