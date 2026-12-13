const { chromium } = require('@playwright/test'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  try {
    const url = process.env.TABLE_URL || 'http://127.0.0.1:3183/drop-questions/'
    const pages = await Promise.all(
      [1366, 360].map((width) =>
        b.newPage({ viewport: { width, height: 820 } }),
      ),
    )
    const [a, g] = pages,
      errors = []
    for (const p of pages) {
      p.setDefaultTimeout(11000)
      p.on('pageerror', (e) => errors.push(e.message))
    }
    const join = async (p, n) => {
      await p.fill('#nick', n)
      await p.check('#age')
      await p.click('#create')
    }
    for (const game of ['pulse', 'aces']) {
      await a.goto(url)
      await a.click('[data-game=' + game + ']')
      await join(a, 'Deniz')
      await g.goto(url + '#' + (await a.innerText('.copy')))
      await join(g, 'Ada')
      for (let i = 0; i < 10; i++) {
        for (const p of pages) {
          await p.waitForSelector('.commit')
          if (game === 'aces') {
            await p.locator('.ace').nth(1).click()
            await p.locator('.ace').nth(2).click()
            await p.locator('.bet').last().click()
          } else await p.locator('input[type=range]').first().fill('67')
          if (i === 0 && process.env.PREVIEWS) {
            await p.waitForTimeout(720)
            await p.screenshot({
              path:
                process.env.PREVIEWS +
                '/' +
                game +
                (p === a ? 'Desktop' : 'Mobile') +
                '.png',
              fullPage: true,
            })
          }
          assert(
            await p.evaluate(
              () => document.documentElement.scrollWidth <= innerWidth,
            ),
          )
        }
        await a.click('.commit')
        await a.getByText(/Seçimin kilitli/).waitFor()
        await g.click('.commit')
        for (const p of pages)
          await p.locator('.journal article').nth(i).waitFor()
        await pages[i % 2]
          .getByText(i === 9 ? 'Sonuçları gör' : 'Sonraki tur', { exact: true })
          .click()
      }
      for (const p of pages)
        await p
          .getByRole('button', { name: 'Lobiye dön', exact: true })
          .waitFor()
      console.log(game, '10 turns')
      for (const p of pages)
        await p.getByRole('button', { name: 'Rövanş', exact: true }).click()
      for (const p of pages) {
        await p.waitForSelector('.commit')
        assert.match(await p.innerText('.round'), /1 \/ 10/)
      }
      console.log('rematch ready')
      for (const p of pages) await p.goto(url)
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
