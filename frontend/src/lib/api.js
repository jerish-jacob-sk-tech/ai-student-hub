const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000').replace(/\/+$/, '');

export { API_BASE_URL };

export async function checkBackendHealth() {
  const response = await fetch(`${API_BASE_URL}/health`, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Health check failed with status ${response.status}`);
  }
  return response.json();
}

export async function fetchMyProfile(accessToken) {
  const response = await fetch(`${API_BASE_URL}/api/v1/profiles/me`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Failed to load profile (${response.status})`);
  }
  return data;
}

export async function updateMyProfile(accessToken, payload) {
  const response = await fetch(`${API_BASE_URL}/api/v1/profiles/me`, {
    method: 'PATCH',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify(payload),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Failed to update profile (${response.status})`);
  }
  return data;
}

export async function fetchDashboardSummary(accessToken) {
  const response = await fetch(`${API_BASE_URL}/api/v1/dashboard/summary`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Failed to load dashboard summary (${response.status})`);
  }
  return data;
}

export async function sendAiChatMessage(accessToken, message, history = []) {
  const response = await fetch(`${API_BASE_URL}/api/v1/ai/chat`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ message, history }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(', ')
      : data.detail;
    throw new Error(detail || `AI request failed (${response.status})`);
  }
  return data;
}

export async function listDocuments(accessToken) {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents`, {
    method: 'GET',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Failed to load documents (${response.status})`);
  }
  return data;
}

export async function processUploadedPdf(accessToken, payload) {
  return authJsonRequest('/api/v1/documents/process', accessToken, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function uploadPdfDocument(accessToken, file, onProgress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', `${API_BASE_URL}/api/v1/documents/upload`);
    xhr.setRequestHeader('Authorization', `Bearer ${accessToken}`);
    xhr.setRequestHeader('Accept', 'application/json');

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && typeof onProgress === 'function') {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      let data = {};
      try {
        data = JSON.parse(xhr.responseText || '{}');
      } catch {
        data = {};
      }
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(data);
      } else {
        reject(new Error(data.detail || `Upload failed (${xhr.status})`));
      }
    };

    xhr.timeout = 60000;
    xhr.ontimeout = () =>
      reject(new Error('Upload timed out while processing the PDF. Try a smaller PDF (under 4 MB) or a text-based PDF.'));
    xhr.onerror = () =>
      reject(new Error('Upload failed (file may exceed Vercel’s 4 MB serverless limit or processing timed out). Try a smaller PDF.'));

    const formData = new FormData();
    formData.append('file', file);
    xhr.send(formData);
  });
}

export async function deleteDocument(accessToken, documentId) {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents/${documentId}`, {
    method: 'DELETE',
    headers: {
      Accept: 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `Failed to delete document (${response.status})`);
  }
  return data;
}

export async function queryDocuments(accessToken, question, documentIds = [], history = []) {
  const response = await fetch(`${API_BASE_URL}/api/v1/documents/query`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({
      question,
      document_ids: documentIds,
      history,
    }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(', ')
      : data.detail;
    throw new Error(detail || `RAG query failed (${response.status})`);
  }
  return data;
}

// ---------- Stage 6: Notes, Quizzes, Flashcards & Performance ----------
async function authJsonRequest(path, accessToken, options = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      Authorization: `Bearer ${accessToken}`,
      ...(options.headers || {}),
    },
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = Array.isArray(data.detail)
      ? data.detail.map((item) => item.msg).join(', ')
      : data.detail;
    throw new Error(detail || `Request failed (${response.status})`);
  }
  return data;
}

export const listStudyNotes = (token) => authJsonRequest('/api/v1/study/notes', token);
export const generateStudyNotes = (token, payload) =>
  authJsonRequest('/api/v1/study/notes/generate', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
export const deleteStudyNote = (token, noteId) =>
  authJsonRequest(`/api/v1/study/notes/${noteId}`, token, { method: 'DELETE' });

export const listQuizzes = (token) => authJsonRequest('/api/v1/study/quizzes', token);
export const getQuizDetail = (token, quizId) =>
  authJsonRequest(`/api/v1/study/quizzes/${quizId}`, token);
export const generateQuiz = (token, payload) =>
  authJsonRequest('/api/v1/study/quizzes/generate', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
export const submitQuiz = (token, quizId, answers) =>
  authJsonRequest(`/api/v1/study/quizzes/${quizId}/submit`, token, {
    method: 'POST',
    body: JSON.stringify({ answers }),
  });
export const fetchPerformance = (token) => authJsonRequest('/api/v1/study/performance', token);

export const listFlashcards = (token) => authJsonRequest('/api/v1/study/flashcards', token);
export const generateFlashcards = (token, payload) =>
  authJsonRequest('/api/v1/study/flashcards/generate', token, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
export const updateFlashcard = (token, cardId, needsRevision) =>
  authJsonRequest(`/api/v1/study/flashcards/${cardId}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ needs_revision: needsRevision }),
  });
export const deleteFlashcard = (token, cardId) =>
  authJsonRequest(`/api/v1/study/flashcards/${cardId}`, token, { method: 'DELETE' });

// ---------- Stage 7: Smart Study Planner, Timetable, Assignments, Exams & Notifications ----------
export const listStudySessions = (token) => authJsonRequest('/api/v1/planner/sessions', token);
export const createStudySession = (token, payload) =>
  authJsonRequest('/api/v1/planner/sessions', token, { method: 'POST', body: JSON.stringify(payload) });
export const updateStudySession = (token, id, payload) =>
  authJsonRequest(`/api/v1/planner/sessions/${id}`, token, { method: 'PATCH', body: JSON.stringify(payload) });
export const deleteStudySession = (token, id) =>
  authJsonRequest(`/api/v1/planner/sessions/${id}`, token, { method: 'DELETE' });

export const listStudyPlans = (token) => authJsonRequest('/api/v1/planner/plans', token);
export const generateStudyPlan = (token, payload) =>
  authJsonRequest('/api/v1/planner/plans/generate', token, { method: 'POST', body: JSON.stringify(payload) });

export const listTimetable = (token) => authJsonRequest('/api/v1/planner/timetable', token);
export const createTimetableEntry = (token, payload) =>
  authJsonRequest('/api/v1/planner/timetable', token, { method: 'POST', body: JSON.stringify(payload) });
export const deleteTimetableEntry = (token, id) =>
  authJsonRequest(`/api/v1/planner/timetable/${id}`, token, { method: 'DELETE' });

export const listAssignments = (token) => authJsonRequest('/api/v1/planner/assignments', token);
export const createAssignment = (token, payload) =>
  authJsonRequest('/api/v1/planner/assignments', token, { method: 'POST', body: JSON.stringify(payload) });
export const updateAssignment = (token, id, payload) =>
  authJsonRequest(`/api/v1/planner/assignments/${id}`, token, { method: 'PATCH', body: JSON.stringify(payload) });
export const deleteAssignment = (token, id) =>
  authJsonRequest(`/api/v1/planner/assignments/${id}`, token, { method: 'DELETE' });

export const listExams = (token) => authJsonRequest('/api/v1/planner/exams', token);
export const createExam = (token, payload) =>
  authJsonRequest('/api/v1/planner/exams', token, { method: 'POST', body: JSON.stringify(payload) });
export const updateExam = (token, id, payload) =>
  authJsonRequest(`/api/v1/planner/exams/${id}`, token, { method: 'PATCH', body: JSON.stringify(payload) });
export const generateExamRevision = (token, id) =>
  authJsonRequest(`/api/v1/planner/exams/${id}/revision`, token, { method: 'POST' });
export const deleteExam = (token, id) =>
  authJsonRequest(`/api/v1/planner/exams/${id}`, token, { method: 'DELETE' });

export const listNotifications = (token) => authJsonRequest('/api/v1/planner/notifications', token);
export const markNotificationRead = (token, id, isRead = true) =>
  authJsonRequest(`/api/v1/planner/notifications/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ is_read: isRead }),
  });

// ---------- Stage 8: Student Community & Discussion Forum ----------
export const listCommunityCategories = () =>
  fetch(`${API_BASE_URL}/api/v1/community/categories`).then((r) => r.json());

export const listCommunityPosts = (token, { category = 'All', search = '', sort = 'newest' } = {}) => {
  const params = new URLSearchParams();
  if (category && category !== 'All') params.set('category', category);
  if (search) params.set('search', search);
  if (sort) params.set('sort', sort);
  return authJsonRequest(`/api/v1/community/posts?${params.toString()}`, token);
};

export const createCommunityPost = (token, payload) =>
  authJsonRequest('/api/v1/community/posts', token, { method: 'POST', body: JSON.stringify(payload) });

export const updateCommunityPost = (token, postId, payload) =>
  authJsonRequest(`/api/v1/community/posts/${postId}`, token, { method: 'PATCH', body: JSON.stringify(payload) });

export const deleteCommunityPost = (token, postId) =>
  authJsonRequest(`/api/v1/community/posts/${postId}`, token, { method: 'DELETE' });

export const togglePostLike = (token, postId) =>
  authJsonRequest(`/api/v1/community/posts/${postId}/like`, token, { method: 'POST' });

export const listPostComments = (token, postId) =>
  authJsonRequest(`/api/v1/community/posts/${postId}/comments`, token);

export const createPostComment = (token, postId, content, parentId = null) =>
  authJsonRequest(`/api/v1/community/posts/${postId}/comments`, token, {
    method: 'POST',
    body: JSON.stringify({ content, parent_id: parentId }),
  });

export const deletePostComment = (token, commentId) =>
  authJsonRequest(`/api/v1/community/comments/${commentId}`, token, { method: 'DELETE' });

export const reportCommunityPost = (token, postId, reason) =>
  authJsonRequest(`/api/v1/community/posts/${postId}/report`, token, {
    method: 'POST',
    body: JSON.stringify({ reason }),
  });

// ---------- Stage 9: Notifications Center & User Preferences ----------
export const fetchNotificationCenter = (token) => authJsonRequest('/api/v1/notifications', token);
export const markAllNotificationsRead = (token) =>
  authJsonRequest('/api/v1/notifications/read-all', token, { method: 'POST' });
export const setNotificationRead = (token, id, isRead = true) =>
  authJsonRequest(`/api/v1/notifications/${id}`, token, {
    method: 'PATCH',
    body: JSON.stringify({ is_read: isRead }),
  });
export const deleteNotificationItem = (token, id) =>
  authJsonRequest(`/api/v1/notifications/${id}`, token, { method: 'DELETE' });
export const fetchUserPreferences = (token) =>
  authJsonRequest('/api/v1/notifications/preferences', token);
export const updateUserPreferences = (token, payload) =>
  authJsonRequest('/api/v1/notifications/preferences', token, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

// ---------- My Courses ----------
export const listCourses = (token, { course_type = '', semester = 'All', search = '' } = {}) => {
  const params = new URLSearchParams();
  if (course_type) params.set('course_type', course_type);
  if (semester && semester !== 'All') params.set('semester', semester);
  if (search) params.set('search', search);
  return authJsonRequest(`/api/v1/courses?${params.toString()}`, token);
};

export const createCourse = (token, payload) =>
  authJsonRequest('/api/v1/courses', token, { method: 'POST', body: JSON.stringify(payload) });

export const updateCourse = (token, id, payload) =>
  authJsonRequest(`/api/v1/courses/${id}`, token, { method: 'PATCH', body: JSON.stringify(payload) });

export const deleteCourse = (token, id) =>
  authJsonRequest(`/api/v1/courses/${id}`, token, { method: 'DELETE' });

// ---------- Coding Lab ----------
export const listCodingProblems = (token, { difficulty = 'all', topic = 'All' } = {}) => {
  const params = new URLSearchParams();
  if (difficulty && difficulty !== 'all') params.set('difficulty', difficulty);
  if (topic && topic !== 'All') params.set('topic', topic);
  return authJsonRequest(`/api/v1/coding/problems?${params.toString()}`, token);
};

export const runCodingSandbox = (token, payload) =>
  authJsonRequest('/api/v1/coding/run', token, { method: 'POST', body: JSON.stringify(payload) });

export const listCodingSubmissions = (token) => authJsonRequest('/api/v1/coding/submissions', token);

export const saveCodingSubmission = (token, payload) =>
  authJsonRequest('/api/v1/coding/submissions', token, { method: 'POST', body: JSON.stringify(payload) });

// ---------- Placement Preparation ----------
export const listPlacementQuestions = (token, category = 'all') =>
  authJsonRequest(`/api/v1/placement/questions?category=${encodeURIComponent(category)}`, token);

export const listHrQuestions = (token) => authJsonRequest('/api/v1/placement/hr-questions', token);

export const generatePlacementQuestions = (token, payload) =>
  authJsonRequest('/api/v1/placement/generate', token, { method: 'POST', body: JSON.stringify(payload) });

export const savePlacementAttempt = (token, payload) =>
  authJsonRequest('/api/v1/placement/attempts', token, { method: 'POST', body: JSON.stringify(payload) });

export const fetchPlacementProgress = (token) => authJsonRequest('/api/v1/placement/progress', token);

export const listHrNotes = (token) => authJsonRequest('/api/v1/placement/hr-notes', token);

export const saveHrNote = (token, question, answer) =>
  authJsonRequest('/api/v1/placement/hr-notes', token, {
    method: 'POST',
    body: JSON.stringify({ question, answer }),
  });
