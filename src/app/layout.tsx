import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '@/lib/firebase/authContext';

export const metadata: Metadata = {
  title: 'Deadline Guardian AI — Autonomous Execution Coach',
  description: 'An autonomous multi-agent AI scheduling and execution coach that plans subtasks, predicts deadline risk, and auto-schedules to Google Calendar.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full scroll-smooth" suppressHydrationWarning>
      <body className="min-h-full bg-background text-foreground antialiased flex flex-col font-sans">
        <AuthProvider>
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}

