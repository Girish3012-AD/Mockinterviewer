export interface InterviewQuestion {
  id: number | string;
  question: string;
  type: 'behavioral' | 'technical' | 'Behavioral' | 'Technical';
  focus_area: string;
}

export interface ResumeClaim {
  id: string;
  statement: string;
  category: string;
  interview_risk: 'High' | 'Medium' | 'Low';
  importance?: number;
  probe_suggestion?: string;
}

export interface SkillGap {
  skill: string;
  gap_type: string;
  explanation: string;
}

export interface JobFitAnalysis {
  readiness_score_percentage: number;
  skill_gaps: SkillGap[];
  summary?: string;
}

export interface Evaluation {
  overall_score: number;
  technical_score: number;
  behavioral_score: number;
  communication_score: number;
  strengths: string[];
  areas_for_improvement: string[];
  detailed_feedback: string;
}

export interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp?: string;
}

export interface WsMessage {
  type: 'chat' | 'typing' | 'interview_plan' | 'interview_complete' | 'error' | 'progress';
  content: string;
  metadata?: Record<string, unknown>;
}

export interface SessionListItem {
  id: string;
  created_at: string;
  status: 'pending' | 'active' | 'completed';
  readiness_score?: number | null;
}

export interface SessionDetail extends SessionListItem {
  job_description: string;
  resume: string;
  history: Message[];
  interview_plan: InterviewQuestion[];
  claims?: ResumeClaim[];
  job_fit?: JobFitAnalysis;
  evaluation?: Evaluation | null;
}

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  exit_code: number;
}
