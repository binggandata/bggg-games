// 每个意群独立点读。粤语采用口语繁体字，粤拼另列，内置语音用粤拼合成，系统朗读用汉字。
const names=['闪电 Flash','朱迪 Judy','豹警官','尼克 Nick','盖瑞 Gary'];

const areas=[
 ['车管所','哺乳动物车管所','扫描车牌、盖章，配齐附件','高架电车开过云桥，一封找车启事送到了 6 号窗。','#438a92'],
 ['咖啡馆','橘子巷咖啡馆','选杯冲泡，调配奶类和风味','海风吹进橘子巷，第一班早船的乘客来喝咖啡。','#ba5737'],
 ['售票处','湿地集市码头','选航线、印船票，办理加购','水上集市开张了，来往灯塔与花园的小船都要满座了。','#277689'],
 ['寄存处','百年庆典寄存处','按号存放，给物品加防护','钟楼敲响，大家穿着盛装赶来参加周年舞会。','#895085']
];
const levels=[
 {name:'初级',cap:1,total:5,budget:0,gap:0,wrong:0,desc:'每次一位，没有倒计时，可以慢慢听。'},
 {name:'中级',cap:3,total:7,budget:86,gap:15,wrong:4,desc:'两位起排，最多三位。耐心约 86 秒，错单扣 4 秒。'},
 {name:'高级',cap:4,total:9,budget:38,gap:7,wrong:6,desc:'三位起排，最多四位。耐心约 38 秒，错单扣 6 秒。'}
];
const langs=['西班牙语','英语','粤语','潮汕话'];
const localized=(data,l)=>data[l===3?5:l];
const pronunciation=(data,l)=>l===3?data[6]:l===2?data[3]:'';
const isDialect=l=>l===2||l===3;
// The first kind of drawer holds the object itself. Other drawers modify it.
const ferryTabs=[
 {title:'航线',base:true,items:['light','garden','isle','bay','park','port']},
 {title:'票务',items:['one','round','fast','returnFast']},
 {title:'加购',items:['bike','luggage','pet','windowSeat']}
];
const rackTabs=[
 [
  {title:'车牌',base:true,items:['p26','p62','p82','p28','p68','p86']},
  {title:'印章',items:['red','blue','green','purple']},
  {title:'附件',items:['copyDoc','envelope','roadMap','sticker']}
 ],
 [
  {title:'杯型',base:true,items:['small','medium','large','jumbo']},
  {title:'配料',items:['milk','oat','coconut','sugar','ice','lid']},
  {title:'风味',items:['honey','vanilla','caramel','cocoa','lemon','mint']}
 ],
 ferryTabs,
 [
  {title:'随身',base:true,items:['bag','suitcase','backpack','camera','violin','brolly']},
  {title:'衣物',base:true,items:['hat','scarf','coat','gloves','boots']},
  {title:'防护',items:['fragile','waterproof','dustCover','strap']}
 ]
];
const materials=rackTabs.map(tabs=>tabs.flatMap(tab=>tab.items));
const tabFor=(s,k)=>rackTabs[s].findIndex(t=>t.items.includes(k));
const labels={p26:'车牌 26',p62:'车牌 62',p82:'车牌 82',red:'红印章',blue:'蓝印章',small:'小杯',large:'大杯',milk:'牛奶',sugar:'方糖',ice:'冰块',lid:'打包盖',light:'灯塔',garden:'花园',isle:'小岛',bag:'皮包',hat:'帽子',scarf:'围巾',brolly:'雨伞'};
Object.assign(labels,{
 p28:'车牌 28',p68:'车牌 68',p86:'车牌 86',green:'绿印章',purple:'紫印章',
 copyDoc:'复印件',envelope:'信封',roadMap:'地图',sticker:'车贴',
 medium:'中杯',jumbo:'特大杯',oat:'燕麦奶',coconut:'椰奶',
 honey:'蜂蜜',vanilla:'香草',caramel:'焦糖',cocoa:'可可粉',lemon:'柠檬',mint:'薄荷',
 suitcase:'行李箱',backpack:'双肩包',camera:'相机',violin:'小提琴',coat:'大衣',gloves:'手套',boots:'靴子',
 fragile:'易碎贴',waterproof:'防水袋',dustCover:'防尘套',strap:'绑带'
});
const devices=[['车牌扫描仪','盖章台'],['咖啡机','茶壶'],['船票打印机','验票台'],['1 号柜','2 号柜','3 号柜']];
const qa=[
 ['¿Qué sello necesita?','Which stamp do you need?','你要邊隻色嘅印？','nei5 jiu3 bin1 zek3 sik1 ge3 jan3','需要哪种印章？'],
 ['¿Qué tamaño quiere?','What size would you like?','你想要咩杯型？','nei5 soeng2 jiu3 me1 bui1 jing4','要多大的杯子？'],
 ['¿Cuántos billetes?','How many tickets?','你要幾多張飛？','nei5 jiu3 gei2 do1 zoeng1 fei1','你要几张票？'],
 ['¿Qué taquilla quiere?','Which locker would you like?','你要邊個櫃？','nei5 jiu3 bin1 go3 gwai6','要用几号柜？']
];
const phrases={
 find:['Busque la matrícula','Look up plate number','唔該幫我查車牌','m4 goi1 bong1 ngo5 caa4 ce1 paai4','帮我查车牌'],
 check:['Consulte la matrícula','Check plate number','我想查車牌','ngo5 soeng2 caa4 ce1 paai4','请查询车牌'],
 p26:['veintiséis','twenty-six','二十六號','ji6 sap6 luk6 hou6','26 号'],
 p62:['sesenta y dos','sixty-two','六十二號','luk6 sap6 ji6 hou6','62 号'],
 p82:['ochenta y dos','eighty-two','八十二號','baat3 sap6 ji6 hou6','82 号'],
 p28:['veintiocho','twenty-eight','二十八號','ji6 sap6 baat3 hou6','28 号'],
 p68:['sesenta y ocho','sixty-eight','六十八號','luk6 sap6 baat3 hou6','68 号'],
 p86:['ochenta y seis','eighty-six','八十六號','baat3 sap6 luk6 hou6','86 号'],
 green:['Use el sello verde','Use a green stamp','要綠印','jiu3 luk6 jan3','盖绿章'],
 purple:['Use el sello morado','Use a purple stamp','要紫印','jiu3 zi2 jan3','盖紫章'],
 include:['Incluya','Include','加埋','gaa1 maai4','附上'],
 protect:['Añada','Add','加埋','gaa1 maai4','加上'],
 also:['y','and','同','tung4','和'],
 copyDoc:['una copia','a copy','一份副本','jat1 fan6 fu3 bun2','一份复印件'],
 envelope:['un sobre','an envelope','一個信封','jat1 go3 seon3 fung1','一个信封'],
 roadMap:['un mapa','a map','一張地圖','jat1 zoeng1 dei6 tou4','一张地图'],
 sticker:['una pegatina','a car decal','一張車貼','jat1 zoeng1 ce1 tip3','一张车贴'],
 red:['Use el sello rojo','Use a red stamp','要紅印','jiu3 hung4 jan3','盖红章'],
 blue:['Use el sello azul','Use a blue stamp','要藍印','jiu3 laam4 jan3','盖蓝章'],
 please:['por favor','please','唔該','m4 goi1','麻烦了'],
 hi:['¡Hola!','Hi!','你好呀！','nei5 hou2 aa3','你好！'],
 coffee:['Un café','A coffee','一杯咖啡','jat1 bui1 gaa3 fe1','一杯咖啡'],
 tea:['Un té','A tea','一杯茶','jat1 bui1 caa4','一杯茶'],
 small:['pequeño','small','細杯','sai3 bui1','小杯'],
 large:['grande','large','大杯','daai6 bui1','大杯'],
 medium:['mediano','medium','中杯','zung1 bui1','中杯'],
 jumbo:['extragrande','extra-large','特大杯','dak6 daai6 bui1','特大杯'],
 oat:['con leche de avena','with oat milk','加燕麥奶','gaa1 jin3 mak6 naai5','加燕麦奶'],
 coconut:['con leche de coco','with coconut milk','加椰奶','gaa1 je4 naai5','加椰奶'],
 honey:['con miel','with honey','加蜜糖','gaa1 mat6 tong4','加蜂蜜'],
 vanilla:['con vainilla','with vanilla','加雲呢拿','gaa1 wan6 nei1 laa2','加香草'],
 caramel:['con caramelo','with caramel','加焦糖','gaa1 ziu1 tong4','加焦糖'],
 cocoa:['con cacao','with cocoa','加可可粉','gaa1 ho2 ho2 fan2','加可可粉'],
 lemon:['con limón','with lemon','加檸檬','gaa1 ning4 mung1','加柠檬'],
 mint:['con menta','with mint','加薄荷','gaa1 bok6 ho4','加薄荷'],
 milk:['con leche','with milk','加奶','gaa1 naai5','加奶'],
 ice:['con hielo','with ice','加冰','gaa1 bing1','加冰'],
 hot:['caliente','hot','要熱嘅','jiu3 jit6 ge3','热的'],
 plain:['sin azúcar','no sugar','走糖','zau2 tong4','不加糖'],
 sugar:['con un terrón de azúcar','with one sugar cube','加一粒方糖','gaa1 jat1 nap1 fong1 tong4','加一块方糖'],
 double:['con dos terrones de azúcar','two sugar cubes','加兩粒方糖','gaa1 loeng5 nap1 fong1 tong4','加两块方糖'],
 triple:['con tres terrones de azúcar','three sugar cubes','加三粒方糖','gaa1 saam1 nap1 fong1 tong4','加三块方糖'],
 lid:['para llevar','to go','拎走','ling1 zau2','打包带走'],
 light:['al faro','to the lighthouse','去燈塔','heoi3 dang1 taap3','去灯塔'],
 garden:['al jardín','to the garden','去花園','heoi3 faa1 jyun2','去花园'],
 isle:['a la isla','to the island','去小島','heoi3 siu2 dou2','去小岛'],
 t1:['Un billete','One ticket','一張飛','jat1 zoeng1 fei1','一张票'],
 t2:['Dos billetes','Two tickets','兩張飛','loeng5 zoeng1 fei1','两张票'],
 one:['solo de ida','one way','單程','daan1 cing4','单程'],
 round:['de ida y vuelta','round trip','來回','loi4 wui4','往返'],
 keep:['Guarde','Please store','唔該寄存','m4 goi1 gei3 cyun4','请寄存'],
 bag:['mi bolso','my bag','個手袋','go3 sau2 doi2','我的包'],
 hat:['mi sombrero','my hat','頂帽','ding2 mou2','我的帽子'],
 scarf:['mi bufanda','my scarf','條頸巾','tiu4 geng2 gan1','我的围巾'],
 brolly:['mi paraguas','my umbrella','把遮','baa2 ze1','我的雨伞'],
 suitcase:['mi maleta','my suitcase','個行李篋','go3 hang4 lei5 gip1','我的行李箱'],
 backpack:['mi mochila','my backpack','個背囊','go3 bui3 nong4','我的双肩包'],
 camera:['mi cámara','my camera','部相機','bou6 soeng2 gei1','我的相机'],
 violin:['mi violín','my violin','把小提琴','baa2 siu2 tai4 kam4','我的小提琴'],
 coat:['mi abrigo','my coat','件大褸','gin6 daai6 lau1','我的大衣'],
 gloves:['mis guantes','my gloves','對手套','deoi3 sau2 tou3','我的手套'],
 boots:['mis botas','my boots','對靴','deoi3 hoe1','我的靴子'],
 fragile:['una etiqueta de frágil','a fragile label','易碎貼紙','ji6 seoi3 tip3 zi2','易碎贴'],
 waterproof:['una bolsa impermeable','a waterproof bag','防水袋','fong4 seoi2 doi2','防水袋'],
 dustCover:['una funda','a dust cover','防塵套','fong4 can4 tou3','防尘套'],
 strap:['una correa','a strap','綁帶','bong2 daai2','绑带'],
 l1:['en la taquilla uno','in locker one','放喺一號櫃','fong3 hai2 jat1 hou6 gwai6','放到 1 号柜'],
 l2:['en la taquilla dos','in locker two','放喺二號櫃','fong3 hai2 ji6 hou6 gwai6','放到 2 号柜'],
 l3:['en la taquilla tres','in locker three','放喺三號櫃','fong3 hai2 saam1 hou6 gwai6','放到 3 号柜'],
 wait:['¡Un momento!','Wait!','等陣先！','dang2 zan6 sin1','等一下！'],
 better:['Mejor','Actually,','都係要','dou1 hai6 jiu3','还是改成'],
 swapRed:['el sello rojo','a red stamp','紅印','hung4 jan3','红章'],
 swapBlue:['el sello azul','a blue stamp','藍印','laam4 jan3','蓝章'],
 ret:['ida y vuelta','round trip','來回飛','loi4 wui4 fei1','往返票'],
 go:['solo ida','one way','單程飛','daan1 cing4 fei1','单程票'],
 swapCup:['para llevar','make it to go','外賣','ngoi6 maai6','打包'],
 s1:['la taquilla uno','locker one','一號櫃','jat1 hou6 gwai6','1 号柜'],
 s2:['la taquilla dos','locker two','二號櫃','ji6 hou6 gwai6','2 号柜'],
 s3:['la taquilla tres','locker three','三號櫃','saam1 hou6 gwai6','3 号柜'],
 thanks:['¡Muchas gracias!','Thank you so much!','唔該晒！','m4 goi1 saai3','非常感谢！'],
 hurry:['¡Tengo prisa!','I’m in a hurry!','我趕時間呀！','ngo5 gon2 si4 gaan3 aa3','我赶时间！']
};
const jobData=[
 ['p26 red','p62 blue','p82 green copyDoc','p28 purple envelope','p62 red roadMap','p86 blue sticker','p68 purple copyDoc envelope','p28 green roadMap sticker','p86 red copyDoc sticker'],
 ['small coffee hot plain','small tea hot sugar','medium tea honey lemon','large coffee ice oat vanilla','large coffee ice milk caramel','jumbo tea ice lemon mint','medium coffee coconut cocoa double','small tea hot honey mint','large coffee oat triple lid'],
 [],
 ['bag l1','hat l2','camera l3 fragile','coat l1 dustCover','suitcase l3 strap','boots l1 waterproof','backpack l2 strap waterproof','scarf l2 dustCover','violin l3 fragile waterproof']
];
function request(s,i,lv){
 if(practice[s])return practice[s].request(i,lv);
 if(s===2)return ferry.request(i);
 const a=jobData[s][i].split(' ');
 // Vary the wardrobe and hand luggage exercises in the intermediate shift.
 if(s===3&&lv===1){
  if(i===1)a[0]='gloves';
  if(i===5)a[0]='brolly'
 }
 const [x,y,...rest]=a;
 const keys=s===0?[i%2?'check':'find',x,'.',y]:s===1?[y,x]:['keep',x,y];
 if(s===1)for(const k of rest)keys.push(',',k);
 else if(rest.length)keys.push('.',s===0?'include':'protect',...rest.flatMap((v,n)=>n?['also',v]:[v]));
 return {a,keys,answer:s===1?x:y};
}
function changeRequest(s,a){
 if(practice[s])return practice[s].changeRequest(a);
 const [x,y,z]=a;
 switch(s){
  case 0:return [[x,y==='red'?'blue':'red',...a.slice(2)],y==='red'?'swapBlue':'swapRed'];
  case 1:return [[...a,'lid'],'swapCup'];
  case 2:return [[x,y,z==='one'?'round':'one',...a.slice(3)],z==='one'?'ret':'go'];
  case 3:return [[x,'l'+(+y[1]%3+1),...a.slice(2)],'s'+(+y[1]%3+1)]
 }
}
// A list of additions shares its first “with” or “con”. Keep each noun tappable.
const ingredientKeys=['ice','oat','coconut','milk','honey','vanilla','caramel','cocoa','lemon','mint','sugar','double','triple'];
for(const k of ingredientKeys){
 const [es,en,...other]=phrases[k];
 phrases['noun_'+k]=[es.replace(/^con /,''),en.replace(/^with /,''),...other]
}
phrases.putAway=['Guarde','Please put','唔該將','m4 goi1 zoeng1','麻烦帮我把'];
phrases.iced=['con hielo','iced','加冰','gaa1 bing1','冰的'];
function words(keys,lang){
 let arr=keys.slice();
 if(arr[0]==='wait'&&['ycExtra','gfExtra'].includes(arr[2]))arr.splice(1,1);
 if(isDialect(lang)&&arr[0]==='keep'&&['l1','l2','l3'].includes(arr[2]))arr[0]='putAway';
 if(lang<2&&['coffee','tea'].includes(arr[0])){
   const drink=arr[0],size=arr[1]===','?null:arr[1];
   const iced=lang===1&&arr.includes('ice');
   const mix=arr.filter(k=>ingredientKeys.includes(k)&&!(iced&&k==='ice'));
   arr=lang===1?[size==='jumbo'?'an':'a',...(size?[size]:[]),...(iced?['iced']:[]),drink+'En']:[drink,...(size?[size]:[])];
   if(keys.includes('hot'))arr.push(',','hot');
   if(keys.includes('plain'))arr.push(',','plain');
   if(mix.length){
    if(keys.includes('hot'))arr.push(',');
    arr.push(mix[0]);
    for(let i=1;i<mix.length;i++)arr.push(i===mix.length-1?'also':',','noun_'+mix[i])
   }
   if(keys.includes('lid'))arr.push(',','lid')
 }
 if(isDialect(lang)&&arr.length>1&&['coffee','tea'].includes(arr[0])&&arr[1]!==',')arr.splice(1,0,',');
 if(lang===4){
   if(['coffee','tea'].includes(arr[0])&&arr[1]!==','&&arr.length>1){arr.splice(1,0,',')}
 }
 if(ferryTabs[0].items.includes(arr[0]))arr.unshift('destination')
 return arr;
}
phrases.destination=['Voy','I’m going','我要','ngo5 jiu3','我要'];
phrases.a=['Un','A','一','jat1','一'];
phrases.an=['Un','An','一','jat1','一'];
phrases.coffeeEn=['café','coffee','咖啡','gaa3 fe1','咖啡'];
phrases.teaEn=['té','tea','茶','caa4','茶'];
function phraseText(input,lang){
 let ks=words(input,lang);
 const ct=isDialect(lang)||lang===4;
 const str=ks.map(k=>k==='.'?(ct?'。':'.'):k===','?(ct?'，':','):localized(phrases[k],lang)).join(ct?'':' ').replace(/ ([.,])/g,'$1').trim();
 return str+(str.match(/[!！?？]$/)?'':ct?'。':'.')
}

const notes=[
 ['两张相似的车牌','26 和 62 两块车牌只差一个顺序。闪电终于打出了第二张回执，背面竟印着橘子巷咖啡馆的杯印。','回执上的橘子印章','咖啡馆'],
 ['杯底的邀请函','朱迪在杯垫下发现一张小小的邀请函，上面写着「百年庆典，请从寄存处进场」。','庆典邀请函','庆典寄存处'],
 ['会说话的线索','盖瑞从船舷探出头来，把一串写着号码的彩旗交给你。星光街的店主在等这串号码。','号码彩旗','彩票店'],
 ['开场前一分钟','豹警官打开寄存袋，找到了庆典丢失的金色车钥匙。门口，闪电正向大家慢悠悠地挥手。','庆典的金钥匙','湿地码头']
];

// Keep the full fifth order available after the customer says the short correction.
// Use the initial wording even if the caller has already updated j.a or j.keys.
function updatedKeys(s,j,newA){
 const original=j.original;
 switch(s){
  case 0:return original.map(k=>tabFor(0,k)===1?newA[1]:k);
  case 1:return original.includes('lid')?original.slice():[...original,',','lid'];
  case 2:return original.map(k=>tabFor(2,k)===1?newA[2]:k);
  case 3:return original.map(k=>['l1','l2','l3'].includes(k)?newA[1]:k);
  case 4:return [...original.slice(0,original.indexOf('lotNumber')+1),lottery.answer(newA)];
  case 5:return [...original.slice(0,-1),market.answer(newA)];
  case 6:return hotpot.keys(newA);
  case 7:case 8:return practice[s].keys(newA)
 }
}
