// 数字听力练习。每组号码按口语整读，输入时保留每一位和开头的零。
const lottery=(()=>{
 const digits=Array.from({length:10},(_,i)=>'digit'+i);
 const colors=['lotRed','lotBlue','lotGold'],copies=['lotOne','lotTwo'];
 const numberWords=[
  ['cero','zero','零','ling4'],['uno','one','一','jat1'],['dos','two','二','ji6'],
  ['tres','three','三','saam1'],['cuatro','four','四','sei3'],['cinco','five','五','ng5'],
  ['seis','six','六','luk6'],['siete','seven','七','cat1'],['ocho','eight','八','baat3'],
  ['nueve','nine','九','gau2']
 ];
 digits.forEach((k,i)=>{labels[k]=String(i);phrases[k]=[...numberWords[i],String(i)]});
 Object.assign(labels,{lotRed:'红票',lotBlue:'蓝票',lotGold:'金票',lotOne:'一张',lotTwo:'两张'});
 Object.assign(phrases,{
  lotNumber:['El número','Number','號碼係','hou6 maa5 hai6','号码是'],
  lotRed:['en rojo','in red','紅色飛','hung4 sik1 fei1','红色票'],
  lotBlue:['en azul','in blue','藍色飛','laam4 sik1 fei1','蓝色票'],
  lotGold:['en dorado','in gold','金色飛','gam1 sik1 fei1','金色票'],
  lotOne:['Un boleto','One ticket','一張','jat1 zoeng1','一张'],
  lotTwo:['Dos boletos','Two tickets','兩張','loeng5 zoeng1','两张']
 });
 // 整读的两位数是一个点读单位，和逐位报出的 “0，7” 区分开来。
 const pairs={
  11:['once','eleven'],12:['doce','twelve'],13:['trece','thirteen'],14:['catorce','fourteen'],
  15:['quince','fifteen'],16:['dieciséis','sixteen'],17:['diecisiete','seventeen'],
  18:['dieciocho','eighteen'],19:['diecinueve','nineteen'],
  20:['veinte','twenty'],26:['veintiséis','twenty-six'],28:['veintiocho','twenty-eight'],
  30:['treinta','thirty'],36:['treinta y seis','thirty-six'],38:['treinta y ocho','thirty-eight'],
  40:['cuarenta','forty'],50:['cincuenta','fifty'],56:['cincuenta y seis','fifty-six'],
  58:['cincuenta y ocho','fifty-eight'],62:['sesenta y dos','sixty-two'],
  90:['noventa','ninety'],99:['noventa y nueve','ninety-nine']
 };
 for(const [n,[es,en]] of Object.entries(pairs)){
  const [t,u]=[...n].map(Number);
  const yue=[...(t>1?[numberWords[t]]:[]),[null,null,'十','sap6'],...(u?[numberWords[u]]:[])];
  phrases['lotN'+n]=[es,en,yue.map(a=>a[2]).join(''),yue.map(a=>a[3]).join(' '),n]
 }
 const shifts=[
  ['3','8','12 lotBlue','11 lotGold','26 lotBlue'],
  ['5','16 lotBlue','13 lotGold lotTwo','0-7','36 lotBlue lotTwo','14-40 lotRed lotTwo','15-50 lotGold lotTwo'],
  ['9','19 lotBlue lotTwo','90 lotRed lotTwo','0-0-4 lotGold','56 lotBlue lotTwo',
   '13-30 lotRed lotTwo','20-0-2 lotGold','15-50-11 lotBlue lotTwo','26-62-99 lotGold lotTwo']
 ];
 const groupKey=n=>n.length===1?digits[+n]:'lotN'+n;
 const code=a=>a.slice(0,-2).map(k=>labels[k]).join('');
 // 多组号码追问时完整复述，原单中仍可逐组查词。
 const answers=new Map();
 for(const shift of shifts)for(const entry of shift){
  const groups=entry.split(' ')[0].split('-'),raw=groups.join(''),keys=groups.map(groupKey);
  if(keys.length===1)answers.set(raw,keys[0]);
  else{
   const key='lotSeq'+raw;
   phrases[key]=[0,1,2,3,4].map(lang=>keys.map(k=>phrases[k][lang]).join(lang===2||lang===4?'，':', '));
   answers.set(raw,key)
  }
 }
 const answer=a=>answers.get(code(a))||groupKey(code(a));
 const ready=w=>!!(w.item&&w.step&&!w.finish&&(w.where===1||w.where===3));
 const palette={
  lotRed:['#ff9677','#db4232','#8d1816'],lotBlue:['#7cddfc','#2388c7','#144283'],
  lotGold:['#fff69a','#efa427','#a55417']
 };
 function ball(n){
  const swatch=[['#81e9ed','#38b2bc','#105365'],['#ffc493','#f59046','#9e3c1c'],
   ['#ccafff','#9368da','#45248a'],['#94edac','#43b572','#10664a'],['#ffacb4','#ed5468','#a42142']][n%5];
  const g=c.createRadialGradient(-5,-7,.6,0,0,14);
  g.addColorStop(0,'#fff');g.addColorStop(.23,swatch[0]);g.addColorStop(.68,swatch[1]);g.addColorStop(1,swatch[2]);
  egg(0,12,10.4,1.96,'#64301647');egg(0,0,14,14,swatch[2]);egg(0,-.34,13.38,13.38,g);
  egg(.48,.65,10.04,10.04,swatch[2]);egg(.4,.06,9.76,9.76,lineColor(-10,20,'#fffdf4','#fff4d4','#f6d69b'));
  label(String(n),.46,.8,'#322233',15.9,900);
  if(n===6||n===9)round(-2.3,7,5.5,.93,.45,'#59433b');
  at(-6,-10,()=>{c.rotate(-.61);egg(0,0,3.6,1.02,'#ffffffcf')});
  egg(-10.4,-6.8,.87,.87,'#fff')
 }
 function ticket(color,num,text,small=false){
  const swatch=palette[color]||palette.lotBlue;
  if(num===2)round(-20,-14,44,25,2.6,lineColor(-14,25,'#ffeda6','#c78737'),'#734621',.83);
  round(-23,-11.5,45.5,25,2.6,lineColor(-12,26,'#fffef4','#ffedbf'),'#804c28',.85);
  c.shadowColor='transparent';
  round(-21.9,-10.5,43.3,6.2,1.6,lineColor(-11,8,...swatch));
  for(let x of [-22.8,22.3])egg(x,1,1.72,1.72,'#955630');
  for(let x=-18;x<=17;x+=3)box(x,9.7,1.65,1.15,swatch[2]);
  if(!small){
   label('Nº    ·    ×'+num,0,-7.1,'#fffef2',5.5,850);
   label(text,0,2.65,'#2d2732',text.length>5?10.1:12.4,900);
  }else if(text){
   label('×'+text,0,2.8,'#413023',14.6,900)
  }else{
   round(-17.8,-2,35,10,1.8,lineColor(-2,10,...swatch));
   for(let x of [-9,0,9])egg(x,2.75,2.28,2.28,'#fff4d6')
  }
 }
 return {
  area:['彩票店','星光街彩票店','听数字，按顺序选号出票','顾客念出号码，你来打数字练习票。这里只练听力，不用真钱，也不开奖。','#9c4a39'],
  tabs:[
   {title:'0～4',base:true,items:digits.slice(0,5)},
   {title:'5～9',base:true,items:digits.slice(5)},
   {title:'票种',items:[...colors,...copies]}
  ],
  devices:['选号面板','出票机'],
  qa:['¿Qué número?','Which number?','要咩號碼？','jiu3 me1 hou6 maa5','要什么号码？'],
  notes:['藏在数字里的路标','最后一位客人把练习票折成了一架纸飞机。飞机落在地图上，机头正好指向街角的果蔬摊。','折成纸飞机的练习票','菜市场'],
  instructions:[
   '从数字页按听到的顺序逐位拖到左侧。听到 twelve 就输入 1、2。零也要保留，重复数字要重复放。',
   '也能直接按面板数字键。⌫ 删末位，→ 把号码送到右侧出票机。',
   '在「票种」里把票色和张数拖到出票机。没特别说明就是一张红票。点出票机打印。',
   '把票拖到托盘后按铃。改号时退回左侧，删错位再补上，重新出票。'
  ],
  request(i,lv=0){
   const [groups,color='lotRed',qty='lotOne']=shifts[lv][i].split(' ');
   const numbers=groups.split('-'),raw=numbers.join('');
   const a=[...Array.from(raw,n=>digits[+n]),color,qty];
   const spoken=numbers.flatMap((n,index)=>index?[',',groupKey(n)]:[groupKey(n)]);
   const keys=i===2?[qty,color,'.','lotNumber',...spoken]:
    raw.length===1?['lotNumber',...spoken,',','please']:[qty,color,'.','lotNumber',...spoken];
   return {a,keys,answer:answer(a)}
  },
  answer,
  changeRequest(a){
   const next=[...a];next[next.length-3]='digit8';
   return [next,answer(next)]
  },
  ready,
  describe(w){
   if(!w.item)return '';
   return code(w.parts)+'  '+labels[w.parts.at(-2)]+'×'+w.count
  },
  actionLabel(i,w){
   if(i!==w.where)return i===1&&w.where===0?'送去出票':i===0&&w.item?'返回改号':lottery.devices[i];
   if(w.finish)return '出票中';
   if(!i)return '删末位';
   return w.step?'移到托盘':'点此出票'
  },
  guide(j){
   const w=j.work;
   if(j.askNeeded&&!j.asked)return '没听到号码，点「追问」问清楚。';
   if(!w.item)return '拖数字到左侧，或直接按面板数字键。';
   if(w.finish)return '正在打印，请稍等。';
   if(w.where===3)return '按金铃，把数字票交给顾客。';
   if(w.where===0)return '可按 ⌫ 删末位。输好拖到右侧，或按 →。';
   if(!w.step)return '默认一张红票，按需改票种，再点出票机。';
   return '核对号码，拖到托盘。要改号可拖回左边。'
  },
  feedback(j){
   const want=j.a,have=j.work.parts,expected=code(want),actual=code(have);
   for(let n=0;n<expected.length;n++){
    if(n===actual.length)return ['号码还缺 '+(expected.length-n)+' 位，回左侧补齐。',want[n]];
    if(expected[n]!==actual[n])return ['第 '+(n+1)+' 位不对，点左侧逐位删除再补上。',want[n]]
   }
   if(actual.length>expected.length)return ['号码多了 '+(actual.length-expected.length)+' 位，点左侧删末位。',have[expected.length]];
   for(const n of [-2,-1])if(have.at(n)!==want.at(n))
    return [(n===-2?'票色':'张数')+'不对，在出票机改成「'+labels[want.at(n)]+'」。',want.at(n)];
   return null
  },
  apply(j,src,d,now){
   const w=j.work,bad=bad=>({bad}),ok=(msg='')=>({msg});
   const remember=()=>{j.past.push(copyWork(w));if(j.past.length>22)j.past.shift()};
   if(w.finish)return bad('出票机还在工作，请稍等。');
   if(d===3){
    if(src!=='work'||!ready(w))return bad('请先在右侧打印数字票。');
    if(w.where!==3){remember();w.where=3}
    return ok()
   }
   if(d!==0&&d!==1)return bad('请对准面板或出票机。');
   if(digits.includes(src)){
    if(d!==0||w.item&&w.where!==0)return bad('请先回到左侧选号面板。');
    if(w.parts.length>=8)return bad('最多六位数字。点左侧可删末位。');
    remember();
    if(!w.item)Object.assign(w,{where:0,origin:0,item:src,parts:['lotRed','lotOne'],count:1});
    w.parts.splice(-2,0,src);w.step=0;return ok()
   }
   if(!w.item)return bad('先把数字拖到左侧选号面板。');
   if(colors.includes(src)||copies.includes(src)){
    if(w.where!==1||d!==1)return bad('先把号码移到右侧，再选择票色和张数。');
    const idx=w.parts.length-(colors.includes(src)?2:1);
    if(w.parts[idx]===src)return ok('已选「'+labels[src]+'」。');
    remember();w.parts[idx]=src;w.count=w.parts.at(-1)==='lotOne'?1:2;w.step=0;
    return ok()
   }
   if(src==='work'&&w.where!==d){
    remember();if(d===0||w.where===0)w.step=0;w.where=d;return ok()
   }
   if(src==='press'&&w.where===d){
    if(d===0){
     remember();
     if(w.parts.length===3)j.work=emptyWork();else w.parts.splice(-3,1);
     return ok()
    }
    if(w.step)return bad('票已印好，可以移到托盘了。');
    remember();w.start=now;w.finish=now+1;return ok()
   }
   return bad(lottery.guide(j))
  },
  icon(k){
   at(0,0,()=>{
    if(digits.includes(k))return ball(digits.indexOf(k));
    c.rotate(-.1);c.scale(.72,.8);
    const n=copies.indexOf(k)+1;
    ticket(n?'lotBlue':k,n||1,n?String(n):'',true)
   })
  },
  objectAt(x,y,w,ghost=false){
   if(!w.item)return;
   at(x,y,()=>{
    const text=code(w.parts);
    if(w.where===0||w.where===1&&!w.step){
     const width=ghost?51:53;
     round(-width/2,-8,width,16,3,lineColor(-8,16,'#fff2a8','#b07335','#f6b74e'),'#4c2f22',.72);
     c.shadowColor='transparent';
     round(-width/2+1.6,-6.6,width-3.2,13.2,2,lineColor(-7,14,'#0e262e','#193c38'),'#694626',.57);
     label(text,0,.5,'#c4ffbf',12.1,850)
    }else{
     c.rotate(-.043);ticket(w.parts.at(-2),w.count,text)
    }
   })
  }
 }
})();

// The key caps and click zones share the work surface's 240 × 144 coordinates.
const keypad=[...'1234567890⌫→'].map((key,i)=>({key,x:33.7+18.27*(i%4),y:83.15+13.42*Math.floor(i/4)}));
function lotteryKey(event){
 const r=$('work').getBoundingClientRect();
 const x=(event.clientX-r.left)*240/r.width,y=(event.clientY-r.top)*144/r.height;
 const button=keypad.find(k=>Math.abs(x-k.x)<8.75&&Math.abs(y-k.y)<6.5);
 if(!button)return false;
 const {key}=button;
 if(key==='→')movement('work',1);
 else if(key==='⌫')movement('press',0);
 else movement('digit'+key,0);
 return true
}
