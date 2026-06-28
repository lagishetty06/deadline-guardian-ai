'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged, 
  User, 
  GoogleAuthProvider 
} from 'firebase/auth';
import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { auth, googleProvider, db, hasValidEnv } from './config';

interface AuthContextType {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signInWithGoogle: async () => {},
  logout: async () => {},
});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  // Helper to set cookie
  const setCookie = (name: string, value: string, days = 7) => {
    const expires = new Date(Date.now() + days * 864e5).toUTCString();
    document.cookie = `${name}=${encodeURIComponent(value)}; expires=${expires}; path=/; SameSite=Lax`;
  };

  // Helper to delete cookie
  const deleteCookie = (name: string) => {
    document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax`;
  };

  useEffect(() => {
    if (!hasValidEnv) {
      // Load mock session from cookies/localStorage if available
      const getCookie = (name: string) => {
        if (typeof document === 'undefined') return null;
        const value = `; ${document.cookie}`;
        const parts = value.split(`; ${name}=`);
        if (parts.length === 2) return decodeURIComponent(parts.pop()!.split(';').shift()!);
        return null;
      };
      const session = getCookie('session');
      const timer = setTimeout(() => {
        if (session) {
          setUser({
            uid: 'mock-user-uid',
            displayName: 'Guardian User (Demo)',
            email: 'demo@deadlineguardian.ai',
            photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=guardian',
          } as unknown as User);
        } else {
          setUser(null);
        }
        setLoading(false);
      }, 0);
      return () => clearTimeout(timer);
    }

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        setCookie('session', firebaseUser.uid);
      } else {
        deleteCookie('session');
        deleteCookie('google_calendar_token');
      }
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  const signInWithGoogle = async () => {
    try {
      setLoading(true);
      if (!hasValidEnv) {
        const mockUser = {
          uid: 'mock-user-uid',
          displayName: 'Guardian User (Demo)',
          email: 'demo@deadlineguardian.ai',
          photoURL: 'https://api.dicebear.com/7.x/bottts/svg?seed=guardian',
        } as unknown as User;
        setUser(mockUser);
        setCookie('session', mockUser.uid);
        setCookie('google_calendar_token', 'mock-google-calendar-token');
        return;
      }

      const result = await signInWithPopup(auth, googleProvider);
      const credential = GoogleAuthProvider.credentialFromResult(result);
      const token = credential?.accessToken;

      if (token) {
        // Save the Google Access Token in a cookie so API routes can access it
        setCookie('google_calendar_token', token);
      }

      if (result.user) {
        // Create user document in firestore if it doesn't exist
        const userRef = doc(db, 'users', result.user.uid);
        const userSnap = await getDoc(userRef);

        if (!userSnap.exists()) {
          await setDoc(userRef, {
            name: result.user.displayName || 'Guardian User',
            email: result.user.email || '',
            avatar_url: result.user.photoURL || '',
            productivity_score: 100,
            streak_days: 0,
            timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
            hours_per_day: 6,
            created_at: serverTimestamp(),
          });
        }
      }
    } catch (error) {
      console.error('Error signing in with Google:', error);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const logout = async () => {
    try {
      setLoading(true);
      if (!hasValidEnv) {
        deleteCookie('session');
        deleteCookie('google_calendar_token');
        setUser(null);
        return;
      }
      await signOut(auth);
      deleteCookie('session');
      deleteCookie('google_calendar_token');
      setUser(null);
    } catch (error) {
      console.error('Error signing out:', error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
