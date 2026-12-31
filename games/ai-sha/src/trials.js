import {Battle} from './engine.js'
import {cards,world} from './catalog.js'

// Cards in "top" are drawn left to right. The newest discard is on the right.
const encounters=[
 {
  title:'图音合击',hero:3,enemy:1,
  brief:'敌有一层护甲，手中还有「拒答」。你的牌上有图和音。',
  hint:'别先出图牌。保留两种标记发动「多模态融合」，再用「算力风暴」破甲。',
  lesson:'图片与声音是两种模态。多模态模型能综合不同来源的线索，例如对照演奏画面和乐声来找错音。',
  setup:{ap:2,hp:2,armor:1,hand:'算力风暴 注意力',foe:'拒答',top:'护栏'}
 },
 {
  title:'甲后藏药',hero:9,enemy:13,
  brief:'敌人有一层护甲和一张「微调」。若他自救，限流就会保住他。',
  hint:'先用「幻觉」破甲，再发动「指令接管」弃掉敌人的「微调」。补回的算力正够打出「算力风暴」。',
  lesson:'智能体根据观察选择下一步操作。先改变局面，再检查反馈，同一条指令就能在不同状态下执行不同动作。',
  setup:{ap:2,hp:2,armor:1,hand:'幻觉 算力风暴',foe:'微调'}
 },
 {
  title:'借问开路',hero:0,enemy:6,
  brief:'「拒答」能挡一次谋略，「微调」能救一次命。你还缺一点算力。',
  hint:'发动「工具调用」取「注意力」，先引出「拒答」。再用「上下文压缩」弃掉「微调」，最后打出「算力风暴」。',
  lesson:'工具调用时，模型按任务选择工具并给出参数，应用执行后回传结果。这里需要一张零算力的侦察牌来引走「拒答」。',
  setup:{ap:2,hp:2,hand:'上下文压缩 算力风暴',foe:'拒答 微调',top:'事实核查 护栏 拒答'}
 },
 {
  title:'先声夺人',hero:8,enemy:10,
  brief:'敌人刚打出「算力风暴」，还留着「事实核查」。响应也会改写上张牌。',
  hint:'先用「声纹复刻」留住「算力风暴」。打「思维链」强化「幻觉」，拆甲并消耗核查，再用风暴收尾。',
  lesson:'声音复刻用参考录音提取音色特征，再按新文本合成语音。这一关要在对手换招之前选好参考样本。',
  setup:{ap:3,hp:2,armor:1,hand:'思维链 幻觉',foe:'事实核查',bin:'算力风暴',last:'算力风暴',top:'护栏'}
 },
 {
  title:'三张之内',hero:7,enemy:11,
  brief:'敌人只剩「事实核查」。弃牌堆倒数第三张是「对抗训练」。',
  hint:'先发动「实时检索」取回「对抗训练」。用「思维链」强化「幻觉」，消耗核查，再发起对抗。',
  lesson:'实时检索从外部取得新材料，模型可以据此回答。新证据会改变这一次的答案，模型权重仍然可以保持不变。',
  setup:{ap:2,hp:2,hand:'思维链 幻觉',foe:'事实核查',bin:'对抗训练 护栏 事实核查'}
 },
 {
  title:'以少胜多',hero:17,enemy:2,
  brief:'敌有两层甲和「拒答」。牌堆头两张依次为「事实核查」「算力风暴」。',
  hint:'「注意力」引出「拒答」，再打「幻觉」削甲。手中只剩两张时发动「小型模型」，补到风暴后立刻出手。',
  lesson:'Phi-3-mini 约有 38 亿个参数，训练时重视筛选高质量样本。这一关把有限的容量变成四个手牌位，腾出两格才能摸到风暴。',
  setup:{ap:3,hp:2,armor:2,hand:'注意力 幻觉 微调 护栏',foe:'拒答',top:'事实核查 算力风暴'}
 },
 {
  title:'画中借招',hero:19,enemy:16,
  brief:'敌我各有一张「幻觉」。想赢下对抗，还得留一张攻击牌收尾。',
  hint:'「文生图」选「知识蒸馏」，复制对方唯一的「幻觉」。发起「对抗训练」，用一张幻觉应战，再打另一张。',
  lesson:'文生图模型按提示生成画面。想画一位临摹对手招式的画师，可以在提示中写清两人各自的位置、动作和朝向。',
  setup:{ap:3,hp:2,hand:'对抗训练 幻觉',foe:'幻觉',top:'护栏 事实核查'}
 },
 {
  title:'空手问心',hero:10,enemy:5,
  brief:'你只剩一点体力。敌人手握「拒答」和「幻觉」，要让他先耗光手牌。',
  hint:'用「注意力」骗出拒答，再发起「对抗训练」，用幻觉应战。等对方空手后再发动「知识增强」，补幻觉制胜。',
  lesson:'早期的 ERNIE 训练会把“黄河”这样的地名整体遮住，让模型结合上下文补全。牌局里，敌人有没有攻击牌决定你补到攻还是防。',
  setup:{ap:2,hp:2,myHp:1,hand:'注意力 对抗训练 幻觉',foe:'拒答 幻觉'}
 }
]

export const trials=encounters.map(({setup,...trial})=>trial)

export function newTrial(index){
 if(!Number.isInteger(index)||!encounters[index])throw new RangeError('未找到该残局')
 const {hero,enemy,setup,brief,title}=encounters[index]
 const g=new Battle(hero,'duel',enemy,null,null,0)
 g.trial=index
 g.maxRounds=1
 g.ap=setup.ap
 // Re-deal the entire physical deck so retrying restores even the unused tail.
 const stock=cards.flatMap(c=>Array(c.n).fill(c.id))
 const take=line=>line?line.split(' ').map(name=>{
  const slot=stock.indexOf(world.cards.indexOf(name))
  if(slot<0)throw new Error('残局配牌错误 · '+name)
  return stock.splice(slot,1)[0]
 }):[]
 const [p,q]=g.players
 p.hp=setup.myHp??3
 p.hand=take(setup.hand)
 q.hp=setup.hp
 q.armor=setup.armor??0
 q.hand=take(setup.foe)
 g.bin=take(setup.bin)
 if(setup.last)q.last=world.cards.indexOf(setup.last)
 // Fill unused draw slots with responses, so an expanded card pool will not
 // introduce random shortcuts in alternate play orders.
 const top=take([setup.top,'事实核查 拒答 事实核查'].filter(Boolean).join(' '))
 g.deck.cards([...top,...stock.reverse()])
 g.log.length=0
 g.note('残局演武 · '+title+'。只用本回合击倒对手。')
 g.note(brief)
 return g
}
