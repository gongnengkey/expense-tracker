/**
 * ========================================================================
 * 網頁記帳程序 - 相機與頭像模組
 * ========================================================================
 * 檔案說明：處理相機拍攝、頭像上傳與風格濾鏡
 * 技術：MediaDevices API + Canvas
 * 作者：AI Assistant
 * 建立日期：2026-01-14
 * ========================================================================
 */

// ========== 頭像風格濾鏡定義 ==========
const AVATAR_STYLES = {
    normal: {
        name: '原始',
        icon: 'fas fa-user',
        filter: 'none',
        transform: null
    },
    cartoon: {
        name: '卡通',
        icon: 'fas fa-palette',
        filter: 'contrast(1.5) saturate(1.5) brightness(1.1)',
        posterize: 4  // 色階數
    },
    pixel: {
        name: '像素',
        icon: 'fas fa-th',
        filter: 'none',
        pixelSize: 8  // 像素大小
    },
    sketch: {
        name: '素描',
        icon: 'fas fa-pencil-alt',
        filter: 'grayscale(100%) contrast(1.5)',
        edge: true  // 邊緣檢測
    },
    vintage: {
        name: '復古',
        icon: 'fas fa-camera-retro',
        filter: 'sepia(80%) contrast(1.1) brightness(0.9)'
    },
    cool: {
        name: '冷色調',
        icon: 'fas fa-snowflake',
        filter: 'hue-rotate(180deg) saturate(80%)'
    },
    warm: {
        name: '暖色調',
        icon: 'fas fa-sun',
        filter: 'sepia(30%) saturate(140%) brightness(1.05)'
    },
    neon: {
        name: '霓虹',
        icon: 'fas fa-bolt',
        filter: 'saturate(200%) contrast(150%) brightness(1.2)'
    }
};

/**
 * ========================================================================
 * 相機管理類別
 * ========================================================================
 */
class CameraManager {
    constructor() {
        // 相機狀態
        this.stream = null;
        this.isActive = false;
        this.facingMode = 'user'; // 'user' 前鏡頭, 'environment' 後鏡頭

        // 元素參考
        this.videoElement = null;
        this.canvasElement = null;
        this.previewElement = null;

        // 目前選擇的風格
        this.currentStyle = 'normal';

        // 最後拍攝的照片
        this.capturedImage = null;
    }

    // ========== 相機控制方法 ==========

    /**
     * 初始化相機
     * @param {HTMLVideoElement} videoEl - 視訊元素
     * @param {HTMLCanvasElement} canvasEl - 畫布元素
     * @param {HTMLImageElement} previewEl - 預覽元素
     */
    init(videoEl, canvasEl, previewEl) {
        this.videoElement = videoEl;
        this.canvasElement = canvasEl;
        this.previewElement = previewEl;
    }

    /**
     * 啟動相機
     * @returns {Promise<boolean>} 是否成功
     */
    async start() {
        // 檢查瀏覽器支援
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
            console.error('此瀏覽器不支援相機功能');
            return false;
        }

        try {
            // 請求相機權限
            const constraints = {
                video: {
                    facingMode: this.facingMode,
                    width: { ideal: 640 },
                    height: { ideal: 640 },
                    aspectRatio: { ideal: 1 }  // 正方形（適合頭像）
                },
                audio: false
            };

            this.stream = await navigator.mediaDevices.getUserMedia(constraints);

            // 將串流連接到 video 元素
            if (this.videoElement) {
                this.videoElement.srcObject = this.stream;
                await this.videoElement.play();
            }

            this.isActive = true;
            console.log('相機已啟動');

            return true;

        } catch (error) {
            console.error('啟動相機失敗:', error);

            if (error.name === 'NotAllowedError') {
                alert('請允許使用相機權限');
            } else if (error.name === 'NotFoundError') {
                alert('找不到可用的相機');
            }

            return false;
        }
    }

    /**
     * 停止相機
     */
    stop() {
        if (this.stream) {
            this.stream.getTracks().forEach(track => track.stop());
            this.stream = null;
        }

        if (this.videoElement) {
            this.videoElement.srcObject = null;
        }

        this.isActive = false;
        console.log('相機已停止');
    }

    /**
     * 切換前後鏡頭
     */
    async switchCamera() {
        this.facingMode = this.facingMode === 'user' ? 'environment' : 'user';

        if (this.isActive) {
            this.stop();
            await this.start();
        }
    }

    /**
     * 拍照
     * @returns {string|null} 圖片的 Data URL
     */
    capture() {
        if (!this.videoElement || !this.canvasElement) {
            console.error('相機尚未初始化');
            return null;
        }

        const video = this.videoElement;
        const canvas = this.canvasElement;
        const ctx = canvas.getContext('2d');

        // 設定畫布尺寸（正方形）
        const size = Math.min(video.videoWidth, video.videoHeight);
        canvas.width = size;
        canvas.height = size;

        // 計算裁剪位置（置中）
        const sx = (video.videoWidth - size) / 2;
        const sy = (video.videoHeight - size) / 2;

        // 如果是前鏡頭，需要水平翻轉
        if (this.facingMode === 'user') {
            ctx.translate(size, 0);
            ctx.scale(-1, 1);
        }

        // 繪製影像
        ctx.drawImage(video, sx, sy, size, size, 0, 0, size, size);

        // 重置變換
        ctx.setTransform(1, 0, 0, 1, 0, 0);

        // 取得圖片
        this.capturedImage = canvas.toDataURL('image/jpeg', 0.9);

        // 顯示預覽
        if (this.previewElement) {
            this.previewElement.src = this.capturedImage;
        }

        console.log('照片已拍攝');

        return this.capturedImage;
    }

    // ========== 濾鏡與風格方法 ==========

    /**
     * 套用風格濾鏡
     * @param {string} styleName - 風格名稱
     * @returns {string|null} 處理後的圖片 Data URL
     */
    applyStyle(styleName) {
        if (!this.capturedImage) {
            console.error('沒有可處理的圖片');
            return null;
        }

        const style = AVATAR_STYLES[styleName];
        if (!style) {
            console.error('未知的風格:', styleName);
            return null;
        }

        this.currentStyle = styleName;

        // 針對特殊效果使用 Canvas 處理
        if (style.pixelSize) {
            return this._applyPixelEffect(style.pixelSize);
        } else if (style.posterize) {
            return this._applyPosterize(style.posterize);
        } else if (style.edge) {
            return this._applyEdgeEffect();
        } else {
            // 使用 CSS 濾鏡
            return this._applyCssFilter(style.filter);
        }
    }

    /**
     * 套用 CSS 濾鏡
     * @param {string} filter - CSS 濾鏡字串
     * @returns {string} 處理後的圖片
     */
    _applyCssFilter(filter) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                canvas.width = img.width;
                canvas.height = img.height;

                // 套用濾鏡
                ctx.filter = filter;
                ctx.drawImage(img, 0, 0);

                const result = canvas.toDataURL('image/jpeg', 0.9);

                if (this.previewElement) {
                    this.previewElement.src = result;
                }

                resolve(result);
            };
            img.src = this.capturedImage;
        });
    }

    /**
     * 套用像素化效果
     * @param {number} pixelSize - 像素大小
     * @returns {Promise<string>} 處理後的圖片
     */
    _applyPixelEffect(pixelSize) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                const w = img.width;
                const h = img.height;

                // 先縮小
                canvas.width = w / pixelSize;
                canvas.height = h / pixelSize;
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

                // 再放大（關閉平滑處理）
                ctx.imageSmoothingEnabled = false;
                canvas.width = w;
                canvas.height = h;
                ctx.imageSmoothingEnabled = false;
                ctx.drawImage(canvas, 0, 0, w / pixelSize, h / pixelSize, 0, 0, w, h);

                const result = canvas.toDataURL('image/jpeg', 0.9);

                if (this.previewElement) {
                    this.previewElement.src = result;
                }

                resolve(result);
            };
            img.src = this.capturedImage;
        });
    }

    /**
     * 套用色調分離效果（卡通風格）
     * @param {number} levels - 色階數
     * @returns {Promise<string>} 處理後的圖片
     */
    _applyPosterize(levels) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                canvas.width = img.width;
                canvas.height = img.height;
                ctx.drawImage(img, 0, 0);

                // 取得像素資料
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;

                const step = 255 / levels;

                for (let i = 0; i < data.length; i += 4) {
                    // 色調分離
                    data[i] = Math.round(data[i] / step) * step;      // R
                    data[i + 1] = Math.round(data[i + 1] / step) * step;  // G
                    data[i + 2] = Math.round(data[i + 2] / step) * step;  // B

                    // 增加飽和度
                    const avg = (data[i] + data[i + 1] + data[i + 2]) / 3;
                    data[i] = data[i] + (data[i] - avg) * 0.5;
                    data[i + 1] = data[i + 1] + (data[i + 1] - avg) * 0.5;
                    data[i + 2] = data[i + 2] + (data[i + 2] - avg) * 0.5;
                }

                ctx.putImageData(imageData, 0, 0);

                const result = canvas.toDataURL('image/jpeg', 0.9);

                if (this.previewElement) {
                    this.previewElement.src = result;
                }

                resolve(result);
            };
            img.src = this.capturedImage;
        });
    }

    /**
     * 套用邊緣檢測效果（素描風格）
     * @returns {Promise<string>} 處理後的圖片
     */
    _applyEdgeEffect() {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');

                canvas.width = img.width;
                canvas.height = img.height;

                // 先轉灰階
                ctx.filter = 'grayscale(100%)';
                ctx.drawImage(img, 0, 0);
                ctx.filter = 'none';

                // 取得像素資料
                const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const data = imageData.data;
                const width = canvas.width;
                const height = canvas.height;

                // 建立輸出資料
                const output = ctx.createImageData(width, height);
                const outData = output.data;

                // Sobel 邊緣檢測
                for (let y = 1; y < height - 1; y++) {
                    for (let x = 1; x < width - 1; x++) {
                        const idx = (y * width + x) * 4;

                        // 取得周圍像素
                        const tl = data[((y - 1) * width + (x - 1)) * 4];
                        const t = data[((y - 1) * width + x) * 4];
                        const tr = data[((y - 1) * width + (x + 1)) * 4];
                        const l = data[(y * width + (x - 1)) * 4];
                        const r = data[(y * width + (x + 1)) * 4];
                        const bl = data[((y + 1) * width + (x - 1)) * 4];
                        const b = data[((y + 1) * width + x) * 4];
                        const br = data[((y + 1) * width + (x + 1)) * 4];

                        // Sobel 運算
                        const gx = -tl - 2 * l - bl + tr + 2 * r + br;
                        const gy = -tl - 2 * t - tr + bl + 2 * b + br;
                        const g = Math.sqrt(gx * gx + gy * gy);

                        // 反轉（白底黑線）
                        const val = 255 - Math.min(255, g);

                        outData[idx] = val;
                        outData[idx + 1] = val;
                        outData[idx + 2] = val;
                        outData[idx + 3] = 255;
                    }
                }

                ctx.putImageData(output, 0, 0);

                const result = canvas.toDataURL('image/jpeg', 0.9);

                if (this.previewElement) {
                    this.previewElement.src = result;
                }

                resolve(result);
            };
            img.src = this.capturedImage;
        });
    }

    // ========== 頭像管理方法 ==========

    /**
     * 儲存頭像
     * @param {string} userId - 使用者 ID
     * @param {string} imageData - 圖片 Data URL
     */
    saveAvatar(userId, imageData) {
        const avatarKey = `avatar_${userId}`;

        try {
            localStorage.setItem(avatarKey, imageData);
            console.log('頭像已儲存');
            return true;
        } catch (e) {
            console.error('儲存頭像失敗:', e);
            return false;
        }
    }

    /**
     * 載入頭像
     * @param {string} userId - 使用者 ID
     * @returns {string|null} 圖片 Data URL
     */
    loadAvatar(userId) {
        const avatarKey = `avatar_${userId}`;
        return localStorage.getItem(avatarKey);
    }

    /**
     * 從檔案上傳頭像
     * @returns {Promise<string>} 圖片 Data URL
     */
    uploadFromFile() {
        return new Promise((resolve, reject) => {
            const input = document.createElement('input');
            input.type = 'file';
            input.accept = 'image/*';

            input.onchange = (e) => {
                const file = e.target.files[0];
                if (!file) {
                    reject('未選擇檔案');
                    return;
                }

                const reader = new FileReader();
                reader.onload = (event) => {
                    // 調整尺寸
                    this._resizeImage(event.target.result, 400, 400)
                        .then(resized => {
                            this.capturedImage = resized;
                            if (this.previewElement) {
                                this.previewElement.src = resized;
                            }
                            resolve(resized);
                        });
                };
                reader.onerror = () => reject('讀取檔案失敗');
                reader.readAsDataURL(file);
            };

            input.click();
        });
    }

    /**
     * 調整圖片尺寸
     * @param {string} dataUrl - 圖片 Data URL
     * @param {number} maxWidth - 最大寬度
     * @param {number} maxHeight - 最大高度
     * @returns {Promise<string>} 調整後的圖片
     */
    _resizeImage(dataUrl, maxWidth, maxHeight) {
        return new Promise((resolve) => {
            const img = new Image();
            img.onload = () => {
                let width = img.width;
                let height = img.height;

                // 計算縮放比例
                if (width > maxWidth) {
                    height *= maxWidth / width;
                    width = maxWidth;
                }
                if (height > maxHeight) {
                    width *= maxHeight / height;
                    height = maxHeight;
                }

                // 正方形裁剪
                const size = Math.min(width, height);
                const sx = (img.width - img.width * size / width) / 2;
                const sy = (img.height - img.height * size / height) / 2;

                const canvas = document.createElement('canvas');
                canvas.width = size;
                canvas.height = size;

                const ctx = canvas.getContext('2d');
                ctx.drawImage(
                    img,
                    sx, sy, img.width - sx * 2, img.height - sy * 2,
                    0, 0, size, size
                );

                resolve(canvas.toDataURL('image/jpeg', 0.9));
            };
            img.src = dataUrl;
        });
    }

    /**
     * 取得可用的風格列表
     * @returns {Array} 風格列表
     */
    getAvailableStyles() {
        return Object.entries(AVATAR_STYLES).map(([key, style]) => ({
            key,
            name: style.name,
            icon: style.icon
        }));
    }
}

// ========== 匯出全域實例 ==========
const camera = new CameraManager();

// 掛載到 window 物件
if (typeof window !== 'undefined') {
    window.camera = camera;
    window.AVATAR_STYLES = AVATAR_STYLES;
}
