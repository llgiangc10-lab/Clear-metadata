(() => {
    const STORAGE_KEY = 'st_image_cleaner_settings_v2';

    const DEFAULT_SETTINGS = {
        x: null,
        y: null,
        size: 50,
        radius: 50,
        opacity: 0.92,
        bgColor: '#1e1e26',
        iconColor: '#f1f1f1',
        iconClass: 'fa-solid fa-eraser',
        imageUrl: '',
        jpgQuality: 0.92,
    };

    const PRESET_ICONS = [
        'fa-solid fa-eraser',
        'fa-solid fa-broom',
        'fa-solid fa-wand-magic-sparkles',
        'fa-solid fa-image',
        'fa-solid fa-camera-retro',
        'fa-solid fa-sparkles',
    ];

    let settings = loadSettings();
    let currentSourceImage = null;
    let currentOriginalSize = 0;
    let currentOriginalName = 'cleaned_image';
    let currentJpgBlob = null;
    let currentJpgUrl = null;

    function loadSettings() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? { ...DEFAULT_SETTINGS, ...JSON.parse(raw) } : { ...DEFAULT_SETTINGS };
        } catch {
            return { ...DEFAULT_SETTINGS };
        }
    }

    function saveSettings() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
        } catch (err) {
            console.warn('[ST Image Cleaner] Không thể lưu cấu hình:', err);
        }
    }

    function formatBytes(bytes) {
        if (!bytes) return '0 B';
        const units = ['B', 'KB', 'MB'];
        let i = 0;
        let num = bytes;
        while (num >= 1024 && i < units.length - 1) {
            num /= 1024;
            i++;
        }
        return `${num.toFixed(1)} ${units[i]}`;
    }

    function escapeHtml(str) {
        return String(str || '')
            .replace(/&/g, '&amp;')
            .replace(/"/g, '&quot;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;');
    }

    function setStatus(msg, isError = false) {
        const el = document.getElementById('stic-status');
        if (!el) return;
        el.classList.toggle('error', isError);
        if (!msg) {
            el.innerHTML = '';
            return;
        }
        const icon = isError ? 'fa-solid fa-circle-exclamation' : 'fa-solid fa-check';
        el.innerHTML = `<i class="${icon}"></i><span>${escapeHtml(msg)}</span>`;
    }

    function init() {
        if (document.getElementById('stic-bubble')) return;

        const bubble = document.createElement('div');
        bubble.id = 'stic-bubble';
        bubble.title = 'Xóa Metadata & Chuyển JPG';
        document.body.appendChild(bubble);

        const presetButtonsHtml = PRESET_ICONS.map(
            (cls) => `<button type="button" class="stic-preset-btn" data-icon="${cls}" title="${cls}"><i class="${cls}"></i></button>`
        ).join('');

        const overlay = document.createElement('div');
        overlay.id = 'stic-overlay';
        overlay.innerHTML = `
            <div id="stic-modal" role="dialog" aria-modal="true">
                <div class="stic-header">
                    <h3 class="stic-title">
                        <i class="fa-solid fa-eraser"></i>
                        <span>Xóa Metadata & Chuyển JPG</span>
                    </h3>
                    <button class="stic-close" id="stic-close-btn" title="Đóng">
                        <i class="fa-solid fa-xmark"></i>
                    </button>
                </div>

                <div class="stic-tabs">
                    <button class="stic-tab-btn active" data-tab="cleaner">
                        <i class="fa-solid fa-image"></i> Xử lý ảnh
                    </button>
                    <button class="stic-tab-btn" data-tab="bubble">
                        <i class="fa-solid fa-sliders"></i> Bong bóng
                    </button>
                </div>

                <!-- TAB 1: XỬ LÝ ẢNH -->
                <div class="stic-tab-panel active" id="stic-panel-cleaner">
                    <div class="stic-dropzone" id="stic-dropzone">
                        <input type="file" id="stic-file-input" accept="image/*" hidden />
                        <div class="stic-btn-row" style="margin-top:0;">
                            <button class="stic-btn" id="stic-pick-btn">
                                <i class="fa-solid fa-folder-open"></i> Chọn ảnh
                            </button>
                            <button class="stic-btn" id="stic-paste-api-btn">
                                <i class="fa-solid fa-paste"></i> Dán Clipboard
                            </button>
                        </div>
                        <div
                            id="stic-mobile-paste"
                            class="stic-mobile-paste"
                            contenteditable="true"
                            data-placeholder="Điện thoại: Chạm giữ vào ô này → Chọn Dán (Paste)"
                        ></div>
                    </div>

                    <div class="stic-field">
                        <label>
                            <span>Chất lượng JPG</span>
                            <span id="stic-quality-val">${Math.round(settings.jpgQuality * 100)}%</span>
                        </label>
                        <input type="range" id="stic-quality" min="50" max="100" value="${Math.round(settings.jpgQuality * 100)}" style="width:100%;" />
                    </div>

                    <div class="stic-preview-box" id="stic-preview-box">
                        <img id="stic-preview-img" class="stic-preview-img" alt="Preview" />
                        <div class="stic-meta-info" id="stic-meta-info"></div>
                        <div class="stic-btn-row">
                            <button class="stic-btn stic-btn-primary" id="stic-copy-btn">
                                <i class="fa-solid fa-copy"></i> Copy ảnh
                            </button>
                            <button class="stic-btn" id="stic-download-btn">
                                <i class="fa-solid fa-download"></i> Tải JPG
                            </button>
                            <button class="stic-btn" id="stic-clear-btn">
                                <i class="fa-solid fa-trash-can"></i> Xóa
                            </button>
                        </div>
                    </div>
                </div>

                <!-- TAB 2: TÙY CHỈNH BONG BÓNG -->
                <div class="stic-tab-panel" id="stic-panel-bubble">
                    <div class="stic-field">
                        <label><span>Icon Font Awesome (hoặc ký tự)</span></label>
                        <input type="text" id="stic-opt-icon" class="stic-input" placeholder="fa-solid fa-eraser" value="${escapeHtml(settings.iconClass)}" />
                        <div class="stic-preset-icons">${presetButtonsHtml}</div>
                    </div>

                    <div class="stic-field">
                        <label><span>Link ảnh nền bong bóng (URL)</span></label>
                        <input type="text" id="stic-opt-imgurl" class="stic-input" placeholder="https://..." value="${escapeHtml(settings.imageUrl)}" />
                    </div>

                    <div class="stic-field">
                        <label><span>Hoặc tải ảnh từ máy lên làm bong bóng</span></label>
                        <input type="file" id="stic-opt-imgfile" accept="image/*" class="stic-input" />
                    </div>

                    <div class="stic-field">
                        <label>
                            <span>Kích thước bong bóng</span>
                            <span id="stic-opt-size-val">${settings.size}px</span>
                        </label>
                        <input type="range" id="stic-opt-size" min="36" max="90" value="${settings.size}" style="width:100%;" />
                    </div>

                    <div class="stic-field">
                        <label>
                            <span>Bo góc (50% = tròn, 14% = bo vuông)</span>
                            <span id="stic-opt-radius-val">${settings.radius}%</span>
                        </label>
                        <input type="range" id="stic-opt-radius" min="0" max="50" value="${settings.radius}" style="width:100%;" />
                    </div>

                    <div class="stic-field">
                        <label>
                            <span>Độ mờ (Opacity)</span>
                            <span id="stic-opt-opacity-val">${Math.round(settings.opacity * 100)}%</span>
                        </label>
                        <input type="range" id="stic-opt-opacity" min="25" max="100" value="${Math.round(settings.opacity * 100)}" style="width:100%;" />
                    </div>

                    <div class="stic-color-row">
                        <div class="stic-field">
                            <label><span>Màu nền</span></label>
                            <input type="color" id="stic-opt-bg" value="${settings.bgColor}" style="width:100%; height:34px; border:none; border-radius:6px; cursor:pointer;" />
                        </div>
                        <div class="stic-field">
                            <label><span>Màu icon</span></label>
                            <input type="color" id="stic-opt-color" value="${settings.iconColor}" style="width:100%; height:34px; border:none; border-radius:6px; cursor:pointer;" />
                        </div>
                    </div>

                    <div class="stic-btn-row">
                        <button class="stic-btn" id="stic-opt-clear-img">
                            <i class="fa-solid fa-image-slash"></i> Gỡ ảnh nền
                        </button>
                        <button class="stic-btn" id="stic-opt-reset">
                            <i class="fa-solid fa-rotate-left"></i> Mặc định
                        </button>
                    </div>
                </div>

                <div class="stic-status" id="stic-status"></div>
            </div>
        `;
        document.body.appendChild(overlay);

        applyBubbleStyle(bubble);
        bindBubbleDrag(bubble, overlay);
        bindModalEvents(bubble, overlay);
    }

    function applyBubbleStyle(bubble) {
        bubble.style.width = `${settings.size}px`;
        bubble.style.height = `${settings.size}px`;
        bubble.style.borderRadius = `${settings.radius}%`;
        bubble.style.opacity = String(settings.opacity);
        bubble.style.backgroundColor = settings.bgColor;
        bubble.style.color = settings.iconColor;
        bubble.style.fontSize = `${Math.round(settings.size * 0.38)}px`;

        if (settings.imageUrl) {
            bubble.innerHTML = `<img src="${escapeHtml(settings.imageUrl)}" alt="icon" />`;
        } else {
            const val = (settings.iconClass || DEFAULT_SETTINGS.iconClass).trim();
            if (val.includes('fa-')) {
                bubble.innerHTML = `<i class="${escapeHtml(val)}"></i>`;
            } else {
                bubble.textContent = val;
            }
        }

        const maxX = Math.max(8, window.innerWidth - settings.size - 8);
        const maxY = Math.max(8, window.innerHeight - settings.size - 8);
        const x = settings.x === null ? maxX - 8 : Math.min(Math.max(8, settings.x), maxX);
        const y = settings.y === null ? Math.round(window.innerHeight * 0.65) : Math.min(Math.max(8, settings.y), maxY);

        bubble.style.left = `${x}px`;
        bubble.style.top = `${y}px`;
    }

    function bindBubbleDrag(bubble, overlay) {
        let isDragging = false;
        let moved = false;
        let startX = 0, startY = 0;
        let origX = 0, origY = 0;

        const getPoint = (e) => (e.touches ? e.touches[0] : e);

        const onStart = (e) => {
            const p = getPoint(e);
            isDragging = true;
            moved = false;
            startX = p.clientX;
            startY = p.clientY;
            const rect = bubble.getBoundingClientRect();
            origX = rect.left;
            origY = rect.top;
        };

        const onMove = (e) => {
            if (!isDragging) return;
            const p = getPoint(e);
            const dx = p.clientX - startX;
            const dy = p.clientY - startY;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) moved = true;
            if (!moved) return;

            if (e.cancelable) e.preventDefault();
            const maxX = window.innerWidth - settings.size - 4;
            const maxY = window.innerHeight - settings.size - 4;
            const nx = Math.min(Math.max(4, origX + dx), maxX);
            const ny = Math.min(Math.max(4, origY + dy), maxY);
            bubble.style.left = `${nx}px`;
            bubble.style.top = `${ny}px`;
        };

        const onEnd = () => {
            if (!isDragging) return;
            isDragging = false;
            if (moved) {
                const rect = bubble.getBoundingClientRect();
                settings.x = Math.round(rect.left);
                settings.y = Math.round(rect.top);
                saveSettings();
            } else {
                overlay.classList.add('stic-open');
                setStatus('');
            }
        };

        bubble.addEventListener('mousedown', onStart);
        window.addEventListener('mousemove', onMove);
        window.addEventListener('mouseup', onEnd);

        bubble.addEventListener('touchstart', onStart, { passive: true });
        window.addEventListener('touchmove', onMove, { passive: false });
        window.addEventListener('touchend', onEnd);

        window.addEventListener('resize', () => applyBubbleStyle(bubble));
    }

    function bindModalEvents(bubble, overlay) {
        const closeBtn = document.getElementById('stic-close-btn');
        const fileInput = document.getElementById('stic-file-input');
        const pickBtn = document.getElementById('stic-pick-btn');
        const pasteApiBtn = document.getElementById('stic-paste-api-btn');
        const mobilePasteBox = document.getElementById('stic-mobile-paste');
        const dropzone = document.getElementById('stic-dropzone');
        const qualitySlider = document.getElementById('stic-quality');
        const qualityVal = document.getElementById('stic-quality-val');
        const copyBtn = document.getElementById('stic-copy-btn');
        const downloadBtn = document.getElementById('stic-download-btn');
        const clearBtn = document.getElementById('stic-clear-btn');

        closeBtn.addEventListener('click', () => overlay.classList.remove('stic-open'));
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.remove('stic-open');
        });

        overlay.querySelectorAll('.stic-tab-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                overlay.querySelectorAll('.stic-tab-btn').forEach((b) => b.classList.remove('active'));
                overlay.querySelectorAll('.stic-tab-panel').forEach((p) => p.classList.remove('active'));
                btn.classList.add('active');
                document.getElementById(`stic-panel-${btn.dataset.tab}`).classList.add('active');
            });
        });

        pickBtn.addEventListener('click', () => fileInput.click());
        fileInput.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (file) processImageFile(file);
            fileInput.value = '';
        });

        dropzone.addEventListener('dragover', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = 'var(--SmartThemeBodyColor, #fff)';
        });
        dropzone.addEventListener('dragleave', () => {
            dropzone.style.borderColor = '';
        });
        dropzone.addEventListener('drop', (e) => {
            e.preventDefault();
            dropzone.style.borderColor = '';
            const file = e.dataTransfer?.files?.[0];
            if (file && file.type.startsWith('image/')) {
                processImageFile(file);
            }
        });

        pasteApiBtn.addEventListener('click', async () => {
            try {
                if (!navigator.clipboard || !navigator.clipboard.read) {
                    setStatus('Trình duyệt không hỗ trợ nút Dán trực tiếp. Hãy chạm giữ vào ô bên dưới!', true);
                    return;
                }
                const items = await navigator.clipboard.read();
                for (const item of items) {
                    const imgType = item.types.find((t) => t.startsWith('image/'));
                    if (imgType) {
                        const blob = await item.getType(imgType);
                        processImageFile(blob, 'pasted_image');
                        return;
                    }
                }
                setStatus('Không tìm thấy ảnh trong Clipboard.', true);
            } catch {
                setStatus('Không đọc được Clipboard (cần HTTPS hoặc cấp quyền). Hãy chạm giữ vào ô bên dưới để dán!', true);
            }
        });

        mobilePasteBox.addEventListener('paste', (e) => {
            const items = e.clipboardData?.items;
            if (items) {
                for (const item of items) {
                    if (item.type.startsWith('image/')) {
                        e.preventDefault();
                        const file = item.getAsFile();
                        if (file) processImageFile(file, 'mobile_pasted');
                        mobilePasteBox.innerHTML = '';
                        return;
                    }
                }
            }
            setTimeout(() => {
                const pastedImg = mobilePasteBox.querySelector('img');
                if (pastedImg && pastedImg.src) {
                    fetch(pastedImg.src)
                        .then((r) => r.blob())
                        .then((blob) => processImageFile(blob, 'mobile_pasted'))
                        .catch(() => setStatus('Không thể đọc ảnh vừa dán.', true));
                }
                mobilePasteBox.innerHTML = '';
            }, 50);
        });

        document.addEventListener('paste', (e) => {
            if (!overlay.classList.contains('stic-open')) return;
            if (document.activeElement === mobilePasteBox) return;
            const items = e.clipboardData?.items;
            if (!items) return;
            for (const item of items) {
                if (item.type.startsWith('image/')) {
                    e.preventDefault();
                    const file = item.getAsFile();
                    if (file) processImageFile(file, 'pasted_image');
                    return;
                }
            }
        });

        qualitySlider.addEventListener('input', () => {
            const val = Number(qualitySlider.value);
            qualityVal.textContent = `${val}%`;
            settings.jpgQuality = val / 100;
            saveSettings();
            if (currentSourceImage) renderCleanJpg();
        });

        copyBtn.addEventListener('click', async () => {
            if (!currentJpgUrl) return;
            try {
                if (!navigator.clipboard || !window.ClipboardItem) {
                    throw new Error('Trình duyệt không hỗ trợ ClipboardItem');
                }
                const pngBlob = await convertUrlToCleanPngBlob(currentJpgUrl);
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': pngBlob })]);
                setStatus('Đã copy ảnh sạch (không metadata) vào Clipboard!');
            } catch {
                setStatus('Trình duyệt chặn Copy tự động (thường do HTTP). Hãy chạm giữ ảnh xem trước hoặc bấm Tải JPG!', true);
            }
        });

        downloadBtn.addEventListener('click', () => {
            if (!currentJpgUrl) return;
            const a = document.createElement('a');
            a.href = currentJpgUrl;
            const baseName = currentOriginalName.replace(/\.[^/.]+$/, '');
            a.download = `${baseName}_clean.jpg`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setStatus('Đã tải xuống file JPG sạch metadata!');
        });

        clearBtn.addEventListener('click', () => {
            currentSourceImage = null;
            currentJpgBlob = null;
            if (currentJpgUrl) URL.revokeObjectURL(currentJpgUrl);
            currentJpgUrl = null;
            document.getElementById('stic-preview-box').classList.remove('has-image');
            setStatus('');
        });

        // === CÀI ĐẶT GIAO DIỆN BONG BÓNG ===
        const optIcon = document.getElementById('stic-opt-icon');
        const optImgUrl = document.getElementById('stic-opt-imgurl');
        const optImgFile = document.getElementById('stic-opt-imgfile');
        const optSize = document.getElementById('stic-opt-size');
        const optRadius = document.getElementById('stic-opt-radius');
        const optOpacity = document.getElementById('stic-opt-opacity');
        const optBg = document.getElementById('stic-opt-bg');
        const optColor = document.getElementById('stic-opt-color');

        optIcon.addEventListener('input', () => {
            settings.iconClass = optIcon.value.trim() || DEFAULT_SETTINGS.iconClass;
            saveSettings();
            applyBubbleStyle(bubble);
        });

        overlay.querySelectorAll('.stic-preset-btn').forEach((btn) => {
            btn.addEventListener('click', () => {
                const cls = btn.dataset.icon;
                settings.iconClass = cls;
                settings.imageUrl = '';
                optIcon.value = cls;
                optImgUrl.value = '';
                saveSettings();
                applyBubbleStyle(bubble);
                setStatus('Đã đổi icon bong bóng.');
            });
        });

        optImgUrl.addEventListener('change', () => {
            settings.imageUrl = optImgUrl.value.trim();
            saveSettings();
            applyBubbleStyle(bubble);
            setStatus('Đã cập nhật ảnh bong bóng.');
        });

        optImgFile.addEventListener('change', (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = () => {
                const img = new Image();
                img.onload = () => {
                    const canvas = document.createElement('canvas');
                    const maxDim = 160;
                    const scale = Math.min(maxDim / img.width, maxDim / img.height, 1);
                    canvas.width = Math.round(img.width * scale);
                    canvas.height = Math.round(img.height * scale);
                    canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                    settings.imageUrl = canvas.toDataURL('image/webp', 0.85);
                    optImgUrl.value = '(Ảnh đã tải lên từ máy)';
                    saveSettings();
                    applyBubbleStyle(bubble);
                    setStatus('Đã đổi ảnh bong bóng từ máy.');
                };
                img.src = reader.result;
            };
            reader.readAsDataURL(file);
            optImgFile.value = '';
        });

        optSize.addEventListener('input', () => {
            settings.size = Number(optSize.value);
            document.getElementById('stic-opt-size-val').textContent = `${settings.size}px`;
            saveSettings();
            applyBubbleStyle(bubble);
        });

        optRadius.addEventListener('input', () => {
            settings.radius = Number(optRadius.value);
            document.getElementById('stic-opt-radius-val').textContent = `${settings.radius}%`;
            saveSettings();
            applyBubbleStyle(bubble);
        });

        optOpacity.addEventListener('input', () => {
            settings.opacity = Number(optOpacity.value) / 100;
            document.getElementById('stic-opt-opacity-val').textContent = `${optOpacity.value}%`;
            saveSettings();
            applyBubbleStyle(bubble);
        });

        optBg.addEventListener('input', () => {
            settings.bgColor = optBg.value;
            saveSettings();
            applyBubbleStyle(bubble);
        });

        optColor.addEventListener('input', () => {
            settings.iconColor = optColor.value;
            saveSettings();
            applyBubbleStyle(bubble);
        });

        document.getElementById('stic-opt-clear-img').addEventListener('click', () => {
            settings.imageUrl = '';
            optImgUrl.value = '';
            saveSettings();
            applyBubbleStyle(bubble);
            setStatus('Đã gỡ ảnh nền bong bóng.');
        });

        document.getElementById('stic-opt-reset').addEventListener('click', () => {
            settings = { ...DEFAULT_SETTINGS };
            saveSettings();
            optIcon.value = settings.iconClass;
            optImgUrl.value = '';
            optSize.value = settings.size;
            optRadius.value = settings.radius;
            optOpacity.value = Math.round(settings.opacity * 100);
            optBg.value = settings.bgColor;
            optColor.value = settings.iconColor;
            document.getElementById('stic-opt-size-val').textContent = `${settings.size}px`;
            document.getElementById('stic-opt-radius-val').textContent = `${settings.radius}%`;
            document.getElementById('stic-opt-opacity-val').textContent = `${Math.round(settings.opacity * 100)}%`;
            applyBubbleStyle(bubble);
            setStatus('Đã khôi phục giao diện mặc định.');
        });
    }

    function processImageFile(fileOrBlob, fallbackName = 'image') {
        currentOriginalSize = fileOrBlob.size || 0;
        currentOriginalName = fileOrBlob.name || fallbackName;

        const objectUrl = URL.createObjectURL(fileOrBlob);
        const img = new Image();
        img.onload = () => {
            URL.revokeObjectURL(objectUrl);
            currentSourceImage = img;
            renderCleanJpg();
        };
        img.onerror = () => {
            URL.revokeObjectURL(objectUrl);
            setStatus('Không thể đọc tệp ảnh này.', true);
        };
        img.src = objectUrl;
    }

    function renderCleanJpg() {
        if (!currentSourceImage) return;

        const canvas = document.createElement('canvas');
        canvas.width = currentSourceImage.naturalWidth || currentSourceImage.width;
        canvas.height = currentSourceImage.naturalHeight || currentSourceImage.height;

        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(currentSourceImage, 0, 0);

        canvas.toBlob(
            (blob) => {
                if (!blob) {
                    setStatus('Lỗi khi chuyển đổi sang JPG.', true);
                    return;
                }
                currentJpgBlob = blob;
                if (currentJpgUrl) URL.revokeObjectURL(currentJpgUrl);
                currentJpgUrl = URL.createObjectURL(blob);

                const previewImg = document.getElementById('stic-preview-img');
                const previewBox = document.getElementById('stic-preview-box');
                const metaInfo = document.getElementById('stic-meta-info');

                previewImg.src = currentJpgUrl;
                previewBox.classList.add('has-image');
                metaInfo.innerHTML = `
                    <div><strong>Kích thước:</strong> ${canvas.width} × ${canvas.height} px</div>
                    <div><strong>Dung lượng:</strong> ${formatBytes(currentOriginalSize)} → <strong>${formatBytes(blob.size)}</strong> (JPG)</div>
                    <div><strong>Metadata:</strong> Đã xóa sạch (EXIF / PNG Info / Prompt AI)</div>
                `;
                setStatus('Đã xóa metadata và chuyển sang JPG.');
            },
            'image/jpeg',
            settings.jpgQuality
        );
    }

    function convertUrlToCleanPngBlob(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => {
                const c = document.createElement('canvas');
                c.width = img.width;
                c.height = img.height;
                c.getContext('2d').drawImage(img, 0, 0);
                c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob failed'))), 'image/png');
            };
            img.onerror = reject;
            img.src = url;
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', init);
    } else {
        init();
    }
})();
