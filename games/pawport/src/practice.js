// Beginner counters share the same transaction, dialogue and scoring loop.
const practice={4:lottery,5:market};
for(const station of [lottery,market]){
 areas.push(station.area);devices.push(station.devices);notes.push(station.notes);
 qa.push(station.qa);rackTabs.push(station.tabs);materials.push(station.tabs.flatMap(t=>t.items))
}
const lessonTopics=['车牌数字 · 颜色','大小 · 口味','地点 · 行程','衣物 · 方位','数字 · 顺序','数量 · 价格'];
const lessonPath=[4,5,0,1,3,2];
const nextLesson=s=>lessonPath[(lessonPath.indexOf(s)+1)%lessonPath.length];
// The practice market sells by the piece. A weighed order opens an optional price listening card.
const prices={apple:2,orange:2,pear:2,peach:3,tomato:2,carrot:1,cucumber:1,potato:1};
const marketTotal=w=>w.parts.slice(0,w.count).reduce((total,k)=>total+prices[k],0);
const priceWords=[
 ['un','one','一','jat1'],['dos','two','兩','loeng5'],['tres','three','三','saam1'],
 ['cuatro','four','四','sei3'],['cinco','five','五','ng5'],['seis','six','六','luk6'],
 ['siete','seven','七','cat1'],['ocho','eight','八','baat3'],['nueve','nine','九','gau2'],
 ['diez','ten','十','sap6'],['once','eleven','十一','sap6 jat1'],['doce','twelve','十二','sap6 ji6'],
 ['trece','thirteen','十三','sap6 saam1'],['catorce','fourteen','十四','sap6 sei3'],['quince','fifteen','十五','sap6 ng5']
];
priceWords.forEach(([es,en,yue,jy],i)=>{
 phrases['price'+(i+1)]=[
  i?'Son '+es+' dólares':'Es un dólar',
  'That’s '+en+(i?' dollars':' dollar'),
  '一共'+yue+'蚊','jat1 gung6 '+jy+' man1','一共 '+(i+1)+' 元'
 ]
});
market.instructions.push('果蔬按件计价。称好后点秤上的「听价格」选出听到的总价，点「原单」回到购物清单。');
