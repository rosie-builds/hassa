import React, { useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Modal, Icon, Empty, StatusBadge, PrintModal, Avatar } from '../components/ui.jsx'

export default function Payments () {
  const { t, money, fmtMonth, bump, toast, version } = useApp()
  const [month, setMonth] = useState(api.monthStr())
  const [groupId, setGroupId] = useState(0)
  const [receipt, setReceipt] = useState(null)
  const groups = useMemo(() => api.listGroups(), [version])
  const rows = useMemo(() => api.paymentsForMonth(month), [month, version])
  const totals = useMemo(() => api.monthTotals(month), [month, version])
  const months = useMemo(() => api.lastMonths(6).reverse(), [])

  const filtered = groupId ? rows.filter(r => r.group_id === groupId) : rows

  const collect = (row) => {
    const r = api.setPayment(row.student_id, row.group_id, month, 'paid', 'cash')
    bump(); toast(t('saved'))
    if (r) setReceipt({ ...row, receipt_no: r, paid_at: new Date().toISOString().slice(0, 16).replace('T', ' ') })
  }
  const uncollect = (row) => { api.setPayment(row.student_id, row.group_id, month, 'unpaid'); bump(); toast(t('saved')) }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_payments')}</h1>
          <div className='page-sub'>{fmtMonth(month)}</div>
        </div>
        <div className='head-actions'>
          <select className='select' style={{ width: 170 }} value={month} onChange={e => setMonth(e.target.value)}>
            {months.map(m => <option key={m} value={m}>{fmtMonth(m)}</option>)}
          </select>
          <select className='select' style={{ width: 200 }} value={groupId} onChange={e => setGroupId(Number(e.target.value))}>
            <option value={0}>{t('all')}</option>
            {groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
          </select>
        </div>
      </div>

      <div className='grid g-3' style={{ marginBottom: 16 }}>
        <div className='card stat'><div className='stat-accent' /><div className='stat-label'>{t('collected')}</div><div className='stat-value'>{money(totals.paid)}</div><div className='stat-foot'>{totals.paidCount} / {totals.totalCount}</div></div>
        <div className='card stat'><div className='stat-accent amber' /><div className='stat-label'>{t('remaining')}</div><div className='stat-value'>{money(totals.due)}</div><div className='stat-foot'>{totals.totalCount - totals.paidCount} {t('student')}</div></div>
        <div className='card stat'><div className='stat-accent ink' /><div className='stat-label'>{t('total')}</div><div className='stat-value'>{money(totals.paid + totals.due)}</div><div className='stat-foot'>{fmtMonth(month)}</div></div>
      </div>

      <div className='card card-flush'>
        {filtered.length === 0
          ? <Empty title={t('no_data')} sub={t('add_first_group')} />
          : (
            <div className='tbl-wrap'>
              <table className='tbl'>
                <thead>
                  <tr><th>{t('student')}</th><th>{t('group')}</th><th>{t('amount')}</th><th>{t('status')}</th><th>{t('receipt_no')}</th><th></th></tr>
                </thead>
                <tbody>
                  {filtered.map(r => (
                    <tr key={r.id}>
                      <td>
                        <div className='person'>
                          <Avatar name={r.student_name} />
                          <div><div className='person-name'>{r.student_name}</div><div className='person-sub'>{r.code}</div></div>
                        </div>
                      </td>
                      <td className='small'>{r.group_name}</td>
                      <td className='num'>{money(r.amount)}</td>
                      <td><StatusBadge status={r.status} t={t} /></td>
                      <td className='small muted num'>{r.receipt_no || '—'}</td>
                      <td style={{ width: 150 }}>
                        {r.status === 'paid'
                          ? <div className='row' style={{ gap: 6 }}>
                            <button className='btn btn-sm' onClick={() => setReceipt(r)}><Icon name='receipt' size={13} />{t('receipt')}</button>
                            <button className='btn btn-sm btn-ghost' onClick={() => uncollect(r)}>↺</button>
                          </div>
                          : <button className='btn btn-sm btn-primary' onClick={() => collect(r)}>{t('collect')}</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </div>

      <PrintModal open={!!receipt} onClose={() => setReceipt(null)} title={t('receipt_title')} t={t}>
        {receipt && (
          <div className='card card-pad' style={{ maxWidth: 460, margin: '0 auto' }}>
            <div className='row' style={{ justifyContent: 'space-between', marginBottom: 14 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 17 }}>{api.settings.get('centre_name', t('app_name'))}</div>
                <div className='small muted'>{t('receipt_title')}</div>
              </div>
              <div className='brand-mark' />
            </div>
            <div className='kpi-line'><span className='muted'>{t('receipt_no')}</span><span className='num'>{receipt.receipt_no}</span></div>
            <div className='kpi-line'><span className='muted'>{t('student')}</span><span>{receipt.student_name} · {receipt.code}</span></div>
            <div className='kpi-line'><span className='muted'>{t('group')}</span><span>{receipt.group_name}</span></div>
            <div className='kpi-line'><span className='muted'>{t('month')}</span><span>{fmtMonth(month)}</span></div>
            <div className='kpi-line'><span className='muted'>{t('amount')}</span><span className='num' style={{ fontWeight: 700 }}>{money(receipt.amount)}</span></div>
            <div className='kpi-line'><span className='muted'>{t('paid_at')}</span><span className='num'>{receipt.paid_at || new Date().toISOString().slice(0, 16).replace('T', ' ')}</span></div>
            <div className='kpi-line'><span className='muted'>{t('payment_method')}</span><span>{t('cash')}</span></div>
            <div className='tiny muted' style={{ marginTop: 16, textAlign: 'center' }}>{api.settings.get('teacher_name', '')}</div>
          </div>
        )}
      </PrintModal>
    </>
  )
}
