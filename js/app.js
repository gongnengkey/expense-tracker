/**
 * ========================================================================
 * 網頁記帳程序 - 主應用程式
 * ========================================================================
 * 檔案說明：應用程式主入口，處理 UI 互動和業務邏輯
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== 分類定義 ==========
const CATEGORIES = {
    // 支出分類
    expense: {
        food: { name: '餐飲', icon: 'fas fa-utensils', color: '#ff9a56' },
        transport: { name: '交通', icon: 'fas fa-bus', color: '#05a8aa' },
        shopping: { name: '購物', icon: 'fas fa-shopping-bag', color: '#ff6b9d' },
        entertainment: { name: '娛樂', icon: 'fas fa-gamepad', color: '#9b59b6' },
        housing: { name: '居住', icon: 'fas fa-home', color: '#27ae60' },
        medical: { name: '醫療', icon: 'fas fa-medkit', color: '#e74c3c' },
        education: { name: '教育', icon: 'fas fa-graduation-cap', color: '#3498db' },
        other: { name: '其他', icon: 'fas fa-ellipsis-h', color: '#7f8c8d' }
    },
    // 收入分類
    income: {
        salary: { name: '薪資', icon: 'fas fa-briefcase', color: '#48bb78' },
        bonus: { name: '獎金', icon: 'fas fa-gift', color: '#48bb78' },
        investment: { name: '投資', icon: 'fas fa-chart-line', color: '#48bb78' },
        other: { name: '其他', icon: 'fas fa-ellipsis-h', color: '#48bb78' }
    }
};

/**
 * ========================================================================
 * 主應用程式類別
 * ========================================================================
 */
class ExpenseApp {
    constructor() {
        // 目前狀態
        this.currentType = 'expense';        // 目前記錄類型
        this.currentCategory = 'food';       // 目前選擇分類
        this.currentPeriod = 'month';        // 目前篩選期間
        this.editingRecordId = null;         // 正在編輯的記錄 ID

        // 分攤相關狀態
        this.splitParticipants = [];         // 分攤參與者列表
        this.splitMethod = 'equal';          // 分攤方式

        // DOM 元素快取
        this.elements = {};

        // 初始化應用程式
        this.init();
    }

    // ========== 初始化方法 ==========

    /**
     * 應用程式初始化
     */
    init() {
        console.log('初始化記帳程式...');

        // 快取 DOM 元素
        this._cacheElements();

        // 綁定事件監聽
        this._bindEvents();

        // 載入設定
        this._loadSettings();

        // 設定今日日期為預設值
        this._setDefaultDate();

        // 初始化分攤參與者
        this._initSplitParticipants();

        // 渲染記錄列表
        this.renderRecords();

        // 更新統計
        this.updateStats();

        console.log('記帳程式初始化完成！');
    }

    /**
     * 快取常用 DOM 元素
     */
    _cacheElements() {
        this.elements = {
            // 主要區塊
            app: document.getElementById('app'),
            recordsList: document.getElementById('recordsList'),

            // 統計數據
            totalBalance: document.getElementById('totalBalance'),
            totalIncome: document.getElementById('totalIncome'),
            totalExpense: document.getElementById('totalExpense'),
            currencySelect: document.getElementById('currencySelect'),

            // 彈窗
            modalAddRecord: document.getElementById('modalAddRecord'),
            modalExchange: document.getElementById('modalExchange'),
            modalSplit: document.getElementById('modalSplit'),
            modalSettings: document.getElementById('modalSettings'),

            // 記錄表單
            inputAmount: document.getElementById('inputAmount'),
            inputCurrency: document.getElementById('inputCurrency'),
            inputDate: document.getElementById('inputDate'),
            inputNote: document.getElementById('inputNote'),
            categoryGrid: document.getElementById('categoryGrid'),

            // 匯率換算
            fromCurrency: document.getElementById('fromCurrency'),
            fromAmount: document.getElementById('fromAmount'),
            toCurrency: document.getElementById('toCurrency'),
            toAmount: document.getElementById('toAmount'),
            rateInfo: document.getElementById('rateInfo'),

            // 分攤
            splitTotalAmount: document.getElementById('splitTotalAmount'),
            participantsList: document.getElementById('participantsList'),
            settlementResult: document.getElementById('settlementResult'),

            // 設定
            settingMainCurrency: document.getElementById('settingMainCurrency'),
            settingDarkMode: document.getElementById('settingDarkMode'),

            // Toast 容器
            toastContainer: document.getElementById('toastContainer')
        };
    }

    /**
     * 綁定事件監聽器
     */
    _bindEvents() {
        // ========== 快速操作按鈕 ==========
        document.getElementById('btnAddRecord')?.addEventListener('click', () => {
            this.openAddRecordModal();
        });

        document.getElementById('btnSplit')?.addEventListener('click', () => {
            this.openModal('modalSplit');
        });

        document.getElementById('btnExchange')?.addEventListener('click', () => {
            this.openModal('modalExchange');
            this.updateExchangeRate();
        });

        document.getElementById('btnSettings')?.addEventListener('click', () => {
            this.openModal('modalSettings');
        });

        // ========== 標籤頁切換 ==========
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchTab(e.currentTarget.dataset.tab);
            });
        });

        // ========== 日期篩選 ==========
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const period = e.currentTarget.dataset.period;
                this.setFilterPeriod(period);
            });
        });

        // ========== 新增記錄彈窗 ==========
        // 類型切換（收入/支出）
        document.querySelectorAll('.type-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.switchRecordType(e.currentTarget.dataset.type);
            });
        });

        // 分類選擇
        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.selectCategory(e.currentTarget.dataset.category);
            });
        });

        // 儲存記錄
        document.getElementById('btnSaveRecord')?.addEventListener('click', () => {
            this.saveRecord();
        });

        // 取消
        document.getElementById('btnCancelRecord')?.addEventListener('click', () => {
            this.closeModal('modalAddRecord');
        });

        // ========== 彈窗關閉 ==========
        // 點擊遮罩關閉
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) this.closeModal(modal.id);
            });
        });

        // 關閉按鈕
        document.querySelectorAll('.btn-close').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const modal = e.target.closest('.modal');
                if (modal) this.closeModal(modal.id);
            });
        });

        // ========== 匯率換算 ==========
        this.elements.fromAmount?.addEventListener('input', () => {
            this.calculateExchange();
        });

        this.elements.fromCurrency?.addEventListener('change', () => {
            this.updateExchangeRate();
        });

        this.elements.toCurrency?.addEventListener('change', () => {
            this.updateExchangeRate();
        });

        document.getElementById('btnSwapCurrency')?.addEventListener('click', () => {
            this.swapCurrencies();
        });

        document.getElementById('btnRefreshRate')?.addEventListener('click', () => {
            this.refreshExchangeRate();
        });

        // ========== 分攤功能 ==========
        document.getElementById('btnAddParticipant')?.addEventListener('click', () => {
            this.addParticipant();
        });

        document.querySelectorAll('.method-btn').forEach(btn => {
            btn.addEventListener('click', (e) => {
                this.setSplitMethod(e.currentTarget.dataset.method);
            });
        });

        document.getElementById('btnCalculateSplit')?.addEventListener('click', () => {
            this.calculateSplit();
        });

        document.getElementById('btnCancelSplit')?.addEventListener('click', () => {
            this.closeModal('modalSplit');
        });

        document.getElementById('btnAddGroup')?.addEventListener('click', () => {
            this.openModal('modalSplit');
        });

        // ========== 設定 ==========
        this.elements.settingDarkMode?.addEventListener('change', (e) => {
            this.toggleDarkMode(e.target.checked);
        });

        this.elements.settingMainCurrency?.addEventListener('change', (e) => {
            this.setMainCurrency(e.target.value);
        });

        document.getElementById('btnExportData')?.addEventListener('click', () => {
            this.exportData();
        });

        document.getElementById('btnImportData')?.addEventListener('click', () => {
            this.importData();
        });

        document.getElementById('btnClearData')?.addEventListener('click', () => {
            this.clearAllData();
        });

        // ========== 貨幣選擇 ==========
        this.elements.currencySelect?.addEventListener('change', (e) => {
            this.setMainCurrency(e.target.value);
            this.updateStats();
        });
    }

    /**
     * 載入應用設定
     */
    _loadSettings() {
        const settings = storage.getSettings();

        if (settings) {
            // 套用深色模式
            if (settings.darkMode) {
                document.body.setAttribute('data-theme', 'dark');
                if (this.elements.settingDarkMode) {
                    this.elements.settingDarkMode.checked = true;
                }
            }

            // 設定主要貨幣
            if (this.elements.currencySelect) {
                this.elements.currencySelect.value = settings.mainCurrency || 'TWD';
            }
            if (this.elements.settingMainCurrency) {
                this.elements.settingMainCurrency.value = settings.mainCurrency || 'TWD';
            }
        }
    }

    /**
     * 設定預設日期為今天
     */
    _setDefaultDate() {
        if (this.elements.inputDate) {
            const today = new Date().toISOString().split('T')[0];
            this.elements.inputDate.value = today;
        }
    }

    /**
     * 初始化分攤參與者
     */
    _initSplitParticipants() {
        // 預設兩個參與者
        this.splitParticipants = [
            { id: this._generateId(), name: '我' },
            { id: this._generateId(), name: '朋友' }
        ];
        this.renderParticipants();
    }

    // ========== 記錄管理方法 ==========

    /**
     * 開啟新增記錄彈窗
     * @param {object} record - 選填，編輯時傳入現有記錄
     */
    openAddRecordModal(record = null) {
        // 重置表單
        this.elements.inputAmount.value = '';
        this.elements.inputNote.value = '';
        this._setDefaultDate();

        // 如果是編輯模式
        if (record) {
            this.editingRecordId = record.id;
            this.elements.inputAmount.value = record.amount;
            this.elements.inputNote.value = record.note || '';
            this.elements.inputDate.value = record.date;
            this.elements.inputCurrency.value = record.currency || 'TWD';
            this.switchRecordType(record.type);
            this.selectCategory(record.category);
        } else {
            this.editingRecordId = null;
            this.switchRecordType('expense');
            this.selectCategory('food');
        }

        this.openModal('modalAddRecord');

        // 聚焦到金額輸入框
        setTimeout(() => {
            this.elements.inputAmount.focus();
        }, 300);
    }

    /**
     * 切換記錄類型（收入/支出）
     * @param {string} type - 'income' 或 'expense'
     */
    switchRecordType(type) {
        this.currentType = type;

        // 更新按鈕狀態
        document.querySelectorAll('.type-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.type === type) {
                btn.classList.add('active');
            }
        });

        // 更新分類選項
        this.updateCategoryGrid();
    }

    /**
     * 更新分類選擇格
     */
    updateCategoryGrid() {
        const categories = CATEGORIES[this.currentType];
        const grid = this.elements.categoryGrid;

        if (!grid) return;

        grid.innerHTML = '';

        Object.entries(categories).forEach(([key, cat]) => {
            const btn = document.createElement('button');
            btn.className = 'category-btn';
            btn.dataset.category = key;
            btn.innerHTML = `
                <i class="${cat.icon}"></i>
                <span>${cat.name}</span>
            `;

            if (key === this.currentCategory ||
                (this.currentType === 'income' && key === 'salary')) {
                btn.classList.add('active');
                this.currentCategory = key;
            }

            btn.addEventListener('click', () => {
                this.selectCategory(key);
            });

            grid.appendChild(btn);
        });
    }

    /**
     * 選擇分類
     * @param {string} category - 分類代碼
     */
    selectCategory(category) {
        this.currentCategory = category;

        document.querySelectorAll('.category-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.category === category) {
                btn.classList.add('active');
            }
        });
    }

    /**
     * 儲存記錄
     */
    saveRecord() {
        // 取得表單資料
        const amount = parseFloat(this.elements.inputAmount.value);
        const date = this.elements.inputDate.value;
        const note = this.elements.inputNote.value;
        const currency = this.elements.inputCurrency.value;

        // 驗證
        if (!amount || amount <= 0) {
            this.showToast('請輸入有效金額', 'error');
            return;
        }

        if (!date) {
            this.showToast('請選擇日期', 'error');
            return;
        }

        // 建立記錄物件
        const recordData = {
            type: this.currentType,
            amount,
            currency,
            category: this.currentCategory,
            date,
            note
        };

        // 儲存
        if (this.editingRecordId) {
            // 更新現有記錄
            storage.updateRecord(this.editingRecordId, recordData);
            this.showToast('記錄已更新', 'success');
        } else {
            // 新增記錄
            storage.addRecord(recordData);
            this.showToast('記錄已儲存', 'success');
        }

        // 關閉彈窗
        this.closeModal('modalAddRecord');

        // 重新渲染
        this.renderRecords();
        this.updateStats();
    }

    /**
     * 刪除記錄
     * @param {string} id - 記錄 ID
     */
    deleteRecord(id) {
        if (confirm('確定要刪除這筆記錄嗎？')) {
            storage.deleteRecord(id);
            this.showToast('記錄已刪除', 'success');
            this.renderRecords();
            this.updateStats();
        }
    }

    /**
     * 渲染記錄列表
     */
    renderRecords() {
        const container = this.elements.recordsList;
        if (!container) return;

        // 取得篩選條件
        const { startDate, endDate } = this._getFilterDates();

        // 篩選記錄
        const records = storage.filterRecords({ startDate, endDate });

        // 清空容器
        container.innerHTML = '';

        if (records.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <i class="fas fa-receipt"></i>
                    <p>還沒有任何記錄</p>
                    <p class="hint">點擊「記一筆」開始記帳吧！</p>
                </div>
            `;
            return;
        }

        // 依日期分組
        const groupedRecords = this._groupRecordsByDate(records);

        // 渲染分組
        Object.entries(groupedRecords).forEach(([date, dayRecords]) => {
            // 日期標題
            const dateHeader = document.createElement('div');
            dateHeader.className = 'date-header';
            dateHeader.textContent = this._formatDate(date);
            container.appendChild(dateHeader);

            // 該日期的記錄
            dayRecords.forEach(record => {
                const item = this._createRecordItem(record);
                container.appendChild(item);
            });
        });
    }

    /**
     * 建立記錄項目元素
     * @param {object} record - 記錄物件
     * @returns {HTMLElement} 記錄項目元素
     */
    _createRecordItem(record) {
        const categories = CATEGORIES[record.type];
        const category = categories[record.category] || categories.other;

        const item = document.createElement('div');
        item.className = 'record-item';
        item.dataset.id = record.id;

        item.innerHTML = `
            <div class="record-icon ${record.type === 'income' ? 'income' : record.category}">
                <i class="${category.icon}"></i>
            </div>
            <div class="record-info">
                <div class="record-category">${category.name}</div>
                <div class="record-note">${record.note || '無備註'}</div>
            </div>
            <div class="record-amount-wrapper">
                <div class="record-amount ${record.type}">
                    ${record.type === 'income' ? '+' : '-'}$${this._formatNumber(record.amount)}
                </div>
                <div class="record-date">${record.currency || 'TWD'}</div>
            </div>
        `;

        // 點擊編輯
        item.addEventListener('click', () => {
            this.openAddRecordModal(record);
        });

        // 長按刪除（手機）
        let pressTimer;
        item.addEventListener('touchstart', () => {
            pressTimer = setTimeout(() => {
                this.deleteRecord(record.id);
            }, 800);
        });
        item.addEventListener('touchend', () => {
            clearTimeout(pressTimer);
        });

        // 右鍵刪除（桌面）
        item.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            this.deleteRecord(record.id);
        });

        return item;
    }

    /**
     * 依日期分組記錄
     * @param {Array} records - 記錄陣列
     * @returns {object} 分組後的物件
     */
    _groupRecordsByDate(records) {
        return records.reduce((groups, record) => {
            const date = record.date;
            if (!groups[date]) {
                groups[date] = [];
            }
            groups[date].push(record);
            return groups;
        }, {});
    }

    // ========== 統計方法 ==========

    /**
     * 更新統計數據
     */
    updateStats() {
        const { startDate, endDate } = this._getFilterDates();
        const stats = storage.calculateStats(startDate, endDate);

        // 更新顯示
        if (this.elements.totalBalance) {
            this.elements.totalBalance.textContent =
                `$${this._formatNumber(stats.balance)}`;
        }

        if (this.elements.totalIncome) {
            this.elements.totalIncome.textContent =
                `$${this._formatNumber(stats.totalIncome)}`;
        }

        if (this.elements.totalExpense) {
            this.elements.totalExpense.textContent =
                `$${this._formatNumber(stats.totalExpense)}`;
        }
    }

    /**
     * 設定篩選期間
     * @param {string} period - 期間代碼
     */
    setFilterPeriod(period) {
        this.currentPeriod = period;

        // 更新按鈕狀態
        document.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.period === period) {
                btn.classList.add('active');
            }
        });

        // 重新渲染
        this.renderRecords();
        this.updateStats();
    }

    /**
     * 取得篩選日期範圍
     * @returns {object} {startDate, endDate}
     */
    _getFilterDates() {
        const today = new Date();
        let startDate, endDate;

        endDate = today.toISOString().split('T')[0];

        switch (this.currentPeriod) {
            case 'day':
                startDate = endDate;
                break;
            case 'week':
                const weekStart = new Date(today);
                weekStart.setDate(today.getDate() - today.getDay());
                startDate = weekStart.toISOString().split('T')[0];
                break;
            case 'month':
            default:
                startDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
                break;
        }

        return { startDate, endDate };
    }

    // ========== 匯率換算方法 ==========

    /**
     * 更新匯率顯示
     */
    updateExchangeRate() {
        const from = this.elements.fromCurrency.value;
        const to = this.elements.toCurrency.value;
        const rate = currency.getRate(from, to);

        if (rate) {
            this.elements.rateInfo.textContent =
                `1 ${from} = ${rate.toFixed(4)} ${to}`;
        }

        this.calculateExchange();
    }

    /**
     * 計算匯率換算
     */
    calculateExchange() {
        const amount = parseFloat(this.elements.fromAmount.value) || 0;
        const from = this.elements.fromCurrency.value;
        const to = this.elements.toCurrency.value;

        const result = currency.convert(amount, from, to);

        if (result.success) {
            this.elements.toAmount.value = result.convertedAmount;
        }
    }

    /**
     * 交換貨幣
     */
    swapCurrencies() {
        const fromValue = this.elements.fromCurrency.value;
        const toValue = this.elements.toCurrency.value;

        this.elements.fromCurrency.value = toValue;
        this.elements.toCurrency.value = fromValue;

        this.updateExchangeRate();
    }

    /**
     * 重新整理匯率
     */
    async refreshExchangeRate() {
        const btn = document.getElementById('btnRefreshRate');
        if (btn) {
            btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i>';
        }

        const result = await currency.fetchRates();

        if (btn) {
            btn.innerHTML = '<i class="fas fa-sync-alt"></i>';
        }

        if (result.success) {
            this.showToast('匯率已更新', 'success');
            this.updateExchangeRate();
        } else {
            this.showToast(result.error || '更新失敗', 'error');
        }
    }

    // ========== 分攤功能方法 ==========

    /**
     * 新增參與者
     */
    addParticipant() {
        const newParticipant = {
            id: this._generateId(),
            name: `參與者 ${this.splitParticipants.length + 1}`
        };

        this.splitParticipants.push(newParticipant);
        this.renderParticipants();
    }

    /**
     * 移除參與者
     * @param {string} id - 參與者 ID
     */
    removeParticipant(id) {
        if (this.splitParticipants.length <= 2) {
            this.showToast('至少需要兩位參與者', 'error');
            return;
        }

        this.splitParticipants = this.splitParticipants.filter(p => p.id !== id);
        this.renderParticipants();
    }

    /**
     * 渲染參與者列表
     */
    renderParticipants() {
        const container = this.elements.participantsList;
        if (!container) return;

        container.innerHTML = '';

        this.splitParticipants.forEach((participant, index) => {
            const item = document.createElement('div');
            item.className = 'participant-item';
            item.innerHTML = `
                <div class="participant-avatar">${participant.name.charAt(0)}</div>
                <div class="participant-name">
                    <input type="text" value="${participant.name}" 
                           data-id="${participant.id}" 
                           placeholder="輸入姓名">
                </div>
                ${this.splitMethod === 'ratio' ? `
                    <div class="participant-amount">
                        <input type="number" value="1" 
                               data-id="${participant.id}" 
                               data-type="ratio"
                               placeholder="比例">
                    </div>
                ` : ''}
                ${this.splitMethod === 'custom' ? `
                    <div class="participant-amount">
                        <input type="number" value="" 
                               data-id="${participant.id}" 
                               data-type="amount"
                               placeholder="金額">
                    </div>
                ` : ''}
                <button class="btn-remove-participant" data-id="${participant.id}">
                    <i class="fas fa-times"></i>
                </button>
            `;

            // 名稱輸入事件
            const nameInput = item.querySelector('input[type="text"]');
            nameInput?.addEventListener('change', (e) => {
                const p = this.splitParticipants.find(p => p.id === e.target.dataset.id);
                if (p) p.name = e.target.value;
            });

            // 刪除按鈕事件
            const removeBtn = item.querySelector('.btn-remove-participant');
            removeBtn?.addEventListener('click', () => {
                this.removeParticipant(participant.id);
            });

            container.appendChild(item);
        });
    }

    /**
     * 設定分攤方式
     * @param {string} method - 分攤方式
     */
    setSplitMethod(method) {
        this.splitMethod = method;

        document.querySelectorAll('.method-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.method === method) {
                btn.classList.add('active');
            }
        });

        this.renderParticipants();
    }

    /**
     * 計算分攤
     */
    calculateSplit() {
        const totalAmount = parseFloat(this.elements.splitTotalAmount.value);

        if (!totalAmount || totalAmount <= 0) {
            this.showToast('請輸入有效金額', 'error');
            return;
        }

        // 收集參與者資料
        const participants = this.splitParticipants.map(p => {
            const item = document.querySelector(`input[data-id="${p.id}"][type="text"]`);
            const ratioInput = document.querySelector(`input[data-id="${p.id}"][data-type="ratio"]`);
            const amountInput = document.querySelector(`input[data-id="${p.id}"][data-type="amount"]`);

            return {
                id: p.id,
                name: item?.value || p.name,
                ratio: parseFloat(ratioInput?.value) || 1,
                customAmount: parseFloat(amountInput?.value) || 0
            };
        });

        // 計算分攤
        let result;
        switch (this.splitMethod) {
            case 'ratio':
                result = splitCalculator.calculateByRatio(totalAmount, participants);
                break;
            case 'custom':
                result = splitCalculator.calculateCustom(totalAmount, participants);
                break;
            default:
                result = splitCalculator.calculateEqual(totalAmount, participants);
        }

        // 顯示結果
        this.displaySplitResult(result);
    }

    /**
     * 顯示分攤結果
     * @param {object} result - 分攤結果
     */
    displaySplitResult(result) {
        const container = this.elements.settlementResult;
        if (!container) return;

        if (!result.success) {
            container.innerHTML = `<div class="error">${result.error}</div>`;
            return;
        }

        let html = '<div class="settlement-header">分攤結果</div>';

        result.shares.forEach(share => {
            html += `
                <div class="settlement-item">
                    <span class="settlement-name">${share.name}</span>
                    <span class="settlement-amount">$${share.amount.toFixed(2)}</span>
                    <span class="settlement-ratio">(${share.ratio.toFixed(1)}%)</span>
                </div>
            `;
        });

        if (result.method === 'custom' && !result.isBalanced) {
            html += `
                <div class="settlement-warning">
                    <i class="fas fa-exclamation-triangle"></i>
                    ${result.summary}
                </div>
            `;
        }

        container.innerHTML = html;
        container.style.display = 'block';
    }

    // ========== 設定方法 ==========

    /**
     * 切換深色模式
     * @param {boolean} enabled - 是否啟用
     */
    toggleDarkMode(enabled) {
        if (enabled) {
            document.body.setAttribute('data-theme', 'dark');
        } else {
            document.body.removeAttribute('data-theme');
        }

        storage.updateSetting('darkMode', enabled);
    }

    /**
     * 設定主要貨幣
     * @param {string} currency - 貨幣代碼
     */
    setMainCurrency(currencyCode) {
        storage.updateSetting('mainCurrency', currencyCode);

        // 同步更新所有貨幣選擇器
        if (this.elements.currencySelect) {
            this.elements.currencySelect.value = currencyCode;
        }
        if (this.elements.settingMainCurrency) {
            this.elements.settingMainCurrency.value = currencyCode;
        }
    }

    /**
     * 匯出資料
     */
    exportData() {
        const data = storage.exportAllData();
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);

        const a = document.createElement('a');
        a.href = url;
        a.download = `記帳資料_${new Date().toISOString().split('T')[0]}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        this.showToast('資料已匯出', 'success');
    }

    /**
     * 匯入資料
     */
    importData() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';

        input.addEventListener('change', (e) => {
            const file = e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const success = storage.importData(event.target.result);

                if (success) {
                    this.showToast('資料已匯入', 'success');
                    this.renderRecords();
                    this.updateStats();
                    this._loadSettings();
                } else {
                    this.showToast('匯入失敗，請檢查檔案格式', 'error');
                }
            };
            reader.readAsText(file);
        });

        input.click();
    }

    /**
     * 清除所有資料
     */
    clearAllData() {
        if (confirm('確定要清除所有資料嗎？此操作無法復原！')) {
            if (confirm('再次確認：所有記帳記錄將被永久刪除！')) {
                storage.clearAllData();
                this.showToast('所有資料已清除', 'success');
                this.renderRecords();
                this.updateStats();
                this._loadSettings();
            }
        }
    }

    // ========== 標籤頁方法 ==========

    /**
     * 切換標籤頁
     * @param {string} tabId - 標籤頁 ID
     */
    switchTab(tabId) {
        // 更新按鈕狀態
        document.querySelectorAll('.tab-btn').forEach(btn => {
            btn.classList.remove('active');
            if (btn.dataset.tab === tabId) {
                btn.classList.add('active');
            }
        });

        // 更新面板顯示
        document.querySelectorAll('.tab-panel').forEach(panel => {
            panel.classList.remove('active');
            if (panel.id === `panel-${tabId}`) {
                panel.classList.add('active');
            }
        });
    }

    // ========== 彈窗方法 ==========

    /**
     * 開啟彈窗
     * @param {string} modalId - 彈窗 ID
     */
    openModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.add('active');
            document.body.style.overflow = 'hidden';
        }
    }

    /**
     * 關閉彈窗
     * @param {string} modalId - 彈窗 ID
     */
    closeModal(modalId) {
        const modal = document.getElementById(modalId);
        if (modal) {
            modal.classList.remove('active');
            document.body.style.overflow = '';
        }
    }

    // ========== 通知方法 ==========

    /**
     * 顯示 Toast 通知
     * @param {string} message - 訊息內容
     * @param {string} type - 類型：success, error, info
     */
    showToast(message, type = 'info') {
        const container = this.elements.toastContainer;
        if (!container) return;

        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        toast.innerHTML = `
            <i class="fas ${type === 'success' ? 'fa-check-circle' :
                type === 'error' ? 'fa-times-circle' :
                    'fa-info-circle'}"></i>
            <span>${message}</span>
        `;

        container.appendChild(toast);

        // 3 秒後自動移除
        setTimeout(() => {
            toast.style.animation = 'slideUp 0.3s ease';
            setTimeout(() => {
                toast.remove();
            }, 300);
        }, 3000);
    }

    // ========== 輔助方法 ==========

    /**
     * 格式化數字
     * @param {number} num - 數字
     * @returns {string} 格式化後的字串
     */
    _formatNumber(num) {
        return num.toLocaleString('zh-TW', {
            minimumFractionDigits: 0,
            maximumFractionDigits: 2
        });
    }

    /**
     * 格式化日期
     * @param {string} dateStr - 日期字串
     * @returns {string} 格式化後的日期
     */
    _formatDate(dateStr) {
        const date = new Date(dateStr);
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(today.getDate() - 1);

        if (dateStr === today.toISOString().split('T')[0]) {
            return '今天';
        } else if (dateStr === yesterday.toISOString().split('T')[0]) {
            return '昨天';
        } else {
            return date.toLocaleDateString('zh-TW', {
                month: 'long',
                day: 'numeric',
                weekday: 'short'
            });
        }
    }

    /**
     * 產生唯一識別碼
     * @returns {string} UUID
     */
    _generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }
}

// ========== 應用程式啟動 ==========
// 等待 DOM 載入完成後初始化
document.addEventListener('DOMContentLoaded', () => {
    // 建立應用程式實例
    window.app = new ExpenseApp();

    // ========== 初始化進階功能 ==========
    initVoiceFeature();
    initCameraFeature();
    initAccountFeature();
    initChartFeature();
});

// 添加 slideUp 動畫
const style = document.createElement('style');
style.textContent = `
    @keyframes slideUp {
        from { opacity: 1; transform: translateY(0); }
        to { opacity: 0; transform: translateY(-20px); }
    }
`;
document.head.appendChild(style);

// ========================================================================
// 語音輸入功能整合
// ========================================================================
function initVoiceFeature() {
    const btnVoice = document.getElementById('btnVoiceInput');
    const voiceOverlay = document.getElementById('voiceOverlay');
    const voiceText = document.getElementById('voiceText');
    const btnCancelVoice = document.getElementById('btnCancelVoice');

    if (!btnVoice || !voiceInput) return;

    // 點擊語音按鈕
    btnVoice.addEventListener('click', () => {
        if (!voiceInput.isSupported) {
            window.app.showToast('您的瀏覽器不支援語音輸入', 'error');
            return;
        }

        // 顯示語音覆蓋層
        voiceOverlay?.classList.add('active');
        btnVoice.classList.add('listening');

        // 開始語音識別
        voiceInput.start();
    });

    // 取消語音
    btnCancelVoice?.addEventListener('click', () => {
        voiceInput.stop();
        voiceOverlay?.classList.remove('active');
        btnVoice.classList.remove('listening');
    });

    // 語音識別開始
    voiceInput.onStart = () => {
        if (voiceText) voiceText.textContent = '正在聆聽...';
    };

    // 語音識別結束
    voiceInput.onEnd = () => {
        voiceOverlay?.classList.remove('active');
        btnVoice.classList.remove('listening');
    };

    // 語音識別結果
    voiceInput.onResult = (result) => {
        console.log('語音識別結果:', result);

        // 更新顯示文字
        if (voiceText) voiceText.textContent = `"${result.transcript}"`;

        // 處理識別結果
        setTimeout(() => {
            voiceOverlay?.classList.remove('active');
            btnVoice.classList.remove('listening');

            const parsed = result.parsed;

            // 如果有金額，自動填入新增記錄表單
            if (parsed.amount) {
                // 開啟新增記錄彈窗
                window.app.openAddRecordModal();

                // 填入資料
                setTimeout(() => {
                    const inputAmount = document.getElementById('inputAmount');
                    const inputNote = document.getElementById('inputNote');

                    if (inputAmount) inputAmount.value = parsed.amount;
                    if (inputNote) inputNote.value = parsed.note || result.transcript;

                    // 選擇分類
                    if (parsed.category) {
                        window.app.selectCategory(parsed.category);
                    }

                    // 選擇類型
                    if (parsed.type) {
                        window.app.switchRecordType(parsed.type);
                    }

                    window.app.showToast(`已識別：${parsed.amount}元 ${CATEGORIES.expense[parsed.category]?.name || ''}`, 'success');
                }, 400);
            } else {
                window.app.showToast('未識別到金額，請再試一次', 'error');
            }
        }, 1000);
    };

    // 語音識別錯誤
    voiceInput.onError = (error) => {
        voiceOverlay?.classList.remove('active');
        btnVoice.classList.remove('listening');

        if (error === 'not-allowed') {
            window.app.showToast('請允許麥克風權限', 'error');
        } else {
            window.app.showToast('語音識別失敗', 'error');
        }
    };

    console.log('語音功能已初始化');
}

// ========================================================================
// 相機頭像功能整合
// ========================================================================
function initCameraFeature() {
    const btnTakePhoto = document.getElementById('btnTakePhoto');
    const btnUploadPhoto = document.getElementById('btnUploadPhoto');
    const modalCamera = document.getElementById('modalCamera');
    const cameraVideo = document.getElementById('cameraVideo');
    const cameraCanvas = document.getElementById('cameraCanvas');
    const cameraPreview = document.getElementById('cameraPreview');
    const btnCapture = document.getElementById('btnCapture');
    const btnRetake = document.getElementById('btnRetake');
    const btnSwitchCamera = document.getElementById('btnSwitchCamera');
    const btnUsePhoto = document.getElementById('btnUsePhoto');
    const btnCancelCamera = document.getElementById('btnCancelCamera');
    const newAvatarPreview = document.getElementById('newAvatarPreview');
    const avatarStyleOptions = document.getElementById('avatarStyleOptions');

    if (!camera) return;

    // 初始化相機
    camera.init(cameraVideo, cameraCanvas, cameraPreview);

    // 渲染風格選項
    if (avatarStyleOptions) {
        const styles = camera.getAvailableStyles();
        avatarStyleOptions.innerHTML = styles.map(s => `
            <button class="style-btn ${s.key === 'normal' ? 'active' : ''}" data-style="${s.key}">
                <i class="${s.icon}"></i>
                <span>${s.name}</span>
            </button>
        `).join('');

        // 風格點擊事件
        avatarStyleOptions.querySelectorAll('.style-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                avatarStyleOptions.querySelectorAll('.style-btn').forEach(b => b.classList.remove('active'));
                btn.classList.add('active');

                const style = btn.dataset.style;
                if (camera.capturedImage) {
                    await camera.applyStyle(style);
                }
            });
        });
    }

    // 點擊拍照按鈕
    btnTakePhoto?.addEventListener('click', async () => {
        window.app.openModal('modalCamera');
        await camera.start();

        // 顯示拍照控制
        if (btnCapture) btnCapture.style.display = 'flex';
        if (btnRetake) btnRetake.style.display = 'none';
        if (btnUsePhoto) btnUsePhoto.style.display = 'none';
        if (cameraVideo) cameraVideo.style.display = 'block';
        if (cameraPreview) cameraPreview.style.display = 'none';
    });

    // 上傳照片
    btnUploadPhoto?.addEventListener('click', async () => {
        try {
            const image = await camera.uploadFromFile();
            if (newAvatarPreview) {
                newAvatarPreview.innerHTML = `<img src="${image}" alt="頭像">`;
            }
            window.app.showToast('照片已上傳', 'success');
        } catch (error) {
            console.error('上傳失敗:', error);
        }
    });

    // 拍攝照片
    btnCapture?.addEventListener('click', () => {
        const image = camera.capture();
        if (image) {
            // 停止相機
            camera.stop();

            // 切換顯示
            if (cameraVideo) cameraVideo.style.display = 'none';
            if (cameraPreview) {
                cameraPreview.style.display = 'block';
                cameraPreview.src = image;
            }
            if (btnCapture) btnCapture.style.display = 'none';
            if (btnRetake) btnRetake.style.display = 'flex';
            if (btnUsePhoto) btnUsePhoto.style.display = 'flex';
        }
    });

    // 重拍
    btnRetake?.addEventListener('click', async () => {
        await camera.start();
        if (cameraVideo) cameraVideo.style.display = 'block';
        if (cameraPreview) cameraPreview.style.display = 'none';
        if (btnCapture) btnCapture.style.display = 'flex';
        if (btnRetake) btnRetake.style.display = 'none';
        if (btnUsePhoto) btnUsePhoto.style.display = 'none';
    });

    // 切換前後鏡頭
    btnSwitchCamera?.addEventListener('click', async () => {
        await camera.switchCamera();
    });

    // 使用照片
    btnUsePhoto?.addEventListener('click', () => {
        const image = camera.capturedImage;
        if (image && newAvatarPreview) {
            newAvatarPreview.innerHTML = `<img src="${image}" alt="頭像">`;
        }
        window.app.closeModal('modalCamera');
        window.app.showToast('頭像已設定', 'success');
    });

    // 取消相機
    btnCancelCamera?.addEventListener('click', () => {
        camera.stop();
        window.app.closeModal('modalCamera');
    });

    // 關閉彈窗時停止相機
    modalCamera?.querySelector('.modal-overlay')?.addEventListener('click', () => {
        camera.stop();
    });

    console.log('相機功能已初始化');
}

// ========================================================================
// 多帳戶功能整合
// ========================================================================
function initAccountFeature() {
    const btnUserAvatar = document.getElementById('btnUserAvatar');
    const userAvatarImg = document.getElementById('userAvatarImg');
    const avatarPlaceholder = document.getElementById('avatarPlaceholder');
    const modalAccount = document.getElementById('modalAccount');
    const accountList = document.getElementById('accountList');
    const btnAddAccount = document.getElementById('btnAddAccount');
    const modalNewAccount = document.getElementById('modalNewAccount');
    const inputAccountName = document.getElementById('inputAccountName');
    const btnSaveNewAccount = document.getElementById('btnSaveNewAccount');
    const btnCancelNewAccount = document.getElementById('btnCancelNewAccount');

    if (!accountManager) return;

    // 初始化帳戶管理
    accountManager.init().then(() => {
        updateAvatarDisplay();
        renderAccountList();
    });

    // 更新頭像顯示
    function updateAvatarDisplay() {
        const user = accountManager.getCurrentUser();
        if (user) {
            if (user.avatar) {
                if (userAvatarImg) {
                    userAvatarImg.src = user.avatar;
                    userAvatarImg.style.display = 'block';
                }
                if (avatarPlaceholder) avatarPlaceholder.style.display = 'none';
            } else {
                if (userAvatarImg) userAvatarImg.style.display = 'none';
                if (avatarPlaceholder) {
                    avatarPlaceholder.textContent = user.name.charAt(0);
                    avatarPlaceholder.style.display = 'flex';
                    avatarPlaceholder.style.backgroundColor = user.color || '#667eea';
                }
            }
        }
    }

    // 渲染帳戶列表
    function renderAccountList() {
        if (!accountList) return;

        const users = accountManager.getAllUsers();
        const currentUser = accountManager.getCurrentUser();

        if (users.length === 0) {
            accountList.innerHTML = '<p class="empty-hint">還沒有帳戶，請建立一個</p>';
            return;
        }

        accountList.innerHTML = users.map(user => `
            <div class="account-item ${user.id === currentUser?.id ? 'active' : ''}" data-id="${user.id}">
                <div class="account-avatar" style="background-color: ${user.color || '#667eea'}">
                    ${user.avatar ? `<img src="${user.avatar}" alt="${user.name}">` : user.name.charAt(0)}
                </div>
                <div class="account-info">
                    <div class="account-name">${user.name}</div>
                    <div class="account-stats">建立於 ${new Date(user.createdAt).toLocaleDateString('zh-TW')}</div>
                </div>
                ${user.id === currentUser?.id ? '<i class="fas fa-check" style="color: var(--primary-color)"></i>' : ''}
            </div>
        `).join('');

        // 點擊切換帳戶
        accountList.querySelectorAll('.account-item').forEach(item => {
            item.addEventListener('click', async () => {
                const userId = item.dataset.id;
                await accountManager.switchUser(userId);
                updateAvatarDisplay();
                renderAccountList();
                window.app.closeModal('modalAccount');
                window.app.renderRecords();
                window.app.updateStats();
                window.app.showToast('已切換帳戶', 'success');
            });
        });
    }

    // 點擊頭像開啟帳戶列表
    btnUserAvatar?.addEventListener('click', () => {
        renderAccountList();
        window.app.openModal('modalAccount');
    });

    // 點擊新增帳戶
    btnAddAccount?.addEventListener('click', () => {
        window.app.closeModal('modalAccount');
        window.app.openModal('modalNewAccount');
        if (inputAccountName) inputAccountName.value = '';
    });

    // 儲存新帳戶
    btnSaveNewAccount?.addEventListener('click', async () => {
        const name = inputAccountName?.value?.trim();
        if (!name) {
            window.app.showToast('請輸入姓名', 'error');
            return;
        }

        // 取得頭像
        const avatar = camera?.capturedImage || null;

        try {
            const newUser = await accountManager.createUser({
                name,
                avatar
            });

            await accountManager.switchUser(newUser.id);
            updateAvatarDisplay();

            window.app.closeModal('modalNewAccount');
            window.app.showToast('帳戶已建立', 'success');
            window.app.renderRecords();
            window.app.updateStats();
        } catch (error) {
            window.app.showToast('建立帳戶失敗', 'error');
            console.error(error);
        }
    });

    // 取消新增帳戶
    btnCancelNewAccount?.addEventListener('click', () => {
        window.app.closeModal('modalNewAccount');
    });

    // 帳戶變更回調
    accountManager.onUserChange = (user) => {
        updateAvatarDisplay();
    };

    console.log('帳戶功能已初始化');
}

// ========================================================================
// 統計圖表功能整合
// ========================================================================
function initChartFeature() {
    const chartCanvas = document.getElementById('expenseChart');
    const statsBreakdown = document.getElementById('statsBreakdown');

    if (!chartCanvas) return;

    // 動態載入 Chart.js
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js';
    script.onload = () => {
        console.log('Chart.js 已載入');
        window.expenseChart = null;
    };
    document.head.appendChild(script);

    // 監聽標籤頁切換
    document.querySelectorAll('.tab-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.dataset.tab === 'stats') {
                renderChart();
            }
        });
    });

    // 渲染圖表
    function renderChart() {
        if (typeof Chart === 'undefined') {
            console.warn('Chart.js 尚未載入');
            return;
        }

        // 取得統計資料
        const records = storage.getRecords() || [];
        const expenseRecords = records.filter(r => r.type === 'expense');

        // 計算各分類金額
        const categoryTotals = {};
        expenseRecords.forEach(record => {
            const cat = record.category || 'other';
            if (!categoryTotals[cat]) {
                categoryTotals[cat] = 0;
            }
            categoryTotals[cat] += parseFloat(record.amount) || 0;
        });

        // 準備圖表資料
        const labels = [];
        const data = [];
        const colors = [];

        Object.entries(categoryTotals).forEach(([key, value]) => {
            const category = CATEGORIES.expense[key] || CATEGORIES.expense.other;
            labels.push(category.name);
            data.push(value);
            colors.push(category.color);
        });

        // 銷毀舊圖表
        if (window.expenseChart) {
            window.expenseChart.destroy();
        }

        // 建立新圖表
        const ctx = chartCanvas.getContext('2d');
        window.expenseChart = new Chart(ctx, {
            type: 'doughnut',
            data: {
                labels: labels,
                datasets: [{
                    data: data,
                    backgroundColor: colors,
                    borderWidth: 2,
                    borderColor: '#fff'
                }]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        position: 'bottom',
                        labels: {
                            padding: 20,
                            usePointStyle: true,
                            font: {
                                family: "'Noto Sans TC', sans-serif"
                            }
                        }
                    }
                },
                cutout: '60%'
            }
        });

        // 渲染分類明細
        renderBreakdown(categoryTotals);
    }

    // 渲染分類明細
    function renderBreakdown(categoryTotals) {
        if (!statsBreakdown) return;

        const total = Object.values(categoryTotals).reduce((sum, val) => sum + val, 0);

        if (total === 0) {
            statsBreakdown.innerHTML = '<p class="empty-hint">還沒有支出記錄</p>';
            return;
        }

        const sortedCategories = Object.entries(categoryTotals)
            .sort((a, b) => b[1] - a[1]);

        statsBreakdown.innerHTML = sortedCategories.map(([key, value]) => {
            const category = CATEGORIES.expense[key] || CATEGORIES.expense.other;
            const percentage = ((value / total) * 100).toFixed(1);

            return `
                <div class="breakdown-item">
                    <div class="breakdown-icon" style="background: ${category.color}20; color: ${category.color}">
                        <i class="${category.icon}"></i>
                    </div>
                    <div class="breakdown-info">
                        <div class="breakdown-name">${category.name}</div>
                        <div class="breakdown-bar">
                            <div class="breakdown-fill" style="width: ${percentage}%; background: ${category.color}"></div>
                        </div>
                    </div>
                    <div class="breakdown-amount">
                        <div class="amount">$${value.toLocaleString()}</div>
                        <div class="percent">${percentage}%</div>
                    </div>
                </div>
            `;
        }).join('');
    }

    console.log('統計圖表功能已初始化');
}
