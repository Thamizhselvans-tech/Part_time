import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDazIs98OKd2KJG6MdsSvUIxnY0qEDCFmg',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'partime-3d639.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'partime-3d639',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'partime-3d639.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '687277268437',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:687277268437:web:75c7b7a69769b69c2ab15c',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID || 'G-PVBZ19F7DL',
};

export const firebaseApp = initializeApp(firebaseConfig);
export const firebaseAuth = getAuth(firebaseApp);
export const firestoreDb = getFirestore(firebaseApp);
