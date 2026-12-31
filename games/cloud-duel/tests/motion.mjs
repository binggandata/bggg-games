// node tests/motion.mjs — exercises the current sources and art without building dist.
import { strict as assert } from 'node:assert'
import { readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { build } from 'esbuild'
import { chromium } from 'playwright-core'

const root = new URL('../', import.meta.url)
const media = {}
for (const file of readdirSync(new URL('assets/', root))) {
  if (!/^(?:acts\d+|fig\d+|floors2?|relics2?|stances|sky|moor|valley|sea|ice)\.webp$/.test(file)) continue
  media[file.split('.')[0]] = 'data:image/webp;base64,' + readFileSync(new URL('assets/' + file, root), 'base64')
}
const bundle = await build({
  stdin: { resolveDir: fileURLToPath(root), contents: `
    export {createGame} from './src/sbf/engine'
    export {arenas} from './src/sbf/generated/openStageRegistry'
    export {characters} from './src/sbf/generated/openFighterRegistry'
    export {preload,startScene,render} from './src/scene.js'
    export {motionTrack,advance} from './src/motion.js'
  ` },
  format: 'iife', globalName: 'testGame', bundle: true, write: false,
})
const browser = await chromium.launch({ channel: 'chrome' })
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.context().setOffline(true)
  await page.addScriptTag({ content: bundle.outputFiles[0].text })
  const summary = await page.evaluate(async assets => {
    window.MEDIA = assets
    const { createGame, arenas, characters, preload, startScene, render, motionTrack, advance } = testGame
    let where = '', frames = 0, spells = 0, normals = 0, draws = 0
    const check = (ok, message) => { if (!ok) throw Error(where + ' — ' + message) }
    const surface = (width, height) => {
      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      return canvas.getContext('2d', { willReadFrequently: true })
    }
    const ctx = surface(400, 225), sample = surface(64, 64)
    ctx.scale(.25, .25)
    const keys = new Map(Object.entries(assets).map(([k, v]) => [v, k]))
    const images = new WeakMap(), checked = new Set(), painted = new Set()
    // Chrome silently ignores NaN transforms, clips invalid source rectangles,
    // and happily draws entirely transparent crops. Check before delegation.
    const draw = ctx.drawImage.bind(ctx)
    ctx.drawImage = (img, ...args) => {
      check(img?.complete && img.naturalWidth > 0 && img.naturalHeight > 0, 'missing image')
      if (!images.has(img)) images.set(img, keys.get(img.src))
      const name = images.get(img)
      check(name && args.every(Number.isFinite), 'invalid drawImage ' + name + ' ' + args)
      const [x, y, w, h, dx, dy, dw, dh] = args.length === 8 ? args : [0, 0, img.naturalWidth, img.naturalHeight, ...args]
      check(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= img.naturalWidth && y + h <= img.naturalHeight,
        'out-of-bounds crop ' + [name, x, y, w, h, img.naturalWidth, img.naturalHeight])
      check(dw > 0 && dh > 0, 'invalid destination ' + [name, dx, dy, dw, dh])
      const key = [name, x, y, w, h].join(':')
      if (!checked.has(key)) {
        sample.clearRect(0, 0, 64, 64)
        sample.drawImage(img, x, y, w, h, 0, 0, 64, 64)
        const pixels = sample.getImageData(0, 0, 64, 64).data
        let opaque = 0
        for (let i = 3; i < pixels.length; i += 4) if (pixels[i] > 40) opaque++
        check(opaque > 12, 'empty crop ' + key)
        checked.add(key)
      }
      if (/^(acts|fig|stances)/.test(name) && ctx.globalAlpha > .4) {
        const point = ctx.getTransform().transformPoint({ x: dx + dw / 2, y: dy + dh / 2 })
        if (point.x >= 0 && point.x < 400 && point.y >= 0 && point.y < 225) painted.add(name==='stances'?12+Math.floor((y+h/2)*4/img.height):+name.match(/\d+/)[0])
      }
      draw(img, ...args)
      draws++
    }
    for (const method of ['scale','translate','rotate','moveTo','lineTo','arc','ellipse','fillRect','roundRect','createRadialGradient','createLinearGradient','fillText','strokeText']) {
      const invoke = ctx[method].bind(ctx)
      ctx[method] = (...values) => {
        const text = method.endsWith('Text')
        check(!text || (typeof values[0] === 'string' && !values[0].includes('undefined')), 'invalid text')
        if (!values.slice(+text).every(v => Number.isFinite(v) || typeof v === 'boolean')) {
          throw Error(where + ' invalid ' + method + '(' + values + ')')
        }
        return invoke(...values)
      }
    }
    const input = (action, direction) => {
      const pressed = new Set([action, direction].filter(Boolean))
      return { held: pressed, pressed, released: new Set(), direction: {
        x: +pressed.has('right'), y: pressed.has('up') - pressed.has('down'),
      } }
    }
    const idle = input()
    for (const [i, hero] of characters.entries()) {
      const arena = i % arenas.length
      const roster = [hero, characters[(i + 1) % characters.length]]
      const players = roster.map((h, slot) => ({ fighter: h.id, slot, name: h.name, cpu: false, skin: '00', cpuLevel: 2 }))
      await preload(roster, arena)
      for (const [move, direction] of [['neutral-special'], ['side-special','right'], ['up-special','up'], ['down-special','down'], ['jab']]) {
        const game = createGame({ players, stage: arenas[arena].id, stocks: 2, items: false, itemFrequency: 'low' },
          { seed: 321, countdownFrames: 0 })
        startScene(arena, roster, false)
        const track = motionTrack(), poses = new Set(), phases = new Set()
        let lastIndex = null
        for (let t = 0; t < 64; t++) {
          where = [hero.id, move, t].join('/')
          const state = game.step([t === 0 ? input(move === 'jab' ? 'attack' : 'special', direction) : idle, idle])
          const f = state.fighters[0]
          render.events(state)
          advance(track, f, state, hero)
          const { key, dx, lift, flip, tilt, move: m } = track.pose
          check(Number.isInteger(key) && key >= 0 && key < 22 && [dx, lift, flip, tilt].every(Number.isFinite), 'invalid pose')
          if (m) {
            check(m.kind === move && [m.wind, m.active, m.settle].every(Number.isFinite), 'wrong move or timing')
            poses.add(key)
            phases.add(m.ramp ? 'windup' : m.done ? 'recovery' : 'active')
          }
          const idx = m?.idx ?? null
          if (t % 6 !== 0 && idx === lastIndex && !state.events.length) continue
          lastIndex = idx
          painted.clear()
          ctx.clearRect(0, 0, 1600, 900)
          render(ctx, state)
          check(painted.has(hero.pic), 'caster absent or offscreen')
          check(ctx.getImageData(200, 112, 1, 1).data[3] > 0, 'empty frame')
          frames++
        }
        check(poses.size >= 3 && phases.size === 3, 'incomplete animation ' + JSON.stringify([[...poses], [...phases]]))
        if (move === 'jab') normals++
        else spells++
      }
    }
    return { spells, normals, frames, draws, crops: checked.size }
  }, media)
  assert.deepEqual(errors, [])
  assert.equal(summary.spells, 72)
  assert.equal(summary.normals, 18)
  console.log(summary)
} finally {
  await browser.close()
}

