import React, { useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Icon, Empty, Avatar } from '../components/ui.jsx'

export default function FollowUp () {
  const { t, money, fmtMonth, setRoute, version } = useApp()
  const [month, setMonth] = useState(api.monthStr())
  const absences = useMemo(() => api.frequentAbsences(30), [version])
  const unpaid = useMemo(() => api.unpaidStudents(month), [month, version])
  const months = useMemo(() => api.lastMonths(6).reverse(), [])
  const goStudent = (id) => setRoute({ name: 'students', studentId: id })

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_followup')}</h1>
          <div className='page-sub'>{t('frequent_absence')} · {t('unpaid_month')}</div>
        </div>
        <div className='head-actions'>
          <select className='select' style={{ width: 170 }} value={month} onChange={e => setMonth(e.target.value)}>
            {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
          </select>
        </div>
      </div>

      <div className='grid g-2'>
        <div className='card'>
          <div className='card-head'>
            <div className='card-title'>{t('frequent_absence')}</div>
            <div className='head-actions small muted'>{t('absences_30')}</div>
          </div>
          {absences.length === 0 ? <Empty title={t('all_good')} /> : absences.map(a => (
            <div className='att-row' key={a.id} style={{ cursor: 'pointer' }} onClick={() => goStudent(a.id)}>
              <Avatar name={a.name} />
              <div style={{ minWidth: 0 }}>
                <div className='person-name'>{a.name}</div>
                <div className='person-sub'>{a.code} · <span dir='ltr'>{a.guardian_phone}</span></div>
              </div>
              <span className='badge badge-danger right'>{a.absences}</span>
              <a className='btn btn-sm' href={`tel:${a.guardian_phone}`} onClick={e => e.stopPropagation()}><Icon name='followup' size={13} /></a>
            </div>
          ))}
        </div>

        <div className='card'>
          <div className='card-head'>
            <div className='card-title'>{t('unpaid_month')}</div>
            <div className='head-actions small muted'>{fmtMonth(month)}</div>
          </div>
          {unpaid.length === 0 ? <Empty title={t('all_good')} /> : unpaid.map(u => (
            <div className='att-row' key={u.id} style={{ cursor: 'pointer' }} onClick={() => goStudent(u.id)}>
              <Avatar name={u.name} />
              <div style={{ minWidth: 0 }}>
                <div className='person-name'>{u.name}</div>
                <div className='person-sub'>{u.code} · <span dir='ltr'>{u.guardian_phone}</span></div>
              </div>
              <span className='badge badge-warn right'>{money(u.due)}</span>
              <a className='btn btn-sm' href={`tel:${u.guardian_phone}`} onClick={e => e.stopPropagation()}><Icon name='followup' size={13} /></a>
            </div>
          ))}
        </div>
      </div>
    </>
  )
}
