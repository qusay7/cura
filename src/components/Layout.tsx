import { useNavigate, useLocation } from 'react-router-dom'
import { useState, useEffect } from 'react'
import logo from '../assets/logo.png'
import api from '../api/axios'
import { hasPermission } from '../utils/permissions'
import { isHour12 } from '../utils/i18n'
import OnboardingTour, { type TourStep } from './OnboardingTour'
import MessageBoxHost from './MessageBoxHost'

// ✅ جولة تعريفية قصيرة — تظهر تلقائياً مرة واحدة فقط لكل مستخدم عند أول دخوله
// للوحة التحكم، ويمكن إعادة تشغيلها يدوياً من زر "جولة تعريفية" بأسفل القائمة
const TOUR_STEPS: TourStep[] = [
  {
    target: null,
    titleAr: 'مرحباً بك في CURA 👋', titleEn: 'Welcome to CURA 👋',
    descAr: 'جولة سريعة من 6 خطوات تعرّفك على أهم أجزاء النظام. يمكنك تخطّيها في أي وقت.',
    descEn: "A quick 6-step tour of the system's key areas. You can skip it anytime.",
  },
  {
    target: '[data-tour="tour-group-home"]',
    titleAr: 'الرئيسية', titleEn: 'Home',
    descAr: 'لوحة تحكم سريعة تعرض أرقام اليوم: المرضى، المواعيد، والإيرادات دفعة واحدة.',
    descEn: "A quick dashboard showing today's numbers: patients, appointments, and revenue at a glance.",
  },
  {
    target: '[data-tour="tour-group-clinical"]',
    titleAr: 'المرضى والمواعيد', titleEn: 'Patients & Appointments',
    descAr: 'من هنا تدير سجلات المرضى، تحجز المواعيد، وتتابع جدول العيادة اليومي.',
    descEn: 'Manage patient records, book appointments, and follow the daily clinic schedule from here.',
  },
  {
    target: '[data-tour="tour-group-finance"]',
    titleAr: 'المالية', titleEn: 'Finance',
    descAr: 'الفواتير والمدفوعات والتقارير المالية لعيادتك، كلها في مكان واحد.',
    descEn: "Your clinic's invoices, payments, and financial reports — all in one place.",
  },
  
  {
    target: '[data-tour="tour-notif-bell"]',
    titleAr: 'الإشعارات', titleEn: 'Notifications',
    descAr: 'أي تنبيه مهم — موعد جديد، تذكير — يظهر هنا فوراً.',
    descEn: 'Anything important — a new appointment, a reminder — shows up here right away.',
  },
  {
    target: '[data-tour="tour-user-menu"]',
    titleAr: 'حسابك', titleEn: 'Your Account',
    descAr: 'من هنا تصل لملفك الشخصي. وزر تسجيل الخروج وتبديل اللغة موجودان أسفل القائمة الجانبية.',
    descEn: 'Access your profile from here. Sign out and the language switch are at the bottom of the sidebar.',
  },
]

const TOUR_SEEN_KEY = (email: string) => `cura-tour-seen-${email || 'guest'}`

const layoutCss = `

@keyframes fade-in { from { opacity:0; transform:translateY(8px);} to { opacity:1; transform:translateY(0);} }
@keyframes slide-overlay { from { opacity:0;} to { opacity:1;} }
@keyframes notification-slide { from { opacity:0; transform:translateX(20px);} to { opacity:1; transform:translateX(0);} }
@keyframes bell-ring { 0%{transform:rotate(0)} 25%{transform:rotate(15deg)} 50%{transform:rotate(-15deg)} 75%{transform:rotate(5deg)} 100%{transform:rotate(0)} }

*, *::before, *::after { box-sizing: border-box; }

.layout-shell {
  min-height: 100dvh;
  display: flex;
  flex-direction: row;
  background: #F5F7F8;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
}

/* ── العمود الأيمن/الأيسر (بحسب اللغة): Top Bar + المحتوى فوق بعض،
   بينما القائمة الجانبية بجانبه على طول الشاشة كاملة ── */
.content-column {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-width: 0;
}

/* ── Top Bar ── */
.top-bar {
  position: sticky;
  top: 0;
  z-index: 100;
  background: #FFFFFF;
  border-bottom: 1px solid rgba(73,112,114,0.12);
  padding: 10px 20px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  min-height: 62px;
}

.top-bar-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: nowrap;
}

/* التاريخ والوقت */
.datetime-card {
  background: #E8F0F0;
  border-radius: 12px;
  padding: 6px 12px;
  min-width: 180px;
  flex-shrink: 0;
}

/* Plan Badge */
.plan-badge {
  background: #FFFFFF;
  border: 1px solid #DCE5E5;
  border-radius: 100px;
  padding: 5px 12px 5px 8px;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

/* User Menu */
.user-menu {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
  padding: 4px 8px;
  border-radius: 100px;
  transition: background 0.2s ease;
  flex-shrink: 0;
  border: none;
  background: none;
  font: inherit;
  color: inherit;
  text-align: inherit;
}
.user-menu:hover { background: #E8F0F0; }

.user-avatar {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: linear-gradient(135deg, #497072 0%, #8BAFB1 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 14px;
  font-weight: 600;
  color: #FFFFFF;
  flex-shrink: 0;
}

.user-info { text-align: right; }
.user-name { font-size: 13px; font-weight: 600; color: #2C3E3F; margin: 0; }
.user-role { font-size: 10px; color: #556E70; margin: 0; }

/* Logout Button */
.logout-top-btn {
  background: none;
  border: 1px solid rgba(73,112,114,0.25);
  border-radius: 40px;
  padding: 7px 14px;
  font-size: 12px;
  color: #497072;
  cursor: pointer;
  transition: all 0.2s ease;
  white-space: nowrap;
  flex-shrink: 0;
}
.logout-top-btn:hover { background: rgba(73,112,114,0.1); border-color: #497072; }

/* Hamburger */
.hamburger-btn {
  display: none;
  background: #FFFFFF;
  border: 1px solid rgba(73,112,114,0.2);
  border-radius: 12px;
  width: 40px;
  height: 40px;
  cursor: pointer;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  flex-shrink: 0;
}
.hamburger-btn:hover { background: #E8F0F0; }

/* Notification */
.notification-btn {
  position: relative;
  background: #E8F0F0;
  border: none;
  border-radius: 50%;
  width: 38px;
  height: 38px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: all 0.2s ease;
  flex-shrink: 0;
}
.notification-btn:hover { background: #DCE5E5; }
.notification-badge {
  position: absolute;
  top: -4px; right: -4px;
  background: #79674D;
  color: #FFFFFF;
  font-size: 10px;
  font-weight: 600;
  border-radius: 50%;
  width: 18px; height: 18px;
  display: flex; align-items: center; justify-content: center;
}
.notification-dropdown {
  position: absolute;
  top: 48px;
  width: 340px;
  max-width: calc(100vw - 24px);
  background: #FFFFFF;
  border: 1px solid #DCE5E5;
  border-radius: 16px;
  box-shadow: 0 8px 32px rgba(0,0,0,0.08);
  z-index: 1000;
  overflow: hidden;
  animation: notification-slide 0.3s ease;
}

/* ── Sidebar — على طول الشاشة كاملة، وليس بعد نهاية Top Bar ── */
.sidebar {
  width: 250px;
  height: 100dvh;
  background: #FFFFFF;
  display: flex;
  flex-direction: column;
  flex-shrink: 0;
  position: sticky;
  top: 0;
  overflow-y: auto;
  transition: all 0.3s ease;
}

.layout-shell[dir=rtl] .sidebar { border-left: 1px solid rgba(73,112,114,0.12); border-right: none; }
.layout-shell[dir=ltr] .sidebar { border-right: 1px solid rgba(73,112,114,0.12); border-left: none; }

.sidebar-overlay {
  position: fixed; top:0; left:0; right:0; bottom:0;
  background: rgba(0,0,0,0.45);
  z-index: 998;
  animation: slide-overlay 0.3s ease;
}

.sidebar-mobile {
  position: fixed; top:0; left:0; bottom:0;
  width: 270px;
  background: #FFFFFF;
  z-index: 999;
  transform: translateX(-100%);
  transition: transform 0.3s ease;
  overflow-y: auto;
  box-shadow: 2px 0 16px rgba(0,0,0,0.1);
}
.sidebar-mobile.open { transform: translateX(0); }
.layout-shell[dir=rtl] .sidebar-mobile { left:auto; right:0; transform:translateX(100%); }
.layout-shell[dir=rtl] .sidebar-mobile.open { transform:translateX(0); }

/* Nav */
.nav-btn {
  width: 100%;
  border: none;
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  margin-bottom: 3px;
  transition: all 0.2s ease;
  font-size: 13px;
  font-weight: 500;
  color: #5C6F73;
}
.nav-btn:hover { background: #E8F0F0; color: #497072; }
.nav-btn.active { background: #E8F0F0; color: #497072; font-weight: 600; }
.nav-btn.active .nav-indicator { opacity: 1; }
.nav-indicator {
  width: 3px; height: 22px;
  background: #497072;
  border-radius: 100px;
  opacity: 0;
  transition: opacity 0.2s;
  margin-inline-start: auto;
  flex-shrink: 0;
}

.nav-group-btn {
  width: 100%;
  border: none;
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  margin-bottom: 3px;
  transition: all 0.2s ease;
  font-size: 12.5px;
  font-weight: 600;
  color: #2C3E3F;
  font-family: inherit;
}
.nav-group-btn:hover { background: #F1F5F5; }
.nav-group-chevron { margin-inline-start: auto; font-size: 10px; color: #8BAFB1; transition: transform 0.2s ease; }
.nav-group-chevron.open { transform: rotate(180deg); }
.nav-group-items { padding-inline-start: 10px; }

/* Lang Toggle */
.lang-toggle { display:flex; gap:4px; background:#E8EDEE; border-radius:100px; padding:3px; }
.lang-btn { border:none; border-radius:100px; padding:5px 13px; font-size:11px; font-weight:600; cursor:pointer; transition:all 0.2s; background:transparent; color:#8BAFB1; }
.lang-btn.active { background:#497072; color:#FFFFFF; box-shadow:0 2px 4px rgba(73,112,114,0.2); }

/* Logout */
.logout-btn {
  width:100%; border:1px solid rgba(73,112,114,0.25);
  background:rgba(73,112,114,0.05); color:#497072;
  border-radius:12px; padding:10px; font-size:13px; font-weight:500;
  cursor:pointer; transition:all 0.2s; font-family:inherit;
  display:flex; align-items:center; justify-content:center; gap:8px;
}
.logout-btn:hover { background:rgba(73,112,114,0.12); border-color:rgba(73,112,114,0.4); }

/* Main Content */
.main-content {
  flex:1;
  padding: 20px 20px 40px;
  overflow: auto;
  animation: fade-in 0.4s ease both;
  min-width: 0;
}

/* ── Responsive ── */

/* Tablet 768-1024 */
@media (max-width: 1024px) {
  .sidebar { width: 220px; }
  .datetime-card { min-width: 160px; }
  .plan-badge { display: none; }
}

/* Mobile < 768 */
@media (max-width: 768px) {
  .sidebar { display: none; }
  .hamburger-btn { display: flex; }
  .datetime-card { display: none; }
  .user-info { display: none; }
  .plan-badge { display: none; }
  .logout-top-btn { display: none; }
  .top-bar { padding: 8px 14px; min-height: 56px; }
  .main-content { padding: 14px 12px 32px; }

  /* ✅ الجرس مو دايماً بحافة الشاشة — تثبيت القائمة بموضع الشاشة نفسها (لا بالأب
     النسبي) يمنعها تطلع خارج الإطار بغض النظر عن مكان الجرس بالرأس */
  .notification-dropdown {
    position: fixed !important;
    left: 8px !important;
    right: 8px !important;
    top: 60px !important;
    width: auto !important;
    max-width: none !important;
  }
}

/* Very small < 400 */
@media (max-width: 400px) {
  .top-bar { padding: 8px 10px; gap: 6px; }
  .main-content { padding: 10px 10px 28px; }
}

@media (min-width: 769px) {
  .sidebar-mobile, .sidebar-overlay { display: none !important; }
}

/* ══════════════════════════════════════════════════════════
   ✅ الطباعة — تخفي كل شي إلا المحتوى الفعلي (بدون قائمة جانبية،
   شريط علوي، أزرار...) — تشتغل تلقائياً بكل صفحة بالنظام، بدون
   أي تعديل إضافي لأي صفحة لحالها
   ══════════════════════════════════════════════════════════ */
@media print {
  .sidebar, .sidebar-mobile, .sidebar-overlay, .top-bar,
  .logout-btn, .logout-top-btn, .notification-bell, .notification-dropdown,
  .no-print, button {
    display: none !important;
  }
  .main-content {
    padding: 0 !important;
    margin: 0 !important;
    width: 100% !important;
  }
  .layout-shell {
    display: block !important;
  }
  body, .layout-shell, .main-content {
    background: #FFFFFF !important;
  }
  * {
    box-shadow: none !important;
  }
}

/* ✅ رأس طباعة موحّد (شعار العيادة + الاسم) — يُستخدم عبر مكوّن <PrintHeader/>
   بأي صفحة، مخفي بالشاشة العادية، يظهر بس وقت الطباعة */
.print-only-header { display: none; }
@media print {
  .print-only-header {
    display: flex !important; align-items: center; justify-content: space-between;
    gap: 14px; margin-bottom: 20px; padding-bottom: 14px; border-bottom: 2px solid #DCE5E5;
  }
}
`

const PRIMARY = '#497072'
const TEXT_DARK = '#2C3E3F'
const TEXT_MUTED = '#556E70'
const BORDER = '#DCE5E5'

const LANG_KEY = 'cura-lang'
export function getStoredLang(): 'ar' | 'en' {
  return (localStorage.getItem(LANG_KEY) as 'ar' | 'en') || 'en'
}

interface Notification {
  id: string; title: string; message: string; createdAt: string
  read: boolean; type: 'appointment' | 'alert' | 'system' | 'visit-finished'
  relatedAppointmentId?: string | null
}

// ✅ "منذ 5 دقائق" بدل وقت ثابت من السيرفر — يبقى صحيح بين كل تحديث بدون إعادة الجلب
const timeAgo = (iso: string, isAr: boolean): string => {
  const diffMs = Date.now() - new Date(iso + (iso.endsWith('Z') ? '' : 'Z')).getTime()
  const mins = Math.floor(diffMs / 60000)
  if (mins < 1) return isAr ? 'الآن' : 'just now'
  if (mins < 60) return isAr ? `منذ ${mins} ${mins === 1 ? 'دقيقة' : 'دقائق'}` : `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return isAr ? `منذ ${hours} ${hours === 1 ? 'ساعة' : 'ساعات'}` : `${hours}h ago`
  const days = Math.floor(hours / 24)
  return isAr ? `منذ ${days} ${days === 1 ? 'يوم' : 'أيام'}` : `${days}d ago`
}

const T = {
  ar: { notifications: 'الإشعارات', markAllRead: 'تحديد الكل كمقروء', noNotifications: 'لا توجد إشعارات جديدة', viewAll: 'عرض الكل', plan: 'الباقة', logout: 'تسجيل الخروج', localDateTime: 'التاريخ والوقت المحلي' },
  en: { notifications: 'Notifications', markAllRead: 'Mark all as read', noNotifications: 'No new notifications', viewAll: 'View all', plan: 'Plan', logout: 'Sign Out', localDateTime: 'Local Date & Time' },
}

// ─── Sidebar ─────────────────────────────────────────────────────────────────
const Sidebar = ({ lang, isAr, onNavigate, hasElectronicInvoicing, hasMultipleDepartments, hasActiveEmergencyDept, hasActiveLabDept, hasActiveRadiologyDept, hasActivePharmacyDept, hasActiveNursingDept, onStartTour, enableTourTargets }: {
  lang: 'ar' | 'en'; isAr: boolean; onNavigate?: () => void
  hasElectronicInvoicing?: boolean; hasMultipleDepartments?: boolean; hasActiveEmergencyDept?: boolean; hasActiveLabDept?: boolean; hasActiveRadiologyDept?: boolean; hasActivePharmacyDept?: boolean; hasActiveNursingDept?: boolean
  onStartTour?: () => void
  // ✅ القائمة تُرسم مرتين (نسخة الموبايل المخفية + نسخة سطح المكتب) — نضع
  // data-tour على نسخة سطح المكتب فقط، وإلا كان querySelector يلتقط نسخة
  // الموبايل المخفية (أسبق بترتيب DOM) فتظهر الجولة خارج الشاشة تماماً
  enableTourTargets?: boolean
}) => {
  const navigate = useNavigate()
  const location = useLocation()
  const [, setLang] = useState(lang)

  const user = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}') } catch { return {} } })()
  const menuGroups = [
    {
      key: 'home', labelAr: 'الرئيسية', labelEn: 'Home', icon: 'ti-layout-dashboard',
      items: [
        { path: '/dashboard', labelAr: 'الرئيسية', labelEn: 'Home', icon: 'ti-layout-dashboard', permission: null, superAdminOnly: false },
      ],
    },
    {
      key: 'clinical', labelAr: 'المرضى والمواعيد', labelEn: 'Patients & Appointments', icon: 'ti-calendar',
      items: [
        { path: '/patients', labelAr: 'المرضى', labelEn: 'Patients', icon: 'ti-users', permission: 'patients.view', superAdminOnly: false },
        { path: '/doctors', labelAr: 'الأطباء', labelEn: 'Doctors', icon: 'ti-stethoscope', permission: 'doctors.view', superAdminOnly: false },
        { path: '/appointments', labelAr: 'المواعيد', labelEn: 'Appointments', icon: 'ti-calendar', permission: 'appointments.view', superAdminOnly: false },
        { path: '/daily', labelAr: 'جدول اليوم', labelEn: "Today's Schedule", icon: 'ti-calendar-event', permission: 'daily.view', superAdminOnly: false },
        { path: '/doctor-calendar', labelAr: 'تقويم الطبيب', labelEn: 'Doctor Calendar', icon: 'ti-calendar-week', permission: 'appointments.view', superAdminOnly: false },
      ],
    },
    {
      key: 'clinic', labelAr: 'إدارة العيادة', labelEn: 'Clinic Management', icon: 'ti-building-hospital',
      items: [

        { path: '/schedules', labelAr: 'دوام العيادة', labelEn: 'Clinic Hours', icon: 'ti-calendar-time', permission: 'schedules.clinic.view', superAdminOnly: false },
        { path: '/staff', labelAr: 'فريق العمل', labelEn: 'Staff', icon: 'ti-users', permission: 'staff.view', superAdminOnly: false },
        { path: '/departments', labelAr: 'الأقسام', labelEn: 'Departments', icon: 'ti-building-hospital', permission: 'departments.manage', superAdminOnly: false, feature: 'multipleDepartments' as const },
        { path: '/treatment-templates', labelAr: 'قوالب الزيارة', labelEn: 'Visit Templates', icon: 'ti-clipboard-list', permission: 'treatmenttemplates.manage', superAdminOnly: false },
        { path: '/diagnosis-templates', labelAr: 'اقتراحات التشخيص والأدوية', labelEn: 'Diagnosis & Medication Suggestions', icon: 'ti-pill', permission: 'diagnosistemplates.manage', superAdminOnly: false },
        { path: '/procedures', labelAr: 'كتالوج الإجراءات', labelEn: 'Procedures Catalog', icon: 'ti-syringe', permission: 'procedures.manage', superAdminOnly: false },
        { path: '/insurance', labelAr: 'التأمين الصحي', labelEn: 'Health Insurance', icon: 'ti-heart-handshake', permission: 'insurance.view', superAdminOnly: false },
      ],
    },
    {
      key: 'emergency', labelAr: 'الطوارئ', labelEn: 'Emergency', icon: 'ti-ambulance',
      items: [
        { path: '/emergency/check-in', labelAr: 'تسجيل دخول', labelEn: 'Check-In', icon: 'ti-ambulance', permission: ['emergency.checkin', 'emergency.manage', 'queue.manage'], superAdminOnly: false, feature: 'activeEmergencyDept' as const },
        { path: '/emergency/dashboard', labelAr: 'لوحة الطوارئ', labelEn: 'Emergency Dashboard', icon: 'ti-urgent', permission: ['emergency.checkin', 'emergency.manage', 'queue.manage'], superAdminOnly: false, feature: 'activeEmergencyDept' as const },
      ],
    },
    {
      key: 'lab', labelAr: 'المختبر', labelEn: 'Laboratory', icon: 'ti-microscope',
      items: [
        { path: '/lab', labelAr: 'طابور المختبر', labelEn: 'Lab Queue', icon: 'ti-microscope', permission: 'lab.manage', superAdminOnly: false, feature: 'activeLabDept' as const },
      ],
    },
    {
      key: 'radiology', labelAr: 'الأشعة', labelEn: 'Radiology', icon: 'ti-radioactive',
      items: [
        { path: '/radiology', labelAr: 'طابور الأشعة', labelEn: 'Radiology Queue', icon: 'ti-radioactive', permission: 'radiology.manage', superAdminOnly: false, feature: 'activeRadiologyDept' as const },
      ],
    },
    {
      key: 'pharmacy', labelAr: 'الصيدلية', labelEn: 'Pharmacy', icon: 'ti-pill',
      items: [
        { path: '/pharmacy', labelAr: 'طابور الصيدلية', labelEn: 'Pharmacy Queue', icon: 'ti-pill', permission: 'pharmacy.manage', superAdminOnly: false, feature: 'activePharmacyDept' as const },
      ],
    },
    {
      key: 'nursing', labelAr: 'التمريض', labelEn: 'Nursing', icon: 'ti-stethoscope',
      items: [
        { path: '/nursing', labelAr: 'طابور التمريض', labelEn: 'Nursing Queue', icon: 'ti-stethoscope', permission: 'nursing.manage', superAdminOnly: false, feature: 'activeNursingDept' as const },
      ],
    },
    {
      key: 'finance', labelAr: 'المالية', labelEn: 'Finance', icon: 'ti-cash',
      items: [
        { path: '/invoices', labelAr: 'الفواتير', labelEn: 'Invoices', icon: 'ti-file-invoice', permission: 'payments.view', superAdminOnly: false, feature: 'electronicInvoicing' as const },
        { path: '/payments', labelAr: 'المدفوعات', labelEn: 'Payments', icon: 'ti-cash', permission: 'payments.view', superAdminOnly: false },
        { path: '/settlements', labelAr: 'التسويات المالية', labelEn: 'Settlements', icon: 'ti-cash-banknote', permission: 'settlements.manage', superAdminOnly: false },
        { path: '/reports', labelAr: 'التقارير', labelEn: 'Reports', icon: 'ti-chart-bar', permission: 'reports.view', superAdminOnly: false },
        { path: '/activity-log', labelAr: 'سجل الحركة اليومية', labelEn: 'Daily Activity Log', icon: 'ti-list-details', permission: 'reports.view', superAdminOnly: false },
      ],
    },
    {
      key: 'system', labelAr: 'النظام', labelEn: 'System', icon: 'ti-settings',
      items: [
        { path: '/users', labelAr: 'المستخدمون', labelEn: 'Users', icon: 'ti-users-group', permission: 'users.view', superAdminOnly: false },
        { path: '/permissions', labelAr: 'الصلاحيات', labelEn: 'Permissions', icon: 'ti-shield-lock', permission: 'settings.view', superAdminOnly: false },
        { path: '/audit-log', labelAr: 'سجل التدقيق', labelEn: 'Audit Log', icon: 'ti-history', permission: 'settings.view', superAdminOnly: false },
        { path: '/settings', labelAr: 'الإعدادات', labelEn: 'Settings', icon: 'ti-settings', permission: 'settings.view', superAdminOnly: false },
      ],
    },
    {
      key: 'superadmin', labelAr: 'إدارة النظام', labelEn: 'Super Admin', icon: 'ti-diamond',
      items: [
        { path: '/superadmin/clinics', labelAr: 'العيادات', labelEn: 'Clinics', icon: 'ti-building-hospital', permission: null, superAdminOnly: true },
        { path: '/superadmin/plans', labelAr: 'الخطط', labelEn: 'Plans', icon: 'ti-diamond', permission: null, superAdminOnly: true },
        { path: '/superadmin/onpremise-licenses', labelAr: 'تراخيص النسخ المحلية', labelEn: 'On-premise Licenses', icon: 'ti-device-desktop', permission: null, superAdminOnly: true },
        { path: '/superadmin/error-logs', labelAr: 'سجل الأخطاء', labelEn: 'Error Logs', icon: 'ti-bug', permission: null, superAdminOnly: true },
        { path: '/superadmin/workload-report', labelAr: 'حجم عمل العيادات', labelEn: 'Clinic Workload', icon: 'ti-report-analytics', permission: null, superAdminOnly: true },
      ],
    },
  ]

  const canSee = (item: { path: string; permission: string | string[] | null; superAdminOnly: boolean; feature?: 'multipleDepartments' | 'electronicInvoicing' | 'activeEmergencyDept' | 'activeLabDept' | 'activeRadiologyDept' | 'activePharmacyDept' | 'activeNursingDept' }) => {
    if (user.role === 'SuperAdmin') return item.superAdminOnly || item.path === '/dashboard'
    if (item.superAdminOnly) return false
    if (item.permission !== null) {
      const required = Array.isArray(item.permission) ? item.permission : [item.permission]
      if (!required.some(p => hasPermission(p))) return false
    }
    // ✅ نخفيها بس لو تأكدنا إنها غير مشمولة بالخطة (false صراحة) — قبل ما يرجع
    // رد /dashboard تبقى ظاهرة عشان ما تومض (تختفي وتظهر) بأول تحميل للصفحة
    if (item.feature === 'multipleDepartments' && hasMultipleDepartments === false) return false
    if (item.feature === 'electronicInvoicing' && hasElectronicInvoicing === false) return false
    // ✅ نفس منطق الإخفاء المتأخر — بس لو تأكدنا إنه ما في قسم طوارئ/مختبر فعّال أصلاً
    if (item.feature === 'activeEmergencyDept' && hasActiveEmergencyDept === false) return false
    if (item.feature === 'activeLabDept' && hasActiveLabDept === false) return false
    if (item.feature === 'activeRadiologyDept' && hasActiveRadiologyDept === false) return false
    if (item.feature === 'activePharmacyDept' && hasActivePharmacyDept === false) return false
    if (item.feature === 'activeNursingDept' && hasActiveNursingDept === false) return false
    return true
  }

  const visibleGroups = menuGroups
    .map(g => ({ ...g, items: g.items.filter(canSee) }))
    .filter(g => g.items.length > 0)

  // ✅ المجموعة اللي فيها الصفحة الحالية تكون مفتوحة تلقائياً
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(() => {
    const active = menuGroups.find(g => g.items.some(i => i.path === location.pathname))
    return active ? { [active.key]: true } : {}
  })
  const toggleGroup = (key: string) => setOpenGroups(prev => ({ ...prev, [key]: !prev[key] }))

  const handleNavigation = (path: string) => { navigate(path); onNavigate?.() }
 

 
  const handleLangChange = (l: 'ar' | 'en') => {
    localStorage.setItem(LANG_KEY, l); setLang(l)
    window.dispatchEvent(new CustomEvent('cura-lang-change', { detail: l }))
    window.location.reload()
  }

  return (
    <>
      {/* Logo & Clinic */}
      <div style={{ padding: '20px 16px 16px', borderBottom: '1px solid rgba(73,112,114,0.1)', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 8 }}>
        <div style={{ width: 52, height: 52, borderRadius: 14, background: `linear-gradient(135deg, ${PRIMARY} 0%, #8BAFB1 100%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 4px 12px rgba(73,112,114,0.2)' }}>
          <img src={logo} alt="CURA" style={{ width: 36, height: 36, objectFit: 'contain', filter: 'brightness(0) invert(1)' }} />
        </div>
        {user.clinicName && <p style={{ fontSize: 15, color: TEXT_DARK, textAlign: 'center', margin: 0, fontWeight: 600, wordBreak: 'break-word' }}>{user.clinicName}</p>}
      </div>

      {/* Nav */}
         <nav style={{ flex: 1, padding: '12px 10px', display: 'flex', flexDirection: 'column', overflowY: 'auto' }}>
        {visibleGroups.map(group => {
          const isOpen = !!openGroups[group.key]
          const hasActive = group.items.some(i => i.path === location.pathname)
          return (
            <div key={group.key} style={{ marginBottom: 2 }}>
              <button className="nav-group-btn" data-tour={enableTourTargets ? `tour-group-${group.key}` : undefined} onClick={() => toggleGroup(group.key)}
                style={{ textAlign: isAr ? 'right' : 'left', color: hasActive ? PRIMARY : TEXT_DARK }}>
                <i className={`ti ${group.icon}`} style={{ fontSize: 17, flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isAr ? group.labelAr : group.labelEn}</span>
                <span className={`nav-group-chevron${isOpen ? ' open' : ''}`}>▼</span>
              </button>
              {isOpen && (
                <div className="nav-group-items">
                  {group.items.map(item => (
                    <button key={item.path}
                      className={`nav-btn${location.pathname === item.path ? ' active' : ''}`}
                      onClick={() => handleNavigation(item.path)}
                      style={{ textAlign: isAr ? 'right' : 'left', justifyContent: isAr ? 'flex-end' : 'flex-start' }}>
                      <i className={`ti ${item.icon}`} style={{ fontSize: 16, flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{isAr ? item.labelAr : item.labelEn}</span>
                      <span className="nav-indicator" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )
        })}
      </nav>

      {/* Footer */}
      <div style={{ padding: '12px 10px 16px', borderTop: '1px solid rgba(73,112,114,0.08)', display: 'flex', flexDirection: 'column', gap: 10 }}>
        {/* إعادة تشغيل الجولة التعريفية */}
        {onStartTour && (
          <button type="button" onClick={onStartTour}
            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, width: '100%', border: `1px solid rgba(73,112,114,0.25)`, background: 'rgba(73,112,114,0.05)', color: PRIMARY, borderRadius: 12, padding: '8px', fontSize: 12, fontWeight: 500, cursor: 'pointer', fontFamily: 'inherit' }}>
            <i className="ti ti-compass" style={{ fontSize: 14 }} />
            {isAr ? 'جولة تعريفية' : 'Take a tour'}
          </button>
        )}
        {/* Lang Toggle */}
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div className="lang-toggle">
            <button className={`lang-btn${lang === 'en' ? ' active' : ''}`} onClick={() => handleLangChange('en')}>EN</button>
            <button className={`lang-btn${lang === 'ar' ? ' active' : ''}`} onClick={() => handleLangChange('ar')} style={{ fontFamily: "'Cairo',sans-serif" }}>ع</button>
          </div>
        </div>

        {/* User Info */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 8px', background: '#F8FAFA', borderRadius: 12 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: `linear-gradient(135deg, ${PRIMARY} 0%, #8BAFB1 100%)`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 600, color: '#FFF', flexShrink: 0 }}>
            {(user.fullName || 'U')[0].toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: TEXT_DARK, margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.fullName || '---'}</p>
            <p style={{ fontSize: 10, color: TEXT_MUTED, margin: 0 }}>{user.role || ''}</p>
          </div>
        </div>

        {/* Logout */}
        <button className="logout-btn" onClick={async () => {
          const refreshToken = localStorage.getItem('refreshToken')
          // ✅ نحتفظ برابط العيادة قبل ما نمسح localStorage
          const clinicSubdomain = localStorage.getItem('clinicSubdomain')
          try { const { default: api } = await import('../api/axios'); await api.post('/auth/logout', { refreshToken }) }
          finally {
            localStorage.clear()
            window.location.href = clinicSubdomain ? `/login/${clinicSubdomain}` : '/login'
          }
        }}>
          <i className="ti ti-logout" style={{ fontSize: 14 }} />
          {isAr ? 'تسجيل الخروج' : 'Sign Out'}
        </button>
      </div>
    </>
  )
}

// ─── Notification Bell ────────────────────────────────────────────────────────
const NotificationBell = ({ notifications, onNotificationClick, onMarkAllRead, onViewAll, lang }: {
  notifications: Notification[]; onNotificationClick: (n: Notification) => void; onMarkAllRead: () => void; onViewAll: () => void; lang: 'ar' | 'en'
}) => {
  const [isOpen, setIsOpen] = useState(false)
  const [isRinging, setIsRinging] = useState(false)
  const unreadCount = notifications.filter(n => !n.read).length
  const t = T[lang]; const isAr = lang === 'ar'

  useEffect(() => {
    if (unreadCount > 0) { setIsRinging(true); setTimeout(() => setIsRinging(false), 1000) }
  }, [unreadCount])

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (!(e.target as HTMLElement).closest('.notif-container')) setIsOpen(false) }
    document.addEventListener('click', handler)
    return () => document.removeEventListener('click', handler)
  }, [])

  const getIcon = (type: string) => ({ appointment: '📅', alert: '⚠️', system: '🔔', 'visit-finished': '💰' }[type] || '📋')

  return (
    <div className="notif-container" style={{ position: 'relative' }}>
      <button className="notification-btn" data-tour="tour-notif-bell" onClick={() => setIsOpen(!isOpen)}
        title={t.notifications}
        aria-label={unreadCount > 0 ? `${t.notifications} (${unreadCount} ${isAr ? 'غير مقروءة' : 'unread'})` : t.notifications}
        aria-expanded={isOpen} aria-haspopup="true"
        style={{ animation: isRinging ? 'bell-ring 0.5s ease-in-out' : 'none' }}>
        <span style={{ fontSize: 17 }}>🔔</span>
        {unreadCount > 0 && <span className="notification-badge">{unreadCount > 9 ? '9+' : unreadCount}</span>}
      </button>
      {isOpen && (
        <div className="notification-dropdown" style={{ [isAr ? 'left' : 'right']: 0 }}>
          <div style={{ padding: '11px 14px', borderBottom: `1px solid ${BORDER}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#E8F0F0' }}>
            <h4 style={{ fontSize: 14, fontWeight: 600, color: TEXT_DARK, margin: 0 }}>{t.notifications}</h4>
            {unreadCount > 0 && <button onClick={onMarkAllRead} style={{ background: 'transparent', border: 'none', fontSize: 11, color: PRIMARY, cursor: 'pointer' }}>{t.markAllRead}</button>}
          </div>
          <div style={{ maxHeight: 320, overflowY: 'auto' }}>
            {notifications.length === 0 ? (
              <div style={{ padding: '32px 20px', textAlign: 'center', color: TEXT_MUTED }}>
                <span style={{ fontSize: 28, opacity: 0.5 }}>🔕</span>
                <p style={{ fontSize: 13, marginTop: 8 }}>{t.noNotifications}</p>
              </div>
            ) : notifications.map(notif => (
              <button key={notif.id} type="button" onClick={() => onNotificationClick(notif)}
                style={{ padding: '11px 14px', borderBottom: `1px solid ${BORDER}`, borderInline: 'none', borderTop: 'none', display: 'flex', gap: 10, cursor: 'pointer', background: notif.read ? 'transparent' : '#E8F0F0', width: '100%', textAlign: isAr ? 'right' : 'left', font: 'inherit', color: 'inherit' }}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: `${PRIMARY}15`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>{getIcon(notif.type)}</div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 3, gap: 8 }}>
                    <span style={{ fontSize: 13, fontWeight: notif.read ? 500 : 600, color: TEXT_DARK, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{notif.title}</span>
                    <span style={{ fontSize: 10, color: TEXT_MUTED, flexShrink: 0 }}>{timeAgo(notif.createdAt, isAr)}</span>
                  </div>
                  <p style={{ fontSize: 11, color: TEXT_MUTED, margin: 0 }}>{notif.message}</p>
                </div>
                {!notif.read && <div style={{ width: 6, height: 6, borderRadius: '50%', background: '#79674D', alignSelf: 'center', flexShrink: 0 }} />}
              </button>
            ))}
          </div>
          {notifications.length > 0 && (
            <div style={{ padding: '9px 14px', borderTop: `1px solid ${BORDER}`, textAlign: 'center' }}>
              <button onClick={onViewAll} style={{ background: 'transparent', border: 'none', fontSize: 12, color: PRIMARY, cursor: 'pointer' }}>{t.viewAll} →</button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Layout ───────────────────────────────────────────────────────────────────
export default function Layout({ children }: { children: React.ReactNode }) {
  const navigate = useNavigate()
  const location = useLocation()
  const [lang, setLangState] = useState<'ar' | 'en'>(getStoredLang)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [subscription, setSubscription] = useState<{ planName: string; hasElectronicInvoicing?: boolean; hasMultipleDepartments?: boolean } | null>(null)
  const [hasActiveEmergencyDept, setHasActiveEmergencyDept] = useState<boolean | undefined>(undefined)
  const [hasActiveLabDept, setHasActiveLabDept] = useState<boolean | undefined>(undefined)
  const [hasActiveRadiologyDept, setHasActiveRadiologyDept] = useState<boolean | undefined>(undefined)
  const [hasActivePharmacyDept, setHasActivePharmacyDept] = useState<boolean | undefined>(undefined)
  const [hasActiveNursingDept, setHasActiveNursingDept] = useState<boolean | undefined>(undefined)
  const [currentDateTime, setCurrentDateTime] = useState({ date: '', time: '' })
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [showTour, setShowTour] = useState(false)

  const user = (() => { try { return JSON.parse(localStorage.getItem('user') || '{}') } catch { return {} } })()
  const isAr = lang === 'ar'
  const t = T[lang]

  // ✅ تظهر الجولة تلقائياً مرة واحدة فقط لكل مستخدم، وفقط عند دخوله على لوحة التحكم
  useEffect(() => {
    if (location.pathname !== '/dashboard') return
    try {
      if (!localStorage.getItem(TOUR_SEEN_KEY(user.email))) setShowTour(true)
    } catch { /* localStorage غير متاح — تجاهل الجولة بأمان */ }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname])

  const finishTour = () => {
    setShowTour(false)
    try { localStorage.setItem(TOUR_SEEN_KEY(user.email), '1') } catch { /* تجاهل */ }
  }

  const getLocalDateTime = () => {
    const now = new Date()
    return {
      date: now.toLocaleDateString(isAr ? 'ar-SA' : undefined, { weekday: 'short', year: 'numeric', month: 'short', day: 'numeric' }),
      time: now.toLocaleTimeString(isAr ? 'ar-SA' : undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: isHour12() }),
    }
  }

  useEffect(() => {
    const id = 'cura-layout-css'
    if (!document.getElementById(id)) {
      const style = document.createElement('style'); style.id = id; style.textContent = layoutCss; document.head.appendChild(style)
    }
  }, [])

  useEffect(() => {
    setCurrentDateTime(getLocalDateTime())
    const timer = setInterval(() => setCurrentDateTime(getLocalDateTime()), 1000)
    return () => clearInterval(timer)
  }, [lang])

  useEffect(() => {
    const handleLangChange = (e: Event) => setLangState((e as CustomEvent).detail)
    window.addEventListener('cura-lang-change', handleLangChange)
    return () => window.removeEventListener('cura-lang-change', handleLangChange)
  }, [])

  useEffect(() => {
    api.get('/dashboard').then(r => { if (r.data?.subscription) setSubscription(r.data.subscription) }).catch(() => {})
  }, [])

  // ✅ قسم الطوارئ/المختبر/الأشعة/الصيدلية/التمريض "تصنيف" بدون أي أثر عملي
  // إذا ما كان مفعّلاً فعلياً — عيادة أسنان مثلاً ما عندها قسم طوارئ أصلاً،
  // فالرابط يبقى يظهر بدون داعٍ. type يطابق DepartmentType: Emergency=1،
  // Pharmacy=2، Radiology=3، Laboratory=4، Nursing=6
  useEffect(() => {
    api.get('/departments').then(r => {
      const depts = r.data as { type: number; isActive: boolean }[]
      setHasActiveEmergencyDept(depts.some(d => d.type === 1 && d.isActive))
      setHasActiveLabDept(depts.some(d => d.type === 4 && d.isActive))
      setHasActiveRadiologyDept(depts.some(d => d.type === 3 && d.isActive))
      setHasActivePharmacyDept(depts.some(d => d.type === 2 && d.isActive))
      setHasActiveNursingDept(depts.some(d => d.type === 6 && d.isActive))
    }).catch(() => {})
  }, [])

  // ✅ يجيب إشعارات جرس الواجهة الحقيقية عند التحميل، ويحدّثها كل دقيقة
  useEffect(() => {
    const fetchNotifications = () => {
      api.get('/notifications').then(r => setNotifications(Array.isArray(r.data) ? r.data : [])).catch(() => {})
    }
    fetchNotifications()
    const interval = setInterval(fetchNotifications, 60000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => { setMobileMenuOpen(false) }, [location.pathname])

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [mobileMenuOpen])

  const setLang = (l: 'ar' | 'en') => {
    localStorage.setItem(LANG_KEY, l); setLangState(l)
    window.dispatchEvent(new CustomEvent('cura-lang-change', { detail: l }))
  }

  const handleLogout = async () => {
    const refreshToken = localStorage.getItem('refreshToken')
    // ✅ نحتفظ برابط العيادة قبل ما نمسح localStorage، عشان نرجع لصفحة دخول نفس العيادة
    const clinicSubdomain = localStorage.getItem('clinicSubdomain')
    try { await api.post('/auth/logout', { refreshToken }) }
    finally {
      localStorage.clear()
      navigate(clinicSubdomain ? `/login/${clinicSubdomain}` : '/login')
    }
  }

  return (
    <div className="layout-shell" dir={isAr ? 'rtl' : 'ltr'} style={{ fontFamily: isAr ? "'Cairo',sans-serif" : "'Inter',sans-serif" }}>

      {/* Sidebar Overlay (موبايل) */}
      {mobileMenuOpen && <div className="sidebar-overlay" onClick={() => setMobileMenuOpen(false)} />}

      {/* Sidebar Mobile */}
      <div className={`sidebar-mobile ${mobileMenuOpen ? 'open' : ''}`}>
        <Sidebar lang={lang} isAr={isAr} onNavigate={() => setMobileMenuOpen(false)}
          hasElectronicInvoicing={subscription?.hasElectronicInvoicing} hasMultipleDepartments={subscription?.hasMultipleDepartments}
          hasActiveEmergencyDept={hasActiveEmergencyDept} hasActiveLabDept={hasActiveLabDept} hasActiveRadiologyDept={hasActiveRadiologyDept} hasActivePharmacyDept={hasActivePharmacyDept} hasActiveNursingDept={hasActiveNursingDept}
          onStartTour={() => { setMobileMenuOpen(false); setShowTour(true) }} />
      </div>

      {/* Sidebar Desktop — على طول الشاشة كاملة */}
      <aside className="sidebar">
        <Sidebar lang={lang} isAr={isAr}
          hasElectronicInvoicing={subscription?.hasElectronicInvoicing} hasMultipleDepartments={subscription?.hasMultipleDepartments}
          hasActiveEmergencyDept={hasActiveEmergencyDept} hasActiveLabDept={hasActiveLabDept} hasActiveRadiologyDept={hasActiveRadiologyDept} hasActivePharmacyDept={hasActivePharmacyDept} hasActiveNursingDept={hasActiveNursingDept}
          onStartTour={() => setShowTour(true)} enableTourTargets />
      </aside>

      {/* ── العمود: Top Bar + المحتوى ── */}
      <div className="content-column">

      {/* ── Top Bar ── */}
      <div className="top-bar">

        {/* اليسار: التاريخ والوقت */}
        <div className="datetime-card">
          <div style={{ fontSize: 9, color: TEXT_MUTED, marginBottom: 2 }}>{t.localDateTime}</div>
          <div style={{ fontSize: 11, fontWeight: 600, color: TEXT_DARK }}>{currentDateTime.date}</div>
          <div style={{ fontSize: 10, color: PRIMARY }}>{currentDateTime.time}</div>
        </div>

        {/* اليمين: كل العناصر */}
        <div className="top-bar-right">

          {/* الإشعارات */}
          <NotificationBell notifications={notifications}
            onNotificationClick={(n) => {
              setNotifications(prev => prev.map(x => x.id === n.id ? { ...x, read: true } : x))
              api.put(`/notifications/${n.id}/read`).catch(() => {})
              // ✅ إشعار "انتهت الزيارة" يودّي مباشرة لشاشة الدفع لهذا الموعد
              if (n.type === 'visit-finished' && n.relatedAppointmentId) {
                navigate(`/appointments?pay=${n.relatedAppointmentId}`)
              }
            }}
            onMarkAllRead={() => {
              setNotifications(prev => prev.map(n => ({ ...n, read: true })))
              api.put('/notifications/read-all').catch(() => {})
            }}
            onViewAll={() => {}} lang={lang} />

          {/* الباقة */}
          {subscription && (
            <div className="plan-badge">
              <div style={{ width: 26, height: 26, borderRadius: '50%', background: '#E8F0F0', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>📋</div>
              <div>
                <div style={{ fontSize: 9, color: TEXT_MUTED }}>{t.plan}</div>
                <div style={{ fontSize: 12, fontWeight: 600, color: TEXT_DARK }}>{subscription.planName}</div>
              </div>
            </div>
          )}

          {/* المستخدم */}
          <button type="button" className="user-menu" data-tour="tour-user-menu" onClick={() => navigate('/profile')}>
            <div className="user-avatar">{(user.fullName || 'U')[0].toUpperCase()}</div>
            <div className="user-info">
              <p className="user-name">{user.fullName || '---'}</p>
              <p className="user-role">{user.role || ''}</p>
            </div>
          </button>

          {/* تسجيل خروج */}
          <button className="logout-top-btn" onClick={handleLogout}>{t.logout}</button>

          {/* هامبرغر - موبايل فقط */}
          <button className="hamburger-btn" onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label={mobileMenuOpen ? (isAr ? 'إغلاق القائمة' : 'Close menu') : (isAr ? 'فتح القائمة' : 'Open menu')}
            aria-expanded={mobileMenuOpen}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke={PRIMARY} strokeWidth="2">
              {mobileMenuOpen
                ? <><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></>
                : <><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></>
              }
            </svg>
          </button>
        </div>
      </div>

      {/* Main Content */}
      <main className="main-content">
        {children}
      </main>
      </div>
      {showTour && <OnboardingTour steps={TOUR_STEPS} isAr={isAr} onFinish={finishTour} />}
      <MessageBoxHost />
    </div>
  )
}