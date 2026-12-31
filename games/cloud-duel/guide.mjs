import {build} from 'esbuild'
import {readFileSync as read,writeFileSync} from 'node:fs'
const script=await build({entryPoints:['src/sbf/generated/openFighterRegistry.ts'],bundle:true,write:false,format:'esm'})
const {characters}=await import('data:text/javascript;base64,'+Buffer.from(script.outputFiles[0].text).toString('base64'))
let rows=[],team='',nav=[]
for(const line of read('src/人物考据.txt','utf8').trim().split('\n')){
 if(line.startsWith('# ')){team=line.slice(2);nav.push(team);continue}
 if(!line)continue
 const [name,school,level,attr,note,refs]=line.split('|')
 const game=characters.find(c=>c.name===name&&(!['韩立','南宫婉'].includes(name)||c.realm.startsWith(level.slice(0,2))))
 rows.push({team,name,school,level,attr,note,refs:refs.split(' '),game:game?.arts.map(a=>a.label)})
}
const bonuses={
 龙晗:'https://map.selfmate.cn/people/longhan/',凤冰:'https://fanrenwiki.com/characters/feng-bing/',魏无涯:'https://map.selfmate.cn/people/weiwuya/',
 至阳上人:'https://rmji.wiki/zh/characters/master-sunreach/',合欢老魔:'https://map.selfmate.cn/people/hehuanlaomo/',
 吾鹏:'https://map.selfmate.cn/people/wupeng/',白凝:'https://rmji.wiki/zh/characters/bai-ning/',碎魂真人:'https://rmji.wiki/zh/characters/daoist-shattered-soul/',
 况姓长老:'https://rmji.wiki/zh/characters/brother-kuang/',云露老魔:'https://rmji.wiki/zh/chapters/768/',
 祝神师:'https://rmji.wiki/zh/characters/divine-sage-zhu/',毕神师:'https://map.selfmate.cn/people/bishenshi/',田锺:'https://bkso.baidu.com/item/%E7%94%B0%E9%94%BA/9962030',
 房坤:'https://bkso.baidu.com/item/%E9%98%B4%E7%BD%97%E5%AE%97/68617385'
}
const total=new Set(rows.map(r=>r.name)).size
const playable=new Set(rows.filter(r=>r.game).map(r=>r.name)).size
const duels=[
 ['魏无涯','蝮尸毒凝成毒蛟','仲神师','10:12'],
 ['至阳上人','太真御衡剑斩开金钱领域','毕神师','11:06'],
 ['合欢老魔','紫色魔眼迎击魔相','房坤','12:51']
]
const lookup=name=>`<button type="button" data-lookup="${name}" title="查阅${name}的资料">${name}</button>`
const report=`<section class="report" aria-label="天南边界战况">
<article>
 <h2>阵外迎敌 <span>三位元婴后期大修士</span></h2>
 ${duels.map(([name,art,foe,time])=>`<div class="duel">
   <a class="time" href="https://www.bilibili.com/bangumi/play/ep3854830?t=${Number(time.slice(0,2))*60+Number(time.slice(3))}" target="_blank" rel="noopener" title="前往第206话 ${time}">${time}</a>
   <div>${lookup(name)} 对阵 ${foe}<small>${art}</small></div>
 </div>`).join('')}
 <p class="sources"><a href="https://www.bilibili.com/bangumi/play/ep3854830" target="_blank" rel="noopener">第 206 话 · 12 月 26 日</a>　时间取自<a href="https://rmji.wiki/zh/recaps/206/" target="_blank" rel="noopener">分集回顾</a></p>
</article>
<article>
 <h2>天南赌斗十席 <span>截至 2026 年 12 月 26 日</span></h2>
 <div class="seats"><span>已见入阵 · 2</span><div>${lookup('韩立')}、${lookup('白凝')}</div></div>
 <div class="seats"><span>会盟请战 · 4</span><div>${['吾鹏','碎魂真人','况姓长老','浩然阁修士（未具名）'].map(lookup).join('、')}</div></div>
 <div class="seats"><span>尚待核实 · 4</span><div>其余四席未核到人选。请战者最终是否入阵，也需逐一核对。</div></div>
 <p class="novel"><strong>原著对照</strong>　《边界之战（二）》点名韩立、碎魂真人、${lookup('云露老魔')}和白姓妇人。动画为白姓妇人取名白凝。云露老魔在动画中已登场，入阵身份仍待核实。</p>
 <p class="sources"><a href="https://www.bilibili.com/bangumi/play/ep3854827?t=492" target="_blank" rel="noopener">第 203 话 · 会盟请战</a>　<a href="https://www.bilibili.com/bangumi/play/ep3854829?t=839" target="_blank" rel="noopener">第 205 话 · 十座禁制</a>　<a href="https://rmji.wiki/chapters/768/" target="_blank" rel="noopener">原著章节索引</a>　<a href="https://www.wuxiaworld.com/novel/rmji/rmji-chapter-768" target="_blank" rel="noopener">英文译本</a></p>
</article>
</section>`
const main=rows.map(r=>`<tr data-name="${r.name}" data-team="${r.team}" data-play="${r.game?'1':'0'}" data-level="${r.level}">
<td><strong>${r.name}</strong><small>${r.school}</small>${r.game?'<mark>可出战</mark>':''}</td>
<td>${r.level}<small>${r.attr}</small></td>
<td>${r.note}${r.game?`<div class="moves">改编招式　${r.game.join('　/　')}</div>`:''}</td>
<td>${r.refs.map(n=>`<a href="https://rmji.wiki/zh/recaps/${n}/" target="_blank" rel="noopener">${n}</a>`).join(' ')}${bonuses[r.name]?` <a href="${bonuses[r.name]}" target="_blank" rel="noopener">补充</a>`:''}</td></tr>`).join('')
const html=`<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>凡人修仙传 · 斗法人物志</title>
<style>
*{box-sizing:border-box}body{background:#f8f5ed;font:16px/1.65 "PingFang SC","Microsoft YaHei",sans-serif;color:#172f36;margin:0}
header{background:linear-gradient(120deg,#092330,#174751);color:#d7e5dc}header>div,main{width:min(1260px,95%);margin:auto;padding:28px 0 24px}
h1,strong{font-family:"Songti SC",serif}h1{font-size:38px;color:#ffe1a0;margin:0;letter-spacing:.12em}p{margin:9px 0}
a{color:#11646d;text-decoration:underline;text-underline-offset:3px}header a{color:#ffdaa5;margin-right:17px}h1+div{color:#ebc587}
small{display:block;color:#52676f;font-size:14px;margin-top:3px}strong{font-size:21px}mark{background:#d3eae1;color:#1f655b;padding:2px 6px;font-size:13px}
nav{display:flex;gap:10px;flex-wrap:wrap;align-items:center;position:sticky;top:0;z-index:1;background:#f8f5ed;padding:12px 0}
input,select,button{padding:9px;font:inherit;border:1px solid #c4c8bf;background:#fffef7;border-radius:4px;color:#184451}
input{flex:1;min-width:175px}button{cursor:pointer}b{margin:0 12px}
table{width:100%;border-collapse:collapse;background:#fffcf6}
td,th{padding:17px 19px;text-align:left;vertical-align:top;border-bottom:1px solid #e0d9c8}th{background:#163e47;color:#ffefd6}
td:nth-child(1){width:15%}td:nth-child(2){width:17%}td:nth-child(4){width:18%}tr:hover{background:#faf0d9}
td a{display:inline-block;background:#e8ece3;padding:1px 7px;margin-bottom:3px;font-size:14px}
.moves{color:#986023;margin-top:6px;font-size:14px}.hidden{display:none}details{margin-bottom:18px;color:#43565a}summary{cursor:pointer}
.report{display:grid;grid-template-columns:2fr 3fr;gap:20px;margin-bottom:22px}
.report article{display:flex;flex-direction:column;background:#fffdf7;padding:18px 24px 16px;border-top:3px solid #ba8747;box-shadow:0 1px 5px #163e4717}
.report article+article{border-color:#296559}
.report h2{font:700 25px/1.4 "Songti SC",serif;color:#163e47;margin:0 0 10px}
.report h2 span{display:inline-block;margin-left:8px;font:15px "PingFang SC",sans-serif;color:#73522d}
.report button{font-weight:600;padding:0 2px;background:none;border:0;color:#12665d;text-decoration:underline dotted #569589;text-underline-offset:4px;cursor:pointer}
.report button:hover{color:#894816;background:#faedcf}
.duel,.seats{display:flex;gap:15px;align-items:baseline;padding:7px 0;border-top:1px solid #efe5d4}
.duel small{display:block;margin:1px 0 0 2px}
.duel .time{font:600 16px Georgia,serif;color:#88551b;font-variant-numeric:tabular-nums}
.seats>span{color:#80521f;min-width:6em;font-weight:600;white-space:nowrap}
.seats:first-of-type>span{color:#14574e}
.novel{background:#f5f0e3;padding:9px 13px;font-size:15px}
.novel strong{font-size:16px;color:#865922}
.sources{font-size:14px;margin:auto 0 0;padding-top:10px;color:#53666a}
.sources a{display:inline-block}
@media(max-width:940px){.report{grid-template-columns:1fr;gap:12px}.report article{padding:14px}.report h2 span{margin:0}.seats{gap:8px}.seats>span{font-size:14px}}
@media(max-width:760px){h1{font-size:27px}table,tbody,tr{display:block}thead{display:none}td{display:block;width:100%!important;border:0;padding:5px 14px}
tr{border-bottom:2px solid #d4bf93;padding:14px 0}nav{position:static}small,mark{display:inline-block;margin-left:7px}header a{display:inline-block}}
</style>
<header><div><h1>凡人修仙传 · 斗法人物志</h1>
<div>动画第 1 至 206 话选录　/　${total} 个人物或组合　/　${playable} 位可出战</div>
<p>含慕兰之战剧情。重点收录黄龙山、天阙会盟和边界战场，另列黄枫谷与虚天殿旧识。韩立、南宫婉按结丹与元婴分开记载。</p>
<a href="https://www.bilibili.com/bangumi/play/ss28747">哔哩哔哩动画</a><a href="https://www.youtube.com/watch?v=QxDb8A91nQs">官方频道第 206 话</a><a href="https://rmji.wiki/zh/recaps/">分集回顾</a><a href="https://rmji.fyi/zh/news/ep-206-long-han-front/">战场图解</a><a href="https://fanrenwiki.com/gallery/">设定图索引</a></div></header>
<main>${report}<details><summary>如何查证境界、法宝和招式</summary>
<p>末栏数字链接到第三方动画分集回顾，可按话数回到正片核对。补充链接含原著与人物设定，可能涉及后续情节。只记录所列时期的境界或身份，神师为慕兰称谓，未明确时不细分小境界。属性概括实战用途，不推定五行灵根。</p>
<p>战场上既有正面交手者，也有守阵、会盟和潜袭人员。第 205、206 话的十座禁制涉及血尸骗局，不能凭会盟名单推定十组真人对阵。术法、物品的归属以描述中的时间为准。金色文字列出游戏改编招式，依次为单按法术、横向法术、回场、下方法术。</p></details>
<nav><input id="query" type="search" placeholder="查人物、法宝、招式或话数" aria-label="搜索"><select id="school" aria-label="阵营"><option value="">全部篇章与阵营</option>${nav.map(t=>'<option>'+t+'</option>').join('')}</select>
<select id="rank" aria-label="境界"><option value="">全部境界</option><option>元婴</option><option>结丹</option><option>神师</option></select>
<label><input style="min-width:auto" type="checkbox" id="only"> 仅可出战</label><button>重置</button><b id="count"></b></nav>
<table><thead><tr><th>人物与宗门</th><th>境界或身份 · 属性</th><th>法宝、招数与出场表现</th><th>参考话数</th></tr></thead><tbody>${main}</tbody></table><p id="empty" hidden>没有符合条件的资料。可重置筛选，或用法宝名查询。</p></main>
<script>
const [q,school,rank,only]=document.querySelectorAll('nav input,nav select')
function filter(exactName=''){
 let n=0
 for(const row of document.querySelectorAll('tbody tr')){
  const d=row.dataset
  const isRank=!rank.value||d.level.includes(rank.value)||(rank.value==='元婴'&&d.level.includes('神师'))
  const matches=exactName?d.name===exactName:row.textContent.includes(q.value.trim())
  const hit=(!school.value||school.value===d.team)&&isRank&&(!only.checked||d.play==='1')&&matches
  row.classList.toggle('hidden',!hit);if(hit)n++
 }
 document.getElementById('count').textContent=n+' 条'
 document.getElementById('empty').hidden=!!n
}
document.querySelector('nav').oninput=()=>filter()
function searchPerson(name){
 q.value=name
 school.value=rank.value=''
 only.checked=false
 filter(name)
}
document.querySelector('nav button').onclick=()=>searchPerson('')
for(const button of document.querySelectorAll('[data-lookup]')){
 button.onclick=()=>{
  searchPerson(button.dataset.lookup)
  document.querySelector('nav').scrollIntoView({block:'start'})
  q.focus({preventScroll:true})
 }
}
filter()
</script></html>`
writeFileSync('斗法人物志.html',html)
