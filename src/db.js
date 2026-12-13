import initSqlJs from 'sql.js'
import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url'

let db = null
let saveTimer = null
let dirty = false

const LS_KEY = 'hassa.db.v1'

function bytesToBase64 (bytes) {
  let s = ''
  const chunk = 0x8000
  for (let i = 0; i < bytes.length; i += chunk) {
    s += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk))
  }
  return btoa(s)
}
function base64ToBytes (b64) {
  const bin = atob(b64)
  const out = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i)
  return out
}

const storage = {
  async load () {
    if (window.hassa?.loadDb) {
      const b = await window.hassa.loadDb()
      return b ? new Uint8Array(b) : null
    }
    const raw = localStorage.getItem(LS_KEY)
    return raw ? base64ToBytes(raw) : null
  },
  async save (bytes) {
    if (window.hassa?.saveDb) return window.hassa.saveDb(bytes)
    localStorage.setItem(LS_KEY, bytesToBase64(bytes))
  }
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT UNIQUE,
  name TEXT NOT NULL,
  phone TEXT, guardian_name TEXT, guardian_phone TEXT,
  school TEXT, grade TEXT, photo TEXT, notes TEXT,
  active INTEGER DEFAULT 1,
  created_at TEXT DEFAULT (datetime('now','localtime'))
);
CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL, subject TEXT, grade TEXT, teacher TEXT,
  day_of_week INTEGER, time TEXT, room TEXT,
  monthly_price REAL DEFAULT 0, capacity INTEGER DEFAULT 20,
  color TEXT, active INTEGER DEFAULT 1
);
CREATE TABLE IF NOT EXISTS enrollments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL, student_id INTEGER NOT NULL,
  joined_at TEXT DEFAULT (date('now','localtime')), active INTEGER DEFAULT 1,
  UNIQUE(group_id, student_id)
);
CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL, date TEXT NOT NULL,
  time TEXT, status TEXT DEFAULT 'open',
  UNIQUE(group_id, date)
);
CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  session_id INTEGER NOT NULL, student_id INTEGER NOT NULL,
  status TEXT NOT NULL, source TEXT DEFAULT 'manual',
  at TEXT DEFAULT (datetime('now','localtime')),
  UNIQUE(session_id, student_id)
);
CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_id INTEGER NOT NULL, title TEXT NOT NULL, date TEXT,
  max_marks REAL DEFAULT 20, pass_marks REAL DEFAULT 10
);
CREATE TABLE IF NOT EXISTS marks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  exam_id INTEGER NOT NULL, student_id INTEGER NOT NULL,
  marks REAL, note TEXT,
  UNIQUE(exam_id, student_id)
);
CREATE TABLE IF NOT EXISTS payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL, group_id INTEGER NOT NULL, month TEXT NOT NULL,
  amount REAL DEFAULT 0, status TEXT DEFAULT 'unpaid',
  paid_at TEXT, method TEXT, receipt_no TEXT, note TEXT,
  UNIQUE(student_id, group_id, month)
);
CREATE INDEX IF NOT EXISTS idx_att_session ON attendance(session_id);
CREATE INDEX IF NOT EXISTS idx_att_student ON attendance(student_id);
CREATE INDEX IF NOT EXISTS idx_pay_month ON payments(month);
`

export async function openDb () {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl })
  const bytes = await storage.load()
  db = bytes ? new SQL.Database(bytes) : new SQL.Database()
  db.run(SCHEMA)
  if (!getSetting('next_code')) setSetting('next_code', '1001', false)
  persist()
  return db
}

export function raw () { return db }

export function all (sql, params = []) {
  const stmt = db.prepare(sql)
  try {
    stmt.bind(params)
    const rows = []
    while (stmt.step()) rows.push(stmt.getAsObject())
    return rows
  } finally { stmt.free() }
}
export const one = (sql, params = []) => all(sql, params)[0] || null
export function run (sql, params = []) {
  db.run(sql, params)
  persist()
  return db.getRowsModified()
}
export function insert (sql, params = []) {
  db.run(sql, params)
  const id = one('SELECT last_insert_rowid() AS id').id
  persist()
  return id
}

export function persist (immediate = false) {
  dirty = true
  clearTimeout(saveTimer)
  if (immediate) return flush()
  saveTimer = setTimeout(flush, 350)
}
export async function flush () {
  if (!dirty || !db) return
  dirty = false
  await storage.save(db.export())
}
if (typeof window !== 'undefined') {
  window.addEventListener('beforeunload', () => { flush() })
}

export function getSetting (key, fallback = null) {
  const r = one('SELECT value FROM settings WHERE key = ?', [key])
  return r ? r.value : fallback
}
export function setSetting (key, value, doPersist = true) {
  if (doPersist) run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, String(value)])
  else db.run('INSERT INTO settings(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value', [key, String(value)])
}
export function nextStudentCode () {
  const n = Number(getSetting('next_code', '1001'))
  setSetting('next_code', String(n + 1))
  return `ST-${n}`
}
export function replaceDb (bytes) {
  return openDbFrom(bytes)
}
async function openDbFrom (bytes) {
  const SQL = await initSqlJs({ locateFile: () => wasmUrl })
  db = new SQL.Database(bytes)
  db.run(SCHEMA)
  persist(true)
}
