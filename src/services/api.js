const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080/api'

async function request(path, options = {}) {
  const { auth = true, headers: optionHeaders = {}, ...fetchOptions } = options
  const token = localStorage.getItem('cbt_token')
  const headers = {
    'Content-Type': 'application/json',
    ...optionHeaders
  }
  if (token && auth !== false) {
    headers.Authorization = `Bearer ${token}`
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
  })
  if (!response.ok) {
    let message = 'API request failed: ' + response.status
    try {
      const body = await response.json()
      if (body?.error) message = body.error
    } catch {
      // Respons error tidak selalu berbentuk JSON.
    }
    const error = new Error(message)
    error.status = response.status
    throw error
  }
  if (response.status === 204) {
    return null
  }
  return response.json()
}

export function login(payload) {
  return request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(payload),
    auth: false
  })
}

export function getMe() {
  return request('/auth/me')
}

export function getHealth() {
  return request('/health')
}

export function getSubjects() {
  return request('/subjects')
}

export function createSubject(payload) {
  return request('/subjects', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateSubject(id, payload) {
  return request(`/subjects/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteSubject(id) {
  return request(`/subjects/${id}`, { method: 'DELETE' })
}

export function getTeachers() {
  return request('/teachers')
}

export function createTeacher(payload) {
  return request('/teachers', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateTeacher(id, payload) {
  return request(`/teachers/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteTeacher(id) {
  return request(`/teachers/${id}`, { method: 'DELETE' })
}

export function setTeacherSubjects(id, subjectIds) {
  return request(`/teachers/${id}/subjects`, {
    method: 'POST',
    body: JSON.stringify({ subject_ids: subjectIds })
  })
}

export function getClasses() {
  return request('/classes')
}

export function createClass(payload) {
  return request('/classes', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateClass(id, payload) {
  return request(`/classes/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteClass(id) {
  return request(`/classes/${id}`, { method: 'DELETE' })
}

export function getStudents() {
  return request('/students')
}

export function createStudent(payload) {
  return request('/students', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateStudent(id, payload) {
  return request(`/students/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteStudent(id) {
  return request(`/students/${id}`, { method: 'DELETE' })
}

export function getQuestions() {
  return request('/questions')
}

export function createQuestion(payload) {
  return request('/questions', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateQuestion(id, payload) {
  return request(`/questions/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteQuestion(id) {
  return request(`/questions/${id}`, { method: 'DELETE' })
}

export function importQuestions(questions) {
  return request('/questions/import', {
    method: 'POST',
    body: JSON.stringify({ questions })
  })
}

export function getExams() {
  return request('/exams')
}

export function createExam(payload) {
  return request('/exams', {
    method: 'POST',
    body: JSON.stringify(payload)
  })
}

export function updateExam(id, payload) {
  return request(`/exams/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload)
  })
}

export function deleteExam(id) {
  return request(`/exams/${id}`, { method: 'DELETE' })
}

export function getMonitoringSessions() {
  return request('/monitoring/sessions')
}

export function getViolations() {
  return request('/monitoring/violations')
}

export function getEssayReviews(examId) {
  return request(`/exams/${examId}/essay-reviews`)
}
export function createEssayReview(payload) {
  return request('/essay-reviews', { method: 'POST', body: JSON.stringify(payload) })
}
export function updateEssayReview(id, payload) {
  return request(`/essay-reviews/${id}`, { method: 'PUT', body: JSON.stringify(payload) })
}

export function getExamScores(examId) {
  return request(`/exams/${examId}/scores`)
}

export function getMonitoringExams() { return request('/monitoring/exams') }
export function getMonitoringExamSessions(examId) { return request(`/monitoring/exams/${examId}/sessions`) }
export function sendMonitoringWarning(sessionId, message) { return request(`/monitoring/sessions/${sessionId}/warning`, { method: 'POST', body: JSON.stringify({ message }) }) }
export function unlockMonitoringSession(sessionId) { return request(`/monitoring/sessions/${sessionId}/unlock`, { method: 'POST' }) }
export function forceSubmitMonitoringSession(sessionId) { return request(`/monitoring/sessions/${sessionId}/force-submit`, { method: 'POST' }) }
export function flagMonitoringSession(sessionId, flagged) { return request(`/monitoring/sessions/${sessionId}/flag`, { method: 'POST', body: JSON.stringify({ flagged }) }) }
export function getMonitoringViolations(sessionId) { return request(`/sessions/${sessionId}/violations`) }
export function getMonitoringSnapshots(sessionId) { return request(`/sessions/${sessionId}/snapshots`) }
export async function getMonitoringSnapshotBlob(fileUrl) {
  const token = localStorage.getItem('cbt_token')
  const response = await fetch(`${API_BASE_URL}${fileUrl}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error(`API request failed: ${response.status}`)
  return response.blob()
}

async function download(path) {
  const token = localStorage.getItem('cbt_token')
  const response = await fetch(`${API_BASE_URL}${path}`, { headers: { Authorization: `Bearer ${token}` } })
  if (!response.ok) throw new Error(`API request failed: ${response.status}`)
  const disposition = response.headers.get('Content-Disposition') || ''
  const match = disposition.match(/filename="?([^";]+)"?/i)
  return { blob: await response.blob(), fileName: match?.[1] || 'laporan-nilai' }
}

export function exportExamScores(examId, format) { return download(`/reports/exams/${examId}/scores.${format}`) }
export function exportClassScores(classId) { return download(`/reports/classes/${classId}/scores.xlsx`) }
export function exportSubjectScores(subjectId) { return download(`/reports/subjects/${subjectId}/scores.xlsx`) }
export function getExportHistory() { return request('/reports/exports') }

export function getMonitoringExamStreams(examId) { return request(`/monitoring/exams/${examId}/streams`) }
export function getMonitoringStream(sessionId) { return request(`/monitoring/sessions/${sessionId}/stream`) }
export function getMonitoringStreamEvents(sessionId) { return request(`/monitoring/sessions/${sessionId}/stream/events`) }
export function requestMonitoringStream(sessionId) { return request(`/monitoring/sessions/${sessionId}/stream/request`, { method: 'POST' }) }
export function stopMonitoringStream(sessionId) { return request(`/monitoring/sessions/${sessionId}/stream/stop`, { method: 'POST' }) }
export function setMonitoringStreamQuality(sessionId, profile) { return request(`/monitoring/sessions/${sessionId}/stream/quality`, { method: 'POST', body: JSON.stringify({ profile }) }) }
