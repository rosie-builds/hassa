import React, { useEffect, useState } from 'react'
import { useApp } from '../store.jsx'
import * as api from '../api.js'
import { Field, Icon, Modal, QrImage, Avatar } from '../components/ui.jsx'

function download (name, text, type) {
  const blob = new Blob([text], { type })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = name
  document.body.appendChild(a)
  a.click()
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove() }, 1000)
}

export default function Settings () {
  const { t, toast, bump, lang, setLang, server, setServer, version } = useApp()
  const [centre, setCentre] = useState(api.settings.get('centre_name', ''))
  const [teacher, setTeacher] = useState(api.settings.get('teacher_name', ''))
  const [confirmClear, setConfirmClear] = useState(false)
  const pairKey = api.settings.get('pair_key', '')
  const ip = server.ips?.[0] || '127.0.0.1'
  const url = `http://${ip}:${server.port || 7717}`
  const pairPayload = JSON.stringify({ u: url, k: pairKey })

  const saveInfo = () => {
    api.settings.set('centre_name', centre)
    api.settings.set('teacher_name', teacher)
    bump(); toast(t('saved'))
  }
  const exportJson = () => {
    download(`hassa-backup-${api.todayStr()}.json`, JSON.stringify(api.dumpAll(), null, 2), 'application/json')
    toast(t('saved'))
  }
  const startServer = async () => { const s = await window.hassa?.startServer(); if (s) setServer(s) }
  const stopServer = async () => { const s = await window.hassa?.stopServer(); if (s) setServer(s) }

  return (
    <>
      <div className='page-head'>
        <div>
          <h1 className='page-title'>{t('nav_settings')}</h1>
          <div className='page-sub'>{t('app_name')} v1.0.0 · {window.hassa ? 'Desktop' : 'Browser'}</div>
        </div>
      </div>

      <div className='grid g-2' style={{ alignItems: 'start' }}>
        <div className='stack'>
          <div className='card'>
            <div className='card-head'><div className='card-title'>{t('centre_name')}</div></div>
            <div className='card-body stack'>
              <div className='form-grid'>
                <Field label={t('centre_name')}><input className='input' value={centre} onChange={e => setCentre(e.target.value)} placeholder='سنتر النخبة' /></Field>
                <Field label={t('teacher_name')}><input className='input' value={teacher} onChange={e => setTeacher(e.target.value)} placeholder='أ. محمود' /></Field>
              </div>
              <div className='row'>
                <button className='btn btn-primary' onClick={saveInfo}>{t('save')}</button>
                <div className='right lang-toggle'>
                  <button className={lang === 'ar' ? 'on' : ''} onClick={() => { setLang('ar'); api.settings.set('lang', 'ar') }}>عربي</button>
                  <button className={lang === 'en' ? 'on' : ''} onClick={() => { setLang('en'); api.settings.set('lang', 'en') }}>English</button>
                </div>
              </div>
            </div>
          </div>

          <div className='card'>
            <div className='card-head'><div className='card-title'>{t('data_section')}</div></div>
            <div className='card-body stack'>
              <div className='row'>
                <button className='btn' onClick={exportJson}><Icon name='download' size={15} />{t('export_json')}</button>
                {window.hassa && <button className='btn' onClick={() => window.hassa.exportDb()}><Icon name='download' size={15} />SQLite</button>}
                {window.hassa && <button className='btn' onClick={() => window.hassa.openDataFolder()}><Icon name='open' size={15} />{t('data_folder')}</button>}
              </div>
              <div className='row'>
                <button className='btn' onClick={() => { api.seedDemo(); bump(); toast(t('saved')) }}>{t('demo_data')}</button>
                <button className='btn btn-danger' onClick={() => setConfirmClear(true)}>{t('clear_data')}</button>
              </div>
              <div className='hint'>{window.hassa ? 'hassa.sqlite — ملف SQLite واحد في مجلد بيانات التطبيق.' : 'وضع المتصفح: البيانات محفوظة في المتصفح.'}</div>
            </div>
          </div>
        </div>

        <div className='stack'>
          <div className='card'>
            <div className='card-head'>
              <div className='card-title'>{t('mobile_section')}</div>
              <div className='head-actions'>
                <span className={`badge ${server.running ? 'badge-ok' : 'badge-muted'}`}>{server.running ? t('server_running') : t('server_stopped')}</span>
              </div>
            </div>
            <div className='card-body stack'>
              <div className='row' style={{ gap: 18, alignItems: 'flex-start' }}>
                <div style={{ background: '#fff', border: '1px solid var(--line)', borderRadius: 14, padding: 10 }}>
                  <QrImage text={pairPayload} size={132} />
                </div>
                <div className='stack' style={{ flex: 1, gap: 8 }}>
                  <div>
                    <div className='label'>{t('server_url')}</div>
                    <div className='row'>
                      <code className='pill num' dir='ltr'>{url}</code>
                      <button className='btn btn-sm' onClick={() => { navigator.clipboard?.writeText(url); toast(t('copied')) }}><Icon name='copy' size={13} /></button>
                    </div>
                  </div>
                  <div>
                    <div className='label'>{t('pair_key')}</div>
                    <div className='row'>
                      <code className='pill num' style={{ letterSpacing: 3 }}>{pairKey}</code>
                      <button className='btn btn-sm' onClick={() => { navigator.clipboard?.writeText(pairKey); toast(t('copied')) }}><Icon name='copy' size={13} /></button>
                    </div>
                  </div>
                  {server.ips?.length > 1 && <div className='hint'>{server.ips.join(' · ')}</div>}
                </div>
              </div>
              <div className='hint'>{t('pair_hint')}</div>
              {window.hassa && (
                <div className='row'>
                  <button className='btn btn-sm' onClick={startServer} disabled={server.running}>{t('start_server')}</button>
                  <button className='btn btn-sm' onClick={stopServer} disabled={!server.running}>{t('stop_server')}</button>
                </div>
              )}
              <div className='divider' />
              <ol className='small muted' style={{ margin: 0, paddingInlineStart: 18, lineHeight: 1.9 }}>
                <li>وصّل الموبايل واللاب على نفس شبكة الواي فاي.</li>
                <li>افتح تطبيق حصة على الموبايل → امسح كود الربط اللي فوق.</li>
                <li>اختار الحصة وابدأ مسح كروت الطلاب — الحضور يظهر هنا فورًا.</li>
              </ol>
            </div>
          </div>

          <div className='card'>
            <div className='card-head'><div className='card-title'>{t('summary')}</div></div>
            <div className='card-body'>
              <div className='kpi-line'><span className='muted'>{t('students_count')}</span><span className='num'>{api.listStudents({}).length}</span></div>
              <div className='kpi-line'><span className='muted'>{t('groups_count')}</span><span className='num'>{api.listGroups().length}</span></div>
              <div className='kpi-line'><span className='muted'>{t('exams')}</span><span className='num'>{api.listExams().length}</span></div>
            </div>
          </div>
        </div>
      </div>

      <Modal open={confirmClear} onClose={() => setConfirmClear(false)} title={t('clear_data')}
        footer={<>
          <button className='btn' onClick={() => setConfirmClear(false)}>{t('cancel')}</button>
          <button className='btn btn-danger' onClick={() => { api.clearAllData(); setConfirmClear(false); bump(); toast(t('deleted')) }}>{t('delete')}</button>
        </>}>
        <p style={{ margin: 0 }}>{t('confirm_clear')}</p>
      </Modal>
    </>
  )
}
