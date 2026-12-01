import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, within, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Routes, Route } from 'react-router-dom'
import Patients from './Patients'
import api from '../api/axios'
import type { AxiosRequestConfig } from 'axios'
import type { Patient } from '../types'

vi.mock('../api/axios', () => ({
  default: { get: vi.fn(), post: vi.fn() },
}))

// ECGAnimation draws to a <canvas>, which jsdom doesn't implement — irrelevant
// decoration for the brief loading screen these tests pass through.
vi.mock('../components/ECGAnimation', () => ({
  ECGAnimation: () => null,
}))

const mockedApi = vi.mocked(api, true)

// The component pads the "loading" state to at least 800ms regardless of how
// fast the API resolves, so the loading screen needs a generous wait.
const LOADING_TIMEOUT = { timeout: 2000 }

const patient = (overrides: Partial<Patient> = {}): Patient => ({
  id: 'pat-1',
  patientNumber: 101,
  fullName: 'Sara Ahmad',
  phone: '0501234567',
  gender: 'female',
  dateOfBirth: '1990-01-01',
  createdAt: '2026-01-01',
  ...overrides,
})

// ✅ Patients.tsx يعرض <PrintHeader> اللي يستدعي GET /clinics/letterhead
// بشكل مستقل ومتزامن مع GET /patients/paged و /patients/stats —
// mockResolvedValueOnce لا يفرّق بين الروابط، فأي ترتيب تنفيذ غير متوقّع كان
// يُسقط /clinics/letterhead على undefined ويُنهار PrintHeader. نفرّق بالرابط
// دائماً بدل الاعتماد على الترتيب.
//
// القائمة الآن مُرقَّمة فعلياً بالسيرفر (/patients/paged + /patients/stats)
// بدل /patients القديم اللي يرجّع كل المرضى دفعة وحدة، والتصفية بالبحث
// أصبحت على السيرفر (عبر params.search) بدل الفلترة بالجافاسكريبت محلياً —
// نحاكي ذلك بتصفية القائمة الثابتة بنفس المنطق القديم حسب params.search.
function mockPatientsGet(allPatients: Patient[] | Error) {
  mockedApi.get.mockImplementation((url: string, config?: AxiosRequestConfig) => {
    if (url === '/clinics/letterhead') return Promise.resolve({ data: {} })
    if (allPatients instanceof Error) {
      if (url === '/patients/paged' || url === '/patients/stats') return Promise.reject(allPatients)
      return Promise.reject(new Error(`unexpected GET ${url}`))
    }
    const search = (config?.params as { search?: string } | undefined)?.search?.toLowerCase()
    const filtered = search ? allPatients.filter(p => p.fullName.toLowerCase().includes(search)) : allPatients
    if (url === '/patients/paged') {
      return Promise.resolve({ data: { items: filtered, totalCount: filtered.length } })
    }
    if (url === '/patients/stats') {
      return Promise.resolve({
        data: {
          totalCount: filtered.length,
          maleCount: filtered.filter(p => p.gender === 'male').length,
          femaleCount: filtered.filter(p => p.gender === 'female').length,
          avgAge: null,
        },
      })
    }
    return Promise.reject(new Error(`unexpected GET ${url}`))
  })
}

function renderPatients() {
  render(
    <MemoryRouter initialEntries={['/patients']}>
      <Routes>
        <Route path="/patients" element={<Patients />} />
        <Route path="/patients/:id" element={<div>patient detail page</div>} />
        <Route path="/patients/add" element={<div>add patient page</div>} />
        <Route path="/login" element={<div>login page</div>} />
      </Routes>
    </MemoryRouter>
  )
}

describe('Patients', () => {
  beforeEach(() => {
    localStorage.clear()
    vi.clearAllMocks()
  })

  it('redirects to /login when the patients list fails to load', async () => {
    mockPatientsGet(new Error('unauthorized'))
    renderPatients()

    expect(await screen.findByText('login page', undefined, LOADING_TIMEOUT)).toBeInTheDocument()
  })

  it('lists patients with their number, name and gender badge', async () => {
    localStorage.setItem('permissions', JSON.stringify([]))
    mockPatientsGet([patient()])
    renderPatients()

    const name = await screen.findByText('Sara Ahmad', undefined, LOADING_TIMEOUT)
    expect(screen.getByText('#101')).toBeInTheDocument()
    const row = name.closest('tr') as HTMLElement
    expect(within(row).getByText(/female/i)).toBeInTheDocument()
  })

  it('hides the Add Patient button when the user lacks permission', async () => {
    localStorage.setItem('permissions', JSON.stringify([]))
    mockPatientsGet([])
    renderPatients()

    await screen.findByText('No patients found', undefined, LOADING_TIMEOUT)
    expect(screen.queryByRole('button', { name: /add patient/i })).not.toBeInTheDocument()
  })

  it('shows the Add Patient button when the user has permission', async () => {
    localStorage.setItem('permissions', JSON.stringify(['patients.create']))
    mockPatientsGet([])
    renderPatients()

    await screen.findByText('No patients found', undefined, LOADING_TIMEOUT)
    // ✅ زرّان بنفس الاسم يظهران معاً هنا فعلاً (بأعلى الصفحة وبحالة "لا يوجد
    // مرضى" الفارغة) — getAllByRole بدل getByRole
    expect(screen.getAllByRole('button', { name: /add patient/i }).length).toBeGreaterThan(0)
  })

  it('filters the list by name as the user types in the search box', async () => {
    mockPatientsGet([patient(), patient({ id: 'pat-2', patientNumber: 202, fullName: 'Omar Khalil' })])
    const user = userEvent.setup()
    renderPatients()
    await screen.findByText('Sara Ahmad', undefined, LOADING_TIMEOUT)

    await user.type(screen.getByPlaceholderText(/search by name/i), 'Omar')

    // Search is debounced (400ms) and now refetches from the server instead
    // of filtering the already-loaded list client-side — wait for the
    // refetch to land instead of asserting immediately.
    await waitFor(() => expect(screen.queryByText('Sara Ahmad')).not.toBeInTheDocument(), { timeout: 2000 })
    expect(screen.getByText('Omar Khalil')).toBeInTheDocument()
  })

  it("navigates to the patient's detail page when a row is clicked", async () => {
    mockPatientsGet([patient()])
    const user = userEvent.setup()
    renderPatients()
    await screen.findByText('Sara Ahmad', undefined, LOADING_TIMEOUT)

    await user.click(screen.getByText('Sara Ahmad'))

    expect(await screen.findByText('patient detail page')).toBeInTheDocument()
  })

  it('updates the total-patient count in the header based on the loaded list', async () => {
    mockPatientsGet([patient(), patient({ id: 'pat-2', patientNumber: 202, fullName: 'Omar Khalil' })])
    renderPatients()

    expect(await screen.findByText(/2\s*Total Patients/i, undefined, LOADING_TIMEOUT)).toBeInTheDocument()
  })
})
