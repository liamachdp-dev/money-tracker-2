
import { initializeApp } from 'firebase/app';
import { getAuth, signInAnonymously } from 'firebase/auth';
import {
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
} from 'firebase/firestore';

// Keep your 6 Firebase values here!
const firebaseConfig = {
  apiKey: "AIzaSyAODgEQ_mJnwPAIR1iw-sRcVFk7klGjNT4",
  authDomain: "liam-money-tracker.firebaseapp.com",
  projectId: "liam-money-tracker",
  storageBucket: "liam-money-tracker.firebasestorage.app",
  messagingSenderId: "850089954903",
  appId: "1:850089954903:web:e26c4223c069e9e65f5d12",
  measurementId: "G-0HZ7LB8S78"
};

export const ALLOWED_EMAIL = 'liam.hadap.11.2006@gmail.com';

const app = initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const USER_DOC_ID = 'liam_hadap_11_2006';

export const AUTHENTICATOR_SECRET = 'LIAM26TRACKER777';

export const db = initializeFirestore(app, {
  localCache: persistentLocalCache({
    tabManager: persistentMultipleTabManager(),
  }),
});

export async function ensureSignedIn() {
  if (auth.currentUser) return auth.currentUser;
  const cred = await signInAnonymously(auth);
  return cred.user;
}