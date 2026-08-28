
import { initializeApp } from "firebase/app";
import {getAuth, GoogleAuthProvider} from "firebase/auth"
const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_APIKEY,
  authDomain: "fresherai-6a187.firebaseapp.com",
  projectId: "fresherai-6a187",
  storageBucket: "fresherai-6a187.firebasestorage.app",
  messagingSenderId: "1060325548349",
  appId: "1:1060325548349:web:e5b635881155491c56e554"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);

const auth = getAuth(app)

const provider = new GoogleAuthProvider()

export { auth , provider}