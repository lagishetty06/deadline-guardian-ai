'use client';

import React, { useEffect, useState } from 'react';
import { doc, onSnapshot, updateDoc } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';
import { useAuth } from '@/lib/firebase/authContext';
import { UserProfile } from '@/types';
import { 
  Settings as SettingsIcon, 
  Clock, 
  Globe, 
  Calendar, 
  CheckCircle,
  Loader2,
  Save
} from 'lucide-react';

export default function SettingsPage() {
  const { user } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  
  // Settings editable values
  const [hoursPerDay, setHoursPerDay] = useState(6);
  const [timezone, setTimezone] = useState('UTC');
  const [name, setName] = useState('');
  
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  useEffect(() => {
    if (!user) return;

    const unsub = onSnapshot(doc(db, 'users', user.uid), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as UserProfile;
        setProfile(data);
        setHoursPerDay(data.hours_per_day || 6);
        setTimezone(data.timezone || 'UTC');
        setName(data.name || '');
      }
      setLoading(false);
    });

    return () => unsub();
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    try {
      setSaving(true);
      setSaveSuccess(false);
      
      await updateDoc(doc(db, 'users', user.uid), {
        name,
        hours_per_day: hoursPerDay,
        timezone
      });

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 3000);
    } catch (err) {
      console.error('Failed to save settings:', err);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background min-h-screen">
        <Loader2 className="h-8 w-8 text-accent animate-spin" />
        <p className="mt-4 text-xs font-mono text-muted">Retrieving user profiles settings...</p>
      </div>
    );
  }

  return (
    <div className="space-y-8 flex-1 flex flex-col pb-10 text-left max-w-3xl">
      {/* Top Header */}
      <div className="border-b border-border pb-4">
        <h1 className="text-2xl font-extrabold text-white tracking-tight flex items-center gap-2">
          <SettingsIcon className="h-6 w-6 text-accent" /> System Preferences
        </h1>
        <p className="text-xs text-muted">
          Configure available hours, timezones, and integrations parameters.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile Card */}
        <div className="glass rounded-2xl border border-border p-6 space-y-4">
          <h3 className="font-bold text-white text-base">User Information</h3>
          <div className="space-y-4 max-w-md">
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-muted uppercase">Display Name</label>
              <input 
                type="text" 
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="w-full bg-surface border border-border hover:border-neutral-700 focus:border-accent focus:outline-none rounded-lg px-4 py-2.5 text-sm text-white font-sans"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-mono text-muted uppercase">Email Address (Read-only)</label>
              <input 
                type="email" 
                value={profile?.email || ''} 
                disabled
                className="w-full bg-neutral-900 border border-border rounded-lg px-4 py-2.5 text-sm text-muted font-sans cursor-not-allowed"
              />
            </div>
          </div>
        </div>

        {/* Schedule settings */}
        <div className="glass rounded-2xl border border-border p-6 space-y-6">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Clock className="h-5 w-5 text-accent" /> Execution Limits
          </h3>

          <div className="space-y-4">
            <div className="space-y-2">
              <div className="flex justify-between text-xs font-mono">
                <span className="text-muted">DAILY AVAILABLE STUDY/WORK HOURS</span>
                <span className="text-white font-bold">{hoursPerDay} Hours / Day</span>
              </div>
              <input 
                type="range" 
                min="1" 
                max="16" 
                value={hoursPerDay}
                onChange={(e) => setHoursPerDay(Number(e.target.value))}
                className="w-full h-1.5 bg-surface rounded-lg appearance-none cursor-pointer accent-accent"
              />
              <span className="text-[10px] text-muted block leading-relaxed font-light">
                The Priority and Coach Agents utilize this limit to calculate task rollover distributions.
              </span>
            </div>

            <div className="space-y-1.5 max-w-md pt-2">
              <label className="text-xs font-mono text-muted uppercase flex items-center gap-1">
                <Globe className="h-3.5 w-3.5" /> Target Timezone
              </label>
              <select 
                value={timezone}
                onChange={(e) => setTimezone(e.target.value)}
                className="w-full bg-surface border border-border hover:border-neutral-700 focus:border-accent focus:outline-none rounded-lg px-3 py-2.5 text-sm text-white font-sans"
              >
                <option value="UTC">UTC (Universal Coordinated Time)</option>
                <option value="America/New_York">EST (Eastern Standard Time)</option>
                <option value="America/Chicago">CST (Central Standard Time)</option>
                <option value="America/Los_Angeles">PST (Pacific Standard Time)</option>
                <option value="Europe/London">GMT (Greenwich Mean Time)</option>
                <option value="Asia/Kolkata">IST (India Standard Time)</option>
                <option value="Asia/Tokyo">JST (Japan Standard Time)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Integration Status Card */}
        <div className="glass rounded-2xl border border-border p-6 space-y-4">
          <h3 className="font-bold text-white text-base flex items-center gap-2">
            <Calendar className="h-5 w-5 text-safe" /> Google Calendar OAuth Scope
          </h3>
          <div className="flex items-center justify-between text-sm">
            <div className="space-y-0.5">
              <span className="font-bold text-white block">Connection Status</span>
              <span className="text-xs text-muted">Direct sync authorization scope.</span>
            </div>
            <span className="px-3 py-1 bg-safe/10 border border-safe/20 text-safe rounded-lg text-xs font-mono font-bold flex items-center gap-1">
              <CheckCircle className="h-4 w-4" /> ACTIVE
            </span>
          </div>
        </div>

        {/* Submit Save */}
        <div className="flex items-center gap-4">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover disabled:opacity-50 transition-all duration-200 flex items-center gap-1.5 shadow-lg shadow-accent/25 cursor-pointer text-sm"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <>
                <Save className="h-4 w-4" /> Save Preferences
              </>
            )}
          </button>
          
          {saveSuccess && (
            <span className="text-xs text-safe font-mono font-bold flex items-center gap-1 animate-fade-in">
              <CheckCircle className="h-4 w-4" /> Preferences updated successfully!
            </span>
          )}
        </div>
      </form>
    </div>
  );
}
