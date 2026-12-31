import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

mkdirSync('preview',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
try{
  const page=await browser.newPage({viewport:{width:1440,height:864},deviceScaleFactor:1.25})
  await page.goto(pathToFileURL('index.html').href)
  await page.waitForSelector('.agent')
  const snap=async name=>{
    await page.waitForTimeout(260)
    await page.screenshot({path:'preview/'+name+'.jpg',quality:95})
  }
  await snap('选角')
  await page.click('#inspect')
  await snap('鲸鱼娘')
  await page.click('#foes .pic:nth-child(3)')
  await snap('Gemini')
  await page.click('#dismiss')
  await page.click('#start')
  await snap('小队出发')
  await page.keyboard.down('Tab')
  await page.waitForSelector('#teams img')
  await snap('双方阵营')
  await page.keyboard.up('Tab')
  await page.keyboard.down('g')
  await snap('脉冲炸弹')
  await page.keyboard.up('g')
  await page.close()
  const mobile=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true})
  await mobile.goto(pathToFileURL('index.html').href)
  await mobile.waitForSelector('.agent')
  await mobile.tap('#roster .agent:nth-child(2)')
  await mobile.tap('#start')
  await mobile.waitForTimeout(450)
  await mobile.screenshot({path:'preview/触控版.jpg',quality:92})
}finally{await browser.close()}

