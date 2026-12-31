// Each row holds one or more individual pieces, followed by the requested packaging.
const marketOrders=[
 ['apple','paperBag'],
 ['orange','orange','tote'],
 ['tomato','tomato','basket'],
 ['carrot','carrot','carrot','paperBag'],
 ['pear','pear','tote'],
 ['cucumber','cucumber','tomato','paperBag'],
 ['peach','peach','peach','pear','basket'],
 ['potato','potato','carrot','carrot','tote'],
 ['apple','apple','apple','cucumber','cucumber','basket']
];
Object.assign(labels,{
 apple:'苹果',orange:'橙子',pear:'梨',peach:'桃子',
 tomato:'番茄',carrot:'胡萝卜',cucumber:'黄瓜',potato:'土豆',
 paperBag:'纸袋',tote:'布袋',basket:'竹篮'
});
Object.assign(phrases,{
 marketWant:['Quiero',"I'd like",'我要','ngo5 jiu3','我要'],
 marketAnd:['y','and','同','tung4','和'],
 marketOne:['un','one','一個','jat1 go3','一个'],
 marketOneF:['una','one','一個','jat1 go3','一个'],
 marketTwo:['dos','two','兩個','loeng5 go3','两个'],
 marketThree:['tres','three','三個','saam1 go3','三个'],
 marketTwoLong:['dos','two','兩條','loeng5 tiu4','两根'],
 marketThreeLong:['tres','three','三條','saam1 tiu4','三根'],
 paperBag:['en una bolsa de papel','in a paper bag','用紙袋裝','jung6 zi2 doi2 zong1','用纸袋装'],
 tote:['en una bolsa de tela','in a cloth bag','用布袋裝','jung6 bou3 doi2 zong1','用布袋装'],
 basket:['en una cesta','in a basket','用竹籃裝','jung6 zuk1 laam4 zong1','用竹篮装'],
 marketSwap:['en una cesta','in a basket','個竹籃','go3 zuk1 laam4','竹篮']
});
// Keep numbers and nouns separate for tap-to-hear, including the Spanish plural forms.
for(const [key,es,en,zh,jyut,plural,pluralEn] of [
 ['apple','manzana','apple','蘋果','ping4 gwo2'],
 ['orange','naranja','orange','橙','caang2'],
 ['pear','pera','pear','梨','lei2'],
 ['peach','melocotón','peach','水蜜桃','seoi2 mat6 tou4','melocotones','peaches'],
 ['tomato','tomate','tomato','番茄','faan1 ke2',null,'tomatoes'],
 ['carrot','zanahoria','carrot','甘筍','gam1 seon2'],
 ['cucumber','pepino','cucumber','青瓜','ceng1 gwaa1'],
 ['potato','patata','potato','薯仔','syu4 zai2',null,'potatoes']
]){
 phrases[key]=[es,en,zh,jyut,labels[key]];
 phrases[key+'Plural']=[plural||es+'s',pluralEn||en+'s',zh,jyut,labels[key]]
}
const market={
 tabs:[
  {title:'水果',base:true,items:['apple','orange','pear','peach']},
  {title:'蔬菜',base:true,items:['tomato','carrot','cucumber','potato']},
  {title:'包装',items:['paperBag','tote','basket']}
 ],
 area:['菜市场','晨光菜市场','数果蔬、称重，按要求装袋','果摊刚摆好，第一位客人带着野餐清单来了。','#5d8c44'],
 devices:['果蔬秤','打包台'],
 qa:['¿En qué se lo pongo?','How should I pack that?','用咩裝呀？','jung6 me1 zong1 aa3','用什么装？'],
 notes:['竹篮里的纸条','菜摊老板在竹篮里发现了一张停车票。票背写着一串车牌号，正好可以去车管所问问。','一张停车票','车管所'],
 instructions:[
  '从「水果」或「蔬菜」把果蔬放上左边的秤。每拖一次加一个，两种果蔬可以一起称。',
  '点「撤回」能取走最后放的一件。数好后点秤称重，等秤停稳。',
  '把果蔬拖到右边的打包台，从「包装」选纸袋、布袋或竹篮。直接换包装不用重称。',
  '把成品放到托盘，按铃交付。漏了果蔬就拖回左边补齐，再称重打包。'
 ],
 request(i,lv){
  const a=marketOrders[i].slice(),goods=a.slice(0,-1),keys=['marketWant'];
  for(const k of new Set(goods)){
   if(keys.length>1)keys.push('marketAnd');
   const n=goods.filter(v=>k===v).length;
   const female=['apple','orange','pear','potato','carrot'].includes(k);
   const long=k==='carrot'||k==='cucumber';
   const numeral=n===1?(female?'marketOneF':'marketOne'):(n===2?'marketTwo':'marketThree')+(long?'Long':'');
   keys.push(numeral,n===1?k:k+'Plural')
  }
  const answer=market.answer(a);
  keys.push(',',answer);
  return {a,keys,answer}
 },
 answer(a){return a.at(-1)},
 changeRequest(a){return [[...a.slice(0,-1),'basket'],'marketSwap']},
 ready(w){return !!(w.item&&w.step&&!w.finish&&w.where!==0&&market.tabs[2].items.includes(w.parts.at(-1)))},
 describe(w){
  if(!w.item)return '';
  const goods=w.parts.slice(0,w.count);
  const amounts=Array.from(new Set(goods),k=>labels[k]+'×'+portions(w,k));
  if(w.parts.length>w.count)amounts.push(labels[w.parts.at(-1)]);
  return amounts.join(' ')
 },
 actionLabel(i,w){
  if(i!==w.where)return market.devices[i];
  if(w.finish)return '称重中';
  if(i===0)return w.step?'移到打包台':'点此称重';
  return market.ready(w)?'移到托盘':'选择包装'
 },
 guide(j){
  const w=j.work;
  if(j.askNeeded&&!j.asked)return '要用什么装？点「追问」问顾客。';
  if(!w.item)return '从水果或蔬菜里选一件，拖到左边的秤。';
  if(w.finish)return '称重中，等秤停稳再拿。';
  if(atTray(w))return '已放到托盘，按金铃交付。';
  if(!w.step)return '再拖一次加一个，点撤回可减一个。数好后点秤。';
  if(!w.where)return '称好了，把果蔬拖到右边的打包台。';
  if(!market.ready(w))return '从「包装」中选一种，拖到右边的果蔬上。';
  return '拖到托盘交付，或拖入另一种包装直接换。'
 },
 feedback(j){
  const w=j.work,missing=j.a.slice(0,-1);
  for(const k of w.parts.slice(0,w.count)){
   const n=missing.indexOf(k);
   if(n<0)return [labels[k]+'多了，点「撤回」可取走最后一件。',k];
   missing.splice(n,1)
  }
  if(missing.length)return ['少了'+labels[missing[0]]+'，拖回左秤补齐再称。',missing[0]];
  const pack=market.answer(j.a);
  if(w.parts[w.count]!==pack)return ['包装不对，把'+labels[pack]+'拖到右边换上。',pack];
  return null
 },
 apply(j,src,d,now){
  const w=j.work,bad=msg=>({bad:msg}),ok=(msg='')=>({msg});
  if(w.finish)return bad('称重中，请等秤停稳。');
  if(src==='work'&&!w.item)return bad(market.guide(j));
  if(d===3){
   if(src!=='work'||!market.ready(w))return bad(market.guide(j));
   w.where=3;return ok()
  }
  if(d!==0&&d!==1)return bad('请把物品放到秤或打包台。');
  if(market.tabs[0].items.includes(src)||market.tabs[1].items.includes(src)){
   if(d!==0)return bad('果蔬先放到左边的秤上。');
   if(w.item&&w.where!==0)return bad('请先把这单拖回左秤再加。');
   if(w.count>=5)return bad('秤上最多放五件，点撤回可取走最后一件。');
   // Undo always removes one piece, including after weighing or changing the bag.
   j.past.push({...copyWork(w),step:0});
   w.item=w.item||src;w.where=0;w.origin=1;w.parts.push(src);w.count++;w.step=0;
   return ok(labels[src]+' ×'+portions(w,src)+'，数好后点秤称重。')
  }
  if(!w.item)return bad(market.guide(j));
  if(market.tabs[2].items.includes(src)){
   if(d!==1||w.where!==1||!w.step)return bad('先称重，把果蔬移到右边再装袋。');
   w.parts[w.count]=src;
   return ok('已装进'+labels[src]+'，可以拖到托盘了。')
  }
  if(src==='work'&&d!==w.where){
   if(!w.step)return bad('先点左边的秤称重。');
   w.where=d;
   if(d===1){j.rackTab=2;return ok()}
   w.parts.length=w.count;w.step=0;j.rackTab=tabFor(5,w.parts.at(-1));
   return ok('已放回秤上，调整后重新称重。')
  }
  if(src==='press'&&w.where===0&&d===0&&!w.step){
   w.start=now;w.finish=now+.95;return ok()
  }
  return bad(market.guide(j))
 },
 icon(k){marketIcon(k)},
 objectAt(x,y,w,ghost){marketOrderArt(x,y,w,ghost)}
};

// Shelf icons and the goods on the scale share the same small illustrations.
function marketPath(d,fill,stroke,width=.65){
 const p=new Path2D(d);
 if(fill){c.fillStyle=fill;c.fill(p)}
 if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
}
function marketLeaf(x,y,angle=0,size=1){
 at(x,y,()=>{
  c.rotate(angle);c.scale(size,size);
  marketPath('M0 0Q1 -7 11 -5Q8 2 0 0Z',lineColor(-6,6,'#c0e961','#58ac31','#28722f'),'#305329');
  marketPath('M0 0Q4 -3 8 -4',null,'#e6fd9577',.65)
 })
}
function marketProduce(k){
 const shape=marketPath;
 const shine=(d,w=1.4)=>shape(d,null,'#fffde4b8',w);
 const shade=(x,y,r,...colors)=>{
  const g=c.createRadialGradient(x,y,0,x,y,r);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g
 };
 if(k==='apple'){
  shape('M0 -7C-14 -14 -17 3 -8 12Q-5 15 0 13Q6 15 9 11C17 1 12 -14 0 -7Z',
   shade(-5,-4,19,'#ff9056','#f92e30','#b00f24','#70141b'),'#821521');
  shape('M-4 -7Q0 -5 4 -7Q1 -2 -4 -7Z','#912016');
  shape('M0 -6Q-1 -11 -4 -14',null,'#572d18',1.8);
  marketLeaf(-1,-9);
  shine('M-10 0Q-10 -5 -6 -6',2.25);egg(-9,3,.8,1,'#ffc09b')
 }else if(k==='orange'){
  egg(0,1.6,13.4,12.9,'#ac4e09');
  egg(0,1.4,12.85,12.4,shade(-5,-5,18,'#ffdf61','#ff9d09','#ee6503','#cf4003'));
  for(let i=1;i<26;i++){
   const a=i*2.4,r=2*Math.sqrt(i);
   egg(Math.sin(a)*r,1.6+Math.cos(a)*r,.38,.42,i%3?'#ba440665':'#fff6bc8c')
  }
  shape('M-5 -10L-3 -12L0 -13L-1 -10L1 -9L-3 -9Z','#567527','#455626');
  marketLeaf(-2,-10,.14,1.18);shine('M-9 -4Q-8 -6 -6 -6',1.8)
 }else if(k==='pear'){
  shape('M2 -10Q2 -13 6 -15',null,'#663913',1.65);marketLeaf(2,-10,Math.PI*.31-3.15,.91);
  shape('M2 -11C8 -11 5 -5 10 2C15 13 2 17 -7 13C-17 8 -9 0 -6 -3C-3 -6 -4 -11 2 -11Z',
   shade(-3,-4,18,'#fff9a5','#d6e741','#96b52b','#7c8b14'),'#69791c');
  for(let i=0;i<14;i++)egg(Math.sin(i*4.8)*7,7+Math.cos(i*4.2)*3,.37,.41,'#805e2d91');
  shine('M-8 6Q-9 3 -6 1',1.7)
 }else if(k==='peach'){
  marketLeaf(0,-8,-.04,1.2);marketLeaf(0,-8,Math.PI*.29-3.16,1.16);
  shape('M0 -8C-12 -14 -19 5 -6 11Q-2 13 1 15C6 11 15 10 14 0Q12 -13 0 -8Z',
   shade(-6,-4,21,'#fff7ab','#ffb96a','#ff806a','#e44948'),'#ad4831');
  shape('M0 -8Q8 1 1 14Q5 2 0 -8','#bf263776');
  shine('M-10 -2Q-9 -5 -6 -6',2)
 }else if(k==='tomato'){
  egg(0,2,14.3,12,'#9a2313');
  egg(0,1.75,13.8,11.6,shade(-5,-4,19,'#ff9b52','#ff4c27','#e82111','#9b1713'));
  shape('M-1 -9Q-7 -12 -10 -8L-4 -8L-8 -3L-1 -6L2 -2L3 -7L11 -5L5 -9L8 -11L2 -10L5 -14L2 -15Z',
   lineColor(-15,12,'#b8da33','#62962c','#266026'),'#25572c');
  shine('M-11 2L-10 -1',2.3);egg(-10,5,.85,.82,'#ffdbb7')
 }else if(k==='carrot'){
  at(0,1,()=>{
   c.rotate(.88);
   for(const a of [-.6,0,.54])at(0,-7,()=>{
    c.rotate(a);
    shape('M0 0Q-3 -4 -1 -7Q-4 -10 -2 -13Q0 -12 1 -11Q4 -8 2 -5L1 0Z',
     lineColor(-13,13,'#b3dc2a','#4ea62e','#266226'),'#3e7421');
    shine('M0 -1L-.6 -9',.45)
   });
   shape('M-6.7 -6Q0 -12 6.7 -6Q8 0 1 18Q0 20 -1 18Q-8 0 -6.7 -6Z',
    shade(-3,-4,17,'#ffcf4c','#ff8f16','#fa6111','#d7470f'),'#b1420a');
   shape('M-6 -2H-2M3 0H6M-5 4H0M1 9H4M-2.5 13H0',null,'#cc4c0d',1.1);
   shine('M-4 -5Q-2 -7 1 -7M-4 0L-3 2',1.1)
  })
 }else if(k==='cucumber'){
  at(0,0,()=>{
   c.rotate(-.57);
   shape('M-16 4Q-20 -2 -14 -5Q-3 -8 13 -5Q20 -4 17 3Q15 7 6 6Q-6 4 -12 6Q-15 6 -16 4Z',
    lineColor(-6,12,'#569a26','#8ac944','#357b35','#15552a'),'#164a29');
   shape('M-12 -2Q1 -4 13 -2M-10 2Q1 0 14 3',null,'#c3ed6688',.75);
   for(let i=0;i<17;i++)egg(i*1.64-13,Math.sin(i*3.8)*3,.62,.42,i%2?'#154e2f80':'#dce95aaa');
   shine('M-14 -3L-8 -4',.73);
   egg(14,.25,3.55,4.85,'#2b6e1f');egg(14.3,.25,3.2,4.2,'#ccf88f');
   for(let y of [-1.5,.9])egg(14.6,y,.84,.96,'#fffbd5')
  })
 }else if(k==='potato'){
  c.rotate(-.4);
  shape('M-14 -4Q-12 -13 -2 -10C6 -8 15 -12 16 -3Q18 8 9 10Q3 13 -6 10Q-18 9 -14 -4Z',
   shade(-6,-6,21,'#ffebac','#e9b76c','#c17c35','#864a20'),'#8a4d22',.84);
  for(const [x,y] of [[-10,0],[-3,-5],[1,4],[10,-2],[8,6],[-6,6],[4,-4]]){
   egg(x,y+.35,1.28,.95,'#ffdc8e');egg(x,y,1.1,.8,'#9d5721');egg(x+.86,y-1.4,.5,.45,'#9f5e25')
  }
  shine('M-11 -4Q-9 -8 -6 -8',1.67)
 }
}
function marketPack(k,fill){
 const shape=marketPath;
 if(k==='basket'){
  const handle='M-12 1Q-12 -14 0 -14T12 1';
  shape(handle,null,'#783714',3.5);shape(handle,null,'#f5b754',2.15);
  egg(0,-1,17.3,4.7,'#69351b');
  if(fill)fill();
  shape('M-17 -1L-13 10Q0 16 13 10L17 -1Z',lineColor(-1,14,'#8d431e','#d98834','#8f4114'),'#673112');
  for(let i=-12;i<13;i+=4)shape('M'+i+' 1L'+i*.78+' 11',null,'#7b3a13',1.65);
  for(let y=4;y<11;y+=3)for(let i=-2;i<=2;i++){
   const s=6-y*.15,x=s*i;
   round(x-s*.5,y-Math.abs(i)*.62,s-.42,2,1,(i+y)%2?'#ffd281':'#eaa346')
  }
  round(-17.5,-2.8,35,4.3,2,lineColor(-3,5,'#ffdf82','#eea146','#a55217'),'#6e3519');
  for(let i=-14;i<=14;i+=4)shape('M'+i+' -2l2 3',null,'#85521c',.8)
 }else if(k==='tote'){
  for(const x of [-2,2])at(x,0,()=>{
   shape('M-7 -3V-8Q-7 -13 0 -13T7 -8V-3',null,'#134d4d',3.65);
   shape('M-7 -3V-8Q-7 -13 0 -13T7 -8V-3',null,'#56b4ac',2.1)
  });
  round(-14,-6,28,18,3,'#123e40');
  if(fill)fill();
  shape('M-14 -4Q0 -2 14 -4L15 11Q0 16 -15 11Z',lineColor(-4,18,'#84e0c2','#37a493','#136666'),'#16474b',.85);
  shape('M-11 -3V9Q0 12 11 9V-3M-14 -1Q0 1 14 -1',null,'#cef6ceab',.68);
  egg(0,5.8,5.35,5.12,'#fff5d8');marketLeaf(-3,7.6,0,.61)
 }else{
  shape('M-13 -11L-10 -13L-7 -11L-4 -13L0 -11L3 -13L6 -11L9 -13L13 -11V12H-13Z','#96633c','#764725');
  if(fill)fill();
  shape('M-13 -8L-10 -6L-7 -8L-4 -6L-1 -8L2 -6L5 -8L8 -6L11 -8L13 -6V12L8 14H-13Z',
   lineColor(-9,23,'#ffe1a3','#edaf6b','#c47c3d'),'#875022');
  shape('M8 -6L11 -8L13 -6V12L8 14Z','#ad6a36');
  shape('M-12 -4V12H6M10 -4V11',null,'#fff0b088',.85);
  egg(-2,3,6.3,6.3,'#fff0be');
  marketLeaf(-5,5,-.08,.67)
 }
}
function marketIcon(k){
 at(0,0,()=>{
  c.lineCap='round';c.lineJoin='round';c.shadowColor='transparent';
  c.scale(.925,.925);
  egg(0,12,13.5,2.7,'#68240430');
  if(market.tabs[2].items.includes(k))marketPack(k);
  else marketProduce(k)
 })
}
function marketOrderArt(x,y,w,ghost){
 if(!w.item)return;
 at(x,y,()=>{
  c.lineCap='round';c.lineJoin='round';c.shadowColor='transparent';
  const pack=w.parts[w.count],s=ghost?.79:atTray(w)?.72:1;
  c.scale(s,s);
  const row=(start,n,cy,sz,dx)=>{
   for(let i=0;i<n;i++)at((i-(n-1)*.5)*dx,cy,()=>{
    c.scale(sz,sz);marketProduce(w.parts[start+i])
   })
  };
  egg(0,12,pack?15:20,2.8,'#33190042');
  if(pack){
   marketPack(pack,()=>{
    const n=Math.min(3,w.count),width=pack==='paperBag'?25:pack==='tote'?28:33;
    if(w.count>3)row(0,w.count-3,pack==='paperBag'?-12:-10,.44,10);
    row(w.count-n,n,pack==='paperBag'?-8:-4,Math.min(.69,width/(26*n)),width/(n+.5))
   })
  }else if(w.count<=2)row(0,w.count,w.count===1?0:2,w.count===1?1:.8,19);
  else{
   const front=w.count===5?3:2;
   row(0,w.count-front,-6,.65,15);row(w.count-front,front,4,.68,15)
  }
 })
}
