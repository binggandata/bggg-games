// Character names refer to the art supplied for this fan project.
// Move names, hitboxes and tuning in this file are game adaptations.
export const OPEN_3D_FIGHTER_IDS = [] as const
export const OPEN_2D_FIGHTER_IDS = ['han','wan','yin','le','dan','zhu','zhong','bi','staff','tian','lu','fang','long','he','wei','yang','ning','peng'] as const
const projectile=(kind:string,speed:number,radius:number,options={})=>({
  kind,speed,radius,lifetimeFrames:76,gravity:0,absorbable:true,...options
})
const dash=(label:string,damage:number,x:number,y:number,extra={})=>({
  label,damage,movement:{x,y},active:13,startup:7,radius:52,recovery:17,...extra
})
const rise=(label:string,y:number,x=255)=>dash(label,9,x,y,{angle:80,offset:{x:6,y:30},radius:54,startup:5,active:16})
const cast=(label:string,damage:number,projectile:any,extra={})=>({
  label,damage,projectile,startup:10,recovery:20,...extra
})
const ward=(label:string,damage:number,extra={})=>({
  label,damage,radius:76,offset:{x:0,y:0},startup:5,active:22,recovery:24,...extra
})
export const characters=[
 {name:'韩立',school:'落云宗',realm:'元婴初期',pic:0,attr:'剑阵 · 雷遁',tint:'#66ffe1',
  style:'飞剑追敌，雷遁突进。冰焰可定住近身对手。',stats:[99,1.36,1.09,1.04,1],
  arts:[cast('青竹蜂云剑',10,projectile('arrow',915,17,{homing:12})),dash('辟邪神雷',14,925,140),rise('风雷翅',1200,358),ward('紫罗极火',8,{statusEffect:'stun',statusFrames:40,active:10})]},
 {name:'南宫婉',school:'掩月宗',realm:'元婴初期',pic:1,attr:'火环 · 反制',tint:'#ff945f',
  style:'朱雀环去而复返。贴身时用轮回功反击。',stats:[93,1.31,1.14,1.01,1.02],
  arts:[cast('朱雀环',11,projectile('fireball',772,25,{returns:true,lifetimeFrames:106})),dash('流火穿云',15,783,95,{radius:59}),rise('朱雀凌空',1130),ward('素女轮回功',12,{counters:true})]},
 {name:'银月',school:'器灵',realm:'白狐化形',pic:2,attr:'幻术 · 轻身',tint:'#dfb2ff',
  style:'身法轻灵，幻雾使对手沉睡，接蓄力击飞。',stats:[81,1.62,1.28,.93,1.13],
  arts:[cast('月华刃',7,projectile('needle',1060,15),{startup:7,recovery:14}),dash('狐影掠阵',11,1070,100,{startup:5}),rise('土遁腾身',1150,410),ward('幻雾迷心',3,{statusEffect:'sleep',statusFrames:80,startup:11,active:12,radius:86})]},
 {name:'乐上师',school:'慕兰',realm:'元婴中期',pic:3,attr:'青焰 · 控场',tint:'#6cdcff',
  style:'灯焰追踪，白莲光幕能把飞来的法宝弹回。',stats:[106,1.22,1.01,1.08,.94],
  arts:[cast('青铜古灯',14,projectile('energy-orb',588,30,{homing:19}),{startup:16,recovery:27}),dash('青焰焚风',16,690,135,{startup:11}),rise('雪雕御风',1090,310),ward('白莲光幕',6,{reflectsProjectiles:true,active:32})]},
 {name:'韩立',school:'乱星海',realm:'结丹期',pic:0,attr:'御虫 · 夺宝',tint:'#f5d676',
  style:'噬金虫追咬，古宝花篮吸收远处袭来的法术。',stats:[91,1.46,1.19,.96,1.08],
  arts:[cast('噬金虫群',8,projectile('needle',695,22,{homing:21}),{startup:8,recovery:16}),dash('青元剑芒',13,810,110),rise('御剑凌空',1100),ward('古宝花篮',4,{absorbsProjectiles:true,active:29})]},
 {name:'南宫婉',school:'掩月宗',realm:'结丹期',pic:1,attr:'赤焰 · 强攻',tint:'#ff6664',
  style:'火环直击，烈焰贴身爆发。出招后留意空当。',stats:[94,1.37,1.08,1.05,.99],
  arts:[cast('朱雀火环',12,projectile('fireball',860,22,{explosionRadius:60})),dash('飞焰逐月',14,885,95),rise('火羽升空',1070),ward('赤焰焚身',16,{radius:92,startup:17,active:8,recovery:25})]}, 
 {name:'仲神师',school:'慕兰',realm:'神师',pic:4,attr:'分神 · 缩地',tint:'#83baff',
  style:'三宝压制远处，缩地贴身，分神抵御反击。',stats:[92,1.56,1.2,.96,1.09],
  arts:[cast('三宝连星',9,projectile('energy-orb',822,20,{homing:14})),dash('缩地成寸',11,1190,120,{active:10}),rise('飞云渡',1170,386),ward('分神双影',10,{counters:true,active:19})]},
 {name:'毕神师',school:'慕兰',realm:'神师',pic:5,attr:'金钱 · 领域',tint:'#ffc551',
  style:'金钱来回穿阵。展开领域，弹开远程攻击。',stats:[118,1.15,.99,1.1,.91],
  arts:[cast('飞钱夺阵',12,projectile('energy-orb',687,28,{returns:true,lifetimeFrames:122})),dash('金刚摧山',18,685,65,{startup:14}),rise('金光托身',1070),ward('金钱领域',10,{radius:95,reflectsProjectiles:true,active:25})]},
 {name:'祝神师',school:'慕兰',realm:'神师',pic:6,attr:'地脉 · 震击',tint:'#ffaf51',
  style:'飞沙贴地扫过。预判落点，用地脉震飞敌手。',stats:[105,1.21,1.04,1.09,.95],
  arts:[cast('飞沙走石',11,projectile('ground-wave',745,25,{gravity:230,bounces:3})),dash('杖扫千军',14,601,120,{radius:73}),rise('驭土凌云',1160),ward('地脉震击',18,{startup:18,active:8,angle:81,radius:110,recovery:32})]},
 {name:'田锺',school:'慕兰',realm:'神师',pic:7,attr:'刚体 · 破阵',tint:'#f78750',
  style:'法球开路，甲刃近身。燃血一击也会自伤。',stats:[111,1.43,1.06,1.12,.96],
  arts:[cast('裂甲劲',8,projectile('energy-orb',940,20,{lifetimeFrames:36})),dash('破阵冲锋',16,875,90),rise('踏空重拳',1105),ward('燃血破军',22,{startup:16,active:9,selfDamage:5,radius:87,recovery:32})]},
 {name:'陆夫人',school:'阴罗宗',realm:'元婴中期',pic:8,attr:'血阵 · 困敌',tint:'#ff599b',
  style:'血丝缓慢追敌。圈住对手后接横向重击。',stats:[86,1.42,1.23,.96,1.07],
  arts:[cast('血丝追魂',10,projectile('energy-orb',550,23,{homing:24,lifetimeFrames:115})),dash('暗影穿心',13,968,145),rise('幽幡离地',1190),ward('血罗禁阵',6,{statusEffect:'stun',statusFrames:54,startup:12,radius:88,active:9})]},
 {name:'房坤',school:'阴罗宗',realm:'元婴后期',pic:9,attr:'魔相 · 噬魂',tint:'#b08aff',
  style:'魔相重击范围大。鬼幡能吸收飞来的法术。',stats:[116,1.17,1.01,1.12,.89],
  arts:[cast('阴罗鬼火',15,projectile('fireball',670,33,{explosionRadius:75}),{startup:17,recovery:28}),dash('魔相横空',19,708,109,{radius:72,startup:13}),rise('黑云托月',1080),ward('鬼罗幡',8,{absorbsProjectiles:true,radius:86})]},
 {name:'龙晗',school:'天道盟',realm:'元婴中期',pic:10,attr:'舰炮 · 护阵',tint:'#ffde85',
  style:'舰炮弹速快。上古玉符可将法宝原路弹回。',stats:[100,1.28,1.08,1.01,1],
  arts:[cast('天阙舰炮',13,projectile('blaster',1180,19),{startup:16,recovery:25}),dash('龙吟穿阵',13,837,105),rise('乘舟御空',1125),ward('上古玉符',7,{reflectsProjectiles:true,active:31,radius:82})]},
 {name:'合欢老魔',school:'合欢宗',realm:'元婴后期',pic:11,attr:'魔眼 · 慑魂',tint:'#f085ff',
  style:'魔眼锁魂，趁对方沉睡时蓄力一击。',stats:[107,1.32,1.12,1.06,.95],
  arts:[cast('紫瞳魔光',12,projectile('energy-orb',752,23,{homing:9})),dash('魔影疾掠',15,903,100),rise('紫气腾身',1088),ward('万瞳摄魄',5,{statusEffect:'sleep',statusFrames:68,startup:14,radius:94,active:8})]},
 {name:'魏无涯',school:'化意门',realm:'元婴后期',pic:12,attr:'毒蛟 · 蚀灵',tint:'#86f76e',
  style:'毒蛟追敌，近身用毒云定住对手再连招。',stats:[107,1.28,1.05,1.04,.96],
  arts:[cast('蝮尸毒蛟',12,projectile('energy-orb',646,27,{homing:29,lifetimeFrames:99}),{startup:14,recovery:23}),
    dash('碧雾侵身',6,715,78,{active:16,multiHit:2}),rise('腾蛟化雾',1170,350),
    ward('蝮尸毒云',7,{statusEffect:'stun',statusFrames:47,startup:14,active:13,radius:97,recovery:27})]},
 {name:'至阳上人',school:'太真门',realm:'元婴后期',pic:13,attr:'金剑 · 破阵',tint:'#ffcd43',
  style:'飞剑出手快，三剑合斩范围大，需提前蓄势。',stats:[104,1.29,1.03,1.08,.92],
  arts:[cast('太真御衡剑',13,projectile('arrow',1060,22),{startup:13,recovery:24}),
    dash('流金贯日',15,845,97,{radius:59}),rise('御剑乘阳',1135,310),
    ward('三剑合璧',20,{startup:22,active:8,radius:111,angle:68,recovery:34})]},
 {name:'白凝',school:'散修',realm:'元婴中期巅峰',pic:14,attr:'寒气 · 冰封',tint:'#a4e7ff',
  style:'雪刃来回穿阵，云雪诀冰封近敌，伺机追击。',stats:[86,1.51,1.25,.95,1.09],
  arts:[cast('飞雪回锋',8,projectile('needle',837,21,{returns:true,lifetimeFrames:89}),{startup:9,recovery:18}),
    dash('穿云拂雪',10,1010,108,{startup:6,active:10}),rise('霜鹤凌空',1195,404),
    ward('云雪诀',5,{statusEffect:'stun',statusFrames:53,startup:12,active:11,radius:80,recovery:24})]},
 {name:'吾鹏',school:'贝叶宗',realm:'元婴中期巅峰',pic:15,attr:'佛珠 · 反制',tint:'#ffae51',
  style:'佛珠回旋，金刚掌正面强攻，金身能反弹法宝。',stats:[117,1.15,.99,1.12,.93],
  arts:[cast('贝叶念珠',11,projectile('energy-orb',711,27,{returns:true,lifetimeFrames:117}),{startup:12,recovery:24}),
    dash('金刚掌',17,668,98,{startup:13,radius:62}),rise('莲台引渡',1120,290),
    ward('不动金身',8,{reflectsProjectiles:true,active:30,radius:87,recovery:21})]}
].map((c,i)=>({...c,id:OPEN_2D_FIGHTER_IDS[i]}))
export const OPEN_FIGHTER_PACKS=characters.map(c=>{
 const [weight,run,air,power,speed]=c.stats
 return {id:c.id,identity:{displayName:c.name,archetype:c.attr,playstyle:c.style,
   colors:{primary:c.tint,secondary:'#133540',accent:'#ffda9e'}},
   gameplay:{size:{width:58,height:c.pic===0?122:117},spriteReferenceHeight:140,weight,
    dash:run+.16,dashFrames:10,run,air,gravity:.104,fall:2.45,fastFall:3.1,jump:2.5,doubleJump:2.32,
    jumpSquat:3,shortHop:.72,power,speed,reach:1.23,
    specials:Object.fromEntries(['neutral','side','up','down'].map((a,n)=>[a+'-special',c.arts[n]]))}}
})



