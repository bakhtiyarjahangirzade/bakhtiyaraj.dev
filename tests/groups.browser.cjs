const { chromium } = require('@playwright/test'),
  assert = require('node:assert/strict')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
  })
  const url = process.env.TABLE_URL || 'http://127.0.0.1:3000/drop-questions/'
  const errors = []
  async function page(mobile) {
    const p = await browser.newPage({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1160, height: 840 },
      reducedMotion: 'reduce',
    })
    p.setDefaultTimeout(15500)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    await p.goto(url)
    return p
  }
  async function submit(p, name) {
    await p.fill('#nick', name)
    await p.check('#age')
    await p.click('#create')
  }
  async function shot(p, n) {
    if (process.env.PREVIEWS)
      await p.screenshot({
        path: process.env.PREVIEWS + '/' + n + '.png',
        fullPage: true,
      })
  }
  for (const game of ['wheel', 'bluff', 'risk']) {
    const group = game === 'bluff',
      list = process.env.PUBLIC_CHECK === '1' && game === 'wheel'
    const a = await page(false),
      b = await page(true),
      pages = [a, b]
    if (group) pages.push(await page(false))
    if (game === 'wheel') {
      await shot(b, 'Drop-lobi-mobil')
      await shot(a, 'Drop-lobi-pc')
      await a.click('#account')
      await a.waitForSelector('dialog input[type=email]')
      await a.click('#dismiss')
      await b.click('#register')
      await b.waitForSelector('dialog input[type=password]')
      await b.click('#dismiss')
    }
    await a.click('[data-game=' + game + ']')
    if (group) await a.selectOption('#limit', '3')
    if (list) await a.selectOption('#kind', 'open')
    await submit(a, 'Deneme')
    let code = await a.innerText('.copy')
    for (let i = 1; i < pages.length; i++) {
      const p = pages[i]
      if (list) {
        await p
          .locator('.room')
          .filter({ hasText: 'Deneme' })
          .getByRole('button', { name: 'Katıl' })
          .click()
        assert.ok(!(await p.isVisible('#extra')))
      } else {
        await p.click('#bycode')
        await p.fill('#code', code)
      }
      await submit(p, 'Test' + i)
    }
    for (const p of pages) {
      await p.waitForSelector('.arena')
      assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth))
    }
    const click = (p, t) =>
      p.locator('.panel').getByRole('button', { name: t, exact: true }).click()
    if (game === 'wheel') {
      await shot(a, 'Drop-cark')
      await shot(b, 'Drop-cark-mobil')
      for (let i = 0; i < 10; i++) {
        let active = pages[i % 2]
        await active.click('.hub:enabled')
        await active.waitForSelector(
          '.panel textarea,.panel p,.journal article',
        )
        await active.waitForFunction(
          () =>
            document.querySelector('.panel h2')?.textContent !==
              'Çark dönüyor…' && document.querySelector('.hub')?.disabled,
        )
        if ((await active.innerText('.panel h2')) !== 'Pas') {
          let p = (await active.isVisible('.panel textarea'))
            ? active
            : pages[1 - (i % 2)]
          await p.fill('.panel textarea', 'Tur ' + i)
          await click(p, 'Gönder')
          for (let x of pages)
            await x.getByText('Tur ' + i, { exact: true }).waitFor()
        }
        await click(active, i === 9 ? 'Sonuçları gör' : 'Sonraki tur')
      }
    } else if (game === 'bluff') {
      for (let i = 0; i < 6; i++) {
        const p = await Promise.any(
          pages.map(async (x) => {
            await x.waitForFunction(
              (t) =>
                document.querySelector('.round')?.textContent ===
                  'Tur ' + t + ' / 6' &&
                document.querySelectorAll('.panel textarea').length === 3,
              i + 1,
            )
            return x
          }),
        )
        console.log('bluff', i, pages.indexOf(p))
        for (let j = 0; j < 3; j++)
          await p
            .locator('.panel textarea')
            .nth(j)
            .fill('Kart ' + j)
        await click(p, 'Karıştır ve dağıt')
        for (const x of pages.filter((x) => x !== p))
          await x
            .locator('.claims button')
            .filter({ hasText: 'Kart 2' })
            .click()
        await click(p, i === 5 ? 'Sonuçları gör' : 'Sonraki tur')
      }
    } else {
      for (let i = 0; i < 10; i++) {
        const p = pages[i % 2]
        await click(p, 'Risksiz')
        await p.fill('.panel textarea', 'Yanıt')
        await click(p, 'Gönder')
        await click(p, i === 9 ? 'Sonuçları gör' : 'Sonraki tur')
      }
    }
    for (const p of pages) {
      await p.locator('.panel').getByText('Lobiye dön').waitFor()
      await p.close()
    }
    console.log(game, 'finished', pages.length)
  }
  assert.deepEqual(errors, [])
  await browser.close()
})().catch((err) => {
  console.error(err)
  process.exit(1)
})
