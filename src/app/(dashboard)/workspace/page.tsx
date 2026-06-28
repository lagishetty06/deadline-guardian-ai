'use client';

import React, { useEffect, useState, Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { doc, collection, query, where, onSnapshot, updateDoc, deleteDoc, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/lib/firebase/authContext';
import { createSubtasks } from '@/lib/firebase/firestore';
import { Deadline, Subtask } from '@/types';
import { 
  Bot, 
  Calendar, 
  TrendingUp, 
  AlertTriangle, 
  Mail, 
  CheckCircle,
  Play,
  Loader2,
  Trash2,
  Send,
  ArrowLeft
} from 'lucide-react';
import { format } from 'date-fns';

interface RiskDetails {
  risk_score: number;
  risk_level: 'safe' | 'caution' | 'danger' | 'critical';
  predicted_completion_date: string;
  top_risk_factor: string;
  recommended_action: string;
}

interface RecoveryPlanItem {
  subtask: string;
  new_date: string;
  effort_hours: number;
  action: 'keep' | 'defer' | 'drop';
  reason: string;
}

interface RecoveryPlan {
  recovery_plan: RecoveryPlanItem[];
  dropped_tasks: string[];
  success_probability: number;
  key_message: string;
}

interface DeferSuggestion {
  title: string;
  reason: string;
}

interface NegotiationDraft {
  email_subject: string;
  email_body: string;
  tone: 'formal' | 'semi-formal';
  defer_suggestions: DeferSuggestion[];
}

interface QuizQuestion {
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
}

interface KeyConcept {
  concept: string;
  definition: string;
}

interface LearningResources {
  notes: string;
  key_concepts: KeyConcept[];
  quiz_questions: QuizQuestion[];
}

function WorkspaceContent() {
  const { user } = useAuth();
  const searchParams = useSearchParams();
  const router = useRouter();
  
  const deadlineId = searchParams.get('id');

  // App States
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [selectedDeadline, setSelectedDeadline] = useState<Deadline | null>(null);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  
  // Pipeline Running States
  const [pipelineRunning, setPipelineRunning] = useState(false);
  const [currentRunningAgent, setCurrentRunningAgent] = useState<'planner' | 'risk' | 'calendar' | 'idle'>('idle');
  const [pipelineStatusText, setPipelineStatusText] = useState('');

  // Agent Outputs
  const [riskDetails, setRiskDetails] = useState<RiskDetails | null>(null);
  const [recoveryPlan, setRecoveryPlan] = useState<RecoveryPlan | null>(null);
  const [negotiationDraft, setNegotiationDraft] = useState<NegotiationDraft | null>(null);
  
  // Dialogs / Panels
  const [activeSubtaskForLearning, setActiveSubtaskForLearning] = useState<Subtask | null>(null);
  const [learningResources, setLearningResources] = useState<LearningResources | null>(null);
  const [loadingLearning, setLoadingLearning] = useState(false);
  const [quizScore, setQuizScore] = useState<number | null>(null);
  const [selectedQuizAnswers, setSelectedQuizAnswers] = useState<Record<number, number>>({});
  
  // Recipient input for negotiation
  const [recipientType, setRecipientType] = useState('manager');
  const [loadingNegotiation, setLoadingNegotiation] = useState(false);
  const [loadingRecovery, setLoadingRecovery] = useState(false);
  
  // Email sending state
  const [emailSent, setEmailSent] = useState(false);
  const [sendingEmail, setSendingEmail] = useState(false);

  // Load all user deadlines
  useEffect(() => {
    if (!user) return;
    const qDeadlines = query(collection(db, 'deadlines'), where('uid', '==', user.uid));
    const unsub = onSnapshot(qDeadlines, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }) as Deadline);
      setDeadlines(items);
    });
    return () => unsub();
  }, [user]);

  // Load active deadline details + subtasks
  useEffect(() => {
    if (!deadlineId || !user) {
      const timer = setTimeout(() => {
        setSelectedDeadline(null);
        setSubtasks([]);
      }, 0);
      return () => clearTimeout(timer);
    }

    const unsubDeadline = onSnapshot(doc(db, 'deadlines', deadlineId), (snap) => {
      if (snap.exists()) {
        setSelectedDeadline({ id: snap.id, ...snap.data() } as Deadline);
      }
    });

    const qSubtasks = query(
      collection(db, 'subtasks'), 
      where('deadline_id', '==', deadlineId),
      where('action', '!=', 'drop') // filter out dropped tasks
    );
    const unsubSubtasks = onSnapshot(qSubtasks, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }) as Subtask);
      // Sort scheduled dates ascending
      items.sort((a, b) => new Date(a.scheduled_date).getTime() - new Date(b.scheduled_date).getTime());
      setSubtasks(items);
    });

    // Reset details when changing deadline
    const resetTimer = setTimeout(() => {
      setRiskDetails(null);
      setRecoveryPlan(null);
      setNegotiationDraft(null);
    }, 0);

    return () => {
      unsubDeadline();
      unsubSubtasks();
      clearTimeout(resetTimer);
    };
  }, [deadlineId, user]);

  // Run the agent pipeline
  const runAgentPipeline = async () => {
    if (!selectedDeadline || !user) return;

    try {
      setPipelineRunning(true);
      
      // Step 1: Planner Agent
      setCurrentRunningAgent('planner');
      setPipelineStatusText('Planner Agent: Breaking goal into optimal subtasks...');
      
      const planRes = await fetch('/api/agents/planner', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedDeadline.title,
          due_date: selectedDeadline.due_date,
          hours_per_day: 6,
          category: selectedDeadline.category
        })
      });
      
      const planData = await planRes.json();
      if (planData.error) throw new Error(planData.error);
      
      // Save generated subtasks to Firestore
      const newTasks = planData.subtasks.map((task: Omit<Subtask, 'deadline_id' | 'uid'>) => ({
        ...task,
        deadline_id: selectedDeadline.id,
        uid: user.uid
      }));
      await createSubtasks(newTasks);

      // Step 2: Risk Prediction Agent
      setCurrentRunningAgent('risk');
      setPipelineStatusText('Risk Agent: Calculating completion safety probability score...');

      const totalTasks = newTasks.length;
      const riskRes = await fetch('/api/agents/risk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedDeadline.title,
          due_date: selectedDeadline.due_date,
          progress: 0,
          completed_count: 0,
          total_count: totalTasks,
          hours_per_day: 6,
          missed_count: 0
        })
      });

      const riskData = await riskRes.json();
      if (riskData.error) throw new Error(riskData.error);

      // Save risk score in Firestore
      await updateDoc(doc(db, 'deadlines', selectedDeadline.id!), {
        risk_score: riskData.risk_score,
        risk_level: riskData.risk_level
      });

      setRiskDetails(riskData);

      // Step 3: Calendar Agent
      setCurrentRunningAgent('calendar');
      setPipelineStatusText('Calendar Agent: Syncing events directly to Google Calendar...');

      const calRes = await fetch('/api/calendar/create-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtasks: newTasks,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        })
      });

      const calData = await calRes.json();
      
      // If we synced successfully, update Firestore subtasks with calendar event IDs
      if (calData.success) {
        // Query current subtasks to match titles and add calendar IDs
        const subtasksRef = collection(db, 'subtasks');
        const q = query(subtasksRef, where('deadline_id', '==', selectedDeadline.id!));
        const snap = await getDocs(q);
        const updatePromises = snap.docs.map(async (docRef) => {
          const docData = docRef.data();
          const matchedSynced = calData.subtasks.find((st: Subtask) => st.title === docData.title);
          if (matchedSynced && matchedSynced.calendar_event_id) {
            await updateDoc(doc(db, 'subtasks', docRef.id), {
              calendar_event_id: matchedSynced.calendar_event_id,
              calendar_link: matchedSynced.calendar_link
            });
          }
        });
        await Promise.all(updatePromises);
      }

      setPipelineStatusText('Pipeline complete! Subtasks and calendar initialized.');
      setCurrentRunningAgent('idle');
      setPipelineRunning(false);
    } catch (err: unknown) {
      console.error(err);
      const errMsg = err instanceof Error ? err.message : String(err);
      alert(`Pipeline failed: ${errMsg}`);
      setCurrentRunningAgent('idle');
      setPipelineRunning(false);
    }
  };

  // Run Risk Agent alone (triggered on updates)
  const recomputeRisk = async () => {
    if (!selectedDeadline) return;
    try {
      const completedCount = subtasks.filter(t => t.completed).length;
      const totalCount = subtasks.length;

      const riskRes = await fetch('/api/agents/risk', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedDeadline.title,
          due_date: selectedDeadline.due_date,
          progress: selectedDeadline.progress,
          completed_count: completedCount,
          total_count: totalCount,
          hours_per_day: 6,
          missed_count: 0
        })
      });

      const riskData = await riskRes.json();
      await updateDoc(doc(db, 'deadlines', selectedDeadline.id!), {
        risk_score: riskData.risk_score,
        risk_level: riskData.risk_level
      });
      setRiskDetails(riskData);
      
      // Auto trigger recovery agent if risk score > 70
      if (riskData.risk_score > 70) {
        fetchRecoveryPlan();
      }
    } catch (err) {
      console.error('Failed to recompute risk:', err);
    }
  };

  // Run Recovery Agent
  const fetchRecoveryPlan = async () => {
    if (!selectedDeadline) return;
    try {
      setLoadingRecovery(true);
      const completed = subtasks.filter(t => t.completed).map(t => t.title);
      const remaining = subtasks.filter(t => !t.completed).map(t => ({ title: t.title, priority: t.priority }));

      const res = await fetch('/api/agents/recovery', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedDeadline.title,
          due_date: selectedDeadline.due_date,
          completed_tasks: completed,
          remaining_tasks: remaining,
          hours_per_day: 6
        })
      });

      const data = await res.json();
      setRecoveryPlan(data);
      
      // Auto trigger negotiation draft if recovery probability is low
      if (selectedDeadline.risk_score > 85 && data.success_probability < 40) {
        fetchNegotiationDraft();
      }
    } catch (err) {
      console.error('Failed to load recovery plan:', err);
    } finally {
      setLoadingRecovery(false);
    }
  };

  // Run Negotiation Agent
  const fetchNegotiationDraft = async () => {
    if (!selectedDeadline) return;
    try {
      setLoadingNegotiation(true);
      setEmailSent(false);
      const res = await fetch('/api/agents/negotiation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: selectedDeadline.title,
          due_date: selectedDeadline.due_date,
          progress: selectedDeadline.progress,
          recovery_prob: recoveryPlan?.success_probability || 35,
          recipient_context: recipientType
        })
      });

      const data = await res.json();
      setNegotiationDraft(data);
    } catch (err) {
      console.error('Failed to load negotiation draft:', err);
    } finally {
      setLoadingNegotiation(false);
    }
  };

  // Apply Recovery Replan (Drop or Defer tasks in Firestore and Calendar)
  const applyRecoveryPlan = async () => {
    if (!selectedDeadline || !recoveryPlan || !recoveryPlan.recovery_plan) return;

    try {
      setLoadingRecovery(true);
      const recoveryItems = recoveryPlan.recovery_plan;
      
      // Process updates on subtasks
      const updatePromises = subtasks.map(async (task) => {
        const recoveryTask = recoveryItems.find((r: RecoveryPlanItem) => r.subtask.toLowerCase() === task.title.toLowerCase());
        if (recoveryTask) {
          if (recoveryTask.action === 'drop') {
            // Mark action = drop in Firestore
            await updateDoc(doc(db, 'subtasks', task.id!), {
              action: 'drop'
            });
          } else if (recoveryTask.action === 'defer') {
            await updateDoc(doc(db, 'subtasks', task.id!), {
              scheduled_date: recoveryTask.new_date,
              action: 'defer'
            });
          }
        }
      });
      await Promise.all(updatePromises);

      // Trigger calendar events sync updates
      const syncedSubtasks = subtasks.map((task) => {
        const recoveryTask = recoveryItems.find((r: RecoveryPlanItem) => r.subtask.toLowerCase() === task.title.toLowerCase());
        if (recoveryTask) {
          return {
            ...task,
            scheduled_date: recoveryTask.new_date || task.scheduled_date,
            action: recoveryTask.action
          };
        }
        return task;
      });

      await fetch('/api/calendar/update-events', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtasks: syncedSubtasks,
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
        })
      });

      // Recalculate risk score
      await recomputeRisk();
      setRecoveryPlan(null);
      alert('Recovery schedule applied and synced to Google Calendar!');
    } catch (err) {
      console.error('Failed to apply recovery:', err);
    } finally {
      setLoadingRecovery(false);
    }
  };

  // Trigger subtask resource creation (Learning Agent)
  const generateLearningResources = async (task: Subtask) => {
    try {
      setActiveSubtaskForLearning(task);
      setLoadingLearning(true);
      setLearningResources(null);
      setQuizScore(null);
      setSelectedQuizAnswers({});

      const res = await fetch('/api/agents/learning', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: task.title,
          category: selectedDeadline?.category || 'project'
        })
      });

      const data = await res.json();
      setLearningResources(data);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingLearning(false);
    }
  };

  const handleQuizSubmit = () => {
    if (!learningResources || !learningResources.quiz_questions) return;
    let score = 0;
    learningResources.quiz_questions.forEach((q: QuizQuestion, idx: number) => {
      if (selectedQuizAnswers[idx] === q.correct_index) {
        score += 1;
      }
    });
    setQuizScore(score);
  };

  const toggleTaskState = async (task: Subtask) => {
    await updateDoc(doc(db, 'subtasks', task.id!), {
      completed: !task.completed,
      completed_at: !task.completed ? new Date().toISOString() : null
    });
    
    // Update progress
    const updatedTasks = subtasks.map(t => t.id === task.id ? { ...t, completed: !t.completed } : t);
    const completedCount = updatedTasks.filter(t => t.completed).length;
    const progressPercent = Math.round((completedCount / updatedTasks.length) * 100);

    await updateDoc(doc(db, 'deadlines', selectedDeadline!.id!), {
      progress: progressPercent
    });

    recomputeRisk();
  };

  const deleteDeadlineGoal = async () => {
    if (confirm('Delete this goal and all subtasks? Calendar events will remain unless manually cleared.')) {
      await deleteDoc(doc(db, 'deadlines', selectedDeadline!.id!));
      router.push('/dashboard');
    }
  };

  const mockSendEmail = async () => {
    try {
      setSendingEmail(true);
      // Wait 1.5s to simulate SMTP transmission
      await new Promise(r => setTimeout(r, 1500));
      setEmailSent(true);
    } catch (err) {
      console.error(err);
    } finally {
      setSendingEmail(false);
    }
  };

  return (
    <div className="space-y-8 flex-1 flex flex-col pb-10">
      
      {/* Header controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button 
            onClick={() => router.push('/dashboard')}
            className="p-2 rounded-lg bg-surface border border-border hover:text-accent hover:border-accent transition-all cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
              Goal Workspace
            </h1>
            <p className="text-xs text-muted">
              Analyze risk parameters, manage subtasks, and trigger autonomous recover strategies.
            </p>
          </div>
        </div>

        {/* Deadline Selector */}
        <div className="flex items-center gap-2">
          <select 
            value={deadlineId || ''} 
            onChange={(e) => router.push(`/workspace?id=${e.target.value}`)}
            className="bg-surface text-sm text-white border border-border rounded-lg px-3 py-2 focus:outline-none"
          >
            <option value="" disabled>-- Select Goal --</option>
            {deadlines.map(d => (
              <option key={d.id} value={d.id}>{d.title}</option>
            ))}
          </select>
          {selectedDeadline && (
            <button 
              onClick={deleteDeadlineGoal}
              className="p-2 rounded-lg border border-danger/20 text-danger/80 hover:text-white hover:bg-danger/20 transition-all cursor-pointer"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {selectedDeadline ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Left Column: Subtask Lists & Planning runs (7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            
            {/* Real-time pipeline visualizer (Only visible when running) */}
            {pipelineRunning && (
              <div className="glass border-accent/20 rounded-2xl p-6 space-y-4">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-mono text-accent uppercase font-bold tracking-wider">Agent Execution Pipeline</span>
                  <Loader2 className="h-4 w-4 text-accent animate-spin" />
                </div>
                
                {/* Pipeline Flow Icons */}
                <div className="grid grid-cols-3 gap-2 relative pt-2">
                  <div className={`flex flex-col items-center p-3 rounded-lg border ${
                    currentRunningAgent === 'planner' 
                      ? 'bg-accent/15 border-accent text-white font-bold' 
                      : 'bg-surface/50 border-border text-muted'
                  }`}>
                    <Bot className="h-5 w-5 mb-1" />
                    <span className="text-[10px] font-mono">Planner</span>
                  </div>
                  <div className={`flex flex-col items-center p-3 rounded-lg border ${
                    currentRunningAgent === 'risk' 
                      ? 'bg-accent/15 border-accent text-white font-bold' 
                      : 'bg-surface/50 border-border text-muted'
                  }`}>
                    <TrendingUp className="h-5 w-5 mb-1" />
                    <span className="text-[10px] font-mono">Risk Engine</span>
                  </div>
                  <div className={`flex flex-col items-center p-3 rounded-lg border ${
                    currentRunningAgent === 'calendar' 
                      ? 'bg-accent/15 border-accent text-white font-bold' 
                      : 'bg-surface/50 border-border text-muted'
                  }`}>
                    <Calendar className="h-5 w-5 mb-1" />
                    <span className="text-[10px] font-mono">Calendar</span>
                  </div>
                </div>

                <p className="text-xs text-white font-mono text-center pt-2">{pipelineStatusText}</p>
              </div>
            )}

            {/* Subtask list card */}
            <div className="glass rounded-2xl border border-border p-6 space-y-4">
              <div className="flex justify-between items-center border-b border-border pb-4">
                <h3 className="font-bold text-white text-base">Subtask Execution Schedule</h3>
                {subtasks.length === 0 && !pipelineRunning && (
                  <button
                    onClick={runAgentPipeline}
                    className="px-4 py-2 bg-accent hover:bg-accent-hover text-white rounded-lg font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Play className="h-3 w-3 fill-current" /> Compile Goal
                  </button>
                )}
              </div>

              {subtasks.length === 0 ? (
                <div className="py-10 text-center space-y-4">
                  <Bot className="h-10 w-10 text-muted mx-auto" />
                  <p className="text-xs text-muted max-w-xs mx-auto">This goal has not been compiled yet. Run the agent pipeline to generate structured study subtasks, safety calculations, and calendar slot events.</p>
                </div>
              ) : (
                <div className="space-y-3 max-h-[500px] overflow-y-auto pr-1">
                  {subtasks.map((task) => (
                    <div key={task.id} className="p-3 bg-surface hover:bg-surface-hover border border-border rounded-xl flex items-center justify-between gap-4 transition-all duration-150">
                      <div className="flex items-center gap-3">
                        <button
                          onClick={() => toggleTaskState(task)}
                          className={`h-5 w-5 rounded border flex items-center justify-center cursor-pointer transition-all duration-150 ${
                            task.completed 
                              ? 'bg-safe border-safe text-background' 
                              : 'border-border hover:border-accent'
                          }`}
                        >
                          {task.completed && (
                            <svg className="h-3 w-3 fill-none stroke-current" strokeWidth="3" viewBox="0 0 24 24">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )}
                        </button>
                        <div className="text-left">
                          <span className={`text-sm block font-medium ${task.completed ? 'line-through text-muted' : 'text-white'}`}>{task.title}</span>
                          <span className="text-[10px] font-mono text-muted uppercase">
                            {task.scheduled_date ? format(new Date(task.scheduled_date + 'T00:00:00'), 'MMM dd') : 'Not Scheduled'} &bull; {task.category}
                          </span>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        {task.calendar_link && (
                          <a 
                            href={task.calendar_link} 
                            target="_blank" 
                            rel="noopener noreferrer" 
                            className="p-1 rounded bg-accent/10 border border-accent/15 text-accent hover:bg-accent hover:text-white transition-colors"
                            title="Open Calendar Event"
                          >
                            <Calendar className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => generateLearningResources(task)}
                          className="p-1 px-2 text-[10px] font-mono font-bold uppercase rounded bg-neutral-800 text-muted border border-border hover:text-white hover:bg-neutral-700 transition-all cursor-pointer"
                        >
                          Learn
                        </button>
                        <span className="text-xs font-mono font-bold text-white px-2 py-0.5 bg-neutral-900 rounded">{task.effort_hours}h</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Learning Resource Panel (Appears when active task selected) */}
            {activeSubtaskForLearning && (
              <div className="glass rounded-2xl border border-border p-6 space-y-6 text-left animate-fade-in">
                <div className="flex justify-between items-start border-b border-border pb-4">
                  <div className="space-y-1">
                    <span className="text-[10px] font-mono text-accent uppercase font-bold tracking-wider">Learning Agent resources</span>
                    <h3 className="font-bold text-white text-base">{activeSubtaskForLearning.title}</h3>
                  </div>
                  <button 
                    onClick={() => setActiveSubtaskForLearning(null)}
                    className="text-xs text-muted hover:text-white font-mono bg-neutral-800 px-2 py-1 rounded"
                  >
                    Close
                  </button>
                </div>

                {loadingLearning ? (
                  <div className="py-12 text-center space-y-3">
                    <Loader2 className="h-6 w-6 text-accent animate-spin mx-auto" />
                    <p className="text-xs text-muted font-mono">Generating study guides and quiz concepts...</p>
                  </div>
                ) : learningResources ? (
                  <div className="space-y-6">
                    {/* Notes Accordion */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-mono text-muted uppercase">Concept Summary Study Notes</h4>
                      <div className="bg-surface p-4 rounded-xl border border-border text-xs text-white/90 leading-relaxed space-y-2 max-h-40 overflow-y-auto font-sans whitespace-pre-line">
                        {learningResources.notes}
                      </div>
                    </div>

                    {/* Key Concepts */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-mono text-muted uppercase">Key Glossary Definitions</h4>
                      <div className="grid grid-cols-1 gap-2">
                        {learningResources.key_concepts?.map((c: KeyConcept, idx: number) => (
                          <div key={idx} className="bg-neutral-900/50 p-2.5 rounded-lg border border-border text-xs">
                            <span className="font-bold text-white block">{c.concept}</span>
                            <span className="text-muted mt-0.5 block leading-relaxed">{c.definition}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Interactive Quiz questions */}
                    {learningResources.quiz_questions && (
                      <div className="space-y-4 pt-2 border-t border-border">
                        <h4 className="text-xs font-mono text-muted uppercase">Practice Quiz Questions</h4>
                        <div className="space-y-4">
                          {learningResources.quiz_questions.map((q: QuizQuestion, qIdx: number) => (
                            <div key={qIdx} className="space-y-2">
                              <p className="text-xs font-bold text-white">{qIdx + 1}. {q.question}</p>
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {q.options.map((opt: string, oIdx: number) => (
                                  <button
                                    key={oIdx}
                                    onClick={() => setSelectedQuizAnswers(prev => ({ ...prev, [qIdx]: oIdx }))}
                                    className={`p-2 text-xs rounded-lg border text-left transition-all cursor-pointer ${
                                      selectedQuizAnswers[qIdx] === oIdx
                                        ? 'bg-accent/15 border-accent text-white font-semibold'
                                        : 'bg-surface border-border text-muted hover:text-white'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                ))}
                              </div>
                              {quizScore !== null && (
                                <p className="text-[10px] text-muted leading-relaxed italic">
                                  {q.correct_index === selectedQuizAnswers[qIdx] 
                                    ? '✅ Correct' 
                                    : `❌ Incorrect. Correct answer: ${q.options[q.correct_index]}.`} — {q.explanation}
                                </p>
                              )}
                            </div>
                          ))}
                        </div>

                        {quizScore === null ? (
                          <button
                            onClick={handleQuizSubmit}
                            className="px-4 py-2 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover text-xs transition-all cursor-pointer"
                          >
                            Submit Quiz
                          </button>
                        ) : (
                          <div className="flex items-center justify-between bg-surface p-3 rounded-lg border border-border">
                            <span className="text-xs font-mono text-muted">Quiz Completed</span>
                            <span className="text-sm font-mono font-bold text-safe">
                              Score: {quizScore} / {learningResources.quiz_questions.length}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                ) : (
                  <p className="text-xs text-muted">Failed to generate study guides.</p>
                )}
              </div>
            )}

          </div>

          {/* Right Column: Risk Gauges, Recovery & Negotiation (5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Risk prediction gauges */}
            <div className="glass rounded-2xl border border-border p-6 space-y-6 text-left">
              <div className="flex justify-between items-center border-b border-border pb-4">
                <h3 className="font-bold text-white text-base">Risk Prediction Analysis</h3>
                <span className={`text-[10px] font-mono border px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  selectedDeadline.risk_level === 'safe' ? 'bg-safe/10 text-safe border-safe/20' :
                  selectedDeadline.risk_level === 'caution' ? 'bg-warning/10 text-warning border-warning/20' :
                  'bg-danger/10 text-danger border-danger/25 animate-pulse'
                }`}>
                  {selectedDeadline.risk_level}
                </span>
              </div>

              {/* Gauge and Stats */}
              <div className="flex flex-col sm:flex-row items-center gap-6 justify-center">
                <div className="relative w-28 h-28">
                  <svg className="w-28 h-28 transform -rotate-90">
                    <circle cx="56" cy="56" r="48" strokeWidth="8" className="stroke-border fill-none" />
                    <circle 
                      cx="56" cy="56" r="48" strokeWidth="8" 
                      className={`fill-none transition-all duration-500 ${
                        selectedDeadline.risk_score < 30 ? 'stroke-safe' :
                        selectedDeadline.risk_score < 60 ? 'stroke-warning' : 'stroke-danger'
                      }`}
                      strokeDasharray={301}
                      strokeDashoffset={301 - (301 * selectedDeadline.risk_score) / 100}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-2xl font-extrabold text-white">{selectedDeadline.risk_score}%</span>
                    <span className="text-[9px] text-muted font-mono uppercase">Risk Level</span>
                  </div>
                </div>

                <div className="space-y-2 text-left flex-1">
                  <div>
                    <span className="text-[10px] font-mono text-muted uppercase block">Top Risk Indicator</span>
                    <p className="text-xs text-white mt-0.5 leading-relaxed font-semibold">
                      {riskDetails?.top_risk_factor || (selectedDeadline.risk_score > 70 
                        ? 'Estimated tasks exceed available working hours.' 
                        : 'Buffer hours are sufficient.')}
                    </p>
                  </div>
                  <div>
                    <span className="text-[10px] font-mono text-muted uppercase block">Recommended Correction</span>
                    <p className="text-xs text-white mt-0.5 leading-relaxed">
                      {riskDetails?.recommended_action || (selectedDeadline.risk_score > 70 
                        ? 'Initiate recovery re-scheduling and dropped tasks.' 
                        : 'Maintain study intervals on schedule.')}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Recovery Panel (Only triggers when risk > 70) */}
            {selectedDeadline.risk_score > 70 && (
              <div className="glass rounded-2xl border border-warning/25 p-6 space-y-6 text-left animate-slide-in">
                <div className="flex justify-between items-center border-b border-border pb-4">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="h-5 w-5 text-warning" />
                    <h3 className="font-bold text-white text-base">Recovery Agent</h3>
                  </div>
                  {!recoveryPlan && (
                    <button
                      onClick={fetchRecoveryPlan}
                      disabled={loadingRecovery}
                      className="px-3 py-1 bg-warning text-black font-semibold rounded text-[10px] uppercase font-mono tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {loadingRecovery ? 'Calculating...' : 'Diagnose'}
                    </button>
                  )}
                </div>

                {loadingRecovery ? (
                  <div className="py-6 text-center space-y-3">
                    <Loader2 className="h-6 w-6 text-warning animate-spin mx-auto" />
                    <p className="text-xs text-muted font-mono">Ruthlessly dropping subtasks to build a plan...</p>
                  </div>
                ) : recoveryPlan ? (
                  <div className="space-y-4">
                    <div className="p-3 bg-warning/5 border border-warning/20 rounded-xl">
                      <span className="text-[10px] font-mono text-warning uppercase font-bold">Key Message</span>
                      <p className="text-xs text-white/90 mt-0.5 leading-relaxed">&quot;{recoveryPlan.key_message}&quot;</p>
                    </div>

                    <div className="space-y-2">
                      <span className="text-[10px] font-mono text-muted uppercase">Recommended Actions</span>
                      <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                        {recoveryPlan.recovery_plan?.map((rec: RecoveryPlanItem, idx: number) => (
                          <div key={idx} className="p-2.5 bg-surface border border-border rounded-lg text-xs flex justify-between gap-3">
                            <div className="text-left">
                              <span className="font-bold text-white block truncate max-w-[200px]">{rec.subtask}</span>
                              <span className="text-[10px] text-muted block mt-0.5 font-light leading-relaxed">{rec.reason}</span>
                            </div>
                            <div className="text-right shrink-0">
                              <span className={`text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                                rec.action === 'drop' ? 'bg-danger/10 text-danger border border-danger/10' :
                                rec.action === 'defer' ? 'bg-warning/10 text-warning border border-warning/10' :
                                'bg-safe/10 text-safe border border-safe/10'
                              }`}>
                                {rec.action}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="flex justify-between items-center text-xs font-mono pt-2 border-t border-border">
                      <span>Success Prob: <strong className="text-safe">{recoveryPlan.success_probability}%</strong></span>
                      <button
                        onClick={applyRecoveryPlan}
                        className="px-3.5 py-1.5 rounded-lg bg-warning hover:bg-amber-500 text-black font-bold uppercase text-[10px] font-mono transition-all cursor-pointer"
                      >
                        Apply Schedule
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted">Run diagnosis to optimize overloaded tasks.</p>
                )}
              </div>
            )}

            {/* Negotiation Panel (Triggers when risk > 85 and recovery success probability is low) */}
            {selectedDeadline.risk_score > 85 && (
              <div className="glass rounded-2xl border border-danger/20 p-6 space-y-6 text-left animate-slide-in">
                <div className="flex justify-between items-center border-b border-border pb-4">
                  <div className="flex items-center gap-2">
                    <Mail className="h-5 w-5 text-accent" />
                    <h3 className="font-bold text-white text-base">Negotiation Agent</h3>
                  </div>
                  {!negotiationDraft && (
                    <button
                      onClick={fetchNegotiationDraft}
                      disabled={loadingNegotiation}
                      className="px-3 py-1 bg-accent text-white font-semibold rounded text-[10px] uppercase font-mono tracking-wider cursor-pointer disabled:opacity-50"
                    >
                      {loadingNegotiation ? 'Drafting...' : 'Autopilot'}
                    </button>
                  )}
                </div>

                {loadingNegotiation ? (
                  <div className="py-6 text-center space-y-3">
                    <Loader2 className="h-6 w-6 text-accent animate-spin mx-auto" />
                    <p className="text-xs text-muted font-mono">Drafting professional deadline extension requests...</p>
                  </div>
                ) : negotiationDraft ? (
                  <div className="space-y-4">
                    {/* Defer suggestions */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-mono text-muted uppercase">Deferral Suggestions</span>
                      <div className="space-y-1.5">
                        {negotiationDraft.defer_suggestions?.map((def: DeferSuggestion, idx: number) => (
                          <div key={idx} className="p-2.5 bg-surface border border-border rounded-lg text-xs">
                            <span className="font-bold text-white block">Defer Meeting: {def.title}</span>
                            <span className="text-muted block mt-0.5 font-light leading-relaxed">{def.reason}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Email Subject & Body */}
                    <div className="space-y-2">
                      <span className="text-[10px] font-mono text-muted uppercase">Email Draft Request</span>
                      <div className="bg-surface rounded-xl border border-border p-3.5 space-y-3 text-xs">
                        <div className="border-b border-border pb-2">
                          <span className="text-muted font-mono block uppercase text-[10px]">Subject</span>
                          <span className="text-white font-medium">{negotiationDraft.email_subject}</span>
                        </div>
                        <div className="max-h-40 overflow-y-auto pr-1 text-white/95 leading-relaxed font-sans whitespace-pre-line">
                          {negotiationDraft.email_body}
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-between items-center pt-2">
                      {emailSent ? (
                        <div className="flex items-center gap-1 text-xs text-safe font-mono font-bold">
                          <CheckCircle className="h-4 w-4" /> Email Sent!
                        </div>
                      ) : (
                        <button
                          onClick={mockSendEmail}
                          disabled={sendingEmail}
                          className="px-4 py-2 bg-accent hover:bg-accent-hover text-white font-bold rounded-lg text-[10px] uppercase font-mono tracking-wider flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                        >
                          {sendingEmail ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                          Send Email
                        </button>
                      )}

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-muted font-mono uppercase">Recipient:</span>
                        <select
                          value={recipientType}
                          onChange={(e) => setRecipientType(e.target.value)}
                          className="bg-neutral-900 border border-border rounded text-[10px] font-mono text-white p-1"
                        >
                          <option value="manager">Manager</option>
                          <option value="professor">Professor</option>
                          <option value="client">Client</option>
                        </select>
                        <button 
                          onClick={fetchNegotiationDraft}
                          className="text-[10px] text-accent hover:underline font-mono"
                        >
                          Redraft
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-xs text-muted">Generate professional negotiations and calendar deferrals if overloaded.</p>
                )}
              </div>
            )}

          </div>

        </div>
      ) : (
        <div className="glass rounded-2xl p-16 text-center space-y-4 border border-border max-w-2xl mx-auto mt-10">
          <Bot className="h-12 w-12 text-muted mx-auto" />
          <div>
            <h3 className="font-bold text-white text-base">Select or Create a Goal</h3>
            <p className="text-sm text-muted mt-2">Initialize a goal in the selector or create a new deadline from the dashboard to launch the agent pipeline.</p>
          </div>
        </div>
      )}

    </div>
  );
}

export default function WorkspacePage() {
  return (
    <Suspense fallback={
      <div className="flex-1 flex items-center justify-center bg-background min-h-screen">
        <Loader2 className="h-8 w-8 text-accent animate-spin" />
      </div>
    }>
      <WorkspaceContent />
    </Suspense>
  );
}
