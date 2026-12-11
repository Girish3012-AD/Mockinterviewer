import type {
  CodeExecutionResult,
  Evaluation,
  InterviewQuestion,
  JobFitAnalysis,
  ResumeClaim,
  SessionDetail,
  SessionListItem,
} from '@/types';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options?.headers || {}) },
    ...options,
  });

  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error) message = errBody.error;
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export async function createSession(
  job_description: string,
  resume: string
): Promise<{ session_id: string; status: string }> {
  return request('/api/sessions', {
    method: 'POST',
    body: JSON.stringify({ job_description, resume }),
  });
}

export async function startSession(sessionId: string): Promise<{ status: string }> {
  return request(`/api/sessions/${encodeURIComponent(sessionId)}/start`, {
    method: 'POST',
  });
}

export async function endSession(sessionId: string): Promise<Evaluation> {
  return request(`/api/sessions/${encodeURIComponent(sessionId)}/end`, {
    method: 'POST',
  });
}

export async function listSessions(): Promise<SessionListItem[]> {
  return request('/api/sessions', { cache: 'no-store' });
}

export async function getSession(sessionId: string): Promise<SessionDetail> {
  return request(`/api/sessions/${encodeURIComponent(sessionId)}`, { cache: 'no-store' });
}

export async function deleteSession(sessionId: string): Promise<{ success: boolean }> {
  return request(`/api/sessions/${encodeURIComponent(sessionId)}`, {
    method: 'DELETE',
  });
}

export async function extractClaims(
  session_id: string,
  resume: string
): Promise<{ session_id: string; claims: ResumeClaim[] }> {
  return request('/api/extract-claims', {
    method: 'POST',
    body: JSON.stringify({ session_id, resume }),
  });
}

export async function analyzeJobFit(
  session_id: string,
  job_description: string,
  claims: ResumeClaim[]
): Promise<JobFitAnalysis> {
  return request('/api/analyze-job-fit', {
    method: 'POST',
    body: JSON.stringify({ session_id, job_description, claims }),
  });
}

export async function generateQuestions(
  session_id: string,
  job_description: string,
  resume: string
): Promise<{ interview_plan: InterviewQuestion[] }> {
  return request('/api/generate-questions', {
    method: 'POST',
    body: JSON.stringify({ session_id, job_description, resume }),
  });
}

export async function submitCode(
  session_id: string,
  code: string,
  question: string
): Promise<CodeExecutionResult> {
  return request('/api/code/submit', {
    method: 'POST',
    body: JSON.stringify({ session_id, code, question }),
  });
}
