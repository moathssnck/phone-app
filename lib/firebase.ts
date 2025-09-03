import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDz7gJ758tszs55Clkowd6otcvvMgnwDks",
  authDomain: "coffee-spark-sample-app-15440.firebaseapp.com",
  projectId: "coffee-spark-sample-app-15440",
  storageBucket: "coffee-spark-sample-app-15440.firebasestorage.app",
  messagingSenderId: "114219684455",
  appId: "1:114219684455:web:0a0533d82746acf84c7ac2",
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
