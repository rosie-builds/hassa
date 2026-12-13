import { all, one, run, insert, getSetting, setSetting, nextStudentCode } from './db.js'

/* ---------------- dates ---------------- */
const pad = (n) => String(n).padStart(2, '0')
export const todayStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }
export const monthStr = (d = new Date()) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
export const dateToWeekday = (iso) => { const [y, m, d] = iso.split('-').map(Number); return new Date(y, m - 1, d).getDay() }
export const addDays = (iso, n) => { const [y, m, d] = iso.split('-').map(Number); const dt = new Date(y, m - 1, d); dt.setDate(dt.getDate() + n); return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}` }
export const lastMonths = (n) => { const out = []; const d = new Date(); d.setDate(1); for (let i = 0; i < n; i++) { out.push(`${d.getFullYear()}-${pad(d.getMonth() + 1)}`); d.setMonth(d.getMonth() - 1) } return out.reverse() }

/* ---------------- settings ---------------- */
export const settings = {
  get: (k, d = null) => getSetting(k, d),
  set: (k, v) => setSetting(k, v),
  all: () => Object.fromEntries(all('SELECT key, value FROM settings').map(r => [r.key, r.value]))
}

/* ---------------- students ---------------- */
export function listStudents ({ q = '', grade = '', groupId = 0, limit = 500 } = {}) {
  const where = ['s.active = 1']
  const params = []
  if (q) { where.push('(s.name LIKE ? OR s.code LIKE ? OR s.phone LIKE ? OR s.guardian_phone LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`) }
  if (grade) { where.push('s.grade = ?'); params.push(grade) }
  if (groupId) { where.push('EXISTS (SELECT 1 FROM enrollments e WHERE e.student_id = s.id AND e.group_id = ? AND e.active = 1)'); params.push(groupId) }
  return all(`
    SELECT s.*,
      (SELECT group_concat(g.name, ' · ') FROM enrollments e JOIN groups g ON g.id = e.group_id WHERE e.student_id = s.id AND e.active = 1) AS group_names,
      (SELECT COUNT(*) FROM attendance a WHERE a.student_id = s.id AND a.status IN ('present','late')) AS present_count,
      (SELECT COUNT(*) FROM attendance a WHERE a.student_id = s.id AND a.status IN ('present','late','absent','excused')) AS marked_count
    FROM students s WHERE ${where.join(' AND ')} ORDER BY s.name LIMIT ${Number(limit)}`, params)
}
export const getStudent = (id) => one('SELECT * FROM students WHERE id = ?', [id])
export const studentGroups = (id) => all(`SELECT g.*, e.id AS enrollment_id FROM enrollments e JOIN groups g ON g.id = e.group_id WHERE e.student_id = ? AND e.active = 1 ORDER BY g.name`, [id])

export function saveStudent (data) {
  if (data.id) {
    run(`UPDATE students SET name=?, phone=?, guardian_name=?, guardian_phone=?, school=?, grade=?, photo=?, notes=?, active=? WHERE id=?`,
      [data.name, data.phone || '', data.guardian_name || '', data.guardian_phone || '', data.school || '', data.grade || '', data.photo || '', data.notes || '', data.active ?? 1, data.id])
    return data.id
  }
  const code = data.code || nextStudentCode()
  return insert(`INSERT INTO students(code,name,phone,guardian_name,guardian_phone,school,grade,photo,notes) VALUES(?,?,?,?,?,?,?,?,?)`,
    [code, data.name, data.phone || '', data.guardian_name || '', data.guardian_phone || '', data.school || '', data.grade || '', data.photo || '', data.notes || ''])
}
export function archiveStudent (id) { run('UPDATE students SET active = 0 WHERE id = ?', [id]) }

/* ---------------- groups ---------------- */
export function listGroups () {
  return all(`
    SELECT g.*,
      (SELECT COUNT(*) FROM enrollments e WHERE e.group_id = g.id AND e.active = 1) AS enrolled,
      (SELECT COUNT(*) FROM sessions s WHERE s.group_id = g.id) AS sessions_count
    FROM groups g WHERE g.active = 1 ORDER BY g.name`)
}
export const getGroup = (id) => one('SELECT * FROM groups WHERE id = ?', [id])
export function saveGroup (data) {
  if (data.id) {
    run(`UPDATE groups SET name=?, subject=?, grade=?, teacher=?, day_of_week=?, time=?, room=?, monthly_price=?, capacity=?, color=? WHERE id=?`,
      [data.name, data.subject || '', data.grade || '', data.teacher || '', Number(data.day_of_week ?? 6), data.time || '', data.room || '', Number(data.monthly_price || 0), Number(data.capacity || 20), data.color || 'teal', data.id])
    return data.id
  }
  return insert(`INSERT INTO groups(name,subject,grade,teacher,day_of_week,time,room,monthly_price,capacity,color) VALUES(?,?,?,?,?,?,?,?,?,?)`,
    [data.name, data.subject || '', data.grade || '', data.teacher || '', Number(data.day_of_week ?? 6), data.time || '', data.room || '', Number(data.monthly_price || 0), Number(data.capacity || 20), data.color || 'teal'])
}
export function archiveGroup (id) { run('UPDATE groups SET active = 0 WHERE id = ?', [id]) }
export const groupRoster = (groupId) => all(`SELECT s.*, e.id AS enrollment_id FROM enrollments e JOIN students s ON s.id = e.student_id WHERE e.group_id = ? AND e.active = 1 AND s.active = 1 ORDER BY s.name`, [groupId])
export function addToGroup (groupId, studentId) {
  const ex = one('SELECT id FROM enrollments WHERE group_id = ? AND student_id = ?', [groupId, studentId])
  if (ex) run('UPDATE enrollments SET active = 1 WHERE id = ?', [ex.id])
  else insert('INSERT INTO enrollments(group_id, student_id) VALUES(?,?)', [groupId, studentId])
}
export const removeFromGroup = (groupId, studentId) => run('UPDATE enrollments SET active = 0 WHERE group_id = ? AND student_id = ?', [groupId, studentId])

/* ---------------- sessions & attendance ---------------- */
export function ensureSession (groupId, date) {
  const ex = one('SELECT * FROM sessions WHERE group_id = ? AND date = ?', [groupId, date])
  if (ex) return ex
  const g = getGroup(groupId)
  const id = insert('INSERT INTO sessions(group_id, date, time) VALUES(?,?,?)', [groupId, date, g?.time || ''])
  return one('SELECT * FROM sessions WHERE id = ?', [id])
}
export function ensureSessionsForDate (date) {
  const wd = dateToWeekday(date)
  const groups = all('SELECT * FROM groups WHERE active = 1 AND day_of_week = ?', [wd])
  for (const g of groups) ensureSession(g.id, date)
  return groups.length
}
export function sessionsForDate (date) {
  ensureSessionsForDate(date)
  return all(`
    SELECT s.id, s.date, s.time, g.id AS group_id, g.name, g.subject, g.grade, g.room, g.color,
      (SELECT COUNT(*) FROM enrollments e WHERE e.group_id = g.id AND e.active = 1) AS total,
      (SELECT COUNT(*) FROM attendance a WHERE a.session_id = s.id AND a.status IN ('present','late')) AS present
    FROM sessions s JOIN groups g ON g.id = s.group_id WHERE s.date = ? ORDER BY g.time, g.name`, [date])
}
export function sessionRoster (sessionId) {
  const s = one(`SELECT s.*, g.name AS group_name, g.subject, g.grade, g.room FROM sessions s JOIN groups g ON g.id = s.group_id WHERE s.id = ?`, [sessionId])
  if (!s) return { session: null, students: [] }
  const students = all(`
    SELECT st.id, st.name, st.code, st.phone, st.guardian_phone, st.grade, st.photo,
           a.status, a.source, a.at
    FROM enrollments e JOIN students st ON st.id = e.student_id
    LEFT JOIN attendance a ON a.session_id = ? AND a.student_id = st.id
    WHERE e.group_id = ? AND e.active = 1 AND st.active = 1 ORDER BY st.name`, [sessionId, s.group_id])
  return { session: s, students }
}
export function setAttendance (sessionId, studentId, status, source = 'manual') {
  if (status === 'clear') return run('DELETE FROM attendance WHERE session_id = ? AND student_id = ?', [sessionId, studentId])
  const ex = one('SELECT id FROM attendance WHERE session_id = ? AND student_id = ?', [sessionId, studentId])
  if (ex) run('UPDATE attendance SET status = ?, source = ?, at = datetime(\'now\',\'localtime\') WHERE id = ?', [status, source, ex.id])
  else insert('INSERT INTO attendance(session_id, student_id, status, source) VALUES(?,?,?,?)', [sessionId, studentId, status, source])
}

/* shared by the desktop scanner and the phone app */
export function checkinByCode (sessionId, rawCode) {
  const code = String(rawCode || '').trim().replace(/^HS:/i, '')
  const session = one('SELECT * FROM sessions WHERE id = ?', [sessionId])
  if (!session) return { result: 'no_session' }
  const student = one('SELECT * FROM students WHERE upper(code) = upper(?) AND active = 1', [code])
  if (!student) return { result: 'unknown', code }
  const enrolled = one('SELECT 1 AS ok FROM enrollments WHERE group_id = ? AND student_id = ? AND active = 1', [session.group_id, student.id])
  if (!enrolled) return { result: 'not_enrolled', student: { id: student.id, name: student.name, code: student.code } }
  const prev = one('SELECT status FROM attendance WHERE session_id = ? AND student_id = ?', [sessionId, student.id])
  const wasIn = prev && (prev.status === 'present' || prev.status === 'late')
  setAttendance(sessionId, student.id, 'present', 'qr')
  return { result: wasIn ? 'already' : 'ok', student: { id: student.id, name: student.name, code: student.code }, prev: prev?.status || null }
}

export function attendanceForStudent (studentId, limit = 40) {
  return all(`SELECT a.status, a.source, a.at, s.date, g.name AS group_name
    FROM attendance a JOIN sessions s ON s.id = a.session_id JOIN groups g ON g.id = s.group_id
    WHERE a.student_id = ? ORDER BY s.date DESC LIMIT ${Number(limit)}`, [studentId])
}
export function attendanceRateByGroup () {
  return all(`
    SELECT g.id, g.name, g.color,
      (SELECT COUNT(*) FROM sessions ss WHERE ss.group_id = g.id) AS sessions_count,
      (SELECT COUNT(*) FROM attendance a JOIN sessions ss ON ss.id = a.session_id WHERE ss.group_id = g.id AND a.status IN ('present','late')) AS present,
      (SELECT COUNT(*) FROM attendance a JOIN sessions ss ON ss.id = a.session_id WHERE ss.group_id = g.id AND a.status <> 'excused') AS marked,
      (SELECT COUNT(*) FROM enrollments e WHERE e.group_id = g.id AND e.active = 1) AS enrolled
    FROM groups g WHERE g.active = 1 ORDER BY g.name`)
}
export function attendanceTrend (days = 7) {
  const out = []
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(todayStr(), -i)
    const r = one(`SELECT COUNT(*) AS marked, SUM(CASE WHEN a.status IN ('present','late') THEN 1 ELSE 0 END) AS present
      FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE s.date = ?`, [d])
    out.push({ date: d, marked: r?.marked || 0, present: r?.present || 0 })
  }
  return out
}

/* ---------------- exams ---------------- */
export function listExams (groupId = 0) {
  const where = groupId ? 'WHERE e.group_id = ?' : ''
  const params = groupId ? [groupId] : []
  return all(`SELECT e.*, g.name AS group_name, g.color,
    (SELECT COUNT(*) FROM marks m WHERE m.exam_id = e.id AND m.marks IS NOT NULL) AS entered,
    (SELECT COUNT(*) FROM enrollments en WHERE en.group_id = e.group_id AND en.active = 1) AS total,
    (SELECT ROUND(AVG(m.marks * 100.0 / e.max_marks), 1) FROM marks m WHERE m.exam_id = e.id AND m.marks IS NOT NULL) AS avg_pct
    FROM exams e JOIN groups g ON g.id = e.group_id ${where} ORDER BY e.date DESC, e.id DESC`, params)
}
export const getExam = (id) => one('SELECT e.*, g.name AS group_name FROM exams e JOIN groups g ON g.id = e.group_id WHERE e.id = ?', [id])
export function saveExam (data) {
  if (data.id) {
    run('UPDATE exams SET title=?, date=?, max_marks=?, pass_marks=? WHERE id=?', [data.title, data.date, Number(data.max_marks), Number(data.pass_marks), data.id])
    return data.id
  }
  return insert('INSERT INTO exams(group_id,title,date,max_marks,pass_marks) VALUES(?,?,?,?,?)',
    [data.group_id, data.title, data.date, Number(data.max_marks || 20), Number(data.pass_marks || 10)])
}
export const deleteExam = (id) => { run('DELETE FROM marks WHERE exam_id = ?', [id]); run('DELETE FROM exams WHERE id = ?', [id]) }
export function examRoster (examId) {
  const exam = getExam(examId)
  if (!exam) return { exam: null, rows: [] }
  const rows = all(`SELECT st.id, st.code, st.name, m.marks, m.note
    FROM enrollments e JOIN students st ON st.id = e.student_id
    LEFT JOIN marks m ON m.exam_id = ? AND m.student_id = st.id
    WHERE e.group_id = ? AND e.active = 1 AND st.active = 1 ORDER BY st.name`, [examId, exam.group_id])
  return { exam, rows }
}
export function setMark (examId, studentId, marks) {
  const v = marks === '' || marks === null || marks === undefined ? null : Number(marks)
  const ex = one('SELECT id FROM marks WHERE exam_id = ? AND student_id = ?', [examId, studentId])
  if (ex) run('UPDATE marks SET marks = ? WHERE id = ?', [v, ex.id])
  else insert('INSERT INTO marks(exam_id, student_id, marks) VALUES(?,?,?)', [examId, studentId, v])
}
export function examSummary (examId) {
  const exam = getExam(examId)
  if (!exam) return null
  const r = one(`SELECT COUNT(*) AS entered, AVG(m.marks) AS avg, MAX(m.marks) AS best, MIN(m.marks) AS worst,
      SUM(CASE WHEN m.marks >= ? THEN 1 ELSE 0 END) AS passed
    FROM marks m WHERE m.exam_id = ? AND m.marks IS NOT NULL`, [exam.pass_marks, examId])
  return { ...exam, entered: r.entered, avg: r.avg || 0, best: r.best || 0, worst: r.worst || 0, passed: r.passed || 0 }
}
export function studentExamHistory (studentId) {
  return all(`SELECT e.id, e.title, e.date, e.max_marks, e.pass_marks, m.marks, g.name AS group_name
    FROM marks m JOIN exams e ON e.id = m.exam_id JOIN groups g ON g.id = e.group_id
    WHERE m.student_id = ? AND m.marks IS NOT NULL ORDER BY e.date`, [studentId])
}

/* ---------------- payments ---------------- */
export function ensureMonth (month) {
  const rows = all(`SELECT e.student_id, e.group_id, g.monthly_price
    FROM enrollments e JOIN groups g ON g.id = e.group_id
    WHERE e.active = 1 AND g.active = 1`)
  for (const r of rows) {
    const ex = one('SELECT id FROM payments WHERE student_id = ? AND group_id = ? AND month = ?', [r.student_id, r.group_id, month])
    if (!ex) insert('INSERT INTO payments(student_id, group_id, month, amount, status) VALUES(?,?,?,?,?)', [r.student_id, r.group_id, month, r.monthly_price || 0, 'unpaid'])
  }
}
export function paymentsForMonth (month) {
  ensureMonth(month)
  return all(`SELECT p.*, s.name AS student_name, s.code, s.guardian_phone, s.phone, g.name AS group_name, g.color
    FROM payments p JOIN students s ON s.id = p.student_id JOIN groups g ON g.id = p.group_id
    WHERE p.month = ? AND s.active = 1 ORDER BY g.name, s.name`, [month])
}
export function setPayment (studentId, groupId, month, status, method = '') {
  ensureMonth(month)
  const p = one('SELECT * FROM payments WHERE student_id = ? AND group_id = ? AND month = ?', [studentId, groupId, month])
  if (!p) return null
  if (status === 'paid') {
    const receipt = p.receipt_no || `R-${month.replace('-', '')}-${String(p.id).padStart(4, '0')}`
    run(`UPDATE payments SET status='paid', paid_at=datetime('now','localtime'), method=?, receipt_no=? WHERE id=?`, [method || 'cash', receipt, p.id])
    return receipt
  }
  run(`UPDATE payments SET status=?, paid_at=NULL, receipt_no=NULL WHERE id=?`, [status, p.id])
  return null
}
export const getPayment = (id) => one(`SELECT p.*, s.name AS student_name, s.code, s.guardian_phone, g.name AS group_name
  FROM payments p JOIN students s ON s.id = p.student_id JOIN groups g ON g.id = p.group_id WHERE p.id = ?`, [id])
export const studentPayments = (studentId) => all(`SELECT p.*, g.name AS group_name FROM payments p JOIN groups g ON g.id = p.group_id WHERE p.student_id = ? ORDER BY p.month DESC`, [studentId])
export function revenueByMonth (months = 6) {
  const list = lastMonths(months)
  return list.map(m => {
    const r = one(`SELECT SUM(CASE WHEN status='paid' THEN amount ELSE 0 END) AS paid,
      SUM(CASE WHEN status<>'paid' THEN amount ELSE 0 END) AS due, COUNT(*) AS rows_count FROM payments WHERE month = ?`, [m])
    return { month: m, paid: r?.paid || 0, due: r?.due || 0, rows: r?.rows_count || 0 }
  })
}
export function monthTotals (month) {
  ensureMonth(month)
  const r = one(`SELECT SUM(CASE WHEN status='paid' THEN amount ELSE 0 END) AS paid,
    SUM(CASE WHEN status<>'paid' THEN amount ELSE 0 END) AS due,
    SUM(CASE WHEN status='paid' THEN 1 ELSE 0 END) AS paid_count,
    COUNT(*) AS total_count FROM payments WHERE month = ?`, [month])
  return { paid: r?.paid || 0, due: r?.due || 0, paidCount: r?.paid_count || 0, totalCount: r?.total_count || 0 }
}

/* ---------------- reports & follow-up ---------------- */
export function topStudents (limit = 8) {
  return all(`SELECT s.id, s.name, s.code, COUNT(m.id) AS exams, ROUND(AVG(m.marks * 100.0 / e.max_marks), 1) AS pct
    FROM marks m JOIN exams e ON e.id = m.exam_id JOIN students s ON s.id = m.student_id
    WHERE m.marks IS NOT NULL AND s.active = 1 GROUP BY s.id ORDER BY pct DESC LIMIT ${Number(limit)}`)
}
export function frequentAbsences (sinceDays = 30) {
  const since = addDays(todayStr(), -sinceDays)
  return all(`SELECT s.id, s.name, s.code, s.guardian_phone, COUNT(*) AS absences
    FROM attendance a JOIN sessions ss ON ss.id = a.session_id JOIN students s ON s.id = a.student_id
    WHERE a.status = 'absent' AND ss.date >= ? AND s.active = 1
    GROUP BY s.id HAVING COUNT(*) >= 1 ORDER BY absences DESC`, [since])
}
export function unpaidStudents (month) {
  ensureMonth(month)
  return all(`SELECT s.id, s.name, s.code, s.guardian_phone, SUM(p.amount) AS due, COUNT(*) AS items
    FROM payments p JOIN students s ON s.id = p.student_id
    WHERE p.month = ? AND p.status <> 'paid' AND s.active = 1 GROUP BY s.id ORDER BY due DESC`, [month])
}
export function dashboardStats (date = todayStr()) {
  const students = one('SELECT COUNT(*) AS n FROM students WHERE active = 1').n
  const groups = one('SELECT COUNT(*) AS n FROM groups WHERE active = 1').n
  const sessions = sessionsForDate(date)
  const marked = one(`SELECT COUNT(*) AS n, SUM(CASE WHEN a.status IN ('present','late') THEN 1 ELSE 0 END) AS p
    FROM attendance a JOIN sessions s ON s.id = a.session_id WHERE s.date = ?`, [date])
  const totals = monthTotals(monthStr())
  const absentToday = all(`SELECT s.name, s.code, s.guardian_phone, g.name AS group_name
    FROM attendance a JOIN sessions ss ON ss.id = a.session_id JOIN students s ON s.id = a.student_id JOIN groups g ON g.id = ss.group_id
    WHERE ss.date = ? AND a.status = 'absent' ORDER BY s.name`, [date])
  return {
    students, groups, sessions,
    todayMarked: marked?.n || 0,
    todayPresent: marked?.p || 0,
    todayRate: marked?.n ? Math.round((marked.p / marked.n) * 100) : 0,
    month: totals,
    absentToday
  }
}
export function studentProfile (id) {
  const student = getStudent(id)
  if (!student) return null
  const groups = studentGroups(id)
  const attendance = attendanceForStudent(id, 60)
  const marked = attendance.filter(a => a.status !== 'excused')
  const present = attendance.filter(a => a.status === 'present' || a.status === 'late').length
  const rate = marked.length ? Math.round((present / marked.length) * 100) : 0
  const absences30 = attendance.filter(a => a.status === 'absent' && a.date >= addDays(todayStr(), -30)).length
  const exams = studentExamHistory(id)
  const avgPct = exams.length ? Math.round(exams.reduce((s, e) => s + (e.marks / e.max_marks) * 100, 0) / exams.length) : null
  const payments = studentPayments(id)
  const due = payments.filter(p => p.status !== 'paid').reduce((s, p) => s + p.amount, 0)
  return { student, groups, attendance, rate, absences30, exams, avgPct, payments, due }
}

/* ---------------- demo data ---------------- */
export function seedDemo () {
  if (one('SELECT COUNT(*) AS n FROM students').n > 0) return false
  const g1 = saveGroup({ name: 'رياضيات ٣ ثانوي — السبت', subject: 'رياضيات', grade: 'الثالث الثانوي', teacher: 'أ. محمود', day_of_week: 6, time: '16:00', room: 'قاعة ١', monthly_price: 350, capacity: 18, color: 'teal' })
  const g2 = saveGroup({ name: 'فيزياء ٣ ثانوي — الأحد', subject: 'فيزياء', grade: 'الثالث الثانوي', teacher: 'أ. محمود', day_of_week: 0, time: '18:00', room: 'قاعة ٢', monthly_price: 300, capacity: 15, color: 'amber' })
  const g3 = saveGroup({ name: 'رياضيات ٢ ثانوي — الثلاثاء', subject: 'رياضيات', grade: 'الثاني الثانوي', teacher: 'أ. سارة', day_of_week: 2, time: '15:00', room: 'قاعة ١', monthly_price: 250, capacity: 20, color: 'ink' })
  const names = ['يوسف أحمد سيد', 'مريم خالد عبد الله', 'عمر مصطفى حسن', 'نور الدين سامي', 'حبيبة إبراهيم', 'أدهم شريف', 'سلمى وليد', 'كريم فتحي', 'مروان عادل', 'جنى هشام', 'زياد طارق', 'ملك أيمن', 'حمزة رضا', 'لينا عمرو']
  const ids = names.map((n, i) => saveStudent({ name: n, phone: `010${String(12345678 + i * 137).slice(0, 8)}`, guardian_name: 'ولي الأمر', guardian_phone: `011${String(23456789 + i * 211).slice(0, 8)}`, school: i % 2 ? 'مدرسة المنصورة الثانوية' : 'مدرسة طلخا الثانوية', grade: i < 9 ? 'الثالث الثانوي' : 'الثاني الثانوي' }))
  ids.slice(0, 9).forEach(id => addToGroup(g1, id))
  ids.slice(4, 12).forEach(id => addToGroup(g2, id))
  ids.slice(9).forEach(id => addToGroup(g3, id))
  const exam1 = saveExam({ group_id: g1, title: 'امتحان التفاضل — الوحدة ١', date: addDays(todayStr(), -18), max_marks: 20, pass_marks: 10 })
  const exam2 = saveExam({ group_id: g1, title: 'امتحان التكامل', date: addDays(todayStr(), -6), max_marks: 20, pass_marks: 10 })
  const exam3 = saveExam({ group_id: g2, title: 'امتحان الكهربية الساكنة', date: addDays(todayStr(), -9), max_marks: 15, pass_marks: 7 })
  const marksFor = (examId, list) => list.forEach((id, i) => setMark(examId, id, Math.min(20, 9 + ((i * 7 + examId) % 11))))
  marksFor(exam1, ids.slice(0, 9)); marksFor(exam2, ids.slice(0, 9)); marksFor(exam3, ids.slice(4, 12))
  const month = monthStr()
  ensureMonth(month)
  paymentsForMonth(month).slice(0, 12).forEach((p, i) => { if (i % 3 !== 2) setPayment(p.student_id, p.group_id, month, 'paid', 'cash') })
  // a few past sessions with attendance
  for (let d = 12; d >= 1; d--) {
    const date = addDays(todayStr(), -d)
    const wd = dateToWeekday(date)
    for (const g of [g1, g2, g3]) {
      const grp = getGroup(g)
      if (grp.day_of_week !== wd) continue
      const s = ensureSession(g, date)
      groupRoster(g).forEach((st, i) => {
        const r = (st.id * 7 + d * 3) % 10
        setAttendance(s.id, st.id, r === 0 ? 'absent' : r === 1 ? 'late' : 'present', 'manual')
      })
    }
  }
  return true
}
export function clearAllData () {
  for (const t of ['attendance', 'marks', 'exams', 'payments', 'enrollments', 'sessions', 'students', 'groups']) run(`DELETE FROM ${t}`)
  setSetting('next_code', '1001')
}

export function dumpAll () {
  const tables = ['settings', 'students', 'groups', 'enrollments', 'sessions', 'attendance', 'exams', 'marks', 'payments']
  const out = { app: 'hassa', version: 1, exported_at: new Date().toISOString() }
  for (const n of tables) out[n] = all(`SELECT * FROM ${n}`)
  return out
}
