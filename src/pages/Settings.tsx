import { useState, useEffect, useId, isValidElement, cloneElement } from 'react'
import api from '../api/axios'
import { PRIMARY, PRIMARY_SOFT, TEXT_DARK, TEXT_MUTED, BORDER } from '../styles/theme'
import { hasPermission } from '../utils/permissions'
import { COUNTRIES, getCountryByCode, formatDateTime } from '../utils/i18n'
import { showMessageBox } from '../utils/messageBox'

// ✅ الشعار مخزّن كـ /logos/xxx.png — جذر الباك اند نفسه، مش جذر الفرونت اند
// (دومين/منفذ منفصل بالإنتاج، وريفيرس بروكسي السيرفر بيمرّر بس /api). نمرّ
// عبر baseURL (/api) عشان يوصل فعلاً عبر نفس مسار البروكسي الشغّال أصلاً
const getImageUrl = (path?: string | null) => {
  if (!path) return ''

  if (/^https?:\/\//i.test(path)) {
    return path
  }

  const normalizedPath = path.startsWith('/') ? path : `/${path}`

  return `${api.defaults.baseURL || ''}${normalizedPath}`
}
 
const getStoredLang = (): 'ar' | 'en' =>
  (localStorage.getItem('cura-lang') as 'ar' | 'en') || 'en'

// ─── Global CSS with Comfortable Colors ──────────────────────────────────────
const globalCss = `

.settings-shell { animation: fade-up 0.4s cubic-bezier(0.2, 0.9, 0.4, 1.1) both; }

/* Tabs Styles */
.tabs-container {
  display: flex;
  gap: 8px;
  margin-bottom: 28px;
  background: #FFFFFF;
  padding: 6px;
  border-radius: 20px;
  border: 1px solid #DCE5E5;
  width: fit-content;
}

.tab-btn {
  padding: 10px 24px;
  border-radius: 16px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.3s ease;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  gap: 8px;
}

.tab-btn.active {
  background: linear-gradient(135deg, #497072 0%, #4A7679 100%);
  color: white;
  box-shadow: 0 4px 12px rgba(91, 140, 143, 0.2);
}

.tab-btn:not(.active) {
  color: #556E70;
}

.tab-btn:not(.active):hover {
  background: #E8F0F0;
  color: #497072;
}

/* Form Styles */
.form-card {
  background: #FFFFFF;
  border-radius: 24px;
  border: 1px solid #DCE5E5;
  padding: 28px;
  margin-bottom: 24px;
  animation: slide-in 0.3s ease;
}

.form-title {
  font-size: 18px;
  font-weight: 600;
  color: #2C3E3F;
  margin-bottom: 20px;
  padding-bottom: 12px;
  border-bottom: 2px solid #E8F0F0;
  display: inline-block;
}

.form-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 20px;
}

.form-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.form-label {
  font-size: 12px;
  font-weight: 600;
  color: #556E70;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.form-input, .form-textarea, .form-select {
  padding: 12px 16px;
  border: 1px solid #DCE5E5;
  border-radius: 14px;
  font-size: 14px;
  font-family: inherit;
  color: #2C3E3F;
  background: #FFFFFF;
  transition: all 0.2s ease;
}

.form-input:focus, .form-textarea:focus, .form-select:focus {
  outline: none;
  border-color: #497072;
  box-shadow: 0 0 0 3px rgba(91, 140, 143, 0.1);
}

.form-textarea {
  resize: vertical;
  min-height: 80px;
}

/* Subscription Card */
.subscription-card {
  background: linear-gradient(135deg, #FFFFFF 0%, #F8FAFA 100%);
  border-radius: 24px;
  border: 1px solid #DCE5E5;
  overflow: hidden;
}

.subscription-header {
  background: linear-gradient(135deg, #497072 0%, #4A7679 100%);
  padding: 24px;
  color: white;
  text-align: center;
}

.subscription-plan {
  font-size: 28px;
  font-weight: 700;
  margin-bottom: 8px;
}

.subscription-period {
  font-size: 14px;
  opacity: 0.9;
}

.subscription-body {
  padding: 24px;
}

.subscription-info {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 16px;
  background: #E8F0F0;
  border-radius: 16px;
  margin-bottom: 20px;
}

.days-badge {
  background: #79674D;
  color: white;
  padding: 8px 16px;
  border-radius: 100px;
  font-size: 20px;
  font-weight: 700;
}

/* Usage Bar */
.usage-item {
  margin-bottom: 16px;
}

.usage-header {
  display: flex;
  justify-content: space-between;
  margin-bottom: 6px;
  font-size: 13px;
}

.usage-label {
  color: #556E70;
}

.usage-value {
  font-weight: 600;
  color: #2C3E3F;
}

.usage-bar-bg {
  background: #E8F0F0;
  border-radius: 100px;
  height: 8px;
  overflow: hidden;
}

.usage-bar-fill {
  height: 100%;
  border-radius: 100px;
  background: linear-gradient(90deg, #497072, #8BAFB1);
  transition: width 0.8s ease;
}

.usage-bar-fill.high {
  background: linear-gradient(90deg, #79674D, #D4B78D);
}

/* Alert Messages */
.alert-success {
  background: #E8F0F0;
  border: 1px solid #497072;
  border-radius: 14px;
  padding: 14px 20px;
  color: #2C3E3F;
  margin-bottom: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.alert-error {
  background: #FDF5F5;
  border: 1px solid #79674D;
  border-radius: 14px;
  padding: 14px 20px;
  color: #79674D;
  margin-bottom: 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

/* Buttons */
.btn-primary {
  background: #497072;
  color: white;
  border: none;
  padding: 12px 28px;
  border-radius: 14px;
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.btn-primary:hover:not(:disabled) {
  background: #4A7679;
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(91, 140, 143, 0.2);
}

.btn-primary:disabled {
  opacity: 0.6;
  cursor: not-allowed;
}

.btn-icon {
  background: none;
  border: none;
  cursor: pointer;
  color: #79674D;
  font-size: 14px;
  transition: all 0.2s ease;
}

.btn-icon:hover {
  color: #b41e32;
}

/* Loading Screen */
.loading-container {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 60vh;
}

.loading-spinner {
  width: 48px;
  height: 48px;
  border-radius: 50%;
  border: 3px solid #E8F0F0;
  border-top-color: #497072;
  animation: spin 0.8s linear infinite;
  margin: 0 auto 16px;
}

/* Responsive */
@media(max-width: 768px) {
  .tabs-container {
    width: 100%;
    gap: 4px;
    padding: 4px;
  }
  .tab-btn {
    flex: 1;
    /* ✅ بدونها flex:1 ما يمنع الفيض — العنصر ياخذ عرض محتواه الأدنى كحد أدنى
       (min-width:auto الافتراضي)، فلو 4 تبويبات أعرض من حصتها المتساوية، آخر
       تبويب (واتساب) ينطلع كامل خارج الشاشة بدل ما ينضغط */
    min-width: 0;
    flex-direction: column;
    gap: 2px;
    justify-content: center;
    padding: 6px 2px;
    font-size: 11px;
    white-space: normal;
    line-height: 1.2;
    text-align: center;
  }
  .form-grid {
    grid-template-columns: 1fr;
    gap: 16px;
  }
  .form-card {
    padding: 20px;
  }
}
`

// Comfortable color palette
const ERROR_TEXT = '#79674D'

// Translations
const T = {
  ar: {
    title: 'الإعدادات',
    clinic: 'بيانات العيادة',
    account: 'بيانات الحساب',
    subscription: 'الاشتراك',
    clinicInfo: 'بيانات العيادة',
    ownerInfo: 'بيانات المالك',
    name: 'اسم العيادة',
    phone: 'الهاتف',
    email: 'البريد الإلكتروني',
    address: 'العنوان',
    website: 'الموقع الإلكتروني',
    taxNumber: 'الرقم الضريبي',
    description: 'وصف العيادة',
    timeFormatLabel: 'صيغة عرض الوقت',
    timeFormatHint: 'تتحكم بشكل عرض الساعة بكل صفحات النظام (المواعيد، الطابور، الجداول...)',
    hour12: '12 ساعة (ص/م)',
    hour24: '24 ساعة',
    countryLabel: 'البلد',
    countryHint: 'تتحكم بعملة عرض الأسعار بكل النظام، وبإظهار زر ترحيل الفوترة الإلكترونية (خاص بالأردن)',
    currencyLabel: 'العملة',
    ownerName: 'اسم المالك',
    ownerPhone: 'هاتف المالك',
    ownerEmail: 'بريد المالك',
    fullName: 'الاسم الكامل',
    currentPassword: 'كلمة المرور الحالية',
    newPassword: 'كلمة المرور الجديدة',
    confirmPassword: 'تأكيد كلمة المرور',
    changePassword: 'تغيير كلمة المرور',
    sessions: 'الجلسات النشطة',
    sessionsEmpty: 'لا توجد جلسات نشطة',
    sessionsLoading: 'جاري تحميل الجلسات...',
    sessionActiveSince: 'نشطة منذ',
    sessionUnknownDevice: 'جهاز غير معروف',
    sessionRevoke: 'إنهاء الجلسة',
    sessionRevokeConfirm: 'إنهاء هذه الجلسة؟ أي جهاز يستخدمها رح يحتاج يسجّل دخول من جديد.',
    save: 'حفظ البيانات',
    saving: 'جارٍ الحفظ...',
    currentPlan: 'الخطة الحالية',
    billingCycle: 'دورة الفوترة',
    expiryDate: 'تاريخ الانتهاء',
    daysRemaining: 'الأيام المتبقية',
    monthly: 'شهري',
    yearly: 'سنوي',
    day: 'يوم',
    patients: 'المرضى',
    patientsThisMonth: 'مرضى جدد هذا الشهر',
    doctors: 'الأطباء',
    users: 'المستخدمين',
    noSubscription: 'لا يوجد اشتراك نشط',
    error: 'حدث خطأ غير متوقع',
    passwordMismatch: 'كلمة المرور الجديدة غير متطابقة',
    saveSuccess: 'تم الحفظ بنجاح ✅',
    loading: 'جارٍ التحميل...',
    whatsapp: 'واتساب',
    whatsappTitle: 'ربط واتساب العيادة',
    whatsappDesc: 'اربط رقم واتساب العيادة لإرسال تأكيدات وتذكيرات المواعيد تلقائياً للمرضى.',
    whatsappConnected: 'متصل ✅',
    whatsappNotConnected: 'غير متصل',
    whatsappConnecting: 'جارٍ الاتصال...',
    whatsappScanQr: 'امسح هذا الرمز من واتساب على جوال العيادة: الإعدادات ← الأجهزة المرتبطة ← ربط جهاز',
    whatsappConnectBtn: 'ربط واتساب',
    whatsappReconnectBtn: 'إعادة الربط برقم جديد',
    whatsappGeneratingQr: 'جارٍ توليد الرمز...',
    whatsappConnectedNumber: 'الرقم المتصل',
    whatsappQuota: 'الرسائل المتبقية اليوم',
    whatsappQuotaUnlimited: 'غير محدودة',
    whatsappQuotaOf: 'من',
    whatsappTriggersTitle: '⏰ متى تُرسَل الرسائل تلقائياً',
    whatsappTriggersDesc: 'حدد الأحداث اللي تريد إرسال رسالة واتساب للمريض عندها.',
    notifyOnCreate: 'عند إضافة موعد جديد',
    notifyOnEdit: 'عند تعديل موعد',
    notifyOnCancel: 'عند حذف/إلغاء موعد',
    notifyBefore12h: 'قبل الموعد بـ 12 ساعة',
    notifyBefore1h: 'قبل الموعد بساعة',
  },
  en: {
    title: 'Settings',
    clinic: 'Clinic Info',
    account: 'Account Info',
    subscription: 'Subscription',
    clinicInfo: 'Clinic Information',
    ownerInfo: 'Owner Information',
    name: 'Clinic Name',
    phone: 'Phone',
    email: 'Email',
    address: 'Address',
    website: 'Website',
    taxNumber: 'Tax Number',
    description: 'Description',
    timeFormatLabel: 'Time display format',
    timeFormatHint: 'Controls how the clock is shown across the whole app (appointments, queue, schedules...)',
    hour12: '12-hour (AM/PM)',
    hour24: '24-hour',
    countryLabel: 'Country',
    countryHint: 'Controls the currency used for prices across the whole app, and whether the electronic-invoicing submit button (Jordan only) is shown',
    currencyLabel: 'Currency',
    ownerName: 'Owner Name',
    ownerPhone: 'Owner Phone',
    ownerEmail: 'Owner Email',
    fullName: 'Full Name',
    currentPassword: 'Current Password',
    newPassword: 'New Password',
    confirmPassword: 'Confirm Password',
    changePassword: 'Change Password',
    sessions: 'Active Sessions',
    sessionsEmpty: 'No active sessions',
    sessionsLoading: 'Loading sessions...',
    sessionActiveSince: 'Active since',
    sessionUnknownDevice: 'Unknown device',
    sessionRevoke: 'End session',
    sessionRevokeConfirm: 'End this session? Any device using it will need to log in again.',
    save: 'Save Changes',
    saving: 'Saving...',
    currentPlan: 'Current Plan',
    billingCycle: 'Billing Cycle',
    expiryDate: 'Expiry Date',
    daysRemaining: 'Days Remaining',
    monthly: 'Monthly',
    yearly: 'Yearly',
    day: 'days',
    patients: 'Patients',
    patientsThisMonth: 'New patients this month',
    doctors: 'Doctors',
    users: 'Users',
    noSubscription: 'No active subscription',
    error: 'An unexpected error occurred',
    passwordMismatch: 'New password does not match',
    saveSuccess: 'Saved successfully ✅',
    loading: 'Loading...',
    whatsapp: 'WhatsApp',
    whatsappTitle: 'Connect Clinic WhatsApp',
    whatsappDesc: 'Link the clinic\'s WhatsApp number to automatically send appointment confirmations and reminders to patients.',
    whatsappConnected: 'Connected ✅',
    whatsappNotConnected: 'Not connected',
    whatsappConnecting: 'Connecting...',
    whatsappScanQr: 'Scan this code from the clinic\'s phone: WhatsApp Settings → Linked Devices → Link a Device',
    whatsappConnectBtn: 'Connect WhatsApp',
    whatsappReconnectBtn: 'Reconnect with a new number',
    whatsappGeneratingQr: 'Generating code...',
    whatsappConnectedNumber: 'Connected number',
    whatsappQuota: 'Messages remaining today',
    whatsappQuotaUnlimited: 'Unlimited',
    whatsappQuotaOf: 'of',
    whatsappTriggersTitle: '⏰ When to send messages automatically',
    whatsappTriggersDesc: 'Choose which events should trigger a WhatsApp message to the patient.',
    notifyOnCreate: 'When a new appointment is added',
    notifyOnEdit: 'When an appointment is edited',
    notifyOnCancel: 'When an appointment is deleted/cancelled',
    notifyBefore12h: '12 hours before the appointment',
    notifyBefore1h: '1 hour before the appointment',
  },
}

// Form Field Component
const FormField = ({ label, required, children, error }: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
  error?: string;
}) => {
  const fieldId = useId()
  const errorId = `${fieldId}-error`
  const child = isValidElement(children)
    ? cloneElement(children as React.ReactElement<any>, {
        id: fieldId,
        'aria-invalid': error ? true : undefined,
        'aria-describedby': error ? errorId : undefined,
        'aria-required': required || undefined,
      })
    : children
  return (
    <div className="form-field">
      <label htmlFor={fieldId} className="form-label">{label} {required && <span style={{ color: ERROR_TEXT }}>*</span>}</label>
      {child}
      {error && <p id={errorId} role="alert" style={{ fontSize: 11, color: ERROR_TEXT, marginTop: 4 }}>{error}</p>}
    </div>
  )
}

// Toggle Switch Component
const NotifyToggle = ({ label, checked, onChange }: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: '10px 0', cursor: 'pointer' }}>
    <span style={{ fontSize: 13, color: TEXT_DARK }}>{label}</span>
    <span
      onClick={() => onChange(!checked)}
      role="switch"
      aria-checked={checked}
      style={{
        width: 40, height: 22, borderRadius: 100, position: 'relative', flexShrink: 0,
        background: checked ? PRIMARY : '#D9E2E2', transition: 'background 0.15s',
      }}
    >
      <span style={{
        position: 'absolute', top: 2, insetInlineStart: checked ? 20 : 2, width: 18, height: 18,
        borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 1px 3px rgba(0,0,0,0.2)', transition: 'inset-inline-start 0.15s',
      }} />
    </span>
  </label>
)

// Usage Bar Component
const UsageBar = ({ label, current, max }: {
  label: string;
  current: number;
  max: number;
  lang: 'ar' | 'en';
}) => {
  const isUnlimited = max === -1
  const pct = isUnlimited ? 0 : Math.min((current / max) * 100, 100)
  const isHigh = pct > 85
 
  if (isUnlimited) {
    return (
      <div className="usage-item">
        <div className="usage-header">
          <span className="usage-label">{label}</span>
          <span className="usage-value">{current} / ∞</span>
        </div>
      </div>
    )
  }

  return (
    <div className="usage-item">
      <div className="usage-header">
        <span className="usage-label">{label}</span>
        <span className="usage-value">{current} / {max}</span>
      </div>
      <div className="usage-bar-bg">
        <div className={`usage-bar-fill ${isHigh ? 'high' : ''}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  )
}

// Loading Screen
const SettingsLoadingScreen = ({ msg }: { msg: string }) => (
  <div className="loading-container">
    <div style={{ textAlign: 'center' }}>
      <div className="loading-spinner" />
      <p style={{ color: TEXT_MUTED }}>{msg}</p>
    </div>
  </div>
)

export default function Settings() {
  const [lang, setLang] = useState<'ar' | 'en'>(getStoredLang())
  const [activeTab, setActiveTab] = useState<'clinic' | 'account' | 'sessions' | 'subscription' | 'whatsapp'>('clinic')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [success, setSuccess] = useState('')

  // ✅ الجلسات النشطة (الأجهزة المسجّلة دخول) — مبنية على جدول RefreshTokens
  const [sessions, setSessions] = useState<{ id: string; userAgent: string | null; ipAddress: string | null; createdAt: string; expiresAt: string }[]>([])
  const [sessionsLoading, setSessionsLoading] = useState(false)
  const [revokingSessionId, setRevokingSessionId] = useState<string | null>(null)

  const user = (() => {
    try { return JSON.parse(localStorage.getItem('user') || '{}') }
    catch { return {} }
  })()

  // Clinic Form
  const [clinicForm, setClinicForm] = useState({
    name: '',
    phone: '',
    address: '',
    email: '',
    website: '',
    description: '',
    ownerName: '',
    ownerPhone: '',
    ownerEmail: '',
    timeFormat: '24' as '12' | '24',
    country: 'JO',
    taxNumber: '',
    notifyOnCreate: true,
    notifyOnEdit: true,
    notifyOnCancel: true,
    notifyBefore12h: true,
    notifyBefore1h: true,
  })
  const [logoUrl, setLogoUrl] = useState<string | null>(null)
  const [logoFile, setLogoFile] = useState<File | null>(null)
  const [logoPreview, setLogoPreview] = useState<string | null>(null)
  const [uploadingLogo, setUploadingLogo] = useState(false)

  // Account Form
  const [accountForm, setAccountForm] = useState({
    fullName: '',
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  })

  // Subscription
  const [subscription, setSubscription] = useState<any>(null)
  // ✅ نسخة on-premise فقط — موجودة لو /api/license/status رجّعت 200 (تسجَّل
  // ILicenseService بالـ DI). الاشتراك المعروض أعلاه مبني على نظام Subscriptions
  // السحابي، وهو غير ذي صلة هنا (كل عيادة محلية تحصل تلقائياً على تجربة مجانية
  // 14 يوم بالتسجيل، بلا علاقة بترخيصها الفعلي) — فنعرض بطاقة الترخيص المحلي
  // بدلاً منه كلياً عند توفّره
  const [localLicense, setLocalLicense] = useState<{ maxUsers: number; maxDoctors: number; maxPatients: number; maxDailyMessages: number } | null>(null)

  // WhatsApp
  const [whatsappStatus, setWhatsappStatus] = useState<string>('not_started')
  const [whatsappQr, setWhatsappQr] = useState<string | null>(null)
  const [whatsappConnecting, setWhatsappConnecting] = useState(false)
  const [whatsappPhone, setWhatsappPhone] = useState<string | null>(null)
  const [whatsappQuota, setWhatsappQuota] = useState<{ used: number; limit: number } | null>(null)

  // Inject styles
  useEffect(() => {
    const styleId = 'cura-settings-css'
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

  // Fetch data
  useEffect(() => {
    fetchData()
  }, [])

  // ✅ يحدّث حالة واتساب/QR كل 3 ثواني بس وقت ما التبويبة مفتوحة — الـ QR
  // يتجدد تلقائياً من عندنا بالباك اند كل ~20-60 ثانية، فلازم نطلبه بشكل دوري
  useEffect(() => {
    if (activeTab !== 'whatsapp') return

    let cancelled = false
    const poll = async () => {
      try {
        const res = await api.get('/whatsapp/status')
        if (cancelled) return
        setWhatsappStatus(res.data.status)
        setWhatsappQr(res.data.qrDataUrl || null)
        setWhatsappPhone(res.data.phoneNumber || null)
        setWhatsappQuota({ used: res.data.messagesUsedToday ?? 0, limit: res.data.messagesLimit ?? -1 })
      } catch { /* تجاهل فشل الاستطلاع المؤقت */ }
    }

    poll()
    const interval = setInterval(poll, 3000)
    return () => { cancelled = true; clearInterval(interval) }
  }, [activeTab])

  // ✅ جلسات المستخدم النشطة — تُجلب بس وقت فتح التبويبة
  useEffect(() => {
    if (activeTab !== 'sessions') return
    setSessionsLoading(true)
    api.get('/auth/sessions')
      .then(res => setSessions(res.data))
      .catch(() => showMessageBox(T[lang].error, 'error'))
      .finally(() => setSessionsLoading(false))
  }, [activeTab])

  const handleRevokeSession = async (id: string) => {
    if (!window.confirm(T[lang].sessionRevokeConfirm)) return
    setRevokingSessionId(id)
    try {
      await api.delete(`/auth/sessions/${id}`)
      setSessions(prev => prev.filter(s => s.id !== id))
    } catch {
      showMessageBox(T[lang].error, 'error')
    } finally {
      setRevokingSessionId(null)
    }
  }

  const handleWhatsappConnect = async () => {
    if (!hasPermission('settings.edit')) return
    setWhatsappConnecting(true)
    try {
      const res = await api.post('/whatsapp/connect')
      setWhatsappStatus(res.data.status)
    } catch {
      showMessageBox(t.error, 'error')
    } finally {
      setWhatsappConnecting(false)
    }
  }

  const fetchData = async () => {
    setLoading(true)
    try {
      if (user.clinicId) {
        const clinicRes = await api.get(`/clinics/${user.clinicId}`)
        const c = clinicRes.data
        setLogoUrl(c.logo || null)
        setClinicForm({
          name: c.name ?? '',
          phone: c.phone ?? '',
          address: c.address ?? '',
          email: c.email ?? '',
          website: c.website ?? '',
          description: c.description ?? '',
          ownerName: c.ownerName ?? '',
          ownerPhone: c.ownerPhone ?? '',
          ownerEmail: c.ownerEmail ?? '',
          taxNumber: c.taxNumber ?? '',
          timeFormat: c.timeFormat === '12' ? '12' : '24',
          country: c.country ?? 'JO',
          notifyOnCreate: c.notifyOnCreate ?? true,
          notifyOnEdit: c.notifyOnEdit ?? true,
          notifyOnCancel: c.notifyOnCancel ?? true,
          notifyBefore12h: c.notifyBefore12h ?? true,
          notifyBefore1h: c.notifyBefore1h ?? true,
        })

        const subRes = await api.get(`/subscriptions/clinic/${user.clinicId}`)
        setSubscription(subRes.data)

        try {
          const licenseRes = await api.get('/license/status')
          if (licenseRes.data?.isActivated) setLocalLicense(licenseRes.data)
        } catch {
          // ✅ 404 متوقَّع تماماً على نسخة الويب (ILicenseService غير مسجَّل) —
          // ليس خطأ يستدعي أي رسالة للمستخدم
        }
      }
      setAccountForm(prev => ({ ...prev, fullName: user.fullName ?? '' }))
    } catch (err) {
      console.error(err)
      showMessageBox(T[lang].error, 'error')
    } finally {
      setLoading(false)
    }
  }

  const handleClinicChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setClinicForm({ ...clinicForm, [e.target.name]: e.target.value })
  }

  const handleLogoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setLogoFile(file)
    setLogoPreview(URL.createObjectURL(file))
  }

  const handleLogoUpload = async () => {
    if (!logoFile || !user.clinicId || !hasPermission('settings.edit')) return
    setUploadingLogo(true); setSuccess('')
    try {
      const formData = new FormData()
      formData.append('file', logoFile)
      const res = await api.post(`/clinics/${user.clinicId}/logo`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      setLogoUrl(res.data.logo)
      setLogoFile(null)
      setLogoPreview(null)
      setSuccess(T[lang].saveSuccess)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      showMessageBox(err.response?.data?.message || err.response?.data || T[lang].error, 'error')
    } finally {
      setUploadingLogo(false)
    }
  }

  const handleAccountChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setAccountForm({ ...accountForm, [e.target.name]: e.target.value })
  }

  const handleSaveClinic = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!hasPermission('settings.edit')) return
    setSuccess('')
    setSaving(true)
    try {
      await api.put(`/clinics/${user.clinicId}`, clinicForm)

      // ✅ يحدّث فوراً بدون انتظار تسجيل خروج/دخول جديد — كل الصفحات تقرأ هذا المفتاح
      localStorage.setItem('cura-timeFormat', clinicForm.timeFormat)

      // ✅ نفس المبدأ: البلد والعملة يتحدّثان فوراً بكل الصفحات بدون إعادة تسجيل دخول
      localStorage.setItem('cura-country', clinicForm.country)
      localStorage.setItem('cura-currency', getCountryByCode(clinicForm.country).currencyCode)

      // ✅ لو فيه صورة شعار مختارة بانتظار الرفع، نرفعها هنا كمان — عشان "حفظ" وحد
      // يكفي لكل شي، بدل ما يحتاج المستخدم يتذكر يضغط زر "رفع الشعار" منفصل
      if (logoFile && user.clinicId) {
        const formData = new FormData()
        formData.append('file', logoFile)
        const logoRes = await api.post(`/clinics/${user.clinicId}/logo`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
        })
        setLogoUrl(logoRes.data.logo)
        setLogoFile(null)
        setLogoPreview(null)
      }

      setSuccess(T[lang].saveSuccess)
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      showMessageBox(err.response?.data || T[lang].error, 'error')
    } finally {
      setSaving(false)
    }
  }

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault()
    setSuccess('')

    if (accountForm.newPassword && accountForm.newPassword !== accountForm.confirmPassword) {
      showMessageBox(T[lang].passwordMismatch, 'warning')
      return
    }

    setSaving(true)
    try {
      await api.patch('/users/profile', {
        fullName: accountForm.fullName,
        currentPassword: accountForm.currentPassword || null,
        newPassword: accountForm.newPassword || null,
      })

      const updatedUser = { ...user, fullName: accountForm.fullName }
      localStorage.setItem('user', JSON.stringify(updatedUser))

      setSuccess(T[lang].saveSuccess)
      setAccountForm(prev => ({
        ...prev,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      }))
      setTimeout(() => setSuccess(''), 3000)
    } catch (err: any) {
      showMessageBox(err.response?.data || T[lang].error, 'error')
    } finally {
      setSaving(false)
    }
  }

  const t = T[lang]
  const isAr = lang === 'ar'
  const font = isAr ? "'Cairo', sans-serif" : "'Inter', sans-serif"

  if (loading) {
    return <SettingsLoadingScreen msg={t.loading} />
  }

  const tabs = [
    { key: 'clinic' as const, label: t.clinic, icon: '🏥' },
    { key: 'account' as const, label: t.account, icon: '👤' },
    { key: 'sessions' as const, label: t.sessions, icon: '💻' },
    { key: 'subscription' as const, label: t.subscription, icon: '💎' },
    ...(hasPermission('settings.edit') ? [{ key: 'whatsapp' as const, label: t.whatsapp, icon: '💬' }] : []),
  ]

  return (
    <div className="settings-shell" style={{ fontFamily: font, direction: isAr ? 'rtl' : 'ltr', background: '#F8FAFA', minHeight: '100vh', padding: '24px' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>

        {/* Header */}
        <div style={{ marginBottom: 28 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', gap: 8,
            background: PRIMARY_SOFT, border: `1px solid ${BORDER}`,
            borderRadius: 100, padding: '4px 16px', fontSize: 11,
            fontWeight: 600, color: PRIMARY, letterSpacing: '0.3px',
            marginBottom: 12,
          }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: PRIMARY, animation: 'soft-pulse 2s infinite' }} />
            {isAr ? 'إعدادات النظام' : 'System Settings'}
          </div>
          <h2 style={{ fontFamily: "'DM Serif Display', 'Georgia', serif", fontSize: 32, fontWeight: 500, color: TEXT_DARK, margin: 0, letterSpacing: '-0.3px' }}>
            ⚙️ {t.title}
          </h2>
          <p style={{ fontSize: 14, color: TEXT_MUTED, marginTop: 8 }}>
            {isAr ? 'إدارة بيانات العيادة والحساب والاشتراك' : 'Manage clinic, account and subscription settings'}
          </p>
        </div>

        {/* Tabs */}
        <div className="tabs-container">
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => {
                setActiveTab(tab.key)
                setSuccess('')
              }}
              className={`tab-btn ${activeTab === tab.key ? 'active' : ''}`}
            >
              <span>{tab.icon}</span> {tab.label}
            </button>
          ))}
        </div>

        {/* Messages */}
        {success && (
          <div className="alert-success">
            <span>✅ {success}</span>
            <button onClick={() => setSuccess('')} title={isAr?'إغلاق':'Dismiss'} aria-label={isAr?'إغلاق':'Dismiss'} className="btn-icon">✕</button>
          </div>
        )}

        {/* Clinic Tab */}
        {activeTab === 'clinic' && (
          <form onSubmit={handleSaveClinic}>
            <div className="form-card">
              <h3 className="form-title">🖼️ {isAr ? 'شعار العيادة' : 'Clinic Logo'}</h3>
              <p style={{ fontSize: 12.5, color: TEXT_MUTED, marginTop: -8, marginBottom: 18 }}>
                {isAr ? 'يظهر بصفحة تسجيل الدخول وبالمستندات المطبوعة (فواتير، تقارير)' : 'Shown on the login page and printed documents (invoices, reports)'}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 18, flexWrap: 'wrap' }}>
                <div style={{ width: 96, height: 96, borderRadius: 16, border: `1px solid ${BORDER}`, background: '#F8FAFA', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', flexShrink: 0 }}>
                  {logoPreview || logoUrl ? (
<img 
  src={logoPreview || getImageUrl(logoUrl)} 
  alt="logo"
  onError={(e) => {
    console.error('Image failed to load:', (e.target as HTMLImageElement).src)
  }}
  style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }} 
/>                 ) : (
                    <span style={{ fontSize: 32, opacity: 0.3 }}>🏥</span>
                  )}
                </div>
                <div>
                  <input type="file" accept=".png,.jpg,.jpeg,.webp,.svg" onChange={handleLogoSelect} id="logo-input" style={{ display: 'none' }} />
                  <label htmlFor="logo-input" style={{ display: 'inline-block', cursor: 'pointer', marginBottom: 8, background: '#E8F0F0', color: '#497072', border: 'none', borderRadius: 12, padding: '9px 18px', fontSize: 13, fontWeight: 600 }}>
                    {isAr ? 'اختر صورة' : 'Choose Image'}
                  </label>
                  {logoFile && (
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <button type="button" onClick={handleLogoUpload} disabled={uploadingLogo || !hasPermission('settings.edit')} className="btn-primary" style={{ padding: '8px 16px', fontSize: 12.5 }}>
                        {uploadingLogo ? T[lang].saving : (isAr ? 'رفع الشعار' : 'Upload Logo')}
                      </button>
                      <button type="button" onClick={() => { setLogoFile(null); setLogoPreview(null) }} style={{ background: 'none', border: 'none', color: TEXT_MUTED, fontSize: 12, cursor: 'pointer' }}>
                        {isAr ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  )}
                  <p style={{ fontSize: 10.5, color: TEXT_MUTED, marginTop: 6 }}>
                    {isAr ? 'PNG, JPG, WEBP, SVG — حتى 5 ميجا' : 'PNG, JPG, WEBP, SVG — up to 5 MB'}
                  </p>
                </div>
              </div>
            </div>

            <div className="form-card">
              <h3 className="form-title">🏥 {t.clinicInfo}</h3>
              <div className="form-grid">
                <FormField label={t.name} required>
                  <input name="name" value={clinicForm.name} onChange={handleClinicChange} className="form-input" required />
                </FormField>
                <FormField label={t.phone}>
                  <input name="phone" value={clinicForm.phone} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.email}>
                  <input type="email" name="email" value={clinicForm.email} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.website}>
                  <input name="website" value={clinicForm.website} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.address}>
                  <input name="address" value={clinicForm.address} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.taxNumber}>
                  <input name="taxNumber" value={clinicForm.taxNumber} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.description}>
                  <textarea name="description" value={clinicForm.description} onChange={handleClinicChange} className="form-textarea" rows={3} />
                </FormField>
                <FormField label={t.timeFormatLabel}>
                  <div>
                  <p style={{ fontSize: 11.5, color: TEXT_MUTED, margin: '0 0 8px' }}>{t.timeFormatHint}</p>
                  <div style={{ display: 'flex', gap: 8, border: `1px solid ${BORDER}`, borderRadius: 10, padding: 4, width: 'fit-content' }}>
                    {(['24', '12'] as const).map(fmt => (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => setClinicForm({ ...clinicForm, timeFormat: fmt })}
                        style={{
                          padding: '7px 16px', borderRadius: 8, border: 'none', cursor: 'pointer',
                          fontSize: 12.5, fontWeight: 600, transition: 'all 0.15s',
                          background: clinicForm.timeFormat === fmt ? PRIMARY : 'transparent',
                          color: clinicForm.timeFormat === fmt ? '#fff' : TEXT_MUTED,
                        }}
                      >
                        {fmt === '12' ? t.hour12 : t.hour24}
                      </button>
                    ))}
                  </div>
                  </div>
                </FormField>
                <FormField label={t.countryLabel}>
                  <div>
                    <p style={{ fontSize: 11.5, color: TEXT_MUTED, margin: '0 0 8px' }}>{t.countryHint}</p>
                    <select name="country" value={clinicForm.country} onChange={handleClinicChange} className="form-input">
                      {COUNTRIES.map(c => (
                        <option key={c.code} value={c.code}>{isAr ? c.nameAr : c.nameEn}</option>
                      ))}
                    </select>
                    <p style={{ fontSize: 11.5, color: TEXT_MUTED, margin: '8px 0 0' }}>
                      {t.currencyLabel}: {isAr ? getCountryByCode(clinicForm.country).symbolAr : getCountryByCode(clinicForm.country).symbolEn}
                    </p>
                  </div>
                </FormField>
              </div>
            </div>

            <div className="form-card">
              <h3 className="form-title">👤 {t.ownerInfo}</h3>
              <div className="form-grid">
                <FormField label={t.ownerName}>
                  <input name="ownerName" value={clinicForm.ownerName} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.ownerPhone}>
                  <input name="ownerPhone" value={clinicForm.ownerPhone} onChange={handleClinicChange} className="form-input" />
                </FormField>
                <FormField label={t.ownerEmail}>
                  <input type="email" name="ownerEmail" value={clinicForm.ownerEmail} onChange={handleClinicChange} className="form-input" />
                </FormField>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? t.saving : t.save}
              </button>
            </div>
          </form>
        )}

        {/* Account Tab */}
        {activeTab === 'account' && (
          <form onSubmit={handleSaveAccount}>
            <div className="form-card">
              <h3 className="form-title">👤 {t.account}</h3>
              <div className="form-grid">
                <FormField label={t.fullName} required>
                  <input name="fullName" value={accountForm.fullName} onChange={handleAccountChange} className="form-input" required />
                </FormField>
              </div>

              <div style={{ marginTop: 24 }}>
                <h4 style={{ fontSize: 14, fontWeight: 600, color: TEXT_DARK, marginBottom: 16, paddingBottom: 8, borderBottom: `1px solid ${BORDER}` }}>
                  🔐 {t.changePassword}
                </h4>
                <div className="form-grid">
                  <FormField label={t.currentPassword}>
                    <input type="password" name="currentPassword" value={accountForm.currentPassword} onChange={handleAccountChange} className="form-input" />
                  </FormField>
                  <FormField label={t.newPassword}>
                    <input type="password" name="newPassword" value={accountForm.newPassword} onChange={handleAccountChange} className="form-input" />
                  </FormField>
                  <FormField label={t.confirmPassword}>
                    <input type="password" name="confirmPassword" value={accountForm.confirmPassword} onChange={handleAccountChange} className="form-input" />
                  </FormField>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" disabled={saving} className="btn-primary">
                {saving ? t.saving : t.save}
              </button>
            </div>
          </form>
        )}

        {/* Sessions Tab */}
        {activeTab === 'sessions' && (
          <div className="form-card">
            <h3 className="form-title">💻 {t.sessions}</h3>
            {sessionsLoading ? (
              <div style={{ textAlign: 'center', padding: 40, color: TEXT_MUTED, fontSize: 13 }}>{t.sessionsLoading}</div>
            ) : sessions.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: TEXT_MUTED, fontSize: 13 }}>{t.sessionsEmpty}</div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {sessions.map(s => (
                  <div key={s.id} style={{
                    display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
                    border: `1px solid ${BORDER}`, borderRadius: 12, padding: '12px 16px',
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <p style={{ fontSize: 13, fontWeight: 600, color: TEXT_DARK, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {s.userAgent || t.sessionUnknownDevice}
                      </p>
                      <p style={{ fontSize: 11.5, color: TEXT_MUTED, margin: '4px 0 0' }}>
                        {t.sessionActiveSince} {formatDateTime(s.createdAt, lang)}
                        {s.ipAddress ? ` — ${s.ipAddress}` : ''}
                      </p>
                    </div>
                    <button onClick={() => handleRevokeSession(s.id)} disabled={revokingSessionId === s.id}
                      style={{
                        flexShrink: 0, padding: '7px 14px', borderRadius: 9, fontSize: 12, fontWeight: 600,
                        border: '1px solid #F0C4C4', background: '#FBEAEA', color: '#C0392B',
                        cursor: revokingSessionId === s.id ? 'not-allowed' : 'pointer',
                        opacity: revokingSessionId === s.id ? 0.6 : 1,
                      }}>
                      {t.sessionRevoke}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Subscription Tab */}
        {activeTab === 'subscription' && (
          <div className="subscription-card">
            {localLicense ? (
              <>
                <div className="subscription-header">
                  <div className="subscription-plan">🖥️ {isAr ? 'نسخة محلية مرخَّصة (on-premise)' : 'Licensed on-premise installation'}</div>
                </div>
                <div className="subscription-body">
                  <div style={{ paddingTop: 20, marginTop: 8, borderTop: `1px solid ${BORDER}` }}>
                    <UsageBar label={t.doctors} current={subscription?.currentDoctors ?? 0} max={localLicense.maxDoctors} lang={lang} />
                    <UsageBar label={t.users} current={subscription?.currentUsers ?? 0} max={localLicense.maxUsers} lang={lang} />
                    <UsageBar label={t.patientsThisMonth} current={subscription?.currentPatients ?? 0} max={localLicense.maxPatients} lang={lang} />
                  </div>
                  <p style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 16 }}>
                    {isAr
                      ? 'هذه حدود ترخيصك المحلي — بلا تاريخ انتهاء، ولا علاقة لها بأي تجربة مجانية مرتبطة بهذا الحساب'
                      : 'These are your local license limits — no expiry date, unrelated to any free-trial period on this account'}
                  </p>
                </div>
              </>
            ) : subscription ? (
              <>
                <div className="subscription-header">
                  <div className="subscription-plan">💎 {subscription.planName}</div>
                  <div className="subscription-period">
                    {subscription.billingCycle === 'monthly' ? t.monthly : t.yearly}
                  </div>
                </div>
                <div className="subscription-body">
                  <div className="subscription-info">
                    <span style={{ color: TEXT_MUTED }}>{t.expiryDate}</span>
                    <span style={{ fontWeight: 600, color: TEXT_DARK }}>
                      {new Date(subscription.endDate).toLocaleDateString(isAr ? 'ar-SA' : 'en-US')}
                    </span>
                  </div>

                  <div className="subscription-info" style={{ background: subscription.daysRemaining <= 7 ? '#FDF5F5' : '#E8F0F0' }}>
                    <span style={{ color: TEXT_MUTED }}>{t.daysRemaining}</span>
                    <span className="days-badge" style={{ background: subscription.daysRemaining <= 7 ? ERROR_TEXT : PRIMARY }}>
                      {subscription.daysRemaining} {t.day}
                    </span>
                  </div>

                  <div style={{ paddingTop: 20, marginTop: 8, borderTop: `1px solid ${BORDER}` }}>
                    <UsageBar label={t.patientsThisMonth} current={subscription.currentPatients} max={subscription.maxPatients} lang={lang} />
                    <UsageBar label={t.doctors} current={subscription.currentDoctors} max={subscription.maxDoctors} lang={lang} />
                    <UsageBar label={t.users} current={subscription.currentUsers} max={subscription.maxUsers} lang={lang} />
                  </div>
                </div>
              </>
            ) : (
              <div style={{ textAlign: 'center', padding: '60px 24px' }}>
                <span style={{ fontSize: 64, opacity: 0.5 }}>💎</span>
                <p style={{ fontSize: 14, color: TEXT_MUTED, marginTop: 16 }}>{t.noSubscription}</p>
              </div>
            )}
          </div>
        )}

        {/* WhatsApp Tab */}
        {activeTab === 'whatsapp' && (
          <div className="subscription-card" style={{ padding: 28 }}>
            <h3 style={{ fontFamily: "'DM Serif Display','Georgia',serif", fontSize: 20, fontWeight: 500, color: TEXT_DARK, margin: 0 }}>
              💬 {t.whatsappTitle}
            </h3>
            <p style={{ fontSize: 13, color: TEXT_MUTED, marginTop: 8, marginBottom: 24, maxWidth: 480 }}>
              {t.whatsappDesc}
            </p>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
              <span style={{
                fontSize: 12, fontWeight: 600, padding: '5px 14px', borderRadius: 100,
                background: whatsappStatus === 'open' ? '#E8F0F0' : '#F3F4F6',
                color: whatsappStatus === 'open' ? PRIMARY : TEXT_MUTED,
              }}>
                {whatsappStatus === 'open'
                  ? t.whatsappConnected
                  : whatsappStatus === 'qr' || whatsappStatus === 'connecting'
                    ? t.whatsappConnecting
                    : t.whatsappNotConnected}
              </span>
              {whatsappStatus === 'open' && whatsappPhone && (
                <span style={{ fontSize: 12.5, color: TEXT_MUTED }}>
                  {t.whatsappConnectedNumber}: <span style={{ color: TEXT_DARK, fontWeight: 600, fontFamily: 'monospace' }}>+{whatsappPhone}</span>
                </span>
              )}
            </div>

            {whatsappStatus === 'open' && whatsappQuota && (
              <div style={{ marginBottom: 20, fontSize: 12.5, color: TEXT_MUTED }}>
                {t.whatsappQuota}: {' '}
                {whatsappQuota.limit === -1 ? (
                  <span style={{ color: TEXT_DARK, fontWeight: 600 }}>{t.whatsappQuotaUnlimited}</span>
                ) : (
                  <span style={{ color: TEXT_DARK, fontWeight: 600 }}>
                    {Math.max(whatsappQuota.limit - whatsappQuota.used, 0)} {t.whatsappQuotaOf} {whatsappQuota.limit}
                  </span>
                )}
              </div>
            )}

            {whatsappStatus === 'open' && (
              <button onClick={handleWhatsappConnect} disabled={whatsappConnecting}
                style={{ background: 'transparent', border: `1px solid ${BORDER}`, color: TEXT_DARK, borderRadius: 10, padding: '9px 18px', fontSize: 13, fontWeight: 500, cursor: whatsappConnecting ? 'not-allowed' : 'pointer' }}>
                {t.whatsappReconnectBtn}
              </button>
            )}

            {(whatsappStatus === 'not_started' || whatsappStatus === 'logged_out') && (
              <button onClick={handleWhatsappConnect} disabled={whatsappConnecting}
                style={{ background: PRIMARY, color: '#FFFFFF', border: 'none', borderRadius: 10, padding: '9px 20px', fontSize: 13, fontWeight: 600, cursor: whatsappConnecting ? 'not-allowed' : 'pointer', opacity: whatsappConnecting ? 0.7 : 1 }}>
                {t.whatsappConnectBtn}
              </button>
            )}

            {(whatsappStatus === 'qr' || whatsappStatus === 'connecting') && (
              <div style={{ marginTop: 8 }}>
                <p style={{ fontSize: 13, color: TEXT_DARK, marginBottom: 16, maxWidth: 420 }}>{t.whatsappScanQr}</p>
                {whatsappQr ? (
                  <img src={whatsappQr} alt="WhatsApp QR"
                    style={{ width: 260, height: 260, border: `1px solid ${BORDER}`, borderRadius: 12, padding: 12, background: '#FFFFFF' }} />
                ) : (
                  <div style={{ width: 260, height: 260, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${BORDER}`, borderRadius: 12, color: TEXT_MUTED, fontSize: 13 }}>
                    {t.whatsappGeneratingQr}
                  </div>
                )}
              </div>
            )}

            <div className="form-card" style={{ marginTop: 24 }}>
              <h3 className="form-title">{t.whatsappTriggersTitle}</h3>
              <p style={{ fontSize: 12.5, color: TEXT_MUTED, marginTop: -8, marginBottom: 12 }}>
                {t.whatsappTriggersDesc}
              </p>
              <div style={{ borderTop: `1px solid ${BORDER}` }}>
                <div style={{ borderBottom: `1px solid ${BORDER}` }}>
                  <NotifyToggle label={t.notifyOnCreate} checked={clinicForm.notifyOnCreate} onChange={v => setClinicForm({ ...clinicForm, notifyOnCreate: v })} />
                </div>
                <div style={{ borderBottom: `1px solid ${BORDER}` }}>
                  <NotifyToggle label={t.notifyOnEdit} checked={clinicForm.notifyOnEdit} onChange={v => setClinicForm({ ...clinicForm, notifyOnEdit: v })} />
                </div>
                <div style={{ borderBottom: `1px solid ${BORDER}` }}>
                  <NotifyToggle label={t.notifyOnCancel} checked={clinicForm.notifyOnCancel} onChange={v => setClinicForm({ ...clinicForm, notifyOnCancel: v })} />
                </div>
                <div style={{ borderBottom: `1px solid ${BORDER}` }}>
                  <NotifyToggle label={t.notifyBefore12h} checked={clinicForm.notifyBefore12h} onChange={v => setClinicForm({ ...clinicForm, notifyBefore12h: v })} />
                </div>
                <div>
                  <NotifyToggle label={t.notifyBefore1h} checked={clinicForm.notifyBefore1h} onChange={v => setClinicForm({ ...clinicForm, notifyBefore1h: v })} />
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
              <button type="button" onClick={handleSaveClinic} disabled={saving || !hasPermission('settings.edit')} className="btn-primary">
                {saving ? t.saving : t.save}
              </button>
            </div>
          </div>
        )}

      </div>
    </div>
  )
}