import React, { useEffect, useRef, useState } from 'react'
import QRCode from 'qrcode'
import jsQR from 'jsqr'

/* ---------------- icons ---------------- */
const P = {
  dashboard: 'M4 4h6v6H4zM14 4h6v4h-6zM14 12h6v8h-6zM4 14h6v6H4z',
  students: 'M9 11.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM2.5 20c0-3.3 2.9-5.6 6.5-5.6s6.5 2.3 6.5 5.6M17.5 7.4a2.7 2.7 0 1 1 0 5.4M18.6 14.6c1.9.5 3.1 2 3.1 4.1',
  groups: 'M12 3.2l8.6 4.6-8.6 4.6L3.4 7.8 12 3.2zM3.4 13.1l8.6 4.6 8.6-4.6',
  attendance: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM8.2 12.4l2.6 2.6 5-5.2',
  exams: 'M9 4.5h6v2.6H9zM9 4.5H7.2A1.2 1.2 0 0 0 6 5.7v13.6a1.2 1.2 0 0 0 1.2 1.2h9.6a1.2 1.2 0 0 0 1.2-1.2V5.7a1.2 1.2 0 0 0-1.2-1.2H15M9 12h6M9 15.6h4',
  payments: 'M3.2 8.6A2.6 2.6 0 0 1 5.8 6h12.4a2 2 0 0 1 2 2v1.2M3.2 8.6V17a2 2 0 0 0 2 2h13.2a2 2 0 0 0 2-2v-2.6M20.4 10.6h-3.6a2 2 0 0 0 0 4h3.6',
  followup: 'M6.4 3.6h3l1.5 3.9-2 1.4a10.8 10.8 0 0 0 5.9 5.9l1.4-2 3.9 1.5v3a1.9 1.9 0 0 1-1.9 1.9C11.2 19.2 4.8 12.8 4.5 5.5a1.9 1.9 0 0 1 1.9-1.9z',
  reports: 'M4.2 19.6V4.4M4.2 19.6h15.6M8.4 16.2v-4.4M12 16.2V7.8M15.6 16.2v-6.4',
  settings: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a1.9 1.9 0 1 1-2.7 2.7l-.1-.1a1.6 1.6 0 0 0-2.7 1.1v.2a1.9 1.9 0 1 1-3.8 0v-.1a1.6 1.6 0 0 0-2.8-1.1l-.1.1a1.9 1.9 0 1 1-2.7-2.7l.1-.1A1.6 1.6 0 0 0 4 15H3.9a1.9 1.9 0 1 1 0-3.8h.2A1.6 1.6 0 0 0 5.2 8.4l-.1-.1a1.9 1.9 0 1 1 2.7-2.7l.1.1a1.6 1.6 0 0 0 1.8.3H9.8a1.6 1.6 0 0 0 1-1.5V4.4a1.9 1.9 0 1 1 3.8 0v.2a1.6 1.6 0 0 0 2.7 1.1l.1-.1a1.9 1.9 0 1 1 2.7 2.7l-.1.1a1.6 1.6 0 0 0-.3 1.8v.1a1.6 1.6 0 0 0 1.5 1h.2a1.9 1.9 0 1 1 0 3.8h-.2a1.6 1.6 0 0 0-1.5 1z',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-3.6-3.6',
  plus: 'M12 5v14M5 12h14',
  close: 'M6.5 6.5l11 11M17.5 6.5l-11 11',
  qr: 'M4 4h5v5H4zM15 4h5v5h-5zM4 15h5v5H4zM15 15h2v2h-2zM19 15h1v1h-1zM15 19h5M12 4v3M12 10v4M4 12h3M9 12h3M12 17v3',
  print: 'M7.5 8.5V4h9v4.5M7.5 17.5H5.2a1.2 1.2 0 0 1-1.2-1.2v-5.6a1.2 1.2 0 0 1 1.2-1.2h13.6a1.2 1.2 0 0 1 1.2 1.2v5.6a1.2 1.2 0 0 1-1.2 1.2h-2.3M7.5 14.5h9V20h-9z',
  edit: 'M4 20h4L19 9l-4-4L4 16v4z',
  trash: 'M4.5 7h15M9.5 7V4.2h5V7M6.5 7l1 13h9l1-13',
  download: 'M12 4v10.5M8 11l4 4 4-4M4.5 20h15',
  upload: 'M12 20V9.5M8 13l4-4 4 4M4.5 4h15',
  calendar: 'M4 6.5h16v14H4zM4 11h16M8.5 3.5v4M15.5 3.5v4',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5.2l3 1.8',
  check: 'M5 13l4 4 10-10',
  chevron: 'M9.5 6l6 6-6 6',
  camera: 'M4 8.5h3l2-2.2h6l2 2.2h3V19H4zM12 16.4a3.1 3.1 0 1 0 0-6.2 3.1 3.1 0 0 0 0 6.2z',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  receipt: 'M6.5 3.5h11v17l-2.7-1.8-2.8 1.8-2.8-1.8-2.7 1.8zM9.5 8.5h5M9.5 12h5',
  spark: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5L18 18M18 6l-2.5 2.5M8.5 15.5L6 18',
  user: 'M12 11.6a3.8 3.8 0 1 0 0-7.6 3.8 3.8 0 0 0 0 7.6zM5 20c0-3.5 3.1-6 7-6s7 2.5 7 6',
  wifi: 'M4 9.4a12 12 0 0 1 16 0M7 12.8a8 8 0 0 1 10 0M10 16.2a4 4 0 0 1 4 0M12 19.6h.01',
  arrow: 'M5 12h14M13 6l6 6-6 6'
}
export function Icon ({ name, size = 18, className = '', style }) {
  return (
    <svg className={`nav-ico ${className}`} style={{ width: size, height: size, ...style }} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={P[name] || P.check} />
    </svg>
  )
}

/* ---------------- modal ---------------- */
export function Modal ({ open, onClose, title, sub, children, footer, size = '' }) {
  useEffect(() => {
    if (!open) return
    const h = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className='overlay' onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.() }}>
      <div className={`modal ${size}`} role='dialog' aria-modal='true'>
        <div className='modal-head'>
          <div>
            <div className='modal-title'>{title}</div>
            {sub && <div className='modal-sub'>{sub}</div>}
          </div>
          <button className='btn btn-ghost btn-icon modal-close' onClick={onClose} aria-label='close'><Icon name='close' size={16} /></button>
        </div>
        <div className='modal-body'>{children}</div>
        {footer && <div className='modal-foot'>{footer}</div>}
      </div>
    </div>
  )
}

/* ---------------- fields ---------------- */
export function Field ({ label, children, hint, className = '' }) {
  return (
    <label className={`field ${className}`}>
      {label && <span className='label'>{label}</span>}
      {children}
      {hint && <span className='hint'>{hint}</span>}
    </label>
  )
}

/* ---------------- display bits ---------------- */
export const initials = (name = '') => name.trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('')

export function Avatar ({ name, photo, size = '' }) {
  return (
    <div className={`avatar ${size}`}>
      {photo ? <img src={photo} alt='' /> : initials(name)}
    </div>
  )
}

export function StatusBadge ({ status, t }) {
  const map = {
    present: ['badge-ok', 'present'], late: ['badge-warn', 'late'], absent: ['badge-danger', 'absent'],
    excused: ['badge-plum', 'excused'], paid: ['badge-ok', 'paid'], unpaid: ['badge-danger', 'unpaid'],
    open: ['badge-muted', 'open']
  }
  const [cls, key] = map[status] || ['badge-muted', status]
  return <span className={`badge ${cls}`}>{t(key)}</span>
}

export function Stat ({ label, value, foot, accent = '' }) {
  return (
    <div className='card stat'>
      <div className={`stat-accent ${accent}`} />
      <div className='stat-label'>{label}</div>
      <div className='stat-value'>{value}</div>
      {foot && <div className='stat-foot'>{foot}</div>}
    </div>
  )
}

export function Bars ({ data, color = 'teal', height = 120, fmt = (v) => v }) {
  const max = Math.max(1, ...data.map(d => d.value))
  return (
    <div className='chart' style={{ height }}>
      {data.map((d, i) => (
        <div className='bar' key={i} title={`${d.label}: ${fmt(d.value)}`}>
          <i style={{
            height: `${Math.max(2, (d.value / max) * 100)}%`,
            background: d.value > 0 ? (color === 'amber' ? 'var(--amber)' : 'var(--teal)') : 'var(--paper-2)'
          }} />
          <span>{d.label}</span>
        </div>
      ))}
    </div>
  )
}

export function Progress ({ value, tone = '' }) {
  return <div className={`progress ${tone}`}><i style={{ width: `${Math.min(100, Math.max(0, value))}%` }} /></div>
}

export function Empty ({ title, sub, action }) {
  return (
    <div className='empty'>
      <div className='empty-title'>{title}</div>
      {sub && <div className='small'>{sub}</div>}
      {action && <div style={{ marginTop: 14 }}>{action}</div>}
    </div>
  )
}

/* ---------------- QR ---------------- */
export function QrImage ({ text, size = 96, className = '' }) {
  const [src, setSrc] = useState('')
  useEffect(() => {
    let alive = true
    QRCode.toDataURL(text, { margin: 1, width: size * 2, errorCorrectionLevel: 'M', color: { dark: '#0F1F1C', light: '#FFFFFF' } })
      .then(u => { if (alive) setSrc(u) }).catch(() => {})
    return () => { alive = false }
  }, [text, size])
  return src ? <img className={className} src={src} width={size} height={size} alt={`QR ${text}`} /> : <div className={className} style={{ width: size, height: size, background: '#F1ECE0', borderRadius: 8 }} />
}

export function StudentQrCard ({ student, centre, t }) {
  return (
    <div className='qr-card'>
      <QrImage text={student.code} size={92} />
      <div style={{ minWidth: 0 }}>
        <div className='nm'>{student.name}</div>
        <div className='cd'>{student.code}</div>
        <div className='tiny muted' style={{ marginTop: 6 }}>{centre || t('app_name')}</div>
      </div>
    </div>
  )
}

/* ---------------- camera scanner ---------------- */
export function Scanner ({ active, onCode, t }) {
  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const rafRef = useRef(0)
  const streamRef = useRef(null)
  const lastRef = useRef({ code: '', at: 0 })
  const onCodeRef = useRef(onCode)
  const [error, setError] = useState('')
  useEffect(() => { onCodeRef.current = onCode }, [onCode])

  useEffect(() => {
    let cancelled = false
    async function start () {
      if (!active) return
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('no-media')
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false })
        if (cancelled) { stream.getTracks().forEach(t => t.stop()); return }
        streamRef.current = stream
        const v = videoRef.current
        if (v) { v.srcObject = stream; await v.play().catch(() => {}) }
        tick()
      } catch (e) {
        setError(t('camera_error'))
      }
    }
    function tick () {
      const v = videoRef.current
      const c = canvasRef.current
      if (v && c && v.readyState >= 2) {
        const w = v.videoWidth, h = v.videoHeight
        if (w && h) {
          c.width = w; c.height = h
          const ctx = c.getContext('2d', { willReadFrequently: true })
          ctx.drawImage(v, 0, 0, w, h)
          const img = ctx.getImageData(0, 0, w, h)
          const found = jsQR(img.data, w, h, { inversionAttempts: 'dontInvert' })
          if (found?.data) {
            const now = Date.now()
            const code = String(found.data).trim()
            if (code !== lastRef.current.code || now - lastRef.current.at > 5000) {
              lastRef.current = { code, at: now }
              onCodeRef.current?.(code)
            }
          }
        }
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    if (active) start()
    return () => {
      cancelled = true
      cancelAnimationFrame(rafRef.current)
      streamRef.current?.getTracks().forEach(t => t.stop())
      streamRef.current = null
      setError('')
    }
  }, [active, t])

  return (
    <>
      <div className='scan-stage'>
        <video ref={videoRef} playsInline muted />
        <canvas ref={canvasRef} style={{ display: 'none' }} />
        {!error && <div className='scan-frame'><div /></div>}
        <div className='scan-hint'>{error || t('scan_student_card')}</div>
      </div>
    </>
  )
}

/* ---------------- toast ---------------- */
export function Toasts ({ items }) {
  return (
    <div className='toast-wrap'>
      {items.map(it => (
        <div key={it.id} className={`toast ${it.kind || ''}`}>
          <Icon name={it.kind === 'err' ? 'close' : 'check'} size={14} />
          <span>{it.text}</span>
        </div>
      ))}
    </div>
  )
}

export function PrintModal ({ open, onClose, title, children, t }) {
  return (
    <Modal open={open} onClose={onClose} title={title} size='wide'
      footer={<>
        <button className='btn' onClick={onClose}>{t('close')}</button>
        <button className='btn btn-primary' onClick={() => window.print()}><Icon name='print' size={15} />{t('print')}</button>
      </>}>
      <div className='print-sheet'>{children}</div>
    </Modal>
  )
}
