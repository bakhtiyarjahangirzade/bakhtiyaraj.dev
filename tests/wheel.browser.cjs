const { chromium } = require('@playwright/test')
const ok = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  const url = process.env.TABLE_URL || 'http://127.0.0.1:3000/drop-questions/'
  const pages = await Promise.all(
    [390, 360].map((width) =>
      b.newPage({
        viewport: { width, height: width === 390 ? 844 : 640 },
        hasTouch: true,
        reducedMotion: 'reduce',
      }),
    ),
  )
  const [a, g] = pages
  for (const x of pages) {
    await x.addInitScript(() => {
      window.soundStarts = 0
      const start = AudioScheduledSourceNode.prototype.start
      AudioScheduledSourceNode.prototype.start = function (...args) {
        window.soundStarts++
        return start.apply(this, args)
      }
    })
    x.setDefaultTimeout(11000)
    x.on('pageerror', console.error)
  }
  const shot = async (p, id) => {
    if (process.env.PREVIEWS)
      await p.screenshot({
        path: process.env.PREVIEWS + '/' + id + '.png',
        fullPage: true,
      })
  }
  await a.goto(url)
  await a.click('[data-game=wheel]')
  await a.click('.wp-top button')
  ok(await a.isDisabled('#create'))
  await a.getByRole('button', { name: 'Çekim', exact: true }).click()
  await a.check('#extra')
  await shot(a, 'selections')
  async function join(p, n) {
    await p.fill('#nick', n)
    await p.check('#age')
    await p.click('#create')
  }
  await join(a, 'Deniz')
  await g.goto(url + '#' + (await a.innerText('.copy')))
  await join(g, 'Ada')
  await Promise.all(pages.map((x) => x.waitForSelector('.hub')))
  for (let x of pages) {
    const labels = await x.locator('.rotor text').allTextContents()
    ok.deepEqual(labels, [...Array(8).fill('Çekim'), 'Pas', 'Reverse'])
  }
  let answers = 0
  for (let i = 0; i < 10; i++) {
    const p = pages[i % 2]
    await p.tap('.hub:enabled')
    await Promise.all(
      pages.map((x) =>
        x.waitForFunction(
          (turn) =>
            document.querySelector('.hub')?.textContent === turn &&
            ['answer', 'reveal'].includes(
              document.getElementById('arena').dataset.mode,
            ),
          String(i + 1).padStart(2, '0'),
        ),
      ),
    )
    if ((await p.innerText('.panel h2')) !== 'Pas') {
      const actor = (await a.isVisible('.w-prompt textarea')) ? a : g
      const other = actor === a ? g : a
      ok.equal(await other.locator('.w-prompt textarea').count(), 0)
      ok.equal(
        await actor.innerText('.panel h2'),
        await other.innerText('.panel h2'),
      )
      ok(
        await actor.evaluate(
          () =>
            document.querySelector('.w-prompt textarea').getBoundingClientRect()
              .bottom <= innerHeight,
        ),
      )
      if (answers === 0) await shot(actor, 'answer')
      const value = 'Yanıt numarası ' + (i + 1)
      await actor.tap('.w-prompt textarea')
      const sounds = await actor.evaluate(() => window.soundStarts)
      await actor.locator('.w-prompt textarea').pressSequentially(value)
      ok.equal(await actor.evaluate(() => window.soundStarts), sounds)
      ok(!(await other.innerText('body')).includes(value))
      await actor.tap('.archive')
      await actor.tap('dialog[open] button')
      ok.equal(await actor.inputValue('textarea'), value)
      await actor.tap('.w-prompt .hot')
      for (let page of pages)
        await page
          .locator('.journal article')
          .first()
          .getByText(value, { exact: true })
          .waitFor()
      answers++
    }
    await p
      .getByRole('button', {
        name: i === 9 ? 'Sonuçları gör' : 'Sonraki tur',
        exact: true,
      })
      .tap()
    if (i < 9) await pages[1 - (i % 2)].waitForSelector('.hub:enabled')
  }
  for (let page of pages) {
    ok((await page.evaluate(() => window.soundStarts)) > 0)
    await page.waitForSelector('[data-mode=done]')
    await page.getByRole('button',{name:'Rövanş',exact:true}).waitFor()
    await page.tap('.archive')
    ok.equal(await page.locator('dialog[open] article').count(), 10)
    ok.match(
      await page.locator('dialog[open] article').first().innerText(),
      /10\. tur/,
    )
    await page.fill('input[type=search]', 'Yanıt numarası')
    ok.equal(
      await page.locator('dialog[open] article:visible').count(),
      answers,
    )
    ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    )
  }
  console.log('ten turns, shared history, search and private drafts', answers)
  await b.close()
})().catch((e) => {
  console.error(e)
  process.exit(1)
})
