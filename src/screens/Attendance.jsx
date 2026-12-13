import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Modal, Icon, Avatar, Empty, Scanner } from '../components/ui.jsx'

export default function Attendance ({ route }) {
  const { t, fmtDate, bump, toast, version } = useApp()
  const [date, setDate] = useState(api.todayStr())
  const [groupId, setGroupId] = useState(route.groupId || 0)
  const [scanOpen, setScanOpen] = useState(false)
  const [feed, setFeed] = useState([])
  const [manual, setManual] = useState('')

  const groups = useMemo(() => api.listGroups(), [version])
  useEffect(() => { if (!groupId && groups[0]) setGroupId(groups[0].id) }, [groups.length])

  const session = useMemo(() => (groupId ? api.ensureSession(groupId, date) : null), [groupId, date])
  const board = useMemo(() => (session ? api.sessionRoster(session.id) : { students: [] }), [session?.id, version])
  const students = board.students
  const counts = {
    present: students.filter(s => s.status === 'present').length,
    late: students.filter(s => s.status === 'late').length,
    absent: students.filter(s => s.status === 'absent').length,
    excused: students.filter(s => s.status === 'excused').length,
    marked: students.filter(s => s.status).length
  }
  const rate = students.length ? Math.round(((counts.present + counts.late) / students.length) * 100) : 0

  const mark = (studentId, status) => {
    api.setAttendance(session.id, studentId, status, 'manual')
    bump()
  }
  const markAll = () => {
    students.filter(s => !s.status).forEach(s => api.setAttendance(session.id, s.id, 'present', 'manual'))
    bump(); toast(t('saved'))
  }
  const handleCode = (code) => {
    if (!session) return
    const r = api.checkinByCode(session.id, code)
    const msg = r.result === 'ok' ? `${r.student?.name || code}`
      : r.result === 'already' ? `${r.student?.name || code} — ${t('scan_already')}`
        : r.result === 'not_enrolled' ? `${code} — ${t('scan_not_enrolled')}`
          : `${code} — ${t('scan_unknown')}`
    setFeed(f => [{ id: Math.random(), text: msg, ok: r.result === 'ok', at: new Date() }, ...f].slice(0, 40))
    bump()
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_attendance')}</h1>
          <div className='page-sub'>{fmtDate(date)}</div>
        </div>
        <div className='head-actions'>
          <input className='input' type='date' style={{ width: 160 }} value={date} onChange={e => setDate(e.target.value)} />
          <select className='select' style={{ width: 240 }} value={groupId} onChange={e => setGroupId(Number(e.target.value))}>
            {groups.length === 0 && <option value={0}>{t('no_groups')}</option>}
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <button className='btn' onClick={markAll} disabled={!students.length}><Icon name='check' size={16} />{t('mark_all_present')}</button>
          <button className='btn btn-primary' onClick={() => setScanOpen(true)} disabled={!session}><Icon name='qr' size={16} />{t('scan')}</button>
        </div>
      </div>

      <div className='grid g-4' style={{ marginBottom: 16 }}>
        {[[t('present'), counts.present], [t('late'), counts.late], [t('absent'), counts.absent], [t('attendance_rate'), `${rate}%`]].map(([label, value], i) => (
          <div className='card card-pad' key={i}>
            <div className='stat-label'>{label}</div>
            <div className='stat-value' style={{ fontSize: 24 }}>{value}</div>
          </div>
        ))}
      </div>

      <div className='card card-flush'>
        {students.length === 0
          ? <Empty title={t('no_students_in_group')} sub={t('add_students')} />
          : (
            <>
              <div className='card-head'>
                <div className='card-title'>{board.session?.group_name}</div>
                <div className='head-actions small muted'>{counts.marked} / {students.length} {t('attendance_marked')}</div>
              </div>
              {students.map(s => (
                <div className='att-row' key={s.id}>
                  <Avatar name={s.name} photo={s.photo} />
                  <div style={{ minWidth: 0 }}>
                    <div className='person-name'>{s.name}</div>
                    <div className='person-sub'>{s.code}{s.source === 'qr' && <span className='badge badge-teal' style={{ marginInlineStart: 8 }}>QR</span>}</div>
                  </div>
                  <div className='actions'>
                    <span className='att-state'>{s.at ? s.at.slice(11, 16) : ''}</span>
                    <button className={`att-btn ${s.status === 'present' ? 'on-present' : ''}`} onClick={() => mark(s.id, 'present')}>{t('present')}</button>
                    <button className={`att-btn ${s.status === 'late' ? 'on-late' : ''}`} onClick={() => mark(s.id, 'late')}>{t('late')}</button>
                    <button className={`att-btn ${s.status === 'absent' ? 'on-absent' : ''}`} onClick={() => mark(s.id, 'absent')}>{t('absent')}</button>
                    <button className={`att-btn ${s.status === 'excused' ? 'on-excused' : ''}`} onClick={() => mark(s.id, 'excused')}>{t('excused')}</button>
                  </div>
                </div>
              ))}
            </>
          )}
      </div>

      <Modal open={scanOpen} onClose={() => setScanOpen(false)} title={t('scan')} sub={board.session?.group_name}
        footer={<button className='btn' onClick={() => setScanOpen(false)}>{t('close')}</button>}>
        <div className='stack'>
          <Scanner active={scanOpen} onCode={handleCode} t={t} />
          <div className='row'>
            <input className='input' style={{ flex: 1 }} placeholder={t('enter_code')} value={manual}
              onChange={e => setManual(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && manual.trim()) { handleCode(manual.trim()); setManual('') } }} />
            <button className='btn btn-primary' onClick={() => { if (manual.trim()) { handleCode(manual.trim()); setManual('') } }}>{t('add')}</button>
          </div>
          {feed.length > 0 && (
            <div className='scan-feed'>
              {feed.map(f => (
                <div className='scan-item' key={f.id}>
                  <span className={`dot ${f.ok ? 'dot-teal' : 'dot-amber'}`} />
                  <span>{f.text}</span>
                  <span className='right tiny muted num'>{f.at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </Modal>
    </>
  )
}
