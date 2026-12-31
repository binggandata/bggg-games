export const OPEN_STAGE_IDS=['sky','moor','valley','sea','ice'] as const
export const DEFAULT_STAGE_ID=OPEN_STAGE_IDS[0]

// [centre x, surface y, playable width]. The lower shelves start beyond the
// solid deck, leaving space for a fighter to rise past its side wall.
const pair=(x:number,y:number,width:number)=>[[-x,y,width],[x,y,width]]
export const arenas=[
 {id:'sky',name:'天南战场',sub:'天阙飞舟',description:'从两翼飞舟跳往中间高台，落到下层可借浮舟回场。',
  length:1360,tiles:[...pair(488,160,392),[0,322,490],...pair(844,-158,256)]},
 {id:'moor',name:'慕兰草原',sub:'巨兽压境',description:'宽阔的主战场上耸立中央平台，左右高处可夹击中路。',
  length:1440,tiles:[[0,155,560],...pair(444,315,420),...pair(864,-148,224)]},
 {id:'valley',name:'黄枫谷',sub:'双台对称',description:'左右各有两层阶台，中间留出直落谷底主台的空隙。',
  length:1320,tiles:[...pair(374,152,464),...pair(242,324,346),...pair(834,-164,276)]},
 {id:'sea',name:'乱星海',sub:'孤舟险渡',description:'三座礁台与上层浮岛交错，落在两侧浅礁仍能跳回船上。',
  length:1240,tiles:[...pair(560,149,308),[0,173,324],...pair(322,323,330),...pair(808,-174,304)]},
 {id:'ice',name:'虚天殿',sub:'浮阶登顶',description:'两条错落的浮阶直通殿顶，右侧高台可俯攻主殿。',
  length:1280,tiles:[[-520,151,328],[231,168,462],[-178,307,396],[522,342,330],...pair(826,-158,300)]}
]
export const OPEN_STAGE_PACKS=arenas.map(({id,name,description,length,tiles})=>({
 id,identity:{displayName:name,series:'云巅斗法',description},
 gameplay:{platforms:[{id:'main',kind:'ground',x:0,y:-49,width:length,height:98},
 ...tiles.map(([x,y,width],i)=>({id:'tile'+i,kind:'platform',x,y:y-10,width,height:20}))],
 ledges:['left','right'].map(side=>({platformId:'main',side})),
 spawns:[{x:-213,y:0},{x:213,y:0}],blastZone:{left:-1210,right:1210,top:815,bottom:-440}},
 render:{kind:'2d',art:{width:1600,height:900,originPx:{x:800,y:659},worldUnitsPerPixel:1}},runtime:{},colors:{},license:{}
}))
