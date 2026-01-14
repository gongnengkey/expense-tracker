/**
 * ========================================================================
 * 雲端同步模組 - Firestore
 * ========================================================================
 * 檔案說明：處理記帳資料的雲端儲存和即時同步
 * 建立日期：2026-01-14
 * ========================================================================
 */

/**
 * 同步管理類別
 */
class SyncManager {
    constructor() {
        this.currentLedgerId = null;     // 當前帳本 ID
        this.unsubscribeRecords = null;  // 記錄監聽取消函數
        this.onRecordsUpdate = null;     // 記錄更新回調
        this.onSyncStatusChange = null;  // 同步狀態回調
    }

    /**
     * 初始化同步模組
     * @param {string} userId - 用戶 ID
     */
    async init(userId) {
        if (!userId) {
            console.error('需要用戶 ID 才能初始化同步');
            return false;
        }

        try {
            // 優先檢查 localStorage 中是否有保存的帳本 ID
            const savedLedgerId = localStorage.getItem('currentLedgerId');

            if (savedLedgerId) {
                // 驗證這個帳本是否存在且用戶有權限
                const db = getDb();
                const ledgerDoc = await db.collection('ledgers').doc(savedLedgerId).get();

                if (ledgerDoc.exists) {
                    const ledgerData = ledgerDoc.data();
                    if (ledgerData.members && ledgerData.members.includes(userId)) {
                        this.currentLedgerId = savedLedgerId;
                        console.log('使用已保存的帳本 ID:', savedLedgerId);
                        return true;
                    }
                }
            }

            // 如果沒有保存的帳本或驗證失敗，取得或建立用戶的預設帳本
            const ledgerId = await this._getOrCreateDefaultLedger(userId);
            this.currentLedgerId = ledgerId;
            localStorage.setItem('currentLedgerId', ledgerId);

            console.log('同步模組初始化完成，帳本 ID:', ledgerId);
            return true;
        } catch (error) {
            console.error('同步初始化失敗:', error);
            return false;
        }
    }

    /**
     * 開始監聽記錄變化
     */
    startListening() {
        if (!this.currentLedgerId) {
            console.error('尚未設定帳本 ID');
            return;
        }

        const db = getDb();
        if (!db) return;

        // 取消之前的監聽
        this.stopListening();

        // 監聽記錄集合
        this.unsubscribeRecords = db
            .collection('ledgers')
            .doc(this.currentLedgerId)
            .collection('records')
            .orderBy('date', 'desc')
            .onSnapshot(
                (snapshot) => {
                    const records = [];
                    snapshot.forEach((doc) => {
                        records.push({
                            id: doc.id,
                            ...doc.data()
                        });
                    });

                    console.log('收到記錄更新:', records.length, '筆');

                    if (this.onRecordsUpdate) {
                        this.onRecordsUpdate(records);
                    }

                    if (this.onSyncStatusChange) {
                        this.onSyncStatusChange('synced');
                    }
                },
                (error) => {
                    console.error('監聽記錄失敗:', error);
                    if (this.onSyncStatusChange) {
                        this.onSyncStatusChange('error');
                    }
                }
            );
    }

    /**
     * 停止監聽
     */
    stopListening() {
        if (this.unsubscribeRecords) {
            this.unsubscribeRecords();
            this.unsubscribeRecords = null;
        }
    }

    /**
     * 新增記錄
     * @param {object} record - 記錄資料
     */
    async addRecord(record) {
        if (!this.currentLedgerId) {
            throw new Error('尚未設定帳本');
        }

        const db = getDb();
        const user = authManager.getCurrentUser();

        const newRecord = {
            ...record,
            createdBy: user.uid,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };

        if (this.onSyncStatusChange) {
            this.onSyncStatusChange('syncing');
        }

        const docRef = await db
            .collection('ledgers')
            .doc(this.currentLedgerId)
            .collection('records')
            .add(newRecord);

        console.log('新增記錄成功:', docRef.id);
        return docRef.id;
    }

    /**
     * 更新記錄
     * @param {string} recordId - 記錄 ID
     * @param {object} data - 更新資料
     */
    async updateRecord(recordId, data) {
        if (!this.currentLedgerId) {
            throw new Error('尚未設定帳本');
        }

        const db = getDb();

        if (this.onSyncStatusChange) {
            this.onSyncStatusChange('syncing');
        }

        await db
            .collection('ledgers')
            .doc(this.currentLedgerId)
            .collection('records')
            .doc(recordId)
            .update({
                ...data,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });

        console.log('更新記錄成功:', recordId);
    }

    /**
     * 刪除記錄
     * @param {string} recordId - 記錄 ID
     */
    async deleteRecord(recordId) {
        if (!this.currentLedgerId) {
            throw new Error('尚未設定帳本');
        }

        const db = getDb();

        if (this.onSyncStatusChange) {
            this.onSyncStatusChange('syncing');
        }

        await db
            .collection('ledgers')
            .doc(this.currentLedgerId)
            .collection('records')
            .doc(recordId)
            .delete();

        console.log('刪除記錄成功:', recordId);
    }

    /**
     * 取得或建立預設帳本
     * @param {string} userId - 用戶 ID
     */
    async _getOrCreateDefaultLedger(userId) {
        const db = getDb();

        // 查詢用戶的帳本
        const ledgersRef = db.collection('ledgers');
        const query = await ledgersRef
            .where('members', 'array-contains', userId)
            .limit(1)
            .get();

        if (!query.empty) {
            // 返回第一個帳本
            return query.docs[0].id;
        }

        // 建立新帳本
        const user = authManager.getCurrentUser();
        const newLedger = await ledgersRef.add({
            name: '我的帳本',
            owner: userId,
            members: [userId],
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: userId,
            createdByName: user.displayName || user.email
        });

        console.log('建立新帳本:', newLedger.id);
        return newLedger.id;
    }

    /**
     * 邀請成員加入帳本
     * @param {string} email - 被邀請者電子郵件
     */
    async inviteMember(email) {
        if (!this.currentLedgerId) {
            throw new Error('尚未設定帳本');
        }

        const db = getDb();
        const user = authManager.getCurrentUser();

        // 產生邀請碼
        const inviteCode = this._generateInviteCode();

        await db.collection('invites').doc(inviteCode).set({
            ledgerId: this.currentLedgerId,
            invitedEmail: email,
            createdBy: user.uid,
            createdByName: user.displayName || user.email,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 天後過期
        });

        console.log('已建立邀請:', inviteCode);
        return inviteCode;
    }

    /**
     * 使用邀請碼加入帳本
     * @param {string} inviteCode - 邀請碼
     */
    async joinWithInvite(inviteCode) {
        const db = getDb();
        const user = authManager.getCurrentUser();

        // 取得邀請資料
        const inviteDoc = await db.collection('invites').doc(inviteCode).get();

        if (!inviteDoc.exists) {
            throw new Error('邀請碼無效');
        }

        const invite = inviteDoc.data();

        // 檢查是否過期
        if (invite.expiresAt.toDate() < new Date()) {
            throw new Error('邀請碼已過期');
        }

        // 加入帳本
        await db.collection('ledgers').doc(invite.ledgerId).update({
            members: firebase.firestore.FieldValue.arrayUnion(user.uid)
        });

        // 刪除邀請
        await inviteDoc.ref.delete();

        // 切換到新帳本並保存
        this.currentLedgerId = invite.ledgerId;
        localStorage.setItem('currentLedgerId', invite.ledgerId);

        // 停止舊監聽，開始新監聽
        this.stopListening();
        this.startListening();

        console.log('已加入帳本:', invite.ledgerId);
        return invite.ledgerId;
    }

    /**
     * 產生邀請碼
     */
    _generateInviteCode() {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let code = '';
        for (let i = 0; i < 6; i++) {
            code += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return code;
    }
}

// 建立全域同步管理實例
const syncManager = new SyncManager();
