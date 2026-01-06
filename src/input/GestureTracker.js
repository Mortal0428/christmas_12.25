// MediaPipe is loaded via CDN in index.html
// Access via window.Hands and window.Camera

export class GestureTracker {
    constructor() {
        this.videoElement = document.getElementById('input-video');
        this.statusElement = document.getElementById('gesture-status');

        // Use global Hands from CDN
        this.hands = new window.Hands({
            locateFile: (file) => {
                return `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`;
            }
        });

        this.hands.setOptions({
            maxNumHands: 1,
            modelComplexity: 0,
            minDetectionConfidence: 0.5,
            minTrackingConfidence: 0.5
        });

        this.hands.onResults(this.onResults.bind(this));

        this.rotationSpeed = 0;
        this.isActive = false;

        this.pose = 'NONE';
        this.poseHistory = [];

        this.pinchDist = 0;
        this.isPinched = false;

        // Swipe Vars
        this.xHistory = [];
        this.lastSwipeTime = 0;
        this.swipeDirection = null;

        this.poseNames = {
            'OPEN': '相册散开',
            'FIST': '复原圣诞树',
            'ONE': '显示: 黄文轩',
            'TWO': '显示: 生日快乐',
            'THREE': '显示: 七周年快乐',
            'FOUR': '关闭照片',
            'SWIPE_LEFT': '向左旋转',
            'SWIPE_RIGHT': '向右旋转',
            'OTHER': '未知手势',
            'NONE': '等待指令...'
        };
    }

    async start() {
        if (this.isActive) return;

        console.log("GestureTracker: Starting camera...");
        this.videoElement.classList.add('active');
        this.isActive = true;

        try {
            const stream = await navigator.mediaDevices.getUserMedia({
                video: { width: 640, height: 480 }
            });
            this.videoElement.srcObject = stream;
            await this.videoElement.play();

            this.lastPredictTime = 0;
            this.predictInterval = 50; // 20 FPS

            const predictLoop = async () => {
                if (!this.isActive) return;

                const now = Date.now();
                if (now - this.lastPredictTime > this.predictInterval) {
                    this.lastPredictTime = now;
                    if (this.hands) {
                        await this.hands.send({ image: this.videoElement });
                    }
                }
                requestAnimationFrame(predictLoop);
            };
            predictLoop();

            this.updateStatus("🔍 正在寻找手势...", "searching");

        } catch (e) {
            console.error('GestureTracker Error:', e);
            alert('Camera error. Please allow permissions.');
            this.stop();
        }
    }

    stop() {
        this.isActive = false;
        this.videoElement.classList.remove('active');
        if (this.statusElement) this.statusElement.classList.add('hidden');
        if (this.videoElement.srcObject) {
            const tracks = this.videoElement.srcObject.getTracks();
            tracks.forEach(track => track.stop());
            this.videoElement.srcObject = null;
        }
    }

    onResults(results) {
        this.swipeDirection = null; // Reset per frame

        if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
            const landmarks = results.multiHandLandmarks[0];

            // 1. Rotation
            const x = landmarks[8].x;
            const center = 0.5;
            const deadzone = 0.15;
            if (x < center - deadzone) this.rotationSpeed = -((center - deadzone) - x) * 6;
            else if (x > center + deadzone) this.rotationSpeed = (x - (center + deadzone)) * 6;
            else this.rotationSpeed = 0;
            this.rotationSpeed = Math.max(-2, Math.min(2, this.rotationSpeed));

            // 2. Pinch
            const thumb = landmarks[4];
            const index = landmarks[8];
            const dist = Math.sqrt(Math.pow(thumb.x - index.x, 2) + Math.pow(thumb.y - index.y, 2));
            this.isPinched = (dist < 0.05);
            this.pinchDist = dist;

            // 3. Swipe Detection
            const now = Date.now();
            if (now - this.lastSwipeTime > 1000) {
                this.xHistory.push(x);
                if (this.xHistory.length > 10) this.xHistory.shift();

                if (this.xHistory.length === 10) {
                    const start = (this.xHistory[0] + this.xHistory[1] + this.xHistory[2]) / 3;
                    const end = (this.xHistory[7] + this.xHistory[8] + this.xHistory[9]) / 3;
                    const dx = end - start;

                    // L->R (x increases)
                    if (dx > 0.15) {
                        this.swipeDirection = 'RIGHT';
                        this.lastSwipeTime = now;
                        this.xHistory = [];
                    } else if (dx < -0.15) {
                        this.swipeDirection = 'LEFT';
                        this.lastSwipeTime = now;
                        this.xHistory = [];
                    }
                }
            }

            // 4. Pose
            if (!this.swipeDirection) {
                const rawPose = this.detectPose(landmarks);
                if (!this.poseHistory) this.poseHistory = [];
                this.poseHistory.push(rawPose);
                if (this.poseHistory.length > 8) this.poseHistory.shift(); // 8 frames = ~0.4s (Balanced)

                const isStable = this.poseHistory.length >= 8 && this.poseHistory.every(p => p === rawPose);
                if (isStable) {
                    this.pose = rawPose;
                }
            }

            // Feedback
            if (this.swipeDirection) {
                const label = this.swipeDirection === 'LEFT' ? '向左挥动' : '向右挥动';
                this.updateStatus(`💨 ${label}`, 'active');
            } else if (this.pose !== 'NONE' && this.pose !== 'OTHER') {
                const poseName = this.poseNames[this.pose] || this.pose;
                this.updateStatus(`✨ ${poseName}`, 'active');
            } else {
                this.updateStatus(`🖐️ 已捕获手掌`, 'detected');
            }

        } else {
            this.rotationSpeed *= 0.9;
            if (Math.abs(this.rotationSpeed) < 0.01) this.rotationSpeed = 0;
            this.isPinched = false;
            this.poseHistory = [];
            this.pose = 'NONE';
            this.xHistory = [];

            this.updateStatus("🔍 正在寻找手势...", "searching");
        }
    }

    detectPose(lm) {
        const isExtended = (tipIdx, pipIdx) => {
            const dTip = Math.sqrt(Math.pow(lm[tipIdx].x - lm[0].x, 2) + Math.pow(lm[tipIdx].y - lm[0].y, 2));
            const dPip = Math.sqrt(Math.pow(lm[pipIdx].x - lm[0].x, 2) + Math.pow(lm[pipIdx].y - lm[0].y, 2));
            return dTip > dPip * 1.0;
        };

        const i = isExtended(8, 6);
        const m = isExtended(12, 10);
        const r = isExtended(16, 14);
        const p = isExtended(20, 18);

        if (i && m && r && p) return 'OPEN';
        if (i && m && r && !p) return 'THREE';
        if (i && m && !r && !p) return 'TWO';
        if (i && !m && !r && !p) return 'ONE';
        if (!i && !m && !r && !p) return 'FIST';

        return 'OTHER';
    }

    updateStatus(text, type = 'default') {
        if (!this.statusElement) this.statusElement = document.getElementById('gesture-status');
        if (!this.statusElement) return;

        this.statusElement.textContent = text;
        this.statusElement.className = '';
        this.statusElement.classList.add(type);
        if (this.isActive) this.statusElement.classList.remove('hidden');
    }

    getRotation() { return this.rotationSpeed; }
    getIsPinched() { return this.isPinched; }
    getPose() { return this.pose; }
    getPinchDist() { return this.pinchDist || 0; }
    getSwipe() { return this.swipeDirection; }
}
