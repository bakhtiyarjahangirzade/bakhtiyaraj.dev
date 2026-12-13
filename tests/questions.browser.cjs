const { chromium } = require('@playwright/test'),
  ok = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  const url = process.env.TABLE_URL || 'http://127.0.0.1:3000/drop-questions/'
  const a = await b.newPage({ viewport: { width: 1080, height: 840 } }),
    g = await b.newPage({ viewport: { width: 390, height: 844 } })
  for (let x of [a, g]) {
    x.setDefaultTimeout(13000)
    x.on('pageerror', (e) => console.log(e.message))
    x.on('console', (e) => {
      if (e.type() === 'error') console.log(e.text().slice(0, 120))
    })
  }
  await a.goto(url)
  await a.click('[data-game=seal]')
  await a.fill('#nick', 'Deniz')
  await a.check('#age')
  await a.check('#extra')
  await a.click('#create')
  const code = await a.innerText('.copy')
  await g.goto(url + '#' + code)
  await g.fill('#nick', 'Ada')
  await g.check('#age')
  await g.click('#create')
  const pages = [a, g]
  for (let [n, p] of pages.entries()) {
    await p.fill('textarea', 'Deneme ' + n)
    await p.click('#entry .hot')
  }
  let sc = [0, 0],
    j = 0,
    z = 0,
    passed = false
  for (let k = 0; k < 9; k++) {
    if (k === 4) {
      await Promise.all(pages.map((page) => page.reload()))
      for (const page of pages) await page.waitForSelector('#grid .played')
    }
    let p = pages[k % 2],
      other = pages[1 - (k % 2)]
    for (let x of pages)
      if (await x.isVisible('#close')) await x.click('#close')
    await p.waitForSelector('#grid button:enabled')
    ok.equal(await other.locator('#grid button:enabled').count(), 0)
    await p.locator('#grid button').nth(k).click()
    await Promise.all(pages.map((x) => x.waitForSelector('#current .big')))
    const q = await p.innerText('.big strong')
    ok.equal(q, await other.innerText('.big strong'))
    ok.equal(await other.locator('.hint').count(), 0)
    if (await p.isVisible('.hint')) j++
    if (q !== '−5 puan') {
      let key = 'Deneme <b>' + k + '</b>'
      await p.fill('textarea', key)
      ok(!(await other.innerText('body')).includes(key))
      if (!passed) {
        await p.click('#current button:first-child')
        passed = true
      } else {
        await p.click('#current .hot')
        sc[k % 2] += 3
        await other
          .getByText(key, { exact: true })
          .waitFor({ state: 'attached' })
      }
    } else {
      z++
      sc[k % 2] -= 5
    }
    await Promise.all(
      pages.map((x) =>
        x.waitForFunction(
          (k) => document.querySelectorAll('article').length === k,
          k + 1,
        ),
      ),
    )
    for (let x of pages)
      ok.deepEqual(
        await x.locator('.score b').allTextContents(),
        sc.map(String),
      )
    console.log(k, sc, j, z)
  }
  ok.equal(j, 1)
  ok.equal(z, 1)
  let loser = pages[sc[0] < sc[1] ? 0 : 1]
  await loser.click('.pair button:first-child')
  await loser.click('#current .hot')
  for (let x of pages) {
    await x.getByText('Ceza tamamlandı.', { exact: true }).waitFor()
    ok(await x.evaluate(() => document.body.scrollWidth <= innerWidth))
  }
  console.log('Both players finished')
  await b.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
