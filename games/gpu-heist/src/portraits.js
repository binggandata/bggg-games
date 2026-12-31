import { extraPortraits } from './avatars.js'
import i0 from "../assets/Claude.png"
import i2 from "../assets/GLM.png"
import i3 from "../assets/GPT.png"
import i4 from "../assets/Gemini.png"
import i5 from "../assets/Grok.png"
import i6 from "../assets/Kimi.png"
import i7 from "../assets/MiniMax.png"
import i8 from "../assets/Qwen.png"
import i9 from "../assets/豆包.png"
const images={"Claude":i0,"GLM":i2,"GPT":i3,"Gemini":i4,"Grok":i5,"Kimi":i6,"MiniMax":i7,"Qwen":i8,"豆包":i9};
export const portraits = {};
export async function loadImages(){
 await Promise.all(Object.entries({...images,...extraPortraits()}).map(async ([key,url])=>{
  let img=new Image(); img.src=url; img.alt=key; portraits[key]=img; await img.decode();
 }));
}
