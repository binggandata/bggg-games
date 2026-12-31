import {cameraSight} from './visibility.js'
import {dist,weapons} from './data.js'
import {unavailable,range,limit} from './distill.js'

// Progress follows the player's actual objectives. Taking the east route
// first, or authorising both wings at once, can legitimately skip a stage.
function stage(g){
  if(g.count===3)return 8
  if(g.count===2)return g.boss?.hp?6:7
  const authorised=g.cards.some(c=>!c.taken&&c.auth?.done)
  if(g.count===1)return authorised?5:4
  return authorised?3:g.staging?1:2
}

export function createTutorial(){
  let player,origin,shown,started,contactUntil,nextLesson,lastStage,destinationUntil
  const learnt=new Set(),dismissed=new Map()
  function reset(p){
    player=p
    origin={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch}
    shown=null
    learnt.clear()
    dismissed.clear()
    lastStage=contactUntil=nextLesson=destinationUntil=0
  }

  // Notice actions performed out of order, including actions that happened
  // while a higher-priority hint was on screen or the player held the map.
  function observe(g,input){
    const p=g.p
    if(Math.abs(p.yaw-origin.yaw)+Math.abs(p.pitch-origin.pitch)>.14)learnt.add('look')
    if(dist(p,origin)>.5)learnt.add('move')
    if(input.keys.has('Tab'))learnt.add('map')
    if(p.crouch>.18||input.crouch)learnt.add('crouch')
    if(p.sprint>.45)learnt.add('sprint')
    if(p.vy>0)learnt.add('jump')
    if(p.ads>.18)learnt.add('aim')
    if(p.slot!==0)learnt.add('swap')
    if(g.order)learnt.add('orders')
    if(g.lastHit||p.kick>0||p.ammo.some((n,i)=>n<weapons[i].mag))learnt.add('shoot')
    if(p.cd>0)learnt.add('skill')
    if(p.specialCD>0)learnt.add('special')
    if(p.reload)learnt.add('reload')
    if(p.distills>0)learnt.add('drain')
    if(g.pulse.aiming||p.bombs<2)learnt.add('bomb')
  }

  function update(g,input){
    const {p,t,boss,agent,signature}=g
    if(player!==p)reset(p)
    observe(g,input)
    const step=stage(g)
    // Leave time to read a new destination before offering optional drills.
    // Only simulated time counts, so pausing never consumes a hint.
    if(step!==lastStage){
      lastStage=step
      if(step>=3)destinationUntil=t+3.5
    }
    if(shown?.once&&t-started>=5){
      learnt.add(shown.id)
      if(shown.priority===1&&step>=3)nextLesson=t+3
    }
    const pick=(desktop,mobile)=>input.touch?mobile:desktop
    const move=pick('WASD','左摇杆'),side=pick('A / D','左摇杆')
    const fire=pick('左键','开火'),aim=pick('右键','瞄准')
    const take=pick('E','靠近'),reload=pick('R','补充')
    const candidates=[]
    function add(id,key,title,body,priority=0,once=false){
      if((once&&learnt.has(id))||dismissed.get(id)>t)return
      if(once&&(priority===1&&t<nextLesson||priority<=2&&t<destinationUntil))return
      candidates.push({id,key,title,body,priority,once})
    }
    const lesson=(id,key,title,body,priority=1)=>add(id,key,title,body,priority,true)
    const urgent=(id,key,title,body)=>add(id,key,title,body,4)
    const action=(id,key,title,body)=>add(id,key,title,body,3)
    const danger=boss?.vault
    const closeBoss=boss?.hp&&dist(p,boss)<22&&cameraSight(g,boss)
    const charging=(closeBoss||danger?.atRisk)&&danger?.phase==='charge'
    if(charging&&danger.atRisk){
      urgent('dodge',side,danger.follow?'再躲一次！':'马上横移！','横向跑出地上的红色火线，别沿着红线后退。')
    }
    if(g.lab&&p.glitched){
      if(p.training)urgent('cleanse','停留','保持在青圈内','连续训练 1.2 秒恢复控制。失去的属性不会返还。')
      else urgent('glitch',move,'失智了，先回集群','沿雷达路线回南区青色十字。你会乱射，别靠近队友。')
    }else if(g.lab&&g.threat){
      urgent('threat',move,'有人正在蒸馏你','退到 10 米外、躲进掩体，或对施法者造成 24 点伤害。')
    }
    if(g.lab&&p.link){
      action('link',pick('按住 T','蒸馏'),'保持准星对准目标','保持在 10 米内，等进度走满。松手或被遮挡会中断。')
    }
    if(g.pulse.aiming){
      action('throw',pick('松开 G','松手'),'调整投弹落点',pick('移动鼠标，让橙圈落在目标旁。松开投掷，右键取消。','滑动调整橙圈落点，松手投掷。炸弹不会伤到自己。'))
    }
    if(g.reading){
      action('reading',pick('按住 E','停留'),'正在读取 '+g.reading.id+' 卡',pick('保持在展台旁，按满 2 秒。松手或走远都要重新读取。','在展台旁停留满 2 秒。走远会重新计时。'))
    }
    if(!p.glitched&&!p.link&&!g.pulse.aiming&&!g.reading){
      const nearby=input.touch?6:2.4
      const terminal=g.cards.find(c=>c.auth&&!c.auth.done&&dist(p,c.auth)<=nearby)
      const card=g.cards.find(c=>!c.taken&&dist(p,c)<=nearby)
      if(terminal)action('access'+terminal.id,take,'激活 '+terminal.id+' 区终端',pick('按一次即可授权。绿标指向显卡，金色标记指向未授权终端。','进入终端 2.4 米内自动授权，再去同字母的绿色显卡标记。'))
      if(card){
        if(card.auth&&!card.auth.done)action('locked'+card.id,move,card.id+' 卡尚未授权','先回大厅激活同字母的金色终端，再来这个展台。')
        else if(card.auth||step===7)action('collect'+card.id,pick('按住 E','靠近'),'拿走 '+card.id+' 区显卡',pick('按住两秒完成读取。留在展台旁，取卡后还能恢复生命。','进入展台 2.4 米内停留两秒，自动取卡并恢复生命。'))
      }
      if(g.lab&&p.training)action('healing','停留','集群训练中','站在青圈内每秒恢复 40 点生命。训练时仍会受伤。')
      if(charging)action('charge',side,'机甲正在蓄力',p.bombs&&!p.reload?'避开红线，投掷脉冲炸弹命中机甲可以打断蓄力。':'红线外才安全。先躲避，等机甲散热再集中开火。')
      if(closeBoss&&danger?.phase==='vent'&&!p.reload&&p.ammo[p.slot])action('vent',fire,'护盾关闭，瞄准头部','趁机甲散热，朝金色头部标记射击。护盾重启后及时换位。')

      const cap=weapons[p.slot].mag,ammo=p.ammo[p.slot]
      const free=agent.id===4&&p.active>0
      const visible=g.bots.some(b=>b.hp&&!b.hacked&&dist(p,b)<24&&cameraSight(g,b))
      if(visible||g.aimTarget?.hp||g.lastWound&&t-g.lastWound.at<1.15)contactUntil=t+.65
      const fighting=!g.staging&&t<contactUntil
      const crouch=pick('Ctrl / Z','蹲下')
      if(p.hp<=p.max*.35){
        if(g.lab&&dist(p,g.homes[0])<11)lesson('return',move,'生命不足，回青圈','走到青色十字的显卡集群里，停留即可快速回血。',3)
        else if(g.meds.some(m=>!m.taken))lesson('medkit',move,'先找掩体回血','雷达上绿色小十字是急救箱。靠近可恢复 46 点生命。',3)
      }
      if(!free&&!p.reload&&ammo<=Math.ceil(cap*.22))lesson('low',reload,'Token 快用完了','躲到掩体后补满当前武器，也可以切枪继续射击。',3)
      if(p.reload)action('loading','等待','补充 Token 中','先避开敌人火力。切换武器会打断这次补充。')
      if(fighting&&!p.reload){
        if(g.lastWound&&t-g.lastWound.at<1.8)lesson('evade',side,'移动躲开追击','准星边缘的弧线指向来袭方向，横移到掩体后再探头。',2)
        lesson('aim',aim,'对准敌人',pick('按住右键开镜，准星对准头部。松开可恢复视野。','点瞄准开镜，把准星移到头部。再点一次退出。'),2)
        lesson('shoot',fire,'瞄准对手开火',pick('左键点射，命中头部造成双倍伤害。青色标记是队友。','按住开火并滑动瞄准，命中头部造成双倍伤害。'),2)
        if(!p.cd&&(agent.id!==3||g.bots.some(b=>b.hp&&!b.hacked&&dist(p,b)<=11&&cameraSight(g,b))))
          lesson('skill',pick('F','技能'),agent.skill,agent.desc+'。',2)
        const target=g.aimTarget
        const injectable=target?.hp&&!target.boss&&!target.hacked&&!target.glitched&&!target.recall&&!target.training&&dist(p,target)<=20
        const inReach=agent.id===3?injectable:agent.id!==1||g.bots.some(b=>b.hp&&!b.boss&&!b.hacked&&dist(p,b)<=12&&cameraSight(g,b))
        if(!p.specialCD&&signature&&inReach)
          lesson('special',pick('C',signature.short),signature.name,signature.desc+'。',2)
        if(g.lab&&p.stacks<limit&&p.readyAt<=t&&g.drainAim&&!g.drainAim.ally&&dist(p,g.drainAim)<=range&&cameraSight(g,g.drainAim)&&!unavailable(g,g.drainAim))
          lesson('drain',pick('按住 T','蒸馏'),'蒸馏近处守卫','按住不放并持续瞄准，夺取属性。对方会失智乱射。',2)
        if(p.bombs)lesson('bomb',pick('按住 G','投弹'),'脉冲炸弹','按住预览轨迹，松手投掷。命中可让附近守卫眩晕。',2)
        lesson('strafe',side,'开火后换个位置','守卫会躲闪，也会瞄头。别一直站在原地对射。',2)
      }
      if(!fighting&&!p.reload&&!free&&ammo<cap)lesson('reload',reload,'提前补充 Token','每次开枪消耗 1 Token。趁周围安全，把当前武器补满。',2)
      const gate=g.hq.gates.find(d=>!d.open&&dist(d,p)<11&&Math.abs(d.z-p.z)<3)
      if(gate&&p.bombs&&!p.reload&&!fighting)
        lesson('breach'+gate.id,pick('按住 G','投弹'),'炸开橙色隔断','让落点贴近橙色门，松手炸出捷径。也可沿雷达路线绕行。',2)
      if(g.lab&&!fighting&&!p.training&&dist(p,g.homes[0])<3.4)
        lesson('home','青圈','记住我方显卡集群','受伤或失智就回来训练。青圈能回血、清除异常，不能补回属性。',2)
      if(g.lab&&!fighting&&!g.staging&&g.drainAim?.ally)
        lesson('friendly','青标','这是你的队友','蒸馏队友会让他失智乱射。建议瞄准 10 米内的敌人。')
      if(!g.count&&!g.cards.some(c=>c.auth?.done)&&!fighting){
        lesson('look',pick('鼠标','右侧滑动'),'环顾大厅',pick('移动鼠标转向。拿齐三张显卡，再回这里的蓝圈撤离。','在屏幕右侧滑动转向。拿齐三张显卡后回这里撤离。'))
        lesson('move',move,'向金色终端出发',pick('W 前进、S 后退、A 和 D 横移。沿雷达路线去 A 或 B。','拖动左下摇杆，沿雷达路线去 A 或 B，推到底可疾跑。'))
        lesson('map',pick('Tab','雷达'),'查看战术地图',pick('按住 Tab 看全图。白箭头是你，青点是队友，红点是敌人。','点左上雷达看全图。白箭头是你，红点是敌人，再点关闭。'))
        lesson('crouch',crouch,'试试蹲下',pick('按住 Ctrl 或按 Z 切换蹲姿。借矮箱遮住身体，起身再射击。','点蹲下藏到矮箱后。移动会变慢，再点一次站起。'))
      }
      if((step===3||step===5)&&!fighting){
        lesson('sprint',pick('Shift','左摇杆'),'快速穿过通道',pick('移动时按住 Shift 疾跑。快到拐角时松开，准备瞄准。','把摇杆推到底疾跑。快到拐角时放慢，准备瞄准。'))
        if(g.allies.some(a=>a.hp&&!a.remote))lesson('orders',pick('Q','小队'),'给队友下指令','循环切换固守、集合和自主。需要贴身掩护时选择集合。')
        lesson('swap',pick('1 / 2 / 3','切枪'),'按距离选择武器',pick('1 是卡宾枪，2 是近战霰弹枪，3 是手枪。也可用滚轮。','点切枪，在卡宾枪、近战霰弹枪和手枪之间切换。'))
        lesson('jump',pick('空格','跳'),'越过矮箱','靠近低矮障碍时向前跳。高墙请沿雷达路线绕行。')
      }
    }
    if(g.lab&&p.glitched)add('recover','青圈','训练能恢复控制','我方显卡集群在南区，跟随雷达上的青色路线。')
    else if(step===8)add('extract',move,'三卡到手，撤离！','沿雷达路线跑回南区电梯。走进蓝色光圈就能获胜。')
    else if(step===7)add('vault',move,'最后一张显卡','黑夹克已被击毁，去核心展厅北端的 C 展台读取显卡。')
    else if(step===6){
      if(closeBoss)add('boss',side,boss.rage?'小心连续重炮':'寻找机甲破绽',boss.rage?'三路齐射后可能再次瞄准，看到第二条红线还要再躲。':'侧冲后会举盾蓄力。躲开红线，等散热时再打金色头部。',2.5)
      else add('approach',move,'前往核心展厅','沿雷达路线寻找黑夹克机甲。击毁它才能读取 C 卡。')
    }else if(step===3||step===5){
      const c=g.cards.find(c=>c===g.routeGoal)||g.cards.find(c=>c.auth?.done&&!c.taken)
      const alt=g.cards.find(card=>card.auth&&card.auth===g.routeGoal)
      if(alt)add('optional'+alt.id,move,'沿途可授权 '+alt.id+' 区','雷达指向较近的终端。也可以直接前往已授权的 '+c.id+' 区取卡。')
      else add('route'+c.id,move,'前往 '+c.id+' 区显卡库','已授权。沿雷达路线去'+(c.id==='A'?'西北':'东北')+'角的展台，'+pick('按住 E 两秒取卡。','靠近并停留两秒取卡。'))
    }else{
      const id=g.cards.find(c=>!c.taken).id
      add('terminal'+step,move,step===4?'去激活 '+id+' 区终端':'先激活一处终端','沿雷达路线走到金色终端旁，'+pick('按 E 授权。','靠近自动授权。')+(step===4?'随后去同区显卡库。':'A、B 任选一边开始。'))
    }
    // Stabilise optional tips only while they still apply. Finishing an
    // action or encountering an immediate danger must advance this frame.
    const fallback={id:'help',key:pick('P','暂停'),title:'查看操作说明',body:'暂停游戏后可查看按键、任务和技能说明。',priority:-1}
    const top=candidates.reduce((a,b)=>b.priority>a.priority?b:a,fallback)
    const current=candidates.find(c=>c.id===shown?.id)
    const best=current?.once&&t-started<1.6&&top.priority===current.priority?current:top
    if(shown?.id!==best.id)started=t
    shown=best
    return {id:best.id,key:best.key,title:best.title,body:best.body,step,total:8,urgent:best.priority===4}
  }

  function skip(g,input){
    if(shown&&player===g.p){
      if(shown.once)learnt.add(shown.id)
      else dismissed.set(shown.id,g.t+4)
      shown=null
    }
    return update(g,input)
  }
  return {update,skip}
}
