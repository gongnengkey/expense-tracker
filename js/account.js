/**
 * ========================================================================
 * 網頁記帳程序 - 多帳戶管理模組
 * ========================================================================
 * 檔案說明：處理多使用者帳戶的建立、切換與資料同步
 * 技術：IndexedDB + 可選 Firebase 同步
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== IndexedDB 設定 ==========
const DB_NAME = 'ExpenseTrackerDB';
const DB_VERSION = 1;
const STORES = {
    USERS: 'users',           // 使用者資料
    RECORDS: 'records',       // 記帳記錄
    SYNC_QUEUE: 'syncQueue'   // 同步佇列
};

/**
 * ========================================================================
 * 多帳戶管理類別
 * ========================================================================
 */
class AccountManager {
    constructor() {
        // IndexedDB 實例
        this.db = null;

        // 目前登入的使用者
        this.currentUser = null;

        // 所有使用者列表
        this.users = [];

        // 同步狀態
        this.isSyncing = false;
        this.lastSyncTime = null;

        // 同步回調
        this.onUserChange = null;
        this.onDataSync = null;
    }

    // ========== 初始化方法 ==========

    /**
     * 初始化資料庫
     * @returns {Promise<boolean>} 是否成功
     */
    async init() {
        try {
            this.db = await this._openDatabase();
            console.log('IndexedDB 初始化成功');

            // 載入使用者列表
            await this.loadUsers();

            // 自動登入上次使用的帳戶
            const lastUserId = localStorage.getItem('lastUserId');
            if (lastUserId) {
                await this.switchUser(lastUserId);
            }

            return true;
        } catch (error) {
            console.error('初始化資料庫失敗:', error);
            return false;
        }
    }

    /**
     * 開啟 IndexedDB 資料庫
     * @returns {Promise<IDBDatabase>}
     */
    _openDatabase() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION);

            // 資料庫升級（首次建立或版本更新）
            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // 建立使用者資料表
                if (!db.objectStoreNames.contains(STORES.USERS)) {
                    const userStore = db.createObjectStore(STORES.USERS, { keyPath: 'id' });
                    userStore.createIndex('email', 'email', { unique: true });
                    userStore.createIndex('name', 'name', { unique: false });
                }

                // 建立記錄資料表
                if (!db.objectStoreNames.contains(STORES.RECORDS)) {
                    const recordStore = db.createObjectStore(STORES.RECORDS, { keyPath: 'id' });
                    recordStore.createIndex('userId', 'userId', { unique: false });
                    recordStore.createIndex('date', 'date', { unique: false });
                    recordStore.createIndex('userDate', ['userId', 'date'], { unique: false });
                }

                // 建立同步佇列
                if (!db.objectStoreNames.contains(STORES.SYNC_QUEUE)) {
                    db.createObjectStore(STORES.SYNC_QUEUE, { keyPath: 'id', autoIncrement: true });
                }

                console.log('資料庫結構已建立');
            };

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    // ========== 使用者管理方法 ==========

    /**
     * 載入所有使用者
     * @returns {Promise<Array>}
     */
    async loadUsers() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.USERS, 'readonly');
            const store = transaction.objectStore(STORES.USERS);
            const request = store.getAll();

            request.onsuccess = () => {
                this.users = request.result;
                resolve(this.users);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 建立新使用者
     * @param {object} userData - 使用者資料
     * @returns {Promise<object>} 新使用者資料
     */
    async createUser(userData) {
        const newUser = {
            id: this._generateId(),
            name: userData.name,
            email: userData.email || '',
            avatar: userData.avatar || null,
            avatarStyle: userData.avatarStyle || 'normal',
            color: userData.color || this._getRandomColor(),
            settings: {
                mainCurrency: 'TWD',
                darkMode: false,
                language: 'zh-TW'
            },
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.USERS, 'readwrite');
            const store = transaction.objectStore(STORES.USERS);
            const request = store.add(newUser);

            request.onsuccess = () => {
                this.users.push(newUser);
                console.log('使用者已建立:', newUser.name);
                resolve(newUser);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 更新使用者資料
     * @param {string} userId - 使用者 ID
     * @param {object} updates - 更新內容
     * @returns {Promise<object>}
     */
    async updateUser(userId, updates) {
        const user = this.users.find(u => u.id === userId);
        if (!user) {
            throw new Error('使用者不存在');
        }

        const updatedUser = {
            ...user,
            ...updates,
            updatedAt: new Date().toISOString()
        };

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.USERS, 'readwrite');
            const store = transaction.objectStore(STORES.USERS);
            const request = store.put(updatedUser);

            request.onsuccess = () => {
                // 更新本地快取
                const index = this.users.findIndex(u => u.id === userId);
                this.users[index] = updatedUser;

                // 如果是當前使用者，更新引用
                if (this.currentUser?.id === userId) {
                    this.currentUser = updatedUser;
                }

                resolve(updatedUser);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 刪除使用者
     * @param {string} userId - 使用者 ID
     * @returns {Promise<boolean>}
     */
    async deleteUser(userId) {
        if (this.currentUser?.id === userId) {
            throw new Error('無法刪除當前登入的使用者');
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction([STORES.USERS, STORES.RECORDS], 'readwrite');

            // 刪除使用者
            const userStore = transaction.objectStore(STORES.USERS);
            userStore.delete(userId);

            // 刪除該使用者的所有記錄
            const recordStore = transaction.objectStore(STORES.RECORDS);
            const index = recordStore.index('userId');
            const request = index.openCursor(IDBKeyRange.only(userId));

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    cursor.delete();
                    cursor.continue();
                }
            };

            transaction.oncomplete = () => {
                this.users = this.users.filter(u => u.id !== userId);
                console.log('使用者已刪除');
                resolve(true);
            };
            transaction.onerror = () => reject(transaction.error);
        });
    }

    /**
     * 切換使用者
     * @param {string} userId - 使用者 ID
     * @returns {Promise<object>}
     */
    async switchUser(userId) {
        const user = this.users.find(u => u.id === userId);
        if (!user) {
            throw new Error('使用者不存在');
        }

        this.currentUser = user;
        localStorage.setItem('lastUserId', userId);

        console.log('已切換至使用者:', user.name);

        // 觸發回調
        if (this.onUserChange) {
            this.onUserChange(user);
        }

        return user;
    }

    /**
     * 取得當前使用者
     * @returns {object|null}
     */
    getCurrentUser() {
        return this.currentUser;
    }

    /**
     * 取得所有使用者列表
     * @returns {Array}
     */
    getAllUsers() {
        return this.users;
    }

    // ========== 記錄管理方法 ==========

    /**
     * 新增記錄（多帳戶版本）
     * @param {object} record - 記錄資料
     * @returns {Promise<object>}
     */
    async addRecord(record) {
        if (!this.currentUser) {
            throw new Error('請先登入');
        }

        const newRecord = {
            id: this._generateId(),
            userId: this.currentUser.id,
            type: record.type,
            amount: parseFloat(record.amount),
            currency: record.currency || 'TWD',
            category: record.category,
            note: record.note || '',
            date: record.date,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString(),
            synced: false  // 標記為未同步
        };

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.RECORDS, 'readwrite');
            const store = transaction.objectStore(STORES.RECORDS);
            const request = store.add(newRecord);

            request.onsuccess = () => {
                // 加入同步佇列
                this._addToSyncQueue('add', newRecord);
                resolve(newRecord);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 取得當前使用者的記錄
     * @param {object} filters - 篩選條件
     * @returns {Promise<Array>}
     */
    async getRecords(filters = {}) {
        if (!this.currentUser) {
            return [];
        }

        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.RECORDS, 'readonly');
            const store = transaction.objectStore(STORES.RECORDS);
            const index = store.index('userId');
            const request = index.getAll(IDBKeyRange.only(this.currentUser.id));

            request.onsuccess = () => {
                let records = request.result;

                // 套用篩選條件
                if (filters.startDate) {
                    records = records.filter(r => r.date >= filters.startDate);
                }
                if (filters.endDate) {
                    records = records.filter(r => r.date <= filters.endDate);
                }
                if (filters.type) {
                    records = records.filter(r => r.type === filters.type);
                }
                if (filters.category) {
                    records = records.filter(r => r.category === filters.category);
                }

                // 依日期排序
                records.sort((a, b) => new Date(b.date) - new Date(a.date));

                resolve(records);
            };
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 更新記錄
     * @param {string} recordId - 記錄 ID
     * @param {object} updates - 更新內容
     * @returns {Promise<object>}
     */
    async updateRecord(recordId, updates) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.RECORDS, 'readwrite');
            const store = transaction.objectStore(STORES.RECORDS);
            const getRequest = store.get(recordId);

            getRequest.onsuccess = () => {
                const record = getRequest.result;
                if (!record) {
                    reject(new Error('記錄不存在'));
                    return;
                }

                const updatedRecord = {
                    ...record,
                    ...updates,
                    updatedAt: new Date().toISOString(),
                    synced: false
                };

                const putRequest = store.put(updatedRecord);
                putRequest.onsuccess = () => {
                    this._addToSyncQueue('update', updatedRecord);
                    resolve(updatedRecord);
                };
                putRequest.onerror = () => reject(putRequest.error);
            };
            getRequest.onerror = () => reject(getRequest.error);
        });
    }

    /**
     * 刪除記錄
     * @param {string} recordId - 記錄 ID
     * @returns {Promise<boolean>}
     */
    async deleteRecord(recordId) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.RECORDS, 'readwrite');
            const store = transaction.objectStore(STORES.RECORDS);
            const request = store.delete(recordId);

            request.onsuccess = () => {
                this._addToSyncQueue('delete', { id: recordId });
                resolve(true);
            };
            request.onerror = () => reject(request.error);
        });
    }

    // ========== 同步方法 ==========

    /**
     * 加入同步佇列
     * @param {string} action - 動作類型
     * @param {object} data - 資料
     */
    _addToSyncQueue(action, data) {
        const transaction = this.db.transaction(STORES.SYNC_QUEUE, 'readwrite');
        const store = transaction.objectStore(STORES.SYNC_QUEUE);

        store.add({
            action,
            data,
            userId: this.currentUser?.id,
            timestamp: new Date().toISOString()
        });
    }

    /**
     * 執行同步
     * @returns {Promise<object>}
     */
    async sync() {
        if (this.isSyncing) {
            console.log('同步進行中...');
            return { success: false, message: '同步進行中' };
        }

        this.isSyncing = true;
        console.log('開始同步...');

        try {
            // 取得同步佇列
            const queue = await this._getSyncQueue();

            if (queue.length === 0) {
                console.log('沒有需要同步的資料');
                this.isSyncing = false;
                return { success: true, message: '已是最新狀態' };
            }

            // TODO: 這裡可以整合 Firebase 或其他雲端服務
            // 目前僅模擬同步過程
            console.log(`同步 ${queue.length} 筆資料...`);

            // 清除同步佇列
            await this._clearSyncQueue();

            // 標記記錄為已同步
            await this._markRecordsSynced();

            this.lastSyncTime = new Date();
            this.isSyncing = false;

            if (this.onDataSync) {
                this.onDataSync({ success: true, count: queue.length });
            }

            console.log('同步完成');
            return { success: true, message: `同步 ${queue.length} 筆資料成功` };

        } catch (error) {
            console.error('同步失敗:', error);
            this.isSyncing = false;
            return { success: false, message: error.message };
        }
    }

    /**
     * 取得同步佇列
     * @returns {Promise<Array>}
     */
    _getSyncQueue() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.SYNC_QUEUE, 'readonly');
            const store = transaction.objectStore(STORES.SYNC_QUEUE);
            const request = store.getAll();

            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 清除同步佇列
     * @returns {Promise<boolean>}
     */
    _clearSyncQueue() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.SYNC_QUEUE, 'readwrite');
            const store = transaction.objectStore(STORES.SYNC_QUEUE);
            const request = store.clear();

            request.onsuccess = () => resolve(true);
            request.onerror = () => reject(request.error);
        });
    }

    /**
     * 標記記錄為已同步
     * @returns {Promise<boolean>}
     */
    async _markRecordsSynced() {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(STORES.RECORDS, 'readwrite');
            const store = transaction.objectStore(STORES.RECORDS);
            const request = store.openCursor();

            request.onsuccess = (event) => {
                const cursor = event.target.result;
                if (cursor) {
                    const record = cursor.value;
                    if (!record.synced) {
                        record.synced = true;
                        cursor.update(record);
                    }
                    cursor.continue();
                }
            };

            transaction.oncomplete = () => resolve(true);
            transaction.onerror = () => reject(transaction.error);
        });
    }

    // ========== 統計方法 ==========

    /**
     * 計算當前使用者的統計
     * @param {string} startDate - 開始日期
     * @param {string} endDate - 結束日期
     * @returns {Promise<object>}
     */
    async calculateStats(startDate, endDate) {
        const records = await this.getRecords({ startDate, endDate });

        const stats = {
            totalIncome: 0,
            totalExpense: 0,
            balance: 0,
            categoryBreakdown: {},
            recordCount: records.length
        };

        records.forEach(record => {
            const amount = parseFloat(record.amount);

            if (record.type === 'income') {
                stats.totalIncome += amount;
            } else {
                stats.totalExpense += amount;

                if (!stats.categoryBreakdown[record.category]) {
                    stats.categoryBreakdown[record.category] = 0;
                }
                stats.categoryBreakdown[record.category] += amount;
            }
        });

        stats.balance = stats.totalIncome - stats.totalExpense;

        return stats;
    }

    // ========== 輔助方法 ==========

    /**
     * 產生唯一識別碼
     * @returns {string}
     */
    _generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    /**
     * 取得隨機顏色
     * @returns {string}
     */
    _getRandomColor() {
        const colors = [
            '#667eea', '#764ba2', '#f56565', '#48bb78',
            '#ed8936', '#38b2ac', '#9f7aea', '#ed64a6'
        ];
        return colors[Math.floor(Math.random() * colors.length)];
    }
}

// ========== 匯出全域實例 ==========
const accountManager = new AccountManager();

// 掛載到 window 物件
if (typeof window !== 'undefined') {
    window.accountManager = accountManager;
}
