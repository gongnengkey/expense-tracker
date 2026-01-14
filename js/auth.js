/**
 * ========================================================================
 * 認證模組 - Firebase Authentication
 * ========================================================================
 * 檔案說明：處理用戶登入、註冊、登出等認證功能
 * 建立日期：2026-01-14
 * ========================================================================
 */

/**
 * 認證管理類別
 */
class AuthManager {
    constructor() {
        this.currentUser = null;      // 當前登入用戶
        this.onAuthStateChanged = null; // 認證狀態改變回調
        this.isReady = false;
    }

    /**
     * 初始化認證模組
     */
    init() {
        const auth = getAuth();
        if (!auth) {
            console.error('Firebase Auth 尚未初始化');
            return;
        }

        // 監聽認證狀態變化
        auth.onAuthStateChanged((user) => {
            this.currentUser = user;
            this.isReady = true;

            console.log('認證狀態變化:', user ? user.email : '未登入');

            if (this.onAuthStateChanged) {
                this.onAuthStateChanged(user);
            }
        });
    }

    /**
     * 使用 Email 和密碼註冊
     * @param {string} email - 電子郵件
     * @param {string} password - 密碼
     * @param {string} displayName - 顯示名稱
     */
    async registerWithEmail(email, password, displayName) {
        try {
            const auth = getAuth();
            const result = await auth.createUserWithEmailAndPassword(email, password);

            // 更新顯示名稱
            if (displayName) {
                await result.user.updateProfile({ displayName });
            }

            // 在 Firestore 建立用戶資料
            await this._createUserProfile(result.user, displayName);

            return { success: true, user: result.user };
        } catch (error) {
            console.error('註冊失敗:', error);
            return { success: false, error: this._getErrorMessage(error.code) };
        }
    }

    /**
     * 使用 Email 和密碼登入
     * @param {string} email - 電子郵件
     * @param {string} password - 密碼
     */
    async loginWithEmail(email, password) {
        try {
            const auth = getAuth();
            const result = await auth.signInWithEmailAndPassword(email, password);
            return { success: true, user: result.user };
        } catch (error) {
            console.error('登入失敗:', error);
            return { success: false, error: this._getErrorMessage(error.code) };
        }
    }

    /**
     * 使用 Google 帳號登入
     */
    async loginWithGoogle() {
        try {
            const auth = getAuth();
            const provider = new firebase.auth.GoogleAuthProvider();

            // 使用彈窗登入
            const result = await auth.signInWithPopup(provider);

            // 檢查是否為新用戶，若是則建立資料
            if (result.additionalUserInfo?.isNewUser) {
                await this._createUserProfile(result.user, result.user.displayName);
            }

            return { success: true, user: result.user };
        } catch (error) {
            console.error('Google 登入失敗:', error);
            return { success: false, error: this._getErrorMessage(error.code) };
        }
    }

    /**
     * 登出
     */
    async logout() {
        try {
            const auth = getAuth();
            await auth.signOut();
            return { success: true };
        } catch (error) {
            console.error('登出失敗:', error);
            return { success: false, error: error.message };
        }
    }

    /**
     * 取得當前用戶
     */
    getCurrentUser() {
        return this.currentUser;
    }

    /**
     * 檢查是否已登入
     */
    isLoggedIn() {
        return this.currentUser !== null;
    }

    /**
     * 在 Firestore 建立用戶資料
     * @param {object} user - Firebase User 物件
     * @param {string} displayName - 顯示名稱
     */
    async _createUserProfile(user, displayName) {
        const db = getDb();
        if (!db) return;

        const userRef = db.collection('users').doc(user.uid);

        await userRef.set({
            uid: user.uid,
            email: user.email,
            displayName: displayName || user.displayName || '用戶',
            avatar: user.photoURL || null,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        }, { merge: true });
    }

    /**
     * 轉換錯誤訊息
     * @param {string} errorCode - Firebase 錯誤代碼
     */
    _getErrorMessage(errorCode) {
        const messages = {
            'auth/email-already-in-use': '此電子郵件已被使用',
            'auth/invalid-email': '電子郵件格式不正確',
            'auth/operation-not-allowed': '此登入方式未啟用',
            'auth/weak-password': '密碼強度不足（至少 6 個字元）',
            'auth/user-disabled': '此帳號已被停用',
            'auth/user-not-found': '找不到此帳號',
            'auth/wrong-password': '密碼錯誤',
            'auth/popup-closed-by-user': '登入視窗已關閉',
            'auth/network-request-failed': '網路連線失敗'
        };

        return messages[errorCode] || '發生未知錯誤';
    }
}

// 建立全域認證管理實例
const authManager = new AuthManager();
