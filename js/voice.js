/**
 * ========================================================================
 * 網頁記帳程序 - 語音輸入模組
 * ========================================================================
 * 檔案說明：處理語音識別與智慧指令解析
 * 技術：Web Speech API
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== 消費分類關鍵字對照表 ==========
const CATEGORY_KEYWORDS = {
    food: ['吃', '餐', '飯', '午餐', '晚餐', '早餐', '宵夜', '食物', '餐廳', '外送', '便當', '麵', '飲料', '咖啡', '茶', '奶茶', '麥當勞', '肯德基', '火鍋', '燒烤', '小吃'],
    transport: ['車', '交通', '捷運', '公車', '計程車', 'uber', '油錢', '加油', '停車', '高鐵', '火車', '機票', '飛機', '悠遊卡'],
    shopping: ['買', '購物', '網購', '衣服', '鞋子', '包包', '化妝品', '保養品', '電子', '3C', '手機', '電腦', '蝦皮', 'pchome', 'momo'],
    entertainment: ['玩', '娛樂', '電影', '遊戲', '唱歌', 'KTV', '演唱會', '門票', '旅遊', '出遊', '景點', '樂園'],
    housing: ['房', '租', '水電', '電費', '水費', '瓦斯', '網路', '房租', '管理費', '維修', '家具', '家電'],
    medical: ['醫', '藥', '看病', '牙醫', '健保', '掛號', '診所', '醫院', '藥局', '保健'],
    education: ['書', '學', '課', '學費', '補習', '教材', '文具', '書籍', '線上課程'],
    other: ['其他', '雜項', '紅包', '禮物', '捐款']
};

// ========== 分攤相關關鍵字 ==========
const SPLIT_KEYWORDS = {
    equal: ['平分', '均分', 'AA', '各付各', '對半', '一人一半'],
    ratio: ['比例', '按比例', '分攤比例'],
    custom: ['自訂', '自己算', '分開算']
};

// ========== 貨幣關鍵字 ==========
const CURRENCY_KEYWORDS = {
    TWD: ['台幣', '新台幣', '塊', '元', 'NT'],
    USD: ['美金', '美元', '美刀', 'USD'],
    JPY: ['日幣', '日圓', '日元', 'JPY', '円'],
    EUR: ['歐元', '歐幣', 'EUR'],
    CNY: ['人民幣', '人民币', '陸幣', 'RMB', 'CNY'],
    HKD: ['港幣', '港元', 'HKD'],
    KRW: ['韓幣', '韓圓', '韓元', 'KRW']
};

/**
 * ========================================================================
 * 語音識別管理類別
 * ========================================================================
 */
class VoiceInputManager {
    constructor() {
        // 檢查瀏覽器支援
        this.isSupported = 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;

        // 語音識別物件
        this.recognition = null;

        // 狀態
        this.isListening = false;

        // 回調函數
        this.onResult = null;
        this.onError = null;
        this.onStart = null;
        this.onEnd = null;

        // 初始化
        if (this.isSupported) {
            this._initRecognition();
        }
    }

    // ========== 初始化方法 ==========

    /**
     * 初始化語音識別
     */
    _initRecognition() {
        // 建立語音識別物件
        const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
        this.recognition = new SpeechRecognition();

        // 設定參數
        this.recognition.continuous = false;       // 單次識別模式
        this.recognition.interimResults = true;    // 顯示中間結果
        this.recognition.lang = 'zh-TW';           // 繁體中文
        this.recognition.maxAlternatives = 3;      // 最多 3 個候選結果

        // 綁定事件
        this.recognition.onstart = () => {
            this.isListening = true;
            console.log('語音識別已啟動');
            if (this.onStart) this.onStart();
        };

        this.recognition.onend = () => {
            this.isListening = false;
            console.log('語音識別已結束');
            if (this.onEnd) this.onEnd();
        };

        this.recognition.onresult = (event) => {
            this._handleResult(event);
        };

        this.recognition.onerror = (event) => {
            console.error('語音識別錯誤:', event.error);
            this.isListening = false;
            if (this.onError) this.onError(event.error);
        };
    }

    /**
     * 處理語音識別結果
     * @param {SpeechRecognitionEvent} event - 識別事件
     */
    _handleResult(event) {
        const results = event.results;
        const lastResult = results[results.length - 1];

        // 取得識別文字
        const transcript = lastResult[0].transcript;
        const isFinal = lastResult.isFinal;
        const confidence = lastResult[0].confidence;

        console.log(`語音識別: "${transcript}" (確定: ${isFinal}, 信心度: ${confidence})`);

        if (isFinal) {
            // 解析語音指令
            const parsed = this.parseVoiceCommand(transcript);

            if (this.onResult) {
                this.onResult({
                    transcript,
                    parsed,
                    confidence
                });
            }
        }
    }

    // ========== 公開方法 ==========

    /**
     * 開始語音識別
     */
    start() {
        if (!this.isSupported) {
            console.error('此瀏覽器不支援語音識別');
            if (this.onError) this.onError('not_supported');
            return false;
        }

        if (this.isListening) {
            console.warn('語音識別已在進行中');
            return false;
        }

        try {
            this.recognition.start();
            return true;
        } catch (error) {
            console.error('啟動語音識別失敗:', error);
            if (this.onError) this.onError(error.message);
            return false;
        }
    }

    /**
     * 停止語音識別
     */
    stop() {
        if (this.recognition && this.isListening) {
            this.recognition.stop();
        }
    }

    /**
     * 切換語音識別狀態
     */
    toggle() {
        if (this.isListening) {
            this.stop();
        } else {
            this.start();
        }
    }

    /**
     * 解析語音指令
     * @param {string} text - 語音文字
     * @returns {object} 解析結果
     */
    parseVoiceCommand(text) {
        const result = {
            originalText: text,
            type: 'expense',          // 預設為支出
            amount: null,
            category: null,
            note: '',
            currency: 'TWD',
            split: null,
            participants: [],
            exchangeRequest: null
        };

        // 清理文字
        const cleanText = text.trim().toLowerCase();

        // 1. 判斷收入或支出
        result.type = this._detectType(cleanText);

        // 2. 提取金額
        result.amount = this._extractAmount(cleanText);

        // 3. 識別消費分類
        result.category = this._detectCategory(cleanText);

        // 4. 識別貨幣
        result.currency = this._detectCurrency(cleanText);

        // 5. 識別分攤資訊
        result.split = this._detectSplit(cleanText);

        // 6. 識別匯率換算請求
        result.exchangeRequest = this._detectExchange(cleanText);

        // 7. 提取參與者
        result.participants = this._extractParticipants(cleanText);

        // 8. 提取備註（移除金額和關鍵字後的文字）
        result.note = this._extractNote(cleanText, result);

        return result;
    }

    // ========== 解析輔助方法 ==========

    /**
     * 判斷收入或支出
     * @param {string} text - 文字
     * @returns {string} 'income' 或 'expense'
     */
    _detectType(text) {
        const incomeKeywords = ['收入', '進帳', '薪水', '薪資', '獎金', '紅包收', '賺', '入帳', '收到'];

        for (const keyword of incomeKeywords) {
            if (text.includes(keyword)) {
                return 'income';
            }
        }

        return 'expense';
    }

    /**
     * 提取金額
     * @param {string} text - 文字
     * @returns {number|null} 金額
     */
    _extractAmount(text) {
        // 匹配數字模式
        const patterns = [
            /(\d+(?:\.\d+)?)\s*(?:元|塊|圓|塊錢|元錢)?/,
            /(?:花了|花|付了|付|給|收|收到|是|共)\s*(\d+(?:\.\d+)?)/,
            /(\d+(?:\.\d+)?)/
        ];

        for (const pattern of patterns) {
            const match = text.match(pattern);
            if (match) {
                return parseFloat(match[1]);
            }
        }

        return null;
    }

    /**
     * 識別消費分類
     * @param {string} text - 文字
     * @returns {string} 分類代碼
     */
    _detectCategory(text) {
        let maxScore = 0;
        let detectedCategory = 'other';

        // 遍歷所有分類
        for (const [category, keywords] of Object.entries(CATEGORY_KEYWORDS)) {
            let score = 0;

            for (const keyword of keywords) {
                if (text.includes(keyword)) {
                    // 關鍵字越長，權重越高
                    score += keyword.length;
                }
            }

            if (score > maxScore) {
                maxScore = score;
                detectedCategory = category;
            }
        }

        return detectedCategory;
    }

    /**
     * 識別貨幣
     * @param {string} text - 文字
     * @returns {string} 貨幣代碼
     */
    _detectCurrency(text) {
        for (const [currency, keywords] of Object.entries(CURRENCY_KEYWORDS)) {
            for (const keyword of keywords) {
                if (text.includes(keyword.toLowerCase())) {
                    return currency;
                }
            }
        }

        return 'TWD'; // 預設台幣
    }

    /**
     * 識別分攤資訊
     * @param {string} text - 文字
     * @returns {object|null} 分攤資訊
     */
    _detectSplit(text) {
        // 檢查是否包含分攤關鍵字
        const splitIndicators = ['分', '攤', '平分', 'AA', '一起', '合', '共'];
        let hasSplitIntent = false;

        for (const indicator of splitIndicators) {
            if (text.includes(indicator)) {
                hasSplitIntent = true;
                break;
            }
        }

        if (!hasSplitIntent) return null;

        // 判斷分攤方式
        let method = 'equal'; // 預設平均分攤

        for (const [splitMethod, keywords] of Object.entries(SPLIT_KEYWORDS)) {
            for (const keyword of keywords) {
                if (text.includes(keyword)) {
                    method = splitMethod;
                    break;
                }
            }
        }

        // 嘗試識別人數
        const countMatch = text.match(/(\d+)\s*(?:個人|人|位)/);
        const count = countMatch ? parseInt(countMatch[1]) : 2;

        return { method, count };
    }

    /**
     * 識別匯率換算請求
     * @param {string} text - 文字
     * @returns {object|null} 換算請求
     */
    _detectExchange(text) {
        const exchangeKeywords = ['換', '換算', '轉換', '多少', '等於', '是多少'];
        let hasExchangeIntent = false;

        for (const keyword of exchangeKeywords) {
            if (text.includes(keyword)) {
                hasExchangeIntent = true;
                break;
            }
        }

        if (!hasExchangeIntent) return null;

        // 識別來源和目標貨幣
        const currencies = [];
        for (const [code, keywords] of Object.entries(CURRENCY_KEYWORDS)) {
            for (const keyword of keywords) {
                if (text.includes(keyword.toLowerCase())) {
                    currencies.push(code);
                    break;
                }
            }
        }

        if (currencies.length >= 2) {
            return {
                from: currencies[0],
                to: currencies[1],
                amount: this._extractAmount(text)
            };
        }

        return null;
    }

    /**
     * 提取參與者
     * @param {string} text - 文字
     * @returns {Array} 參與者名單
     */
    _extractParticipants(text) {
        const participants = [];

        // 匹配「和 XXX」或「跟 XXX」的模式
        const patterns = [
            /(?:和|跟|與|同)\s*(\S+)/g,
            /(\S+)\s*(?:一起|共同)/g
        ];

        for (const pattern of patterns) {
            let match;
            while ((match = pattern.exec(text)) !== null) {
                const name = match[1].replace(/[一起去吃飯分攤付錢]/g, '');
                if (name && name.length <= 5) { // 名字通常不會太長
                    participants.push(name);
                }
            }
        }

        return [...new Set(participants)]; // 去重
    }

    /**
     * 提取備註
     * @param {string} text - 文字
     * @param {object} parsed - 解析結果
     * @returns {string} 備註文字
     */
    _extractNote(text, parsed) {
        let note = text;

        // 移除金額
        if (parsed.amount) {
            note = note.replace(new RegExp(parsed.amount.toString()), '');
        }

        // 移除常見動詞
        const removeWords = ['花了', '花', '付了', '付', '收入', '收到', '買', '買了'];
        for (const word of removeWords) {
            note = note.replace(word, '');
        }

        // 清理空白和標點
        note = note.replace(/\s+/g, ' ').trim();
        note = note.replace(/^[,，、。.]+|[,，、。.]+$/g, '');

        return note;
    }

    // ========== 語音合成（TTS）==========

    /**
     * 語音回饋（文字轉語音）
     * @param {string} text - 要朗讀的文字
     */
    speak(text) {
        if (!('speechSynthesis' in window)) {
            console.warn('此瀏覽器不支援語音合成');
            return;
        }

        // 停止目前的語音
        speechSynthesis.cancel();

        // 建立語音
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = 'zh-TW';
        utterance.rate = 1.0;
        utterance.pitch = 1.0;

        // 播放
        speechSynthesis.speak(utterance);
    }

    /**
     * 確認記錄語音回饋
     * @param {object} record - 記錄物件
     */
    confirmRecord(record) {
        const categoryName = CATEGORIES.expense[record.category]?.name || record.category;
        const typeText = record.type === 'income' ? '收入' : '支出';

        const message = `已記錄${typeText}${record.amount}元，分類為${categoryName}`;
        this.speak(message);
    }
}

// ========== 匯出全域實例 ==========
const voiceInput = new VoiceInputManager();

// 掛載到 window 物件
if (typeof window !== 'undefined') {
    window.voiceInput = voiceInput;
}
