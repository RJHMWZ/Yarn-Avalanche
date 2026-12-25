const assert = require('node:assert/strict'),
  { chromium } = require('playwright-core'),
  start = require('./preview.cjs')
const { campaign, target } = require('./guide-test.cjs')
require('fs').mkdirSync(__dirname + '/../temp', { recursive: true })
const server = start(0),
  errors = [],
  audio = new Set()
async function run() {
  const browser = await chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--enable-unsafe-swiftshader', '--autoplay-policy=no-user-gesture-required'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    page.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.url())
      if (r.url().endsWith('.mp3')) audio.add(r.url().split('/').pop())
    })
    await page.goto('http://127.0.0.1:' + server.address().port)
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    await page.evaluate(() => { window.game = window.scene.getComponent(Yarn.Main).game })
    const capture=process.argv.includes('--video')
    if(capture)await page.evaluate(()=>{
      window.chunks=[]
      const rec=window.recording=new MediaRecorder(document.querySelector('#layaCanvas').captureStream(30),{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:2400000})
      rec.ondataavailable=e=>chunks.push(e.data)
      rec.start()
    })
    const state = () =>
      page.evaluate(() => [game.phase, game.score, game.knit.total, game.hand.filter(Boolean).length])
    const wait = (phase) => page.waitForFunction((p) => game.phase === p, phase, { timeout: 20000 })
    const snap = (n) => page.screenshot({ path: __dirname + '/../temp/' + n + '.png' })
    async function coord(x, y) {
      return page.evaluate(
        ([x, y]) => {
          const g = game.root,
            s = Laya.stage
          return [
            ((g.x + x * g.scaleX) * innerWidth) / s.width,
            ((g.y + y * g.scaleY) * innerHeight) / s.height,
          ]
        },
        [x, y],
      )
    }
    let ty, by, hy
    async function layout() {
      ;[ty, by, hy] = await page.evaluate(() => [
        game.hud.base.graphics.cmds[0].y + game.hud.base.graphics.cmds[0].height / 2,
        game.frame.graphics.cmds[0].y + 40,
        game.hud.pauseY,
      ])
    }
    const click = async (x, y) => page.mouse.click(...(await coord(x, y)))
    const drop = async (slot, x, y, w, h, release = true) => {
      await page.mouse.move(...(await coord(145 + 230 * slot, ty)))
      await page.mouse.down()
      await page.mouse.move(...(await coord(47 + (x + w / 2) * 82, by + (y + h / 2) * 82 + 104)), {
        steps: 4,
      })
      assert.equal((await state())[0], 'drag')
      if (release) await page.mouse.up()
    }
    const sampleDrop = (level, step = 0, release = true) => {
      const { slot, x, y, w, h } = target(level, step)
      return drop(slot, x, y, w, h, release)
    }
    const restart = async () => {
      await click(80, hy)
      assert(await page.evaluate(() => game.paused))
      await click(270, 990 + (await page.evaluate(() => game.hud.panel.y)))
      await wait('ready')
      assert.deepEqual(await state(), ['ready', 0, 0, 3])
    }
    const checkHomeRanking = async (name) => {
      const progress = () => page.evaluate(() => {
        const { best, rankScore, cleared, dailyClears, guide, lastWin } = game.save.data
        return { best, rankScore, cleared, dailyClears, guide, lastWin, level: game.level.id, score: game.score }
      })
      const before = await progress()
      const [mid, playY] = await page.evaluate(() => [game.journey.node.y, game.journey.playY])
      await click(...(await page.evaluate(() => [game.journey.rankX, game.journey.node.y + game.journey.shortcutY])))
      await wait('ranking')
      await page.waitForFunction(() => game.elapsed >= 700)
      assert.deepEqual(await page.evaluate(() => [
        game.ranking.fromHome, game.ranking.before, game.ranking.player.lastScore,
      ]), [true, before.lastWin?.before ?? before.rankScore, before.rankScore])
      assert.deepEqual(await progress(), before)
      await snap(name)
      // The Play button underneath the leaderboard must not receive the tap.
      await click(375, playY + mid)
      assert.equal((await state())[0], 'ranking')
      await click(375, 1184 + mid)
      await wait('home')
      assert(await page.evaluate(() => !game.pendingLevel && !game.pendingPanel && !game.paused && !game.debug.opened))
      assert.deepEqual(await progress(), before)
    }
    await wait('home')
    const mid = await page.evaluate(() => game.journey.node.y)
    await click(...(await page.evaluate(() => [game.debug.button.x, game.debug.button.y])))
    assert.equal(await page.evaluate(() => game.paused), false)
    assert(await page.evaluate(() => game.debug.opened))
    await click(620, 226 + mid)
    assert(await page.evaluate(() => !game.debug.opened && game.save.data.cleared === 0))
    await checkHomeRanking('home-ranking')
    await click(669, mid + await page.evaluate(() => game.journey.barY))
    assert(await page.evaluate(() => game.paused && game.phase === 'home' && !game.pendingLevel))
    await page.waitForFunction(() => game.hud.panelAge === 570)
    await snap('settings')
    await click(488, 639 + mid)
    assert.equal(await page.evaluate(() => game.save.data.music), false)
    await page.waitForFunction(() => game.hud.switches[0].age === 250)
    assert(await page.evaluate(() => game.hud.switches[0].knob.x < 0 && game.hud.switches[0].state.text === 'Off'))
    await click(488, 639 + mid)
    await click(375, 860 + mid)
    assert(await page.evaluate(() => !game.paused && game.phase === 'home' && !game.pendingLevel))
    await snap('home-layout')
    await click(56, 1180 + mid)
    assert.equal((await state())[0], 'home')
    await click(81, mid + await page.evaluate(() => game.journey.barY))
    await click(565, 610 + mid)
    await page.waitForFunction(() => game.profile?.loaded)
    assert.equal((await state())[0], 'home')
    assert(await page.evaluate(() => game.profile.tab === 2))
    await click(651, 172 + mid)
    assert(await page.evaluate(() => !game.profile))
    await click(651, 172 + mid)
    assert(await page.evaluate(() => !game.hud.picker))
    await click(375, mid + await page.evaluate(() => game.journey.playY))
    await wait('intro')
    await snap('preview')
    await wait('ready')
    await layout()
    await page.waitForTimeout(750)
    await snap('tall')
    assert.deepEqual(await page.evaluate(() => [game.level.goal, game.moves, game.save.data.guide]), [24, 2, false])
    await sampleDrop(1, 0, false)
    const previewLines = () => page.evaluate(() => [
      game.drag.hit.rows, game.drag.hit.cols, game.drag.hit.cells.length, game.drag.clearsBoard,
    ])
    assert.deepEqual(await previewLines(), [[4], [], 8, false])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [38, 37])
    await page.waitForTimeout(285)
    await snap('row-preview')
    await page.mouse.up()
    await wait('unravel')
    await page.waitForTimeout(360)
    await snap('yarn-flight')
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 8, 1])
    const betweenMoves = () => page.evaluate(() => [game.moves, game.knit.total, game.save.data.guide, game.board, game.hand])
    const settled = await betweenMoves()
    assert.deepEqual(settled.slice(0, 3), [1, 8, false])
    await page.waitForFunction(() => game.tutorial.time > 0 && game.tutorial.target?.slot === 2, null, { timeout: 1000 })
    const landing = [-1, -1, 3, 1, 1, 3, -1, -1]
    assert.deepEqual(settled[3], [...Array(48).fill(-1), ...landing, ...landing])
    await snap('corner-gaps')
    // A miss or cancelled drag must leave the two bottom corners open for a retry.
    await drop(2, 3, 0, 2, 2)
    await wait('ready')
    assert.deepEqual(await betweenMoves(), settled)
    assert.equal(await page.evaluate(() => game.tutorial.target.slot), 2)
    await page.waitForFunction(() => game.tutorial.time > 350)
    await snap('corner-retry')
    // Filling the opposite corner produces the same clear and must also snap.
    await drop(2, 0, 6, 2, 2, false)
    assert.deepEqual(await previewLines(), [[6, 7], [], 16, true])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [55, 54, 63, 62])
    await page.evaluate(() => game.up({ touchId: game.drag.id, nativeEvent: { type: 'touchcancel' } }))
    await page.mouse.up()
    await wait('ready')
    assert.deepEqual(await betweenMoves(), settled)
    await sampleDrop(1, 1, false)
    assert.deepEqual(await previewLines(), [[6, 7], [], 16, true])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [49, 48, 57, 56])
    await snap('corner-preview')
    await page.mouse.up()
    await wait('flip')
    assert(audio.has('CheerPerfect.mp3'))
    assert(await page.evaluate(() => game.spools.every((s) => s.full)))
    assert(await page.evaluate(() => game.board.every(c => c < 0)))
    assert.deepEqual(await page.evaluate(() => [game.moves, game.knit.total]), [0, 24])
    await wait('knit')
    await page.waitForTimeout(1590)
    await snap('first-sew')
    await wait('ranking')
    assert.equal(await page.evaluate(() => game.save.data.guide), true)
    const podiumScores = () => page.evaluate(() => game.ranking.podium.map(p => p.score.text))
    const expected = ['189,665', '189,331', '188,996']
    assert.deepEqual(await podiumScores(), expected)
    await page.waitForFunction(() => game.ranking.podium[1].glaze.visible)
    await page.waitForFunction(() => game.ranking.podium[0].glaze.visible)
    await page.waitForFunction(() => game.ranking.podium[2].glaze.visible)
    await page.waitForFunction(() => game.elapsed > 3100)
    assert.deepEqual(await podiumScores(), expected)
    assert(await page.evaluate(() => game.phase === 'ranking' && game.ranking.start - game.ranking.end === 56 &&
      game.score === 3000 && game.save.data.rankScore === game.score && game.journey.mode === 'ranking'))
    await snap('ranking')
    await page.waitForFunction(() => !game.ranking.banner.sheen.visible)
    await page.waitForFunction(() => game.ranking.banner.sheen.visible && game.ranking.banner.sheen.x < -40)
    await page.waitForFunction(() => game.ranking.banner.sheen.visible && game.ranking.banner.sheen.x > 40)
    assert(await page.evaluate(() => game.ranking.banner.node.scaleX === 1 && game.ranking.banner.count === 56))
    await click(375, 948 + mid)
    assert.equal((await state())[0], 'ranking')
    await click(375, 1134 + mid)
    await wait('win')
    await page.waitForTimeout(500)
    await click(375, 948 + mid)
    await wait('ready')
    await page.waitForFunction(() => game.tutorial.demonstration?.weave.mirror === 'y')
    assert.equal(await page.evaluate(() => game.weave.direction), 'right')
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    await snap('lesson2a')
    await sampleDrop(2, 0, false)
    assert.deepEqual(await previewLines(), [[], [], 0, false])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [21, 13])
    const floating = await page.evaluate(() => game.drag.plan.board)
    await page.mouse.up()
    await wait('ready')
    assert.deepEqual(await page.evaluate(() => game.board), floating)
    await sampleDrop(2, 1, false)
    assert.deepEqual(await previewLines(), [[], [5], 8, false])
    await page.mouse.up()
    await wait('ready')
    assert.equal((await state())[2], 8)
    assert.deepEqual(await page.evaluate(() => game.board.flatMap((c, i) => c < 0 ? [] : [i])),
      [14, 15, 22, 23, 30, 31, 38, 39, 46, 47, 54, 55])
    await page.waitForTimeout(570)
    await snap('lesson2b')
    await drop(2, 2, 2, 2, 1)
    await wait('ready')
    assert.equal((await state())[2], 8)
    await sampleDrop(2, 2, false)
    assert.deepEqual(await previewLines(), [[], [6, 7], 16, true])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [6, 7])
    await page.mouse.up()
    await wait('ranking')
    await page.waitForTimeout(550)
    assert(await page.evaluate(() => game.ranking.before > 0 && game.save.data.rankScore === game.ranking.before + game.score))
    await click(671, 141 + mid)
    assert.equal((await state())[0], 'ranking')
    await click(375, 1134 + mid)
    await wait('win')
    assert.equal((await state())[2], 24)
    await page.waitForTimeout(500)
    await click(375, 948 + mid)
    await wait('ready')
    await snap('lesson3')
    assert.deepEqual(await page.evaluate(() => [game.weave.mirror, game.weave.direction]), ['diagonal', 'up'])
    await sampleDrop(3, 0, false)
    assert.deepEqual(await previewLines(), [[7], [7], 15, false])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [7, 15, 23])
    await page.mouse.up()
    await wait('ready')
    assert.deepEqual(await page.evaluate(() => game.board.flatMap((c, i) => c < 0 ? [] : [i])),
      [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12, 13, 14])
    // Check the later diagonal puzzle with buffered input in free play.
    await page.evaluate(() => game.restart(7))
    await wait('ready')
    const total = await page.evaluate(() => game.save.data.rankScore)
    assert.equal(total, 6000)
    assert.equal(await page.evaluate(() => game.hud.score.text), '6,000')
    // Release the next piece during a cascade. It should land once, on the settled board.
    await sampleDrop(7, 0, false)
    assert.deepEqual(await previewLines(), [[5], [5], 15, false])
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), [5, 13, 21])
    await page.mouse.up()
    await wait('unravel')
    await page.mouse.move(...(await coord(145, ty)))
    await page.mouse.down()
    await page.mouse.move(...(await coord(129, by + 227)), { steps: 3 })
    assert(await page.evaluate(() => game.drag?.valid && game.flights.length > 0))
    await page.waitForTimeout(480)
    await snap('drag-in-flight')
    await page.mouse.up()
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 15, 1])
    await click(375, await page.evaluate(() => game.tools.badges[0].y))
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 15, 2])
    assert.deepEqual(await page.evaluate(() => [game.hud.score.text, game.save.data.rankScore]), ['6,000', 6000])
    await snap('banked-score')
    assert(
      await page.evaluate(
        () => game.spools.every((s) => !s.pending) && game.spools.reduce((n, s) => n + s.wraps, 0) === 15,
      ),
    )
    await restart()
    assert.deepEqual(await page.evaluate(() => [game.hud.score.text, game.save.data.rankScore]), ['6,000', 6000])
    const cdp = await page.context().newCDPSession(page)
    const touch = async (type, positions) =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: positions.map(([x, y], id) => ({ x, y, id })),
      })
    const diagonal = target(7, 0, by)
    const p = await coord(diagonal.from, ty),
      q = await coord(diagonal.toX, diagonal.toY)
    await touch('touchStart', [p])
    await touch('touchMove', [q])
    await touch('touchStart', [q, await coord(145, ty)])
    await touch('touchCancel', [])
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    await touch('touchStart', [p])
    await touch('touchMove', [q])
    await page.waitForTimeout(200)
    await snap('touch')
    await touch('touchEnd', [])
    await wait('ready')
    await page.waitForFunction(() => !game.flights.length)
    assert.equal(await page.evaluate(() => game.spools.reduce((n, s) => n + s.wraps, 0)), 15)
    await snap('collected')
    assert.deepEqual(await state(), ['ready', 0, 15, 2])
    assert.deepEqual(
      await page.evaluate(() => [
        game.world.scaleX,
        game.world.scaleY,
        game.world.x - game.world.pivotX,
        game.world.y - game.world.pivotY,
      ]),
      [1, 1, 0, 0],
    )
    console.log('touch cancel, multi touch, diagonal clear', await state())
    await page.waitForTimeout(100)
    for (const size of [
      [375, 667],
      [360, 740],
      [768, 1024],
      [450, 800],
    ]) {
      await page.setViewportSize({ width: size[0], height: size[1] })
      await page.waitForTimeout(340)
      await layout()
      await snap('size' + size[0])
      const [x, y] = await coord(726, (await page.evaluate(() => game.tools.badges[0].y)) + 54)
      assert(x <= size[0] + 1 && y <= size[1] + 1 && ty - by >= 846)
    }
    await drop(0, 1, 0, 2, 3, false)
    await page.evaluate(() => Laya.stage.event(Laya.Event.BLUR))
    await page.mouse.up()
    await wait('ready')
    await drop(0, 2, 4, 2, 3)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 15, 2])
    await drop(0, 0, 0, 2, 3)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 15, 1])
    assert.deepEqual(
      await page.evaluate(() => [0, 8, 16, 17, 1, 2, 10].map((cell) => game.board[cell])),
      Array(7).fill(campaign[6].colors[0]),
    )
    await drop(2, 3, 0, 3, 2)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 15, 3])
    console.log('resize, blur, invalid, floating L and T, new hand OK')
    await click(80, hy)
    const pausedAt = await page.evaluate(() => game.elapsed)
    await page.waitForFunction(() => game.hud.panelAge === 570)
    assert.equal(await page.evaluate(() => game.elapsed), pausedAt)
    await snap('paused')
    await click(488, 580)
    await click(488, 455)
    await click(488, 670)
    await click(375, 780)
    assert.deepEqual(await page.evaluate(() => [game.save.data.shake, game.save.data.music, game.save.data.effects]), [false, false, false])
    await restart()
    const toolbar = await page.evaluate(() => game.tools.badges[0].y)
    const initialMoves = await page.evaluate(() => game.moves)
    assert.equal(initialMoves, await page.evaluate(() => game.level.moves))
    // Free play allows a booster before the very first placement.
    await click(520, toolbar)
    assert.equal(await page.evaluate(() => game.moves), initialMoves + 2)
    await wait('ready')
    await sampleDrop(7)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.moves), initialMoves - 1 + 2)
    await page.waitForFunction(() => game.hud.counter.text === 'Moves ' + game.moves)
    await click(375, toolbar)
    await wait('tool')
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    assert.equal(await page.evaluate(() => game.moves), initialMoves + 2)
    assert(await page.evaluate(() => game.spools.every((s) => !s.wraps)))
    const oldShapes = await page.evaluate(() => game.hand.map(p => p.shape))
    const oldBoard = await page.evaluate(() => game.board)
    await click(85, toolbar)
    await wait('tool')
    await click(85, toolbar)
    await page.waitForTimeout(360)
    await snap('shuffle')
    await wait('ready')
    assert.deepEqual(await page.evaluate(() => game.board), oldBoard)
    assert(await page.evaluate(old => game.hand.some(p => !old.includes(p.shape)), oldShapes))
    await click(230, toolbar)
    await page.mouse.move(...(await coord(375, by + 3 * 82 + 41)))
    await page.mouse.down()
    await page.mouse.move(...(await coord(375, by + 5 * 82 + 41)))
    await page.waitForTimeout(210)
    await snap('row-preview')
    await page.mouse.up()
    await wait('unravel')
    assert(await page.evaluate(() => game.unravel.snip))
    await page.waitForTimeout(580)
    await snap('scissors')
    await wait('ready')
    assert.deepEqual(await page.evaluate(() => game.uses), [98, 98, 98, 98, 99])
    assert.equal(await page.evaluate(() => game.knit.total), 5)
    const best = await page.evaluate(() => game.save.data.best)
    assert.equal(best, 3000)
    await restart()
    // Undo restores the original layout but must not lock tools again.
    await sampleDrop(7)
    await wait('ready')
    await click(375, toolbar)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.tutorial.scripted), false)
    await click(665, toolbar)
    await click(665, toolbar)
    assert.equal(await page.evaluate(() => game.selectedTool), -1)
    await click(665, toolbar)
    await click(375, ty)
    assert.equal(await page.evaluate(() => game.uses[4]), 99)
    await click(665, toolbar)
    await page.mouse.move(...(await coord(170, by + 287)))
    await page.mouse.down()
    await page.mouse.move(...(await coord(416, by + 369)), { steps: 5 })
    await snap('ball-aim')
    await page.mouse.up()
    await wait('unravel')
    assert.equal(await page.evaluate(() => game.unravel.round.center), 36)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.uses[4]), 98)
    assert.equal(await page.evaluate(() => game.moves), initialMoves)
    assert.equal(await page.evaluate(() => game.knit.total), 8)
    console.log('All five boosters OK')
    await restart()
    // Place the last single in a checkerboard. The remaining square has no valid move.
    await page.evaluate(() => {
      game.tutorial.dismiss()
      game.board = game.board.map((_, i) => (((i % 8) + (i >> 3)) % 2 ? -1 : i % 6))
      game.hand = [{ shape: 'one', color: 4 }, null, { shape: 'box', color: 1 }]
    })
    await drop(0, 1, 0, 1, 1)
    await wait('over')
    await page.waitForTimeout(660)
    await snap('over')
    assert(!audio.has('Defeat.mp3'))
    assert.deepEqual(await state(), ['over', 0, 0, 1])
    const blockedBoard = await page.evaluate(() => game.board)
    await click(375, 948)
    await wait('revive')
    await click(375, 948)
    await wait('ready')
    assert(!audio.has('Revive.mp3'))
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    assert.deepEqual(await page.evaluate(() => game.board), blockedBoard)
    assert(await page.evaluate(() => game.hand.every(p => p.shape === 'one')))
    await drop(2, 3, 0, 1, 1)
    await wait('ready')
    assert.deepEqual(await state(), ['ready', 0, 0, 2])
    await restart()
    await restart()
    await sampleDrop(7)
    await wait('unravel')
    await restart()
    assert.deepEqual(
      await page.evaluate(() => [
        game.save.data.best,
        game.save.data.guide,
        game.save.data.music,
        game.save.data.shake,
        game.fx.pool.some((p) => p.life > 0),
      ]),
      [best, true, false, false, false],
    )
    console.log('game over, settings, repeated restart including during clear OK')
    await click(80, hy)
    await click(488, 580)
    await click(488, 455)
    await click(375, 780)
    // Eight stitches remain. The last move must trigger weaving before checking for loss.
    await page.evaluate(() => {
      game.tutorial.dismiss()
      game.board = game.board.map((_, i) => (i >= 56 && i !== 63 ? i % 6 : -1))
      game.hand = [{ shape: 'one', color: 3 }, null, { shape: 'box', color: 1 }]
      game.knit.total = game.knit.shown = game.level.goal - 8
      game.spools.forEach((s, i) => (s.wraps = s.capacity - (i < 2 ? 2 : 1)))
      game.moves = 1
    })
    await drop(0, 7, 7, 1, 1)
    await wait('unravel')
    await page.waitForTimeout(290)
    await snap('clear')
    await wait('flip')
    assert(await page.evaluate(() => game.spools.every((s) => s.full)))
    await snap('full')
    await wait('knit')
    await page.waitForTimeout(1450)
    await snap('sew')
    await wait('celebrate')
    assert(await page.evaluate(() => game.spools.every((s) => !s.wraps && !s.thickness)))
    await click(80, hy)
    await click(488, 580)
    await click(488, 455)
    await click(375, 780)
    await page.waitForTimeout(310)
    await snap('complete')
    await wait('ranking')
    await page.waitForTimeout(625)
    await click(375, 1134)
    await wait('win')
    await page.waitForTimeout(1170)
    await snap('win')
    assert.deepEqual(await state(), ['win', 3000, campaign[6].goal, 1])
    assert.deepEqual(
      await page.evaluate(() => [game.save.data.cleared, game.moves, game.board.every((v) => v < 0)]),
      [7, 0, true],
    )
    await click(375, 948)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.level.id), 8)
    await snap('bunny')
    const level8Moves = await page.evaluate(() => game.level.moves)
    assert.deepEqual(await page.evaluate(() => [game.moves, ...game.uses]), [level8Moves, 99, 99, 99, 99, 99])
    await click(520, toolbar)
    await page.waitForFunction((n) => game.hud.counter.text === 'Moves ' + n, level8Moves + 2, { timeout: 3000 })
    assert.deepEqual(await page.evaluate(() => [game.moves, game.uses[3]]), [level8Moves + 2, 98])
    await click(80, hy)
    await click(488, 580)
    await click(488, 455)
    await click(375, 780)
    await page.evaluate(() => {
      game.moves = 1
      game.board.fill(-1)
    })
    await drop(0, 3, 0, 1, 2)
    await wait('over')
    await page.waitForTimeout(750)
    await snap('outofmoves')
    assert(audio.has('Defeat.mp3'))
    await click(375, 948)
    await wait('revive')
    await page.waitForTimeout(800)
    await snap('revive-heart')
    await wait('ready')
    assert(audio.has('Revive.mp3'))
    assert.equal(await page.evaluate(() => game.moves), 5)
    assert.deepEqual(await state(), ['ready', 0, 0, 2])
    assert.deepEqual(await page.evaluate(() => [game.hud.score.text, game.save.data.rankScore]), ['9,000', 9000])
    await page.evaluate(() => (game.moves = 1))
    await drop(1, 0, 0, 1, 1)
    await wait('over')
    await page.waitForTimeout(650)
    await click(375, 1064)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.level.id), 8)
    assert.deepEqual(await state(), ['ready', 0, 0, 3])
    await click(80, hy)
    await click(488, 580)
    await click(488, 455)
    await click(487, 990)
    await wait('home')
    await click(55, 1150)
    assert.equal((await state())[0], 'home')
    await snap('continue-home')
    await checkHomeRanking('continue-ranking')
    await click(375, 1040)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.level.id), 8)
    // The green monster awards two moves here, and stays dim after the last use.
    await page.evaluate(() => { game.uses[3] = 1 })
    const movesBefore = await page.evaluate(() => game.moves)
    await click(520, await page.evaluate(() => game.tools.badges[3].y))
    await page.waitForFunction(() => game.hud.counter.text === 'Moves ' + game.moves)
    assert.deepEqual(await page.evaluate(() => [
      game.moves, game.uses[3], game.tools.values[3].text, game.tools.faces[3].alpha < 0.5,
    ]), [movesBefore + 2, 0, '0', true])
    await snap('moves2')
    if(capture){
      const data=await page.evaluate(()=>new Promise(resolve=>{
        recording.onstop=()=>{const file=new FileReader();file.onload=()=>resolve(file.result.split(',')[1]);file.readAsDataURL(new Blob(chunks))}
        recording.stop()
      }))
      require('fs').writeFileSync(__dirname+'/../temp/flow.webm',Buffer.from(data,'base64'))
    }
    await page.reload()
    await page.waitForFunction(() => window.scene?.getComponent(Yarn.Main)?.game)
    assert.deepEqual(
      await page.evaluate(() => {
        const d = scene.getComponent(Yarn.Main).game.save.data
        return [d.best, d.guide, d.music, d.shake, d.cleared, d.rankScore]
      }),
      [best, true, false, false, 7, total + 3000],
    )
    console.log('last move clear, win, continue, reload OK', Array.from(audio))
    assert(audio.has('Unravel.mp3') && audio.has('Knit.mp3'))
    assert(audio.has('Winding.mp3') && audio.has('Victory.mp3'))
    assert(!audio.has('CheerCombo.mp3'))
    // Half turns are playable immediately, including an alternative move and Undo.
    await page.evaluate(() => {
      window.game = scene.getComponent(Yarn.Main).game
      game.save.data.music = game.save.data.effects = true
      game.restart(11)
    })
    await wait('ready')
    await layout()
    const boardState = () => page.evaluate(() => [
      game.hud.levelText.text, game.weave.direction, game.moves, game.save.data.rankScore, game.knit.total,
      game.board, game.hand,
    ])
    const opening = await boardState()
    assert.deepEqual(opening.slice(0, 2), ['Level 11', 'down'])
    assert(await page.evaluate(() => game.weave.mirror === 'point' &&
      !game.tutorial.scripted && !game.tutorial.target && game.tools.node.alpha === 1))
    await drop(0, 4, 0, 3, 1)
    await wait('ready')
    assert(await page.evaluate(() => game.history.length === 1 && game.moves === game.level.moves - 1))
    await click(375, await page.evaluate(() => game.tools.badges[0].y))
    await wait('ready')
    assert.deepEqual(await boardState(), opening)
    await sampleDrop(11)
    await wait('ready')
    assert.equal(await page.evaluate(() => game.streak), 2)
    assert(audio.has('CheerGreat.mp3'))
    assert.equal(await page.evaluate(() => game.fx.notice.text), 'Great!')
    await snap('combo')
    assert(await page.evaluate(() => !game.tutorial.scripted && !game.tutorial.target && game.tools.node.alpha === 1))
    const after = await boardState()
    assert.deepEqual(after.slice(0, 5), ['Level 11', 'down', opening[2] - 1, 9000, 24])
    await click(375, await page.evaluate(() => game.tools.badges[0].y))
    await wait('ready')
    assert.deepEqual(await boardState(), opening)
    assert(await page.evaluate(() => !game.tutorial.scripted && game.uses[2] === 97))
    await sampleDrop(11)
    await wait('ready')
    assert.deepEqual(await boardState(), after)
    await page.evaluate(() => {
      game.save.data.reduced = true
      game.restart(31)
    })
    await wait('ready')
    await layout()
    assert.deepEqual((await boardState()).slice(0, 2), ['Level 31', 'down'])
    assert(await page.evaluate(() => !game.tutorial.scripted && !game.tutorial.demonstration))
    const cycle = () => page.evaluate(() => [game.weave.mirror, game.weave.nextMirror, game.weave.deal])
    assert.deepEqual(await cycle(), ['x', 'y', 0])
    const demo = [22, 21]
    await sampleDrop(31, 0, false)
    await page.evaluate(() => game.up({touchId:game.drag.id, nativeEvent:{type:'touchcancel'}}))
    await page.mouse.up()
    assert(await page.evaluate(() => !game.tutorial.scripted && game.moves === game.level.moves && game.phase === 'ready'))
    await sampleDrop(31, 0, false)
    assert.deepEqual(await page.evaluate(() => game.drag.plan.echoes), demo)
    await page.mouse.up()
    await wait('ready')
    assert((await boardState())[4] >= 8)
    assert.deepEqual(await cycle(), ['y', 'x', 1])
    await click(375, await page.evaluate(() => game.tools.badges[0].y))
    await wait('ready')
    assert.deepEqual(await cycle(), ['x', 'y', 0])
    // Sample the same 44-place climb as a real second win, including the fast path.
    for (const reduced of [false, true]) {
      const trace = await page.evaluate(reduced => {
        game.save.data.reduced = reduced
        game.save.data.rankScore = 3000
        game.restart(2)
        game.result(true)
        const r = game.ranking
        return [0, 500, 980, 1200, 1560, 1900, 2110, 2350, 4000].map(t => {
          r.draw(t)
          return [r.banner.count, r.player.lastPlace, r.player.lastScore, r.player.node.y,
            r.wake.graphics.cmds.length, r.banner.node.scaleX]
        })
      }, reduced)
      for (const [i, [count, rank, score, y, effects]] of trace.entries()) {
        assert.equal(count, 944 - rank)
        if (i) assert(count >= trace[i - 1][0])
        if (reduced || i >= 6) assert.deepEqual([count, rank, score], [44, 900, 6000])
        if (reduced) assert.deepEqual([y, effects], [trace[0][3], 0])
      }
      if (!reduced) {
        assert(trace[0][3] > trace[3][3] && trace[3][3] > trace[6][3])
        assert(trace[3][4] > 0 && trace[7][5] > 1 && trace[8][5] === 1)
      }
    }
    await page.evaluate(() => { game.save.data.reduced = false })
    // Tie each podium score exactly, then verify promotion and defending first place.
    for (const [before, expected, jumps] of [
      [185996, 3, true], [186331, 2, true], [186665, 1, true],
      [188996, 1, true], [189350, 1, true], [190777, 1, false],
    ]) {
      const result = await page.evaluate((before) => {
        game.save.data.rankScore = before
        game.restart(1)
        game.result(true)
        const r = game.ranking
        r.draw(1800)
        const jumping = r.jumper.visible
        r.draw(3700)
        const winners = r.podium.map((entry) => entry.name.text)
        return [jumping, r.end, winners.indexOf(game.save.data.profile.name) + 1, r.player.node.visible,
          r.jumper.visible, game.save.data.rankScore, r.banner.count === r.start - r.end]
      }, before)
      assert.deepEqual(result, [jumps, expected, expected, false, false, before + 3000, true])
    }
  } finally {
    console.log('errors', errors)
    await browser.close()
  }
  assert.equal(errors.length, 0)
}
run().finally(() => server.close())
