// Check both offline renderers and the actual TT bundle with the browser preview adapter.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const assert = require('node:assert/strict')
const sharp = require('sharp')
const { target } = require('./guide-test.cjs')
process.chdir(__dirname + '/..')
fs.mkdirSync('temp', { recursive: true })
const dir = 'release/bytedancegame-optimized'
async function test(mode) {
  const tt = mode === 'tt'
  if (tt) {
    assert.equal(JSON.parse(fs.readFileSync(dir + '/game.json')).deviceOrientation, 'portrait')
    process.env.YARN_TT_PACKAGE = dir
  }
  const server = tt ? require('./preview.cjs')(0) : null
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [mode === 'canvas' ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 1024, height: 600 }, offline: !tt, hasTouch: true })
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 200))
    })
    await p.goto(
      tt ? 'http://127.0.0.1:' + server.address().port : pathToFileURL('release/Yarn-Avalanche.html').href,
    )
    await p.waitForFunction(() => (window.yarnMain || window.scene?.getComponent(Yarn.Main))?.game?.playReady)
    await p.evaluate(() => { window.game = (window.yarnMain || window.scene.getComponent(Yarn.Main)).game })
    assert.equal(await p.locator('#yarnCanvas').count(), Number(mode === 'canvas'))
    const coord = (x, y) =>
      p.evaluate(
        ([x, y]) => {
          const r = game.root
          const stage = window.Laya?.stage || game.host
          return [
            ((r.x + x * r.scaleX) * innerWidth) / stage.width,
            ((r.y + y * r.scaleY) * innerHeight) / stage.height,
          ]
        },
        [x, y],
      )
    const tap = async (x, y) => p.touchscreen.tap(...(await coord(x, y)))
    const snap = async (name) => {
      const { width: w, height: h } = p.viewportSize()
      const bytes = await p.screenshot({ path: 'temp/portrait-' + mode + '-' + name + '.png' })
      const pixels = await sharp(bytes).removeAlpha().raw().toBuffer()
      const margin = Math.max(0, (w - (h * 750) / 1334) / 2)
      let outside = 0
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          if (x >= margin - 1 && x <= w - margin + 1) continue
          const i = (y * w + x) * 3
          if (pixels[i] + pixels[i + 1] + pixels[i + 2] > 5) outside++
        }
      assert.equal(outside, 0, mode + ' ' + name + ' has pixels in margins')
      const [x, y] = await coord(0, 0)
      const [right, bottom] = await coord(750, 1334)
      assert(
        Math.abs(x - margin) < 1 && Math.abs(right - w + margin) < 1 && y >= -1 && bottom <= h + 1,
        JSON.stringify({ mode, name, x, y, right, bottom }),
      )
      if (margin > 1) assert(Math.abs(bottom - h) < 1)
      for (const col of [Math.ceil(margin) + 5, w - Math.ceil(margin) - 6]) {
        const i = (Math.floor(h / 2) * w + col) * 3
        assert(pixels[i] + pixels[i + 1] + pixels[i + 2] > 12)
      }
    }
    const resize = async (width, height) => {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(420)
    }
    await snap('home')
    await tap(await p.evaluate(() => game.debug.button.x), 83)
    await p.waitForFunction(() => game.debug.opened)
    await p.touchscreen.tap(35, 300)
    assert(await p.evaluate(() => game.debug.opened))
    await snap('panel')
    await tap(620, 226)
    await tap(375, 1040)
    await p.waitForFunction(() => game.phase === 'ready')
    await snap('board')
    const client = await p.context().newCDPSession(p)
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 53, bottom: 34 } })
    await resize(390, 844)
    await snap('phone')
    const mid = await p.evaluate(() => game.journey.node.y)
    assert((await coord(0, 0))[1] >= 52.9)
    assert((await coord(750, 1334 + 2 * mid))[1] <= 810.1)
    await tap(140, await p.evaluate(() => game.hud.pauseY))
    assert(await p.evaluate(() => game.paused))
    await tap(119, mid + 501)
    assert.deepEqual(await p.evaluate(() => [game.save.data.effects, game.save.data.music]), [false, true])
    await tap(375, mid + 990)
    assert(await p.evaluate(() => game.paused && game.phase === 'ready'))
    await tap(375, mid + 837)
    assert(await p.evaluate(() => !game.paused))
    await client.send('Emulation.setSafeAreaInsetsOverride', { insets: {} })
    await resize(844, 390)
    await snap('landscape')
    await tap(80, 78)
    await p.waitForFunction(() => game.paused)
    await snap('pause')
    await tap(375, 780)
    const touch = async (type, x, y) => {
      const [px, py] = await coord(x, y)
      await client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: type === 'touchEnd' ? [] : [{ x: px, y: py, id: 1 }],
      })
    }
    const first = target(1), second = target(1, 1)
    await touch('touchStart', first.from, 1117)
    await touch('touchMove', first.toX, first.toY)
    await p.waitForFunction(() => game.drag?.valid)
    await touch('touchEnd', first.toX, first.toY)
    await p.waitForFunction(() => game.phase === 'unravel')
    await p.waitForTimeout(470)
    await snap('row')
    await p.waitForFunction(() => game.phase === 'ready')
    assert.deepEqual(await p.evaluate(() => [game.moves, game.knit.total, game.save.data.guide]), [1, 8, false])
    await touch('touchStart', second.from, 1117)
    await touch('touchMove', second.toX, second.toY)
    await p.waitForFunction(() => game.drag?.valid)
    await snap('corner')
    await touch('touchEnd', second.toX, second.toY)
    await p.waitForFunction(() => game.phase === 'ranking')
    await snap('ranking')
    assert.deepEqual(await p.evaluate(() => [game.moves, game.knit.total, game.save.data.guide]), [0, 24, true])
    assert.deepEqual(errors, [])
    console.log(mode, 'passed')
  } finally {
    await browser.close()
    server?.close()
  }
}
test('webgl')
  .then(() => test('canvas'))
  .then(() => test('tt'))
