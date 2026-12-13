const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron')
const path = require('node:path')
const fs = require('node:fs')
const http = require('node:http')
const os = require('node:os')

const isDev = !app.isPackaged
const PORT_START = 7717
let win = null
let server = null
let port = PORT_START
let pairKey = ''
const dataFile = () => path.join(app.getPath('userData'), 'hassa.sqlite')

/* ---------- window ---------- */
function createWindow () {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1080,
    minHeight: 700,
    backgroundColor: '#F6F2EA',
    show: false,
    autoHideMenuBar: true,
    title: 'حصة',
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })
  win.once('ready-to-show', () => win.show())
  if (process.env.HASSA_DEV_SERVER) {
    win.loadURL(process.env.HASSA_DEV_SERVER)
  } else {
    win.loadFile(path.join(__dirname, '..', 'dist', 'index.html'))
  }
  win.webContents.setWindowOpenHandler(({ url }) => { shell.openExternal(url); return { action: 'deny' } })
}

/* ---------- renderer bridge for phone check-ins ---------- */
let seq = 0
const pending = new Map()
function askRenderer (payload) {
  return new Promise((resolve, reject) => {
    if (!win || win.isDestroyed()) return reject(new Error('window-closed'))
    const id = ++seq
    pending.set(id, { resolve, reject })
    win.webContents.send('server:request', { id, ...payload })
    setTimeout(() => { if (pending.delete(id)) reject(new Error('timeout')) }, 8000)
  })
}
ipcMain.on('server:reply', (_e, msg) => {
  const p = pending.get(msg.id)
  if (!p) return
  pending.delete(msg.id)
  msg.ok ? p.resolve(msg.data) : p.reject(new Error(msg.error || 'renderer-error'))
})

/* ---------- local http server (phone app) ---------- */
function send (res, code, obj) {
  const body = JSON.stringify(obj)
  res.writeHead(code, {
    'content-type': 'application/json; charset=utf-8',
    'access-control-allow-origin': '*',
    'access-control-allow-headers': 'content-type, x-hassa-key',
    'access-control-allow-methods': 'GET, POST, OPTIONS',
    'cache-control': 'no-store'
  })
  res.end(body)
}
function readBody (req) {
  return new Promise((resolve, reject) => {
    let raw = ''
    req.on('data', c => { raw += c; if (raw.length > 1e6) req.destroy() })
    req.on('end', () => { try { resolve(raw ? JSON.parse(raw) : {}) } catch { resolve({}) } })
    req.on('error', reject)
  })
}
function lanAddresses () {
  const out = []
  for (const list of Object.values(os.networkInterfaces())) {
    for (const i of list || []) if (i.family === 'IPv4' && !i.internal) out.push(i.address)
  }
  return out
}

function startServer () {
  return new Promise((resolve) => {
    if (server) return resolve({ running: true, port, ips: lanAddresses(), key: pairKey })
    const handler = async (req, res) => {
      const url = new URL(req.url, 'http://localhost')
      if (req.method === 'OPTIONS') {
        res.writeHead(204, {
          'access-control-allow-origin': '*',
          'access-control-allow-headers': 'content-type, x-hassa-key',
          'access-control-allow-methods': 'GET, POST, OPTIONS',
          'access-control-max-age': '600'
        })
        return res.end()
      }
      if (url.pathname === '/api/health') return send(res, 200, { ok: true, app: 'hassa', version: app.getVersion() })
      if (url.pathname === '/api/pair' && req.method === 'POST') {
        const body = await readBody(req)
        if (body.key && body.key === pairKey) return send(res, 200, { ok: true, version: app.getVersion() })
        return send(res, 401, { ok: false, error: 'wrong-key' })
      }
      const key = req.headers['x-hassa-key']
      if (!pairKey || key !== pairKey) return send(res, 401, { ok: false, error: 'unauthorized' })
      try {
        if (url.pathname === '/api/sessions') {
          const data = await askRenderer({ type: 'sessions', date: url.searchParams.get('date') })
          return send(res, 200, { ok: true, ...data })
        }
        if (url.pathname === '/api/roster') {
          const data = await askRenderer({ type: 'roster', sessionId: Number(url.searchParams.get('sessionId')) })
          return send(res, 200, { ok: true, ...data })
        }
        if (url.pathname === '/api/checkin' && req.method === 'POST') {
          const body = await readBody(req)
          const data = await askRenderer({ type: 'checkin', sessionId: Number(body.sessionId), code: String(body.code || '') })
          return send(res, 200, { ok: true, ...data })
        }
        if (url.pathname === '/api/undo' && req.method === 'POST') {
          const body = await readBody(req)
          const data = await askRenderer({ type: 'undo', sessionId: Number(body.sessionId), studentId: Number(body.studentId) })
          return send(res, 200, { ok: true, ...data })
        }
        return send(res, 404, { ok: false, error: 'not-found' })
      } catch (e) {
        return send(res, 503, { ok: false, error: String(e.message || e) })
      }
    }
    const tryListen = (p) => {
      server = http.createServer(handler)
      server.once('error', (e) => {
        server = null
        if (e.code === 'EADDRINUSE' && p < PORT_START + 8) return tryListen(p + 1)
        resolve({ running: false, error: String(e.message || e), port: 0, ips: lanAddresses(), key: pairKey })
      })
      server.listen(p, '0.0.0.0', () => {
        port = p
        resolve({ running: true, port, ips: lanAddresses(), key: pairKey })
      })
    }
    tryListen(PORT_START)
  })
}
function stopServer () {
  return new Promise((resolve) => {
    if (!server) return resolve({ running: false, port: 0, ips: lanAddresses(), key: pairKey })
    server.close(() => { server = null; resolve({ running: false, port: 0, ips: lanAddresses(), key: pairKey }) })
  })
}

/* ---------- ipc ---------- */
ipcMain.handle('db:load', async () => {
  try { const b = fs.readFileSync(dataFile()); return new Uint8Array(b) } catch { return null }
})
ipcMain.handle('db:save', async (_e, bytes) => {
  const tmp = dataFile() + '.tmp'
  fs.writeFileSync(tmp, Buffer.from(bytes))
  fs.renameSync(tmp, dataFile())
  return { ok: true, path: dataFile() }
})
ipcMain.handle('db:export', async () => {
  const { canceled, filePath } = await dialog.showSaveDialog(win, {
    title: 'تصدير نسخة من قاعدة البيانات',
    defaultPath: `hassa-backup-${new Date().toISOString().slice(0, 10)}.sqlite`,
    filters: [{ name: 'SQLite', extensions: ['sqlite'] }]
  })
  if (canceled || !filePath) return { ok: false }
  fs.copyFileSync(dataFile(), filePath)
  return { ok: true, path: filePath }
})
ipcMain.handle('db:import', async () => {
  const { canceled, filePaths } = await dialog.showOpenDialog(win, {
    title: 'استيراد قاعدة بيانات',
    properties: ['openFile'],
    filters: [{ name: 'SQLite', extensions: ['sqlite', 'db'] }]
  })
  if (canceled || !filePaths[0]) return { ok: false }
  const bytes = fs.readFileSync(filePaths[0])
  fs.writeFileSync(dataFile(), bytes)
  return { ok: true, bytes: new Uint8Array(bytes) }
})
ipcMain.handle('app:data-folder', () => shell.openPath(app.getPath('userData')))
ipcMain.handle('window:print', async () => { await win.webContents.print({ silent: false }); return { ok: true } })
ipcMain.handle('server:info', () => ({ running: !!server, port: server ? port : 0, ips: lanAddresses(), key: pairKey }))
ipcMain.handle('server:set-key', (_e, key) => { pairKey = String(key || ''); return { ok: true } })
ipcMain.handle('server:start', () => startServer())
ipcMain.handle('server:stop', () => stopServer())

/* ---------- lifecycle ---------- */
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) {
  app.quit()
} else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus() } })
  app.whenReady().then(async () => {
    Menu.setApplicationMenu(null)
    createWindow()
    await startServer()
    app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
  })
}
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit() })
