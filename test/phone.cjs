/* Phone app end-to-end: real HTTP -> Electron local server -> SQLite (dev-only script) */
const puppeteer = require('puppeteer-core')
const { spawn } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')
const http = require('node:http')

const ROOT = path.join(__dirname, '..')
const SHOTS = path.join(ROOT, 'docs', 'screenshots')
const sleep = (ms) => new Promise(r => setTimeout(r, ms))

function staticServer (dir, port) {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' }
  const srv = http.createServer((req, res) => {
    const f = path.join(dir, req.url === '/' ? 'index.html' : req.url.split('?')[0])
    try {
      const body = fs.readFileSync(f)
      res.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' })
      res.end(body)
    } catch { res.writeHead(404); res.end('nope') }
  })
  return new Promise(r => srv.listen(port, '127.0.0.1', () => r(srv)))
}

async function waitPort (url, tries = 80) {
  for (let i = 0; i < tries; i++) {
    try { const r = await fetch(url); if (r.ok) return await r.json() } catch {}
    await sleep(250)
  }
  throw new Error('not up: ' + url)
}

async function main () {
  const electron = spawn('xvfb-run', ['-a', './node_modules/.bin/electron', '.', '--remote-debugging-port=9224', '--no-sandbox'],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] })
  electron.stderr.on('data', d => { const s = d.toString(); if (!/dbus|Fontconfig|GPU|Vulkan|gbm|EGL|DevTools/.test(s)) process.stderr.write('  [app] ' + s) })
  await waitPort('http://127.0.0.1:9224/json/version')
  await sleep(1500)

  const srv = await staticServer(path.join(ROOT, 'mobile', 'www'), 8088)

  const browser = await puppeteer.launch({
    executablePath: '/usr/bin/google-chrome',
    headless: 'new',
    args: ['--no-sandbox', '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream',
      '--use-file-for-fake-video-capture=/tmp/qr3.y4m', '--allow-file-access-from-files']
  })
  const page = await browser.newPage()
  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  const errors = []
  page.on('pageerror', e => errors.push(String(e)))
  page.on('console', m => { if (m.type() === 'error') errors.push('console: ' + m.text()) })
  await page.goto('http://127.0.0.1:8088/', { waitUntil: 'load' })
  await sleep(800)
  await page.screenshot({ path: path.join(SHOTS, '20-phone-setup.png') })

  // read the pairing code the desktop app shows (it is in the app's own settings page)
  const key = process.env.HASSA_KEY
  await page.type('#in-url', `http://127.0.0.1:${process.env.HASSA_PORT || 7717}`)
  await page.type('#in-key', key)
  await page.click('#btn-connect')
  await sleep(1500)
  const msg = await page.evaluate(() => document.querySelector('#setup-msg').textContent)
  console.log('  connect msg:', msg)
  const onHome = await page.evaluate(() => document.querySelector('#screen-home').classList.contains('active'))
  console.log('  on home:', onHome)
  if (!onHome) throw new Error('phone app did not reach the session list: ' + msg)
  await page.screenshot({ path: path.join(SHOTS, '21-phone-sessions.png') })

  // open the first session -> camera scans the fake QR (ST-1003)
  await page.click('.sess')
  await sleep(4000)
  const feed = await page.evaluate(() => [...document.querySelectorAll('#feed .row')].map(r => r.textContent))
  const count = await page.evaluate(() => document.querySelector('#scan-count').textContent)
  console.log('  phone feed:', JSON.stringify(feed), 'count:', count)
  await page.screenshot({ path: path.join(SHOTS, '22-phone-scan.png') })

  // manual entry path
  await page.click('#btn-manual')
  await page.type('#in-code', 'ST-1002')
  await page.click('#btn-code')
  await sleep(1200)
  const feed2 = await page.evaluate(() => [...document.querySelectorAll('#feed .row')].map(r => r.textContent))
  console.log('  phone feed after manual:', JSON.stringify(feed2))
  await page.screenshot({ path: path.join(SHOTS, '23-phone-scan-manual.png') })

  console.log('  phone errors:', JSON.stringify(errors.slice(0, 6)))
  fs.writeFileSync('/tmp/phone-result.json', JSON.stringify({ msg, onHome, feed, feed2, count, errors }, null, 2))

  await browser.close()
  srv.close()
  electron.kill('SIGTERM')
  await sleep(1000)
  process.exit(0)
}

main().catch(e => { console.error('PHONE E2E FAILED:', e.message); process.exit(1) })
