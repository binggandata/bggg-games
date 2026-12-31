const ai = [
 ['GPT','工具调用',4,'agent','补给','选用工具牌，算力 +1','#75ecc3','调用工具，把任务拆成更多行动。'],
 ['Claude','宪法校正',4,'protect','守护','重抽一张手牌，护甲 +1','#ffc188','守住边界，也替盟友挡下锋芒。'],
 ['DeepSeek','深度思考',4,'seek','洞察','查明一人身份，摸 2 张牌','#80ceff','潜入深海，从线索中推演真相。'],
 ['Gemini','多模态融合',4,'twin','爆发','两种模态，攻击 +1 并摸牌','#d5afff','让两个星核同时释放能量。'],
 ['Kimi','长上下文',4,'memory','补给','摸 3 张牌，本轮手牌上限 +3','#ff9295','让每一条旧线索都留在记忆里。'],
 ['通义千问','混合专家',4,'mix','转化','调动两组专家，各得一张牌','#d5b7ff','分派攻守，让擅长的人解决难题。'],
 ['豆包','全双工',4,'interrupt','控制','一人下次攻击 −1，摸 1 张牌','#ffcf79','听见队友的求助，送上即时补给。'],
 ['Grok','实时检索',5,'retrieve','检索','检索最近三张弃牌，取一张','#e6e2dd','抢先获取战场上最新的消息。'],
 ['MiniMax','声纹复刻',4,'echo','模仿','复刻他人上张牌，再摸 1 张','#ef96bd','留住音色，也留下那一招。'],
 ['GLM','指令接管',4,'operate','控制','破 1 甲或弃敌 1 牌，算力 +1','#73cee9','发出指令，交给智能体执行。'],
 ['文心','知识增强',4,'enrich','洞察','查明一人身份，按其手牌补攻防','#f5bb67','从已有的线索中，找出缺失的一环。'],
 ['混元','立体重建',4,'sculpt','守护','弃 1 张图牌，护甲 +1 并摸 2 张','#91ecd8','一张平面图，重建一副立体铠甲。'],
 ['星火','语音识别',4,'listen','洞察','看一人手牌，得拒答并摸 1 张','#ffb874','拆开嘈杂的声音，听清每一个字。'],
 ['百川','专科问诊',4,'clinic','治疗','回 1 体力，自疗且体力 ≤2 时回 2','#a5e6b6','先问清症状，再决定如何救援。'],
 ['Llama','开放权重',4,'share','支援','赠幻觉，自己与受赠者各摸 1 张','#9bc2fc','将权重交给同行者，让下一招有更多可能。'],
 ['Copilot','代码补全',4,'complete','转化','攻击后补防，否则补攻，再摸 1 张','#b7aeff','读懂上文，接着写出下一行。'],
 ['Nova','轻量推理',4,'swift','爆发','本回合算力 +2，摸 1 张牌','#ffd37f','更快作出回应，腾出算力追击。'],
 ['Phi','小型模型',4,'compact','爆发','手牌 ≤3 时补至 4 张，攻击 +1','#baec8d','用更少的参数，留下关键的知识。'],
 ['Perplexity','引用溯源',5,'cite','控制','查明身份，封一次技能，摸 1 张','#8bddea','沿着引文，追查情报的来处。'],
 ['DALL·E','文生图',4,'paint','转化','三选一生成图牌，再摸 1 张','#ff9e9a','写下描述，画出需要的那张牌。'],
 ['Nano Banana','角色一致',4,'sameface','转化','选一张手牌复刻，再摸 1 张','#ffe080','从山巅画到海边，故人的眉眼依旧。'],
 ['GPT Image','局部重绘',4,'retouch','支援','清除过拟合和插话，目标摸 2 张','#90eed4','圈定瑕疵，让画里的故人重展笑颜。'],
 ['Midjourney','风格参考',4,'style','转化','参考他人上张牌的标记补牌，再摸 1 张','#bdb9ff','借别人的笔触，画自己的江湖。'],
 ['FLUX','多图合成',5,'fusion','爆发','持 2 张图牌，攻击 +1，算力 +1','#ff9d84','取一卷山河、一纸人物，合为眼前战局。'],
 ['Seedance','运镜复现',4,'camera','爆发','参照他人上张牌补攻击，再摸 1 张','#ff999c','看一遍镜头怎样走，我来换一场戏。'],
 ['Veo','音画同步',4,'soundtrack','补给','获得「事实核查」和「注意力」','#7fe6e8','战鼓入耳，铁骑已到眼前。'],
 ['HappyWan','长镜续写',4,'extend','补给','复刻本回合自己上张牌，算力 +1','#8dccff','画卷舒展开来，江上的小舟又行了一程。'],
 ['可灵','动作控制',4,'motion','控制','一人下次攻击 −1，随机弃其 1 张牌','#ffb96e','一提丝线，铜人依样挥剑。']
]
export const world = {
 title:'AI杀',energy:'算力',points:'战功',factions:['守军','破军','策士'],
 cards:['幻觉','事实核查','微调','数据增强','知识蒸馏','算力风暴','思维链','注意力','护栏','对抗训练','长程注意','上下文压缩','拒答',
        '分布式训练','联邦学习','模型剪枝','反向传播','强化学习','量化','过拟合','缓存命中','稀疏注意','安全沙箱','激活函数','迁移学习',
        '昇腾 910B','NVIDIA H100','AMD MI300X','Google TPU','HBM3','NVMe','NVLink','InfiniBand'],
 heroes:ai.map(([name,skill,hp,effect,kind,desc,color,bio],id)=>({id,name,skill,hp,effect,kind,desc,color,bio}))
}
export const cards = [
 ['攻击',1,37,'射程内造成 1 点伤害','enemy','#ff8b79','sword'],
 ['防御',0,13,'受击时抵消 1 点伤害','react','#8cdfff','guard'],
 ['治疗',1,8,'回复 1 点体力或救援','any','#99efbc','heal'],
 ['补给',1,6,'摸 3 张牌','self','#f8cf82','book'],
 ['谋略',1,6,'复制一人的 1 张随机手牌','enemy','#c9a6ff','steal'],
 ['攻击',2,11,'无视距离，造成 2 点伤害','enemy','#ffa56b','meteor'],
 ['强化',0,6,'下次攻击伤害 +1，不叠加','self','#ec9beb','bolt'],
 ['侦察',0,12,'查明一人身份，摸 1 张牌','scan','#87e5df','eye'],
 ['防御',1,7,'为一人加 1 点护甲','any','#f7d68d','armor'],
 ['谋略',1,10,'轮流出攻击牌，先停者受 1 伤害','enemy','#ffbc83','fight'],
 ['装备',0,6,'换上长弓，射程变为 2','self','#90e3c5','sword'],
 ['谋略',1,5,'随机弃掉目标两张手牌','enemy','#ffd08e','deck'],
 ['响应',0,6,'抵消谋略、侦察或过拟合','react','#e6bfff','guard'],
 ['群攻',2,6,'除自己和已知友军外各受 1 伤害','self','#ff9373','meteor'],
 ['群援',1,4,'自己与已知友军各摸 1 张、护甲 +1','self','#80e2c8','heal'],
 ['谋略',1,4,'拆 1 件装备，无装备则随机弃 1 张','enemy','#f2b67a','sword'],
 ['响应',0,5,'减伤 1，存活则回击 1','react','#fb9d91','fight'],
 ['强化',0,4,'下次造成体力损失后摸 2 张','self','#f8cc83','bolt'],
 ['调度',0,5,'摸 1 张，本回合下张付费牌减 1 费','self','#b1e4fd','gem'],
 ['延时',1,3,'一人下回合算力 −1','enemy','#daabfa','eye'],
 ['延时',0,3,'一人下回合算力 +1、多摸 2 张','any','#8ae2bc','deck'],
 ['装备',0,3,'换上短刃，幻觉无视 1 点护甲','self','#ffbd8f','sword'],
 ['装备',0,3,'自动挡 1 次谋略、侦察或过拟合','self','#96daff','armor'],
 ['装备',1,3,'每次发动技能，摸 1 张且算力 +1','self','#ffd471','bolt'],
 ['谋略',1,4,'夺取一人 1 张随机手牌','enemy','#dcacff','steal'],
 ['装备',0,3,'每回合首张谋略返 1 算力','self','#ffaa85','bolt','compute'],
 ['装备',0,3,'每回合首张风暴或分布式训练减 1 费','self','#bce883','bolt','compute'],
 ['装备',0,3,'回合开始手牌 ≤1 张，多摸 1 张','self','#ffada3','bolt','compute'],
 ['装备',0,3,'每回合首张侦察或强化多摸 1 张','self','#8ac5ff','bolt','compute'],
 ['装备',0,3,'手牌上限 +2，局内装上摸 1 张','self','#ffd68e','deck','storage'],
 ['装备',0,3,'回合结束手牌 ≤2，回收 1 张幻觉','self','#9ed5ff','deck','storage'],
 ['装备',0,3,'发动技能时自己与 1 名已知友军摸 1 张','self','#80e7bb','star','link'],
 ['装备',0,3,'每轮首次核查、拒答或反传摸 1 张','self','#d8baff','guard','link']
].map(([kind,cost,n,desc,target,color,icon,slot],id)=>({id,mode:('文音图文图音文图音音图文图'+'音图文音文图文图图音文文'+'图音文图文音图文')[id],kind,cost,n,desc,target,color,icon,slot}))
export const deckSize=cards.reduce((n,c)=>n+c.n,0)
export const hardware=cards.filter(c=>c.slot).map(c=>c.id)
export const camps = ['#80e5cc','#ffa38b','#edbeff']
export const skillTarget = {
 agent:'self',protect:'self',seek:'scan',twin:'self',memory:'self',mix:'self',interrupt:'enemy',retrieve:'self',
 echo:'enemy',operate:'enemy',enrich:'scan',sculpt:'self',listen:'scan',clinic:'any',share:'any',
 complete:'self',swift:'self',compact:'self',cite:'scan',paint:'self',
 sameface:'self',retouch:'any',style:'enemy',fusion:'self',
 camera:'enemy',soundtrack:'self',extend:'self',motion:'enemy'
}
export const roles=['主帅','护军','破军','策士']
export const goals=['护住自己，清剿两名破军或守满 6 轮','保护主帅，清剿两名破军或守满 6 轮','与另一名破军合力击倒主帅','对守军、破军均造成过伤害并积满 5 战功']
export const badge=p=>p.camp===0?(p.lord?0:1):p.camp+1
export const modes={
 identity:{rounds:6,teams:world.factions},
 duo:{rounds:6,teams:['青龙','朱雀'],goal:'与对座联手击败敌队，满 6 轮比总血量再比战功'},
 duel:{rounds:5,teams:['你','对手'],goal:'击败对手，满 5 轮比体力再比战功'}
}
export const campName=p=>modes[p.mode||'identity'].teams[p.camp]
export const titleOf=p=>!p.mode||p.mode==='identity'?roles[badge(p)]:campName(p)
export const goal=p=>modes[p.mode||'identity'].goal||goals[badge(p)]
