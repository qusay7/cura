import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api from '../api/axios'

const getStoredLang = (): 'ar' | 'en' =>
  (localStorage.getItem('cura-lang') as 'ar' | 'en') || 'en'

const T = {
  ar: {
    title: 'تفعيل نسخة العيادة',
    desc: 'أدخل كود الترخيص الذي استلمته لتفعيل هذه النسخة المحلية من Cura.',
    placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX',
    activate: 'تفعيل',
    activating: 'جارٍ التفعيل...',
    alreadyActive: 'هذه النسخة مفعَّلة بالفعل.',
    goToApp: 'الذهاب إلى النظام',
    success: 'تم التفعيل بنجاح.',
    restartNeeded: 'تم استرجاع ترخيص سابق لجهاز آخر — يرجى إعادة تشغيل خدمة النظام الآن (أوقفها ثم شغّلها من جديد) قبل استخدام بيانات المرضى، ثم تحديث هذه الصفحة.',
    needsRestartTitle: 'يتطلب إعادة تشغيل',
    emptyError: 'أدخل كود الترخيص',
  },
  en: {
    title: 'Activate this clinic installation',
    desc: 'Enter the license key you received to activate this local copy of Cura.',
    placeholder: 'XXXXX-XXXXX-XXXXX-XXXXX',
    activate: 'Activate',
    activating: 'Activating...',
    alreadyActive: 'This installation is already activated.',
    goToApp: 'Go to the app',
    success: 'Activated successfully.',
    restartNeeded: 'A previous license was restored for a different device — please restart the system service now (stop then start it) before using any patient data, then refresh this page.',
    needsRestartTitle: 'Restart required',
    emptyError: 'Enter the license key',
  },
}

export default function Activation() {
  const lang = (getStoredLang() === 'en' ? 'en' : 'ar') as 'ar' | 'en'
  const t = T[lang]
  const isAr = lang === 'ar'
  const navigate = useNavigate()

  const [licenseKey, setLicenseKey] = useState('')
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState<{ isActivated: boolean; isActive: boolean } | null>(null)
  const [restartRequired, setRestartRequired] = useState(false)

  useEffect(() => {
    api.get('/license/status')
      .then(res => setStatus(res.data))
      .catch(() => setStatus(null))
      .finally(() => setLoading(false))
  }, [])

  const handleActivate = async () => {
    if (!licenseKey.trim()) { setError(t.emptyError); return }
    setSubmitting(true); setError('')
    try {
      const res = await api.post('/license/activate', { licenseKey: licenseKey.trim() })
      setStatus({ isActivated: true, isActive: true })
      setRestartRequired(!!res.data.restartRequired)
    } catch (err: any) {
      const data = err?.response?.data
      const message = typeof data === 'string' ? data : data?.title
      setError(message || (isAr ? 'فشل التفعيل' : 'Activation failed'))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f4f6f8', fontFamily: isAr ? "'Noto Kufi Arabic', sans-serif" : "'Inter', sans-serif",
    }}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 32, width: '100%', maxWidth: 420, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{t.title}</h1>

        {loading ? null : status?.isActivated ? (
          <>
            <p style={{ color: '#16a34a', marginBottom: 16 }}>{restartRequired ? '' : t.success} {t.alreadyActive}</p>
            {restartRequired ? (
              <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', borderRadius: 8, padding: 12, marginBottom: 16, color: '#92400e' }}>
                <strong>{t.needsRestartTitle}:</strong> {t.restartNeeded}
              </div>
            ) : (
              // ✅ الجذر (RootRoute بـ App.tsx) هو من يقرر الوجهة الفعلية —
              // شاشة إعداد أول عيادة لو لم تُنشأ بعد، وإلا تسجيل الدخول
              <button onClick={() => navigate('/')} style={buttonStyle}>{t.goToApp}</button>
            )}
          </>
        ) : (
          <>
            <p style={{ color: '#6b7280', marginBottom: 20, fontSize: 14 }}>{t.desc}</p>
            <input
              value={licenseKey}
              onChange={e => setLicenseKey(e.target.value)}
              placeholder={t.placeholder}
              dir="ltr"
              style={{ width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db', marginBottom: 12, fontSize: 15, letterSpacing: 1, boxSizing: 'border-box' }}
            />
            {error && <p style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{error}</p>}
            <button onClick={handleActivate} disabled={submitting} style={buttonStyle}>
              {submitting ? t.activating : t.activate}
            </button>
          </>
        )}
      </div>
    </div>
  )
}

const buttonStyle: React.CSSProperties = {
  width: '100%', padding: '10px 0', borderRadius: 8, border: 'none',
  background: '#2563eb', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer',
}
