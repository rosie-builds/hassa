import React, { useEffect, useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Modal, Field, Icon, Avatar, StatusBadge, Empty, Progress, PrintModal, StudentQrCard } from '../components/ui.jsx'

const GRADES = ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي', 'الثالث الإعدادي', 'الثاني الإعدادي', 'السادس الابتدائي']

export default function Students ({ route }) {
  const { t, money, fmtDate, bump, toast, version } = useApp()
  const [q, setQ] = useState(route.q || '')
  const [groupId, setGroupId] = useState(0)
  const [grade, setGrade] = useState('')
  const [form, setForm] = useState(null)
  const [detailId, setDetailId] = useState(route.studentId || 0)
  const [printFor, setPrintFor] = useState(null)

  const groups = useMemo(() => api.listGroups(), [version])
  const rows = useMemo(() => api.listStudents({ q, groupId, grade }), [q, groupId, grade, version])

  const blank = () => ({ name: '', phone: '', guardian_name: '', guardian_phone: '', school: '', grade: '', notes: '', groups: [] })
  useEffect(() => { if (route.new) setForm(blank()) }, [])

  const openEdit = (s) => {
    const gs = api.studentGroups(s.id).map(g => g.id)
    setForm({ ...s, groups: gs })
    setDetailId(0)
  }
  const save = () => {
    if (!form.name?.trim()) return toast(t('name'), 'err')
    const id = api.saveStudent(form)
    for (const gid of form.groups || []) api.addToGroup(gid, id)
    for (const g of api.studentGroups(id)) if (!(form.groups || []).includes(g.id)) api.removeFromGroup(g.id, id)
    setForm(null); bump(); toast(t('saved'))
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_students')}</h1>
          <div className='page-sub'>{rows.length} {t('student')}</div>
        </div>
        <div className='head-actions'>
          <div className='search'><Icon name='search' size={15} />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder={`${t('search')}…`} />
          </div>
          <select className='select' style={{ width: 150 }} value={grade} onChange={e => setGrade(e.target.value)}>
            <option value=''>{t('filter_grade')}</option>
            {GRADES.map(g => <option key={g} value={g}>{g}</option>)}
          </select>
          <select className='select' style={{ width: 170 }} value={groupId} onChange={e => setGroupId(Number(e.target.value))}>
            <option value={0}>{t('filter_group')}</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <button className='btn btn-primary' onClick={() => setForm(blank())}><Icon name='plus' size={16} />{t('new_student')}</button>
        </div>
      </div>

      <div className='card card-flush'>
        {rows.length === 0
          ? <Empty title={t('no_students')} sub={t('add_first_student')}
            action={<button className='btn btn-primary' onClick={() => setForm(blank())}>{t('new_student')}</button>} />
          : (
            <div className='tbl-wrap'>
              <table className='tbl'>
                <thead>
                  <tr>
                    <th>{t('student')}</th><th>{t('grade')}</th><th>{t('groups')}</th>
                    <th>{t('guardian_phone')}</th><th>{t('attendance')}</th><th></th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(s => {
                    const rate = s.marked_count ? Math.round((s.present_count / s.marked_count) * 100) : null
                    return (
                      <tr key={s.id} className='clickable' onClick={() => setDetailId(s.id)}>
                        <td>
                          <div className='person'>
                            <Avatar name={s.name} photo={s.photo} />
                            <div style={{ minWidth: 0 }}>
                              <div className='person-name'>{s.name}</div>
                              <div className='person-sub'>{s.code}</div>
                            </div>
                          </div>
                        </td>
                        <td className='small'>{s.grade || '—'}</td>
                        <td className='small'>{s.group_names || <span className='muted'>{t('no_group')}</span>}</td>
                        <td className='num small' dir='ltr' style={{ textAlign: 'start' }}>{s.guardian_phone || '—'}</td>
                        <td style={{ width: 140 }}>
                          {rate === null ? <span className='muted small'>—</span> : (
                            <div className='row' style={{ gap: 8, flexWrap: 'nowrap' }}>
                              <Progress value={rate} tone={rate < 60 ? 'danger' : rate < 80 ? 'amber' : ''} />
                              <span className='small num'>{rate}%</span>
                            </div>
                          )}
                        </td>
                        <td style={{ width: 90 }}>
                          <button className='btn btn-sm' onClick={(e) => { e.stopPropagation(); openEdit(s) }}>{t('edit')}</button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
      </div>

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? t('edit_student') : t('new_student')}
        sub={form?.id ? form.code : undefined}
        footer={<>
          <button className='btn' onClick={() => setForm(null)}>{t('cancel')}</button>
          {form?.id && <button className='btn btn-danger' onClick={() => { api.archiveStudent(form.id); setForm(null); bump(); toast(t('deleted')) }}>{t('delete')}</button>}
          <button className='btn btn-primary' onClick={save}>{t('save')}</button>
        </>}>
        {form && (
          <div className='stack'>
            <div className='form-grid'>
              <Field label={t('name')} className='full'><input className='input' value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
              <Field label={t('phone')}><input className='input' dir='ltr' value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} /></Field>
              <Field label={t('grade')}>
                <select className='select' value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })}>
                  <option value=''>—</option>{GRADES.map(g => <option key={g} value={g}>{g}</option>)}
                </select>
              </Field>
              <Field label={t('guardian_name')}><input className='input' value={form.guardian_name} onChange={e => setForm({ ...form, guardian_name: e.target.value })} /></Field>
              <Field label={t('guardian_phone')}><input className='input' dir='ltr' value={form.guardian_phone} onChange={e => setForm({ ...form, guardian_phone: e.target.value })} /></Field>
              <Field label={t('school')} className='full'><input className='input' value={form.school} onChange={e => setForm({ ...form, school: e.target.value })} /></Field>
              <Field label={t('notes')} className='full'><textarea className='textarea' value={form.notes} onChange={e => setForm({ ...form, notes: e.target.value })} /></Field>
            </div>
            <div>
              <div className='label' style={{ marginBottom: 8 }}>{t('groups')}</div>
              <div className='row'>
                {groups.length === 0 && <span className='muted small'>{t('no_groups')}</span>}
                {groups.map(g => {
                  const on = (form.groups || []).includes(g.id)
                  return (
                    <button key={g.id} className={`btn btn-sm ${on ? 'btn-primary' : ''}`}
                      onClick={() => setForm({ ...form, groups: on ? form.groups.filter(x => x !== g.id) : [...(form.groups || []), g.id] })}>
                      {on && <Icon name='check' size={13} />}{g.name}
                    </button>
                  )
                })}
              </div>
            </div>
          </div>
        )}
      </Modal>

      {detailId > 0 && <StudentDetail id={detailId} onClose={() => setDetailId(0)} onEdit={openEdit} onPrint={setPrintFor} />}

      <PrintModal open={!!printFor} onClose={() => setPrintFor(null)} title={t('student_card')} t={t}>
        {printFor && <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}><StudentQrCard student={printFor} centre={api.settings.get('centre_name', '')} t={t} /></div>}
      </PrintModal>
    </>
  )
}

function StudentDetail ({ id, onClose, onEdit, onPrint }) {
  const { t, money, fmtDate } = useApp()
  const [tab, setTab] = useState('info')
  const p = useMemo(() => api.studentProfile(id), [id])
  if (!p) return null
  const { student, groups, attendance, rate, absences30, exams, avgPct, payments, due } = p
  return (
    <Modal open onClose={onClose} title={student.name} sub={`${student.code} · ${student.grade || ''}`} size='wide'
      footer={<>
        <button className='btn' onClick={onClose}>{t('close')}</button>
        <button className='btn' onClick={() => onPrint(student)}><Icon name='qr' size={15} />{t('student_card')}</button>
        <button className='btn btn-primary' onClick={() => onEdit(student)}>{t('edit')}</button>
      </>}>
      <div className='row' style={{ marginBottom: 14 }}>
        <Avatar name={student.name} photo={student.photo} size='lg' />
        <div>
          <div style={{ fontWeight: 700, fontSize: 16 }}>{student.name}</div>
          <div className='small muted'>{student.school || '—'}</div>
        </div>
        <div className='right row' style={{ gap: 8 }}>
          <span className='pill'><Icon name='clock' size={13} />{t('attendance_rate')}: {rate}%</span>
          {absences30 > 0 && <span className='badge badge-warn'>{t('absences_30')}: {absences30}</span>}
          {due > 0 && <span className='badge badge-danger'>{t('unpaid')}: {money(due)}</span>}
        </div>
      </div>

      <div className='tabs'>
        {[['info', 'student_details'], ['att', 'attendance'], ['ex', 'exams'], ['pay', 'payments']].map(([k, l]) => (
          <button key={k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>{t(l)}</button>
        ))}
      </div>

      {tab === 'info' && (
        <div className='grid g-2'>
          <div className='card card-pad'>
            <div className='kpi-line'><span className='muted'>{t('phone')}</span><span dir='ltr'>{student.phone || '—'}</span></div>
            <div className='kpi-line'><span className='muted'>{t('guardian_name')}</span><span>{student.guardian_name || '—'}</span></div>
            <div className='kpi-line'><span className='muted'>{t('guardian_phone')}</span>
              <span dir='ltr'>{student.guardian_phone || '—'}
                {student.guardian_phone && <a className='btn btn-sm' style={{ marginInlineStart: 8 }} href={`tel:${student.guardian_phone}`}><Icon name='followup' size={12} />{t('call_guardian')}</a>}
              </span>
            </div>
            <div className='kpi-line'><span className='muted'>{t('school')}</span><span>{student.school || '—'}</span></div>
            <div className='kpi-line'><span className='muted'>{t('grade')}</span><span>{student.grade || '—'}</span></div>
            <div className='kpi-line'><span className='muted'>{t('notes')}</span><span className='small'>{student.notes || '—'}</span></div>
          </div>
          <div className='card card-pad'>
            <div className='label' style={{ marginBottom: 8 }}>{t('groups')}</div>
            {groups.length === 0 ? <div className='muted small'>{t('no_group')}</div> : groups.map(g => (
              <div className='list-row' key={g.id}>
                <span className={`dot dot-${g.color || 'teal'}`} />
                <div style={{ minWidth: 0 }}>
                  <div className='person-name'>{g.name}</div>
                  <div className='person-sub'>{g.time} · {g.room}</div>
                </div>
                <span className='small muted right'>{money(g.monthly_price)}</span>
              </div>
            ))}
            <div className='divider' />
            <div className='kpi-line'><span className='muted'>{t('avg_marks')}</span><span>{avgPct === null ? '—' : `${avgPct}%`}</span></div>
            <div className='kpi-line'><span className='muted'>{t('exams')}</span><span>{exams.length}</span></div>
          </div>
        </div>
      )}

      {tab === 'att' && (
        attendance.length === 0 ? <Empty title={t('no_data')} /> : (
          <div className='card card-flush'>
            <div className='tbl-wrap'><table className='tbl'>
              <thead><tr><th>{t('date')}</th><th>{t('group')}</th><th>{t('status')}</th><th>{t('time')}</th></tr></thead>
              <tbody>
                {attendance.map((a, i) => (
                  <tr key={i}>
                    <td className='small'>{fmtDate(a.date)}</td>
                    <td className='small'>{a.group_name}</td>
                    <td><StatusBadge status={a.status} t={t} /></td>
                    <td className='small muted num'>{a.at?.slice(11, 16)}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )
      )}

      {tab === 'ex' && (
        exams.length === 0 ? <Empty title={t('no_marks_yet')} /> : (
          <div className='card card-flush'>
            <div className='tbl-wrap'><table className='tbl'>
              <thead><tr><th>{t('exam')}</th><th>{t('group')}</th><th>{t('date')}</th><th>{t('marks')}</th><th>%</th></tr></thead>
              <tbody>
                {exams.map(e => {
                  const pct = Math.round((e.marks / e.max_marks) * 100)
                  return (
                    <tr key={e.id}>
                      <td className='small'>{e.title}</td>
                      <td className='small'>{e.group_name}</td>
                      <td className='small muted'>{fmtDate(e.date)}</td>
                      <td className='num'>{e.marks} / {e.max_marks}</td>
                      <td><span className={`badge ${pct >= 50 ? 'badge-ok' : 'badge-danger'}`}>{pct}%</span></td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
          </div>
        )
      )}

      {tab === 'pay' && (
        payments.length === 0 ? <Empty title={t('no_data')} /> : (
          <div className='card card-flush'>
            <div className='tbl-wrap'><table className='tbl'>
              <thead><tr><th>{t('month')}</th><th>{t('group')}</th><th>{t('amount')}</th><th>{t('status')}</th><th>{t('receipt_no')}</th></tr></thead>
              <tbody>
                {payments.map(p => (
                  <tr key={p.id}>
                    <td className='small'>{p.month}</td>
                    <td className='small'>{p.group_name}</td>
                    <td className='num'>{money(p.amount)}</td>
                    <td><StatusBadge status={p.status} t={t} /></td>
                    <td className='small muted num'>{p.receipt_no || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          </div>
        )
      )}
    </Modal>
  )
}
