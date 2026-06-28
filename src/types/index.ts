export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  avatar_url?: string;
  productivity_score: number; // 0-100
  streak_days: number;
  timezone: string;
  hours_per_day: number;
  created_at: unknown; // Firestore Timestamp
}

export interface Deadline {
  id?: string;
  uid: string;
  title: string;
  description: string;
  due_date: string; // ISO date string or Firestore Timestamp
  category: 'exam' | 'project' | 'interview' | 'assignment' | 'work';
  progress: number; // 0-100
  risk_score: number; // 0-100
  risk_level: 'safe' | 'caution' | 'danger' | 'critical';
  status: 'active' | 'completed' | 'missed' | 'extended';
  created_at: unknown;
  updated_at: unknown;
}

export interface Subtask {
  id?: string;
  deadline_id: string;
  uid: string;
  title: string;
  effort_hours: number;
  priority: 'critical' | 'high' | 'medium' | 'low';
  category: 'learning' | 'building' | 'review' | 'admin';
  scheduled_date: string; // ISO Date (YYYY-MM-DD)
  calendar_event_id?: string;
  calendar_link?: string;
  completed: boolean;
  completed_at?: string | null;
  action: 'keep' | 'defer' | 'drop';
  created_at: unknown;
}

export interface AILog {
  id?: string;
  uid: string;
  deadline_id: string;
  agent_type: 'planner' | 'priority' | 'risk' | 'recovery' | 'negotiation' | 'learning' | 'coach' | 'reflection';
  prompt_tokens?: number;
  response_tokens?: number;
  response_data: unknown;
  latency_ms: number;
  created_at: unknown;
}

export interface ProductivityLog {
  id?: string;
  uid: string;
  date: string; // YYYY-MM-DD
  planned_tasks: number;
  completed_tasks: number;
  productivity_score: number;
  reflection_summary: string;
  created_at: unknown;
}

export interface NegotiationDraft {
  id?: string;
  uid: string;
  deadline_id: string;
  email_subject: string;
  email_body: string;
  defer_suggestions: { title: string; reason: string }[];
  sent: boolean;
  sent_at?: unknown;
  created_at: unknown;
}
