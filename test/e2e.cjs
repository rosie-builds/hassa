/* End-to-end click-through of the real Electron app (dev-only script) */
const puppeteer = require('puppeteer-core')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const SHOTS = path.join(__dirname, '..', 'docs', 'screenshots')
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

async function waitForUrl (url, tries = 80) {
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url)
      if (r.ok) return await r.json()
    } catch {}
    await sleep(250)
  }
  throw new Error('devtools not up: ' + url)
}

async function clickText (page, text, sel = 'button') {
  const ok = await page.evaluate((text, sel) => {
    const els = [...document.querySelectorAll(sel)]
    const el = els.find(e => e.textContent.trim().includes(text) && e.offsetParent !== null)
    if (!el) return false
    el.click()
    return true
  }, text, sel)
  if (!ok) throw new Error('click not found: ' + text)
  await sleep(260)
}

async function fill (page, label, value) {
  const ok = await page.evaluate((label, value) => {
    const fields = [...document.querySelectorAll('.field')]
    const f = fields.find(x => x.querySelector('.label')?.textContent.trim() === label)
    if (!f) return false
    const inp = f.querySelector('input,select,textarea')
    if (!inp) return false
    const proto = inp.tagName === 'SELECT' ? window.HTMLSelectElement.prototype
      : inp.tagName === 'TEXTAREA' ? window.HTMLTextAreaElement.prototype : window.HTMLInputElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(inp, value)
    inp.dispatchEvent(new Event('input', { bubbles: true }))
    inp.dispatchEvent(new Event('change', { bubbles: true }))
    return true
  }, label, value)
  if (!ok) throw new Error('field not found: ' + label)
  await sleep(120)
}

async function shot (page, name) {
  await page.screenshot({ path: path.join(SHOTS, name + '.png') })
  console.log('  shot:', name)
}

async function nav (page, label) {
  await clickText(page, label, '.nav-item')
  await sleep(350)
}

async function main () {
  fs.mkdirSync(SHOTS, { recursive: true })
  const electron = spawn('xvfb-run', ['-a', './node_modules/.bin/electron', '.',
    '--remote-debugging-port=9222', '--no-sandbox',
    '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
    '--use-file-for-fake-video-capture=/tmp/qr.y4m'],
  { cwd: path.join(__dirname, '..'), stdio: ['ignore', 'pipe', 'pipe'] })
  electron.stderr.on('data', d => { const s = d.toString(); if (!/dbus|Fontconfig|GPU|Vulkan|gbm|EGL/.test(s)) process.stderr.write('  [app] ' + s) })

  await waitForUrl('http://127.0.0.1:9222/json/version')
  const browser = await puppeteer.connect({ browserURL: 'http://127.0.0.1:9222', defaultViewport: null })
  const pages = await browser.pages()
  const page = pages.find(p => p.url().includes('index.html')) || pages[0]
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  await page.setViewport({ width: 1440, height: 900 })
  await page.bringToFront()
  await sleep(1200)
  console.log('url:', page.url())

  // 1. first run
  await shot(page, '01-welcome')
  await clickText(page, 'ابدأ فارغ')
  await sleep(500)
  await shot(page, '02-dashboard-empty')

  // 2. group
  await nav(page, 'المجموعات')
  await clickText(page, 'مجموعة جديدة')
  const today = new Date().getDay()
  await fill(page, 'اسم المجموعة', 'رياضيات ٣ ثانوي — مجموعة أ')
  await fill(page, 'المادة', 'رياضيات')
  await fill(page, 'الصف', 'الثالث الثانوي')
  await fill(page, 'المدرس', 'أ. محمود')
  await fill(page, 'اليوم', String(today))
  await fill(page, 'الوقت', '16:00')
  await fill(page, 'القاعة', 'قاعة ١')
  await fill(page, 'الاشتراك الشهري', '350')
  await fill(page, 'السعة', '18')
  await clickText(page, 'حفظ')
  await sleep(500)
  await shot(page, '03-group-created')

  // 3. students
  await nav(page, 'الطلاب')
  const students = [
    ['يوسف أحمد سيد', '01012345678', '01123456789'],
    ['مريم خالد عبد الله', '01098765432', '01198765432'],
    ['عمر مصطفى حسن', '01055551234', '01155551234']
  ]
  for (let i = 0; i < students.length; i++) {
    const [name, phone, gphone] = students[i]
    await clickText(page, 'طالب جديد')
    await fill(page, 'الاسم', name)
    await fill(page, 'الموبايل', phone)
    await fill(page, 'الصف', 'الثالث الثانوي')
    await fill(page, 'اسم ولي الأمر', 'ولي أمر ' + name.split(' ')[0])
    await fill(page, 'موبايل ولي الأمر', gphone)
    await fill(page, 'المدرسة', 'مدرسة المنصورة الثانوية')
    await clickText(page, 'رياضيات ٣ ثانوي — مجموعة أ')
    await clickText(page, 'حفظ')
    await sleep(400)
  }
  await shot(page, '04-students')

  // 4. attendance + QR scan through the camera
  await nav(page, 'الحضور')
  await sleep(400)
  await clickText(page, 'مسح كود')
  await sleep(3500)
  const feed = await page.evaluate(() => [...document.querySelectorAll('.scan-item')].map(e => e.textContent))
  console.log('  scan feed:', JSON.stringify(feed))
  await shot(page, '05-scan-qr')
  const scanned = feed.some(f => f.includes('يوسف'))
  await clickText(page, 'إغلاق')
  // manual marking of another student as absent
  await page.evaluate(() => {
    const rows = [...document.querySelectorAll('.att-row')]
    const row = rows.find(r => r.textContent.includes('مريم'))
    const btn = [...row.querySelectorAll('.att-btn')].find(b => b.textContent.trim() === 'غائب')
    btn.click()
  })
  await sleep(400)
  await shot(page, '06-attendance')

  // 5. exam + marks
  await nav(page, 'الامتحانات')
  await clickText(page, 'امتحان جديد')
  await fill(page, 'اسم الامتحان', 'امتحان التفاضل — الوحدة ١')
  await fill(page, 'الدرجة النهائية', '20')
  await fill(page, 'درجة النجاح', '10')
  await clickText(page, 'حفظ')
  await sleep(500)
  await clickText(page, 'إدخال الدرجات')
  await sleep(400)
  const marks = [18, 12, 7]
  await page.evaluate((marks) => {
    const inputs = [...document.querySelectorAll('.modal .tbl input.input')]
    inputs.forEach((inp, i) => {
      if (marks[i] === undefined) return
      Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(inp, String(marks[i]))
      inp.dispatchEvent(new Event('input', { bubbles: true }))
      inp.dispatchEvent(new Event('change', { bubbles: true }))
    })
  }, marks)
  await sleep(600)
  await shot(page, '07-exam-marks')
  await clickText(page, 'حفظ')
  await sleep(400)
  await shot(page, '08-exams')

  // 6. payments
  await nav(page, 'المدفوعات')
  await sleep(400)
  await clickText(page, 'تحصيل')
  await sleep(600)
  await shot(page, '09-receipt')
  await clickText(page, 'إغلاق')
  await sleep(300)
  await shot(page, '10-payments')

  // 7. reports
  await nav(page, 'التقارير')
  await sleep(500)
  await shot(page, '11-reports')

  // 8. dashboard after data
  await nav(page, 'لوحة اليوم')
  await sleep(500)
  await shot(page, '12-dashboard')

  // 9. settings + mobile pairing
  await nav(page, 'الإعدادات')
  await sleep(600)
  await shot(page, '13-settings')
  const pair = await page.evaluate(() => {
    const code = [...document.querySelectorAll('code')].map(c => c.textContent)
    return code
  })
  console.log('  settings codes:', JSON.stringify(pair))

  // 10. english
  await clickText(page, 'EN', '.lang-toggle button')
  await sleep(500)
  await nav(page, 'Today')
  await shot(page, '14-dashboard-en')
  await clickText(page, 'ع', '.lang-toggle button')
  await sleep(400)

  console.log('  scanned_by_camera:', scanned)
  console.log('  page errors:', JSON.stringify(errors.slice(0, 8)))
  fs.writeFileSync('/tmp/e2e-result.json', JSON.stringify({ scanned, feed, errors, pair }, null, 2))
  await browser.disconnect()
  electron.kill('SIGTERM')
  await sleep(1200)
  process.exit(0)
}

main().catch(e => { console.error('E2E FAILED:', e.message); process.exit(1) })
