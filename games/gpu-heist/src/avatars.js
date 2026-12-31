import {security} from './security.js'
// Original 60×56 busts. Each palette sets the hair shadow, base, highlight,
// costume, trim and eye colour. All edges are painted on the same pixel grid.
const palettes={
  DeepSeek:['#14387b','#196ddc','#7acfff','#267bdd','#c0faff','#2266c9'],
  文心:['#142032','#125250','#428980','#138778','#ffe284','#12816b'],
  混元:['#4862b0','#95bffa','#f4fbff','#4662ef','#aaf8ff','#5361ce'],
  星火:['#7c162d','#ef362b','#ff9853','#e84623','#ffda48','#cf3725'],
  百川:['#18439b','#118de1','#64eafa','#2484c8','#bcfff7','#2558cd'],
  Llama:['#a55d49','#f8bd81','#fff0bf','#d35536','#ffde67','#915030'],
  Copilot:['#142345','#28456a','#4c74a1','#166a97','#ffed57','#51efd7'],
  Nova:['#3f166d','#8640ba','#e88bdc','#973bcb','#ffe985','#c563ed'],
  Phi:['#405967','#c6d7c8','#faffff','#72b430','#d9ff67','#478619'],
  Perplexity:['#10142b','#1b2d41','#385265','#137979','#7ff7ec','#10818b'],
  'DALL·E':['#963942','#d9683b','#ffb457','#ce274d','#ffcb4a','#2d865e']
}
const ink='#1a1024',white='#fffdf7',pink='#ff8b89',gold='#ffbf48'
for(const [name,u] of Object.entries(security)){
  palettes[name]=['#161a23',u.hair,'#798691',u.suit,u.trim,u.iris]
}

function sprite(name){
  const canvas=document.createElement('canvas')
  canvas.width=60;canvas.height=56
  const c=canvas.getContext('2d')
  function box(col,x,y,w=1,h=1){c.fillStyle=col;c.fillRect(x,y,w,h)}
  function oval(col,x,y,rx,ry=rx){
    for(let i=-ry;i<=ry;i++){
      const n=Math.floor((rx+.44)*Math.sqrt(1-(i/(ry+.3))**2))
      box(col,x-n,y+i,2*n+1)
    }
  }
  function line(col,x,y,u,v){
    const steps=Math.max(Math.abs(u-x),Math.abs(v-y),1)
    for(let i=0;i<=steps;i++)box(col,Math.round(x+(u-x)*i/steps),Math.round(y+(v-y)*i/steps))
  }
  function poly(col,...points){
    const rows=points.filter((_,i)=>i%2)
    for(let y=Math.min(...rows);y<Math.max(...rows);y++){
      const hits=[]
      for(let i=0,j=points.length-2;i<points.length;j=i,i+=2){
        const a=points[i+1],b=points[j+1]
        if((a<=y)===(b<=y))continue
        hits.push(Math.round(points[i]+(points[j]-points[i])*(y-a)/(b-a)))
      }
      hits.sort((a,b)=>a-b)
      for(let j=0;j<hits.length;j+=2)box(col,hits[j],y,1+hits[j+1]-hits[j])
    }
  }
  const [dark,hair,shine,suit,trim,iris]=palettes[name]
  const guard=security[name]
  const [skin,shade,cheek]=guard?[guard.skin,guard.variant===1?'#9c4e36':'#d6875d','#ec7751']:name==='Copilot'||name==='Nova'
    ?['#d98c65','#9a4f47','#cc615d']:name==='Llama'||name==='星火'
    ?['#ffc686','#dc8156','#f17f62']:['#ffdfbd','#e99d88','#ff9b8d']
  const both=[-1,1]
  function gem(x,y,r,col){
    poly(ink,x,y-r-1,x+r+1,y,x,y+r+2,x-r-1,y)
    poly(col,x,y-r,x+r,y,x,y+r+1,x-r,y)
    box(white,x-1,y-1,2)
  }
  function sparkle(x,y,col=white){
    box(col,x-2,y,5);box(col,x,y-2,1,5);box(white,x,y)
  }
  function curl(x,y,r){
    oval(ink,x,y,r+1);oval(dark,x,y,r)
    oval(hair,x,y-1,r-1);oval(shine,x-1,y-3,Math.max(1,r-3),1)
  }
  // Silhouettes behind the head.
  if(name==='DeepSeek'){
    for(const s of both){
      const x=30+s*16
      oval(ink,x,37,6,13);oval(dark,x,37,5,12);oval(hair,x,37,4,11)
      line(shine,x+s*3,31,x+s*2,43)
      gem(x,40,2,trim)
    }
  }
  if(name==='文心'){
    curl(27,10,8)
    line(ink,12,3,41,16);line(trim,12,4,41,17)
    gem(14,5,3,gold)
    oval(ink,30,33,19,18);oval(dark,30,32,18,18)
    box(hair,13,31,2,12);box(hair,45,30,2,13)
  }
  if(name==='混元'){
    oval(suit,30,8,18,5);oval(trim,30,8,17,4);oval(suit,30,8,15,3)
    c.clearRect(16,7,29,3)
    sparkle(44,5)
  }
  if(name==='星火'){
    poly(ink,10,34,6,21,12,23,11,10,21,14,30,1,33,9,43,4,43,16,52,12,48,33)
    poly(hair,12,34,8,24,14,26,13,13,22,16,30,4,32,11,42,6,42,18,50,15,46,33)
    poly(trim,21,15,30,6,29,15,37,10,34,18)
  }
  if(name==='百川'){
    for(const s of both){
      const x=30+s*18
      poly(ink,x-6,18,x+5,20,x+6,39,x+10*s,48,x,46,x-3*s,51,x-6,34)
      oval(ink,x,32,7,15);oval(dark,x,32,6,14);oval(hair,x,30,5,12)
      oval(shine,x+2*s,27,2,7)
      curl(x,20,6);gem(x,20,4,trim)
    }
  }
  if(name==='Llama'){
    for(const s of both){
      const x=30+s*14
      oval(ink,x,13,5,12);oval(shine,x,13,4,11);oval(pink,x,13,2,8)
    }
  }
  if(name==='Nova'){
    for(const s of both){
      for(const [x,y] of [[16,13],[22,16],[22,23],[17,28],[20,36],[15,41]])curl(30+x*s,y,6)
      sparkle(30+21*s,14);sparkle(30+21*s,34,trim)
    }
  }
  if(name==='Perplexity'){
    poly(ink,9,44,12,22,18,15,42,15,48,22,51,44,42,49,18,49)
    poly(dark,11,43,14,22,46,22,49,43,42,47,18,47)
    for(const s of both)box(suit,30+17*s,34,1,10)
  }

  // Jacket, collar and clasp.
  poly(ink,15,56,17,48,23,43,27,41,33,41,37,43,43,48,45,56)
  poly(suit,17,55,19,48,26,44,34,44,41,48,43,55)
  poly(ink,22,44,30,52,38,44)
  poly(skin,26,44,30,49,34,44)
  for(const s of both){
    line(trim,30+7*s,46,30+2*s,52)
    box(ink,30+9*s,51,1,4);box(trim,30+11*s,51,2,2)
  }
  gem(30,52,2,trim)
  if(name==='星火'||name==='Llama'){
    poly(ink,18,44,43,43,37,51,28,54,18,48,6,51,10,47,4,43)
    poly(suit,19,45,41,45,36,50,28,52,18,47,9,49,12,46,8,44)
    line(trim,18,45,29,50);line(trim,29,50,40,45)
  }

  // The hair underlayer and the face.
  oval(ink,30,27,19,18);oval(dark,30,27,18,17)
  oval(hair,30,24,17,13);oval(shine,29,20,13,8);oval(hair,30,23,14,8)
  for(const s of both){
    const x=30+15*s
    oval(ink,x,34,3,4);oval(shade,x,34,2,3);box(skin,x,33,1,2)
  }
  oval(ink,30,33,15,13);oval(shade,30,33,14,12);oval(skin,30,33,13,11)
  const stern=guard||['星火','Perplexity','Copilot'].includes(name)
  for(const s of both){
    const x=30+7*s
    oval(white,x,34,3,3)
    box(ink,x-2,31,5,6);box(iris,x-1,32,3,4)
    box(ink,x,32,1,3);box(white,x-1,32,2,2)
    box(ink,x-3,30,7,2);box(ink,x+4*s,30)
    line(ink,x+3*s,stern?26:27,x-3*s,stern?29:27)
    box(cheek,x-1+2*s,38,3);box(cheek,x-1+2*s,39,2)
  }
  if(name==='Llama'||name==='百川'||name==='DALL·E'){
    box(ink,28,39,5,2);box(ink,29,41,3);box(pink,29,40,3)
  }else{
    box(ink,29,40,3)
    if(!stern){box(ink,28,39);box(ink,32,39)}
  }

  // Character-specific bangs and equipment.
  if(guard){
    const side=guard.variant%2?1:-1
    if(guard.variant>1){
      line(ink,30+side*18,25,30+side*22,3)
      box(trim,29+side*22,2,3,3)
    }
    poly(ink,8,25,10,14,16,7,24,3,36,3,44,7,50,14,52,25)
    poly(suit,10,23,12,15,17,8,24,5,36,5,43,8,48,15,50,23)
    poly(shine,13,16,17,9,25,6,33,6,21,10,17,16)
    if(guard.variant%2)box(trim,28,4,5,6)
    box(trim,11,17,39,3)
    box(ink,9,21,43,4);box(shine,12,21,37)
    box(ink,22,10,17,12)
    c.font='bold 12px monospace';c.textAlign='center';c.fillStyle=white
    c.fillText(guard.id,30,20)
    for(const s of both){
      const x=30+17*s
      box(ink,x-4,23,9,15);box(suit,x-3,24,7,12)
      box(trim,x-2,29,5,2)
      box('#ff3920',29+s*12,48,4,4)
      line(ink,30+s*13,24,30+s*8,26)
    }
    line(ink,30+side*17,36,30+side*10,41)
    box(ink,28+side*8,39,6,4)
    box('#ff551c',29+side*8,40,3,1)
    return canvas.toDataURL('image/png')
  }
  switch(name){
    case 'DeepSeek':
      // Soft whale cap. The forked tail rises off one side of the crown.
      poly(dark,12,36,15,20,45,20,48,35,43,31,39,24,33,26,29,30,30,25,23,28,20,25,16,32)
      poly(hair,13,31,14,21,45,21,47,31,41,24,32,24,28,27,28,24,19,26)
      poly(ink,39,19,47,11,44,4,49,5,52,8,59,5,58,11,54,15,51,20,46,24)
      poly(hair,41,19,49,12,46,6,49,7,52,10,57,7,56,11,52,14,50,19,46,23)
      line(shine,54,10,56,8);line(shine,47,7,49,9)
      oval(ink,28,15,21,12);oval('#2365cc',28,15,20,11)
      oval('#428df9',27,13,18,9);oval('#72c8fc',24,9,11,4)
      oval('#428df9',27,12,13,4)
      oval(dark,27,21,16,5);oval(white,27,21,15,4)
      for(const x of [15,39]){
        oval(ink,x,15,2,2);box(white,x-1,14)
        box(pink,x-2,18,4)
      }
      box(ink,26,19,3);box(ink,25,18);box(ink,29,18)
      for(const s of both){
        const x=28+s*17
        oval(ink,x,22,5,3);oval(hair,x,22,4,2)
        line(shine,x-3,22,x+1,21)
      }
      sparkle(19,9);box(white,22,7,3)
      box(white,28,49,5,6)
      break
    case '文心':
      poly(dark,12,29,17,17,29,13,38,15,49,26,49,33,40,27,33,20,26,25,18,28,14,35)
      poly(hair,14,26,21,16,31,13,41,17,46,27,33,18,25,23)
      line(shine,18,22,27,16);line(shine,35,16,42,21)
      for(const [x,y] of [[43,14],[47,16],[40,18],[44,20]])oval('#ff8e83',x,y,3)
      gem(44,17,2,trim);line(gold,48,18,48,35);gem(48,37,2,trim)
      box(trim,19,48,3,7);box(trim,39,48,3,7)
      break
    case '混元':
      poly(dark,12,32,14,20,24,14,42,15,48,30,38,24,40,28,33,23,27,30,27,24,16,28)
      poly(hair,12,29,17,18,24,13,41,16,46,26,36,21,31,24,25,22)
      poly(shine,15,25,23,14,38,14,44,22,36,18,27,24,29,19)
      gem(30,18,4,suit)
      for(const s of both){
        const x=30+s*17
        oval(suit,x,33,3,5);gem(x,33,2,trim)
        sparkle(x+4*s,25,trim)
      }
      break
    case '星火':
      poly(dark,13,30,14,20,30,13,45,17,48,30,36,22,37,27,29,23,22,27,23,21)
      poly(hair,14,27,17,16,31,12,43,17,46,26,35,20,28,22,23,19)
      box(ink,12,17,37,5)
      for(const x of [21,39]){
        oval(ink,x,19,8,6);oval(trim,x,19,7,5);oval(dark,x,19,6,4)
        oval('#f37523',x,19,5,3);line(white,x-4,20,x,16);box(trim,x+1,21,3)
      }
      line(suit,38,39,41,36)
      break
    case '百川':
      poly(dark,13,30,16,18,30,15,45,19,46,33,37,23,29,27,31,22,21,27,19,24)
      poly(hair,14,26,18,17,30,14,42,16,45,27,39,21,30,21,21,24)
      line(shine,20,20,27,15);line(shine,35,15,40,19)
      for(const s of both){
        gem(30+14*s,23,3,trim);gem(30+17*s,39,2,shine)
        sparkle(30+20*s,40)
      }
      break
    case 'Llama':
      for(const [x,y,r] of [[15,24,5],[19,17,6],[26,13,6],[33,14,7],[41,17,6],[45,24,5],[32,20,5],[24,21,5]])curl(x,y,r)
      for(const x of [21,37])box(dark,x,37,1,1)
      gem(45,17,3,suit)
      break
    case 'Copilot':
      poly(dark,12,30,14,18,26,13,44,17,48,30,39,22,30,26,33,21,17,26)
      poly(hair,13,25,18,16,26,12,43,15,32,19)
      for(const s of both){
        const x=30+17*s
        oval(ink,x,30,5,8);oval(suit,x,30,4,7);oval(trim,x,30,2,5)
      }
      box(ink,13,13,35,10);box(ink,17,11,27,14)
      const rainbow=['#4ce9cc','#4ca7ff','#9274ff','#fa5c87','#ffa23c',trim]
      rainbow.forEach((col,i)=>box(col,15+5*i,14,5,8))
      line(white,18,20,24,14);line(white,36,20,42,14)
      line(ink,47,33,43,39);box(ink,37,39,7,3);box(trim,38,40,3)
      break
    case 'Nova':
      for(const [x,y,r] of [[16,21,6],[20,16,6],[26,13,5],[32,13,7],[39,15,6],[44,22,6],[30,19,5]])curl(x,y,r)
      sparkle(19,17);sparkle(40,21,trim);sparkle(28,10)
      gem(45,37,3,trim);gem(15,37,3,trim)
      break
    case 'Phi':
      poly(ink,12,28,9,15,18,19,17,7,26,12,34,1,35,12,48,7,44,20,51,18,45,30)
      poly(hair,13,27,11,18,20,21,18,10,26,15,33,5,34,14,46,10,42,22,49,20,45,29)
      poly(shine,14,22,22,23,20,13,27,18,32,9,32,19,42,14,38,22,44,22,35,25,33,22,26,28,24,23)
      box(ink,27,32,7)
      for(const x of [23,37]){
        box(ink,x-4,28,9);box(ink,x-4,38,9)
        for(const s of both)box(ink,x+5*s,29,1,9)
        box(trim,x-4,29,4);box(white,x-4,30,2)
      }
      gem(44,19,4,suit)
      break
    case 'Perplexity':
      poly(ink,12,35,13,19,25,13,38,13,47,19,48,35,43,31,41,25,32,25,30,21,30,25,19,25,17,32)
      poly(hair,13,32,15,19,25,14,37,14,45,19,46,31,41,23,33,23,30,18,29,23,18,23)
      box(shine,19,17,22,2);box(trim,16,22,4);box(trim,40,22,4)
      line(trim,17,18,14,26);line(trim,43,18,46,26)
      gem(30,17,4,suit);gem(45,34,3,trim);gem(15,34,3,trim)
      box(ink,23,43,15,6);box(trim,25,45,11)
      break
    case 'DALL·E':
      for(const [x,y] of [[14,26],[19,21],[25,20],[32,19],[40,22],[46,26],[15,38],[45,38]])curl(x,y,4)
      oval(ink,27,13,21,9);oval(suit,27,13,20,8)
      oval('#ff5976',22,10,11,3);box(ink,25,2,5,4)
      box(ink,13,18,30,3);box(suit,13,17,30,2)
      gem(38,14,4,trim)
      line(ink,44,32,51,12);line(gold,45,32,52,12)
      oval(ink,52,11,3,5);oval('#1ed4b8',52,10,2,4)
      box('#1ed4b8',38,37,3,2);box(gold,20,36,2,2)
      break
  }
  return canvas.toDataURL('image/png')
}

export function extraPortraits(){
  return Object.fromEntries(Object.keys(palettes).map(name=>[name,sprite(name)]))
}

// The menu keeps the unmodified art. Cache just one alternate expression
// per portrait so nameplates and the player's status use the same face.
const dizzyPortraits=new WeakMap()
export function glitchedPortrait(name,img){
  if(!img)return img
  if(dizzyPortraits.has(img))return dizzyPortraits.get(img)
  const canvas=document.createElement('canvas')
  canvas.width=60;canvas.height=56
  const ctx=canvas.getContext('2d')
  ctx.imageSmoothingEnabled=false
  ctx.drawImage(img,0,0,60,56)
  const y=palettes[name]?34:31
  const box=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  const spiral=[
    '..#######..',
    '.##.....##.',
    '##.......##',
    '#..####...#',
    '#.##..##..#',
    '#.#..###..#',
    '#.##......#',
    '#..#####..#',
    '##.......##',
    '.##.....##.',
    '..#######..'
  ]
  for(const s of [-1,1]){
    const x=30+7*s
    for(let j=0;j<11;j++)for(let i=0;i<11;i++){
      if((i-5)**2+(j-5)**2>34)continue
      box(x+s*(i-5),y+j-5,1,1,spiral[j][i]==='#'?ink:white)
    }
  }
  box(26,y+6,9,5,ink);box(27,y+5,7,7,ink)
  box(27,y+8,6,3,pink);box(28,y+8,3,1,'#ffcdcf')
  box(31,y+9,4,5,'#0979b8');box(30,y+13,5,4,'#0979b8')
  box(31,y+17,3,1,'#0979b8');box(32,y+9,2,7,'#50e0ff')
  box(31,y+14,3,3,'#50e0ff');box(32,y+10,1,4,white);box(31,y+14,1,2,white)
  dizzyPortraits.set(img,canvas)
  return canvas
}
