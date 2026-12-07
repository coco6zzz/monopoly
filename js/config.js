/**
 * =========================================================
 * Firebase 連線設定檔（已預先填入你的 monoplay-1cffb 設定）
 * =========================================================
 */
window.FIREBASE_CONFIG = {
  apiKey: "AIzaSyA5mvhSISfdoufTu9pKLIvhwroV_P-HTs8",
  authDomain: "monoplay-1cffb.firebaseapp.com",
  databaseURL: "https://monoplay-1cffb-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "monoplay-1cffb",
  storageBucket: "monoplay-1cffb.firebasestorage.app",
  messagingSenderId: "37229168136",
  appId: "1:37229168136:web:64149b4dff6a09bd4b33bd",
  measurementId: "G-46S1SS97QL"
};

window.isFirebaseConfigured = function () {
  const c = window.FIREBASE_CONFIG;
  return Boolean(c && c.apiKey && c.databaseURL && c.projectId);
};
