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
    const snapshot = () => page.evaluate(() => {
      const { board, hand, weave, moves, knit } = yarnMain.game
      return { board, hand, weave, moves, yarn: knit.total }
    })
    // Drag to the centre of each opening in board units, independently of the guide target.
    for (const [level, slot, cx, cy, echo, hits, gravity = 'down'] of [
      [5, 1, 2, 4, [30, 29, 38, 37], 16],
      [9, 1, 4, 2, [51, 52, 43, 44], 16],
      [12, 0, 2, 5.5, [13, 21], 15],
      [15, 0, 2, 3.5, [52, 44], 15],
      [18, 0, 2, 2.5, [22, 41, 46, 21, 42, 45], 16],
      [21, 1, 4, 4.5, [], 8, 'up'],
      [25, 1, 3.5, 4, [], 8, 'left'],
      [30, 1, 4.5, 4, [], 8, 'right'],
      [40, 1, 4, 4.5, [], 8, 'up'],
    ]) {
      await tap(655, 78)
      await tap(143 + 116 * ((level - 1) % 5), 294 + 68 * Math.floor((level - 1) / 5))
      await tap(229, 991)
      await page.waitForFunction((id) => yarnMain.game.level.id === id && yarnMain.game.phase === 'ready', level)
      const before = await snapshot()
      assert.equal(before.weave.direction, gravity)
      await page.waitForFunction(() => yarnMain.game.tutorial.demonstration)
      if (gravity !== 'down') {
        await page.waitForFunction(() => yarnMain.game.tutorial.time >= 2320)
        await page.screenshot({ path: root + '/temp/' + name + '-fall-' + level + '.png' })
        if (level === 40) await page.waitForFunction(() => yarnMain.game.tutorial.time >= 3200)
      }
      assert.deepEqual(await snapshot(), before)
      await page.screenshot({ path: root + '/temp/' + name + '-guide-' + level + '.png' })
      await touch('touchStart', 145 + 230 * slot, 1117)
      await touch('touchMove', 47 + 82 * cx, 252 + 82 * cy + 104)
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
        return [plan.echoes, plan.hit.cells.length, plan.weave.direction]
      })
      assert.deepEqual(preview, [echo, hits, gravity])
      await page.waitForTimeout(250)
      await page.screenshot({ path: root + '/temp/' + name + '-preview-' + level + '.png' })
      await touch('touchEnd')
      await page.waitForFunction(() => yarnMain.game.phase === 'ready' && !yarnMain.game.tutorial.scripted)
      const after = await snapshot()
      const measure = await page.evaluate(() => window.measure)
      console.log(name, level, after.yarn, after.weave.direction, measure)
      assert(after.yarn >= hits && after.moves === before.moves - 1)
      assert(measure.stable > 0 && measure.landed > 0 && measure.shifted === 0)
      if (gravity !== 'down') {
        assert.equal(after.yarn, 16)
        // The first tray settles using the old direction, even when the next tray rotates it.
        after.board.forEach((color, i, board) => {
          if (color < 0) return
          if (gravity === 'up' && i >= 8) assert(board[i - 8] >= 0)
          if (gravity === 'left' && i % 8 > 0) assert(board[i - 1] >= 0)
          if (gravity === 'right' && i % 8 < 7) assert(board[i + 1] >= 0)
        })
        assert.equal(after.weave.direction, level === 40 ? 'right' : gravity)
        assert.equal(after.weave.deal, level === 40 ? 1 : 0)
        await page.screenshot({ path: root + '/temp/' + name + '-settled-' + level + '.png' })
      }
      await tap(375, 1272)
      await page.waitForFunction(() => yarnMain.game.phase === 'ready' && yarnMain.game.uses[2] === 98)
      assert.deepEqual(await snapshot(), before)
      assert.equal(await page.evaluate(() => yarnMain.game.tutorial.scripted), false)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
}
play(false).then(() => play(true))
