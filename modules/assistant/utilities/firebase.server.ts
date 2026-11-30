import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

/** Optional local credentials; App Hosting supplies application-default credentials. */
const firebaseConfig = process.env.FIREBASE_CREDENTIALS
  ? JSON.parse(Buffer.from(process.env.FIREBASE_CREDENTIALS, 'base64').toString('utf-8'))
  : null;

/** Gets the Firebase app instance. */
const app = () =>
  getApps()[0] ??
  initializeApp({
    ...(firebaseConfig ? { credential: cert(firebaseConfig) } : {}),
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
  });

/** Initializes Firebase Firestore instance and returns it. */
export const firestore = () => getFirestore(app());
