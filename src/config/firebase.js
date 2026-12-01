import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Proyecto Firebase: biblioteca-digital-alex (creado el 30-11-2026).
// La apiKey web es pública por diseño: la seguridad real está en firestore.rules.
const firebaseConfig = {
  apiKey: "AIzaSyCS1x4e-L8Yp-Pr_qzVFIZ3_DhOcMU2yL4",
  authDomain: "biblioteca-digital-alex.firebaseapp.com",
  projectId: "biblioteca-digital-alex",
  storageBucket: "biblioteca-digital-alex.firebasestorage.app",
  messagingSenderId: "546331414754",
  appId: "1:546331414754:web:7cff8122a58ac8f8a5cebb"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);
export default app;
