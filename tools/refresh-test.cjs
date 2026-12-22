// Replay mobile refresh timestamps through the real HTML game loops. This
// checks scheduling, independent of the time the test machine takes to paint.
const { chromium } = require('playwright-core')
const { pathToFileURL } = require('node:url')
const path = require('node:path')
const assert = require('node:assert/strict')
const url = pathToFileURL(path.resolve(__dirname, '../release/Yarn-Avalanche-campaign.html')).href

async function run() {
  const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader'] })
  try {
    for (const mode of ['webgl', 'canvas']) {
      const page = await browser.newPage({
        isMobile: true,
        hasTouch: true,
        viewport: { width: 390, height: 844 },
        deviceScaleFactor: 3,
        offline: true,
      })
      await page.addInitScript(() => {
        const raf = requestAnimationFrame.bind(window)
        let queue = []
        window.lockClock = false
        window.requestAnimationFrame = (fn) => (window.lockClock ? queue.push(fn) : raf(fn))
        window.deliver = (t) => {
          const pending = queue
          queue = []
          for (const fn of pending) fn(t)
        }
        window.nextFrame = () => new Promise(raf)
      })
      await page.goto(url + (mode === 'canvas' ? '#canvas' : ''))
      await page.waitForFunction(() => window.yarnMain?.game?.playReady)
      assert.equal(await page.locator('#yarnCanvas').count(), Number(mode === 'canvas'))
      const results = await page.evaluate(async () => {
        const g = yarnMain.game
        g.save.data.music = false
        g.budget.sample = () => 2
        window.lockClock = true
        await nextFrame()
        let t = await nextFrame()
        const rows = []
        for (const hz of [60, 90, 120]) {
          g.restart(1, true)
          // Align with the existing loop before sampling two full seconds.
          for (let i = 0; i < hz; i++) deliver((t += 1000 / hz))
          const start = g.now
          let updates = 0
          for (let i = 0; i < hz * 2; i++) {
            const then = g.now
            deliver((t += 1000 / hz))
            if (g.now !== then) updates++
          }
          rows.push({ hz, updates, elapsed: g.now - start })
        }
        return rows
      })
      for (const { hz, updates, elapsed } of results) {
        console.log(mode, hz, 'Hz', updates / 2, 'updates/sec', elapsed.toFixed(1), 'ms')
        assert(Math.abs(updates - 120) <= 1)
        assert(Math.abs(elapsed - 2000) < 25)
      }
      await page.close()
    }
  } finally {
    await browser.close()
  }
}
run()
