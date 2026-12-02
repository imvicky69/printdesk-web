import { getApp, getApps, initializeApp } from "firebase/app"
import { GoogleAuthProvider, getAuth } from "firebase/auth"

const firebaseConfig = {
  apiKey:
    import.meta.env.VITE_FIREBASE_API_KEY ||
    "AIzaSyCSrqlszJ0OMXv9_DNJVkxlPts1oyRSl9U",
  authDomain:
    import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ||
    "xweet-in.firebaseapp.com",
  projectId:
    import.meta.env.VITE_FIREBASE_PROJECT_ID ||
    "xweet-in",
  storageBucket:
    import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ||
    "xweet-in.firebasestorage.app",
  messagingSenderId:
    import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ||
    "832036354347",
  appId:
    import.meta.env.VITE_FIREBASE_APP_ID ||
    "1:835549305136:web:5812ac144b557fbe0bd0f5",
}

export const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig)
export const auth = getAuth(app)
export const googleProvider = new GoogleAuthProvider()

googleProvider.setCustomParameters({
  prompt: "select_account",
})
