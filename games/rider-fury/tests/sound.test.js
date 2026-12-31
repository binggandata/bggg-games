import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,readdirSync} from 'node:fs'
import {Race} from '../src/race.js'
import {Powertrain} from '../src/powertrain.js'

test('嵌入音频全为单声道 24 kHz PCM16，有效载荷与头部匹配',()=>{
  const path=new URL('../assets/audio/',import.meta.url)
  const clips=readdirSync(path).filter(x=>x.endsWith('.wav'))
  assert.equal(clips.length,19)
  for(const file of clips){
    const bytes=readFileSync(new URL(file,path))
    assert.equal(bytes.toString('ascii',0,4),'RIFF')
    assert.equal(bytes.toString('ascii',36,40),'data')
    assert.equal(bytes.readUInt16LE(20),1)
    assert.equal(bytes.readUInt16LE(22),1)
    assert.equal(bytes.readUInt32LE(24),24000)
    assert.equal(bytes.readUInt16LE(34),16)
    assert.equal(bytes.readUInt32LE(40),bytes.length-44)
  }
})
test('升降挡有回差，持续降速降挡，怠速和极速不越界',()=>{
  const r=new Race(),drive=new Powertrain()
  function accelerate(v,n=60){
    r.p.v=v
    for(let i=0;i<n;i++)drive.advance(r,{gas:true},0,1/60)
  }
  accelerate(24);assert.equal(drive.gear,2)
  accelerate(22);assert.equal(drive.gear,2)
  accelerate(18);assert.equal(drive.gear,1)
  accelerate(91,120);assert.equal(drive.gear,6)
  assert.ok(drive.rpm>11000&&drive.rpm<14000)
  r.p.out=1;accelerate(12);assert.equal(drive.gear,1);assert.ok(drive.rpm<1500)
})
test('电动车不模拟燃油挡位，声音计算不修改物理状态',()=>{
  const r=new Race(2,3),d=new Powertrain()
  r.p.v=64
  const before={...r.p}
  d.advance(r,{gas:true},0,1/60)
  assert.equal(d.rpm,0);assert.equal(d.changed,0);assert.deepEqual(r.p,before)
})
