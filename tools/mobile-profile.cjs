// Fixed inputs, full quality and identical animation times on both offline renderers.
// Usage: node tools/mobile-profile.cjs NAME [build.html] [webgl|canvas] [passes]
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { target } = require('./guide-test.cjs')
const [name = 'mobile', file = 'release/Yarn-Avalanche-campaign.html', mode = 'webgl', runs = '3'] =
  process.argv.slice(2)
process.chdir(path.join(__dirname, '..'))
fs.mkdirSync('temp', { recursive: true })
const url = pathToFileURL(file).href + (mode === 'canvas' ? '#canvas' : '')
assert(['webgl', 'canvas'].includes(mode) && Number.isInteger(+runs) && +runs > 0)
const rate = 6

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const passes = []
  try {
    for (let pass = 0; pass < Number(runs); pass++) {
      const page = await browser.newPage({
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        hasTouch: true,
        isMobile: true,
        offline: true,
      })
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      const cdp = await page.context().newCDPSession(page)
      await cdp.send('Emulation.setCPUThrottlingRate', { rate })
      await page.addInitScript(() => {
        const raf = window.requestAnimationFrame.bind(window)
        window.frame = () => new Promise(raf)
        window.commands = window.renderMs = window.draws = window.uploaded = 0
        window.requestAnimationFrame = (fn) =>
          raf((t) => {
            const start = performance.now()
            fn(t)
            window.renderMs += performance.now() - start
          })
        for (const type of [WebGLRenderingContext, WebGL2RenderingContext, CanvasRenderingContext2D]) {
          const methods =
            type === CanvasRenderingContext2D
              ? ['drawImage']
              : [
                  'drawElements',
                  'drawArrays',
                  'drawElementsInstanced',
                  'drawArraysInstanced',
                  'bufferSubData',
                ]
          for (const key of methods) {
            const fn = type.prototype[key]
            if (!fn) continue
            type.prototype[key] = function (...args) {
              if (key === 'bufferSubData') {
                const bytes = args[2].BYTES_PER_ELEMENT || 1
                window.uploaded += args[4] ? args[4] * bytes : args[2].byteLength - (args[3] || 0) * bytes
              } else window.draws++
              return fn.apply(this, args)
            }
          }
        }
      })
      await page.goto(url)
      await page.waitForFunction(() => window.yarnMain?.game?.playReady)
      assert.equal(await page.locator('#yarnCanvas').count(), Number(mode === 'canvas'))
      await page.evaluate(
        (targets) => {
          const g = (window.game = yarnMain.game)
          const graphics = Object.getPrototypeOf(g.root.graphics)
          const methods = graphics.addCmd ? ['addCmd'] : Object.keys(graphics)
          for (const key of methods) {
            const original = graphics[key]
            graphics[key] = function (...args) {
              window.commands++
              return original.apply(this, args)
            }
          }
          g.save.data.music = false
          g.save.data.quality = 2
          g.budget.sample = () => 2
          // Only the test driver advances the game. The real engine submits each frame.
          g.hidden = true
          Object.defineProperty(g, 'acc', { get: () => 1000 / 60, set: () => {} })
          window.step = () => {
            g.hidden = false
            g.tick()
            g.hidden = true
          }
          const touch = (x, y) => ({
            stageX: g.root.x + g.root.scaleX * x,
            stageY: g.root.y + g.root.scaleY * y,
            touchId: 1,
          })
          window.prepare = (phase) => {
            let seed = 1943
            Math.random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
            if (phase === 'home') {
              g.restart(1, true)
              // Measure the settled menu. Canvas invalidates on the actual timer's
              // return value, even for transitions that only change transforms.
              for (let i = 0; i < 30; i++) step()
              g.hidden = false
              return
            }
            const id = { idle: 8, lesson: 3, drag: 50, clear: 17, knit: 1 }[phase]
            g.restart(id)
            for (let i = 0; i < 100 && g.phase !== 'ready'; i++) step()
            const mid = g.journey.node.y
            if (phase === 'drag' || phase === 'clear') {
              const t = targets[id]
              g.hidden = false
              g.down(touch(t.from, 1117 + 1.5 * mid))
              window.aim = touch(t.toX, t.toY + 0.78 * mid)
              g.move(aim)
              if (!g.drag?.valid) throw Error('Missed drag')
            }
            if (phase === 'knit') {
              g.enter('knit')
              for (const spool of g.spools) spool.beginUnwind()
            }
            for (let i = 0; i < 21; i++) step()
            if (phase === 'clear') {
              g.hidden = false
              g.up(aim)
              for (let i = 0; i < 14; i++) step()
            }
          }
        },
        { 17: target(17), 50: target(50) },
      )
      const data = {}
      for (const phase of ['home', 'idle', 'lesson', 'drag', 'clear', 'knit']) {
        data[phase] = await page.evaluate(async (phase) => {
          prepare(phase)
          await frame()
          let last = await frame()
          const rows = []
          for (let n = 0; n < 48; n++) {
            window.commands = window.draws = window.uploaded = window.renderMs = 0
            const start = performance.now()
            if (phase !== 'home') step()
            const logic = performance.now() - start
            const cmds = window.commands
            const stamp = await frame()
            rows.push({ logic, cmds, work: logic + renderMs, draws, uploaded, interval: stamp - last })
            last = stamp
          }
          const avg = (key) => rows.reduce((s, r) => s + r[key], 0) / rows.length
          const q = (key, f) => rows.map((r) => r[key]).sort((a, b) => a - b)[Math.ceil(rows.length * f) - 1]
          if (phase === 'home') {
            game.hidden = true
            if (game.journey.age < 1000 || !game.journey.node.visible || !game.journey.score.text)
              throw Error('Home did not finish its entrance')
          }
          return {
            cmds: avg('cmds'),
            draws: avg('draws'),
            kb: avg('uploaded') / 1024,
            logic: avg('logic'),
            mean: avg('work'),
            p50: q('work', 0.5),
            p95: q('work', 0.95),
            interval50: q('interval', 0.5),
            interval95: q('interval', 0.95),
            end: game.phase,
          }
        }, phase)
        const expected = {
          home: 'home',
          idle: 'ready',
          lesson: 'ready',
          drag: 'drag',
          clear: 'drop',
          knit: 'knit',
        }
        assert.equal(data[phase].end, expected[phase])
        if (phase !== 'home') assert(data[phase].cmds > 0 && data[phase].draws > 0, phase)
        if (!pass) {
          const capture = (key) =>
            page.screenshot({ path: 'temp/' + name + '-' + key + '.png', scale: 'css' })
          await capture(phase)
          // A separate snapshot at peak strand density, outside the timed loop.
          if (phase === 'clear') {
            await page.evaluate(async () => {
              prepare('clear')
              for (let i = 0; i < 17; i++) step()
              await frame()
              await frame()
            })
            await capture('burst')
          }
        }
      }
      assert.deepEqual(errors, [])
      passes.push(data)
      await page.close()
    }
    fs.writeFileSync('temp/' + name + '.json', JSON.stringify(passes, null, 2))
    for (const k of Object.keys(passes[0])) {
      const rows = passes.map((p) => p[k])
      const med = (key) =>
        rows
          .map((r) => r[key])
          .sort((a, b) => a - b)
          [Math.floor(rows.length / 2)].toFixed(2)
      console.log(
        k,
        rows[0].end,
        'cmds',
        med('cmds'),
        'draws',
        med('draws'),
        'upload KB',
        med('kb'),
        'logic ms',
        med('logic'),
        'work avg/p50/p95',
        med('mean'),
        med('p50'),
        med('p95'),
        'frame p50/p95',
        med('interval50'),
        med('interval95'),
      )
    }
  } finally {
    await browser.close()
  }
}
run()
