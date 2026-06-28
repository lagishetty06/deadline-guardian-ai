'use client';

import React, { useEffect, useState } from 'react';
import { collection, query, where, onSnapshot } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/lib/firebase/authContext';
import { Subtask } from '@/types';
import { 
  Calendar as CalendarIcon, 
  ChevronLeft, 
  ChevronRight, 
  ExternalLink, 
  Bot, 
  Loader2,
  CheckCircle2
} from 'lucide-react';
import { 
  format, 
  startOfMonth, 
  endOfMonth, 
  eachDayOfInterval, 
  isSameDay, 
  addMonths, 
  subMonths, 
  parseISO 
} from 'date-fns';

export default function CalendarPage() {
  const { user } = useAuth();
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [currentMonth, setCurrentMonth] = useState<Date>(new Date());
  const [loading, setLoading] = useState(true);

  // Sync calendar events from Firestore
  useEffect(() => {
    if (!user) return;

    const q = query(
      collection(db, 'subtasks'), 
      where('uid', '==', user.uid),
      where('action', '!=', 'drop')
    );
    const unsub = onSnapshot(q, (snap) => {
      const items = snap.docs.map(doc => ({ id: doc.id, ...doc.data() }) as Subtask);
      setSubtasks(items);
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  const handlePrevMonth = () => setCurrentMonth(subMonths(currentMonth, 1));
  const handleNextMonth = () => setCurrentMonth(addMonths(currentMonth, 1));

  // Calendar dates generation
  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const daysInMonth = eachDayOfInterval({ start: monthStart, end: monthEnd });

  // Get leading empty days (pad first week of month)
  const startDayOfWeek = monthStart.getDay(); // 0 is Sunday, 1 is Monday, etc.
  const emptyDaysPrefix = Array.from({ length: startDayOfWeek });

  const getPriorityColor = (priority: string) => {
    switch (priority) {
      case 'critical': return 'bg-danger/10 text-danger border border-danger/25 font-bold';
      case 'high': return 'bg-warning/10 text-warning border border-warning/20';
      case 'medium': return 'bg-accent/10 text-accent border border-accent/20';
      default: return 'bg-neutral-800 text-muted border border-border';
    }
  };

  return (
    <div className="space-y-8 flex-1 flex flex-col pb-10 text-left">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
            <CalendarIcon className="h-6 w-6 text-accent" /> Calendar Sync
          </h1>
          <p className="text-xs text-muted">
            Inspect all auto-created subtasks mapped visually across your schedule.
          </p>
        </div>
        
        <a 
          href="https://calendar.google.com" 
          target="_blank" 
          rel="noopener noreferrer"
          className="px-4 py-2 rounded-lg bg-surface border border-border hover:border-accent hover:text-accent font-semibold text-xs transition-all flex items-center gap-1.5 cursor-pointer"
        >
          Open Google Calendar <ExternalLink className="h-3.5 w-3.5" />
        </a>
      </div>

      {loading ? (
        <div className="flex-1 flex flex-col items-center justify-center py-24">
          <Loader2 className="h-8 w-8 text-accent animate-spin" />
          <p className="mt-4 text-xs font-mono text-muted">Loading calendar schedule...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Calendar Monthly Matrix (8 cols) */}
          <div className="lg:col-span-8 space-y-4">
            
            {/* Nav Controls */}
            <div className="flex justify-between items-center bg-surface p-4 rounded-2xl border border-border">
              <span className="font-sans font-bold text-white text-base">
                {format(currentMonth, 'MMMM yyyy')}
              </span>
              <div className="flex items-center gap-2">
                <button 
                  onClick={handlePrevMonth}
                  className="p-2 rounded-lg bg-neutral-900 border border-border hover:text-accent hover:border-accent transition-all cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button 
                  onClick={handleNextMonth}
                  className="p-2 rounded-lg bg-neutral-900 border border-border hover:text-accent hover:border-accent transition-all cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* Grid Matrix */}
            <div className="glass rounded-2xl border border-border overflow-hidden p-4">
              <div className="grid grid-cols-7 gap-2 text-center text-xs font-mono text-muted uppercase font-bold border-b border-border pb-3 mb-2">
                <span>Sun</span>
                <span>Mon</span>
                <span>Tue</span>
                <span>Wed</span>
                <span>Thu</span>
                <span>Fri</span>
                <span>Sat</span>
              </div>

              <div className="grid grid-cols-7 gap-2 auto-rows-[100px]">
                {/* Prefix padding */}
                {emptyDaysPrefix.map((_, i) => (
                  <div key={`empty-${i}`} className="bg-neutral-900/10 border border-transparent rounded-xl" />
                ))}

                {/* Days */}
                {daysInMonth.map((day) => {
                  // Get tasks for this day
                  const tasksForDay = subtasks.filter(task => {
                    if (!task.scheduled_date) return false;
                    const taskDate = parseISO(task.scheduled_date);
                    return isSameDay(taskDate, day);
                  });

                  return (
                    <div 
                      key={day.toString()} 
                      className={`p-2 bg-surface/40 hover:bg-surface border border-border/80 rounded-xl flex flex-col justify-between overflow-hidden transition-all duration-150 ${
                        isSameDay(day, new Date()) ? 'border-accent shadow-md shadow-accent/5' : ''
                      }`}
                    >
                      <span className={`text-[10px] font-mono font-bold ${
                        isSameDay(day, new Date()) ? 'text-accent' : 'text-muted'
                      }`}>
                        {format(day, 'd')}
                      </span>
                      <div className="flex-1 flex flex-col gap-1 overflow-y-auto no-scrollbar mt-1">
                        {tasksForDay.map((task) => (
                          <div 
                            key={task.id} 
                            className={`px-1.5 py-0.5 rounded text-[8px] truncate font-sans border-l-2 ${
                              task.completed 
                                ? 'bg-neutral-900/60 text-muted line-through border-l-neutral-600' 
                                : `border-l-accent ${getPriorityColor(task.priority)}`
                            }`}
                            title={task.title}
                          >
                            {task.title}
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

          </div>

          {/* Sync Task Side Panel (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="glass rounded-2xl border border-border p-6 space-y-4">
              <div className="flex items-center gap-2 border-b border-border pb-3">
                <Bot className="h-5 w-5 text-accent" />
                <h3 className="font-bold text-white text-sm">Google Calendar Status</h3>
              </div>

              <div className="space-y-4 text-sm">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Status:</span>
                  <span className="text-safe font-mono font-bold flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" /> CONNECTED
                  </span>
                </div>
                
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted">Total Synced Tasks:</span>
                  <span className="text-white font-mono font-bold">
                    {subtasks.filter(t => t.calendar_event_id).length} / {subtasks.length}
                  </span>
                </div>

                <div className="text-xs text-muted leading-relaxed font-light bg-surface p-3 rounded-lg border border-border">
                  Every subtask compiled in the AI Workspace is automatically pushed to your primary Google Calendar. Modifying schedule dates in the Recovery agent updates these events in real-time.
                </div>
              </div>
            </div>
          </div>

        </div>
      )}
    </div>
  );
}
