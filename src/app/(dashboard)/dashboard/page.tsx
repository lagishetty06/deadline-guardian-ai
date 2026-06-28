'use client';

import React, { useEffect, useState, useCallback } from 'react';

interface CoachTimeBlock {
  time: string;
  task_title: string;
  focus_tip: string;
}

interface CoachPlan {
  coach_summary: string;
  time_blocks: CoachTimeBlock[];
  mindset_quote: string;
}
import { useRouter } from 'next/navigation';
import { collection, query, where, onSnapshot, doc, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/lib/firebase/authContext';
import { createDeadline } from '@/lib/firebase/firestore';
import { Deadline, Subtask, UserProfile } from '@/types';
import { 
  Bot, 
  Clock, 
  CheckCircle2, 
  Plus, 
  ChevronRight,
  Sparkles,
  Loader2
} from 'lucide-react';
import { format, isToday, parseISO } from 'date-fns';

export default function DashboardPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [deadlines, setDeadlines] = useState<Deadline[]>([]);
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  
  // Quick Add Deadline State
  const [newTitle, setNewTitle] = useState('');
  const [newDueDate, setNewDueDate] = useState('');
  const [newCategory, setNewCategory] = useState<'exam' | 'project' | 'interview' | 'assignment' | 'work'>('project');
  const [isAdding, setIsAdding] = useState(false);

  // Daily Coach Panel States
  const [coachPlan, setCoachPlan] = useState<CoachPlan | null>(null);
  const [loadingCoach, setLoadingCoach] = useState(false);
  const [energyPreference, setEnergyPreference] = useState('medium');

  // Load user profile & realtime deadlines + subtasks
  useEffect(() => {
    if (!user) return;

    // 1. Listen to Profile
    const profileRef = doc(db, 'users', user.uid);
    const unsubProfile = onSnapshot(profileRef, (snap) => {
      if (snap.exists()) {
        setProfile({ uid: user.uid, ...snap.data() } as UserProfile);
      }
    });

    // 2. Listen to Deadlines
    const deadlinesQuery = query(collection(db, 'deadlines'), where('uid', '==', user.uid));
    const unsubDeadlines = onSnapshot(deadlinesQuery, (snap) => {
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Deadline);
      setDeadlines(items);
    });

    // 3. Listen to Subtasks
    const subtasksQuery = query(collection(db, 'subtasks'), where('uid', '==', user.uid));
    const unsubSubtasks = onSnapshot(subtasksQuery, (snap) => {
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Subtask);
      setSubtasks(items);
    });

    return () => {
      unsubProfile();
      unsubDeadlines();
      unsubSubtasks();
    };
  }, [user]);

  // Generate today's coach plan
  const fetchTodayCoachPlan = useCallback(async (tasksToday: Subtask[], force = false) => {
    if (!user || (coachPlan && !force)) return;
    try {
      setLoadingCoach(true);
      
      // Calculate active risk scores
      const avgRisk = deadlines.length > 0
        ? Math.round(deadlines.reduce((acc, d) => acc + (d.risk_score || 0), 0) / deadlines.length)
        : 50;

      const res = await fetch('/api/agents/coach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subtasks: tasksToday.map(t => ({ title: t.title, priority: t.priority, category: t.category, effort_hours: t.effort_hours })),
          risk_score: avgRisk,
          energy_preference: energyPreference
        })
      });

      const data = await res.json();
      setCoachPlan(data);
    } catch (err) {
      console.error('Failed to get coach plan:', err);
    } finally {
      setLoadingCoach(false);
    }
  }, [user, coachPlan, deadlines, energyPreference]);

  const todayTasks = subtasks.filter(task => {
    if (!task.scheduled_date || task.action === 'drop') return false;
    // Handle both string ISO comparisons and string equals
    return isToday(new Date(task.scheduled_date + 'T00:00:00'));
  });

  const completedTodayTasks = todayTasks.filter(t => t.completed);

  // Trigger coach plan generation when today's tasks load
  useEffect(() => {
    if (todayTasks.length > 0 && !coachPlan && !loadingCoach) {
      const timer = setTimeout(() => {
        fetchTodayCoachPlan(todayTasks);
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [todayTasks, coachPlan, loadingCoach, fetchTodayCoachPlan]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !newTitle || !newDueDate) return;

    try {
      setIsAdding(true);
      const deadlineId = await createDeadline({
        uid: user.uid,
        title: newTitle,
        description: '',
        due_date: newDueDate,
        category: newCategory,
        progress: 0,
        risk_score: 10,
        risk_level: 'safe',
        status: 'active'
      });

      // Clear Inputs
      setNewTitle('');
      setNewDueDate('');
      setIsAdding(false);

      // Direct user to AI Workspace to compile subtasks
      router.push(`/workspace?id=${deadlineId}`);
    } catch (err) {
      console.error('Failed to create deadline:', err);
      setIsAdding(false);
    }
  };

  const toggleTaskCompletion = async (task: Subtask) => {
    if (!task.id) return;
    try {
      const isCompleting = !task.completed;
      
      // Update subtask
      await updateDoc(doc(db, 'subtasks', task.id), {
        completed: isCompleting,
        completed_at: isCompleting ? new Date().toISOString() : null
      });

      // Recalculate deadline progress
      const siblingTasks = subtasks.filter(t => t.deadline_id === task.deadline_id);
      const completedSiblings = siblingTasks.filter(t => t.id === task.id ? isCompleting : t.completed);
      const totalSiblings = siblingTasks.filter(t => t.action !== 'drop');
      
      const newProgress = totalSiblings.length > 0 
        ? Math.round((completedSiblings.length / totalSiblings.length) * 100)
        : 0;

      await updateDoc(doc(db, 'deadlines', task.deadline_id), {
        progress: newProgress
      });

      // Trigger recalculation of risk score for that deadline
      const deadline = deadlines.find(d => d.id === task.deadline_id);
      if (deadline) {
        // Simple client calculation of risk score adjustments until server job runs
        let currentRisk = deadline.risk_score || 20;
        if (isCompleting) currentRisk = Math.max(10, currentRisk - 15);
        else currentRisk = Math.min(100, currentRisk + 15);

        let riskLevel: 'safe' | 'caution' | 'danger' | 'critical' = 'safe';
        if (currentRisk > 85) riskLevel = 'critical';
        else if (currentRisk > 60) riskLevel = 'danger';
        else if (currentRisk > 30) riskLevel = 'caution';

        await updateDoc(doc(db, 'deadlines', task.deadline_id), {
          risk_score: currentRisk,
          risk_level: riskLevel
        });
      }
    } catch (err) {
      console.error('Failed to complete task:', err);
    }
  };

  const getRiskBadgeStyles = (level: string) => {
    switch (level) {
      case 'safe': return 'bg-safe/10 text-safe border-safe/20';
      case 'caution': return 'bg-warning/10 text-warning border-warning/20';
      case 'danger': return 'bg-danger/15 text-danger border-danger/25';
      case 'critical': return 'bg-danger/20 text-danger border-danger/30 animate-pulse font-bold';
      default: return 'bg-neutral-800 text-neutral-400 border-neutral-700';
    }
  };

  return (
    <div className="space-y-8 flex flex-col flex-1 pb-10">
      {/* Top Welcome Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-white tracking-tight font-sans">
            Welcome back, {user?.displayName?.split(' ')[0] || 'User'}
          </h1>
          <p className="text-muted text-sm mt-1">
            Here is your live deadline guardian health and todays focus coach.
          </p>
        </div>
        
        {/* Productivity Streak badge */}
        <div className="flex items-center gap-4 bg-surface p-4 rounded-2xl border border-border shadow-md">
          <div className="text-center border-r border-border pr-4">
            <span className="text-xs font-mono text-muted uppercase">Productivity Score</span>
            <p className="text-2xl font-mono font-bold text-accent">{profile?.productivity_score || 100}%</p>
          </div>
          <div className="text-center">
            <span className="text-xs font-mono text-muted uppercase">Daily Streak</span>
            <p className="text-2xl font-mono font-bold text-safe">{profile?.streak_days || 0} 🔥</p>
          </div>
        </div>
      </div>

      {/* Main Grid Content */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* Left Column: Deadlines & Daily Tasks (8 cols) */}
        <div className="lg:col-span-8 space-y-8">
          
          {/* Active Deadlines */}
          <div className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Clock className="h-5 w-5 text-accent" /> Active Deadlines ({deadlines.length})
              </h2>
            </div>

            {deadlines.length === 0 ? (
              <div className="glass rounded-2xl p-10 text-center space-y-4 border border-border">
                <Bot className="h-10 w-10 text-muted mx-auto" />
                <div>
                  <h3 className="font-bold text-white text-sm">No Active Deadlines</h3>
                  <p className="text-xs text-muted mt-1">Add your first deadline below to activate the agent network.</p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {deadlines.map((deadline) => (
                  <div 
                    key={deadline.id}
                    onClick={() => router.push(`/workspace?id=${deadline.id}`)}
                    className="glass hover:border-accent/40 rounded-2xl p-5 border border-border flex flex-col justify-between space-y-4 hover:-translate-y-0.5 transition-all duration-200 group cursor-pointer"
                  >
                    <div className="space-y-2">
                      <div className="flex justify-between items-start gap-2">
                        <span className="text-xs font-mono text-muted uppercase bg-surface px-2 py-0.5 rounded border border-border">{deadline.category}</span>
                        <span className={`text-[10px] font-mono border px-2 py-0.5 rounded-full uppercase tracking-wider ${getRiskBadgeStyles(deadline.risk_level)}`}>
                          Risk: {deadline.risk_level} ({deadline.risk_score || 0}%)
                        </span>
                      </div>
                      <h3 className="font-bold text-white text-base group-hover:text-accent transition-colors duration-200 truncate">{deadline.title}</h3>
                    </div>

                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-muted">Progress</span>
                        <span className="text-white font-bold">{deadline.progress}%</span>
                      </div>
                      {/* Custom Progress bar */}
                      <div className="w-full h-1.5 bg-surface rounded-full overflow-hidden border border-border/20">
                        <div 
                          className="h-full bg-accent transition-all duration-300"
                          style={{ width: `${deadline.progress}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[10px] font-mono text-muted pt-1">
                        <span>Due: {deadline.due_date ? format(parseISO(deadline.due_date), 'MMM dd, yyyy') : 'N/A'}</span>
                        <span className="text-accent flex items-center group-hover:translate-x-0.5 transition-transform duration-200">
                          Workspace <ChevronRight className="h-3 w-3" />
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Today's Focus checklist */}
          <div className="space-y-4">
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-safe" /> Today&apos;s Focus Checklist ({completedTodayTasks.length}/{todayTasks.length})
            </h2>

            {todayTasks.length === 0 ? (
              <div className="glass rounded-2xl p-8 text-center border border-border">
                <span className="text-xs text-muted">No subtasks scheduled for today. Complete active deadlines or add new goals.</span>
              </div>
            ) : (
              <div className="glass rounded-2xl border border-border divide-y divide-border overflow-hidden">
                {todayTasks.map((task) => (
                  <div key={task.id} className="flex items-center justify-between p-4 hover:bg-white/[0.01] transition-all duration-150">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => toggleTaskCompletion(task)}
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
                      <span className={`text-sm ${task.completed ? 'line-through text-muted' : 'text-white'}`}>{task.title}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className={`text-[10px] font-mono px-2 py-0.5 rounded uppercase border ${
                        task.priority === 'critical' ? 'bg-danger/10 text-danger border-danger/20 font-bold' :
                        task.priority === 'high' ? 'bg-warning/10 text-warning border-warning/20' :
                        'bg-surface text-muted border-border'
                      }`}>
                        {task.priority}
                      </span>
                      <span className="text-[10px] font-mono text-muted">{task.effort_hours}h</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick-Add Deadline input */}
          <div className="glass rounded-2xl p-6 border border-border space-y-4">
            <h3 className="font-bold text-white text-base">Initialize New Goal / Deadline</h3>
            <form onSubmit={handleQuickAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-end">
              <div className="sm:col-span-5 space-y-1.5">
                <label className="text-xs font-mono text-muted uppercase">Goal or Deadline Title</label>
                <input 
                  type="text" 
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="e.g. DBMS Final Exam Study"
                  required
                  className="w-full bg-surface border border-border hover:border-neutral-700 focus:border-accent focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white placeholder-muted font-sans"
                />
              </div>

              <div className="sm:col-span-3 space-y-1.5">
                <label className="text-xs font-mono text-muted uppercase">Target Due Date</label>
                <input 
                  type="date" 
                  value={newDueDate}
                  onChange={(e) => setNewDueDate(e.target.value)}
                  required
                  className="w-full bg-surface border border-border hover:border-neutral-700 focus:border-accent focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white font-sans"
                />
              </div>

              <div className="sm:col-span-2 space-y-1.5">
                <label className="text-xs font-mono text-muted uppercase">Category</label>
                <select 
                  value={newCategory}
                  onChange={(e) => setNewCategory(e.target.value as 'exam' | 'project' | 'interview' | 'assignment' | 'work')}
                  className="w-full bg-surface border border-border hover:border-neutral-700 focus:border-accent focus:outline-none rounded-lg px-3 py-2.5 text-sm text-white font-sans"
                >
                  <option value="project">Project</option>
                  <option value="exam">Exam</option>
                  <option value="interview">Interview</option>
                  <option value="assignment">Homework</option>
                  <option value="work">Work Task</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <button
                  type="submit"
                  disabled={isAdding}
                  className="w-full py-2.5 rounded-lg bg-accent text-white hover:bg-accent-hover font-semibold disabled:opacity-50 transition-all duration-200 flex items-center justify-center gap-1.5 shadow-lg shadow-accent/20 cursor-pointer text-sm"
                >
                  {isAdding ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <>
                      <Plus className="h-4 w-4" /> Add Goal
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

        </div>

        {/* Right Column: Daily Coach Panel (4 cols) */}
        <div className="lg:col-span-4 space-y-8">
          
          {/* Daily Coach Panel */}
          <div className="glass rounded-2xl border border-border p-6 space-y-6 relative overflow-hidden">
            {/* Top Coach Header */}
            <div className="flex justify-between items-center border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <Bot className="h-5 w-5 text-accent" />
                <h3 className="font-bold text-white text-base">Daily Coach Agent</h3>
              </div>
              <span className="text-[10px] font-mono text-muted uppercase">TODAY&apos;S SCHEDULE</span>
            </div>

            {loadingCoach ? (
              <div className="py-12 text-center space-y-3">
                <Loader2 className="h-6 w-6 text-accent animate-spin mx-auto" />
                <p className="text-xs text-muted font-mono">Tuning hourly plan blocks...</p>
              </div>
            ) : todayTasks.length === 0 ? (
              <div className="py-8 text-center space-y-2">
                <Sparkles className="h-5 w-5 text-muted mx-auto" />
                <p className="text-xs text-muted leading-relaxed">No scheduled subtasks for today. Add a deadline or modify your timeline to run coach blockings.</p>
              </div>
            ) : coachPlan ? (
              <div className="space-y-6">
                {/* Advisor Message */}
                <div className="glass-accent border-l-2 border-l-accent p-3.5 rounded-xl text-left">
                  <p className="text-xs font-semibold text-accent font-mono uppercase tracking-wider flex items-center gap-1">
                    <Sparkles className="h-3 w-3" /> Focus Strategy
                  </p>
                  <p className="text-xs text-white/95 mt-1 leading-relaxed">&quot;{coachPlan.coach_summary}&quot;</p>
                </div>

                {/* Time Blocks */}
                <div className="space-y-4">
                  <h4 className="text-xs font-mono text-muted uppercase">HOURLY FOCUS BLOCKS</h4>
                  <div className="space-y-3">
                    {coachPlan.time_blocks?.map((block: CoachTimeBlock, idx: number) => (
                      <div key={idx} className="flex gap-4 items-start relative pl-4 border-l border-border/80 pb-3 last:pb-0">
                        {/* Timeline Node dot */}
                        <div className="absolute -left-1.5 top-1.5 h-3 w-3 rounded-full bg-accent border-2 border-background" />
                        <div className="space-y-1 text-left flex-1">
                          <span className="text-[10px] font-mono text-muted block">{block.time}</span>
                          <span className="text-sm font-bold text-white block">{block.task_title}</span>
                          <p className="text-xs text-muted leading-relaxed font-light">{block.focus_tip}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Coach Quote */}
                <div className="pt-4 border-t border-border text-center">
                  <p className="text-xs italic text-muted">&quot;{coachPlan.mindset_quote}&quot;</p>
                </div>
                
                {/* Energy Selection Slider/Dropdown to regenerate plan */}
                <div className="pt-2 flex items-center justify-between gap-4 border-t border-border pt-4">
                  <div className="flex flex-col text-left">
                    <span className="text-[10px] font-mono text-muted uppercase">Energy Profile</span>
                    <select
                      value={energyPreference}
                      onChange={(e) => setEnergyPreference(e.target.value)}
                      className="bg-surface text-xs text-white border border-border rounded mt-1 px-2 py-1 focus:outline-none"
                    >
                      <option value="high">High Energy (Hardest first)</option>
                      <option value="medium">Balanced</option>
                      <option value="low">Low Energy (Build momentum)</option>
                    </select>
                  </div>
                  <button
                    onClick={() => fetchTodayCoachPlan(todayTasks, true)}
                    className="px-3 py-1.5 rounded bg-accent/10 border border-accent/20 hover:bg-accent text-accent hover:text-white font-mono text-[10px] uppercase font-bold tracking-wider transition-all duration-200 cursor-pointer mt-3"
                  >
                    Regen
                  </button>
                </div>

              </div>
            ) : (
              <div className="py-6 text-center">
                <button
                  onClick={() => fetchTodayCoachPlan(todayTasks, true)}
                  className="px-4 py-2 bg-accent text-white font-semibold rounded-lg hover:bg-accent-hover transition-all text-xs cursor-pointer"
                >
                  Generate Focus Plan
                </button>
              </div>
            )}
          </div>
          
        </div>

      </div>
    </div>
  );
}
