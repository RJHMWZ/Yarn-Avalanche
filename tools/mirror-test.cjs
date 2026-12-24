const { chromium } = require('playwright-core')
const assert = require('node:assert/strict')
const { pathToFileURL } = require('node:url')
const fs = require('node:fs')
const sharp = require('sharp')
const { campaign, target } = require('./guide-test.cjs')
const root = __dirname + '/..'
fs.mkdirSync(root + '/temp', { recursive: true })

// A nested translation can leave only the arrow visible in WebGL. Check both
// miniatures on the tray in the rendered image, before and after swapping axes.
async function checkForecast(image, currentAxis) {
  const { data, info } = await sharp(image).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  const scale = info.width / 750
  const cy = Math.round((1117 + 196 * 0.4) * scale)
  for (const side of [-1, 1]) {
    const cx = Math.round((375 + side * 36) * scale)
    const vertical = (currentAxis === 'x') === (side === -1)
    let lit = 0
    for (let dy = -5; dy <= 5; dy++) {
      for (let dx = -5; dx <= 5; dx++) {
        const i = 3 * ((cy + dy) * info.width + cx + dx)
        const bright = side === -1 ? data[i + 1] > 205 && data[i + 2] > 205 : data[i] > 205 && data[i + 1] > 165
        if (bright) lit += (vertical ? Math.abs(dx) : Math.abs(dy)) <= 2 ? 1 : -1
      }
    }
    assert(lit > 5, 'Missing or incorrect ' + (side < 0 ? 'current' : 'next') + ' axis on tray')
  }
}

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
    // Expected copies and hit counts are independent of the in-game transformation code.
    // The two single-piece trays switch rules immediately, without locking input.
    for (const [level, mirror, echo, hits, total = hits] of [
      [1, 'x', [38, 37], 8],
      [2, 'y', [21, 13], 0],
      [3, 'diagonal', [7, 15, 23], 15],
      [4, 'x', [30, 29], 8],
      [6, 'y', [51, 43], 8],
      [7, 'diagonal', [5, 13, 21], 15],
      [9, 'anti', [52, 44], 15],
      [11, 'point', [47, 46, 45], 16, 24],
      [13, 'cross', [22, 41, 46, 21, 42, 45], 16],
      [15, 'saltire', [2, 61, 47, 10, 53, 46], 28],
      [17, 'pinwheel', [13, 46, 50, 21, 45, 42], 28],
      [21, 'twinX', [27, 26], 8],
      [23, 'twinY', [27, 19], 8],
      [25, 'twinX', [8, 15], 8],
      [27, 'diagonal', [50, 58, 43, 51], 8, 24],
      [31, 'x', [22, 21], 8],
      [40, 'point', [38, 37], 28],
    ]) {
      const stage = campaign[level - 1]
      const { from, toX, toY } = target(level)
      const gravity = stage.gravity === 'spin' ? 'up' : stage.gravity || 'down'
      await tap(await page.evaluate(() => yarnMain.game.debug.button.x), 78)
      await tap(143 + 116 * ((level - 1) % 5), 294 + 68 * Math.floor((level - 1) / 5))
      await tap(229, 991)
      await page.waitForFunction((id) => yarnMain.game.level.id === id && yarnMain.game.phase === 'ready', level)
      const before = await snapshot()
      assert.equal(before.weave.mirror, mirror)
      assert.equal(before.weave.nextMirror, stage.cycle?.[0])
      assert.equal(before.weave.direction, gravity)
      if (level <= 3) {
        const preview = await page.waitForFunction(() => yarnMain.game.tutorial.demonstration?.echoes)
        assert.deepEqual(await preview.jsonValue(), echo)
      } else {
        assert(await page.evaluate(() => {
          const g = yarnMain.game
          return !g.tutorial.scripted && !g.tutorial.target && !g.tutorial.demonstration && g.tools.node.visible
        }))
      }
      assert.deepEqual(await snapshot(), before)
      await page.screenshot({ path: root + '/temp/' + name + '-guide-' + level + '.png' })
      await touch('touchStart', from, 1117)
      await touch('touchMove', toX, toY)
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
      const shot = await page.screenshot({ path: root + '/temp/' + name + '-preview-' + level + '.png' })
      if (level === 31) await checkForecast(shot, 'x')
      await touch('touchEnd')
      if (level === 40) {
        await page.waitForFunction(() => yarnMain.game.phase === 'ready' && yarnMain.game.weave.deal === 1 && yarnMain.game.elapsed >= 570)
        assert.deepEqual(await page.evaluate(() => [yarnMain.game.gravityCue, yarnMain.game.weave.direction]), ['up', 'right'])
        await page.screenshot({ path: root + '/temp/' + name + '-turn-' + level + '.png' })
      }
      await page.waitForFunction(moves => yarnMain.game.phase === 'ready' && yarnMain.game.moves === moves - 1,
        before.moves)
      const after = await snapshot()
      const measure = await page.evaluate(() => window.measure)
      console.log(name, level, after.yarn, after.weave.direction, measure)
      assert.equal(after.yarn, total)
      assert.equal(after.moves, before.moves - 1)
      assert.equal(after.weave.deal, stage.hand.filter(Boolean).length === 1 ? 1 : 0)
      assert.equal(after.weave.mirror, stage.cycle?.[0] ?? mirror)
      if (level === 31) {
        const settled = await page.screenshot({ path: root + '/temp/' + name + '-settled-' + level + '.png' })
        await checkForecast(settled, 'y')
      }
      assert.equal(await page.evaluate(() => yarnMain.game.tutorial.scripted), !!stage.guide?.[1])
      assert(measure.stable > 0 && measure.landed > 0 && measure.shifted === 0)
      if (gravity !== 'down' && hits) {
        // The first tray settles using the old direction, even when the next tray rotates it.
        after.board.forEach((color, i, board) => {
          if (color < 0) return
          if (gravity === 'up' && i >= 8) assert(board[i - 8] >= 0)
          if (gravity === 'left' && i % 8 > 0) assert(board[i - 1] >= 0)
          if (gravity === 'right' && i % 8 < 7) assert(board[i + 1] >= 0)
        })
        assert.equal(after.weave.direction, level === 40 ? 'right' : gravity)
        await page.screenshot({ path: root + '/temp/' + name + '-settled-' + level + '.png' })
      }
      if (stage.guide?.[1]) continue // No tools until the last guided move.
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
