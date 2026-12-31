// Race distances and wins refer to the WorldSSP results sheets. Corner radii,
// scenery, traffic and elevation are authored for arcade racing.
export const tracks=[
 {name:'波尔蒂芒',country:'葡萄牙',code:'PT',en:'PORTIMÃO',circuit:'阿尔加维国际赛车场',len:4592,win:'3 月 28、29 日 · 双冠',date:'03.28–29',wins:2,theme:'落日飞坡',hint:'翻过山脊后收油入弯，下坡时开氮气。',difficulty:'入门',pace:61.5,traffic:173,curve:0},
 {name:'巴拉顿公园',country:'匈牙利',code:'HU',en:'BALATON PARK',circuit:'巴拉顿公园赛道',len:4075,win:'5 月 2 日 · 第一回合冠军',date:'05.02',wins:1,theme:'帆影湖湾',hint:'湖岸连续变向，出弯前留意身侧对手。',difficulty:'进阶',pace:64.5,traffic:148,curve:1},
 {name:'莫斯特',country:'捷克',code:'CZ',en:'MOST',circuit:'莫斯特赛车场',len:4212,win:'5 月 16、17 日 · 双冠',date:'05.16–17',wins:2,theme:'雾林古堡',hint:'林间雾气遮挡视线，长直道尽头有急弯。',difficulty:'困难',pace:66,traffic:128,curve:2},
 {name:'米萨诺',country:'意大利',code:'IT',en:'MISANO',circuit:'米萨诺世界赛道',len:4226,win:'6 月 13 日 · 第一回合冠军',date:'06.13',wins:1,theme:'霓虹狂夜',hint:'高速长弯接密集车流，留好氮气准备冲刺。',difficulty:'挑战',pace:68,traffic:107,curve:3}
]
// Each bend is authored in metres [entry, exit, signed degrees, suggested m/s].
// Groups are separated by launch and landing straights. Positive yaw turns right.
const layouts=[
  [ // Portuguese crests and a long downhill hairpin
    [400,550,72,52],[680,837,-77,52],
    [1200,1372,-96,50],[1510,1678,94,50],
    [2060,2200,88,48],[2320,2510,-144,45],
    [2930,3102,104,49],[3230,3385,-98,48],
    [3800,3960,-85,50],[4190,4370,136,45]
  ],
  [ // Alternating lakefront esses
    [400,519,-72,49],[572,710,96,46],[758,845,-46,50],
    [1180,1322,103,46],[1425,1597,-139,44],
    [2050,2187,-102,45],[2242,2408,135,44],[2460,2568,-60,50],
    [2930,3078,123,43],[3140,3292,-126,43],[3345,3435,58,46],
    [3790,3945,121,44]
  ],
  [ // Tighter hillclimb hairpins, with a short chicane after the castle
    [400,530,115,42],[620,790,-146,43],
    [1190,1310,-102,43],[1380,1545,152,40],[1596,1700,-78,45],
    [2040,2192,138,41],[2270,2440,-158,40],[2490,2576,55,47],
    [2920,3031,-94,43],[3078,3201,104,43],[3280,3420,-123,42],
    [3790,3954,153,40],[4006,4116,-88,44]
  ],
  [ // Night sprint with several short changes of direction and two tight reversals
    [400,506,-94,42],[563,711,138,40],[763,846,-70,43],
    [1180,1327,-148,37],[1387,1548,159,38],[1598,1692,-77,44],
    [2040,2150,95,42],[2196,2312,-112,39],[2373,2529,158,37],
    [2920,3078,-164,36],[3128,3245,115,39],[3294,3420,-116,40],
    [3780,3942,162,37],[4004,4123,-118,39]
  ]
]
const ease=.18
export const corners=layouts.map(list=>list.map(([start,end,angle,speed])=>({
  start,end,dir:Math.sign(angle),speed,angle:Math.abs(angle),
  peak:angle*Math.PI/(180*(end-start)*(1-ease))
})))
export const height=(s,k)=>k===0?8.1*Math.sin(s/88-.45)+3.1*Math.cos(s/56):k===2?3.6*Math.sin(s/94+1.4):0
export const pitch=(s,k)=>Math.asin((height(s+2,k)-height(s-2,k))/4)

// Curvature eases from zero to a constant radius and back, with zero derivative
// at the joins. Its integral over [start,end] equals the requested turn angle.
export function curvature(s,k){
  for(const c of corners[k]){
    if(s<=c.start)return 0
    if(s>=c.end)continue
    const t=Math.min(1,Math.min(s-c.start,c.end-s)/((c.end-c.start)*ease))
    return c.peak*t*t*(3-2*t)
  }
  return 0
}

// Integrate once on a one-metre arc-length grid. Steering, camera, kerbs,
// traffic and decoration all address the same moving tangent/normal frame.
const offset=64
const paths=tracks.map(({curve:k,len})=>{
  const n=len+offset+401
  const x=new Float64Array(n),z=new Float64Array(n),yaw=new Float64Array(n)
  for(let i=1;i<n;i++){
    const s=i-offset-.5
    yaw[i]=yaw[i-1]+curvature(s,k)
    const a=(yaw[i]+yaw[i-1])*.5,horizontal=Math.cos(pitch(s,k))
    x[i]=x[i-1]+Math.sin(a)*horizontal
    z[i]=z[i-1]-Math.cos(a)*horizontal
  }
  return {x,z,yaw}
})
function sample(table,s){
  const u=Math.max(0,Math.min(table.length-1,s+offset))
  const i=Math.min(table.length-2,Math.floor(u))
  return table[i]+(table[i+1]-table[i])*(u-i)
}
export function heading(s,k){return sample(paths[k].yaw,s)}
export function point(s,k,x=0){
  const path=paths[k],a=heading(s,k)
  return {x:sample(path.x,s)+x*Math.cos(a),z:sample(path.z,s)-path.z[offset]+x*Math.sin(a)}
}
// Legacy exports: the centre line's lateral position and its unwrapped yaw.
export const road=(s,k)=>sample(paths[k].x,s)
export const slope=heading
