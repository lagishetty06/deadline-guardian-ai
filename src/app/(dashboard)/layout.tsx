'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/firebase/authContext';
import { 
  Bot, 
  LayoutDashboard, 
  Compass, 
  Calendar as CalendarIcon, 
  BarChart2, 
  Settings as SettingsIcon,
  LogOut,
  Menu,
  X,
  Loader2
} from 'lucide-react';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (loading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center bg-background min-h-screen">
        <Loader2 className="h-8 w-8 text-accent animate-spin" />
        <p className="mt-4 text-muted text-sm font-mono">Securing environment...</p>
      </div>
    );
  }

  if (!user) return null;

  const navItems = [
    { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { name: 'AI Workspace', href: '/workspace', icon: Compass },
    { name: 'Calendar Sync', href: '/calendar', icon: CalendarIcon },
    { name: 'Analytics', href: '/analytics', icon: BarChart2 },
    { name: 'Settings', href: '/settings', icon: SettingsIcon },
  ];

  const handleLogout = async () => {
    if (confirm('Are you sure you want to sign out?')) {
      await logout();
    }
  };

  return (
    <div className="flex-1 flex bg-background min-h-screen relative text-foreground">
      {/* Mobile Header */}
      <header className="md:hidden glass fixed top-0 left-0 right-0 z-40 px-6 py-4 flex items-center justify-between border-b border-border">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 bg-accent rounded-lg flex items-center justify-center">
            <Bot className="h-4 w-4 text-white" />
          </div>
          <span className="font-mono text-sm font-bold tracking-tight text-white">
            DEADLINE<span className="text-accent">.G</span>
          </span>
        </div>
        <button 
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="text-white hover:text-accent p-1 cursor-pointer"
        >
          {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </header>

      {/* Left Sidebar (Desktop) */}
      <aside className="hidden md:flex flex-col w-64 border-r border-border bg-surface shrink-0 p-6 justify-between fixed h-screen">
        <div className="space-y-8">
          <div className="flex items-center gap-2">
            <div className="h-8 w-8 bg-accent rounded-lg flex items-center justify-center">
              <Bot className="h-4 w-4 text-white" />
            </div>
            <span className="font-mono text-sm font-bold tracking-tight text-white">
              DEADLINE<span className="text-accent">.GUARDIAN</span>
            </span>
          </div>

          <nav className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                    isActive 
                      ? 'bg-accent text-white shadow-lg shadow-accent/15' 
                      : 'text-muted hover:text-white hover:bg-white/[0.02]'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {item.name}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-border pt-6 space-y-4">
          <div className="flex items-center gap-3">
            {user.photoURL ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img 
                src={user.photoURL} 
                alt={user.displayName || 'User'} 
                className="h-10 w-10 rounded-full border border-border"
              />
            ) : (
              <div className="h-10 w-10 rounded-full bg-accent flex items-center justify-center font-bold text-white">
                {user.displayName?.[0] || 'U'}
              </div>
            )}
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-white truncate">{user.displayName}</p>
              <p className="text-xs text-muted truncate">{user.email}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-danger/80 hover:text-danger hover:bg-danger/5 transition-all duration-200 cursor-pointer"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Drawer Navigation */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 z-45 bg-background/90 backdrop-blur-sm animate-fade-in">
          <nav className="flex flex-col h-full pt-28 pb-8 px-6 justify-between">
            <div className="space-y-2">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileMenuOpen(false)}
                    className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive 
                        ? 'bg-accent text-white shadow-lg shadow-accent/15' 
                        : 'text-muted hover:text-white hover:bg-white/[0.02]'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.name}
                  </Link>
                );
              })}
            </div>

            <div className="border-t border-border pt-6 space-y-4">
              <div className="flex items-center gap-3">
                {user.photoURL && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img 
                    src={user.photoURL} 
                    alt={user.displayName || 'User'} 
                    className="h-10 w-10 rounded-full border border-border"
                  />
                )}
                <div>
                  <p className="text-sm font-semibold text-white">{user.displayName}</p>
                  <p className="text-xs text-muted">{user.email}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  setMobileMenuOpen(false);
                  handleLogout();
                }}
                className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-danger/80 hover:text-danger hover:bg-danger/5 transition-all duration-200 cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </div>
          </nav>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 md:pl-64 min-h-screen flex flex-col pt-20 md:pt-0">
        <main className="flex-1 p-6 md:p-8 flex flex-col">
          {children}
        </main>
      </div>
    </div>
  );
}
