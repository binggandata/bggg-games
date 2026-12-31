// 工夫茶馆与早茶茶楼共用「我要」「一壶」「和」以及茶名追问。单独回答时只读茶名。
qa[8]=qa[7].slice();
Object.assign(phrases,{
 gfWith:['con','with','配','pui3','配','配','puê3'],
 gfExtra:['añada dulce de cacahuete','add peanut brittle','加多一份花生糖','gaa1 do1 jat1 fan6 faa1 sang1 tong2','再加一份花生糖','加一份花生糖','gê1 zêg8 hung7 huê1 sêng1 teng5'],

 gfHouse:['té Dancong de Fénix','Phoenix Dancong tea','鳳凰單叢','fung6 wong4 daan1 cung4','凤凰单丛','凤凰单丛','hong6 uang5 duan1 zang5'],
 gfDuck:['té Ya Shi Xiang','Ya Shi Xiang tea','鴨屎香','aap3 si2 hoeng1','鸭屎香','鸭屎香','ah4 sai2 hiang1'],
 gfHoney:['té Mi Lan Xiang','Mi Lan Xiang tea','蜜蘭香','mat6 laan4 hoeng1','蜜兰香','蜜兰香','bhig8 lang5 hiang1'],
 gfGarden:['té Huang Zhi Xiang','Huang Zhi Xiang tea','黃枝香','wong4 zi1 hoeng1','黄枝香','黄枝香','ng5 gi1 hiang1'],
 gfOrchid:['té Zhi Lan Xiang','Zhi Lan Xiang tea','芝蘭香','zi1 laan4 hoeng1','芝兰香','芝兰香','ze1 lang5 hiang1'],
 gfOsman:['té Gui Hua Xiang','Gui Hua Xiang tea','桂花香','gwai3 faa1 hoeng1','桂花香','桂花香','gui3 huê1 hiang1'],
 gfMagnolia:['té Yu Lan Xiang','Yu Lan Xiang tea','玉蘭香','juk6 laan4 hoeng1','玉兰香','玉兰香','ghêg8 lang5 hiang1'],
 gfAlmond:['té Xing Ren Xiang','Xing Ren Xiang tea','杏仁香','hang6 jan4 hoeng1','杏仁香','杏仁香','hêng6 ring5 hiang1'],

 gfLao:['pasteles de manteca','lard pastries','朥餅','lou4 beng2','朥饼','朥饼','la5 bian2'],
 gfFuru:['pasteles de tofu fermentado','fermented tofu cakes','腐乳餅','fu6 jyu5 beng2','腐乳饼','腐乳饼','hu7 ru2 bian2'],
 gfMung:['pasteles de judía mungo','mung bean cakes','綠豆餅','luk6 dau6 beng2','绿豆饼','绿豆饼','lêg8 dao7 bian2'],
 gfCloud:['láminas de arroz dulce','thin rice cake slices','雲片糕','wan4 pin3 gou1','云片糕','云片糕','hung5 piang3 go1'],
 gfSugar:['cacahuetes azucarados','sugar-coated peanuts','束砂','cuk1 saa1','束砂','束砂','sog4 sa1'],
 gfPeanut:['dulce de cacahuete','peanut brittle','花生糖','faa1 sang1 tong2','花生糖','花生糖','huê1 sêng1 teng5'],
 gfBergamot:['cidra curada','preserved finger citron','老香黃','lou5 hoeng1 wong4','老香黄','老香黄','lao6 hiang1 ng5'],
 gfOlive:['aceitunas al regaliz','licorice olives','甘草欖','gam1 cou2 laam5','甘草榄','甘草榄','gam1 cao2 nan2'],

 gfRed:['pasteles en forma de melocotón','peach-shaped rice cakes','紅桃粿','hung4 tou4 gwo2','红桃粿','红桃粿','ang5 to5 guê2'],
 gfChive:['empanadillas de cebollino','chive dumplings','韭菜粿','gau2 coi3 gwo2','韭菜粿','韭菜粿','gu2 cai3 guê2'],
 gfSalt:['pastelitos de arroz salados','savory rice cups','鹹水粿','haam4 seoi2 gwo2','咸水粿','咸水粿','giam5 zui2 guê2'],
 gfRat:['pasteles de arroz con hierbas','herbal rice cakes','鼠殼粿','syu2 hok3 gwo2','鼠壳粿','鼠壳粿','ce2 kag4 guê2'],
 gfPeach:['empanadillas sin arroz','rice-free dumplings','無米粿','mou4 mai5 gwo2','无米粿','无米粿','bho5 bhi2 guê2'],
 gfChai:['pastel de nabo','turnip cake','菜頭粿','coi3 tau4 gwo2','菜头粿','菜头粿','cai3 tao5 guê2'],
 gfPng:['pastel de arroz dulce','sweet rice cake','甜粿','tim4 gwo2','甜粿','甜粿','diam5 guê2'],
 gfTaro:['pastel de taro','taro cake','芋粿','wu6 gwo2','芋粿','芋粿','ou7 guê2']
});

function gongfuKeys(a){
 const tea=gongfu.tabs[0].items.includes(a[0]);
 const keys=['ycWant'],snacks=a.slice(tea?1:0);
 if(tea)keys.push('ycPot',a[0]);
 if(tea&&snacks.length)keys.push(',','gfWith');
 for(let i=0;i<snacks.length;){
  const item=snacks[i++];
  let n=1;
  while(snacks[i]===item){i++;n++}
  if(n>1)keys.push('ycPlate'+n);
  keys.push(item);
  if(i<snacks.length)keys.push(snacks.slice(i).every(k=>k===snacks[i])?'ycAnd':',')
 }
 return keys
}
