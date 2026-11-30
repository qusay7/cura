import { useEffect, useState, lazy, Suspense } from 'react'
import { Routes, Route, Navigate, useLocation } from 'react-router-dom'
import api from './api/axios'
import Layout from './components/Layout'
import ProtectedRoute from './components/ProtectedRoute'
import PWAInstallPrompt from './components/PWAInstallPrompt'
import UpdatePrompt from './components/UpdatePrompt'
import { LoadingScreen } from './components/LoadingScreen'
import { trackPageView } from './lib/analytics'

// ✅ Code splitting — كل صفحة أصبحت ملفاً منفصلاً يُحمَّل فقط عند زيارتها فعلياً،
// بدل تحميل كود كل صفحات النظام (30+ صفحة) دفعة واحدة حتى لزائر لم يسجّل دخول بعد
const Login               = lazy(() => import('./pages/Login'))
// ✅ نسخة on-premise فقط — صفحة عامة دوماً (حتى بلا دخول)، لأن التفعيل خطوة
// تمهيدية قد تحدث قبل وجود أي مستخدم يسجّل دخول أصلاً
const Activation          = lazy(() => import('./pages/Activation'))
// ✅ نسخة on-premise فقط — شاشة إعداد أول عيادة (مرة واحدة فقط، الباك إند
// يرفض إنشاء عيادة ثانية على نفس التثبيت — انظر PublicSignupController)
const SetupClinic         = lazy(() => import('./pages/SetupClinic'))
const Dashboard           = lazy(() => import('./pages/Dashboard'))
const Patients            = lazy(() => import('./pages/Patients'))
const Doctors             = lazy(() => import('./pages/Doctors'))
const Appointments        = lazy(() => import('./pages/Appointments'))
const AddPatient          = lazy(() => import('./pages/AddPatient'))
const AddDoctor           = lazy(() => import('./pages/AddDoctor'))
const AddAppointment      = lazy(() => import('./pages/AddAppointment'))
const PatientDetail       = lazy(() => import('./pages/PatientDetail'))
const EditPatient         = lazy(() => import('./pages/EditPatient'))
const EditDoctor          = lazy(() => import('./pages/EditDoctor'))
const EditAppointment     = lazy(() => import('./pages/EditAppointment'))
const QuickVisit          = lazy(() => import('./pages/QuickVisit'))
const Schedules           = lazy(() => import('./pages/Schedules'))
const Settings            = lazy(() => import('./pages/Settings'))
const AddUser             = lazy(() => import('./pages/AddUser'))
const EditUser             = lazy(() => import('./pages/EditUser'))
const Users               = lazy(() => import('./pages/Users'))
const Departments         = lazy(() => import('./pages/Departments'))
const TreatmentTemplates  = lazy(() => import('./pages/TreatmentTemplates'))
const DiagnosisTemplates  = lazy(() => import('./pages/DiagnosisTemplates'))
const Procedures          = lazy(() => import('./pages/Procedures'))
const AuditLog            = lazy(() => import('./pages/AuditLog'))
const EmergencyCheckIn    = lazy(() => import('./pages/EmergencyCheckIn'))
const EmergencyDashboard  = lazy(() => import('./pages/EmergencyDashboard'))
const LabQueue            = lazy(() => import('./pages/LabQueue'))
const RadiologyQueue      = lazy(() => import('./pages/RadiologyQueue'))
const PharmacyQueue       = lazy(() => import('./pages/PharmacyQueue'))
const NursingQueue        = lazy(() => import('./pages/NursingQueue'))
const EmergencyPatientDetail = lazy(() => import('./pages/EmergencyPatientDetail'))
const ClinicPermissions   = lazy(() => import('./pages/ClinicPermissions'))
const Reports             = lazy(() => import('./pages/Reports'))
const ActivityLog         = lazy(() => import('./pages/ActivityLog'))
const SuperAdminClinics   = lazy(() => import('./pages/SuperAdmin/Clinics'))
const SuperAdminWorkloadReport = lazy(() => import('./pages/SuperAdmin/WorkloadReport'))
const SuperAdminPlans     = lazy(() => import('./pages/SuperAdmin/Plans'))
const OnPremiseLicenses   = lazy(() => import('./pages/SuperAdmin/OnPremiseLicenses'))
const ErrorLogs           = lazy(() => import('./pages/SuperAdmin/ErrorLogs'))
const Queue               = lazy(() => import('./pages/Queue'))
const AppointmentDetail   = lazy(() => import('./pages/AppointmentDetail'))
const PatientVisitNotes   = lazy(() => import('./pages/PatientVisitNotes'))
const LandingPage         = lazy(() => import('./pages/LandingPage'))
const FeaturesPage        = lazy(() => import('./pages/FeaturesPage'))
const PricingPage         = lazy(() => import('./pages/PricingPage'))
const FaqPage             = lazy(() => import('./pages/FaqPage'))
const AboutPage           = lazy(() => import('./pages/AboutPage'))
const CardPage            = lazy(() => import('./pages/CardPage'))
const Insurance           = lazy(() => import('./pages/Insurance'))
const Payments            = lazy(() => import('./pages/Payments'))
const Staff               = lazy(() => import('./pages/Staff'))
const Settlements         = lazy(() => import('./pages/Settlements'))
const DoctorDaily         = lazy(() => import('./pages/DoctorDaily'))
const VisitWorkspace      = lazy(() => import('./pages/VisitWorkspace'))
const Invoices            = lazy(() => import('./pages/Invoices'))
const DoctorCalendar      = lazy(() => import('./pages/DoctorCalendar'))
// ✅ يزامن <html lang>/dir مع اللغة الفعلية — كانت تتغيّر ترجمة النصوص فقط
// بدون خصائص المستند نفسها، فتقرأ تقنيات المساعدة (قارئ الشاشة) لغة خاطئة
const applyDocumentLang = (lang: 'ar' | 'en') => {
  document.documentElement.lang = lang
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'
}

// ✅ الـ PWA يفتح دومًا على start_url ("/"). إذا كانت عيادة محفوظة ولا يوجد
// تسجيل دخول فعّال، اذهب مباشرة لواجهة تسجيل الدخول الخاصة بها بدل الصفحة الرئيسية
const isOnPremBuild = import.meta.env.VITE_DEPLOYMENT_MODE === 'onprem'

function RootRoute() {
  const hasToken = !!localStorage.getItem('_auth_tokens')
  const savedSubdomain = localStorage.getItem('clinicSubdomain')
  // ✅ نسخة on-premise فقط (عبر علم وقت البناء، لا فحص وقت التشغيل) — بدون
  // هذا الفحص كانت الصفحة التسويقية السحابية (LandingPage) تظهر دوماً على
  // الجذر بدل شاشة التفعيل أو تسجيل الدخول. مقيَّد بعلم البناء حتى لا يؤثر
  // على الـ prerendering الثابت لنسخة الويب (لا يوجد useEffect وقت SSR أصلاً،
  // لكن نتجنّب حتى الحالة الأولية "جارٍ التحميل" على صفحة تسويقية مُفهرَسة)
  // ✅ 'checking' أثناء الفحص، null = ليست on-premise (أو فشل الفحص)، أو مسار
  // الوجهة النهائي: /activate (غير مفعَّلة) → /setup (مفعَّلة، بلا عيادة بعد،
  // أول تشغيل) → /login (مفعَّلة وفيها عيادة بالفعل)
  const [onPremTarget, setOnPremTarget] = useState<string | null | 'checking'>(
    isOnPremBuild ? 'checking' : null
  )

  useEffect(() => {
    if (!isOnPremBuild) return
    api.get('/license/status')
      .then(async res => {
        if (!res.data?.isActivated) { setOnPremTarget('/activate'); return }
        try {
          const existsRes = await api.get('/public/clinic-exists')
          setOnPremTarget(existsRes.data?.exists ? '/login' : '/setup')
        } catch {
          setOnPremTarget('/login')
        }
      })
      .catch(() => setOnPremTarget(null))
  }, [])

  if (onPremTarget === 'checking') return <LoadingScreen fullScreen />
  if (onPremTarget) {
    return <Navigate to={onPremTarget} replace />
  }

  if (!hasToken && savedSubdomain) {
    return <Navigate to={`/login/${savedSubdomain}`} replace />
  }
  return <LandingPage />
}

function App() {
  const location = useLocation()

  useEffect(() => {
    const stored = (localStorage.getItem('cura-lang') as 'ar' | 'en') || 'en'
    applyDocumentLang(stored)

    const onLangChange = (e: Event) => applyDocumentLang((e as CustomEvent).detail)
    window.addEventListener('cura-lang-change', onLangChange)
    return () => window.removeEventListener('cura-lang-change', onLangChange)
  }, [])

  useEffect(() => {
    trackPageView(location.pathname + location.search)
  }, [location])

  return (
    <>
      <Suspense fallback={<LoadingScreen fullScreen />}>
      <Routes>
        <Route path="/" element={<RootRoute />} />
        <Route path="/features" element={<FeaturesPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/faq" element={<FaqPage />} />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/card" element={<CardPage />} />
        {/* ── عام ── */}
       <Route path="/login/:subdomain?" element={<Login />} />
        <Route path="/activate" element={<Activation />} />
        <Route path="/setup" element={<SetupClinic />} />

        {/* ── Dashboard ── */}
        <Route path="/dashboard" element={
          <ProtectedRoute>
            <Layout><Dashboard /></Layout>
          </ProtectedRoute>
        } />

        {/* ── المرضى ── */}
        <Route path="/patients" element={
          <ProtectedRoute permission="patients.view">
            <Layout><Patients /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/patients/add" element={
          <ProtectedRoute permission="patients.create">
            <Layout><AddPatient /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/patients/:id" element={
          <ProtectedRoute permission="patients.view">
            <Layout><PatientDetail /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/patients/:id/edit" element={
          <ProtectedRoute permission="patients.edit">
            <Layout><EditPatient /></Layout>
          </ProtectedRoute>
        } />
        {/* ── سجل زيارات المريض ── */}
        <Route path="/patients/:patientId/visit-notes" element={
          <ProtectedRoute permission="patients.view">
            <Layout><PatientVisitNotes /></Layout>
          </ProtectedRoute>
        } />

        {/* ── الأطباء ── */}
        <Route path="/doctors" element={
          <ProtectedRoute permission="doctors.view">
            <Layout><Doctors /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/doctors/add" element={
          <ProtectedRoute permission="doctors.create">
            <Layout><AddDoctor /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/doctors/:id/edit" element={
          <ProtectedRoute permission="doctors.edit">
            <Layout><EditDoctor /></Layout>
          </ProtectedRoute>
        } />

        {/* ── المواعيد ── */}
        <Route path="/appointments" element={
          <ProtectedRoute permission="appointments.view">
            <Layout><Appointments /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/appointments/add" element={
          <ProtectedRoute permission="appointments.create">
            <Layout><AddAppointment /></Layout>
          </ProtectedRoute>
        } />
        {/* ✅ تفاصيل الموعد — قبل edit */}
        <Route path="/appointments/:id" element={
          <ProtectedRoute permission="appointments.view">
            <Layout><AppointmentDetail /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/appointments/:id/edit" element={
          <ProtectedRoute permission="appointments.edit">
            <Layout><EditAppointment /></Layout>
          </ProtectedRoute>
        } />

        {/* ── الجداول ── */}
        <Route path="/schedules" element={
          <ProtectedRoute permission="schedules.clinic.view">
            <Layout><Schedules /></Layout>
          </ProtectedRoute>
        } />

        {/* ── تقويم الطبيب ── */}
<Route path="/doctor-calendar" element={
  <ProtectedRoute permission="appointments.view">
    <Layout><DoctorCalendar /></Layout>
  </ProtectedRoute>
} />

        {/* ── الزيارة السريعة ── */}
        <Route path="/quick-visit" element={
          <ProtectedRoute>
            <Layout><QuickVisit /></Layout>
          </ProtectedRoute>
        } />

        {/* ── المستخدمون ── */}
        <Route path="/users" element={
          <ProtectedRoute permission="users.view">
            <Layout><Users /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/users/add" element={
          <ProtectedRoute permission="users.create">
            <Layout><AddUser /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/users/edit/:id" element={
          <ProtectedRoute permission="users.create">
            <Layout><EditUser /></Layout>
          </ProtectedRoute>
        } />

        {/* ── الأقسام ── */}
        <Route path="/departments" element={
          <ProtectedRoute permission="departments.manage">
            <Layout><Departments /></Layout>
          </ProtectedRoute>
        } />

        {/* ── قوالب الزيارة ── */}
        <Route path="/treatment-templates" element={
          <ProtectedRoute permission="departments.manage">
            <Layout><TreatmentTemplates /></Layout>
          </ProtectedRoute>
        } />

        {/* ── اقتراحات التشخيص والأدوية ── */}
        <Route path="/diagnosis-templates" element={
          <ProtectedRoute permission="departments.manage">
            <Layout><DiagnosisTemplates /></Layout>
          </ProtectedRoute>
        } />

        {/* ── كتالوج الإجراءات ── */}
        <Route path="/procedures" element={
          <ProtectedRoute permission="departments.manage">
            <Layout><Procedures /></Layout>
          </ProtectedRoute>
        } />

        {/* ── سجل التدقيق — مين أنشأ/عدّل كل سجل ومتى (ClinicAdmin/SuperAdmin فقط
            فعلياً عبر الباك إند؛ صلاحية settings.view هنا نفس معيار شاشة
            الصلاحيات /permissions) ── */}
        <Route path="/audit-log" element={
          <ProtectedRoute permission="settings.view">
            <Layout><AuditLog /></Layout>
          </ProtectedRoute>
        } />

        {/* ── الطوارئ — تسجيل الدخول صلاحية منفصلة عن إدارة الحالة كاملة، عشان
            الاستقبال يقدر يسجّل دخول مرضى بدون صلاحية متابعة/خروج المريض ── */}
        <Route path="/emergency/check-in" element={
          <ProtectedRoute permission={['emergency.checkin', 'emergency.manage', 'queue.manage']}>
            <Layout><EmergencyCheckIn /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/emergency/dashboard" element={
          <ProtectedRoute permission={['emergency.checkin', 'emergency.manage', 'queue.manage']}>
            <Layout><EmergencyDashboard /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/lab" element={
          <ProtectedRoute permission="lab.manage">
            <Layout><LabQueue /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/radiology" element={
          <ProtectedRoute permission="radiology.manage">
            <Layout><RadiologyQueue /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/pharmacy" element={
          <ProtectedRoute permission="pharmacy.manage">
            <Layout><PharmacyQueue /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/nursing" element={
          <ProtectedRoute permission="nursing.manage">
            <Layout><NursingQueue /></Layout>
          </ProtectedRoute>
        } />
        {/* ✅ الملف الطبي الكامل (علامات حيوية/تشخيص/إجراءات) — emergency.manage
            فقط (الطبيب)، بدون queue.manage. الاستقبال/المحاسب يتعاملون مع الدفع
            والخروج من لوحة الطوارئ مباشرة (معاينة/تسجيل خروج) بدون فتح هذي الصفحة ── */}
        <Route path="/emergency/:id" element={
          <ProtectedRoute permission={['emergency.manage']}>
            <Layout><EmergencyPatientDetail /></Layout>
          </ProtectedRoute>
        } />

        {/* ── التقارير ── */}
        <Route path="/reports" element={
          <ProtectedRoute permission="reports.view">
            <Layout><Reports /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/activity-log" element={
          <ProtectedRoute permission="reports.view">
            <Layout><ActivityLog /></Layout>
          </ProtectedRoute>
        } />

        {/* ── الصلاحيات ── */}
        <Route path="/permissions" element={
          <ProtectedRoute permission="settings.view">
            <Layout><ClinicPermissions /></Layout>
          </ProtectedRoute>
        } />

        {/* ── الإعدادات ── */}
        <Route path="/settings" element={
          <ProtectedRoute permission="settings.view">
            <Layout><Settings /></Layout>
          </ProtectedRoute>
        } />

        {/* ── SuperAdmin ── */}
        <Route path="/superadmin/clinics" element={
          <ProtectedRoute role="SuperAdmin">
            <Layout><SuperAdminClinics /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/superadmin/plans" element={
          <ProtectedRoute role="SuperAdmin">
            <Layout><SuperAdminPlans /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/superadmin/onpremise-licenses" element={
          <ProtectedRoute role="SuperAdmin">
            <Layout><OnPremiseLicenses /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/superadmin/workload-report" element={
          <ProtectedRoute role="SuperAdmin">
            <Layout><SuperAdminWorkloadReport /></Layout>
          </ProtectedRoute>
        } />
        <Route path="/superadmin/error-logs" element={
          <ProtectedRoute role="SuperAdmin">
            <Layout><ErrorLogs /></Layout>
          </ProtectedRoute>
        } />

        <Route path="/invoices" element={
          <ProtectedRoute permission="payments.view">
            <Layout><Invoices /></Layout>
          </ProtectedRoute>
        } />
        
        {/* ── قائمة الانتظار ── */}
        <Route path="/queue" element={
          <ProtectedRoute>
            <Layout><Queue /></Layout>
          </ProtectedRoute>
        } />
          
        <Route path="/insurance" element={
          <ProtectedRoute>
            <Layout><Insurance /></Layout>
          </ProtectedRoute>
        } />

        <Route path="/payments" element={
          <ProtectedRoute>
            <Layout><Payments /></Layout>
          </ProtectedRoute>
        } />

        <Route path="/staff" element={
          <ProtectedRoute>
            <Layout><Staff /></Layout>
          </ProtectedRoute>
        } />

        {/* ── التسويات المالية ── */}
        <Route path="/settlements" element={
          <ProtectedRoute permission="reports.view">
            <Layout><Settlements /></Layout>
          </ProtectedRoute>
        } />

        <Route path="/daily" element={
          <ProtectedRoute>
            <Layout><DoctorDaily /></Layout>
            </ProtectedRoute>
          } />
          <Route path="/visit/:appointmentId" element={
            <ProtectedRoute><Layout><VisitWorkspace /></Layout>
            </ProtectedRoute>
            } />

        {/* ── Redirects ── */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
      </Suspense>
      {/* ✅ PWA Install Prompt */}
      <PWAInstallPrompt />
      {/* ✅ تنبيه وجود نسخة أحدث — يتحقق كل دقيقة، بدل ما يحتاج المستخدم يمسح
          بيانات المتصفح يدوياً عشان يشوف أي نشر جديد */}
      <UpdatePrompt />
    </>
  )
}
export default App