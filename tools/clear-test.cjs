const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
process.chdir(__dirname + '/..')
const prefix = process.argv[2] || 'vfx'
const canvas = process.argv.includes('--canvas')
const reduced = process.argv.includes('--reduced')
const low = process.argv.includes('--low')
const record = process.argv.includes('--record')
const frames = []
fs.mkdirSync('temp', { recursive: true })
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage({
      offline: true,
      viewport: { width: 450, height: 800 },
      reducedMotion: reduced ? 'reduce' : 'no-preference',
    })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 140))
    })
    await p.goto(pathToFileURL('release/Yarn-Avalanche.html').href)
    async function connect() {
      await p.waitForFunction(() => window.yarnMain?.game?.playReady)
      const motion = await p.evaluate((low) => {
        const g = (window.game = yarnMain.game)
        g.budget.sample = () => (low ? 0 : 2)
        return g.save.data.reduced
      }, low)
      assert.equal(motion, reduced)
    }
    await connect()
    assert.equal(await p.locator('#yarnCanvas').count(), Number(canvas))
    const click = (x, y) => p.mouse.click(x * 0.6, y * 0.6)
    const snap = async (name) => {
      await p.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      )
      return p.screenshot({ path: 'temp/' + prefix + '-' + name + '.png' })
    }
    for (const [id, x, y] of [
      [1, 375, 684],
      [9, 211, 807],
      [13, 211, 561],
    ]) {
      await click(655, 78)
      await click(143 + 116 * ((id - 1) % 5), 294 + 68 * Math.floor((id - 1) / 5))
      await click(229, 991)
      await p.waitForFunction((id) => game.phase === 'ready' && game.level.id === id, id)
      const moves = await p.evaluate(() => game.moves)
      await snap(id + '-ready')
      await p.mouse.move((id === 1 ? 375 : 145) * 0.6, 1117 * 0.6)
      await p.mouse.down()
      await p.mouse.move(x * 0.6, y * 0.6, { steps: 6 })
      await p.waitForFunction(() => game.drag?.valid)
      await p.waitForTimeout(130)
      const cells = await p.evaluate(() => game.drag.plan.hit.cells.length)
      assert.equal(cells, id === 1 ? 64 : id === 9 ? 15 : 16)
      const preview = await snap(id + '-preview')
      if (record) frames.push([preview, 350])
      if (!canvas)
        await p.evaluate(() => {
          Laya.timer.clear(game, game.tick)
          window.step = () => {
            game.acc = 1000 / (game.save.data.quality === 0 ? 30 : 60) - Math.min(64, Laya.timer.delta)
            game.tick()
          }
        })
      await p.mouse.up()
      if (!canvas) {
        let last = 0
        const samples =
          id === 1 ? [14, 22, 29, 36, 45, 54, 65, 80, 102] : [19, 25, 31, 40, 53, 70, 82, 95, 108]
        const end = id === 1 ? 114 : id === 9 ? 72 : 114
        for (const frame of record ? Array.from({ length: end / 3 }, (_, j) => 3 * (j + 1)) : samples) {
          await p.evaluate(
            (n) => {
              for (let i = 0; i < n; i++) step()
            },
            low ? Math.ceil(frame / 2) - Math.ceil(last / 2) : frame - last,
          )
          last = frame
          const shot = await snap(id + '-' + frame)
          if (record) frames.push([shot, frame === end ? 350 : 50])
          if (id === 1 && frame === 45) {
            assert.equal(await p.evaluate(() => game.fx.notice.text), 'Perfect!')
            assert.equal(await p.evaluate(() => game.world.scaleX === 1), reduced)
          }
        }
        await p.evaluate(() => Laya.timer.frameLoop(1, game, game.tick))
      } else {
        await p.waitForFunction(() => game.phase === 'unravel')
        await p.waitForTimeout(id === 1 ? 500 : 190)
        await snap(id + '-impact')
      }
      await p.waitForFunction(
        (id) => (id === 1 ? game.phase === 'ranking' : game.phase === 'ready' && game.knit.total > 0),
        id,
      )
      const state = await p.evaluate(() => [game.moves, game.knit.total, game.world.scaleX])
      console.log(id, state)
      assert.deepEqual(state, [moves - 1, id === 13 ? 24 : cells, 1])
      if (id === 1) {
        await snap('ranking')
        await p.reload()
        await connect()
      }
      if (id === 13) assert.equal(await p.evaluate(() => game.fx.notice.chain), 2)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
  if (record) {
    const sharp = require('sharp')
    const pixels = []
    for (const [shot] of frames) pixels.push(await sharp(shot).removeAlpha().raw().toBuffer())
    await sharp(Buffer.concat(pixels), {
      raw: { width: 450, height: 800 * frames.length, channels: 3, pageHeight: 800 },
    })
      .webp({ loop: 0, quality: 85, effort: 3, delay: frames.map((f) => f[1]) })
      .toFile('release/Yarn-Avalanche-preview.webp')
  }
}
run()
