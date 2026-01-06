import * as THREE from 'three';
import gsap from 'gsap';

export class Interaction {
    constructor(camera, tree) {
        this.camera = camera;
        this.tree = tree;

        this.states = ['tree', 'explode', 'text_huang', 'text_birthday', 'text_anniv'];
        this.currentStateIndex = 0;

        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();

        this.lastPinchTime = 0;

        this.initEvents();
    }

    initEvents() {
        window.addEventListener('click', (e) => this.handleClick(e.clientX, e.clientY));

        const btnMusic = document.getElementById('btn-music');
        if (btnMusic) btnMusic.addEventListener('click', () => this.toggleMusic());

        // Custom Text Input
        const btnUpdateText = document.getElementById('btn-update-text');
        const inputCustomText = document.getElementById('custom-text');
        if (btnUpdateText && inputCustomText) {
            btnUpdateText.addEventListener('click', (e) => {
                e.stopPropagation();
                const text = inputCustomText.value.trim();
                const slot = document.getElementById('text-slot').value;
                if (text && slot) {
                    this.tree.updateText(text, slot);
                    // Save to localStorage for persistence
                    const savedTexts = JSON.parse(localStorage.getItem('customTexts') || '{}');
                    savedTexts[slot] = text;
                    localStorage.setItem('customTexts', JSON.stringify(savedTexts));
                    console.log(`Saved "${text}" to slot "${slot}"`);
                    // Update Camera Z for text View
                    gsap.to(this.camera.position, { z: 35, duration: 2 });
                }
            });
            inputCustomText.addEventListener('click', (e) => e.stopPropagation());
            // Allow Enter key
            inputCustomText.addEventListener('keypress', (e) => {
                if (e.key === 'Enter') btnUpdateText.click();
            });
        }

        const btnUpload = document.getElementById('btn-upload');
        const fileInput = document.getElementById('file-input');
        if (btnUpload && fileInput) {
            btnUpload.addEventListener('click', (e) => {
                e.preventDefault(); e.stopPropagation(); fileInput.click();
            });
            fileInput.addEventListener('change', (e) => {
                const files = Array.from(e.target.files);
                if (files.length > 0) {
                    files.forEach(file => {
                        const reader = new FileReader();
                        reader.onload = (event) => {
                            const img = new Image();
                            img.onload = () => {
                                const tex = new THREE.Texture(img);
                                tex.needsUpdate = true;
                                tex.colorSpace = THREE.SRGBColorSpace;
                                this.tree.addPhoto(tex);
                            };
                            img.src = event.target.result;
                        };
                        reader.readAsDataURL(file);
                    });
                }
            });
            fileInput.addEventListener('click', (e) => e.stopPropagation());
        }

        const overlay = document.getElementById('photo-overlay');
        const btnClose = document.getElementById('btn-close');
        if (btnClose) btnClose.addEventListener('click', () => overlay.classList.add('hidden'));
    }

    setGesture(g) { this.gesture = g; }

    update() {
        if (!this.gesture || !this.gesture.isActive) return;

        // 1. Swipe Rotation
        const swipe = this.gesture.getSwipe();
        if (swipe === 'RIGHT') {
            gsap.to(this.tree.group.rotation, { y: "+=0.6", duration: 0.8, ease: 'power2.out' });
        } else if (swipe === 'LEFT') {
            gsap.to(this.tree.group.rotation, { y: "-=0.6", duration: 0.8, ease: 'power2.out' });
        }

        // 2. In-Place Zoom (Stateless)
        if (this.tree.photos && this.tree.photos.length > 0) {
            const camDir = new THREE.Vector3();
            this.camera.getWorldDirection(camDir);

            let bestPhoto = null;
            let maxDot = 0.985; // Stricter precision (needs to be closer to center)

            // Find Focused Photo
            this.tree.photos.forEach(photo => {
                const photoDir = photo.position.clone().sub(this.camera.position).normalize();
                const dot = camDir.dot(photoDir);
                if (dot > maxDot) {
                    maxDot = dot;
                    bestPhoto = photo;
                }
            });

            // Apply Effects
            const isPinched = this.gesture.getIsPinched();

            this.tree.photos.forEach(photo => {
                let targetScale = 1.0;

                // Base scale varies by state
                if (this.tree.state && this.tree.state.startsWith('text')) targetScale = 1.5;

                if (photo === bestPhoto) {
                    if (isPinched) {
                        targetScale = 5.0; // Huge zoom
                        photo.renderOrder = 999; // On top
                        // Optional: Rotate to face camera perfectly
                        photo.lookAt(this.camera.position);
                    } else {
                        targetScale = targetScale * 1.5; // Hover multiplier
                        photo.renderOrder = 1;
                        // photo.lookAt(0,0,0); // Revert? No, keep current rot or let tick handle it
                    }
                } else {
                    photo.renderOrder = 0;
                }

                // Smooth Lerp
                photo.scale.lerp(new THREE.Vector3(targetScale, targetScale, targetScale), 0.1);
            });
        }

        // 3. Pose Switching (Disable if pinching to avoid conflict)
        if (!swipe && !this.gesture.getIsPinched()) {
            // Cooldown Check (2 seconds)
            if (this.lastStateChange && Date.now() - this.lastStateChange < 2000) return;

            const pose = this.gesture.getPose();
            let target = null;
            let camZ = 25;

            if (pose === 'OPEN') { target = 'explode'; camZ = 25; }
            else if (pose === 'FIST') { target = 'tree'; camZ = 25; }
            else if (pose === 'ONE') { target = 'text_huang'; camZ = 35; }
            else if (pose === 'TWO') { target = 'text_birthday'; camZ = 35; }
            else if (pose === 'THREE') { target = 'text_anniv'; camZ = 35; }

            if (target && this.tree.state !== target) {
                this.tree.transitionTo(target);
                this.lastStateChange = Date.now(); // Set timestamp
                const idx = this.states.indexOf(target);
                if (idx !== -1) this.currentStateIndex = idx;

                gsap.to(this.camera.position, { z: camZ, duration: 2 });
            }
        }
    }

    handleClick(clientX, clientY) {
        this.mouse.x = (clientX / window.innerWidth) * 2 - 1;
        this.mouse.y = - (clientY / window.innerHeight) * 2 + 1;
        this.raycaster.setFromCamera(this.mouse, this.camera);

        const intersects = this.raycaster.intersectObjects(this.tree.photos || [], true);
        if (intersects.length > 0) {
            const hit = intersects[0].object;
            let mesh = hit;
            while (mesh && !mesh.material?.map) mesh = mesh.parent;
            if (mesh && mesh.material.map) {
                this.showPhoto(mesh.material.map.image.src);
                return;
            }
        }

        this.nextState();
        this.playMusic();
    }

    showPhoto(src) {
        const overlay = document.getElementById('photo-overlay');
        const img = document.getElementById('overlay-img');
        img.src = src;
        overlay.classList.remove('hidden');
    }

    nextState() {
        this.currentStateIndex = (this.currentStateIndex + 1) % this.states.length;
        const next = this.states[this.currentStateIndex];
        this.tree.transitionTo(next);
        if (next.startsWith('text')) gsap.to(this.camera.position, { z: 35, duration: 2 });
        else gsap.to(this.camera.position, { z: 25, duration: 2 });
    }

    playMusic() {
        const audio = document.getElementById('bgm');
        if (audio && audio.paused) {
            audio.play().catch(() => { });
            const btn = document.getElementById('btn-music');
            if (btn) btn.textContent = "🔇 Stop Music";
        }
    }

    toggleMusic() {
        const audio = document.getElementById('bgm');
        const btn = document.getElementById('btn-music');
        if (audio.paused) {
            audio.play();
            btn.textContent = "🔇 Stop Music";
        } else {
            audio.pause();
            btn.textContent = "🎵 Play Music";
        }
    }
}
