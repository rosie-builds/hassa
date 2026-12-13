import React, { useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Modal, Field, Icon, Empty, Progress } from '../components/ui.jsx'

export default function Exams () {
  const { t, fmtDate, bump, toast, version } = useApp()
  const [form, setForm] = useState(null)
  const [marksFor, setMarksFor] = useState(null)
  const [groupId, setGroupId] = useState(0)
  const groups = useMemo(() => api.listGroups(), [version])
  const exams = useMemo(() => api.listExams(groupId), [groupId, version])

  const blank = () => ({ group_id: groups[0]?.id || 0, title: '', date: api.todayStr(), max_marks: 20, pass_marks: 10 })
  const save = () => {
    if (!form.title?.trim() || !form.group_id) return toast(t('exam_title'), 'err')
    api.saveExam(form); setForm(null); bump(); toast(t('saved'))
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_exams')}</h1>
          <div className='page-sub'>{exams.length} {t('exam')}</div>
        </div>
        <div className='head-actions'>
          <select className='select' style={{ width: 220 }} value={groupId} onChange={e => setGroupId(Number(e.target.value))}>
            <option value={0}>{t('all')}</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
          <button className='btn btn-primary' onClick={() => setForm(blank())} disabled={!groups.length}><Icon name='plus' size={16} />{t('new_exam')}</button>
        </div>
      </div>

      {exams.length === 0
        ? <div className='card'><Empty title={t('no_exams')} sub={t('new_exam')}
          action={<button className='btn btn-primary' disabled={!groups.length} onClick={() => setForm(blank())}>{t('new_exam')}</button>} /></div>
        : (
          <div className='grid g-auto'>
            {exams.map(e => (
              <div className='card' key={e.id}>
                <div className='card-pad'>
                  <div className='row' style={{ marginBottom: 6 }}>
                    <span className={`dot dot-${e.color || 'teal'}`} />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{e.title}</div>
                      <div className='small muted'>{e.group_name} · {fmtDate(e.date)}</div>
                    </div>
                  </div>
                  <div className='row small muted' style={{ gap: 14, margin: '10px 0' }}>
                    <span>{t('max_marks')}: {e.max_marks}</span>
                    <span>{t('pass_marks')}: {e.pass_marks}</span>
                    <span>{t('entered')}: {e.entered}/{e.total}</span>
                  </div>
                  <div className='row' style={{ justifyContent: 'space-between', marginBottom: 6 }}>
                    <span className='small muted'>{t('avg_pct')}</span>
                    <span className='num small'>{e.avg_pct ? `${e.avg_pct}%` : '—'}</span>
                  </div>
                  <Progress value={e.avg_pct || 0} tone={(e.avg_pct || 0) < 50 ? 'danger' : (e.avg_pct || 0) < 70 ? 'amber' : ''} />
                  <div className='row' style={{ marginTop: 14, gap: 6 }}>
                    <button className='btn btn-sm btn-primary' onClick={() => setMarksFor(e)}>{t('enter_marks')}</button>
                    <button className='btn btn-sm' onClick={() => setForm({ ...e })}>{t('edit')}</button>
                    <button className='btn btn-sm btn-danger' onClick={() => { api.deleteExam(e.id); bump(); toast(t('deleted')) }}>{t('delete')}</button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? t('edit_exam') : t('new_exam')}
        footer={<>
          <button className='btn' onClick={() => setForm(null)}>{t('cancel')}</button>
          <button className='btn btn-primary' onClick={save}>{t('save')}</button>
        </>}>
        {form && (
          <div className='form-grid'>
            <Field label={t('exam_title')} className='full'><input className='input' value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} autoFocus /></Field>
            <Field label={t('exam_group')}>
              <select className='select' value={form.group_id} onChange={e => setForm({ ...form, group_id: Number(e.target.value) })}>
                {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
              </select>
            </Field>
            <Field label={t('date')}><input className='input' type='date' value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></Field>
            <Field label={t('max_marks')}><input className='input' type='number' value={form.max_marks} onChange={e => setForm({ ...form, max_marks: e.target.value })} /></Field>
            <Field label={t('pass_marks')}><input className='input' type='number' value={form.pass_marks} onChange={e => setForm({ ...form, pass_marks: e.target.value })} /></Field>
          </div>
        )}
      </Modal>

      {marksFor && <MarksModal exam={marksFor} onClose={() => { setMarksFor(null); bump() }} />}
    </>
  )
}

function MarksModal ({ exam, onClose }) {
  const { t, fmtDate, toast } = useApp()
  const [v, setV] = useState(0)
  const data = useMemo(() => api.examRoster(exam.id), [exam.id, v])
  const summary = useMemo(() => api.examSummary(exam.id), [exam.id, v])
  const [vals, setVals] = useState(() => Object.fromEntries(api.examRoster(exam.id).rows.map(r => [r.id, r.marks ?? ''])))

  const setVal = (studentId, value) => {
    setVals(s => ({ ...s, [studentId]: value }))
    api.setMark(exam.id, studentId, value)
    setV(x => x + 1)
  }
  const passPct = Math.round((exam.pass_marks / exam.max_marks) * 100)

  return (
    <Modal open onClose={onClose} title={exam.title} sub={`${exam.group_name} · ${fmtDate(exam.date)} · ${t('max_marks')} ${exam.max_marks}`} size='wide'
      footer={<button className='btn btn-primary' onClick={() => { toast(t('saved')); onClose() }}>{t('save')}</button>}>
      <div className='grid g-4' style={{ marginBottom: 14 }}>
        <div className='card card-pad'><div className='stat-label'>{t('entered')}</div><div className='stat-value' style={{ fontSize: 20 }}>{summary?.entered || 0} / {data.rows.length}</div></div>
        <div className='card card-pad'><div className='stat-label'>{t('avg')}</div><div className='stat-value' style={{ fontSize: 20 }}>{summary ? Number(summary.avg).toFixed(1) : '—'}</div></div>
        <div className='card card-pad'><div className='stat-label'>{t('best')}</div><div className='stat-value' style={{ fontSize: 20 }}>{summary?.best || '—'}</div></div>
        <div className='card card-pad'><div className='stat-label'>{t('passed_count')}</div><div className='stat-value' style={{ fontSize: 20 }}>{summary?.passed || 0}</div></div>
      </div>
      {data.rows.length === 0
        ? <Empty title={t('no_students_in_group')} />
        : (
          <div className='card card-flush'>
            <div className='tbl-wrap'><table className='tbl'>
              <thead><tr><th>{t('student')}</th><th style={{ width: 120 }}>{t('marks')}</th><th style={{ width: 90 }}>%</th><th style={{ width: 100 }}>{t('status')}</th></tr></thead>
              <tbody>
                {data.rows.map(r => {
                  const pct = r.marks === null || r.marks === '' ? null : Math.round((r.marks / exam.max_marks) * 100)
                  return (
                    <tr key={r.id}>
                      <td><div className='person'><div><div className='person-name'>{r.name}</div><div className='person-sub'>{r.code}</div></div></div></td>
                      <td>
                        <input className='input' type='number' min='0' max={exam.max_marks} step='0.5' style={{ height: 34, width: 90 }}
                          value={vals[r.id] ?? ''} onChange={e => setVal(r.id, e.target.value)} />
                      </td>
                      <td className='num small'>{pct === null ? '—' : `${pct}%`}</td>
                      <td>{pct === null ? <span className='muted small'>—</span> : <span className={`badge ${pct >= passPct ? 'badge-ok' : 'badge-danger'}`}>{pct >= passPct ? t('pass') : t('fail')}</span>}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table></div>
          </div>
        )}
    </Modal>
  )
}
