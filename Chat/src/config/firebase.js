import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';
import { getMessaging } from 'firebase/messaging';

export const firebaseConfig = {
  apiKey: "AIzaSyAOKYKj2q9H2V8wtEXcEixlMRT5YJSCYn4",
  authDomain: "ecommerce-a886e.firebaseapp.com",
  projectId: "ecommerce-a886e",
  storageBucket: "ecommerce-a886e.appspot.com",
  messagingSenderId: "390387886796",
  appId: "1:390387886796:web:84b539f6d095557a43b069",
  measurementId: "G-H3LC676H47"
};


const app = initializeApp(firebaseConfig);


export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const messaging = getMessaging(app);

export default app; 