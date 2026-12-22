process.chdir(require('path').resolve(__dirname, '..'))
const { chromium } = require('playwright-core'),
  fs = require('fs'),
  server = require('./preview.cjs')(0)
const prefix = 'temp/' + (process.argv[2] || 'current')
const { target } = require('./guide-test.cjs')
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 390, height: 844 } })
    p.on('pageerror', (e) => console.log(e.message))
    await p.goto('http://127.0.0.1:' + server.address().port)
    await p.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    const result = await p.evaluate(() => {
      const game = (window.game = scene.getComponent(Yarn.Main).game)
      window.metrics = {}
      const render = game.render
      game.render = function (...args) {
        const start = performance.now()
        render.apply(this, args)
        const ms = performance.now() - start
        const m = metrics[this.phase] || (metrics[this.phase] = { frames: 0, commands: 0, ms: 0, peak: 0 })
        const count = this.dynamic.reduce((a, n) => a + (n.graphics.cmds?.length || 0), 0)
        m.frames++
        m.commands += count
        m.ms += ms
        m.peak = Math.max(count, m.peak)
      }
      return {
        homeMs: performance.now(),
        resources: performance.getEntriesByType('resource').reduce((n, r) => n + r.encodedBodySize, 0),
      }
    })
    const wait = (s) => p.waitForFunction((s) => game.phase === s, s, { timeout: 15000 })
    const shot = (n) => p.screenshot({ path: prefix + '-' + n + '.png' })
    const click = async (x, y) => p.mouse.click(x * 0.52, y * 0.52)
    await p.evaluate(() => {
      const c = document.querySelector('#layaCanvas')
      window.parts = []
      const rec = (window.rec = new MediaRecorder(c.captureStream(30), {
        mimeType: 'video/webm;codecs=vp8',
        videoBitsPerSecond: 3200000,
      }))
      rec.ondataavailable = (e) => parts.push(e.data)
      rec.start()
    })
    await click(375, await p.evaluate(() => game.journey.playY + game.journey.node.y))
    await wait('ready')
    await p.waitForTimeout(360)
    await shot('ready')
    const [top, tray] = await p.evaluate(() => [
      game.frame.graphics.cmds[0].y + 40,
      game.hud.base.graphics.cmds[0].y + game.hud.base.graphics.cmds[0].height / 2,
    ])
    for (const [step, name] of ['preview', 'corner-preview'].entries()) {
      const { from, toX, toY } = target(1, step, top)
      await wait('ready')
      if (step === 1) {
        await p.waitForTimeout(600)
        await shot('after-fall')
      }
      await p.mouse.move(from * 0.52, tray * 0.52)
      await p.mouse.down()
      await p.mouse.move(toX * 0.52, toY * 0.52, { steps: 15 })
      await p.waitForTimeout(230)
      await shot(name)
      await p.mouse.up()
    }
    for (const [phase, ms] of [
      ['unravel', 465],
      ['flip', 160],
      ['knit', 1610],
      ['celebrate', 820],
      ['ranking', 2250],
    ]) {
      await wait(phase)
      await p.waitForFunction((t) => game.elapsed >= t, ms)
      await shot(phase)
    }
    await click(375, 1134 + (await p.evaluate(() => game.journey.node.y)))
    await wait('win')
    await p.waitForTimeout(940)
    await shot('win')
    result.metrics = await p.evaluate(() => metrics)
    fs.writeFileSync(prefix + '.json', JSON.stringify(result, null, 2))
    console.log(result)
    const data = await p.evaluate(
      () =>
        new Promise((ok) => {
          rec.onstop = () => {
            const f = new FileReader()
            f.onload = () => ok(f.result.split(',')[1])
            f.readAsDataURL(new Blob(parts))
          }
          rec.stop()
        }),
    )
    fs.writeFileSync(prefix + '.webm', Buffer.from(data, 'base64'))
  } finally {
    await browser.close()
  }
}
run().finally(() => server.close())
