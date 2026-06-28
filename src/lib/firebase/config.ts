import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, Auth } from 'firebase/auth';
import { 
  getFirestore, 
  initializeFirestore, 
  persistentLocalCache, 
  persistentMultipleTabManager,
  disableNetwork,
  Firestore
} from 'firebase/firestore';

const hasValidEnv = !!(
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
  process.env.NEXT_PUBLIC_FIREBASE_API_KEY !== 'mock-api-key-for-build' &&
  !process.env.NEXT_PUBLIC_FIREBASE_API_KEY.includes('mock')
);

const firebaseConfig = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || 'AIzaSyMockApiKeyForNextJSBuildPrerendering',
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || 'mock-auth-domain.firebaseapp.com',
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || 'mock-project-id',
  storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET || 'mock-project-id.appspot.com',
  messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID || '1234567890',
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || '1:1234567890:web:1234567890',
};

// Initialize Firebase App
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize Auth conditionally
const auth = hasValidEnv ? getAuth(app) : ({ currentUser: null } as unknown as Auth);
const googleProvider = hasValidEnv ? new GoogleAuthProvider() : ({} as unknown as GoogleAuthProvider);

if (hasValidEnv && googleProvider.addScope) {
  googleProvider.addScope('https://www.googleapis.com/auth/calendar');
}

// Initialize Firestore with persistent caching
let db: Firestore;
try {
  if (typeof window !== 'undefined') {
    db = initializeFirestore(app, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } else {
    db = getFirestore(app);
  }
} catch {
  // Fallback if initializeFirestore fails (e.g. during hot-reloads)
  db = getFirestore(app);
}

// If environment is missing Firebase config, disable network to turn it into a purely local persistent DB
if (typeof window !== 'undefined' && !hasValidEnv) {
  disableNetwork(db).catch((err) => {
    console.warn('Failed to disable network for offline mode:', err);
  });
}

if (typeof window !== 'undefined') {
  (window as any).db = db;
  (window as any).auth = auth;
}

export { app, auth, db, googleProvider, hasValidEnv };
