// Use identical time steps, inputs and full effects on every pass. These are browser measurements.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
process.chdir(require('node:path').resolve(__dirname, '..'))
const server = require('./preview.cjs')(0)
const name = process.argv[2] || 'profile'
const { target } = require('./guide-test.cjs')
fs.mkdirSync('temp', { recursive: true })

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  const passes = []
  const errors = []
  try {
    for (let pass = 0; pass < 3; pass++) {
      const p = await browser.newPage({ viewport: { width: 450, height: 800 } })
      p.on('pageerror', (e) => errors.push(e.message))
      await p.addInitScript(() => {
        window.draws = 0
        for (const type of [WebGLRenderingContext, WebGL2RenderingContext])
          for (const key of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
            const fn = type.prototype[key]
            if (!fn) continue
            type.prototype[key] = function (...args) {
              window.draws++
              return fn.apply(this, args)
            }
          }
      })
      await p.goto('http://127.0.0.1:' + server.address().port)
      await p.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
      const startup = await p.evaluate((targets) => {
        const g = (window.game = scene.getComponent(Yarn.Main).game)
        Laya.timer.clear(g, g.tick)
        g.debug = null
        g.save.data.music = false
        g.budget.sample = () => 2
        // Count submissions during an update, including child layers and excluding
        // commands kept from a previous frame.
        const graphics = Object.getPrototypeOf(g.root.graphics)
        const add = graphics.addCmd
        window.commands = 0
        graphics.addCmd = function (cmd, index) {
          window.commands++
          return add.call(this, cmd, index)
        }
        window.step = () => {
          g.acc = 1000 / 60 - Math.min(64, Laya.timer.delta)
          g.tick()
        }
        window.openLevel = (id) => {
          g.restart(id)
          for (let n = 0; n < 100 && g.phase !== 'ready'; n++) step()
        }
        window.touch = (x, y) => ({
          stageX: g.root.x + x * g.root.scaleX,
          stageY: g.root.y + y * g.root.scaleY,
          touchId: 1,
        })
        window.hold = (id) => {
          const t = g.hud.base.graphics.cmds[0]
          const { from, toX, toY } = targets[id]
          g.down(touch(from, t.y + t.height / 2))
          const top = g.frame.graphics.cmds[0].y + 40
          window.aim = touch(toX, top + toY)
          g.move(aim)
          if (!g.drag?.valid) throw Error('Invalid drag on ' + id)
        }
        const images = performance
          .getEntriesByType('resource')
          .filter((r) => r.name.includes('resources/yarn/'))
        // The second load can finish before Playwright polls. Exclude the deferred batch.
        const nextBatch =
          g.playReady === undefined
            ? Infinity
            : Math.min(
                ...images
                  .filter((r) => /\/(toys\.png|strands\.png|fur\.jpg|stage\.png|revive\.png)$/.test(r.name))
                  .map((r) => r.startTime),
              )
        return {
          readyMs: Math.round(performance.now()),
          images: images.filter((r) => r.startTime < nextBatch).reduce((a, r) => a + r.encodedBodySize, 0),
        }
      }, { 1: target(1, 0, 0), 50: target(50, 0, 0) })
      await p.waitForFunction(() => game.playReady !== false)
      const metrics = { startup }
      for (const phase of ['idle', 'lesson', 'drag', 'clear']) {
        metrics[phase] = await p.evaluate(async (phase) => {
          const frame = () => new Promise(requestAnimationFrame)
          const id = { idle: 8, lesson: 3, drag: 50, clear: 1 }[phase]
          openLevel(id)
          if (phase === 'drag' || phase === 'clear') hold(id)
          for (let n = 0; n < 15; n++) step()
          if (phase === 'clear') {
            game.up(aim)
            for (let n = 0; n < 14; n++) step()
          }
          await frame()
          let last = await frame()
          const samples = []
          for (let i = 0; i < 60; i++) {
            window.commands = window.draws = 0
            const start = performance.now()
            step()
            const cpu = performance.now() - start
            const commands = window.commands
            const stamp = await frame()
            samples.push({ cpu, commands, draws: window.draws, ms: stamp - last })
            last = stamp
          }
          const mean = (k) => samples.reduce((s, v) => s + v[k], 0) / samples.length
          const q = (k, f) =>
            samples.map((v) => v[k]).sort((a, b) => a - b)[Math.ceil(samples.length * f) - 1]
          return {
            draws: mean('draws'),
            commands: mean('commands'),
            cpu: mean('cpu'),
            p50: q('ms', 0.5),
            p95: q('ms', 0.95),
          }
        }, phase)
        if (!pass) await p.screenshot({ path: 'temp/' + name + '-' + phase + '.png' })
      }
      console.table(metrics)
      passes.push(metrics)
      await p.close()
    }
    assert.deepEqual(errors, [])
    fs.writeFileSync('temp/' + name + '.json', JSON.stringify(passes, null, 2))
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
