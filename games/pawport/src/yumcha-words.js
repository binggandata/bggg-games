// 每行依次是西语、英语、粤语、粤拼、普通话释义、潮汕话、潮州府城音本调。
qa[7]=['¿Qué té quiere?','Which tea would you like?','想飲咩茶呀？','soeng2 jam2 me1 caa4 aa3?','想喝什么茶？','你欲食乜个茶？','le2 ain3 ziah8 minh4 gai5 dê5'];
Object.assign(phrases,{
 ycWant:['Quiero','I’d like','我要','ngo5 jiu3','我要','我欲','ua2 ain3'],
 ycAnd:['y','and','同','tung4','和','佮','gah4'],
 ycPot:['una tetera de','a pot of','一壺','jat1 wu4','一壶','一壶','zêg8 hu5'],
 ycExtra:['añada una ración de tartaletas de huevo','add a plate of egg tarts','加多一份蛋撻','gaa1 do1 jat1 fan6 daan6 taat1','再加一份蛋挞','加一份蛋挞','gê1 zêg8 hung7 dang3 tag4'],
 ycPuer:['té pu-erh','pu-erh tea','普洱','pou2 lei2','普洱','普洱','pou2 re2'],
 ycTie:['té Tieguanyin','Tieguanyin tea','鐵觀音','tit3 gun1 jam1','铁观音','铁观音','tih4 guêng1 im1'],
 ycShou:['té Shoumei','Shoumei tea','壽眉','sau6 mei4','寿眉','寿眉','siu7 bhai5'],
 ycJu:['té de crisantemo','chrysanthemum tea','菊花茶','guk1 faa1 caa4','菊花茶','菊花茶','gêg4 huê1 dê5'],
 ycMix:['pu-erh con crisantemo','pu-erh with chrysanthemum','菊普','guk1 pou2','菊普','菊普','gêg4 pou2'],
 ycWater:['té Shuixian','Shuixian tea','水仙','seoi2 sin1','水仙','水仙','zui2 siêng1'],
 ycJas:['té de jazmín','jasmine tea','香片','hoeng1 pin3','香片','香片','hiang1 piêng3'],
 ycLong:['té Longjing','Longjing tea','龍井','lung4 zeng2','龙井','龙井','lêng5 zên2'],
 ycHar:['empanadillas de gambas','shrimp dumplings','蝦餃','haa1 gaau2','虾饺','虾饺','hê5 giou2'],
 ycSiu:['siu mai','siu mai','燒賣','siu1 maai2','烧卖','烧卖','siê1 bhoi7'],
 ycFeet:['patas de pollo','chicken feet','鳳爪','fung6 zaau2','凤爪','凤爪','hong6 riou2'],
 ycPork:['costillas de cerdo','pork ribs','排骨','paai4 gwat1','排骨','排骨','bai5 gug4'],
 ycBun:['panes de cerdo asado','barbecue pork buns','叉燒包','caa1 siu1 baau1','叉烧包','叉烧包','cê1 siê1 bao1'],
 ycRice:['arroz glutinoso con pollo','sticky rice with chicken','糯米雞','no6 mai5 gai1','糯米鸡','糯米鸡','zug8 bhi2 goi1'],
 ycCustard:['panes de crema de yema','molten custard buns','流沙包','lau4 saa1 baau1','流沙包','流沙包','liu5 sua1 bao1'],
 ycRoll:['rollos de arroz con gambas','shrimp rice rolls','鮮蝦腸粉','sin1 haa1 coeng4 fan2','鲜虾肠粉','鲜虾肠粉','cin1 hê5 deng5 hung2'],
 ycTurnip:['pastel de nabo','turnip cake','蘿蔔糕','lo4 baak6 gou1','萝卜糕','菜头粿','cai3 tao5 guê2'],
 ycTart:['tartaletas de huevo','egg tarts','蛋撻','daan6 taat1','蛋挞','蛋挞','dang3 tag4'],
 ycSpring:['rollitos de primavera','spring rolls','春卷','ceon1 gyun2','春卷','春卷','cung1 geng2'],
 ycPuff:['hojaldres de cerdo asado','barbecue pork puffs','叉燒酥','caa1 siu1 sou1','叉烧酥','叉烧酥','cê1 siê1 sou1'],
 ycBall:['bolitas de sésamo','sesame balls','煎堆','zin1 deoi1','煎堆','煎堆','ziêng1 dui1'],
 ycTaro:['croquetas de taro','taro puffs','芋角','wu6 gok3','芋角','芋角','ou7 gag4'],
 ycGold:['pastel de castaña de agua','water chestnut cake','馬蹄糕','maa5 tai4 gou1','马蹄糕','马蹄糕','bhê2 doi5 go1'],
 ycDumpling:['empanadillas a la plancha','pan-fried dumplings','煎餃','zin1 gaau2','煎饺','煎饺','ziêng1 giou2']
});

// 量词和菜名可分别点听。单独回答茶名时不附带「一壶」。
for(const [n,es,en,han,jyut,teo,peng] of [
 [1,'una','a','一','jat1','一','zêg8'],[2,'dos','two','兩','loeng5','两','non6'],
 [3,'tres','three','三','saam1','三','san1'],[4,'cuatro','four','四','sei3','四','si3']
]){
 phrases['ycBasket'+n]=[es+(n===1?' cesta de':' cestas de'),en+(n===1?' basket of':' baskets of'),han+'籠',jyut+' lung4',teo+'笼',teo+'笼',peng+' lang5'];
 phrases['ycPlate'+n]=[es+(n===1?' ración de':' raciones de'),en+(n===1?' plate of':' plates of'),han+'份',jyut+' fan6',teo+'份',teo+'份',peng+' hung7']
}
function yumchaKeys(a){
 const [teas,steam]=yumcha.tabs;
 const groups=[];
 for(let i=0;i<a.length;){
  const item=a[i++];
  if(teas.items.includes(item)){groups.push(['ycPot',item]);continue}
  let n=1;
  while(i<a.length&&a[i]===item){i++;n++}
  const basket=steam.items.includes(item)&&item!=='ycRoll';
  groups.push([(basket?'ycBasket':'ycPlate')+n,item])
 }
 const keys=['ycWant'];
 groups.forEach((group,i)=>{
  if(i)keys.push(i===groups.length-1?'ycAnd':',');
  keys.push(...group)
 });
 return keys
}
