<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import {
  createClass,
  createEssayReview,
  createExam,
  createQuestion,
  createStudent,
  createSubject,
  createTeacher,
  deleteClass,
  deleteExam,
  deleteQuestion,
  deleteStudent,
  deleteSubject,
  deleteTeacher,
  getClasses,
  getEssayReviews,
  getExamScores,
  exportExamScores,
  exportClassScores,
  exportSubjectScores,
  getExportHistory,
  getExams,
  getHealth,
  getMe,
  forceSubmitMonitoringSession,
  flagMonitoringSession,
  getMonitoringExams,
  getMonitoringExamSessions,
  getMonitoringViolations,
  getMonitoringSnapshots,
  getMonitoringSnapshotBlob,
  getMonitoringExamStreams,
  requestMonitoringStream,
  stopMonitoringStream,
  setMonitoringStreamQuality,
  getQuestions,
  getStudents,
  getSubjects,
  getTeachers,
  sendMonitoringWarning,
  setTeacherSubjects,
  unlockMonitoringSession,
  login,
  updateClass,
  updateEssayReview,
  updateExam,
  updateQuestion,
  updateStudent,
  updateSubject,
  updateTeacher
} from './services/api'
import { LiveStreamViewer } from './services/live-stream'

const currentUser = ref(JSON.parse(localStorage.getItem('cbt_user') || 'null'))
const authToken = ref(localStorage.getItem('cbt_token') || '')
const loginForm = ref({
  username: '',
  password: ''
})
const loginLoading = ref(false)
const loginError = ref('')
const showPassword = ref(false)
const loading = ref(true)
const apiOnline = ref(false)
const error = ref('')
const subjects = ref([])
const teachers = ref([])
const classes = ref([])
const students = ref([])
const questions = ref([])
const exams = ref([])
const sessions = ref([])
const violations = ref([])
const snapshots = ref([])
const monitoringExams = ref([])
const monitoringExamId = ref("")
const monitoringLoading = ref(false)
const monitoringError = ref("")
const monitoringMessage = ref("")
const selectedMonitoringSession = ref(null)
const streamStates = ref({})
const focusStreamSessionId = ref(null)
const streamControllers = new Map()
const streamVideoElements = new Map()
let focusVideoElement = null
const MAX_LIVE_STREAMS = 16
const essayReviews = ref([])
const examScores = ref([])
const essaySummary = ref({ total: 0, reviewed: 0, pending: 0, progress: 0 })
const essayExamId = ref("")
const essayStudentFilter = ref("")
const essayStatusFilter = ref("all")
const essayLoading = ref(false)
const essayMessage = ref("")
const essayError = ref("")
const reportExamId = ref("")
const reportClassId = ref("")
const reportSubjectId = ref("")
const exportLoading = ref("")
const exportMessage = ref("")
const exportError = ref("")
const exportHistory = ref([])
const masterMessage = ref('')
const masterError = ref('')
const subjectForm = ref({ id: null, code: '', name: '' })
const teacherForm = ref({ id: null, name: '', email: '', subject_ids: [] })
const classForm = ref({ id: null, name: '', level: '' })
const studentForm = ref({ id: null, name: '', nis: '', class_id: '' })
const questionMessage = ref('')
const questionError = ref('')
const questionForm = ref({
  id: null,
  subject_id: '',
  type: 'multiple_choice',
  text: '',
  answer: 'A',
  created_by: '',
  options: ['', '', '', '']
})
const examMessage = ref('')
const examError = ref('')
const examForm = ref({
  id: null,
  title: '',
  subject_id: '',
  class_id: '',
  creator_teacher_id: '',
  proctor_ids: [],
  duration_minutes: 90,
  passing_score: 75,
  max_attempts: 1,
    violation_limit: 3,
  token: '',
  starts_at: '',
  ends_at: '',
  randomize_questions: true,
  randomize_options: true
})

const activePage = ref(window.location.hash.replace('#', '') || 'dashboard')

const navigationItems = computed(() => {
  const role = currentUser.value?.role
  return [
    { id: 'dashboard', label: 'Dashboard', description: 'Ringkasan operasional dan akses cepat fitur CBT.', roles: ['admin', 'guru', 'kepala_sekolah'] },
    { id: 'master', label: 'Data Master', description: 'Kelola mata pelajaran, guru, kelas, dan siswa.', roles: ['admin', 'guru', 'kepala_sekolah'] },
    { id: 'bank-soal', label: 'Bank Soal', description: 'Kelola soal pilihan ganda dan essay.', roles: ['admin', 'guru'] },
    { id: 'ujian', label: 'Ujian', description: 'Atur jadwal, peserta, token, dan pengawas ujian.', roles: ['admin', 'guru', 'kepala_sekolah'] },
    { id: 'laporan-nilai', label: 'Laporan Nilai', description: 'Unduh rekap nilai Excel dan PDF.', roles: ['admin', 'guru', 'kepala_sekolah'] },
    { id: 'koreksi-essay', label: 'Koreksi Essay', description: 'Periksa jawaban essay dan finalisasi nilai.', roles: ['admin', 'guru'] },
    { id: 'monitoring', label: 'Monitoring', description: 'Pantau peserta, pelanggaran, dan snapshot ujian.', roles: ['guru'] },
  ].filter((item) => item.roles.includes(role))
})

const activeNavigation = computed(() =>
  navigationItems.value.find((item) => item.id === activePage.value) || navigationItems.value[0]
)

function syncActivePage() {
  const requested = window.location.hash.replace('#', '') || 'dashboard'
  const allowed = navigationItems.value.some((item) => item.id === requested)
  activePage.value = allowed ? requested : 'dashboard'
  if (!allowed && window.location.hash !== '#dashboard') {
    window.history.replaceState(null, '', '#dashboard')
  }
}

function navigateTo(page) {
  if (activePage.value === page) return
  window.location.hash = page
}


const subjectMap = computed(() => new Map(subjects.value.map((item) => [item.id, item])))
const teacherMap = computed(() => new Map(teachers.value.map((item) => [item.id, item])))
const classMap = computed(() => new Map(classes.value.map((item) => [item.id, item])))
const studentMap = computed(() => new Map(students.value.map((item) => [item.id, item])))

const stats = computed(() => [
  { label: 'Mata Pelajaran', value: subjects.value.length },
  { label: 'Guru', value: teachers.value.length },
  { label: 'Siswa', value: students.value.length },
  { label: 'Ujian Aktif', value: exams.value.filter((exam) => exam.status !== 'finished').length }
])

const monitoringStats = computed(() => {
  const active = sessions.value.filter((item) => item.status === 'sedang_mengerjakan' || item.status === 'online').length
  const locked = sessions.value.filter((item) => item.status === 'terkunci').length
  const done = sessions.value.filter((item) => item.status === 'selesai').length
  return { active, locked, done }
})

const isAdmin = computed(() => currentUser.value?.role === 'admin')
const isKepsek = computed(() => currentUser.value?.role === 'kepala_sekolah')
const canAssignTeacherSubjects = computed(() => isAdmin.value || isKepsek.value)
const currentTeacher = computed(() => teachers.value.find((teacher) => teacher.email === currentUser.value?.email) || null)
const availableQuestionSubjects = computed(() => {
  if (isAdmin.value) return subjects.value
  const allowed = new Set(currentTeacher.value?.subject_ids || [])
  return subjects.value.filter((subject) => allowed.has(subject.id))
})
const availableQuestionTeachers = computed(() => {
  if (!isAdmin.value) return currentTeacher.value ? [currentTeacher.value] : []
  return teachers.value
})
const canManageExam = computed(() => currentUser.value?.role === 'admin' || currentUser.value?.role === 'guru')
const canReviewEssay = computed(() => currentUser.value?.role === 'admin' || currentUser.value?.role === 'guru')
const filteredEssayReviews = computed(() => essayReviews.value.filter((item) => {
  const matchesStudent = !essayStudentFilter.value || String(item.student_id) === String(essayStudentFilter.value)
  const matchesStatus = essayStatusFilter.value === 'all' || item.status === essayStatusFilter.value
  return matchesStudent && matchesStatus
}))
const essayStudents = computed(() => {
  const unique = new Map()
  essayReviews.value.forEach((item) => unique.set(item.student_id, { id: item.student_id, name: item.student_name, nis: item.student_nis }))
  return [...unique.values()]
})

function subjectName(id) {
  return subjectMap.value.get(id)?.name || '-'
}

function teacherName(id) {
  return teacherMap.value.get(id)?.name || '-'
}

function className(id) {
  return classMap.value.get(id)?.name || '-'
}

function studentName(id) {
  return studentMap.value.get(id)?.name || '-'
}

async function loadDashboard() {
  loading.value = true
  error.value = ''
  try {
    await getHealth()
    const me = await getMe()
    currentUser.value = me.user
    localStorage.setItem('cbt_user', JSON.stringify(me.user))
    apiOnline.value = true
    const [subjectData, teacherData, classData, studentData, examData] = await Promise.all([
      getSubjects(),
      getTeachers(),
      getClasses(),
      getStudents(),
      getExams()
    ])
    const questionData =
      currentUser.value?.role === 'admin' || currentUser.value?.role === 'guru'
        ? await getQuestions()
        : []
    subjects.value = subjectData
    teachers.value = teacherData
    classes.value = classData
    students.value = studentData
    questions.value = questionData
    exams.value = examData
    syncActivePage()
    if (["admin", "guru", "kepala_sekolah"].includes(currentUser.value?.role)) {
      exportHistory.value = (await getExportHistory()) || []
    }
    if (!questionForm.value.created_by && teacherData.length > 0) {
      const ownTeacher = teacherData.find((teacher) => teacher.email === currentUser.value?.email)
      questionForm.value.created_by = currentUser.value?.role === "guru" ? (ownTeacher?.id || "") : teacherData[0].id
    }
    if (!examForm.value.creator_teacher_id && teacherData.length > 0) {
      examForm.value.creator_teacher_id = teacherData[0].id
    }
    if (currentUser.value?.role === 'guru') {
      await loadMonitoringExams()
    } else {
      monitoringExams.value = []
      sessions.value = []
      violations.value = []
    }
  } catch (err) {
    apiOnline.value = false
    if (err.message.includes('401')) {
      logout()
      loginError.value = 'Sesi login berakhir. Silakan login kembali.'
      return
    }
    if (err.message.includes('403')) {
      error.value = 'Role akun ini tidak memiliki akses ke dashboard admin/guru.'
      return
    }
    error.value = 'Backend belum berjalan atau API tidak dapat diakses.'
  } finally {
    loading.value = false
  }
}

function resetSubjectForm() {
  subjectForm.value = { id: null, code: '', name: '' }
}

function editSubject(subject) {
  subjectForm.value = { ...subject }
}

async function saveSubject() {
  await saveMaster(async () => {
    const payload = { code: subjectForm.value.code, name: subjectForm.value.name }
    if (subjectForm.value.id) {
      await updateSubject(subjectForm.value.id, payload)
    } else {
      await createSubject(payload)
    }
    resetSubjectForm()
  })
}

async function removeSubject(id) {
  await saveMaster(async () => deleteSubject(id))
}

function resetTeacherForm() {
  teacherForm.value = { id: null, name: '', email: '', subject_ids: [] }
}

function editTeacher(teacher) {
  teacherForm.value = {
    id: teacher.id,
    name: teacher.name,
    email: teacher.email,
    subject_ids: [...teacher.subject_ids]
  }
}

async function saveTeacher() {
  await saveMaster(async () => {
    const subjectIds = teacherForm.value.subject_ids.map(Number)
    if (isKepsek.value) {
      if (!teacherForm.value.id) return
      await setTeacherSubjects(teacherForm.value.id, subjectIds)
    } else {
      const payload = {
        name: teacherForm.value.name,
        email: teacherForm.value.email,
        subject_ids: subjectIds
      }
      if (teacherForm.value.id) {
        await updateTeacher(teacherForm.value.id, payload)
      } else {
        await createTeacher(payload)
      }
    }
    resetTeacherForm()
  })
}

async function removeTeacher(id) {
  await saveMaster(async () => deleteTeacher(id))
}

function resetClassForm() {
  classForm.value = { id: null, name: '', level: '' }
}

function editClass(classRoom) {
  classForm.value = { ...classRoom }
}

async function saveClass() {
  await saveMaster(async () => {
    const payload = { name: classForm.value.name, level: classForm.value.level }
    if (classForm.value.id) {
      await updateClass(classForm.value.id, payload)
    } else {
      await createClass(payload)
    }
    resetClassForm()
  })
}

async function removeClass(id) {
  await saveMaster(async () => deleteClass(id))
}

function resetStudentForm() {
  studentForm.value = { id: null, name: '', nis: '', class_id: '' }
}

function editStudent(student) {
  studentForm.value = { ...student, class_id: String(student.class_id) }
}

async function saveStudent() {
  await saveMaster(async () => {
    const payload = {
      name: studentForm.value.name,
      nis: studentForm.value.nis,
      class_id: Number(studentForm.value.class_id)
    }
    if (studentForm.value.id) {
      await updateStudent(studentForm.value.id, payload)
    } else {
      await createStudent(payload)
    }
    resetStudentForm()
  })
}

async function removeStudent(id) {
  await saveMaster(async () => deleteStudent(id))
}

async function saveMaster(action) {
  masterMessage.value = ''
  masterError.value = ''
  try {
    await action()
    await loadDashboard()
    masterMessage.value = 'Data master berhasil disimpan.'
  } catch (err) {
    masterError.value = 'Gagal menyimpan data. Periksa input, duplikasi, atau data yang masih dipakai.'
  }
}

function resetQuestionForm() {
  const teacher = isAdmin.value ? availableQuestionTeachers.value[0] : currentTeacher.value
  questionForm.value = {
    id: null,
    subject_id: '',
    type: 'multiple_choice',
    text: '',
    answer: 'A',
    created_by: teacher?.id || '',
    options: ['', '', '', '']
  }
}

function editQuestion(question) {
  const correctOption = question.option_details?.find((option) => option.is_correct)
  const multipleChoiceAnswer = correctOption?.label || (["A", "B", "C", "D"].includes(question.answer) ? question.answer : "A")
  questionForm.value = {
    id: question.id,
    subject_id: String(question.subject_id),
    type: question.type,
    text: question.text,
    answer: question.type === 'multiple_choice' ? multipleChoiceAnswer : (question.answer || ''),
    created_by: String(question.created_by || teachers.value[0]?.id || ''),
    options:
      question.option_details?.length > 0
        ? question.option_details.map((option) => option.text)
        : [...(question.options || ['', '', '', ''])]
  }
  while (questionForm.value.options.length < 4) {
    questionForm.value.options.push('')
  }
}

function syncQuestionCreator() {
  if (!availableQuestionTeachers.value.some((teacher) => String(teacher.id) === String(questionForm.value.created_by))) {
    questionForm.value.created_by = availableQuestionTeachers.value[0]?.id || ""
  }
}

function syncQuestionType() {
  if (questionForm.value.type === "multiple_choice" && !["A", "B", "C", "D"].includes(questionForm.value.answer)) {
    questionForm.value.answer = "A"
  }
}

async function saveQuestion() {
  questionMessage.value = ''
  questionError.value = ''
  try {
    const payload = {
      subject_id: Number(questionForm.value.subject_id),
      type: questionForm.value.type,
      text: questionForm.value.text,
      answer: questionForm.value.answer,
      created_by: Number(isAdmin.value ? questionForm.value.created_by : currentTeacher.value?.id),
      options: questionForm.value.type === 'multiple_choice' ? questionForm.value.options : []
    }
    if (questionForm.value.id) {
      await updateQuestion(questionForm.value.id, payload)
    } else {
      await createQuestion(payload)
    }
    resetQuestionForm()
    await loadDashboard()
    questionMessage.value = 'Soal berhasil disimpan.'
  } catch (err) {
    questionError.value = err.message.includes("403")
      ? "Anda tidak memiliki kewenangan pada mata pelajaran soal ini."
      : "Gagal menyimpan soal. Periksa mapel, guru pembuat, opsi, dan jawaban."
  }
}

async function removeQuestion(id) {
  questionMessage.value = ''
  questionError.value = ''
  try {
    await deleteQuestion(id)
    await loadDashboard()
    questionMessage.value = 'Soal berhasil dihapus.'
  } catch (err) {
    questionError.value = err.message.includes("403")
      ? "Anda tidak memiliki kewenangan menghapus soal mata pelajaran ini."
      : "Gagal menghapus soal."
  }
}

function resetExamForm() {
  examForm.value = {
    id: null,
    title: '',
    subject_id: '',
    class_id: '',
    creator_teacher_id: teachers.value[0]?.id || '',
    proctor_ids: [],
    duration_minutes: 90,
    passing_score: 75,
    max_attempts: 1,
    violation_limit: 3,
    token: '',
    starts_at: '',
    ends_at: '',
    randomize_questions: true,
    randomize_options: true
  }
}

function editExam(exam) {
  examForm.value = {
    id: exam.id,
    title: exam.title,
    subject_id: String(exam.subject_id),
    class_id: String(exam.class_id),
    creator_teacher_id: String(exam.creator_teacher_id),
    proctor_ids: [...exam.proctor_ids],
    duration_minutes: exam.duration_minutes,
    passing_score: exam.passing_score,
    max_attempts: exam.max_attempts,
    violation_limit: exam.violation_limit || 3,
    token: exam.token,
    starts_at: toDatetimeLocal(exam.starts_at),
    ends_at: toDatetimeLocal(exam.ends_at),
    randomize_questions: exam.randomize_questions,
    randomize_options: exam.randomize_options
  }
}

async function saveExam() {
  examMessage.value = ''
  examError.value = ''
  try {
    const startsAt = new Date(examForm.value.starts_at)
    const endsAt = new Date(examForm.value.ends_at)
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
      examError.value = 'Tanggal mulai dan selesai ujian wajib diisi dengan benar.'
      return
    }
    if (endsAt <= startsAt) {
      examError.value = 'Waktu selesai ujian harus setelah waktu mulai.'
      return
    }

    const payload = {
      title: examForm.value.title,
      subject_id: Number(examForm.value.subject_id),
      class_id: Number(examForm.value.class_id),
      creator_teacher_id: Number(examForm.value.creator_teacher_id),
      proctor_ids: examForm.value.proctor_ids.map(Number),
      duration_minutes: Number(examForm.value.duration_minutes),
      passing_score: Number(examForm.value.passing_score),
      max_attempts: Number(examForm.value.max_attempts),
      violation_limit: Number(examForm.value.violation_limit),
      token: examForm.value.token,
      starts_at: startsAt.toISOString(),
      ends_at: endsAt.toISOString(),
      randomize_questions: examForm.value.randomize_questions,
      randomize_options: examForm.value.randomize_options,
      status: 'scheduled'
    }
    if (examForm.value.id) {
      await updateExam(examForm.value.id, payload)
    } else {
      await createExam(payload)
    }
    resetExamForm()
    await loadDashboard()
    examMessage.value = 'Ujian berhasil disimpan dan peserta dibuat dari kelas.'
  } catch (err) {
    if (err.status === 400) {
      examError.value = 'Data ujian tidak valid. Periksa jadwal, kelas, mapel, guru, pengawas, dan token.'
    } else if (err.status === 403) {
      examError.value = 'Anda tidak memiliki kewenangan untuk menyimpan ujian ini.'
    } else if (err.status === 409) {
      examError.value = 'Ujian tidak dapat disimpan karena jadwal atau data terkait sedang digunakan.'
    } else if (err.status >= 500) {
      examError.value = 'Server gagal menyimpan ujian. Periksa migrasi database atau log backend.'
    } else {
      examError.value = 'Gagal menyimpan ujian: ' + err.message
    }
  }
}

async function removeExam(id) {
  examMessage.value = ''
  examError.value = ''
  try {
    await deleteExam(id)
    await loadDashboard()
    examMessage.value = 'Ujian berhasil dihapus.'
  } catch (err) {
    examError.value = 'Gagal menghapus ujian.'
  }
}

function toDatetimeLocal(value) {
  if (!value) return ''
  const date = new Date(value)
  const offset = date.getTimezoneOffset()
  const local = new Date(date.getTime() - offset * 60000)
  return local.toISOString().slice(0, 16)
}

let monitoringTimer = null

async function loadMonitoringExams() {
  try {
    monitoringExams.value = await getMonitoringExams()
    if (!monitoringExamId.value && monitoringExams.value.length) {
      monitoringExamId.value = String(monitoringExams.value[0].id)
    }
    await refreshMonitoring()
  } catch (err) {
    monitoringError.value = 'Daftar ujian monitoring tidak dapat dimuat.'
  }
}

async function refreshMonitoring() {
  if (!monitoringExamId.value || currentUser.value?.role !== 'guru') return
  monitoringLoading.value = true
  try {
    const [sessionData, streamData] = await Promise.all([
      getMonitoringExamSessions(Number(monitoringExamId.value)),
      getMonitoringExamStreams(Number(monitoringExamId.value))
    ])
    const streamMap = new Map((streamData || []).map((item) => [item.session_id, item]))
    sessions.value = sessionData.map((item) => ({ ...item, stream: streamMap.get(item.id) || { status: 'idle', quality_profile: 'gallery-low' } }))
    monitoringError.value = ''
    if (selectedMonitoringSession.value) {
      const selected = sessions.value.find((item) => item.id === selectedMonitoringSession.value.id) || null
      selectedMonitoringSession.value = selected
      if (selected) await selectMonitoringSession(selected)
    }
  } catch (err) {
    monitoringError.value = 'Status peserta tidak dapat diperbarui.'
  } finally {
    monitoringLoading.value = false
  }
}

async function selectMonitoringSession(session) {
  snapshots.value.forEach((item) => { if (item.display_url) URL.revokeObjectURL(item.display_url) })
  selectedMonitoringSession.value = session
  violations.value = []
  snapshots.value = []
  if (!session.id) return
  try {
    const [violationData, snapshotData] = await Promise.all([
      getMonitoringViolations(session.id),
      getMonitoringSnapshots(session.id)
    ])
    violations.value = violationData
    snapshots.value = await Promise.all(snapshotData.map(async (item) => {
      try {
        const blob = await getMonitoringSnapshotBlob(item.file_url)
        return { ...item, display_url: URL.createObjectURL(blob) }
      } catch (err) {
        return { ...item, display_url: "" }
      }
    }))
  } catch (err) {
    monitoringError.value = "Detail proctoring tidak dapat dimuat."
  }
}

function updateStreamState(sessionId, patch) {
  streamStates.value = { ...streamStates.value, [sessionId]: { ...(streamStates.value[sessionId] || {}), ...patch } }
}

function setStreamVideoRef(sessionId, element) {
  const previous = streamVideoElements.get(sessionId)
  if (previous && previous !== element) streamControllers.get(sessionId)?.detachVideo(previous)
  if (!element) { streamVideoElements.delete(sessionId); return }
  streamVideoElements.set(sessionId, element)
  streamControllers.get(sessionId)?.attachVideo(element)
}

function setFocusVideoRef(element) {
  if (focusVideoElement && focusVideoElement !== element && focusStreamSessionId.value) streamControllers.get(focusStreamSessionId.value)?.detachVideo(focusVideoElement)
  focusVideoElement = element
  if (element && focusStreamSessionId.value) streamControllers.get(focusStreamSessionId.value)?.attachVideo(element)
}

async function startLiveStream(session) {
  if (!session.id || streamControllers.has(session.id)) return
  if (streamControllers.size >= MAX_LIVE_STREAMS) {
    monitoringError.value = `Maksimum ${MAX_LIVE_STREAMS} live stream aktif. Hentikan stream lain terlebih dahulu.`
    return
  }
  monitoringError.value = ''
  updateStreamState(session.id, { status: 'requesting' })
  try {
    const config = await requestMonitoringStream(session.id)
    const controller = new LiveStreamViewer(config, session.id, {
      onStatus: (status) => updateStreamState(session.id, { status }),
      onStream: () => updateStreamState(session.id, { status: 'live' })
    })
    streamControllers.set(session.id, controller)
    controller.attachVideo(streamVideoElements.get(session.id))
    controller.connect()
  } catch (err) {
    updateStreamState(session.id, { status: 'failed' })
    monitoringError.value = err.message.includes('409') ? 'Siswa belum terhubung ke channel monitoring atau stream sedang ditonton proktor lain.' : 'Live stream tidak dapat dimulai.'
  }
}

async function stopLiveStream(sessionId) {
  streamControllers.get(sessionId)?.close()
  streamControllers.delete(sessionId)
  if (focusStreamSessionId.value === sessionId) focusStreamSessionId.value = null
  updateStreamState(sessionId, { status: 'stopped' })
  try { await stopMonitoringStream(sessionId) } catch (err) { /* viewer lokal tetap ditutup */ }
}

async function focusLiveStream(session) {
  await selectMonitoringSession(session)
  if (!streamControllers.has(session.id)) await startLiveStream(session)
  focusStreamSessionId.value = session.id
  try { await setMonitoringStreamQuality(session.id, 'focus') } catch (err) { /* kualitas adaptif tetap berlaku */ }
  await nextTick()
  if (focusVideoElement) streamControllers.get(session.id)?.attachVideo(focusVideoElement)
}

async function closeFocusStream() {
  const sessionId = focusStreamSessionId.value
  if (!sessionId) return
  if (focusVideoElement) streamControllers.get(sessionId)?.detachVideo(focusVideoElement)
  focusStreamSessionId.value = null
  try { await setMonitoringStreamQuality(sessionId, 'gallery-low') } catch (err) { /* stream mungkin sudah berhenti */ }
}

function streamStatus(session) {
  return streamStates.value[session.id]?.status || session.stream?.status || 'idle'
}

async function monitorAction(action, session) {
  monitoringMessage.value = ''
  monitoringError.value = ''
  if (!session.id) return
  try {
    if (action === 'warning') {
      const message = window.prompt('Pesan warning untuk siswa:')
      if (!message?.trim()) return
      await sendMonitoringWarning(session.id, message.trim())
    } else if (action === 'unlock') {
      if (!window.confirm(`Buka kunci ujian ${session.student_name}?`)) return
      await unlockMonitoringSession(session.id)
    } else if (action === 'force-submit') {
      if (!window.confirm(`Paksa submit ujian ${session.student_name}?`)) return
      await forceSubmitMonitoringSession(session.id)
    } else if (action === 'flag') {
      await flagMonitoringSession(session.id, !session.is_flagged)
    }
    await refreshMonitoring()
    monitoringMessage.value = 'Aksi pengawas berhasil disimpan.'
  } catch (err) {
    monitoringError.value = 'Aksi gagal. Periksa status sesi dan hak akses pengawas.'
  }
}

function snapshotSize(value) {
  if (value < 1024) return `${value} B`
  return `${(value / 1024).toFixed(1)} KB`
}

function monitoringTime(value) {
  return value ? new Date(value).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '-'
}

async function downloadScoreReport(scope, format = 'xlsx') {
  exportMessage.value = ''
  exportError.value = ''
  const id = scope === 'exam' ? reportExamId.value : scope === 'class' ? reportClassId.value : reportSubjectId.value
  if (!id) return
  exportLoading.value = `${scope}-${format}`
  try {
    let result
    if (scope === 'exam') result = await exportExamScores(Number(id), format)
    else if (scope === 'class') result = await exportClassScores(Number(id))
    else result = await exportSubjectScores(Number(id))
    const url = URL.createObjectURL(result.blob)
    const link = document.createElement('a')
    link.href = url
    link.download = result.fileName
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
    exportHistory.value = (await getExportHistory()) || []
    exportMessage.value = 'Laporan berhasil dibuat dan diunduh.'
  } catch (err) {
    exportError.value = err.message.includes('404')
      ? 'Belum ada hasil ujian untuk filter tersebut.'
      : 'Export gagal. Periksa hak akses dan status hasil ujian.'
  } finally {
    exportLoading.value = ''
  }
}

function exportTime(value) {
  return value ? new Date(value).toLocaleString('id-ID') : '-'
}


async function loadEssayReviews() {
  essayMessage.value = ''
  essayError.value = ''
  essayReviews.value = []
  examScores.value = []
  essaySummary.value = { total: 0, reviewed: 0, pending: 0, progress: 0 }
  if (!essayExamId.value) return
  essayLoading.value = true
  try {
    const examId = Number(essayExamId.value)
    examScores.value = await getExamScores(examId)
    if (canReviewEssay.value) {
      const response = await getEssayReviews(examId)
      essayReviews.value = response.items || []
      essaySummary.value = response.summary || essaySummary.value
    }
  } catch (err) {
    essayError.value = 'Ujian tidak memiliki jawaban essay selesai atau akun tidak memiliki akses koreksi.'
  } finally {
    essayLoading.value = false
  }
}

async function saveEssayReview(review) {
  essayMessage.value = ''
  essayError.value = ''
  const score = Number(review.score)
  const maxScore = Number(review.max_score)
  if (!Number.isFinite(score) || !Number.isFinite(maxScore) || maxScore <= 0 || score < 0 || score > maxScore) {
    essayError.value = 'Skor harus berada antara 0 dan skor maksimum.'
    return
  }
  const payload = {
    exam_id: review.exam_id,
    session_id: review.session_id,
    question_id: review.question_id,
    score,
    max_score: maxScore,
    note: review.note || ''
  }
  try {
    if (review.id) {
      await updateEssayReview(review.id, payload)
    } else {
      await createEssayReview(payload)
    }
    await loadEssayReviews()
    essayMessage.value = 'Koreksi essay dan nilai akhir berhasil diperbarui.'
  } catch (err) {
    essayError.value = 'Koreksi gagal disimpan. Periksa skor atau hak akses ujian.'
  }
}

async function handleLogin() {
  loginError.value = ''
  if (!loginForm.value.username || !loginForm.value.password) {
    loginError.value = 'Username dan password wajib diisi.'
    return
  }

  loginLoading.value = true
  try {
    const response = await login({
      username: loginForm.value.username,
      password: loginForm.value.password
    })
    if (response.user.role === 'siswa') {
      loginError.value = 'Akun siswa digunakan melalui aplikasi Android.'
      return
    }
    authToken.value = response.token
    currentUser.value = response.user
    localStorage.setItem('cbt_token', response.token)
    localStorage.setItem('cbt_user', JSON.stringify(response.user))
    await loadDashboard()
  } catch (err) {
    loginError.value = 'Login gagal. Pastikan backend berjalan dan data sudah benar.'
  } finally {
    loginLoading.value = false
  }
}

function logout() {
  authToken.value = ''
  currentUser.value = null
  localStorage.removeItem('cbt_token')
  localStorage.removeItem('cbt_user')
  window.history.replaceState(null, '', '#dashboard')
  activePage.value = 'dashboard'
}

onMounted(() => {
  window.addEventListener("hashchange", syncActivePage)
  syncActivePage()
  if (authToken.value) { loadDashboard() } else { loading.value = false }
  monitoringTimer = window.setInterval(() => { if (authToken.value && activePage.value === "monitoring" && monitoringExamId.value) refreshMonitoring() }, 7000)
})

onUnmounted(() => {
  window.removeEventListener("hashchange", syncActivePage)
  if (monitoringTimer) window.clearInterval(monitoringTimer)
  snapshots.value.forEach((item) => { if (item.display_url) URL.revokeObjectURL(item.display_url) })
  streamControllers.forEach((controller) => controller.close())
  streamControllers.clear()
})
</script>

<template>
  <main v-if="!authToken" class="login-page">
    <header class="login-hero">
      <div class="school-brand">
        <div class="school-logo">CBT</div>
        <div>
          <strong>SMK NUSA BANGSA</strong>
          <span>CBT Application</span>
        </div>
      </div>
      <div class="hero-wave"></div>
    </header>

    <section class="login-card" aria-labelledby="login-title">
      <h1 id="login-title">Selamat Datang</h1>
      <p>Silakan login menggunakan username dan password yang Anda miliki</p>

      <form class="login-form" @submit.prevent="handleLogin">
        <label class="input-group">
          <span aria-hidden="true">User</span>
          <input v-model.trim="loginForm.username" autocomplete="username" placeholder="Username" />
        </label>

        <label class="input-group password-group">
          <span aria-hidden="true">Lock</span>
          <input
            v-model="loginForm.password"
            :type="showPassword ? 'text' : 'password'"
            autocomplete="current-password"
            placeholder="Password"
          />
          <button
            class="password-toggle"
            type="button"
            :aria-label="showPassword ? 'Sembunyikan password' : 'Tampilkan password'"
            @click="showPassword = !showPassword"
          >
            {{ showPassword ? 'Hide' : 'Show' }}
          </button>
        </label>

        <p v-if="loginError" class="login-error">{{ loginError }}</p>

        <button class="login-button" type="submit" :disabled="loginLoading">
          {{ loginLoading ? 'Memproses...' : 'Login' }}
        </button>
      </form>

      <div class="demo-users">
        <span>Demo: admin/admin123</span>
        <span>guru/guru123</span>
        <span>kepsek/kepsek123</span>
      </div>

      <footer class="login-footer">
        <span>Computer Based Test</span>
        <small>Aplikasi CBT Proctoring : #1.0.0</small>
      </footer>
    </section>
  </main>

  <main v-else class="app-shell">
    <aside class="sidebar">
      <div class="brand">
        <span class="brand-mark">CBT</span>
        <div>
          <strong>Webmin</strong>
          <small>Admin & Guru</small>
        </div>
      </div>
      <nav class="nav-list" aria-label="Navigasi utama">
        <a
          v-for="item in navigationItems"
          :key="item.id"
          :href="`#${item.id}`"
          :class="{ active: activePage === item.id }"
          :aria-current="activePage === item.id ? 'page' : undefined"
          @click="navigateTo(item.id)"
        >
          {{ item.label }}
        </a>
      </nav>
    </aside>

    <section class="content">
      <header class="topbar">
        <div>
          <p class="eyebrow">CBT Android Proctoring</p>
          <h1>{{ activeNavigation?.label || 'Dashboard' }}</h1>
          <p v-if="currentUser" class="user-line">
            {{ currentUser.name }} - {{ currentUser.role }}
          </p>
        </div>
        <div class="status" :class="{ online: apiOnline }">
          <span></span>
          {{ apiOnline ? 'API Online' : 'API Offline' }}
        </div>
        <button class="logout-button" type="button" @click="logout">Logout</button>
      </header>

      <section v-if="error" class="notice">
        {{ error }} Jalankan backend dengan <code>go run ./cmd/server</code> dari folder
        <code>cbt-be</code>.
      </section>

      <section v-if="activePage === 'dashboard'" id="dashboard" class="stats-grid" aria-label="Ringkasan">
        <article v-for="item in stats" :key="item.label" class="metric-card">
          <span>{{ item.label }}</span>
          <strong>{{ loading ? '-' : item.value }}</strong>
        </article>
      </section>
      <section v-if="activePage === 'dashboard'" class="dashboard-shortcuts" aria-label="Akses cepat">
        <button
          v-for="item in navigationItems.filter((menu) => menu.id !== 'dashboard')"
          :key="item.id"
          type="button"
          @click="navigateTo(item.id)"
        >
          <strong>{{ item.label }}</strong>
          <span>{{ item.description }}</span>
          <small>Buka menu →</small>
        </button>
      </section>


      <section v-if="activePage === 'master'" id="master" class="master-area page-view">
        <div class="section-title">
          <div>
            <h2>Data Master</h2>
            <p>Siswa, guru, kelas, mata pelajaran, dan relasi guru-mata pelajaran.</p>
          </div>
          <span v-if="isKepsek" class="readonly-badge">Kelola penugasan mapel</span>
          <span v-else-if="!isAdmin" class="readonly-badge">Mode baca</span>
        </div>

        <p v-if="masterMessage" class="success-message">{{ masterMessage }}</p>
        <p v-if="masterError" class="login-error">{{ masterError }}</p>

        <div class="section-grid">
        <article class="panel">
          <div class="panel-header">
            <h2>Mata Pelajaran</h2>
          </div>
          <form v-if="isAdmin" class="master-form" @submit.prevent="saveSubject">
            <input v-model.trim="subjectForm.code" placeholder="Kode, contoh: MTK" required />
            <input v-model.trim="subjectForm.name" placeholder="Nama mata pelajaran" required />
            <button type="submit">{{ subjectForm.id ? 'Update' : 'Tambah' }}</button>
            <button v-if="subjectForm.id" class="ghost-button" type="button" @click="resetSubjectForm">
              Batal
            </button>
          </form>
          <table>
            <thead>
              <tr>
                <th>Kode</th>
                <th>Nama</th>
                <th v-if="isAdmin">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="subject in subjects" :key="subject.id">
                <td>{{ subject.code }}</td>
                <td>{{ subject.name }}</td>
                <td v-if="isAdmin" class="row-actions">
                  <button type="button" @click="editSubject(subject)">Edit</button>
                  <button class="danger-button" type="button" @click="removeSubject(subject.id)">
                    Hapus
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </article>

        <article class="panel">
          <div class="panel-header">
            <h2>Guru & Mapel</h2>
          </div>
          <form v-if="isAdmin || (isKepsek && teacherForm.id)" class="master-form" @submit.prevent="saveTeacher">
            <input v-model.trim="teacherForm.name" :disabled="isKepsek" placeholder="Nama guru" required />
            <input v-model.trim="teacherForm.email" :disabled="isKepsek" type="email" placeholder="Email guru" required />
            <select v-model="teacherForm.subject_ids" multiple required>
              <option v-for="subject in subjects" :key="subject.id" :value="subject.id">
                {{ subject.name }}
              </option>
            </select>
            <button type="submit">{{ isKepsek ? 'Simpan Penugasan' : (teacherForm.id ? 'Update' : 'Tambah') }}</button>
            <button v-if="teacherForm.id" class="ghost-button" type="button" @click="resetTeacherForm">
              Batal
            </button>
          </form>
          <table>
            <thead>
              <tr>
                <th>Guru</th>
                <th>Email</th>
                <th>Mata Pelajaran</th>
                <th v-if="canAssignTeacherSubjects">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="teacher in teachers" :key="teacher.id">
                <td>{{ teacher.name }}</td>
                <td>{{ teacher.email }}</td>
                <td>{{ teacher.subject_ids.map(subjectName).join(', ') }}</td>
                <td v-if="canAssignTeacherSubjects" class="row-actions">
                  <button type="button" @click="editTeacher(teacher)">{{ isKepsek ? 'Atur Mapel' : 'Edit' }}</button>
                  <button v-if="isAdmin" class="danger-button" type="button" @click="removeTeacher(teacher.id)">
                    Hapus
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </article>

        <article class="panel">
          <div class="panel-header">
            <h2>Kelas</h2>
          </div>
          <form v-if="isAdmin" class="master-form" @submit.prevent="saveClass">
            <input v-model.trim="classForm.name" placeholder="Nama kelas, contoh: IX-A" required />
            <input v-model.trim="classForm.level" placeholder="Tingkat, contoh: 9" required />
            <button type="submit">{{ classForm.id ? 'Update' : 'Tambah' }}</button>
            <button v-if="classForm.id" class="ghost-button" type="button" @click="resetClassForm">
              Batal
            </button>
          </form>
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>Tingkat</th>
                <th v-if="isAdmin">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="classRoom in classes" :key="classRoom.id">
                <td>{{ classRoom.name }}</td>
                <td>{{ classRoom.level }}</td>
                <td v-if="isAdmin" class="row-actions">
                  <button type="button" @click="editClass(classRoom)">Edit</button>
                  <button class="danger-button" type="button" @click="removeClass(classRoom.id)">
                    Hapus
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </article>

        <article class="panel">
          <div class="panel-header">
            <h2>Siswa</h2>
          </div>
          <form v-if="isAdmin" class="master-form" @submit.prevent="saveStudent">
            <input v-model.trim="studentForm.name" placeholder="Nama siswa" required />
            <input v-model.trim="studentForm.nis" placeholder="NIS" required />
            <select v-model="studentForm.class_id" required>
              <option value="" disabled>Pilih kelas</option>
              <option v-for="classRoom in classes" :key="classRoom.id" :value="classRoom.id">
                {{ classRoom.name }}
              </option>
            </select>
            <button type="submit">{{ studentForm.id ? 'Update' : 'Tambah' }}</button>
            <button v-if="studentForm.id" class="ghost-button" type="button" @click="resetStudentForm">
              Batal
            </button>
          </form>
          <table>
            <thead>
              <tr>
                <th>Nama</th>
                <th>NIS</th>
                <th>Kelas</th>
                <th v-if="isAdmin">Aksi</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="student in students" :key="student.id">
                <td>{{ student.name }}</td>
                <td>{{ student.nis }}</td>
                <td>{{ className(student.class_id) }}</td>
                <td v-if="isAdmin" class="row-actions">
                  <button type="button" @click="editStudent(student)">Edit</button>
                  <button class="danger-button" type="button" @click="removeStudent(student.id)">
                    Hapus
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </article>
        </div>
      </section>

      <section v-if="activePage === 'bank-soal'" id="bank-soal" class="panel page-view">
        <div class="panel-header">
          <div>
            <h2>Bank Soal</h2>
            <p>Soal pilihan ganda dan essay wajib terhubung ke mata pelajaran.</p>
          </div>
          <span v-if="!canManageExam" class="readonly-badge">Mode baca</span>
        </div>
        <p v-if="questionMessage" class="success-message">{{ questionMessage }}</p>
        <p v-if="questionError" class="login-error">{{ questionError }}</p>

        <p v-if="currentUser?.role === 'guru' && availableQuestionSubjects.length === 0" class="login-error">Guru belum memiliki penugasan mata pelajaran. Hubungi admin atau kepala sekolah.</p>
        <form v-if="canManageExam && (isAdmin || availableQuestionSubjects.length > 0)" class="master-form wide-form" @submit.prevent="saveQuestion">
          <select v-model="questionForm.subject_id" required @change="syncQuestionCreator">
            <option value="" disabled>Pilih mata pelajaran</option>
            <option v-for="subject in availableQuestionSubjects" :key="subject.id" :value="subject.id">
              {{ subject.name }}
            </option>
          </select>
          <select v-model="questionForm.type" required @change="syncQuestionType">
            <option value="multiple_choice">Pilihan Ganda</option>
            <option value="essay">Essay</option>
          </select>
          <select v-if="isAdmin" v-model="questionForm.created_by" required>
            <option value="" disabled>Guru pembuat</option>
            <option v-for="teacher in availableQuestionTeachers" :key="teacher.id" :value="teacher.id">
              {{ teacher.name }}
            </option>
          </select>
          <input v-else :value="currentTeacher?.name || 'Guru belum terhubung'" disabled />
          <select v-if="questionForm.type === 'multiple_choice'" v-model="questionForm.answer" required>
            <option value="A">Jawaban benar: A</option>
            <option value="B">Jawaban benar: B</option>
            <option value="C">Jawaban benar: C</option>
            <option value="D">Jawaban benar: D</option>
          </select>
          <input v-else v-model.trim="questionForm.answer" placeholder="Kunci jawaban essay (opsional)" />
          <textarea v-model.trim="questionForm.text" placeholder="Teks soal" required></textarea>
          <div v-if="questionForm.type === 'multiple_choice'" class="option-grid">
            <input v-model.trim="questionForm.options[0]" placeholder="Opsi A" required />
            <input v-model.trim="questionForm.options[1]" placeholder="Opsi B" required />
            <input v-model.trim="questionForm.options[2]" placeholder="Opsi C" required />
            <input v-model.trim="questionForm.options[3]" placeholder="Opsi D" required />
          </div>
          <button type="submit">{{ questionForm.id ? 'Update Soal' : 'Tambah Soal' }}</button>
          <button v-if="questionForm.id" class="ghost-button" type="button" @click="resetQuestionForm">
            Batal
          </button>
        </form>

        <table>
          <thead>
            <tr>
              <th>Mapel</th>
              <th>Tipe</th>
              <th>Soal</th>
              <th>Jawaban</th>
              <th v-if="canManageExam">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="question in questions" :key="question.id">
              <td>{{ subjectName(question.subject_id) }}</td>
              <td>{{ question.type }}</td>
              <td>{{ question.text }}</td>
              <td>{{ question.answer || '-' }}</td>
              <td v-if="canManageExam" class="row-actions">
                <button type="button" @click="editQuestion(question)">Edit</button>
                <button class="danger-button" type="button" @click="removeQuestion(question.id)">
                  Hapus
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>

      <section v-if="activePage === 'ujian'" id="ujian" class="panel page-view">
        <div class="panel-header">
          <div>
            <h2>Jadwal Ujian</h2>
            <p>Ujian terhubung ke kelas, mata pelajaran, guru pembuat, dan guru pengawas.</p>
          </div>
        </div>
        <p v-if="examMessage" class="success-message">{{ examMessage }}</p>
        <p v-if="examError" class="login-error">{{ examError }}</p>
        <form v-if="canManageExam" class="master-form exam-form" @submit.prevent="saveExam">
          <label class="form-field">
            <span>Judul ujian</span>
            <input v-model.trim="examForm.title" placeholder="Contoh: Ujian Matematika Semester 1" required />
          </label>
          <label class="form-field">
            <span>Mata pelajaran</span>
            <select v-model="examForm.subject_id" required>
              <option value="" disabled>Pilih mata pelajaran</option>
              <option v-for="subject in subjects" :key="subject.id" :value="subject.id">{{ subject.name }}</option>
            </select>
          </label>
          <label class="form-field">
            <span>Kelas peserta</span>
            <select v-model="examForm.class_id" required>
              <option value="" disabled>Pilih kelas</option>
              <option v-for="classRoom in classes" :key="classRoom.id" :value="classRoom.id">{{ classRoom.name }}</option>
            </select>
          </label>
          <label class="form-field">
            <span>Guru pembuat</span>
            <select v-model="examForm.creator_teacher_id" required>
              <option value="" disabled>Pilih guru pembuat</option>
              <option v-for="teacher in teachers" :key="teacher.id" :value="teacher.id">{{ teacher.name }}</option>
            </select>
          </label>
          <label class="form-field">
            <span>Guru pengawas</span>
            <select v-model="examForm.proctor_ids" multiple required>
              <option v-for="teacher in teachers" :key="teacher.id" :value="teacher.id">{{ teacher.name }}</option>
            </select>
            <small>Tahan Ctrl/Cmd untuk memilih lebih dari satu.</small>
          </label>
          <label class="form-field">
            <span>Durasi ujian (menit)</span>
            <input v-model.number="examForm.duration_minutes" type="number" min="1" placeholder="Contoh: 90" required />
          </label>
          <label class="form-field">
            <span>Nilai KKM</span>
            <input v-model.number="examForm.passing_score" type="number" min="0" max="100" placeholder="0-100" required />
          </label>
          <label class="form-field">
            <span>Maksimal percobaan</span>
            <input v-model.number="examForm.max_attempts" type="number" min="1" placeholder="Contoh: 1" required />
          </label>
          <label class="form-field">
            <span>Batas pelanggaran</span>
            <input v-model.number="examForm.violation_limit" type="number" min="1" placeholder="Contoh: 3" required />
          </label>
          <label class="form-field">
            <span>Token ujian</span>
            <input v-model.trim="examForm.token" placeholder="Contoh: MTK-IXA" required />
          </label>
          <label class="form-field">
            <span>Waktu mulai</span>
            <input v-model="examForm.starts_at" type="datetime-local" required />
          </label>
          <label class="form-field">
            <span>Waktu selesai</span>
            <input v-model="examForm.ends_at" type="datetime-local" required />
          </label>
          <label class="inline-check">
            <input v-model="examForm.randomize_questions" type="checkbox" />
            Acak soal
          </label>
          <label class="inline-check">
            <input v-model="examForm.randomize_options" type="checkbox" />
            Acak jawaban
          </label>
          <button type="submit">{{ examForm.id ? 'Update Ujian' : 'Buat Ujian' }}</button>
          <button v-if="examForm.id" class="ghost-button" type="button" @click="resetExamForm">
            Batal
          </button>
        </form>
        <table>
          <thead>
            <tr>
              <th>Ujian</th>
              <th>Mapel</th>
              <th>Kelas</th>
              <th>Guru Pembuat</th>
              <th>Pengawas</th>
              <th>Peserta</th>
              <th>Status</th>
              <th v-if="canManageExam">Aksi</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="exam in exams" :key="exam.id">
              <td>{{ exam.title }}</td>
              <td>{{ subjectName(exam.subject_id) }}</td>
              <td>{{ className(exam.class_id) }}</td>
              <td>{{ teacherName(exam.creator_teacher_id) }}</td>
              <td>{{ exam.proctor_ids.map(teacherName).join(', ') }}</td>
              <td>{{ exam.participant_ids?.length || 0 }}</td>
              <td><span class="badge">{{ exam.status }}</span></td>
              <td v-if="canManageExam" class="row-actions">
                <button type="button" @click="editExam(exam)">Edit</button>
                <button class="danger-button" type="button" @click="removeExam(exam.id)">
                  Hapus
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </section>


      <section v-if="activePage === 'laporan-nilai'" id="laporan-nilai" class="panel report-panel page-view">
        <div class="panel-header">
          <div>
            <h2>Export Laporan Nilai</h2>
            <p>Unduh rekap nilai per ujian, kelas, atau mata pelajaran.</p>
          </div>
          <span class="badge">Excel & PDF</span>
        </div>

        <div class="report-export-grid">
          <article>
            <h3>Per ujian</h3>
            <select v-model="reportExamId">
              <option value="">Pilih ujian</option>
              <option v-for="exam in exams" :key="exam.id" :value="exam.id">{{ exam.title }} · {{ className(exam.class_id) }}</option>
            </select>
            <div class="report-actions">
              <button type="button" :disabled="!reportExamId || !!exportLoading" @click="downloadScoreReport('exam', 'xlsx')">{{ exportLoading === 'exam-xlsx' ? 'Membuat...' : 'Excel' }}</button>
              <button type="button" :disabled="!reportExamId || !!exportLoading" @click="downloadScoreReport('exam', 'pdf')">{{ exportLoading === 'exam-pdf' ? 'Membuat...' : 'PDF' }}</button>
            </div>
          </article>
          <article>
            <h3>Rekap kelas</h3>
            <select v-model="reportClassId">
              <option value="">Pilih kelas</option>
              <option v-for="item in classes" :key="item.id" :value="item.id">{{ item.name }} · Tingkat {{ item.level }}</option>
            </select>
            <button type="button" :disabled="!reportClassId || !!exportLoading" @click="downloadScoreReport('class')">{{ exportLoading === 'class-xlsx' ? 'Membuat...' : 'Download Excel' }}</button>
          </article>
          <article>
            <h3>Rekap mata pelajaran</h3>
            <select v-model="reportSubjectId">
              <option value="">Pilih mata pelajaran</option>
              <option v-for="item in subjects" :key="item.id" :value="item.id">{{ item.code }} · {{ item.name }}</option>
            </select>
            <button type="button" :disabled="!reportSubjectId || !!exportLoading" @click="downloadScoreReport('subject')">{{ exportLoading === 'subject-xlsx' ? 'Membuat...' : 'Download Excel' }}</button>
          </article>
        </div>
        <p v-if="exportMessage" class="success-message report-feedback">{{ exportMessage }}</p>
        <p v-if="exportError" class="login-error report-feedback">{{ exportError }}</p>

        <div class="export-history">
          <h3>Riwayat export</h3>
          <div class="monitor-table-wrap">
            <table>
              <thead><tr><th>Waktu</th><th>Jenis</th><th>Format</th><th>File</th><th>Baris</th></tr></thead>
              <tbody>
                <tr v-for="item in exportHistory.slice(0, 10)" :key="item.id">
                  <td>{{ exportTime(item.created_at) }}</td><td>{{ item.reference_type }}</td><td>{{ item.format.toUpperCase() }}</td><td>{{ item.file_name }}</td><td>{{ item.row_count }}</td>
                </tr>
                <tr v-if="!exportHistory.length"><td colspan="5" class="empty-state">Belum ada riwayat export.</td></tr>
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <section v-if="activePage === 'koreksi-essay'" id="koreksi-essay" class="panel essay-review-panel page-view">
        <div class="panel-header">
          <div>
            <h2>Koreksi Essay</h2>
            <p>Nilai akhir menggunakan bobot pilihan ganda 60% dan essay 40%.</p>
          </div>
          <span class="badge">{{ essaySummary.progress || 0 }}% selesai</span>
        </div>

        <div class="essay-toolbar">
          <select v-model="essayExamId" @change="loadEssayReviews">
            <option value="">Pilih ujian</option>
            <option v-for="exam in exams" :key="exam.id" :value="exam.id">
              {{ exam.title }} - {{ subjectName(exam.subject_id) }}
            </option>
          </select>
          <select v-if="canReviewEssay" v-model="essayStudentFilter">
            <option value="">Semua siswa</option>
            <option v-for="student in essayStudents" :key="student.id" :value="student.id">
              {{ student.name }} - {{ student.nis }}
            </option>
          </select>
          <select v-if="canReviewEssay" v-model="essayStatusFilter">
            <option value="all">Semua status</option>
            <option value="pending">Belum dikoreksi</option>
            <option value="reviewed">Sudah dikoreksi</option>
          </select>
          <button type="button" :disabled="!essayExamId || essayLoading" @click="loadEssayReviews">
            {{ essayLoading ? 'Memuat...' : 'Muat Jawaban' }}
          </button>
        </div>

        <div v-if="essayExamId" class="essay-progress">
          <div>
            <strong>{{ essaySummary.reviewed }}</strong>
            <span>Sudah dikoreksi</span>
          </div>
          <div>
            <strong>{{ essaySummary.pending }}</strong>
            <span>Belum dikoreksi</span>
          </div>
          <div class="progress-track">
            <span :style="{ width: `${essaySummary.progress || 0}%` }"></span>
          </div>
        </div>

        <p v-if="essayMessage" class="success-message essay-feedback">{{ essayMessage }}</p>
        <p v-if="essayError" class="login-error essay-feedback">{{ essayError }}</p>
        <p v-if="essayExamId && !essayLoading && essayReviews.length === 0 && !essayError" class="empty-state">
          Belum ada sesi selesai dengan soal essay pada ujian ini.
        </p>


        <div v-if="examScores.length" class="score-table-wrap">
          <h3>Nilai Peserta</h3>
          <table>
            <thead><tr><th>Siswa</th><th>NIS</th><th>PG</th><th>Essay</th><th>Nilai Akhir</th><th>Status</th></tr></thead>
            <tbody>
              <tr v-for="score in examScores" :key="score.session_id">
                <td>{{ score.student_name }}</td><td>{{ score.student_nis }}</td>
                <td>{{ score.objective_score.toFixed(2) }}</td><td>{{ score.essay_score.toFixed(2) }}</td>
                <td><strong>{{ score.is_final ? score.final_score.toFixed(2) : '-' }}</strong></td>
                <td><span class="review-status" :class="score.is_final ? 'reviewed' : 'pending'">{{ score.is_final ? 'Final' : 'Menunggu koreksi' }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>

        <div class="essay-list">
          <article v-for="review in filteredEssayReviews" :key="`${review.session_id}-${review.question_id}`" class="essay-item">
            <header>
              <div>
                <strong>{{ review.student_name }}</strong>
                <span>{{ review.student_nis }} · Sesi #{{ review.session_id }}</span>
              </div>
              <span class="review-status" :class="review.status">{{ review.status === 'reviewed' ? 'Sudah dikoreksi' : 'Belum dikoreksi' }}</span>
            </header>
            <div class="essay-content">
              <div>
                <small>Soal</small>
                <p>{{ review.question_text }}</p>
              </div>
              <div class="student-answer">
                <small>Jawaban siswa</small>
                <p>{{ review.answer || '(Tidak menjawab)' }}</p>
              </div>
            </div>
            <form class="review-form" @submit.prevent="saveEssayReview(review)">
              <label>
                <span>Skor</span>
                <input v-model.number="review.score" type="number" min="0" :max="review.max_score" step="0.01" required />
              </label>
              <label>
                <span>Skor maksimum</span>
                <input v-model.number="review.max_score" type="number" min="0.01" step="0.01" required />
              </label>
              <label class="review-note">
                <span>Catatan koreksi</span>
                <textarea v-model.trim="review.note" placeholder="Catatan opsional"></textarea>
              </label>
              <div class="score-preview">
                <span>PG <strong>{{ review.objective_score.toFixed(2) }}</strong></span>
                <span>Essay <strong>{{ review.essay_score.toFixed(2) }}</strong></span>
                <span>Final <strong>{{ review.score_final ? review.final_score.toFixed(2) : '-' }}</strong></span>
              </div>
              <button type="submit">{{ review.id ? 'Perbarui Koreksi' : 'Simpan Koreksi' }}</button>
            </form>
          </article>
        </div>
      </section>

      <section v-if="activePage === 'monitoring'" id="monitoring" class="monitoring-layout page-view">
        <article class="panel monitoring-main">
          <div class="panel-header">
            <div>
              <h2>Monitoring Peserta</h2>
              <p>Status diperbarui otomatis setiap 7 detik untuk ujian yang ditugaskan.</p>
            </div>
            <span class="polling-indicator" :class="{ loading: monitoringLoading }">{{ monitoringLoading ? 'Memperbarui' : 'Polling aktif' }}</span>
          </div>
          <div class="monitor-toolbar">
            <select v-model="monitoringExamId" @change="refreshMonitoring">
              <option value="">Pilih ujian yang diawasi</option>
              <option v-for="exam in monitoringExams" :key="exam.id" :value="exam.id">
                {{ exam.title }} · {{ exam.class_name }} · {{ exam.participant_count }} peserta
              </option>
            </select>
            <button type="button" :disabled="!monitoringExamId || monitoringLoading" @click="refreshMonitoring">Muat ulang</button>
          </div>
          <div class="monitor-summary">
            <span>{{ monitoringStats.active }} aktif</span><span>{{ monitoringStats.locked }} terkunci</span><span>{{ monitoringStats.done }} selesai</span><span>{{ sessions.filter((item) => item.status === 'offline').length }} offline</span>
          </div>
          <p v-if="monitoringMessage" class="success-message monitor-feedback">{{ monitoringMessage }}</p>
          <p v-if="monitoringError" class="login-error monitor-feedback">{{ monitoringError }}</p>
          <div class="stream-gallery">
            <article v-for="session in sessions" :key="`stream-${session.student_id}-${session.id}`" class="stream-card" :class="{ flagged: session.is_flagged }">
              <div class="stream-stage">
                <video v-if="session.id" :ref="(element) => setStreamVideoRef(session.id, element)" autoplay playsinline muted></video>
                <div v-if="streamStatus(session) !== 'live'" class="stream-placeholder">
                  <strong>{{ session.student_name.charAt(0) }}</strong>
                  <span>{{ streamStatus(session) === 'permission_required' ? 'Menunggu izin siswa' : streamStatus(session) === 'requesting' ? 'Menghubungkan...' : streamStatus(session) === 'reconnecting' ? 'Menyambungkan ulang' : streamStatus(session) === 'failed' ? 'Stream gagal · gunakan snapshot' : 'Live belum dibuka' }}</span>
                </div>
                <span class="stream-status" :class="streamStatus(session)">{{ streamStatus(session) }}</span>
              </div>
              <header><div><strong>{{ session.student_name }}</strong><small>{{ session.student_nis }} · {{ session.progress.toFixed(0) }}%</small></div><span>{{ session.violation_count }} pelanggaran</span></header>
              <div class="stream-card-actions">
                <button v-if="!streamControllers.has(session.id)" type="button" :disabled="!session.id || session.status === 'selesai'" @click="startLiveStream(session)">Lihat layar</button>
                <button v-else type="button" @click="focusLiveStream(session)">Fokus</button>
                <button v-if="streamControllers.has(session.id)" class="danger-button" type="button" @click="stopLiveStream(session.id)">Stop</button>
                <button type="button" @click="selectMonitoringSession(session)">Detail</button>
              </div>
            </article>
            <p v-if="monitoringExamId && !sessions.length" class="empty-state">Belum ada peserta pada ujian ini.</p>
          </div>
          <div class="monitor-table-wrap participant-table">
            <table>
              <thead><tr><th>Peserta</th><th>Status</th><th>Progres</th><th>Pelanggaran</th><th>Warning</th><th>Terakhir aktif</th><th>Aksi</th></tr></thead>
              <tbody>
                <tr v-for="session in sessions" :key="`${session.student_id}-${session.id}`" :class="{ flagged: session.is_flagged }">
                  <td><button class="student-detail-button" type="button" @click="selectMonitoringSession(session)"><strong>{{ session.student_name }}</strong><small>{{ session.student_nis }}</small></button></td>
                  <td><span class="participant-status" :class="session.status">{{ session.status }}</span></td>
                  <td><div class="participant-progress"><span :style="{ width: `${session.progress}%` }"></span></div><small>{{ session.answered_count }}/{{ session.question_count }} · {{ session.progress.toFixed(0) }}%</small></td>
                  <td>{{ session.violation_count }}</td><td>{{ session.warning_count }}</td><td>{{ monitoringTime(session.last_seen_at) }}</td>
                  <td class="monitor-actions">
                    <button type="button" title="Kirim warning" :disabled="!session.id || session.status === 'selesai'" @click="monitorAction('warning', session)">Warning</button>
                    <button v-if="session.status === 'terkunci'" type="button" @click="monitorAction('unlock', session)">Unlock</button>
                    <button type="button" :class="{ active: session.is_flagged }" :disabled="!session.id" @click="monitorAction('flag', session)">{{ session.is_flagged ? 'Hapus Flag' : 'Flag' }}</button>
                    <button class="danger-button" type="button" :disabled="!session.id || session.status === 'selesai'" @click="monitorAction('force-submit', session)">Submit</button>
                  </td>
                </tr>
                <tr v-if="monitoringExamId && !sessions.length"><td colspan="7" class="empty-state">Belum ada peserta pada ujian ini.</td></tr>
              </tbody>
            </table>
          </div>
        </article>

        <aside class="panel participant-detail">
          <div class="panel-header"><div><h2>Detail Peserta</h2><p>Warning terakhir dan log pelanggaran.</p></div></div>
          <div v-if="selectedMonitoringSession" class="participant-detail-body">
            <strong>{{ selectedMonitoringSession.student_name }}</strong><span>{{ selectedMonitoringSession.student_nis }}</span>
            <dl><div><dt>Status</dt><dd>{{ selectedMonitoringSession.status }}</dd></div><div><dt>Progres</dt><dd>{{ selectedMonitoringSession.progress.toFixed(0) }}%</dd></div><div><dt>Flag</dt><dd>{{ selectedMonitoringSession.is_flagged ? 'Mencurigakan' : 'Normal' }}</dd></div></dl>
            <div v-if="selectedMonitoringSession.last_warning" class="last-warning"><small>Warning terakhir</small><p>{{ selectedMonitoringSession.last_warning }}</p></div>
            <div v-if="focusStreamSessionId === selectedMonitoringSession.id" class="focus-stream">
              <div class="focus-stream-header"><strong>Live layar</strong><button type="button" @click="closeFocusStream">Tutup fokus</button></div>
              <video :ref="setFocusVideoRef" autoplay playsinline muted></video>
              <div v-if="streamStatus(selectedMonitoringSession) !== 'live' && !snapshots[0]?.display_url" class="focus-stream-placeholder">
                {{ streamStatus(selectedMonitoringSession) === 'connecting' ? 'Negosiasi WebRTC...' : streamStatus(selectedMonitoringSession) === 'permission_required' ? 'Menunggu channel Android...' : streamStatus(selectedMonitoringSession) === 'reconnecting' ? 'Menyambungkan ulang...' : 'Video belum diterima. Pastikan APK siswa terbaru dan izin rekam layar aktif.' }}
              </div>
              <img v-if="streamStatus(selectedMonitoringSession) !== 'live' && snapshots[0]?.display_url" :src="snapshots[0].display_url" alt="Snapshot terakhir sebagai fallback" />
              <small>Profil fokus adaptif; kualitas dapat turun otomatis saat jaringan buruk.</small>
            </div>
            <h3>Log pelanggaran</h3>
            <ul class="log-list"><li v-for="violation in violations" :key="violation.id"><strong>{{ violation.type }}</strong><span>{{ violation.message }}</span><small>{{ monitoringTime(violation.created_at) }}</small></li></ul>
            <p v-if="!violations.length" class="empty-state">Belum ada pelanggaran.</p>
            <h3>Snapshot berkala</h3>
            <div v-if="snapshots.length" class="snapshot-grid">
              <a v-for="snapshot in snapshots" :key="snapshot.id" :href="snapshot.display_url || undefined" target="_blank" rel="noopener">
                <img v-if="snapshot.display_url" :src="snapshot.display_url" :alt="`Snapshot ${monitoringTime(snapshot.created_at)}`" />
                <span v-else>File tidak tersedia</span>
                <small>{{ monitoringTime(snapshot.created_at) }} · {{ snapshotSize(snapshot.size_bytes) }}</small>
              </a>
            </div>
            <p v-else class="empty-state">Belum ada snapshot.</p>
          </div>
          <p v-else class="empty-state">Pilih nama peserta untuk melihat detail.</p>
        </aside>
      </section>

    </section>
  </main>
</template>
