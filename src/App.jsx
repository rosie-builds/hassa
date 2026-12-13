import React, { useEffect, useMemo, useRef, useState } from 'react'
import { AppCtx } from './store.jsx'
import { translate, dayNames, monthNames } from './i18n.js'
import { openDb, getSetting, setSetting } from './db.js'
import * as api from './api.js'
import { Icon, Modal, Toasts } from './components/ui.jsx'
import Dashboard from './screens/Dashboard.jsx'
import Students from './screens/Students.jsx'
import Groups from './screens/Groups.jsx'
import Attendance from './screens/Attendance.jsx'
import Exams from './screens/Exams.jsx'
import Payments from './screens/Payments.jsx'
import FollowUp from './screens/FollowUp.jsx'
import Reports from './screens/Reports.jsx'
import Settings from './screens/Settings.jsx'

const NAV = [
  ['dashboard', 'dashboard'], ['students', 'students'], ['groups', 'groups'], ['attendance', 'attendance'],
  ['exams', 'exams'], ['payments', 'payments'], ['followup', 'followup'], ['reports', 'reports'], ['settings', 'settings']
]
const SCREENS = { dashboard: Dashboard, students: Students, groups: Groups, attendance: Attendance, exams: Exams, payments: Payments, followup: FollowUp, reports: Reports, settings: Settings }

export default function App () {
  const [ready, setReady] = useState(false)
  const [lang, setLang] = useState('ar')
  const [route, setRoute] = useState({ name: 'dashboard' })
  const [version, setVersion] = useState(0)
  const [toasts, setToasts] = useState([])
  const [welcome, setWelcome] = useState(false)
  const [server, setServer] = useState({ running: false, port: 0, ips: [] })
  const [search, setSearch] = useState('')
  const readyRef = useRef(false)

  const bump = () => setVersion(v => v + 1)
  const t = useMemo(() => (key, vars) => translate(lang, key, vars), [lang])

  const toast = (text, kind = 'ok') => {
    const id = Math.random().toString(36).slice(2)
    setToasts(list => [...list, { id, text, kind }])
    setTimeout(() => setToasts(list => list.filter(x => x.id !== id)), 3200)
  }

  /* ---- boot ---- */
  useEffect(() => {
    (async () => {
      await openDb()
      setLang(getSetting('lang', 'ar'))
      if (getSetting('onboarded') !== '1') setWelcome(true)
      if (!getSetting('pair_key')) setSetting('pair_key', String(Math.floor(100000 + Math.random() * 900000)))
      readyRef.current = true
      setReady(true)
      if (window.hassa) {
        await window.hassa.setServerKey(getSetting('pair_key'))
        setServer(await window.hassa.serverInfo())
      }
    })()
  }, [])

  /* ---- phone bridge: the desktop answers requests from the mobile app ---- */
  useEffect(() => {
    if (!window.hassa) return
    const off = window.hassa.onServerRequest(async (msg) => {
      if (!readyRef.current) return window.hassa.replyServer(msg.id, false, null, 'not-ready')
      try {
        let data = {}
        if (msg.type === 'sessions') {
          const date = msg.date || api.todayStr()
          data = { sessions: api.sessionsForDate(date), date }
        } else if (msg.type === 'roster') {
          data = api.sessionRoster(msg.sessionId)
        } else if (msg.type === 'checkin') {
          data = api.checkinByCode(msg.sessionId, msg.code)
          bump()
          if (data.result === 'ok' && data.student) toast(`${data.student.name} — ${translate(lang, 'scan_ok')}`)
        } else if (msg.type === 'undo') {
          api.setAttendance(msg.sessionId, msg.studentId, 'clear')
          data = { ok: true }
          bump()
        }
        window.hassa.replyServer(msg.id, true, data)
      } catch (e) {
        window.hassa.replyServer(msg.id, false, null, String(e.message || e))
      }
    })
    return off
  }, [lang])

  const money = (n) => lang === 'ar'
    ? `${Number(n || 0).toLocaleString('en-US')} ج.م`
    : `EGP ${Number(n || 0).toLocaleString('en-US')}`
  const fmtDate = (iso) => {
    if (!iso) return '—'
    const [y, m, d] = iso.split('-').map(Number)
    const dt = new Date(y, m - 1, d)
    return `${dayNames(lang)[dt.getDay()]} ${d} ${monthNames(lang)[m - 1]}`
  }
  const fmtMonth = (m) => {
    if (!m) return '—'
    const [y, mo] = m.split('-').map(Number)
    return `${monthNames(lang)[mo - 1]} ${y}`
  }

  const ctx = { lang, setLang, t, money, fmtDate, fmtMonth, bump, version, toast, route, setRoute, server, setServer, ready }

  if (!ready) {
    return <div className='center-load'><div className='brand-mark' style={{ width: 46, height: 46 }} /><div>{translate(lang, 'loading')}</div></div>
  }

  const Screen = SCREENS[route.name] || Dashboard
  const title = t(`nav_${route.name}`)

  return (
    <AppCtx.Provider value={ctx}>
      <div className='app' dir={lang === 'ar' ? 'rtl' : 'ltr'}>
        <aside className='sidebar'>
          <div className='brand'>
            <div className='brand-mark' />
            <div>
              <div className='brand-name'>{t('app_name')}</div>
              <div className='brand-sub'>{t('app_tagline')}</div>
            </div>
          </div>
          <nav className='nav'>
            {NAV.map(([key]) => (
              <button key={key} className={`nav-item ${route.name === key ? 'active' : ''}`} onClick={() => setRoute({ name: key })}>
                <Icon name={key} />
                <span>{t(`nav_${key}`)}</span>
              </button>
            ))}
          </nav>
          <div className='side-foot'>
            <div className='side-foot-row'>
              <span className={`dot-live ${server.running ? '' : 'off'}`} />
              <span>{server.running ? `${t('server_running')} · :${server.port}` : t('server_stopped')}</span>
            </div>
            <div className='side-foot-row' style={{ marginTop: 6 }}>
              <Icon name='check' size={13} />
              <span>{t('saved_local')}</span>
            </div>
          </div>
        </aside>

        <div className='main'>
          <header className='topbar'>
            <div>
              <div className='topbar-title'>{title}</div>
              <div className='topbar-sub'>{getSetting('centre_name', lang === 'ar' ? 'سنتر النخبة' : 'Elite Centre')} · {fmtDate(api.todayStr())}</div>
            </div>
            <div className='topbar-actions'>
              <div className='search'>
                <Icon name='search' size={15} />
                <input value={search} placeholder={`${t('search')}…`} onChange={e => setSearch(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter' && search.trim()) { setRoute({ name: 'students', q: search.trim() }); setSearch('') } }} />
              </div>
              <div className='lang-toggle'>
                <button className={lang === 'ar' ? 'on' : ''} onClick={() => { setLang('ar'); setSetting('lang', 'ar') }}>ع</button>
                <button className={lang === 'en' ? 'on' : ''} onClick={() => { setLang('en'); setSetting('lang', 'en') }}>EN</button>
              </div>
            </div>
          </header>
          <main className='page'>
            <Screen key={`${route.name}-${JSON.stringify(route)}`} route={route} />
          </main>
        </div>

        <Toasts items={toasts} />

        <Modal open={welcome} onClose={() => {}} title={t('welcome_title')} sub={t('welcome_sub')}
          footer={<>
            <button className='btn' onClick={() => { setSetting('onboarded', '1'); setWelcome(false) }}>{t('start_empty')}</button>
            <button className='btn btn-primary' onClick={() => { api.seedDemo(); setSetting('onboarded', '1'); setWelcome(false); bump(); toast(t('saved')) }}>{t('start_demo')}</button>
          </>}>
          <div className='stack'>
            <div className='row' style={{ gap: 12 }}>
              <div className='brand-mark' style={{ background: 'var(--teal)' }} />
              <div>
                <div style={{ fontWeight: 700 }}>{t('app_name')} — {t('app_tagline')}</div>
                <div className='small muted'>{t('cards_hint')}</div>
              </div>
            </div>
          </div>
        </Modal>
      </div>
    </AppCtx.Provider>
  )
}
