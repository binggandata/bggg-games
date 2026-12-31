export const skins=[
 {name:'竞速原装',suit:0xd92a2b,accent:0x27bfff,ink:'#fff',note:'随座驾配色'},
 {name:'美团外卖',suit:0xffcb00,accent:0x141824,ink:'#12151d',note:'明黄黑边 · 袋鼠耳头盔'},
 {name:'淘宝闪购',suit:0xff570c,accent:0x161b25,ink:'#ffffff',note:'橙黑撞色 · 闪电纹'},
 {name:'京东外卖',suit:0xe91027,accent:0xf9fbff,ink:'#ffffff',note:'正红白字 · 反光条'}
]
export const cssColor=n=>'#'+n.toString(16).padStart(6,'0')
export const dress=(bike,skin=0)=>({...bike,skin:skins[skin],uniform:skin})
