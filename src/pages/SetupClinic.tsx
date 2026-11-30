import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import api, { authService } from '../api/axios'

const getStoredLang = (): 'ar' | 'en' =>
  (localStorage.getItem('cura-lang') as 'ar' | 'en') || 'en'

const slugify = (s: string) =>
  s.toLowerCase().trim()
    .replace(/[^a-z0-9._-\s]/g, '')
    .replace(/\s+/g, '-')
    .slice(0, 40) || 'clinic'

interface StaffCredential { role: string; username: string; password: string }
interface SetupResult {
  token: string
  refreshToken: string
  fullName: string
  email: string
  role: string
  clinicId: string
  clinicName: string
  timeFormat?: '12' | '24'
  country?: string
  currency?: string
  permissions: string[]
  subdomain: string
  username: string
  password: string
  extraAccounts?: StaffCredential[]
}

const T = {
  ar: {
    title: 'إعداد عيادتك',
    desc: 'هذه أول مرة تُشغَّل فيها هذه النسخة المحلية — أدخل بيانات عيادتك لإنشاء حساب المدير.',
    clinicName: 'اسم العيادة',
    clinicNamePh: 'عيادة الأمل',
    ownerName: 'اسمك',
    ownerNamePh: 'أحمد محمد',
    email: 'البريد الإلكتروني (اختياري)',
    phone: 'رقم الهاتف (اختياري)',
    contactHint: 'أدخل بريداً أو هاتفاً (واحد منهما على الأقل)',
    submit: 'إنشاء العيادة',
    submitting: 'جارٍ الإنشاء...',
    loading: 'جارٍ التحميل...',
    successTitle: 'تم إعداد عيادتك بنجاح ✅',
    successSub: 'احفظ بيانات الدخول هذه بمكان آمن — ستحتاجها لاحقاً',
    usernameLabel: 'اسم المستخدم',
    passwordLabel: 'كلمة المرور',
    extraAccountsTitle: 'حسابات جاهزة للعمل فوراً:',
    goToDashboard: 'الدخول إلى لوحة التحكم ←',
    errGeneric: 'حدث خطأ، حاول مرة أخرى',
    errRequired: 'يرجى تعبئة الحقول المطلوبة',
    errContact: 'أدخل بريداً إلكترونياً أو رقم هاتف',
  },
  en: {
    title: 'Set up your clinic',
    desc: 'This is the first time this local installation is running — enter your clinic details to create the admin account.',
    clinicName: 'Clinic Name',
    clinicNamePh: 'Al Amal Clinic',
    ownerName: 'Your Name',
    ownerNamePh: 'Ahmed Mohammed',
    email: 'Email (optional)',
    phone: 'Phone (optional)',
    contactHint: 'Enter an email or phone (at least one)',
    submit: 'Create Clinic',
    submitting: 'Creating...',
    loading: 'Loading...',
    successTitle: 'Your clinic is ready ✅',
    successSub: 'Save these login details somewhere safe — you will need them later',
    usernameLabel: 'Username',
    passwordLabel: 'Password',
    extraAccountsTitle: 'Also ready to use:',
    goToDashboard: 'Go to dashboard →',
    errGeneric: 'Something went wrong, please try again',
    errRequired: 'Please fill in the required fields',
    errContact: 'Enter an email or phone number',
  },
}

const inputStyle: React.CSSProperties = {
  width: '100%', padding: '10px 14px', borderRadius: 8, border: '1px solid #d1d5db',
  marginBottom: 12, fontSize: 14, boxSizing: 'border-box', fontFamily: 'inherit',
}

const labelStyle: React.CSSProperties = {
  fontSize: 12, fontWeight: 600, color: '#6b7280', marginBottom: 4, display: 'block',
}

const buttonStyle: React.CSSProperties = {
  width: '100%', padding: '10px 0', borderRadius: 8, border: 'none',
  background: '#2563eb', color: '#fff', fontSize: 15, fontWeight: 600, cursor: 'pointer',
}

export default function SetupClinic() {
  const lang = (getStoredLang() === 'en' ? 'en' : 'ar') as 'ar' | 'en'
  const t = T[lang]
  const isAr = lang === 'ar'
  const navigate = useNavigate()

  // ✅ دفاع إضافي (الباك إند نفسه يرفض أيضاً) — لو وُصل لهذه الشاشة بعد وجود
  // عيادة فعلاً (مثلاً رابط محفوظ قديم)، أعدها فوراً لتسجيل الدخول
  const [checking, setChecking] = useState(true)
  const [clinicName, setClinicName] = useState('')
  const [ownerName, setOwnerName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<SetupResult | null>(null)

  useEffect(() => {
    api.get('/public/clinic-exists')
      .then(res => {
        if (res.data?.exists) navigate('/login', { replace: true })
        else setChecking(false)
      })
      .catch(() => setChecking(false))
  }, [navigate])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!clinicName.trim() || !ownerName.trim()) {
      setError(t.errRequired)
      return
    }
    if (!email.trim() && !phone.trim()) {
      setError(t.errContact)
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const res = await api.post<SetupResult>(`/public/signup?lang=${lang}`, {
        clinicName: clinicName.trim(),
        subdomain: slugify(clinicName),
        ownerName: ownerName.trim(),
        ownerEmail: email.trim() || null,
        ownerPhone: phone.trim() || null,
      })
      setResult(res.data)
    } catch (err: any) {
      const data = err?.response?.data
      setError((typeof data === 'string' ? data : data?.message) || t.errGeneric)
    } finally {
      setSubmitting(false)
    }
  }

  const handleEnterDashboard = () => {
    if (!result) return
    authService.setTokens(result.token, result.refreshToken)
    localStorage.setItem('user', JSON.stringify({
      fullName: result.fullName,
      email: result.email,
      role: result.role,
      clinicId: result.clinicId,
      clinicName: result.clinicName,
    }))
    localStorage.setItem('permissions', JSON.stringify(result.permissions || []))
    localStorage.setItem('cura-timeFormat', result.timeFormat === '12' ? '12' : '24')
    if (result.country) localStorage.setItem('cura-country', result.country)
    if (result.currency) localStorage.setItem('cura-currency', result.currency)
    navigate('/dashboard')
  }

  return (
    <div dir={isAr ? 'rtl' : 'ltr'} style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: '#f4f6f8', fontFamily: isAr ? "'Noto Kufi Arabic', sans-serif" : "'Inter', sans-serif",
      padding: 20,
    }}>
      <div style={{ background: '#fff', borderRadius: 16, padding: 32, width: '100%', maxWidth: 440, boxShadow: '0 4px 24px rgba(0,0,0,0.08)' }}>
        {checking ? (
          <p style={{ color: '#6b7280' }}>{t.loading}</p>
        ) : !result ? (
          <>
            <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8 }}>{t.title}</h1>
            <p style={{ color: '#6b7280', marginBottom: 20, fontSize: 14 }}>{t.desc}</p>

            <form onSubmit={handleSubmit}>
              <label style={labelStyle}>{t.clinicName}</label>
              <input style={inputStyle} value={clinicName} placeholder={t.clinicNamePh}
                onChange={e => setClinicName(e.target.value)} />

              <label style={labelStyle}>{t.ownerName}</label>
              <input style={inputStyle} value={ownerName} placeholder={t.ownerNamePh}
                onChange={e => setOwnerName(e.target.value)} />

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div>
                  <label style={labelStyle}>{t.email}</label>
                  <input style={inputStyle} type="email" value={email} onChange={e => setEmail(e.target.value)} />
                </div>
                <div>
                  <label style={labelStyle}>{t.phone}</label>
                  <input style={inputStyle} value={phone} onChange={e => setPhone(e.target.value)} />
                </div>
              </div>
              <p style={{ fontSize: 11, color: '#9ca3af', marginTop: -6, marginBottom: 16 }}>{t.contactHint}</p>

              {error && <p style={{ color: '#dc2626', fontSize: 13, marginBottom: 12 }}>{error}</p>}

              <button type="submit" disabled={submitting} style={{ ...buttonStyle, opacity: submitting ? 0.7 : 1 }}>
                {submitting ? t.submitting : t.submit}
              </button>
            </form>
          </>
        ) : (
          <>
            <h1 style={{ fontSize: 20, fontWeight: 700, marginBottom: 8, color: '#16a34a' }}>{t.successTitle}</h1>
            <p style={{ color: '#6b7280', marginBottom: 16, fontSize: 14 }}>{t.successSub}</p>

            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 16, marginBottom: 16 }}>
              {[
                { label: t.usernameLabel, value: result.username },
                { label: t.passwordLabel, value: result.password },
              ].map(row => (
                <div key={row.label} style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                  <span style={{ fontSize: 12, color: '#6b7280' }}>{row.label}</span>
                  <span style={{ fontSize: 13, fontWeight: 700, color: '#111827', fontFamily: 'monospace' }}>{row.value}</span>
                </div>
              ))}
            </div>

            {result.extraAccounts && result.extraAccounts.length > 0 && (
              <div style={{ marginBottom: 16 }}>
                <p style={{ fontSize: 12, fontWeight: 600, color: '#6b7280', marginBottom: 8 }}>{t.extraAccountsTitle}</p>
                {result.extraAccounts.map(acc => (
                  <div key={acc.role} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 10, padding: '8px 12px', marginBottom: 6, display: 'flex', gap: 10, flexWrap: 'wrap', fontSize: 12.5 }}>
                    <span style={{ fontWeight: 700, color: '#111827' }}>{acc.role}</span>
                    <span style={{ color: '#6b7280' }}>👤 {acc.username}</span>
                    <span style={{ color: '#6b7280', fontFamily: 'monospace' }}>🔑 {acc.password}</span>
                  </div>
                ))}
              </div>
            )}

            <button onClick={handleEnterDashboard} style={buttonStyle}>{t.goToDashboard}</button>
          </>
        )}
      </div>
    </div>
  )
}
