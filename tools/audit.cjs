const fs = require('node:fs'),
  assert = require('node:assert/strict')
const { chromium } = require('playwright-core')
const { target } = require('./guide-test.cjs')
process.chdir(require('node:path').resolve(__dirname, '..'))
fs.mkdirSync('temp', { recursive: true })
const server = require('./preview.cjs')(0)
async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ viewport: { width: 450, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    await page.addInitScript(() => {
      window.calls = 0
      window.samples = []
      window.latency = []
      for (const type of [WebGLRenderingContext, WebGL2RenderingContext])
        for (const name of ['drawArrays', 'drawElements', 'drawArraysInstanced', 'drawElementsInstanced']) {
          const original = type.prototype[name]
          if (!original) continue
          type.prototype[name] = function (...args) {
            window.calls++
            return original.apply(this, args)
          }
        }
      let last = performance.now()
      function frame(t) {
        if (window.game) window.samples.push([game.phase, t - last, window.calls])
        window.calls = 0
        last = t
        requestAnimationFrame(frame)
      }
      requestAnimationFrame(frame)
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    await page.evaluate(() => {
      window.game = scene.getComponent(Yarn.Main).game
      const original = game.render
      game.render = function (...args) {
        original.apply(this, args)
        if (this.drag && window.pick != null) {
          window.latency.push(performance.now() - window.pick)
          window.pick = null
        }
      }
      addEventListener('mousedown', () => (window.pick = performance.now()), true)
    })
    const click = (x, y) => page.mouse.click(0.6 * x, 0.6 * y)
    await click(375, 1040)
    await page.waitForFunction(() => game.phase === 'ready')
    for (let i = 0; i < 5; i++) {
      // Keep five pickup samples, ending with both successful drags.
      if (i === 4) await page.waitForFunction(() => game.phase === 'ready' && game.knit.total === 8)
      const { from, toX, toY } = target(1, i === 4 ? 1 : 0)
      await page.mouse.move(from * 0.6, 670)
      await page.mouse.down()
      await page.waitForTimeout(120)
      if (i >= 3) await page.mouse.move(toX * 0.6, toY * 0.6, { steps: 5 })
      await page.mouse.up()
      await page.waitForFunction(() => !game.drag)
    }
    await page.waitForFunction(() => game.phase === 'ranking', null, { timeout: 18000 })
    const result = await page.evaluate(() => ({ samples, latency }))
    const audio = await page.evaluate(
      async (names) => {
        const ctx = new AudioContext(),
          output = []
        for (const name of names) {
          const buf = await ctx.decodeAudioData(await (await fetch('resources/audio/' + name)).arrayBuffer())
          let peak = 0,
            energy = 0
          const a = buf.getChannelData(0)
          for (const v of a) {
            peak = Math.max(peak, Math.abs(v))
            energy += v * v
          }
          output.push({ name, seconds: buf.duration, peak, rms: Math.sqrt(energy / a.length) })
        }
        await ctx.close()
        return output
      },
      fs.readdirSync('assets/resources/audio').filter((n) => n.endsWith('.mp3')),
    )
    assert(audio.every((a) => a.seconds > 0 && a.rms > 0))
    assert.equal(result.latency.length, 5)
    assert.deepEqual(errors, [])
    fs.writeFileSync('temp/runtime.json', JSON.stringify({ ...result, audio }))
    console.log(result.latency, audio.length)
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
