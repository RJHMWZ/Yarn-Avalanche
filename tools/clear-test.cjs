const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const { target } = require('./guide-test.cjs')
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
    for (const [id, step, hits, total] of [
      [1, 0, 8, 8],
      [1, 1, 16, 24],
      [7, 0, 15, 15],
      [13, 0, 16, 16],
      [17, 0, 28, 28],
      [11, 0, 16, 24],
    ]) {
      const { from, toX, toY } = target(id, step)
      const finish = id === 1 && step === 1
      const name = finish ? '1-corners' : String(id)
      if (!finish) {
        await click(await p.evaluate(() => game.debug.button.x), 78)
        await click(143 + 116 * ((id - 1) % 5), 294 + 68 * Math.floor((id - 1) / 5))
        await click(229, 991)
        await p.waitForFunction((id) => game.phase === 'ready' && game.level.id === id, id)
      }
      const moves = await p.evaluate(() => game.moves)
      await snap(name + '-ready')
      await p.mouse.move(from * 0.6, 1117 * 0.6)
      await p.mouse.down()
      await p.mouse.move(toX * 0.6, toY * 0.6, { steps: 6 })
      await p.waitForFunction(() => game.drag?.valid)
      await p.waitForTimeout(130)
      const cells = await p.evaluate(() => game.drag.plan.hit.cells.length)
      assert.equal(cells, hits)
      if (id === 1) {
        const lines = await p.evaluate(() => [game.drag.hit.rows, game.drag.hit.cols, game.drag.clearsBoard])
        assert.deepEqual(lines, finish ? [[6, 7], [], true] : [[4], [], false])
      }
      const preview = await snap(name + '-preview')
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
        const end = id === 7 ? 72 : id === 1 && !finish ? 135 : 114
        for (const frame of record ? Array.from({ length: end / 3 }, (_, j) => 3 * (j + 1)) : samples) {
          await p.evaluate(
            (n) => {
              for (let i = 0; i < n; i++) step()
            },
            low ? Math.ceil(frame / 2) - Math.ceil(last / 2) : frame - last,
          )
          last = frame
          const shot = await snap(name + '-' + frame)
          if (record) frames.push([shot, frame === end ? 350 : 50])
          if (id === 1 && frame === 45)
            assert.equal(await p.evaluate(() => game.fx.notice.text === 'Perfect!'), finish)
          if (id === 1 && !finish && frame === 54) {
            const [direction, scale] = await p.evaluate(() => [game.drop.focus, game.world.scaleX])
            assert.equal(direction, 'down')
            assert(reduced ? scale === 1 : scale > 1)
          }
        }
        await p.evaluate(() => Laya.timer.frameLoop(1, game, game.tick))
      } else {
        await p.waitForFunction(() => game.phase === 'unravel')
        await p.waitForTimeout(id === 1 ? 500 : 190)
        await snap(name + '-impact')
      }
      await p.waitForFunction(
        (finish) => (finish ? game.phase === 'ranking' : game.phase === 'ready' && game.knit.total > 0),
        finish,
      )
      const state = await p.evaluate(() => [game.moves, game.knit.total, game.world.scaleX])
      console.log(name, state)
      assert.deepEqual(state, [moves - 1, total, 1])
      if (finish) {
        assert(await p.evaluate(() => game.board.every(c => c < 0)))
        await snap('ranking')
        await p.reload()
        await connect()
      }
      if (id === 11) assert.equal(await p.evaluate(() => game.fx.notice.chain), 2)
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
