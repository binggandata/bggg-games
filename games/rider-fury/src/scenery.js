import {Parts,matte,group,unlit,paint,plane} from './model.js'
export const palettes=[
 {fog:0xffbe7c,road:'#604952',ground:'#c77b36',line:'#fb4024',rail:'#f7d7ad',post:0x67362c,light:0xffcd38},
 {fog:0xc1eaff,road:'#4c5965',ground:'#11bcd2',line:'#08ae72',rail:'#f7f7ee',post:0x374459,light:0xffc43c},
 {fog:0xc1d4dc,road:'#404858',ground:'#658543',line:'#ffd645',rail:'#2057ae',post:0x28333f,light:0xffce65},
 {fog:0x541773,road:'#282342',ground:'#201647',line:'#eb259e',rail:'#03cdec',post:0x4f539f,light:0xa3fcff}
]
const pi=Math.PI
function windmill(g,p,x){
  p.tube(0xfbdcc5,[x,-1,0],[x,15,0],.5,.24)
  const blades=new Parts()
  for(let i=0;i<3;i++){
    const a=i*pi*2/3
    blades.tube(0xffe4c1,[0,0,0],[Math.sin(a)*8,Math.cos(a)*8,0],.51,.069,5)
  }
  blades.ell(0xffe7d1,0,0,.09,.5,.52,.54)
  g.rotor=blades.build(g,matte);g.rotor.position.set(x,15,.46)
}
function tribune(p,sign,s,night){
  const x=16.7*s
  p.box(0x364363,x,1.41,0,9,3.1,21)
  for(let k=0;k<5;k++){
    const h=2.7+k*.66
    p.box(0x55678e,x+(k-2)*s*1.62,h,0,1.8,1.3,20)
    for(let i=0;i<25;i++){
      sign.box([0xff3c86,0x22a5ee,0xf9ebaf,0xffab43,0x3f6782][(i*k+2*i+k)%5],x+(k-2.1)*s*1.62,h+.81,i*.8-9.6,.25,.57,.32)
    }
  }
  for(let k of [-9,0,9])p.box(0x485e82,x+s*3,5,k,.23,10,.26)
  p.box(night?0x2a2b6a:0xf5e9c8,x,9.3,0,12,.47,21.8,0,0,-s*.09)
  sign.box(night?0xff34d3:0xff552a,x-s*6,9.84,0,.16,.25,21.8)
  sign.box(night?0x64fbff:0xffeea9,x-s*4.59,2.75,0,.16,.29,21.8)
}
function forest(p,x,z,i){
  const h=5.8+Math.cos(i*1.4)*2
  p.tube(0x48382d,[x,0,z],[x,h*.77,z],.154,.081)
  if(i%3===0){
    p.ell(0xb95c19,x,h*.57,z,1.9,2.6,2,0,0,0,7)
    p.ell(0xf7a920,x,h*.76,z,1.64,2.15,1.62,0,0,0,8)
  }else{
    for(let j=0;j<3;j++)p.tube([0x143a35,0x235545,0x2d6251][j],[x,h*(.23+j*.19),z],[x,h*(.64+j*.21),z],h*(.265-.046*j),.03,7)
  }
}
function pennant(g,x,name,pal){
  const tex=paint(88,384,(c,w,h)=>{
    c.fillStyle='#141929';c.fillRect(0,0,w,h)
    c.fillStyle=pal.line;c.fillRect(0,0,16,h)
    c.translate(57,191);c.rotate(-pi*.5)
    c.fillStyle='#fff';c.font='italic 900 46px Arial';c.textAlign='center';c.fillText(name,0,13,337)
  })
  g.pennant=plane(g,tex,1.02,4.36,x,2.55,.02)
}
export function scenery(id,pal,j,s,track){
  const g=group(),p=new Parts(),sign=new Parts()
  const x=8.35*s,mode=(j+(s===1?2:0))%5
  // The guard rail and chevrons are attached to the road itself. Keep each
  // rigid roadside module centred on its own tangent, away from the apex.
  p.box(pal.post,x,.39,0,.14,.84,.18)
  sign.box(pal.light,x-.02*s,.83,0,.21,.125,.15)
  if(mode===4)pennant(g,9.8*s,track.en,pal)
  if(id===0){
    if((s===1&&j%5!==3)||(s<0&&j%3===1)){
      p.ell(0xc07538,19*s,-1,0,10,4+j%4,14,0,0,0,9)
      const h=4+j%3
      p.tube(0x64321e,[s*12,0,0],[s*12,h,0],.23,.14)
      p.ell(0x625322,12*s,h,0,2.6,1.3,2,0,0,0,8)
      p.ell(0x929335,12.77*s,h+.55,1.15,2.6,.94,2,0,0,0,8)
    }
    if(j%5===1&&s===1)windmill(g,p,18)
    if(j%5===3&&s===1){
      p.box(0xffe6cb,16,3.2,0,9,6.4,9)
      p.box(0xbd3c2a,16,6.68,0,10,.74,10)
      for(let l of [-1,1])p.box(0x464055,16+l*2,4.89,4.54,1.28,1.95,.13)
    }
  }else if(id===1){
    if(s>0){
      p.ell(0x5bb544,17.65,-.68,0,8.8,2.9,19,0,0,0,8)
      for(let l=0;l<7;l++)p.ell([0x8053c8,0xba63ed][l%2],10.9,.81,l*3-9,.94,.79,2,0,0,0,6)
      if(j%5===3)tribune(p,sign,s,false)
      if(j%4===1)p.tube(0x38964a,[14,1,0],[14,9,0],2,.2)
    }else if(j%5===2){
      p.hull(0xe8f6ff,[[-2,0,.47,.32],[0,-.38,.6,3.4],[2,0,.52,1]],-25)
      p.box(0x595b6d,-25,5,0,.083,10,.08)
      sign.hull(0xffffff,[[-.2,.64,.74,.23],[-.1,.66,9.95,.04],[.13,.72,.82,3.09]],-25)
      sign.box(0xf05b34,-25,.44,0,5,.31,1.44)
    }
  }else if(id===2){
    p.ell(0x526a44,19*s,-1,0,10,2+j%4,16,0,0,0,8)
    if(s===1||j%3!==1)for(let i=0;i<4;i++)forest(p,s*(11.45+((i+2*j)%3)*2),i*5-7.5,i+j)
    if(j%2===1)p.ell(0x718183,10.86*s,.65,4,1.85,1.51,2.25,0,.22,0,6)
  }else{
    if(mode===0||mode===3||s===1&&mode===1)tribune(p,sign,s,true)
    else{
      p.box(0x29234a,14*s,.02,0,12,.122,20)
      for(let i=0;i<6;i++)sign.box([0xff1982,0x26efff,0x7635ff,0xfde048][(i+j)%4],(9+i*1.7)*s,.13,0,1.64,.05,20,0,.08*s)
    }
    if(j%2===0){
      p.tube(0x737aba,[x,0,0],[x,9.6,0],.107,.069)
      p.box(0x313660,x,9.1,0,2.6,1.4,.28)
      for(let i=-2;i<=2;i++)for(let k=0;k<2;k++)sign.box(k?0x9bffff:0xffffff,x+i*.48,8.89+k*.48,.162,.37,.37,.1)
    }
    sign.box(s<0?0xff48af:0x45fcff,x,.84,0,.07,.08,7)
  }
  p.build(g,matte);sign.build(g,unlit)
  return g
}
