/**
 * ========================================================================
 * 網頁記帳程序 - 分攤計算模組
 * ========================================================================
 * 檔案說明：處理費用分攤計算與結算功能
 * 支援模式：平均分攤、按比例分攤、自訂金額分攤
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== 分攤方式常數 ==========
const SPLIT_METHODS = {
    EQUAL: 'equal',      // 平均分攤
    RATIO: 'ratio',      // 按比例分攤
    CUSTOM: 'custom'     // 自訂金額分攤
};

/**
 * ========================================================================
 * 分攤計算類別
 * ========================================================================
 * 功能：計算費用分攤、最優化結算方案
 */
class SplitCalculator {
    constructor() {
        // 目前的分攤資料
        this.currentSplit = null;
    }

    // ========== 分攤計算方法 ==========

    /**
     * 平均分攤計算
     * @param {number} totalAmount - 總金額
     * @param {Array} participants - 參與者陣列 [{name, id}]
     * @returns {object} 分攤結果
     */
    calculateEqual(totalAmount, participants) {
        // 驗證參數
        if (!totalAmount || totalAmount <= 0) {
            return { success: false, error: '金額必須大於 0' };
        }

        if (!participants || participants.length === 0) {
            return { success: false, error: '至少需要一位參與者' };
        }

        const count = participants.length;
        const amountPerPerson = totalAmount / count;

        // 處理無法整除的情況（餘數分配給第一個人）
        const baseAmount = Math.floor(amountPerPerson * 100) / 100;
        const remainder = totalAmount - (baseAmount * count);

        // 建立分攤結果
        const shares = participants.map((p, index) => ({
            id: p.id || this._generateId(),
            name: p.name,
            // 第一個人承擔餘數
            amount: index === 0 ?
                Math.round((baseAmount + remainder) * 100) / 100 :
                baseAmount,
            ratio: 100 / count
        }));

        return {
            success: true,
            method: SPLIT_METHODS.EQUAL,
            totalAmount,
            participantCount: count,
            shares,
            summary: `每人平均分攤 $${baseAmount.toFixed(2)}`
        };
    }

    /**
     * 按比例分攤計算
     * @param {number} totalAmount - 總金額
     * @param {Array} participants - 參與者陣列 [{name, id, ratio}]
     * @returns {object} 分攤結果
     */
    calculateByRatio(totalAmount, participants) {
        // 驗證參數
        if (!totalAmount || totalAmount <= 0) {
            return { success: false, error: '金額必須大於 0' };
        }

        if (!participants || participants.length === 0) {
            return { success: false, error: '至少需要一位參與者' };
        }

        // 計算總比例
        const totalRatio = participants.reduce((sum, p) => sum + (p.ratio || 1), 0);

        if (totalRatio <= 0) {
            return { success: false, error: '比例總和必須大於 0' };
        }

        // 計算每人金額
        let allocatedTotal = 0;
        const shares = participants.map((p, index) => {
            const ratio = p.ratio || 1;
            const percentage = (ratio / totalRatio) * 100;
            let amount = (totalAmount * ratio) / totalRatio;

            // 四捨五入到小數點後兩位
            amount = Math.round(amount * 100) / 100;
            allocatedTotal += amount;

            return {
                id: p.id || this._generateId(),
                name: p.name,
                amount,
                ratio: percentage
            };
        });

        // 處理四捨五入誤差（調整到最後一人）
        const roundingError = totalAmount - allocatedTotal;
        if (roundingError !== 0 && shares.length > 0) {
            shares[shares.length - 1].amount =
                Math.round((shares[shares.length - 1].amount + roundingError) * 100) / 100;
        }

        return {
            success: true,
            method: SPLIT_METHODS.RATIO,
            totalAmount,
            participantCount: participants.length,
            shares,
            summary: '依照比例分攤'
        };
    }

    /**
     * 自訂金額分攤計算
     * @param {number} totalAmount - 總金額
     * @param {Array} participants - 參與者陣列 [{name, id, customAmount}]
     * @returns {object} 分攤結果
     */
    calculateCustom(totalAmount, participants) {
        // 驗證參數
        if (!participants || participants.length === 0) {
            return { success: false, error: '至少需要一位參與者' };
        }

        // 計算自訂金額總和
        const customTotal = participants.reduce(
            (sum, p) => sum + (parseFloat(p.customAmount) || 0),
            0
        );

        // 建立分攤結果
        const shares = participants.map(p => {
            const amount = parseFloat(p.customAmount) || 0;
            return {
                id: p.id || this._generateId(),
                name: p.name,
                amount,
                ratio: totalAmount > 0 ? (amount / totalAmount) * 100 : 0
            };
        });

        // 計算差額
        const difference = totalAmount - customTotal;

        return {
            success: true,
            method: SPLIT_METHODS.CUSTOM,
            totalAmount,
            customTotal,
            difference,
            isBalanced: Math.abs(difference) < 0.01,
            participantCount: participants.length,
            shares,
            summary: difference === 0 ?
                '自訂金額分攤完成' :
                `尚有 $${difference.toFixed(2)} 未分配`
        };
    }

    // ========== 結算計算方法 ==========

    /**
     * 計算最優化結算方案
     * 使用貪婪演算法找出最少交易次數的結算方式
     * @param {Array} expenses - 費用記錄 [{payer, amount, shares}]
     * @param {Array} participants - 參與者陣列
     * @returns {object} 結算結果
     */
    calculateSettlement(expenses, participants) {
        // 計算每人的淨欠款/應收款
        const balances = {};

        // 初始化餘額
        participants.forEach(p => {
            balances[p.name] = 0;
        });

        // 計算每筆費用的影響
        expenses.forEach(expense => {
            const payer = expense.payer;
            const amount = parseFloat(expense.amount);
            const shares = expense.shares || [];

            // 付款人增加應收款
            if (balances[payer] !== undefined) {
                balances[payer] += amount;
            }

            // 每個分攤者增加欠款
            shares.forEach(share => {
                if (balances[share.name] !== undefined) {
                    balances[share.name] -= share.amount;
                }
            });
        });

        // 分類債權人和債務人
        const creditors = [];  // 應收款（正數）
        const debtors = [];    // 欠款（負數）

        Object.entries(balances).forEach(([name, balance]) => {
            if (balance > 0.01) {
                creditors.push({ name, amount: balance });
            } else if (balance < -0.01) {
                debtors.push({ name, amount: -balance });
            }
        });

        // 排序：金額大的優先處理
        creditors.sort((a, b) => b.amount - a.amount);
        debtors.sort((a, b) => b.amount - a.amount);

        // 使用貪婪演算法計算最少交易
        const transactions = this._calculateMinTransactions(creditors, debtors);

        return {
            success: true,
            balances,
            transactions,
            summary: transactions.length > 0 ?
                `共需 ${transactions.length} 筆轉帳完成結算` :
                '已結清，無需轉帳'
        };
    }

    /**
     * 使用貪婪演算法計算最少交易次數
     * @param {Array} creditors - 債權人列表
     * @param {Array} debtors - 債務人列表
     * @returns {Array} 交易列表
     */
    _calculateMinTransactions(creditors, debtors) {
        const transactions = [];

        // 複製陣列以避免修改原始資料
        const creds = creditors.map(c => ({ ...c }));
        const debts = debtors.map(d => ({ ...d }));

        let credIndex = 0;
        let debtIndex = 0;

        // 持續配對直到所有債務清償
        while (credIndex < creds.length && debtIndex < debts.length) {
            const creditor = creds[credIndex];
            const debtor = debts[debtIndex];

            // 計算這筆交易的金額（取較小者）
            const transferAmount = Math.min(creditor.amount, debtor.amount);

            if (transferAmount > 0.01) {
                transactions.push({
                    from: debtor.name,
                    to: creditor.name,
                    amount: Math.round(transferAmount * 100) / 100
                });

                // 更新餘額
                creditor.amount -= transferAmount;
                debtor.amount -= transferAmount;
            }

            // 移動到下一個
            if (creditor.amount < 0.01) credIndex++;
            if (debtor.amount < 0.01) debtIndex++;
        }

        return transactions;
    }

    // ========== AA 制快速計算 ==========

    /**
     * AA 制快速計算（常用場景）
     * @param {number} totalAmount - 總金額
     * @param {string} payerName - 付款人姓名
     * @param {Array} participantNames - 所有參與者姓名（包含付款人）
     * @returns {object} 結算結果
     */
    quickAA(totalAmount, payerName, participantNames) {
        const count = participantNames.length;
        const perPerson = totalAmount / count;

        // 付款人應收的金額（總額減去自己那份）
        const payerShouldReceive = totalAmount - perPerson;

        // 其他人應付金額
        const transactions = participantNames
            .filter(name => name !== payerName)
            .map(name => ({
                from: name,
                to: payerName,
                amount: Math.round(perPerson * 100) / 100
            }));

        return {
            success: true,
            totalAmount,
            perPerson: Math.round(perPerson * 100) / 100,
            payer: payerName,
            transactions,
            summary: `每人 $${perPerson.toFixed(2)}，${payerName} 先墊付`
        };
    }

    // ========== 輔助方法 ==========

    /**
     * 產生唯一識別碼
     * @returns {string} UUID
     */
    _generateId() {
        return Date.now().toString(36) + Math.random().toString(36).substr(2, 9);
    }

    /**
     * 驗證分攤資料
     * @param {object} splitData - 分攤資料
     * @returns {object} 驗證結果
     */
    validate(splitData) {
        const errors = [];

        if (!splitData.totalAmount || splitData.totalAmount <= 0) {
            errors.push('總金額必須大於 0');
        }

        if (!splitData.participants || splitData.participants.length === 0) {
            errors.push('至少需要一位參與者');
        }

        // 檢查參與者姓名是否重複
        const names = splitData.participants?.map(p => p.name) || [];
        const uniqueNames = new Set(names);
        if (names.length !== uniqueNames.size) {
            errors.push('參與者姓名不可重複');
        }

        // 檢查參與者姓名是否為空
        if (names.some(name => !name || name.trim() === '')) {
            errors.push('參與者姓名不可為空');
        }

        return {
            isValid: errors.length === 0,
            errors
        };
    }

    /**
     * 格式化分攤結果為文字
     * @param {object} result - 分攤結果
     * @returns {string} 格式化文字
     */
    formatResult(result) {
        if (!result.success) {
            return `錯誤：${result.error}`;
        }

        let text = `=== 分攤明細 ===\n`;
        text += `總金額：$${result.totalAmount}\n`;
        text += `參與人數：${result.participantCount} 人\n`;
        text += `分攤方式：${this._getMethodName(result.method)}\n\n`;

        result.shares.forEach(share => {
            text += `${share.name}：$${share.amount.toFixed(2)} (${share.ratio.toFixed(1)}%)\n`;
        });

        return text;
    }

    /**
     * 取得分攤方式名稱
     * @param {string} method - 方式代碼
     * @returns {string} 中文名稱
     */
    _getMethodName(method) {
        const names = {
            [SPLIT_METHODS.EQUAL]: '平均分攤',
            [SPLIT_METHODS.RATIO]: '按比例分攤',
            [SPLIT_METHODS.CUSTOM]: '自訂金額'
        };
        return names[method] || method;
    }
}

// ========== 匯出全域實例 ==========
const splitCalculator = new SplitCalculator();

// 掛載到 window 物件以便調試
if (typeof window !== 'undefined') {
    window.splitCalculator = splitCalculator;
    window.SPLIT_METHODS = SPLIT_METHODS;
}
