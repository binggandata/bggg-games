// A match can be won by the player's camp after the player is eliminated.
// Keep verdict, survival and individual merit independent throughout the report.
const labels={identity:'五人身份',duo:'双人联阵',duel:'单挑擂台'}
const number=value=>Number.isFinite(value)?value:'–'
const safe=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const keyStats=[['plays','出牌'],['damage','伤害'],['hurt','承伤'],['heals','治疗']]

function hero({game:g,portrait,icon,stories,role},trial){
 const p=g.me,stats=p.stats||{},quote=stories[p.id]?.quote
 const badge=role&&g.mode!=='duel'?role(p):''
 return `<section class="rd-art" aria-label="我的武将">
  <div class="rd-image">${portrait(p.id)}</div>
  <div class="rd-sash">我</div>
  <div class="rd-profile">
   <div class="rd-name" style="--name-len:${p.name.length}">${safe(p.name)}</div>
   <div class="rd-tags">${badge}<span>${p.hp>0?'体力 '+p.hp+' / '+p.max:'已出局'}</span></div>
   ${quote?'<p>「'+safe(quote)+'」</p>':''}
  </div>
 </section>
 <section class="rd-stats" aria-label="我的表现">
  <div class="rd-personal">${icon('gem')}我的战功<b>${number(p.score)}</b><i></i>${trial?'':icon('star')}<span>${safe(p.skill)} × ${number(stats.skills)}</span></div>
  <div class="rd-totals">${keyStats.map(([key,label])=>'<div><b>'+number(stats[key])+'</b><span>'+label+'</span></div>').join('')}</div>
 </section>`
}

function events(g,highlights){
 const list=g.log||[],mine=g.me.name
 const important=highlights?.at(-1)
 const related=e=>e.text.startsWith(mine+' ')||e.text.includes('，'+mine+' ')||e.text.startsWith('你查')
 const personal=list.slice().reverse().find(e=>e!==important&&related(e)&&/救回|发动|查明|查验|获得 .*战功|挡下|抵消|打出/.test(e.text))
 const other=highlights?.at(-2)||list.slice().reverse().find(e=>e!==important&&/发动|抵消|打出/.test(e.text))
 const moments=[personal||other,important].filter(Boolean).sort((a,b)=>a.round-b.round)
 if(!moments.length)return ''
 return '<div class="rd-events">'+moments.map(e=>'<p><b>第 '+number(e.round)+' 轮</b><span>'+safe(e.text)+'</span></p>').join('')+'</div>'
}

function board({game:g,icon,role,portrait,highlights,mvp}){
 const rows=g.players.slice().sort((a,b)=>b.score-a.score||a.i-b.i)
 const lead=mvp||rows[0],high=lead.score,tied=rows.filter(p=>p.score===high)
 const best=!high?'本局无战功':tied.length>1?tied.length+' 人并列第一':safe(lead.name)+' 战功第一'
 const line=(p,i)=>{
  const rank=rows.findIndex(q=>q.score===p.score)+1,won=g.over.camp===p.camp
  return `<div role="row" class="rd-row${p.i===g.me.i?' rd-me':''}${!p.hp?' rd-out':''}" style="--merit:${high?p.score/high*100:0}%">
    <span role="cell" class="rd-rank">${high?rank:'–'}</span>
    <div role="cell" class="rd-player"><div class="thumb">${portrait(p.id)}</div><b>${safe(p.name)}</b>${!p.i?'<em>我</em>':''}</div>
    <span role="cell">${role(p)}</span>
    <span role="cell" class="rd-hp">${p.hp?p.hp+' / '+p.max:'出局'}</span>
    <b role="cell" class="rd-merit">${number(p.score)}</b>
    <span role="cell" aria-label="${won?'获胜':g.over.camp===-1?'平局':'落败'}">${won?icon('crown'):''}</span>
   </div>`
 }
 return `<div class="rd-board">
  <div class="rd-caption"><b>${icon('fight')}战功榜</b><span class="mvp">${best}</span></div>
  <div role="table" aria-label="全场战功" class="standing">
   <div role="row" class="rd-row rd-cols">${['序','武将','身份','体力','战功',''].map(t=>'<span role="columnheader">'+t+'</span>').join('')}</div>
   ${rows.map(line).join('')}
  </div></div>`+events(g,highlights)
}

function record(series,more,w){
 if(!series)return ''
 const [a,b]=series.points
 const bouts=series.bouts.map(([me,them,winner],i)=>
  '<span>第 '+(i+1)+' 局　'+safe(me)+' 对 '+safe(them)+' <b class="'+(winner?'rd-lost':'')+'">'+(winner?'负':'胜')+'</b></span>')
 if(w===-1)bouts.push('<span>平局不计分，双方原将重赛</span>')
 return `<div class="rd-series"><div class="scoreline">你 <strong>${a} ∶ ${b}</strong> 对手</div>
  <div class="ledger">${bouts.join('')}</div></div>`
}

function mount(ctx,{title,status,kicker,reason,body,main,trial=false}){
 const {show,button,game:g}=ctx
 const exit=button('lobby',trial?'返回选关':g.online?'离开房间':'返回选人','back','rd-exit')
 const controls=button('log','战报','log','dark')+button('recap','知识挑战','book','dark','aria-label="本局知识挑战"')
 const count=trial?0:g.players.length
 show('result',title,`
  ${hero(ctx,trial)}
  <div class="rd-head">
   <div class="rd-kicker">${kicker}</div>
   <div class="rd-cause">${reason}</div>
  </div>
  <div class="rd-body">${body}</div>
  <footer class="rd-bar">${exit}${controls}${main}</footer>`,true)
 const dialog=document.querySelector('#popup')
 dialog.classList.add('rd','rd-'+status,'rd-size-'+count)
 const heading=dialog.querySelector('h1')
 dialog.querySelector('.rd-kicker').after(heading)
 dialog.querySelector('.x').setAttribute('aria-label',trial?'返回选关':g.online?'离开房间':'返回选人')
}

export function presentResult(ctx){
 const {game:g,mode,win,series,more,verdict,continuation}=ctx
 const w=g.over.camp,tie=w===-1
 const winner=tie?'':g.teamName(w)
 const reason=(tie?'':'<b>'+safe(winner)+'获胜</b><i></i>')+'<span>'+safe(g.over.reason)+'</span>'
 const status=tie?'draw':win?'win':'loss'
 const kicker=(labels[mode]||'战局')+'<i></i>第 '+number(g.round)+' 轮'
 mount(ctx,{title:verdict,status,kicker,reason,body:record(series,more,w)+board(ctx),main:continuation})
}

export function presentTrial(ctx){
 const {game,win,trials,trialIndex,cleared,main,button,icon,stories}=ctx
 const t=trials[trialIndex]
 const title=win?(cleared.size===trials.length?'全关告破':'破阵成功'):'再试一策'
 const kicker='残局演武<i></i>第 '+(trialIndex+1)+' 关'
 const reason='<b>'+safe(t.title)+'</b><i></i><span>对阵 '+safe(game.players[1].name)+'</span>'
 const topic=stories[t.hero]?.topic||game.me.skill
 const progress=trials.map((_,i)=>'<span class="'+(cleared.has(i)?'rd-solved ':'')+(i===trialIndex?'rd-current':'')+'">'+(cleared.has(i)?icon('check'):i+1)+'</span>').join('')
 const learn=button('detail','列传','next','rd-read','data-id="'+t.hero+'"')
 const body=`<div class="rd-progress"><span class="mvp">已破 ${cleared.size} / ${trials.length} 关</span><div>${progress}</div></div>
  <div class="rd-scroll">
   <div class="rd-caption"><b>${icon('fight')}破局思路</b></div><p>${safe(t.hint)}</p>
   <div class="rd-caption"><b>${icon('book')}${safe(topic)}</b>${learn}</div><p>${safe(t.lesson)}</p>
  </div>`
 mount(ctx,{title,status:win?'win':'loss',kicker,reason,body,main,trial:true})
}
