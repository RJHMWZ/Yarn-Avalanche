// Capture real gestures in the offline campaign build. The fixed clock is only used by this test.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { pathToFileURL } = require('node:url')
const { chromium } = require('playwright-core')
const { target } = require('./guide-test.cjs')
const sharp = require('sharp')
process.chdir(__dirname + '/..')
const out = 'temp/garden-effects/'
fs.mkdirSync(out, { recursive: true })
const record = process.argv.includes('--record')
const frames = []

async function test() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    const page = await browser.newPage({ offline: true, viewport: { width: 450, height: 800 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('requestfailed', (r) => errors.push(r.url().slice(0, 120)))
    const click = (x, y) => page.mouse.click(x * 0.6, y * 0.6)
    const press = async (x, y) => {
      await page.mouse.move(x * 0.6, y * 0.6)
      await page.mouse.down()
    }
    const advance = async (n) => page.evaluate((n) => step(n), n)
    const phase = () => page.evaluate(() => game.phase)
    async function start(id) {
      if (id === 1) await page.goto(pathToFileURL('release/Yarn-Avalanche-campaign.html').href)
      else {
        await page.evaluate(
          (id) =>
            localStorage.setItem(
              'YarnAvalanche.v1',
              JSON.stringify({
                guide: true,
                cleared: id - 1,
                rankScore: 3000 * (id - 1),
                sound: false,
                music: false,
              }),
            ),
          id,
        )
        await page.reload()
      }
      await page.waitForFunction(() => window.yarnMain?.game?.playReady)
      const playY = await page.evaluate(() => {
        window.game = yarnMain.game
        return game.journey.playY
      })
      await click(375, playY)
      await page.waitForFunction(() => game.phase === 'ready')
      const current = await page.evaluate(() => {
        Laya.timer.clear(game, game.tick)
        game.budget.sample = () => 2
        window.step = (n) => {
          for (let i = 0; i < n; i++) {
            game.acc = 1000 / 60 - Math.min(64, Laya.timer.delta)
            game.tick()
          }
        }
        return [game.level.id, !!game.debug]
      })
      assert.deepEqual(current, [id, false])
      console.log('Level', id)
    }
    async function snap(key, delay = 50) {
      if (!key && !record) return
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      )
      const shot = await page.screenshot(key ? { path: out + key + '.png' } : {})
      if (record) frames.push([shot, delay])
    }
    // Sample 60 Hz gameplay at 20 fps. Keep representative frames for visual review.
    async function clip(duration, shots = {}) {
      let last = 0
      for (let i = 3; i <= duration; i += 3) {
        if (!record && !shots[i] && i !== duration) continue
        await advance(i - last)
        last = i
        await snap(shots[i])
      }
    }
    async function ready() {
      for (let i = 0; i < 60 && (await phase()) !== 'ready'; i++) await advance(5)
      assert.equal(await phase(), 'ready')
    }
    async function drop(id, index, key) {
      const { from, toX, toY } = target(id, index)
      await press(from, 1117)
      for (let j = 1; j <= 7; j++) {
        const p = j / 7
        await page.mouse.move(0.6 * (from * (1 - p) + toX * p), 0.6 * (1117 * (1 - p) + toY * p))
        await advance(3)
        await snap(null)
      }
      assert(await page.evaluate(() => game.drag?.valid))
      await clip(15, { 12: key })
      await page.mouse.up()
    }
    async function activate(i, key) {
      const y = await page.evaluate(() => game.tools.badges[0].y)
      await press(85 + 145 * i, y)
      await clip(12, { 9: key })
      await page.mouse.up()
    }
    await start(1)
    await clip(66, { 39: 'guide' })
    await drop(1, 0, 'aim')
    await clip(129, { 24: 'needle', 36: 'unpick', 57: 'fall', 90: 'drop' })
    await ready()
    await drop(1, 1, 'full')
    await clip(87, { 42: 'perfect', 54: 'garden' })
    assert(await page.evaluate(() => game.fx.notice.text === 'Perfect!' && game.knit.total === 24))
    await start(4)
    await advance(60)
    const initial = await page.evaluate(() => [game.moves, game.board])
    await activate(3, 'bonus-aim')
    await clip(60, { 18: 'hearts', 33: 'hearts-end' })
    assert.equal(await page.evaluate(() => game.moves), initial[0] + 2)
    await drop(4, 0, 'mirror')
    await clip(108, { 30: 'nice', 42: 'winding' })
    await ready()
    await activate(2, 'undo-aim')
    await clip(51, { 18: 'undo', 27: 'return' })
    assert.deepEqual(await page.evaluate(() => [game.moves, game.board]), [initial[0] + 2, initial[1]])
    await activate(0, 'shuffle-aim')
    await clip(84, { 27: 'basket', 42: 'roll', 57: 'knit' })
    assert.equal(await phase(), 'ready')
    assert.deepEqual(await page.evaluate(() => game.board), initial[1])
    await activate(1, 'snip-aim')
    await press(375, 252 + 82 * 3 + 41)
    await clip(18, { 12: 'row' })
    await page.mouse.up()
    assert(await page.evaluate(() => game.unravel.snip))
    await clip(108, { 30: 'cut', 36: 'scissors', 45: 'split' })
    await ready()
    await activate(4, 'ball-aim')
    const cell = await page.evaluate(() => game.aimCell)
    assert(cell >= 0)
    await press(88 + (cell % 8) * 82, 252 + (cell >> 3) * 82 + 41)
    await clip(18, { 12: 'patch' })
    await page.mouse.up()
    assert.equal(await page.evaluate(() => game.unravel.round.center), cell)
    await clip(108, { 18: 'throw', 30: 'ball', 39: 'hoop', 48: 'pull' })
    await ready()
    assert.deepEqual(await page.evaluate(() => game.uses), [0, 0, 0, 0, 0])
    await start(11)
    await advance(70)
    await drop(11, 0, 'turn')
    await clip(156, { 27: 'good', 93: 'chain', 102: 'cascade' })
    await ready()
    assert.equal(await page.evaluate(() => game.fx.notice.chain), 2)
    assert.deepEqual(errors, [])
    console.log('Passed tutorial, full clear, five boosters and cascade')
  } finally {
    await browser.close()
  }
  if (record) {
    fs.mkdirSync('release/Garden', { recursive: true })
    const pixels = []
    for (const [frame] of frames) pixels.push(await sharp(frame).removeAlpha().raw().toBuffer())
    await sharp(Buffer.concat(pixels), {
      raw: { width: 450, height: 800 * frames.length, pageHeight: 800, channels: 3 },
    })
      .webp({ loop: 0, quality: 86, effort: 3, delay: frames.map((f) => f[1]) })
      .toFile('release/Garden/Garden-Effects.webp')
    console.log('Captured', frames.length, 'frames')
  }
}
test()
