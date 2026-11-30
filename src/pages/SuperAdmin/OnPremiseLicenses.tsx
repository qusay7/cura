import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../../api/axios'
import { PRIMARY, PRIMARY_SOFT, TEXT_DARK, TEXT_MUTED, BORDER } from '../../styles/theme'
import { showMessageBox } from '../../utils/messageBox'

const getStoredLang = (): 'ar' | 'en' =>
  (localStorage.getItem('cura-lang') as 'ar' | 'en') || 'en'

const globalCss = `
.onprem-shell { animation: fade-up 0.4s cubic-bezier(0.2, 0.9, 0.4, 1.1) both; }

.onprem-table-wrap {
  background: #FFFFFF;
  border: 1px solid #DCE5E5;
  border-radius: 20px;
  overflow: hidden;
}

.onprem-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.onprem-table th {
  text-align: start;
  padding: 12px 16px;
  background: #F8FAFA;
  color: #6B8A8C;
  font-weight: 600;
  font-size: 12px;
  border-bottom: 1px solid #DCE5E5;
  white-space: nowrap;
}
.onprem-table td {
  padding: 12px 16px;
  border-bottom: 1px solid #EEF3F3;
  color: #2C3E3F;
  vertical-align: middle;
}
.onprem-table tr:last-child td { border-bottom: none; }

.onprem-key {
  font-family: 'Courier New', monospace;
  font-size: 12px;
  letter-spacing: 0.5px;
  background: #F8FAFA;
  padding: 4px 8px;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid #EEF3F3;
}

.onprem-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 100px;
  font-size: 11px;
  font-weight: 600;
  white-space: nowrap;
}
.onprem-badge.on { background: rgba(74, 118, 121, 0.15); color: #4A7679; }
.onprem-badge.off { background: rgba(196, 167, 125, 0.15); color: #79674D; }

.onprem-btn {
  border: none;
  border-radius: 10px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
}
.onprem-btn.transfer { background: rgba(91, 140, 143, 0.12); color: #5B8C8F; }
.onprem-btn.transfer:hover { background: #5B8C8F; color: #fff; }

.onprem-form-container {
  background: #FFFFFF;
  border-radius: 20px;
  border: 1px solid #DCE5E5;
  padding: 24px;
  margin-bottom: 24px;
}
.onprem-form-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
.onprem-form-field { display: flex; flex-direction: column; gap: 6px; }
.onprem-form-field.full { grid-column: 1 / -1; }
.onprem-form-label { font-size: 12px; font-weight: 600; color: #6B8A8C; }
.onprem-form-input {
  padding: 10px 14px;
  border: 1px solid #DCE5E5;
  border-radius: 12px;
  font-size: 14px;
  font-family: inherit;
  color: #2C3E3F;
}
.onprem-form-input:focus { outline: none; border-color: #5B8C8F; }

.onprem-btn-primary {
  background: #5B8C8F; color: #fff; border: none; border-radius: 12px;
  padding: 10px 22px; font-size: 13px; font-weight: 600; cursor: pointer;
}
.onprem-btn-primary:hover { background: #4A7679; }
.onprem-btn-secondary {
  background: transparent; border: 1px solid #DCE5E5; border-radius: 12px;
  padding: 10px 18px; font-size: 13px; color: #6B8A8C; cursor: pointer;
}

.onprem-issued-panel {
  background: #E8F0F0;
  border: 1px solid #5B8C8F;
  border-radius: 16px;
  padding: 18px 20px;
  margin-bottom: 24px;
}

@media(max-width: 900px) {
  .onprem-form-grid { grid-template-columns: 1fr 1fr; }
  .onprem-table-wrap { overflow-x: auto; }
}
@media(max-width: 600px) {
  .onprem-form-grid { grid-template-columns: 1fr; }
}
`

interface License {
  id: string
  licenseKey: string
  clinicName: string
  hasDevice: boolean
  maxUsers: number
  maxDoctors: number
  maxPatients: number
  maxDailyMessages: number
  isActive: boolean
  createdAt: string
  lastSyncAt: string | null
  lastSyncIp: string | null
}

export default function OnPremiseLicenses() {
  const navigate = useNavigate()
  const [lang, setLang] = useState<'ar' | 'en'>(getStoredLang())
  const [licenses, setLicenses] = useState<License[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [issuedKey, setIssuedKey] = useState('')
  const emptyForm = { clinicName: '', maxUsers: '', maxDoctors: '', maxPatients: '', maxDailyMessages: '' }
  const [form, setForm] = useState(emptyForm)

  useEffect(() => {
    const styleId = 'cura-onprem-licenses-css'
    if (!document.getElementById(styleId)) {
      const style = document.createElement('style')
      style.id = styleId
      style.textContent = globalCss
      document.head.appendChild(style)
    }
    const handleLangChange = (e: Event) => setLang((e as CustomEvent).detail)
    window.addEventListener('cura-lang-change', handleLangChange)
    return () => window.removeEventListener('cura-lang-change', handleLangChange)
  }, [])

  useEffect(() => { fetchLicenses() }, [])

  const isAr = lang === 'ar'
  const font = isAr ? "'Cairo', sans-serif" : "'Inter', sans-serif"

  const t = {
    title: isAr ? 'تراخيص النسخ المحلية (on-premise)' : 'On-premise Licenses',
    subtitle: (n: number) => isAr ? `📊 ${n} ترخيص مسجَّل` : `📊 ${n} registered licenses`,
    issueNew: isAr ? 'إصدار ترخيص جديد' : 'Issue New License',
    clinicName: isAr ? 'اسم العيادة' : 'Clinic Name',
    maxUsers: isAr ? 'عدد المستخدمين' : 'Max Users',
    maxDoctors: isAr ? 'عدد الأطباء' : 'Max Doctors',
    maxPatients: isAr ? 'عدد المرضى' : 'Max Patients',
    maxDailyMessages: isAr ? 'الرسائل اليومية' : 'Daily Messages',
    save: isAr ? 'إصدار' : 'Issue',
    saving: isAr ? 'جارٍ الإصدار...' : 'Issuing...',
    cancel: isAr ? 'إلغاء' : 'Cancel',
    colClinic: isAr ? 'العيادة' : 'Clinic',
    colKey: isAr ? 'كود الترخيص' : 'License Key',
    colDevice: isAr ? 'الجهاز' : 'Device',
    colLimits: isAr ? 'الحدود' : 'Limits',
    colStatus: isAr ? 'الحالة' : 'Status',
    colLastSync: isAr ? 'آخر مزامنة' : 'Last Sync',
    colActions: isAr ? 'إجراءات' : 'Actions',
    deviceBound: isAr ? '🔒 مرتبط' : '🔒 Bound',
    deviceFree: isAr ? '— بلا جهاز' : '— No device',
    active: isAr ? 'نشط' : 'Active',
    inactive: isAr ? 'موقوف' : 'Suspended',
    transfer: isAr ? 'نقل لجهاز جديد' : 'Transfer to new device',
    transferConfirm: isAr
      ? 'هذا يفصل الجهاز الحالي عن الترخيص — الجهاز الجديد يستطيع استخدام نفس الكود بعدها. استخدمها فقط عند تعطّل الجهاز القديم فعلاً. هل تريد الاستمرار؟'
      : 'This unbinds the current device from the license — a new device can then use the same key. Only do this when the old device is actually gone. Continue?',
    transferDone: isAr ? 'تم فصل الجهاز — الترخيص جاهز للتفعيل على جهاز جديد' : 'Device unbound — the license is ready to activate on a new device',
    noLicenses: isAr ? 'لا توجد تراخيص محلية صادرة بعد' : 'No on-premise licenses issued yet',
    loading: isAr ? 'جارٍ التحميل...' : 'Loading...',
    copied: isAr ? 'تم النسخ ✅' : 'Copied ✅',
    issuedTitle: isAr ? 'تم إصدار الترخيص بنجاح ✅' : 'License issued successfully ✅',
    issuedHint: isAr ? 'أرسل هذا الكود للعيادة لإدخاله بصفحة التفعيل المحلية:' : 'Send this code to the clinic to enter on their local activation page:',
    genericError: isAr ? 'حدث خطأ' : 'An error occurred',
    toggleError: isAr ? 'تعذّر تغيير الحالة' : 'Failed to change status',
  }

  async function fetchLicenses() {
    try {
      const res = await api.get('/activation')
      setLicenses(res.data)
    } catch {
      navigate('/login')
    } finally {
      setLoading(false)
    }
  }

  async function handleIssue(e: React.FormEvent) {
    e.preventDefault()
    setSaving(true)
    try {
      const res = await api.post('/activation/issue', {
        clinicName: form.clinicName,
        maxUsers: parseInt(form.maxUsers),
        maxDoctors: parseInt(form.maxDoctors),
        maxPatients: parseInt(form.maxPatients),
        maxDailyMessages: parseInt(form.maxDailyMessages),
      })
      setIssuedKey(res.data.licenseKey)
      setShowForm(false)
      setForm(emptyForm)
      fetchLicenses()
    } catch (err: any) {
      showMessageBox(err.response?.data?.message || err.response?.data || t.genericError, 'error')
    } finally {
      setSaving(false)
    }
  }

  async function handleToggle(id: string) {
    try {
      await api.patch(`/activation/${id}/toggle`)
      setLicenses(prev => prev.map(l => l.id === id ? { ...l, isActive: !l.isActive } : l))
    } catch {
      showMessageBox(t.toggleError, 'error')
    }
  }

  async function handleTransfer(licenseKey: string) {
    if (!window.confirm(t.transferConfirm)) return
    try {
      await api.post(`/activation/${licenseKey}/transfer`)
      showMessageBox(t.transferDone, 'success')
      fetchLicenses()
    } catch {
      showMessageBox(t.genericError, 'error')
    }
  }

  function copyKey(key: string) {
    navigator.clipboard?.writeText(key).then(() => showMessageBox(t.copied, 'success'))
  }

  const fields: Array<{ key: keyof typeof form; label: string }> = [
    { key: 'clinicName', label: t.clinicName },
    { key: 'maxUsers', label: t.maxUsers },
    { key: 'maxDoctors', label: t.maxDoctors },
    { key: 'maxPatients', label: t.maxPatients },
    { key: 'maxDailyMessages', label: t.maxDailyMessages },
  ]

  if (loading) {
    return (
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '60vh' }}>
        <p style={{ color: TEXT_MUTED }}>{t.loading}</p>
      </div>
    )
  }

  return (
    <div className="onprem-shell" style={{ fontFamily: font, direction: isAr ? 'rtl' : 'ltr', background: '#F8FAFA', minHeight: '100vh', padding: 24 }}>
      <div style={{ maxWidth: 1400, margin: '0 auto' }}>

        <div style={{ marginBottom: 24 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: PRIMARY_SOFT, border: `1px solid ${BORDER}`,
            borderRadius: 100, padding: '4px 16px', fontSize: 11,
            fontWeight: 600, color: PRIMARY, marginBottom: 12,
          }}>
            {isAr ? 'لوحة التحكم' : 'Admin Panel'}
          </div>
          <h2 style={{ fontFamily: "'DM Serif Display', 'Georgia', serif", fontSize: 30, fontWeight: 500, color: TEXT_DARK, margin: 0 }}>
            🖥️ {t.title}
          </h2>
          <p style={{ fontSize: 14, color: TEXT_MUTED, marginTop: 8 }}>{t.subtitle(licenses.length)}</p>
        </div>

        {issuedKey && (
          <div className="onprem-issued-panel">
            <div style={{ fontWeight: 700, color: '#2C3E3F', marginBottom: 6 }}>{t.issuedTitle}</div>
            <div style={{ fontSize: 13, color: TEXT_MUTED, marginBottom: 10 }}>{t.issuedHint}</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className="onprem-key" onClick={() => copyKey(issuedKey)}>{issuedKey}</span>
              <button type="button" className="onprem-btn-secondary" onClick={() => setIssuedKey('')}>✕</button>
            </div>
          </div>
        )}

        <div style={{ marginBottom: 20 }}>
          <button className="onprem-btn-primary" onClick={() => setShowForm(!showForm)}>
            + {t.issueNew}
          </button>
        </div>

        {showForm && (
          <div className="onprem-form-container">
            <h3 style={{ fontSize: 16, fontWeight: 600, color: TEXT_DARK, marginBottom: 16 }}>➕ {t.issueNew}</h3>
            <form onSubmit={handleIssue}>
              <div className="onprem-form-grid">
                {fields.map(f => (
                  <div key={f.key} className={`onprem-form-field ${f.key === 'clinicName' ? 'full' : ''}`}>
                    <label className="onprem-form-label">{f.label}</label>
                    <input
                      className="onprem-form-input"
                      type={f.key === 'clinicName' ? 'text' : 'number'}
                      value={form[f.key]}
                      onChange={e => setForm({ ...form, [f.key]: e.target.value })}
                      required
                    />
                  </div>
                ))}
              </div>
              <div style={{ display: 'flex', gap: 12, marginTop: 20 }}>
                <button type="submit" disabled={saving} className="onprem-btn-primary">
                  {saving ? t.saving : t.save}
                </button>
                <button type="button" className="onprem-btn-secondary" onClick={() => setShowForm(false)}>
                  {t.cancel}
                </button>
              </div>
            </form>
          </div>
        )}

        <div className="onprem-table-wrap">
          {licenses.length === 0 ? (
            <div style={{ padding: 48, textAlign: 'center', color: TEXT_MUTED }}>{t.noLicenses}</div>
          ) : (
            <table className="onprem-table">
              <thead>
                <tr>
                  <th>{t.colClinic}</th>
                  <th>{t.colKey}</th>
                  <th>{t.colDevice}</th>
                  <th>{t.colLimits}</th>
                  <th>{t.colStatus}</th>
                  <th>{t.colLastSync}</th>
                  <th>{t.colActions}</th>
                </tr>
              </thead>
              <tbody>
                {licenses.map(l => (
                  <tr key={l.id}>
                    <td>{l.clinicName}</td>
                    <td><span className="onprem-key" onClick={() => copyKey(l.licenseKey)}>{l.licenseKey}</span></td>
                    <td>
                      <span className={`onprem-badge ${l.hasDevice ? 'on' : 'off'}`}>
                        {l.hasDevice ? t.deviceBound : t.deviceFree}
                      </span>
                    </td>
                    <td style={{ fontSize: 12, color: TEXT_MUTED }}>
                      👥{l.maxUsers} 👨‍⚕️{l.maxDoctors} 🧑‍🤝‍🧑{l.maxPatients} 💬{l.maxDailyMessages}
                    </td>
                    <td>
                      <button
                        onClick={() => handleToggle(l.id)}
                        className="onprem-badge"
                        style={{ border: 'none', cursor: 'pointer', background: l.isActive ? 'rgba(74,118,121,0.15)' : 'rgba(196,167,125,0.15)', color: l.isActive ? '#4A7679' : '#79674D' }}
                      >
                        {l.isActive ? `🟢 ${t.active}` : `🔴 ${t.inactive}`}
                      </button>
                    </td>
                    <td style={{ fontSize: 12, color: TEXT_MUTED }}>
                      {l.lastSyncAt ? new Date(l.lastSyncAt).toLocaleString(isAr ? 'ar' : 'en') : '—'}
                    </td>
                    <td>
                      {l.hasDevice && (
                        <button className="onprem-btn transfer" onClick={() => handleTransfer(l.licenseKey)}>
                          🔄 {t.transfer}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
