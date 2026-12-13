const { chromium } = require('@playwright/test'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROME_BIN,
    args: [
      '--use-fake-device-for-media-stream',
      '--use-fake-ui-for-media-stream',
    ],
  })
  try {
    const url = process.env.TABLE_URL || 'http://127.0.0.1:3183/drop-questions/'
    const [a, g] = await Promise.all(
      [1240, 375].map((width) =>
        b.newPage({
          viewport: { width, height: 810 },
          reducedMotion: 'reduce',
        }),
      ),
    )
    for (const p of [a, g]) {
      p.setDefaultTimeout(9500)
      p.on('pageerror', console.error)
      p.on('dialog', (d) => d.accept())
    }
    const play = async (p, n) => {
      await p.fill('#nick', n)
      await p.check('#age')
      await p.click('#create')
    }
    await a.goto(url)
    await a.click('[data-game=bluff]')
    await play(a, 'Deniz')
    await g.goto(url + '#' + (await a.innerText('.copy')))
    await play(g, 'Ada')
    for (let i = 0; i < 3; i++)
      await a
        .locator('#arena textarea')
        .nth(i)
        .fill('Kart ' + i)
    await a.locator('#arena .panel .hot').click()
    await g.waitForSelector('.board button')
    await a.reload()
    await a.waitForSelector('.board button')
    await g.reload()
    await g.waitForSelector('.board button:enabled')
    await g.locator('.board button').first().click()
    for (const p of [a, g])
      await p.locator('.journal article').first().waitFor()
    assert.equal(
      await a.innerText('.journal'),
      await g.innerText('.journal').then((t) => t.replace('Deniz', 'Sen')),
    )
    console.log('Both seats restored and played')
    await g.click('#talk')
    await g.fill('#note', '<b>Harika!</b>')
    await g.press('#note', 'Enter')
    await a.click('#talk')
    await a.getByText('<b>Harika!</b>', { exact: true }).waitFor()
    await a.locator('#reactions button').first().click()
    await g.locator('#lines').getByText('❤️', { exact: true }).waitFor()
    assert.equal(await a.locator('#lines b b').count(), 0)
    console.log('Chat and reaction delivered')
    await a.getByText('♡ Son soruyu bu cihazda sakla').click()
    await a.getByText('♥ Kaydedildi').waitFor()
    await g.getByText('Sesli not · 6 sn', { exact: true }).click()
    await g.getByText('Kaydı bitir', { exact: true }).waitFor()
    await g.waitForTimeout(1250)
    await g.getByText('Kaydı bitir', { exact: true }).click()
    await g.getByText('Sesli notu gönder', { exact: true }).click()
    const playNote = a.getByText('▶ Dinle', { exact: true })
    await playNote.click()
    await a.waitForFunction(
      () => document.querySelector('#lines button')?.disabled,
    )
    await a.waitForFunction(
      () => document.querySelector('#lines button')?.disabled === false,
    )
    console.log('Voice note sent and decoded')
    await a.click('#chat .row button')
    await g.click('#chat .row button')
    await g.context().setOffline(true)
    await a.getByText('Sonraki tur', { exact: true }).click()
    await g.waitForTimeout(2100)
    await g.context().setOffline(false)
    await g.waitForSelector('#arena textarea', { timeout: 26000 })
    console.log('Queued turn delivered after reconnect')
    await a.goto(url)
    await a.click('#book')
    await a.locator('#inside section').getByText(/Blöf/).waitFor()
    await a.fill('#inside textarea', 'İlk gece')
    await a.click('#inside form button')
    await a.reload()
    await a.click('#book')
    await a.getByText('İlk gece', { exact: true }).waitFor()
    await a.locator('#inside section').first().getByText('Sil').click()
    assert.equal(await a.locator('#inside section').count(), 1)
    await g.goto(url)
    await g.click('#book')
    assert.equal(await g.locator('#inside section').count(), 0)
    console.log('Local keepsakes isolated and deletable')
  } finally {
    await b.close()
  }
})()
