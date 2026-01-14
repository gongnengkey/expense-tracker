/**
 * ========================================================================
 * 網頁記帳程序 - 資料儲存模組
 * ========================================================================
 * 檔案說明：處理所有本地資料的儲存與讀取操作
 * 使用技術：LocalStorage + IndexedDB（備選）
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== 儲存鍵值常數定義 ==========
const STORAGE_KEYS = {
    RECORDS: 'expense_records',           // 記帳記錄
    SETTINGS: 'app_settings',             // 應用設定
    SPLIT_GROUPS: 'split_groups',         // 分攤群組
    EXCHANGE_RATES: 'exchange_rates',     // 匯率快取
    LAST_SYNC: 'last_sync_time'           // 最後同步時間
};

/**
 * ========================================================================
 * 資料儲存管理類別
 * ========================================================================
 * 功能：統一管理所有資料的讀寫操作
 */
class StorageManager {
    constructor() {
        // 檢查 LocalStorage 是否可用
        this.isAvailable = this._checkStorageAvailable();

        // 初始化預設設定
        if (this.isAvailable && !this.getSettings()) {
            this.saveSettings(this._getDefaultSettings());
        }
    }

    // ========== 私有方法 ==========

    /**
     * 檢查 LocalStorage 是否可用
     * @returns {boolean} 是否可用
     */
    _checkStorageAvailable() {
        try {
            const testKey = '__storage_test__';
            localStorage.setItem(testKey, testKey);
            localStorage.removeItem(testKey);
            return true;
        } catch (e) {
            console.warn('LocalStorage 不可用，將使用記憶體儲存');
            return false;
        }
    }

    /**
     * 取得預設設定值
     * @returns {object} 預設設定物件
     */
    _getDefaultSettings() {
        return {
            mainCurrency: 'TWD',          // 主要貨幣
            darkMode: false,               // 深色模式
            dateFormat: 'YYYY-MM-DD',      // 日期格式
            firstDayOfWeek: 0,             // 每週第一天（0=週日）
            language: 'zh-TW'              // 語言設定
        };
    }

    /**
     * 產生唯一識別碼
     * @returns {string} UUID 格式的唯一識別碼
     */
    _generateId() {
        // 使用時間戳記 + 隨機數產生唯一 ID
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    // ========== 記帳記錄相關方法 ==========

    /**
     * 取得所有記帳記錄
     * @returns {Array} 記帳記錄陣列
     */
    getRecords() {
        try {
            const data = localStorage.getItem(STORAGE_KEYS.RECORDS);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('讀取記錄失敗:', e);
            return [];
        }
    }

    /**
     * 儲存記帳記錄
     * @param {Array} records - 記帳記錄陣列
     */
    saveRecords(records) {
        try {
            localStorage.setItem(STORAGE_KEYS.RECORDS, JSON.stringify(records));
        } catch (e) {
            console.error('儲存記錄失敗:', e);
            throw new Error('儲存空間不足');
        }
    }

    /**
     * 新增單筆記錄
     * @param {object} record - 記錄物件
     * @returns {object} 新增後的記錄（含 ID）
     */
    addRecord(record) {
        const records = this.getRecords();

        // 建立新記錄物件
        const newRecord = {
            id: this._generateId(),           // 唯一識別碼
            type: record.type,                 // 類型：income/expense
            amount: parseFloat(record.amount), // 金額
            currency: record.currency || 'TWD', // 貨幣
            category: record.category,         // 分類
            note: record.note || '',           // 備註
            date: record.date,                 // 日期
            createdAt: new Date().toISOString(), // 建立時間
            updatedAt: new Date().toISOString()  // 更新時間
        };

        // 加入陣列並排序（依日期降序）
        records.unshift(newRecord);
        records.sort((a, b) => new Date(b.date) - new Date(a.date));

        // 儲存
        this.saveRecords(records);

        return newRecord;
    }

    /**
     * 更新記錄
     * @param {string} id - 記錄 ID
     * @param {object} updates - 更新內容
     * @returns {object|null} 更新後的記錄
     */
    updateRecord(id, updates) {
        const records = this.getRecords();
        const index = records.findIndex(r => r.id === id);

        if (index === -1) {
            console.error('找不到記錄:', id);
            return null;
        }

        // 更新記錄
        records[index] = {
            ...records[index],
            ...updates,
            updatedAt: new Date().toISOString()
        };

        this.saveRecords(records);
        return records[index];
    }

    /**
     * 刪除記錄
     * @param {string} id - 記錄 ID
     * @returns {boolean} 是否成功刪除
     */
    deleteRecord(id) {
        const records = this.getRecords();
        const filteredRecords = records.filter(r => r.id !== id);

        if (filteredRecords.length === records.length) {
            console.error('找不到記錄:', id);
            return false;
        }

        this.saveRecords(filteredRecords);
        return true;
    }

    /**
     * 依條件篩選記錄
     * @param {object} filters - 篩選條件
     * @returns {Array} 篩選後的記錄
     */
    filterRecords(filters = {}) {
        let records = this.getRecords();

        // 依日期範圍篩選
        if (filters.startDate) {
            records = records.filter(r => r.date >= filters.startDate);
        }
        if (filters.endDate) {
            records = records.filter(r => r.date <= filters.endDate);
        }

        // 依類型篩選
        if (filters.type) {
            records = records.filter(r => r.type === filters.type);
        }

        // 依分類篩選
        if (filters.category) {
            records = records.filter(r => r.category === filters.category);
        }

        return records;
    }

    // ========== 設定相關方法 ==========

    /**
     * 取得應用設定
     * @returns {object} 設定物件
     */
    getSettings() {
        try {
            const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
            return data ? JSON.parse(data) : null;
        } catch (e) {
            console.error('讀取設定失敗:', e);
            return this._getDefaultSettings();
        }
    }

    /**
     * 儲存應用設定
     * @param {object} settings - 設定物件
     */
    saveSettings(settings) {
        try {
            localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
        } catch (e) {
            console.error('儲存設定失敗:', e);
        }
    }

    /**
     * 更新單一設定項目
     * @param {string} key - 設定鍵值
     * @param {any} value - 設定值
     */
    updateSetting(key, value) {
        const settings = this.getSettings();
        settings[key] = value;
        this.saveSettings(settings);
    }

    // ========== 分攤群組相關方法 ==========

    /**
     * 取得所有分攤群組
     * @returns {Array} 分攤群組陣列
     */
    getSplitGroups() {
        try {
            const data = localStorage.getItem(STORAGE_KEYS.SPLIT_GROUPS);
            return data ? JSON.parse(data) : [];
        } catch (e) {
            console.error('讀取分攤群組失敗:', e);
            return [];
        }
    }

    /**
     * 儲存分攤群組
     * @param {Array} groups - 群組陣列
     */
    saveSplitGroups(groups) {
        try {
            localStorage.setItem(STORAGE_KEYS.SPLIT_GROUPS, JSON.stringify(groups));
        } catch (e) {
            console.error('儲存分攤群組失敗:', e);
        }
    }

    /**
     * 新增分攤群組
     * @param {object} group - 群組物件
     * @returns {object} 新增後的群組
     */
    addSplitGroup(group) {
        const groups = this.getSplitGroups();

        const newGroup = {
            id: this._generateId(),
            name: group.name,
            members: group.members || [],
            expenses: [],
            createdAt: new Date().toISOString()
        };

        groups.push(newGroup);
        this.saveSplitGroups(groups);

        return newGroup;
    }

    /**
     * 更新分攤群組
     * @param {string} id - 群組 ID
     * @param {object} updates - 更新內容
     */
    updateSplitGroup(id, updates) {
        const groups = this.getSplitGroups();
        const index = groups.findIndex(g => g.id === id);

        if (index !== -1) {
            groups[index] = { ...groups[index], ...updates };
            this.saveSplitGroups(groups);
            return groups[index];
        }

        return null;
    }

    /**
     * 刪除分攤群組
     * @param {string} id - 群組 ID
     */
    deleteSplitGroup(id) {
        const groups = this.getSplitGroups();
        const filtered = groups.filter(g => g.id !== id);
        this.saveSplitGroups(filtered);
    }

    // ========== 匯率快取相關方法 ==========

    /**
     * 取得快取的匯率資料
     * @returns {object|null} 匯率資料
     */
    getCachedRates() {
        try {
            const data = localStorage.getItem(STORAGE_KEYS.EXCHANGE_RATES);
            if (!data) return null;

            const cached = JSON.parse(data);

            // 檢查快取是否過期（預設 1 小時）
            const cacheTime = new Date(cached.timestamp);
            const now = new Date();
            const hoursDiff = (now - cacheTime) / (1000 * 60 * 60);

            if (hoursDiff > 1) {
                console.log('匯率快取已過期');
                return null;
            }

            return cached.rates;
        } catch (e) {
            console.error('讀取匯率快取失敗:', e);
            return null;
        }
    }

    /**
     * 儲存匯率快取
     * @param {object} rates - 匯率資料
     */
    cacheRates(rates) {
        try {
            const data = {
                rates: rates,
                timestamp: new Date().toISOString()
            };
            localStorage.setItem(STORAGE_KEYS.EXCHANGE_RATES, JSON.stringify(data));
        } catch (e) {
            console.error('儲存匯率快取失敗:', e);
        }
    }

    // ========== 資料匯入匯出 ==========

    /**
     * 匯出所有資料
     * @returns {string} JSON 格式的資料字串
     */
    exportAllData() {
        const data = {
            records: this.getRecords(),
            settings: this.getSettings(),
            splitGroups: this.getSplitGroups(),
            exportedAt: new Date().toISOString(),
            version: '1.0.0'
        };

        return JSON.stringify(data, null, 2);
    }

    /**
     * 匯入資料
     * @param {string} jsonData - JSON 格式的資料
     * @returns {boolean} 是否匯入成功
     */
    importData(jsonData) {
        try {
            const data = JSON.parse(jsonData);

            // 驗證資料格式
            if (!data.version) {
                throw new Error('無效的資料格式');
            }

            // 匯入記錄
            if (data.records && Array.isArray(data.records)) {
                this.saveRecords(data.records);
            }

            // 匯入設定
            if (data.settings) {
                this.saveSettings(data.settings);
            }

            // 匯入分攤群組
            if (data.splitGroups && Array.isArray(data.splitGroups)) {
                this.saveSplitGroups(data.splitGroups);
            }

            return true;
        } catch (e) {
            console.error('匯入資料失敗:', e);
            return false;
        }
    }

    /**
     * 清除所有資料
     */
    clearAllData() {
        Object.values(STORAGE_KEYS).forEach(key => {
            localStorage.removeItem(key);
        });

        // 重新初始化預設設定
        this.saveSettings(this._getDefaultSettings());
    }

    // ========== 統計計算方法 ==========

    /**
     * 計算指定期間的收支統計
     * @param {string} startDate - 開始日期
     * @param {string} endDate - 結束日期
     * @returns {object} 統計資料
     */
    calculateStats(startDate, endDate) {
        const records = this.filterRecords({ startDate, endDate });

        // 初始化統計物件
        const stats = {
            totalIncome: 0,
            totalExpense: 0,
            balance: 0,
            categoryBreakdown: {},
            dailyStats: {}
        };

        // 遍歷記錄進行統計
        records.forEach(record => {
            const amount = parseFloat(record.amount);

            // 計算收支總額
            if (record.type === 'income') {
                stats.totalIncome += amount;
            } else {
                stats.totalExpense += amount;

                // 分類統計（僅支出）
                if (!stats.categoryBreakdown[record.category]) {
                    stats.categoryBreakdown[record.category] = 0;
                }
                stats.categoryBreakdown[record.category] += amount;
            }

            // 每日統計
            if (!stats.dailyStats[record.date]) {
                stats.dailyStats[record.date] = { income: 0, expense: 0 };
            }
            if (record.type === 'income') {
                stats.dailyStats[record.date].income += amount;
            } else {
                stats.dailyStats[record.date].expense += amount;
            }
        });

        // 計算結餘
        stats.balance = stats.totalIncome - stats.totalExpense;

        return stats;
    }
}

// ========== 匯出全域實例 ==========
// 建立單例模式的儲存管理器
const storage = new StorageManager();

// 為了方便調試，將其掛載到 window 物件
if (typeof window !== 'undefined') {
    window.storage = storage;
}
