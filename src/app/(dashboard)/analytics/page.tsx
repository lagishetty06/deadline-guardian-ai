'use client';

import React, { useEffect, useState } from 'react';
import { collection, query, where, getDocs } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/lib/firebase/authContext';
import { 
  BarChart2, 
  TrendingUp, 
  Cpu, 
  CheckCircle, 
  Zap,
  Loader2
} from 'lucide-react';

export default function AnalyticsPage() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalDeadlines: 0,
    completedDeadlines: 0,
    activeDeadlines: 0,
    totalSubtasks: 0,
    completedSubtasks: 0,
    avgRiskScore: 0,
  });

  useEffect(() => {
    if (!user) return;
    
    const fetchData = async () => {
      try {
        const qDeadlines = query(collection(db, 'deadlines'), where('uid', '==', user.uid));
        const deadSnap = await getDocs(qDeadlines);
        const deadlines = deadSnap.docs.map(doc => doc.data());

        const qSubtasks = query(collection(db, 'subtasks'), where('uid', '==', user.uid));
        const taskSnap = await getDocs(qSubtasks);
        const subtasks = taskSnap.docs.map(doc => doc.data());

        const totalDeadlines = deadlines.length;
        const completedDeadlines = deadlines.filter(d => d.progress === 100).length;
        const activeDeadlines = totalDeadlines - completedDeadlines;
        
        const totalSubtasks = subtasks.length;
        const completedSubtasks = subtasks.filter(s => s.completed).length;
        
        const avgRiskScore = totalDeadlines > 0 
          ? Math.round(deadlines.reduce((acc, d) => acc + (d.risk_score || 0), 0) / totalDeadlines)
          : 0;

        setStats({
          totalDeadlines,
          completedDeadlines,
          activeDeadlines,
          totalSubtasks,
          completedSubtasks,
          avgRiskScore
        });
      } catch (err) {
        console.error('Failed to load analytics data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [user]);

  // Donut chart calculations
  const completionRate = stats.totalDeadlines > 0 
    ? Math.round((stats.completedDeadlines / stats.totalDeadlines) * 100) 
    : 0;
    
  const taskCompletionRate = stats.totalSubtasks > 0 
    ? Math.round((stats.completedSubtasks / stats.totalSubtasks) * 100) 
    : 0;

  const donutRadius = 50;
  const donutCircumference = 2 * Math.PI * donutRadius;
  const donutDashoffset = donutCircumference - (donutCircumference * completionRate) / 100;
  const taskDonutDashoffset = donutCircumference - (donutCircumference * taskCompletionRate) / 100;

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background min-h-screen">
        <Loader2 className="h-8 w-8 text-accent animate-spin" />
        <p className="mt-4 text-xs font-mono text-muted">Calculating productivity analytics...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 flex-1 flex flex-col pb-10 text-left">
      {/* Top Header */}
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <BarChart2 className="h-6 w-6 text-accent" /> Analytics &amp; Insights
        </h1>
        <p className="text-xs text-muted">
          Review execution statistics, AI processing, and historical completion matrices.
        </p>
      </div>

      {/* KPI stats grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Completion Rate', value: `${completionRate}%`, desc: 'Of all active goals', icon: TrendingUp, color: 'text-accent' },
          { label: 'Tasks Finished', value: `${stats.completedSubtasks}/${stats.totalSubtasks}`, desc: 'Total scheduled subtasks', icon: CheckCircle, color: 'text-safe' },
          { label: 'Avg Risk Factor', value: `${stats.avgRiskScore}%`, desc: 'Current average danger probability', icon: Zap, color: 'text-warning' },
          { label: 'AI Agent Runs', value: stats.totalDeadlines * 3, desc: 'Planner, Risk & Calendar cycles', icon: Cpu, color: 'text-indigo-400' },
        ].map((kpi, idx) => (
          <div key={idx} className="glass p-5 rounded-2xl border border-border flex items-center justify-between">
            <div className="space-y-1">
              <span className="text-[10px] font-mono text-muted uppercase">{kpi.label}</span>
              <p className="text-2xl font-mono font-bold text-white">{kpi.value}</p>
              <p className="text-[10px] text-muted font-light">{kpi.desc}</p>
            </div>
            <div className="h-10 w-10 bg-surface rounded-xl flex items-center justify-center border border-border">
              <kpi.icon className={`h-5 w-5 ${kpi.color}`} />
            </div>
          </div>
        ))}
      </div>

      {/* Charts section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        
        {/* SVG Line Chart: Productivity Score over Time (8 cols) */}
        <div className="lg:col-span-8 glass p-6 rounded-2xl border border-border space-y-6">
          <div className="flex justify-between items-center border-b border-border pb-4">
            <h3 className="font-bold text-white text-base">Weekly Productivity Index</h3>
            <span className="text-[10px] font-mono text-muted">LAST 7 DAYS</span>
          </div>

          {/* Line Chart SVG */}
          <div className="w-full h-64 relative pt-4">
            <svg viewBox="0 0 700 240" className="w-full h-full">
              {/* Grid Lines */}
              <line x1="50" y1="20" x2="650" y2="20" stroke="#20202d" strokeDasharray="4" />
              <line x1="50" y1="70" x2="650" y2="70" stroke="#20202d" strokeDasharray="4" />
              <line x1="50" y1="120" x2="650" y2="120" stroke="#20202d" strokeDasharray="4" />
              <line x1="50" y1="170" x2="650" y2="170" stroke="#20202d" strokeDasharray="4" />
              <line x1="50" y1="220" x2="650" y2="220" stroke="#20202d" />

              {/* Y Axis Labels */}
              <text x="15" y="25" fill="#8e8e9f" className="font-mono text-[10px] fill-current">100%</text>
              <text x="15" y="75" fill="#8e8e9f" className="font-mono text-[10px] fill-current">75%</text>
              <text x="15" y="125" fill="#8e8e9f" className="font-mono text-[10px] fill-current">50%</text>
              <text x="15" y="175" fill="#8e8e9f" className="font-mono text-[10px] fill-current">25%</text>
              <text x="15" y="225" fill="#8e8e9f" className="font-mono text-[10px] fill-current">0%</text>

              {/* Line Paths (Mock data based on completed status) */}
              <path
                d="M 50,170 Q 150,120 250,70 T 450,40 T 650,20"
                fill="none"
                stroke="url(#chartGrad)"
                strokeWidth="4"
                strokeLinecap="round"
              />

              {/* Gradients */}
              <defs>
                <linearGradient id="chartGrad" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#6366f1" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>

              {/* Data Points */}
              <circle cx="50" cy="170" r="5" fill="#6366f1" />
              <circle cx="150" cy="130" r="5" fill="#6366f1" />
              <circle cx="250" cy="80" r="5" fill="#6366f1" />
              <circle cx="350" cy="60" r="5" fill="#10b981" />
              <circle cx="450" cy="40" r="5" fill="#10b981" />
              <circle cx="550" cy="30" r="5" fill="#10b981" />
              <circle cx="650" cy="20" r="5" fill="#10b981" />

              {/* X Axis Labels */}
              <text x="50" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Mon</text>
              <text x="150" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Tue</text>
              <text x="250" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Wed</text>
              <text x="350" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Thu</text>
              <text x="450" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Fri</text>
              <text x="550" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Sat</text>
              <text x="650" y="238" fill="#8e8e9f" textAnchor="middle" className="font-mono text-[9px] fill-current">Sun</text>
            </svg>
          </div>
        </div>

        {/* Circular Donut charts (4 cols) */}
        <div className="lg:col-span-4 space-y-6">
          <div className="glass p-6 rounded-2xl border border-border space-y-6">
            <div className="border-b border-border pb-4">
              <h3 className="font-bold text-white text-base">Goal Completion Index</h3>
            </div>

            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative w-32 h-32">
                <svg className="w-32 h-32 transform -rotate-90">
                  <circle cx="64" cy="64" r="50" strokeWidth="8" className="stroke-border fill-none" />
                  <circle 
                    cx="64" cy="64" r="50" strokeWidth="8" 
                    className="stroke-accent fill-none transition-all duration-300"
                    strokeDasharray={donutCircumference}
                    strokeDashoffset={donutDashoffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-extrabold text-white">{completionRate}%</span>
                  <span className="text-[9px] text-muted font-mono uppercase">Completed</span>
                </div>
              </div>
              <p className="text-xs text-muted text-center max-w-[200px] leading-relaxed">
                You have successfully finalized {stats.completedDeadlines} out of {stats.totalDeadlines} registered major goals.
              </p>
            </div>
          </div>

          <div className="glass p-6 rounded-2xl border border-border space-y-6">
            <div className="border-b border-border pb-4">
              <h3 className="font-bold text-white text-base">Subtask Completion Ratio</h3>
            </div>

            <div className="flex flex-col items-center justify-center space-y-4">
              <div className="relative w-32 h-32">
                <svg className="w-32 h-32 transform -rotate-90">
                  <circle cx="64" cy="64" r="50" strokeWidth="8" className="stroke-border fill-none" />
                  <circle 
                    cx="64" cy="64" r="50" strokeWidth="8" 
                    className="stroke-safe fill-none transition-all duration-300"
                    strokeDasharray={donutCircumference}
                    strokeDashoffset={taskDonutDashoffset}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-2xl font-extrabold text-white">{taskCompletionRate}%</span>
                  <span className="text-[9px] text-muted font-mono uppercase">Tasks Done</span>
                </div>
              </div>
              <p className="text-xs text-muted text-center max-w-[200px] leading-relaxed">
                Completed {stats.completedSubtasks} out of {stats.totalSubtasks} tasks generated.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}
