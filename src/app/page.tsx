'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/firebase/authContext';
import { 
  ArrowRight, 
  Bot, 
  Calendar, 
  Zap, 
  AlertTriangle, 
  Shield, 
  Sparkles, 
  Clock, 
  Mail, 
  BookOpen 
} from 'lucide-react';

export default function LandingPage() {
  const { user, signInWithGoogle } = useAuth();
  
  // Interactive Demo Widget States
  const [progress, setProgress] = useState(25);
  const [daysLeft, setDaysLeft] = useState(3);
  const [hoursPerDay, setHoursPerDay] = useState(4);

  // Recalculate mock risk score for demo widget
  // A simple math model for demo purposes:
  // Required hours = (100 - progress)% * total_estimated_hours (e.g. 20 hours)
  const totalEstHours = 24;
  const remainingHours = ((100 - progress) / 100) * totalEstHours;
  const availableHours = daysLeft * hoursPerDay;
  
  let riskScore = Math.round((remainingHours / (availableHours || 1)) * 50);
  // Add penalty for low days left
  if (daysLeft <= 2) riskScore += 20;
  if (progress < 10) riskScore += 10;
  
  riskScore = Math.min(100, Math.max(0, riskScore));

  const riskLevel = riskScore < 30 
    ? 'safe' 
    : riskScore < 60 
      ? 'caution' 
      : riskScore < 85 
        ? 'danger' 
        : 'critical';

  const getRiskColor = (level: 'safe' | 'caution' | 'danger' | 'critical') => {
    switch (level) {
      case 'safe': return 'text-safe border-safe/20 bg-safe/5';
      case 'caution': return 'text-warning border-warning/20 bg-warning/5';
      case 'danger': return 'text-danger border-danger/20 bg-danger/5';
      case 'critical': return 'text-danger border-danger/30 bg-danger/10 animate-pulse';
    }
  };

  const getRiskRecommendation = (score: number) => {
    if (score < 30) return 'Project is on track. Maintain current pace.';
    if (score < 60) return 'Slight risk. Priority Agent recommends frontloading building tasks.';
    if (score < 85) return 'Recovery Agent activated. Re-plan suggested to drop admin subtasks.';
    return 'CRITICAL. Negotiation Agent triggered. Extension email drafted for supervisor.';
  };

  return (
    <div className="flex-1 flex flex-col bg-background text-foreground overflow-x-hidden">
      {/* Navigation */}
      <header className="glass fixed top-0 left-0 right-0 z-50 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="h-9 w-9 bg-accent rounded-lg flex items-center justify-center shadow-lg shadow-accent/25">
            <Bot className="h-5 w-5 text-white" />
          </div>
          <span className="font-mono text-lg font-bold tracking-tight text-white">
            DEADLINE<span className="text-accent">.GUARDIAN</span>
          </span>
        </div>
        <nav className="flex items-center gap-6">
          {user ? (
            <Link 
              href="/dashboard"
              className="px-5 py-2 rounded-lg bg-accent text-white font-medium hover:bg-accent-hover transition-all duration-200 flex items-center gap-1.5 shadow-lg shadow-accent/25"
            >
              Dashboard <ArrowRight className="h-4 w-4" />
            </Link>
          ) : (
            <button 
              onClick={signInWithGoogle}
              className="px-5 py-2 rounded-lg bg-accent text-white font-medium hover:bg-accent-hover transition-all duration-200 flex items-center gap-1.5 shadow-lg shadow-accent/25"
            >
              Get Started <ArrowRight className="h-4 w-4" />
            </button>
          )}
        </nav>
      </header>

      {/* Hero Section */}
      <main className="flex-1 pt-32 pb-20 px-6 flex flex-col items-center">
        {/* Glow Effects */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[500px] bg-accent/10 rounded-full blur-[120px] pointer-events-none -z-10" />
        <div className="absolute top-1/2 left-1/4 -translate-y-1/2 w-[300px] h-[300px] bg-danger/5 rounded-full blur-[100px] pointer-events-none -z-10" />

        <div className="max-w-4xl text-center space-y-6">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-accent/20 bg-accent/5 text-accent text-xs font-mono font-medium tracking-wide">
            <Sparkles className="h-3 w-3" /> SOLO BUILDER SHOWCASE
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight text-white leading-tight">
            Your AI doesn&apos;t just remind you. <br />
            <span className="bg-gradient-to-r from-accent to-indigo-400 bg-clip-text text-transparent">
              It executes for you.
            </span>
          </h1>
          <p className="text-muted text-lg md:text-xl max-w-2xl mx-auto font-light leading-relaxed">
            Deadline Guardian is an autonomous multi-agent execution coach. It breaks down your goals, auto-schedules events directly to Google Calendar, predicts completion risk, and takes action when you fall behind.
          </p>

          <div className="pt-4 flex flex-wrap justify-center gap-4">
            {user ? (
              <Link 
                href="/dashboard"
                className="px-8 py-3.5 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover transition-all duration-200 shadow-xl shadow-accent/20 flex items-center gap-2 group text-base"
              >
                Go to Dashboard
                <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />
              </Link>
            ) : (
              <button 
                onClick={signInWithGoogle}
                className="px-8 py-3.5 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover transition-all duration-200 shadow-xl shadow-accent/20 flex items-center gap-2 group text-base"
              >
                Start for Free with Google
                <ArrowRight className="h-5 w-5 transition-transform duration-200 group-hover:translate-x-1" />
              </button>
            )}
          </div>
        </div>

        {/* Live Demo Widget */}
        <section className="mt-20 w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-6 text-left">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              Interactive Risk Engine
            </h2>
            <p className="text-muted leading-relaxed">
              Drag the sliders to simulate a deadline. The Risk Agent works in the background to predict failure probability based on remaining workload and available daily hours.
            </p>
            <div className="space-y-4 pt-2">
              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-muted">PROJECT PROGRESS</span>
                  <span className="text-white font-bold">{progress}%</span>
                </div>
                <input 
                  type="range" 
                  min="0" 
                  max="100" 
                  value={progress}
                  onChange={(e) => setProgress(Number(e.target.value))}
                  className="w-full h-1.5 bg-surface rounded-lg appearance-none cursor-pointer accent-accent"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-muted">DAYS REMAINING</span>
                  <span className="text-white font-bold">{daysLeft} days</span>
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="10" 
                  value={daysLeft}
                  onChange={(e) => setDaysLeft(Number(e.target.value))}
                  className="w-full h-1.5 bg-surface rounded-lg appearance-none cursor-pointer accent-accent"
                />
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-mono">
                  <span className="text-muted">WORKING HOURS PER DAY</span>
                  <span className="text-white font-bold">{hoursPerDay} hours</span>
                </div>
                <input 
                  type="range" 
                  min="1" 
                  max="12" 
                  value={hoursPerDay}
                  onChange={(e) => setHoursPerDay(Number(e.target.value))}
                  className="w-full h-1.5 bg-surface rounded-lg appearance-none cursor-pointer accent-accent"
                />
              </div>
            </div>
          </div>

          {/* Risk Dashboard Preview Card */}
          <div className="lg:col-span-7 glass rounded-2xl p-6 md:p-8 space-y-6 relative overflow-hidden">
            <div className="flex justify-between items-center border-b border-border pb-4">
              <div className="flex items-center gap-2">
                <div className="h-2 w-2 rounded-full bg-accent animate-ping" />
                <span className="text-xs font-mono font-medium tracking-wider text-muted">LIVE RISK RADAR</span>
              </div>
              <div className={`px-2.5 py-0.5 rounded-full text-xs font-mono border uppercase tracking-wider ${getRiskColor(riskLevel)}`}>
                {riskLevel}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
              <div className="flex flex-col items-center justify-center space-y-2 relative">
                {/* SVG Radial Gauge */}
                <svg className="w-36 h-36 transform -rotate-90">
                  <circle 
                    cx="72" cy="72" r="60" 
                    className="stroke-border fill-none" 
                    strokeWidth="10" 
                  />
                  <circle 
                    cx="72" cy="72" r="60" 
                    className={`fill-none transition-all duration-300 ${
                      riskScore < 30 ? 'stroke-safe' : riskScore < 60 ? 'stroke-warning' : 'stroke-danger'
                    }`} 
                    strokeWidth="10" 
                    strokeDasharray={377}
                    strokeDashoffset={377 - (377 * riskScore) / 100}
                    strokeLinecap="round"
                  />
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center">
                  <span className="font-mono text-3xl font-extrabold text-white">{riskScore}%</span>
                  <span className="text-[10px] text-muted font-mono">RISK SCORE</span>
                </div>
              </div>

              <div className="space-y-4 text-left">
                <div>
                  <h4 className="text-xs font-mono text-muted uppercase">Risk Factor Analysis</h4>
                  <p className="text-white text-sm font-medium mt-1">
                    {riskScore > 60 ? 'Insufficient hours remaining to guarantee high quality output.' : 'Healthy buffer zone. Schedule is optimized.'}
                  </p>
                </div>
                <div>
                  <h4 className="text-xs font-mono text-muted uppercase">Agent Recommendation</h4>
                  <p className="text-white text-sm font-medium mt-1">
                    {getRiskRecommendation(riskScore)}
                  </p>
                </div>
              </div>
            </div>
            
            {riskScore >= 85 && (
              <div className="glass-accent rounded-xl p-4 text-left border-l-2 border-l-accent flex items-start gap-3 animate-fade-in">
                <Mail className="h-5 w-5 text-accent shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="text-xs font-mono text-accent uppercase font-bold">Autopilot Draft Ready</p>
                  <p className="text-xs text-white/90">&quot;Hi Professor, I am requesting a short extension on the submission...&quot;</p>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Agent flow diagram */}
        <section className="mt-32 max-w-5xl w-full text-center space-y-12">
          <div className="space-y-4">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              The 9-Agent Pipeline
            </h2>
            <p className="text-muted max-w-xl mx-auto">
              Our autonomous multi-agent hierarchy coordinates to design, adapt, and negotiate your workload.
            </p>
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
            {[
              { title: 'Planner Agent', icon: Bot, desc: 'Generates specific subtask lists' },
              { title: 'Priority Agent', icon: Zap, desc: 'Ranks subtasks by impact/effort' },
              { title: 'Risk Agent', icon: AlertTriangle, desc: 'Calculates real-time miss probabilities' },
              { title: 'Calendar Agent', icon: Calendar, desc: 'Schedules directly to Google Calendar' },
              { title: 'Recovery Agent', icon: Clock, desc: 'Ruthlessly defer/drop tasks when behind' },
              { title: 'Negotiation Agent', icon: Mail, desc: 'Drafts extensions & meeting cancellations' },
              { title: 'Learning Agent', icon: BookOpen, desc: 'Creates study notes & test questions' },
              { title: 'Daily Coach', icon: Sparkles, desc: 'Designs morning execution layouts' },
              { title: 'Reflection Agent', icon: Shield, desc: 'Reviews progress in the evening' },
            ].map((agent, i) => (
              <div key={i} className="glass rounded-xl p-5 text-left flex flex-col justify-between hover:border-accent/40 hover:-translate-y-1 transition-all duration-300 group">
                <div>
                  <div className="h-10 w-10 rounded-lg bg-surface flex items-center justify-center border border-border group-hover:bg-accent/10 group-hover:border-accent/25 transition-all duration-300">
                    <agent.icon className="h-5 w-5 text-muted group-hover:text-accent transition-colors duration-300" />
                  </div>
                  <h3 className="font-bold text-white text-sm mt-4 group-hover:text-accent transition-colors duration-300">
                    {agent.title}
                  </h3>
                  <p className="text-xs text-muted mt-2 font-light leading-relaxed">
                    {agent.desc}
                  </p>
                </div>
                <div className="text-[10px] font-mono text-accent/50 mt-4 group-hover:text-accent transition-colors duration-300">
                  AGENT_0{i + 1}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Security / Google integrations block */}
        <section className="mt-32 max-w-4xl w-full glass rounded-3xl p-8 md:p-12 text-center relative overflow-hidden">
          <div className="absolute -top-24 -left-24 w-48 h-48 bg-accent/10 rounded-full blur-[80px] pointer-events-none" />
          <div className="absolute -bottom-24 -right-24 w-48 h-48 bg-safe/5 rounded-full blur-[80px] pointer-events-none" />

          <div className="max-w-2xl mx-auto space-y-6">
            <h2 className="text-3xl font-extrabold text-white tracking-tight">
              Production-Grade Security
            </h2>
            <p className="text-muted leading-relaxed">
              We leverage Firebase Auth with OAuth standards, encrypt client-side secrets, and host model executions exclusively on secured GCP/Firebase servers to protect user data privacy.
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6">
              <div className="flex flex-col items-center space-y-2">
                <Shield className="h-8 w-8 text-accent" />
                <span className="font-bold text-sm text-white">OAuth Security</span>
                <span className="text-xs text-muted">Direct authentication and calendar access scopes.</span>
              </div>
              <div className="flex flex-col items-center space-y-2">
                <Bot className="h-8 w-8 text-accent" />
                <span className="font-bold text-sm text-white">Secure LLM Calls</span>
                <span className="text-xs text-muted">All Gemini queries are processed server-side.</span>
              </div>
              <div className="flex flex-col items-center space-y-2">
                <Calendar className="h-8 w-8 text-accent" />
                <span className="font-bold text-sm text-white">Real-Time Sync</span>
                <span className="text-xs text-muted">Firestore real-time sync with Google Calendar API.</span>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border py-8 text-center text-xs text-muted font-mono">
        &copy; 2026 Deadline Guardian AI. Built for Google Developers &times; Code Ninja Hackathon.
      </footer>
    </div>
  );
}
