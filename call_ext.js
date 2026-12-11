// ===== 通话扩展：悬浮窗 / 等待页缩小 / 随机接听 / AI 挂断（由 fix_patch.js 追加到 video_call.js 末尾） =====
(function () {
    const M = VideoCallModule;
    const sleep = ms => new Promise(r => setTimeout(r, ms));
    const MIN_SVG = '<svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 3.5l7 7M10.5 4.5v6h-6M20.5 20.5l-7-7M13.5 19.5v-6h6"/></svg>';
    const PHONE_SVG = '<svg class="vc-float-phone" viewBox="0 0 24 24"><path d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z"/></svg>';

    // 只认等待页本身，不再往上找父容器（以前会误藏整个 App，导致黑屏）
    const getLoading = () => document.getElementById('vc-scene-loading');

    function ensureWaitMinBtn() {
        let btn = document.getElementById('vc-wait-min-btn');
        if (!btn) {
            btn = document.createElement('button');
            btn.id = 'vc-wait-min-btn';
            btn.type = 'button';
            btn.className = 'vc-minimize-btn vc-wait-min-btn';
            btn.innerHTML = MIN_SVG;
            btn.addEventListener('click', e => {
                e.stopPropagation();
                M.minimizeCall();
            });
            document.body.appendChild(btn);
        }
        return btn;
    }

    function syncWaitMinBtn() {
        const btn = ensureWaitMinBtn();
        const screen = getLoading();
        const show = !!(M.state.isCallActive && !M.state.connectedAt && !M.state.isMinimized && screen && screen.style.display !== 'none');
        btn.style.display = show ? 'flex' : 'none';
    }

    // ---------- 拨出结果：每次独立随机 ----------
    M.rollCallResult = function () {
        const r = Math.random();
        if (r < 0.65) return 'answered';   // 65% 接通
        if (r < 0.85) return 'noanswer';   // 20% 未接
        if (r < 0.95) return 'rejected';   // 10% 拒绝
        return 'busy';                     // 5% 忙线
    };

    // 对方 10 分钟内答应过会接，就一定接通；以最近一次表态为准
    function promisedToAnswer(chat) {
        const yes = /打给我|打过来|打来吧|你打吧|我接|接你的?(电话|视频|语音)|等你的?(电话|视频|打)/;
        const no = /不接|接不了|没法接|不方便|别打|不要打|先别|晚点再打/;
        const recent = (chat.history || []).filter(m => m.role === 'assistant' && Date.now() - m.timestamp < 600000);
        for (let i = recent.length - 1; i >= 0; i--) {
            const text = String(recent[i].content || '').replace(/<thinking>[\s\S]*?<\/thinking>/g, '');
            if (no.test(text)) return false;
            if (yes.test(text)) return true;
        }
        return false;
    }

    M.runConnectionSequence = async function (chat, type, isIncoming) {
        const seq = this.state.callSeq;
        const alive = () => this.state.isCallActive && this.state.callSeq === seq;
        const main = document.getElementById('vc-status-main');
        const sub = document.getElementById('vc-status-sub');
        const say = (a, b, color) => {
            main.textContent = a; sub.textContent = b;
            main.style.color = color || 'rgba(255,255,255,0.9)';
            main.style.opacity = 1;
        };
        syncWaitMinBtn();

        if (!isIncoming) {
            const result = promisedToAnswer(chat) ? 'answered' : this.rollCallResult();
            say('正在连线中...', 'HANDSHAKE_INIT');
            await sleep(1500);
            if (!alive()) return;
            if (result !== 'busy') say('对方已收到邀请', 'WAITING_RESPONSE');
            // 响铃时长：接通 2~8 秒，拒绝 3~10 秒，无人接 2 分钟，忙线几乎立刻
            const wait = { answered: 2000 + Math.random() * 6000, rejected: 3000 + Math.random() * 7000, noanswer: 120000, busy: 500 }[result];
            await sleep(wait);
            if (!alive()) return;
            if (result !== 'answered') {
                this.state.pendingResult = result;
                const msg = { noanswer: '对方无应答', rejected: '对方已拒绝', busy: '对方忙线中' }[result];
                say(msg, 'CALL_ENDED', '#ff453a');
                if (this.state.isMinimized) showToast(msg);
                await sleep(1800);
                if (alive()) await this.endCall(true, result);
                return;
            }
        }

        say('信号接通中...', 'SYNCING_PACKETS');
        try {
            const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('Timeout')), isIncoming ? 300000 : 120000));
            const res = await Promise.race([this.fetchInitialAiResponse(chat, type, isIncoming), timeout]);
            if (!alive()) return;
            this.state.initialAiResponse = res;
        } catch (e) {
            if (!alive()) return;
            if (!isIncoming && e.message === 'Timeout') {
                if (this.state.isMinimized) showToast('对方无应答');
                return this.endCall(true, 'noanswer');
            }
        }
        say('连接成功', 'LINK_ESTABLISHED', '#34c759');
        setTimeout(() => { if (alive()) this.transitionToCallScene(); }, 800);
    };

    // ---------- 开始 / 接通切换 / 结束 ----------
    const origStart = M.startCall;
    M.startCall = function (...args) {
        if (this.state.isCallActive) { showToast('正在通话中'); return; }
        this.state.callSeq = (this.state.callSeq || 0) + 1;
        this.state.pendingResult = null;
        this.state.connectedAt = 0;
        this.state.isMinimized = false;
        const ret = origStart.apply(this, args);
        syncWaitMinBtn();
        return ret;
    };

    const origTransition = M.transitionToCallScene;
    if (typeof origTransition === 'function') {
        M.transitionToCallScene = function (...args) {
            const wasMin = !!this.state.isMinimized;
            const ret = origTransition.apply(this, args);
            syncWaitMinBtn();
            if (wasMin) this.minimizeCall();
            return ret;
        };
    }

    const origEnd = M.endCall;
    M.endCall = function (isLoading, reason) {
        if (!this.state.isCallActive) return;
        if (this.state.connectedAt) this.state.seconds = Math.floor((Date.now() - this.state.connectedAt) / 1000);
        this.state.isMinimized = false;
        const waitBtn = document.getElementById('vc-wait-min-btn');
        if (waitBtn) waitBtn.style.display = 'none';
        const floatEl = document.getElementById('vc-floating-window');
        if (floatEl) floatEl.style.display = 'none';
        document.getElementById('vc-context-menu')?.remove();
        const input = document.getElementById('vc-input-overlay');
        if (input) input.style.display = 'none';
        return origEnd.call(this, isLoading, reason || this.state.pendingResult || undefined);
    };

    // ---------- 真实计时（按系统时间算，切后台回来也准） ----------
    M.startTimer = function () {
        clearInterval(this.state.timerInterval);
        this.state.connectedAt = Date.now();
        this.state.seconds = 0;
        syncWaitMinBtn();
        let saved = 0;
        const tick = () => {
            const s = this.state.seconds = Math.floor((Date.now() - this.state.connectedAt) / 1000);
            const head = document.getElementById('vc-call-timer');
            const mini = document.getElementById('vc-float-timer');
            if (head) head.textContent = [s / 3600, s % 3600 / 60, s % 60].map(n => String(Math.floor(n)).padStart(2, '0')).join(':');
            if (mini) mini.textContent = this.formatClock(s);
            if (s - saved >= 5) { saved = s; this.persistSnapshot(); }
        };
        tick();
        this.state.timerInterval = setInterval(tick, 500);
    };

    // ---------- AI 自己挂断 ----------
    M.parseAndAddAiResponse = function (fullText) {
        const seq = this.state.callSeq;
        const alive = () => this.state.isCallActive && this.state.callSeq === seq;
        const hang = /[\[【][^\[\]【】：:]{0,30}?挂断了(?:视频|语音)?(?:通话|电话)?[\]】]/g;
        const wantsHangup = hang.test(fullText);
        const regex = /\[(.*?)[：:]([\s\S]+?)\]/g;
        const text = fullText.replace(hang, '');
        let match, delay = 500;
        while ((match = regex.exec(text)) !== null) {
            const type = /画面|环境|动作/.test(match[1]) ? 'visual' : 'voice';
            const content = match[2].trim();
            setTimeout(() => { if (alive()) this.addMessage('ai', type, content); }, delay);
            delay += 2000;
        }
        if (wantsHangup) setTimeout(() => {
            if (!alive()) return;
            showToast('对方已挂断');
            this.endCall();
        }, delay + 1500);
    };

    // ---------- 悬浮窗（支持等待页 & 通话页） ----------
    const origMin = M.minimizeCall;
    M.minimizeCall = function () {
        if (!this.state.isCallActive) return;
        this.state.isMinimized = true;
        const el = document.getElementById('vc-floating-window');
        if (!el.querySelector('.vc-float-phone')) el.insertAdjacentHTML('afterbegin', PHONE_SVG);
        el.classList.toggle('vc-float-voice', this.state.callType === 'voice');
        if (typeof origMin === 'function') origMin.call(this);

        // 等待页和通话页都收起
        ['vc-scene-loading', 'vc-scene-call'].forEach(id => {
            const scene = document.getElementById(id);
            if (scene) { scene.classList.add('vc-hidden'); scene.style.display = 'none'; }
        });
        syncWaitMinBtn();

        el.style.display = 'flex';
        document.getElementById('vc-float-timer').textContent = this.state.connectedAt ? this.formatClock(this.state.seconds) : '等待中';
    };

    function restoreFromFloat() {
        M.state.isMinimized = false;
        const el = document.getElementById('vc-floating-window');
        if (el) el.style.display = 'none';
        const screen = getLoading();
        if (!M.state.connectedAt && screen) {
            screen.classList.remove('vc-hidden');
            screen.style.display = 'flex';
            screen.style.opacity = 1;
            syncWaitMinBtn();
            return true;
        }
        syncWaitMinBtn();
        return false;
    }

    M.initDraggable = function (el) {
        let start = null, moved = false;
        const untuck = () => el.classList.remove('vc-tuck-left', 'vc-tuck-right');
        const place = (x, y) => {
            const maxX = window.innerWidth - el.offsetWidth;
            const maxY = window.innerHeight - el.offsetHeight - 60;
            el.style.left = Math.max(0, Math.min(maxX, x)) + 'px';
            el.style.top = Math.max(50, Math.min(maxY, y)) + 'px';
            el.style.right = el.style.bottom = 'auto';
        };
        el.addEventListener('pointerdown', e => {
            const r = el.getBoundingClientRect();
            start = { x: e.clientX, y: e.clientY, left: r.left, top: r.top };
            moved = false;
            el.setPointerCapture(e.pointerId);
        });
        el.addEventListener('pointermove', e => {
            if (!start) return;
            const dx = e.clientX - start.x, dy = e.clientY - start.y;
            if (!moved && Math.hypot(dx, dy) < 6) return;
            if (!moved) { moved = true; untuck(); el.style.transition = 'none'; }
            place(start.left + dx, start.top + dy);
        });
        const up = () => {
            if (!start) return;
            start = null;
            el.style.transition = '';
            if (!moved) return;
            const r = el.getBoundingClientRect();
            const side = r.left <= 18 ? 'left' : r.right >= window.innerWidth - 18 ? 'right' : '';
            if (!side) return;
            el.classList.add('vc-tuck-' + side);
            el.style.left = side === 'left' ? '0px' : 'auto';
            el.style.right = side === 'right' ? '0px' : 'auto';
        };
        el.addEventListener('pointerup', up);
        el.addEventListener('pointercancel', up);
        // 先于“点击回到通话”执行：拖动后不触发；收起状态下第一次点击只展开；等待页恢复时还原等待页
        el.addEventListener('click', e => {
            const left = el.classList.contains('vc-tuck-left');
            const tucked = left || el.classList.contains('vc-tuck-right');
            if (moved) {
                e.stopImmediatePropagation();
                return;
            }
            if (tucked) {
                e.stopImmediatePropagation();
                untuck();
                el.style.left = left ? '10px' : 'auto';
                el.style.right = left ? 'auto' : '10px';
                return;
            }
            if (restoreFromFloat()) {
                e.stopImmediatePropagation();
            }
        }, true);
    };
})();
