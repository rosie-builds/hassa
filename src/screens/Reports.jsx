import React, { useMemo } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Bars, Empty, Progress, Avatar, Icon } from '../components/ui.jsx'

function download (name, text, type = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000)
}

export default function Reports () {
  const { t, money, fmtMonth, version, setRoute } = useApp()
  const byGroup = useMemo(() => api.attendanceRateByGroup(), [version])
  const revenue = useMemo(() => api.revenueByMonth(6), [version])
  const top = useMemo(() => api.topStudents(8), [version])
  const totals = useMemo(() => api.monthTotals(api.monthStr()), [version])

  const exportGroups = () => {
    const head = ['group', 'sessions', 'present', 'marked', 'rate']
    const lines = [head.join(',')].concat(byGroup.map(g => {
      const rate = g.marked ? Math.round((g.present / g.marked) * 100) : 0
      return [JSON.stringify(g.name), g.sessions_count, g.present, g.marked, rate].join(',')
    }))
    download('hassa-attendance.csv', '\ufeff' + lines.join('\n'))
  }
  const exportRevenue = () => {
    const lines = [['month', 'paid', 'due'].join(',')].concat(revenue.map(r => [r.month, r.paid, r.due].join(',')))
    download('hassa-revenue.csv', '\ufeff' + lines.join('\n'))
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_reports')}</h1>
          <div className='page-sub'>{t('attendance_rate')} · {t('revenue')} · {t('top_students')}</div>
        </div>
        <div className='head-actions'>
          <button className='btn' onClick={exportGroups}><Icon name='download' size={15} />{t('export_csv')}</button>
          <button className='btn btn-primary' onClick={() => window.print()}><Icon name='print' size={15} />{t('print')}</button>
        </div>
      </div>

      <div className='grid g-2' style={{ marginBottom: 16 }}>
        <div className='card'>
          <div className='card-head'><div className='card-title'>{t('group_attendance')}</div></div>
          <div className='card-body'>
            {byGroup.length === 0 ? <Empty title={t('no_data')} /> : byGroup.map(g => {
              const rate = g.marked ? Math.round((g.present / g.marked) * 100) : 0
              return (
                <div key={g.id} style={{ marginBottom: 12 }}>
                  <div className='row' style={{ justifyContent: 'space-between', marginBottom: 5 }}>
                    <span className='small'><span className={`dot dot-${g.color || 'teal'}`} style={{ marginInlineEnd: 7 }} />{g.name}</span>
                    <span className='small num muted'>{g.present}/{g.marked} · {rate}%</span>
                  </div>
                  <Progress value={rate} tone={rate < 60 ? 'danger' : rate < 80 ? 'amber' : ''} />
                </div>
              )
            })}
          </div>
        </div>

        <div className='card'>
          <div className='card-head'>
            <div className='card-title'>{t('monthly_revenue')}</div>
            <div className='head-actions'>
              <button className='btn btn-sm btn-ghost' onClick={exportRevenue}>{t('export_csv')}</button>
            </div>
          </div>
          <div className='card-body'>
            <Bars data={revenue.map(r => ({ label: fmtMonth(r.month).split(' ')[0].slice(0, 4), value: r.paid }))} fmt={money} />
            <div className='divider' />
            <div className='kpi-line'><span className='muted'>{t('collected')} — {fmtMonth(api.monthStr())}</span><span className='num'>{money(totals.paid)}</span></div>
            <div className='kpi-line'><span className='muted'>{t('remaining')}</span><span className='num'>{money(totals.due)}</span></div>
          </div>
        </div>
      </div>

      <div className='card card-flush'>
        <div className='card-head'><div className='card-title'>{t('top_students')}</div></div>
        {top.length === 0 ? <Empty title={t('no_marks_yet')} /> : (
          <div className='tbl-wrap'>
            <table className='tbl'>
              <thead><tr><th>#</th><th>{t('student')}</th><th>{t('exams')}</th><th>{t('avg_pct')}</th><th></th></tr></thead>
              <tbody>
                {top.map((s, i) => (
                  <tr key={s.id} className='clickable' onClick={() => setRoute({ name: 'students', studentId: s.id })}>
                    <td className='num muted'>{i + 1}</td>
                    <td>
                      <div className='person'><Avatar name={s.name} /><div><div className='person-name'>{s.name}</div><div className='person-sub'>{s.code}</div></div></div>
                    </td>
                    <td className='num small'>{s.exams}</td>
                    <td style={{ width: 180 }}>
                      <div className='row' style={{ gap: 8, flexWrap: 'nowrap' }}>
                        <Progress value={s.pct} />
                        <span className='small num'>{s.pct}%</span>
                      </div>
                    </td>
                    <td></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  )
}
