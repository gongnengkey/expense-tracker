/**
 * ========================================================================
 * 網頁記帳程序 - 匯率換算模組
 * ========================================================================
 * 檔案說明：處理多幣種匯率換算功能
 * 資料來源：ExchangeRate-API 或 手動輸入
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== 匯率 API 設定 ==========
const EXCHANGE_API = {
    // 免費 API 端點（每月 1500 次請求）
    // 您可以在 https://www.exchangerate-api.com/ 註冊取得免費 API Key
    BASE_URL: 'https://api.exchangerate-api.com/v4/latest/',
    // 備用 API
    BACKUP_URL: 'https://open.er-api.com/v6/latest/'
};

// ========== 預設匯率表（離線備用）==========
// 以 USD 為基準的預設匯率（2026 年參考值）
const DEFAULT_RATES = {
    base: 'USD',
    date: '2026-01-14',
    rates: {
        USD: 1,
        TWD: 31.5,      // 新台幣
        JPY: 148.5,     // 日圓
        EUR: 0.92,      // 歐元
        CNY: 7.15,      // 人民幣
        HKD: 7.82,      // 港幣
        SGD: 1.34,      // 新加坡幣
        GBP: 0.79,      // 英鎊
        KRW: 1320,      // 韓圓
        AUD: 1.53,      // 澳幣
        THB: 34.5       // 泰銖
    }
};

// ========== 貨幣資訊 ==========
const CURRENCY_INFO = {
    USD: { name: '美元', symbol: '$', flag: '🇺🇸' },
    TWD: { name: '新台幣', symbol: 'NT$', flag: '🇹🇼' },
    JPY: { name: '日圓', symbol: '¥', flag: '🇯🇵' },
    EUR: { name: '歐元', symbol: '€', flag: '🇪🇺' },
    CNY: { name: '人民幣', symbol: '¥', flag: '🇨🇳' },
    HKD: { name: '港幣', symbol: 'HK$', flag: '🇭🇰' },
    SGD: { name: '新加坡幣', symbol: 'S$', flag: '🇸🇬' },
    GBP: { name: '英鎊', symbol: '£', flag: '🇬🇧' },
    KRW: { name: '韓圓', symbol: '₩', flag: '🇰🇷' },
    AUD: { name: '澳幣', symbol: 'A$', flag: '🇦🇺' },
    THB: { name: '泰銖', symbol: '฿', flag: '🇹🇭' }
};

/**
 * ========================================================================
 * 匯率管理類別
 * ========================================================================
 * 功能：管理匯率資料的取得、快取與換算
 */
class CurrencyManager {
    constructor() {
        // 目前使用的匯率資料
        this.currentRates = null;

        // 上次更新時間
        this.lastUpdate = null;

        // 初始化：嘗試從快取載入
        this._loadFromCache();
    }

    // ========== 私有方法 ==========

    /**
     * 從快取載入匯率資料
     */
    _loadFromCache() {
        const cached = storage.getCachedRates();

        if (cached) {
            this.currentRates = cached;
            console.log('已從快取載入匯率資料');
        } else {
            // 使用預設匯率
            this.currentRates = DEFAULT_RATES.rates;
            console.log('使用預設匯率資料');
        }
    }

    // ========== 公開方法 ==========

    /**
     * 從 API 取得最新匯率
     * @param {string} baseCurrency - 基準貨幣（預設 USD）
     * @returns {Promise<object>} 匯率資料
     */
    async fetchRates(baseCurrency = 'USD') {
        try {
            console.log('正在取得最新匯率...');

            // 嘗試主要 API
            const response = await fetch(EXCHANGE_API.BASE_URL + baseCurrency);

            if (!response.ok) {
                throw new Error('API 請求失敗');
            }

            const data = await response.json();

            // 更新匯率資料
            this.currentRates = data.rates;
            this.lastUpdate = new Date();

            // 儲存到快取
            storage.cacheRates(data.rates);

            console.log('匯率更新成功:', this.lastUpdate);

            return {
                success: true,
                rates: data.rates,
                base: data.base,
                date: data.date
            };

        } catch (error) {
            console.error('取得匯率失敗:', error);

            // 嘗試備用 API
            try {
                const backupResponse = await fetch(EXCHANGE_API.BACKUP_URL + baseCurrency);

                if (backupResponse.ok) {
                    const backupData = await backupResponse.json();
                    this.currentRates = backupData.rates;
                    storage.cacheRates(backupData.rates);

                    return {
                        success: true,
                        rates: backupData.rates,
                        fromBackup: true
                    };
                }
            } catch (backupError) {
                console.error('備用 API 也失敗:', backupError);
            }

            // 返回預設匯率
            return {
                success: false,
                rates: DEFAULT_RATES.rates,
                error: '無法取得最新匯率，使用離線資料',
                offline: true
            };
        }
    }

    /**
     * 貨幣換算
     * @param {number} amount - 金額
     * @param {string} fromCurrency - 來源貨幣
     * @param {string} toCurrency - 目標貨幣
     * @returns {object} 換算結果
     */
    convert(amount, fromCurrency, toCurrency) {
        // 驗證參數
        if (!amount || isNaN(amount)) {
            return { success: false, error: '無效的金額' };
        }

        if (!this.currentRates) {
            return { success: false, error: '匯率資料未載入' };
        }

        // 取得匯率
        const fromRate = this.currentRates[fromCurrency];
        const toRate = this.currentRates[toCurrency];

        if (!fromRate || !toRate) {
            return { success: false, error: '不支援的貨幣類型' };
        }

        // 計算換算結果
        // 公式：先轉換為 USD，再轉換為目標貨幣
        const amountInUSD = amount / fromRate;
        const convertedAmount = amountInUSD * toRate;

        // 計算直接匯率
        const directRate = toRate / fromRate;

        return {
            success: true,
            originalAmount: amount,
            originalCurrency: fromCurrency,
            convertedAmount: this._formatAmount(convertedAmount, toCurrency),
            convertedCurrency: toCurrency,
            rate: directRate,
            rateDisplay: `1 ${fromCurrency} = ${this._formatRate(directRate)} ${toCurrency}`
        };
    }

    /**
     * 批次換算（將多筆金額換算為同一貨幣）
     * @param {Array} amounts - 金額陣列 [{amount, currency}]
     * @param {string} targetCurrency - 目標貨幣
     * @returns {object} 換算結果
     */
    convertBatch(amounts, targetCurrency) {
        let total = 0;
        const details = [];

        amounts.forEach(item => {
            const result = this.convert(item.amount, item.currency, targetCurrency);

            if (result.success) {
                total += parseFloat(result.convertedAmount);
                details.push({
                    original: `${item.amount} ${item.currency}`,
                    converted: `${result.convertedAmount} ${targetCurrency}`,
                    rate: result.rate
                });
            }
        });

        return {
            total: this._formatAmount(total, targetCurrency),
            currency: targetCurrency,
            details
        };
    }

    /**
     * 取得貨幣資訊
     * @param {string} currencyCode - 貨幣代碼
     * @returns {object} 貨幣資訊
     */
    getCurrencyInfo(currencyCode) {
        return CURRENCY_INFO[currencyCode] || {
            name: currencyCode,
            symbol: currencyCode,
            flag: '🌐'
        };
    }

    /**
     * 取得所有支援的貨幣列表
     * @returns {Array} 貨幣列表
     */
    getSupportedCurrencies() {
        return Object.entries(CURRENCY_INFO).map(([code, info]) => ({
            code,
            ...info
        }));
    }

    /**
     * 取得兩種貨幣之間的匯率
     * @param {string} fromCurrency - 來源貨幣
     * @param {string} toCurrency - 目標貨幣
     * @returns {number} 匯率
     */
    getRate(fromCurrency, toCurrency) {
        if (!this.currentRates) return null;

        const fromRate = this.currentRates[fromCurrency];
        const toRate = this.currentRates[toCurrency];

        if (!fromRate || !toRate) return null;

        return toRate / fromRate;
    }

    /**
     * 格式化金額（根據貨幣決定小數位數）
     * @param {number} amount - 金額
     * @param {string} currency - 貨幣
     * @returns {string} 格式化後的金額
     */
    _formatAmount(amount, currency) {
        // 日圓和韓圓不需要小數
        const noDecimalCurrencies = ['JPY', 'KRW', 'TWD'];

        if (noDecimalCurrencies.includes(currency)) {
            return Math.round(amount).toString();
        }

        return amount.toFixed(2);
    }

    /**
     * 格式化匯率顯示
     * @param {number} rate - 匯率
     * @returns {string} 格式化後的匯率
     */
    _formatRate(rate) {
        if (rate >= 100) {
            return rate.toFixed(2);
        } else if (rate >= 1) {
            return rate.toFixed(4);
        } else {
            return rate.toFixed(6);
        }
    }

    /**
     * 手動設定匯率
     * @param {string} fromCurrency - 來源貨幣
     * @param {string} toCurrency - 目標貨幣
     * @param {number} rate - 匯率
     */
    setManualRate(fromCurrency, toCurrency, rate) {
        // 計算相對於 USD 的匯率
        if (fromCurrency === 'USD') {
            this.currentRates[toCurrency] = rate;
        } else if (toCurrency === 'USD') {
            this.currentRates[fromCurrency] = 1 / rate;
        } else {
            // 透過 USD 作為中間貨幣計算
            const fromToUSD = this.currentRates[fromCurrency] || 1;
            this.currentRates[toCurrency] = rate * fromToUSD;
        }

        // 更新快取
        storage.cacheRates(this.currentRates);

        console.log(`已手動設定匯率: 1 ${fromCurrency} = ${rate} ${toCurrency}`);
    }

    /**
     * 取得匯率更新狀態
     * @returns {object} 狀態資訊
     */
    getStatus() {
        return {
            hasData: !!this.currentRates,
            lastUpdate: this.lastUpdate,
            isOnline: navigator.onLine,
            rateCount: this.currentRates ? Object.keys(this.currentRates).length : 0
        };
    }
}

// ========== 匯出全域實例 ==========
const currency = new CurrencyManager();

// 掛載到 window 物件以便調試
if (typeof window !== 'undefined') {
    window.currency = currency;
}
