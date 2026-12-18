const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const root = __dirname + '/..'
fs.mkdirSync(root + '/temp', { recursive: true })

async function play(canvas) {
  const name = canvas ? 'canvas' : 'webgl'
  const browser = await chromium.launch({
    channel: 'chrome',
    args: [canvas ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  const errors = []
  try {
    const page = await browser.newPage({
      offline: true,
      viewport: { width: 450, height: 800 },
      hasTouch: true,
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 180))
    })
    await page.addInitScript(() => {
      window.DecompressionStream = undefined
    })
    await page.goto(pathToFileURL(root + '/release/Yarn-Avalanche.html').href)
    await page.waitForFunction(() => window.yarnMain?.game?.playReady)
    assert.equal(await page.locator('#yarnCanvas').count(), Number(canvas))
    const tap = (x, y) => page.touchscreen.tap(Math.round(x * 0.6), Math.round(y * 0.6))
    const client = await page.context().newCDPSession(page)
    const touch = (type, x, y) =>
      client.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: x ? [{ x: x * 0.6, y: y * 0.6, id: 1 }] : [],
      })
    for (const [level, y, echo, hits] of [
      [9, 5, [13, 21], 15],
      [11, 3, [52, 44], 22],
      [13, 2, [22, 41, 46, 21, 42, 45], 16],
    ]) {
      await tap(655, 78)
      await tap(143 + 116 * ((level - 1) % 5), 294 + 68 * Math.floor((level - 1) / 5))
      await tap(229, 991)
      await page.waitForFunction(
        () => yarnMain.game.phase === 'ready' && yarnMain.game.tutorial.demonstration,
      )
      assert.equal(await page.evaluate(() => yarnMain.game.level.id), level)
      await page.screenshot({ path: root + '/temp/' + name + '-guide-' + level + '.png' })
      await touch('touchStart', 145, 1117)
      await touch('touchMove', 211, 252 + 82 * (y + 0.5) + 104)
      await page.waitForFunction(() => yarnMain.game.drag?.valid)
      const preview = await page.evaluate(() => {
        const g = yarnMain.game,
          plan = g.drag.plan
        const fixed = new Set()
        g.board.forEach((v, i) => {
          if (v >= 0) fixed.add(i)
        })
        window.measure = { stable: 0, shifted: 0, landed: 0 }
        const graphics = g.dynamic[0].graphics,
          draw = graphics.drawTexture
        graphics.drawTexture = function (tex, x, y, w, h, ...args) {
          // Inspect the 112px yarn sprites, excluding the animated glints and shadows.
          if (g.phase === 'place' && tex.width === 112 && tex.height === 112) {
            const col = Math.round((x + w / 2 - 88) / 82),
              row = Math.round((y + h / 2 - 293) / 82)
            if (fixed.has(col + row * 8)) {
              if (
                Math.abs(w - 82 * 1.025) > 0.001 ||
                Math.abs(h - 82 * 1.025) > 0.001 ||
                Math.abs(x + w / 2 - 88 - col * 82) > 0.001 ||
                Math.abs(y + h / 2 - 293 - row * 82) > 1
              )
                measure.shifted++
              else measure.stable++
            } else if (Math.abs(h - 82 * 1.025) > 0.1) measure.landed++
          }
          return draw.call(this, tex, x, y, w, h, ...args)
        }
        return [plan.echoes, plan.hit.cells.length, g.moves]
      })
      assert.deepEqual(preview.slice(0, 2), [echo, hits])
      await page.waitForTimeout(250)
      await page.screenshot({ path: root + '/temp/' + name + '-preview-' + level + '.png' })
      await touch('touchEnd')
      await page.waitForFunction(() => yarnMain.game.phase === 'ready' && !yarnMain.game.tutorial.scripted)
      const after = await page.evaluate(() => [yarnMain.game.knit.total, yarnMain.game.moves, window.measure])
      console.log(name, level, after)
      assert(after[0] >= hits && after[1] === preview[2] - 1)
      assert(after[2].stable > 0 && after[2].landed > 0 && after[2].shifted === 0)
      await tap(375, 1272)
      await page.waitForFunction(() => yarnMain.game.phase === 'ready' && yarnMain.game.uses[2] === 98)
      assert.deepEqual(await page.evaluate(() => [yarnMain.game.knit.total, yarnMain.game.moves]), [
        0,
        preview[2],
      ])
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
play(false).then(() => play(true))
