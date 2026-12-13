import React, { useMemo, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Modal, Field, Icon, Avatar, Empty, Progress, PrintModal, StudentQrCard } from '../components/ui.jsx'

const COLORS = [['teal', '#0E5B57'], ['amber', '#E4A13C'], ['ink', '#1A312C'], ['plum', '#6C4A78']]
const GRADES = ['الأول الثانوي', 'الثاني الثانوي', 'الثالث الثانوي', 'الثالث الإعدادي', 'الثاني الإعدادي', 'السادس الابتدائي']

export default function Groups () {
  const { t, money, bump, toast, setRoute, lang, version } = useApp()
  const [form, setForm] = useState(null)
  const [rosterFor, setRosterFor] = useState(null)
  const [cardsFor, setCardsFor] = useState(null)
  const groups = useMemo(() => api.listGroups(), [version])
  const dayLabels = useMemo(() => (lang === 'ar'
    ? ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت']
    : ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']), [lang])

  const blank = () => ({ name: '', subject: '', grade: '', teacher: '', day_of_week: 6, time: '16:00', room: '', monthly_price: 300, capacity: 15, color: 'teal' })
  const save = () => {
    if (!form.name?.trim()) return toast(t('group_name'), 'err')
    api.saveGroup(form); setForm(null); bump(); toast(t('saved'))
  }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_groups')}</h1>
          <div className='page-sub'>{groups.length} {t('groups')}</div>
        </div>
        <div className='head-actions'>
          <button className='btn btn-primary' onClick={() => setForm(blank())}><Icon name='plus' size={16} />{t('new_group')}</button>
        </div>
      </div>

      {groups.length === 0
        ? <div className='card'><Empty title={t('no_groups')} sub={t('add_first_group')}
          action={<button className='btn btn-primary' onClick={() => setForm(blank())}>{t('new_group')}</button>} /></div>
        : (
          <div className='grid g-auto'>
            {groups.map(g => {
              const fill = Math.min(100, Math.round((g.enrolled / Math.max(1, g.capacity)) * 100))
              return (
                <div className='card' key={g.id}>
                  <div className='card-pad'>
                    <div className='row' style={{ marginBottom: 10 }}>
                      <span className={`dot dot-${g.color || 'teal'}`} style={{ width: 10, height: 10 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 15 }}>{g.name}</div>
                        <div className='small muted'>{g.subject} · {g.grade}</div>
                      </div>
                      <button className='btn btn-sm btn-ghost right' onClick={() => setForm({ ...g })}><Icon name='edit' size={14} /></button>
                    </div>
                    <div className='row small muted' style={{ gap: 14, marginBottom: 12 }}>
                      <span><Icon name='calendar' size={13} /> {dayLabels[g.day_of_week]} {g.time}</span>
                      <span><Icon name='user' size={13} /> {g.room || '—'}</span>
                      <span><Icon name='payments' size={13} /> {money(g.monthly_price)}</span>
                    </div>
                    <div className='row small' style={{ marginBottom: 6, justifyContent: 'space-between' }}>
                      <span className='muted'>{t('enrolled')}</span>
                      <span className='num'>{g.enrolled} / {g.capacity}</span>
                    </div>
                    <Progress value={fill} tone={fill >= 100 ? 'danger' : fill > 80 ? 'amber' : ''} />
                    <div className='row' style={{ marginTop: 14, gap: 6 }}>
                      <button className='btn btn-sm btn-primary' onClick={() => setRoute({ name: 'attendance', groupId: g.id })}>{t('mark_attendance')}</button>
                      <button className='btn btn-sm' onClick={() => setRosterFor(g)}>{t('roster')}</button>
                      <button className='btn btn-sm' onClick={() => setCardsFor(g)}><Icon name='qr' size={13} />{t('print_cards')}</button>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        )}

      <Modal open={!!form} onClose={() => setForm(null)} title={form?.id ? t('edit_group') : t('new_group')}
        footer={<>
          <button className='btn' onClick={() => setForm(null)}>{t('cancel')}</button>
          {form?.id && <button className='btn btn-danger' onClick={() => { api.archiveGroup(form.id); setForm(null); bump(); toast(t('deleted')) }}>{t('delete')}</button>}
          <button className='btn btn-primary' onClick={save}>{t('save')}</button>
        </>}>
        {form && (
          <div className='form-grid'>
            <Field label={t('group_name')} className='full'><input className='input' value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} autoFocus /></Field>
            <Field label={t('subject')}><input className='input' value={form.subject} onChange={e => setForm({ ...form, subject: e.target.value })} /></Field>
            <Field label={t('grade')}>
              <select className='select' value={form.grade} onChange={e => setForm({ ...form, grade: e.target.value })}>
                <option value=''>—</option>{GRADES.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
            </Field>
            <Field label={t('teacher')}><input className='input' value={form.teacher} onChange={e => setForm({ ...form, teacher: e.target.value })} /></Field>
            <Field label={t('day')}>
              <select className='select' value={form.day_of_week} onChange={e => setForm({ ...form, day_of_week: Number(e.target.value) })}>
                {dayLabels.map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
            </Field>
            <Field label={t('time')}><input className='input' type='time' value={form.time} onChange={e => setForm({ ...form, time: e.target.value })} /></Field>
            <Field label={t('room')}><input className='input' value={form.room} onChange={e => setForm({ ...form, room: e.target.value })} /></Field>
            <Field label={t('monthly_price')}><input className='input' type='number' value={form.monthly_price} onChange={e => setForm({ ...form, monthly_price: e.target.value })} /></Field>
            <Field label={t('capacity')}><input className='input' type='number' value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} /></Field>
            <Field label='' className='full'>
              <div className='row'>
                {COLORS.map(([c, hex]) => (
                  <button key={c} onClick={() => setForm({ ...form, color: c })} title={c}
                    style={{ width: 30, height: 30, borderRadius: 9, background: hex, border: form.color === c ? '2px solid var(--ink)' : '2px solid transparent', cursor: 'pointer' }} />
                ))}
              </div>
            </Field>
          </div>
        )}
      </Modal>

      {rosterFor && <RosterModal group={rosterFor} onClose={() => { setRosterFor(null); bump() }} />}

      <PrintModal open={!!cardsFor} onClose={() => setCardsFor(null)} title={`${t('print_cards')} — ${cardsFor?.name || ''}`} t={t}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          {(cardsFor ? api.groupRoster(cardsFor.id) : []).map(s => (
            <StudentQrCard key={s.id} student={s} centre={api.settings.get('centre_name', '')} t={t} />
          ))}
        </div>
      </PrintModal>
    </>
  )
}

function RosterModal ({ group, onClose }) {
  const { t, bump, toast, money } = useApp()
  const [version, setVersion] = useState(0)
  const roster = useMemo(() => api.groupRoster(group.id), [version])
  const all = useMemo(() => api.listStudents({}), [version])
  const [picking, setPicking] = useState(false)
  const inGroup = new Set(roster.map(r => r.id))
  const refresh = () => { setVersion(v => v + 1); bump() }

  return (
    <Modal open onClose={onClose} title={group.name} sub={`${roster.length} ${t('student')} · ${money(group.monthly_price)}`} size='wide'
      footer={<button className='btn' onClick={onClose}>{t('close')}</button>}>
      <div className='row' style={{ marginBottom: 12 }}>
        <button className='btn btn-sm btn-primary' onClick={() => setPicking(!picking)}><Icon name='plus' size={14} />{t('add_students')}</button>
      </div>
      {picking && (
        <div className='card card-pad' style={{ marginBottom: 14, maxHeight: 240, overflowY: 'auto' }}>
          {all.filter(s => !inGroup.has(s.id)).length === 0 && <div className='muted small'>{t('no_students')}</div>}
          {all.filter(s => !inGroup.has(s.id)).map(s => (
            <div className='list-row' key={s.id}>
              <Avatar name={s.name} />
              <div><div className='person-name'>{s.name}</div><div className='person-sub'>{s.code} · {s.grade}</div></div>
              <button className='btn btn-sm right' onClick={() => { api.addToGroup(group.id, s.id); refresh(); toast(t('saved')) }}>{t('add')}</button>
            </div>
          ))}
        </div>
      )}
      {roster.length === 0
        ? <Empty title={t('no_students_in_group')} />
        : roster.map(s => (
          <div className='list-row' key={s.id}>
            <Avatar name={s.name} photo={s.photo} />
            <div style={{ minWidth: 0 }}>
              <div className='person-name'>{s.name}</div>
              <div className='person-sub'>{s.code} · <span dir='ltr'>{s.guardian_phone}</span></div>
            </div>
            <button className='btn btn-sm btn-danger right' onClick={() => { api.removeFromGroup(group.id, s.id); refresh() }}>{t('remove')}</button>
          </div>
        ))}
    </Modal>
  )
}
