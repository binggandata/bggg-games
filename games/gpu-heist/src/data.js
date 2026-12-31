export const defaultSquadSize=3
export const agents=[
  ['DeepSeek','深度推理','透视守卫 6 秒，伤害提升 80%',18,6,100,'#54acff'],
  ['豆包','气泡护盾','展开护盾，6 秒内免疫全部伤害',21,6,110,'#ffab67'],
  ['Kimi','月影潜行','隐身避弹 8 秒，移速提高 45%，开火不现身',22,8,90,'#91ceff'],
  ['Qwen','千问脉冲','震荡 11 米内的敌人，造成伤害并眩晕 4 秒',17,4,100,'#cbadff'],
  ['MiniMax','极限超频','7 秒内射速翻倍，开火不消耗 Token',20,7,95,'#ff819d'],
  ['GLM','自我修复','立即恢复 65 生命，6 秒内减伤 50%',19,6,125,'#72f4c6'],
  ['文心','协同计算','全队回血 35，三把武器补满 Token',24,2,105,'#77d6ff'],
  ['混元','坚壁阵列','全队 8 秒内受到的伤害降低 60%',21,8,120,'#6deed8'],
  ['星火','燎原之势','全队 7 秒内伤害提升 60%',22,7,105,'#ffc069'],
  ['百川','奔流不息','移速提升 50%，持续 8 秒，每秒恢复 6 生命',19,8,110,'#7da9ff']
].map(([name,skill,desc,cool,duration,hp,color],id)=>({name,skill,desc,cool,duration,hp,color,id}))
export const factions=['Claude','GPT','Gemini','Grok','Llama','Copilot','Nova','Phi','Perplexity','DALL·E']
export const weapons=[
  {name:'M4 卡宾枪',mag:30,time:1.65,delay:.103,damage:24,spread:.013,pellets:1},
  {name:'KS-12 霰弹枪',mag:8,time:2.1,delay:.72,damage:21,spread:.094,pellets:9},
  {name:'P9 手枪',mag:16,time:1.2,delay:.218,damage:36,spread:.008,pellets:1}
]
// shield, speed, damage, interval, number in volley, energy color
export const profiles=[
 [126,2.65,10,1.48,2,'#ff904b'],[152,2.4,15,1.12,1,'#4dffe0'],
 [121,2.85,8,1.76,3,'#9b99ff'],[110,3.25,12,.99,1,'#ff5d85'],
 [1580,1.8,12,1.48,3,'#ff5632']
]
export const skillTime=seconds=>(Math.max(1,Math.ceil(seconds*10-1e-7))/10).toFixed(1)+'s'
export const timeText=t=>String(Math.floor(t/60)).padStart(2,'0')+':'+String(Math.floor(t%60)).padStart(2,'0')
export const clamp=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
export const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)

