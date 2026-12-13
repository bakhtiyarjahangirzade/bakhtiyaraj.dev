const { chromium } = require('@playwright/test'),
  assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_BIN })
  const url = process.env.TABLE_URL || 'http://127.0.0.1:3183/drop-questions/'
  const errs = []
  const context = await b.newContext({ viewport: { width: 1366, height: 840 } })
  let a = await context.newPage()
  const g = await b.newPage({ viewport: { width: 375, height: 812 } })
  const setup = (p) => {
    p.setDefaultTimeout(15500)
    p.on('pageerror', (e) => {
      errs.push(e.message)
      console.log(e.message)
    })
    p.on('dialog', (d) => d.accept())
  }
  const shot = async (p, id) => {
    if (process.env.PREVIEWS) {
      await p.waitForTimeout(650)
      await p.screenshot({
        path: process.env.PREVIEWS + '/' + id + '.png',
        fullPage: true,
      })
    }
  }
  const button = (p, name) =>
    p.locator('#suite').getByRole('button', { name, exact: true }).click()
  const wait = (p, t) =>
    p.locator('#suite').getByText(t, { exact: true }).first().waitFor()
  const plan = async (id, label) => {
    if (!(await a.locator('#nightPlan').evaluate((n) => n.open)))
      await a.click('#nightPlan summary')
    await a.selectOption('#nightPlan select', id)
    await button(a, 'Öner')
    await button(g, 'Kabul et')
    for (const p of [a, g]) {
      await wait(p, label)
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      )
    }
  }
  try {
    setup(a)
    setup(g)
    await a.goto(url)
    await a.click('#tonight')
    await a.fill('#suite input[placeholder]', 'Deniz')
    await a.getByLabel('İlk oyun').selectOption('pulse')
    await a.check('#adult')
    await shot(a, 'Gece-Kur')
    await button(a, 'Geceyi başlat')
    const invite = await a.innerText('#suite .copy')
    await g.goto(invite)
    await g.fill('#suite input[placeholder]', 'Ada')
    await g.check('#adult')
    await button(g, 'Masaya katıl')
    for (const p of [a, g]) await p.waitForSelector('#suite input[type=range]')
    await shot(g, 'Gece-Nabiz')
    await Promise.all([button(a, 'Kilitle'), button(g, 'Kilitle')])
    for (const p of [a, g]) await wait(p, 'Sonraki tur')
    console.log('simultaneous ok')
    await a.close()
    a = await context.newPage()
    setup(a)
    await a.goto(url)
    await a.click('#resumeList button:first-child')
    await wait(a, 'Sonraki tur')
    console.log('closed and restored')
    await plan('wheel', 'Çark 2')
    await shot(a, 'Gece-Cark')
    await button(a, 'Çarkı çevir')
    await a.waitForTimeout(4900)
    await plan('vault', 'Kasa 01')
    for (const [j, p] of [a, g].entries()) {
      for (const [i, t] of ['İtiraf', 'İstek', 'Soru'].entries())
        await p.getByPlaceholder(t, { exact: true }).fill('Test ' + j + ' ' + i)
      await button(p, 'Kasaları kilitle')
      if (!j) await wait(a, 'Ada bekleniyor…')
    }
    for (const p of [a, g]) await wait(p, 'Taş')
    await shot(g, 'Gece-Kasa')
    await plan('seal', 'Kızıl Mühür')
    for (const [i, p] of [a, g].entries()) {
      await p
        .getByPlaceholder('Gizli görev', { exact: true })
        .fill('Görev ' + i)
      await button(p, 'Mühürle')
      if (!i) await wait(a, 'Ada bekleniyor…')
    }
    await wait(a, 'Kalkan')
    await shot(a, 'Gece-Muhur')
    await plan('roles', 'Yabancılar')
    await a.getByPlaceholder('Karakterin ne söyler?').fill('Nasılsın?')
    await button(a, 'Repliği gönder')
    await wait(g, 'Deniz · Nasılsın?')
    await shot(g, 'Gece-Rol')
    for (const [id, title] of Object.entries({
      bluff: 'Blöf',
      risk: 'Kırmızı Bölge',
      auction: 'Gece Müzayedesi',
      aces: 'Dört As',
      quiz: 'Beni Tanıyor musun?',
      road: 'Bir Adım Daha',
      mission: 'Gizli Görev',
    })) {
      await plan(id, title)
      console.log(id)
    }
    assert.deepEqual(errs, [])
  } finally {
    try {
      await a.click('#privacy summary', { timeout: 1500 })
      await a.locator('#privacy button').click({ timeout: 2000 })
      await a.waitForSelector('#lobby', { timeout: 3000 })
    } catch {}
    await b.close()
  }
})()
