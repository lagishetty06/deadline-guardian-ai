import { 
  signInWithPopup, 
  signOut, 
  GoogleAuthProvider, 
  User 
} from 'firebase/auth';
import { auth, googleProvider } from './config';

export const signInWithGoogle = async (): Promise<User> => {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    const token = credential?.accessToken;

    if (token) {
      const expires = new Date(Date.now() + 7 * 864e5).toUTCString();
      document.cookie = `google_calendar_token=${encodeURIComponent(token)}; expires=${expires}; path=/; SameSite=Lax`;
    }
    
    const uid = result.user.uid;
    const expires = new Date(Date.now() + 7 * 864e5).toUTCString();
    document.cookie = `session=${encodeURIComponent(uid)}; expires=${expires}; path=/; SameSite=Lax`;
    
    return result.user;
  } catch (error) {
    console.error('Google Sign In Error:', error);
    throw error;
  }
};

export const logoutUser = async (): Promise<void> => {
  try {
    await signOut(auth);
    document.cookie = 'session=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax';
    document.cookie = 'google_calendar_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/; SameSite=Lax';
  } catch (error) {
    console.error('Sign Out Error:', error);
    throw error;
  }
};
