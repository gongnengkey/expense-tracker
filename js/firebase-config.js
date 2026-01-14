/**
 * ========================================================================
 * Firebase 設定檔
 * ========================================================================
 * 檔案說明：Firebase 初始化和設定
 * 建立日期：2026-01-14
 * ========================================================================
 */

// Firebase 設定（來自 Firebase Console）
const firebaseConfig = {
    apiKey: "AIzaSyADb-AFsfwRQ9WK5dM2a2pDhWjDXHtcU98",
    authDomain: "expense-tracker-sync-4f102.firebaseapp.com",
    projectId: "expense-tracker-sync-4f102",
    storageBucket: "expense-tracker-sync-4f102.firebasestorage.app",
    messagingSenderId: "1066772984148",
    appId: "1:1066772984148:web:63eabb33e5e88a6c9f98c1"
};

// Firebase 實例（將由 SDK 初始化）
let firebaseApp = null;
let firebaseAuth = null;
let firebaseDb = null;

/**
 * 初始化 Firebase
 * 需要等待 Firebase SDK 載入完成
 */
function initFirebase() {
    if (typeof firebase === 'undefined') {
        console.error('Firebase SDK 尚未載入');
        return false;
    }

    try {
        // 初始化 Firebase App
        firebaseApp = firebase.initializeApp(firebaseConfig);

        // 初始化 Authentication
        firebaseAuth = firebase.auth();

        // 初始化 Firestore
        firebaseDb = firebase.firestore();

        // 啟用離線持久化
        firebaseDb.enablePersistence()
            .catch((err) => {
                if (err.code === 'failed-precondition') {
                    console.warn('Firestore 離線持久化：多個分頁開啟');
                } else if (err.code === 'unimplemented') {
                    console.warn('Firestore 離線持久化：瀏覽器不支援');
                }
            });

        console.log('Firebase 初始化成功');
        return true;
    } catch (error) {
        console.error('Firebase 初始化失敗:', error);
        return false;
    }
}

/**
 * 取得 Firebase Auth 實例
 */
function getAuth() {
    return firebaseAuth;
}

/**
 * 取得 Firestore 實例
 */
function getDb() {
    return firebaseDb;
}

/**
 * 檢查 Firebase 是否已初始化
 */
function isFirebaseReady() {
    return firebaseApp !== null && firebaseAuth !== null && firebaseDb !== null;
}
