import React, { useMemo } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Stat, Bars, Icon, Empty, Avatar } from '../components/ui.jsx'

export default function Dashboard () {
  const { t, money, fmtDate, setRoute, version } = useApp()
  const stats = useMemo(() => api.dashboardStats(), [version])
  const trend = useMemo(() => api.attendanceTrend(7), [version])
  const absences = useMemo(() => api.frequentAbsences(30), [version])
  const unpaid = useMemo(() => api.unpaidStudents(api.monthStr()), [version])

  const trendData = trend.map(d => ({
    label: d.date.slice(8),
    value: d.marked ? Math.round((d.present / d.marked) * 100) : 0
  }))

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_dashboard')}</h1>
          <div className='page-sub'>{fmtDate(api.todayStr())}</div>
        </div>
        <div className='head-actions'>
          <button className='btn' onClick={() => setRoute({ name: 'attendance' })}><Icon name='attendance' size={16} />{t('mark_attendance')}</button>
          <button className='btn btn-primary' onClick={() => setRoute({ name: 'students', new: 1 })}><Icon name='plus' size={16} />{t('new_student')}</button>
        </div>
      </div>

      <div className='grid g-4' style={{ marginBottom: 16 }}>
        <Stat label={t('students_count')} value={stats.students} foot={<span>{stats.groups} {t('groups')}</span>} />
        <Stat label={t('today_rate')} value={`${stats.todayRate}%`} accent='amber'
          foot={<span>{stats.todayPresent} / {stats.todayMarked} {t('attendance_marked')}</span>} />
        <Stat label={t('month_collected')} value={money(stats.month.paid)} accent='ink'
          foot={<span>{stats.month.paidCount} / {stats.month.totalCount}</span>} />
        <Stat label={t('month_due')} value={money(stats.month.due)} accent='danger'
          foot={<span>{unpaid.length} {t('students')}</span>} />
      </div>

      <div className='grid g-2' style={{ marginBottom: 16 }}>
        <div className='card'>
          <div className='card-head'>
            <div className='card-title'>{t('today_sessions')}</div>
            <div className='head-actions'>
              <button className='btn btn-sm btn-ghost' onClick={() => setRoute({ name: 'attendance' })}>{t('view_all')}</button>
            </div>
          </div>
          {stats.sessions.length === 0
            ? <Empty title={t('no_sessions_today')} sub={t('no_groups')} />
            : (
              <div>
                {stats.sessions.map(s => (
                  <div className='att-row' key={s.id}>
                    <span className={`dot dot-${s.color || 'teal'}`} />
                    <div style={{ minWidth: 0 }}>
                      <div className='person-name'>{s.name}</div>
                      <div className='person-sub'>{s.time} · {s.room || '—'}</div>
                    </div>
                    <div className='right small muted'>{s.present} / {s.total}</div>
                    <button className='btn btn-sm' onClick={() => setRoute({ name: 'attendance', sessionId: s.id })}>{t('open')}</button>
                  </div>
                ))}
              </div>
            )}
        </div>

        <div className='card'>
          <div className='card-head'><div className='card-title'>{t('last_7_days')}</div></div>
          <div className='card-body'>
            {stats.todayMarked === 0 && trend.every(d => d.marked === 0)
              ? <Empty title={t('no_data')} sub={t('add_first_group')} />
              : <Bars data={trendData} fmt={(v) => `${v}%`} />}
            {stats.absentToday.length > 0 && (
              <>
                <div className='divider' />
                <div className='small muted' style={{ marginBottom: 6 }}>{t('absent')} — {t('today')}</div>
                <div className='row'>
                  {stats.absentToday.slice(0, 6).map((a, i) => (
                    <span className='pill' key={i}><span className='dot dot-amber' />{a.name}</span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className='grid g-2'>
        <div className='card'>
          <div className='card-head'>
            <div className='card-title'>{t('follow_needed')}</div>
            <div className='head-actions'><button className='btn btn-sm btn-ghost' onClick={() => setRoute({ name: 'followup' })}>{t('view_all')}</button></div>
          </div>
          {absences.length === 0 && unpaid.length === 0
            ? <Empty title={t('all_good')} />
            : (
              <div>
                {absences.slice(0, 4).map(a => (
                  <div className='att-row' key={`a${a.id}`} style={{ cursor: 'pointer' }} onClick={() => setRoute({ name: 'students', studentId: a.id })}>
                    <Avatar name={a.name} />
                    <div style={{ minWidth: 0 }}>
                      <div className='person-name'>{a.name}</div>
                      <div className='person-sub'>{t('frequent_absence')}</div>
                    </div>
                    <span className='badge badge-danger right'>{a.absences}</span>
                  </div>
                ))}
                {unpaid.slice(0, 4).map(u => (
                  <div className='att-row' key={`u${u.id}`} style={{ cursor: 'pointer' }} onClick={() => setRoute({ name: 'students', studentId: u.id })}>
                    <Avatar name={u.name} />
                    <div style={{ minWidth: 0 }}>
                      <div className='person-name'>{u.name}</div>
                      <div className='person-sub'>{t('unpaid_month')}</div>
                    </div>
                    <span className='badge badge-warn right'>{money(u.due)}</span>
                  </div>
                ))}
              </div>
            )}
        </div>

        <div className='card'>
          <div className='card-head'><div className='card-title'>{t('quick_actions')}</div></div>
          <div className='card-body grid g-2' style={{ gap: 10 }}>
            {[
              ['students', 'plus', 'new_student'],
              ['groups', 'groups', 'new_group'],
              ['attendance', 'qr', 'scan'],
              ['exams', 'exams', 'new_exam'],
              ['payments', 'payments', 'add_payment'],
              ['reports', 'reports', 'reports_title']
            ].map(([r, ic, label]) => (
              <button key={r} className='btn' style={{ justifyContent: 'flex-start', height: 44 }} onClick={() => setRoute({ name: r })}>
                <Icon name={ic} size={16} />{t(label)}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
