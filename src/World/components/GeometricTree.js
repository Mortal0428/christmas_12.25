import * as THREE from 'three';
import { FontLoader } from 'three/addons/loaders/FontLoader.js';
import gsap from 'gsap';

export class GeometricTree {
    constructor() {
        this.group = new THREE.Group();
        this.dummy = new THREE.Object3D();
        this.count = 8000; // Increased to ensure long text (5 chars) fits
        this.particles = [];

        this.materialGold = new THREE.MeshStandardMaterial({
            color: 0xffd700, metalness: 1.0, roughness: 0.0, emissive: 0xffcc00, emissiveIntensity: 2.5, envMapIntensity: 3.0
        });
        this.materialRed = new THREE.MeshStandardMaterial({
            color: 0xff0000, metalness: 0.6, roughness: 0.1, emissive: 0xff0000, emissiveIntensity: 2.0
        });
        this.materialSnow = new THREE.MeshStandardMaterial({
            color: 0xffffff, metalness: 0.9, roughness: 0.0, emissive: 0xaaddff, emissiveIntensity: 1.5
        });
        this.materialBlue = new THREE.MeshStandardMaterial({
            color: 0xaaddff, metalness: 0.5, roughness: 0.2, emissive: 0xaaddff, emissiveIntensity: 0.8, envMapIntensity: 1.0, opacity: 0.8, transparent: true
        });

        this.goldData = []; this.redData = []; this.snowData = []; this.ornamentData = [];
        this.photos = [];
        this.photoGroup = new THREE.Group();
        this.group.add(this.photoGroup);
    }

    async init() {
        await this.loadFont();
        this.generateLayouts();
        this.createMeshes();
        this.createStar();

        // Load saved custom texts from localStorage
        this.loadSavedTexts();

        this.transitionTo('tree', 2);
    }

    loadSavedTexts() {
        try {
            const savedTexts = JSON.parse(localStorage.getItem('customTexts') || '{}');
            for (const [slot, text] of Object.entries(savedTexts)) {
                if (text) {
                    console.log(`Loading saved text "${text}" for slot "${slot}"`);
                    this.updateText(text, slot);
                }
            }
        } catch (e) {
            console.warn('Failed to load saved texts:', e);
        }
    }

    setPhoto(texture) { this.addPhoto(texture); }

    addPhoto(texture) {
        const aspect = texture.image.width / texture.image.height;
        const h = 2.5;
        const w = h * aspect;

        const geo = new THREE.PlaneGeometry(w, h);
        const mat = new THREE.MeshStandardMaterial({
            map: texture, side: THREE.DoubleSide, roughness: 0.2, metalness: 0.5, emissive: 0xffffff, emissiveMap: texture, emissiveIntensity: 0.2
        });

        const photo = new THREE.Mesh(geo, mat);

        const frameGeo = new THREE.BoxGeometry(w + 0.1, h + 0.1, 0.05);
        const frameMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 1, roughness: 0.1 });
        const frame = new THREE.Mesh(frameGeo, frameMat);
        frame.position.z = -0.03;
        photo.add(frame);

        this.photoGroup.add(photo);
        this.photos.push(photo);

        const stringGeo = new THREE.CylinderGeometry(0.02, 0.02, 1.5);
        const stringMat = new THREE.MeshBasicMaterial({ color: 0xffd700 });
        const string = new THREE.Mesh(stringGeo, stringMat);
        string.position.y = h / 2 + 0.75;
        photo.add(string);

        const hookGeo = new THREE.TorusGeometry(0.2, 0.05, 8, 16);
        const hookMat = new THREE.MeshStandardMaterial({ color: 0xffd700, metalness: 1 });
        const hook = new THREE.Mesh(hookGeo, hookMat);
        hook.position.y = h / 2;
        hook.rotation.y = Math.PI / 2;
        photo.add(hook);

        // Positions
        const hNorm = Math.random() * 0.7 + 0.15;
        const y = 12 - (hNorm * 24);
        const r = ((12 - y) * 0.45) + 2.8;
        const angle = Math.random() * Math.PI * 2;

        photo.userData.treePos = { x: r * Math.cos(angle), y: y, z: r * Math.sin(angle), ry: -angle + Math.PI / 2 };
        photo.userData.explodePos = { x: (Math.random() - 0.5) * 40, y: (Math.random() - 0.5) * 40, z: (Math.random() - 0.5) * 40 };

        photo.position.copy(photo.userData.treePos);
        photo.rotation.y = photo.userData.treePos.ry;
        photo.scale.set(0, 0, 0);
        gsap.to(photo.scale, { x: 1, y: 1, z: 1, duration: 1, ease: 'back.out' });

        const dummy = new THREE.Object3D();
        dummy.position.copy(photo.position);
        dummy.lookAt(0, y, 0);
        dummy.rotateY(Math.PI);
        photo.rotation.copy(dummy.rotation);
    }

    createMeshes() {
        // Use Octahedron for a "Crystal/Diamond" look that sparkles
        const geometry = new THREE.OctahedronGeometry(0.8, 0);
        const ornamentGeo = new THREE.IcosahedronGeometry(0.25, 0); // Smaller gems

        this.goldMesh = new THREE.InstancedMesh(geometry, this.materialGold, this.goldData.length);
        this.redMesh = new THREE.InstancedMesh(geometry, this.materialRed, this.redData.length);
        this.snowMesh = new THREE.InstancedMesh(geometry, this.materialSnow, this.snowData.length);
        this.ornamentMesh = new THREE.InstancedMesh(ornamentGeo, this.materialBlue, this.ornamentData.length);

        this.goldMesh.castShadow = false; this.goldMesh.receiveShadow = false;
        this.snowMesh.castShadow = false; this.snowMesh.receiveShadow = false;
        this.ornamentMesh.castShadow = false; this.ornamentMesh.receiveShadow = false;

        this.group.add(this.goldMesh);
        this.group.add(this.redMesh);
        this.group.add(this.snowMesh);
        this.group.add(this.ornamentMesh);
    }

    transitionTo(stateName, duration = 1.6) {
        this.state = stateName;

        const animate = (arr) => {
            arr.forEach(p => {
                let target = p.layouts[stateName];
                if (!target) {
                    if (stateName.startsWith('text')) target = p.layouts.text_huang || p.layouts.tree;
                    else target = p.layouts.tree;
                }
                if (!target) return;

                gsap.to(p.current, {
                    x: target.x, y: target.y, z: target.z,
                    s: target.s,
                    rx: target.rx, ry: target.ry, rz: target.rz,
                    duration: duration + Math.random() * 0.5,
                    ease: "power2.inOut",
                    delay: Math.random() * 0.2
                });
            });
        };
        animate(this.goldData); animate(this.redData); animate(this.snowData); animate(this.ornamentData);

        if (this.star) {
            if (stateName === 'tree') gsap.to(this.star.scale, { x: 1, y: 1, z: 1, duration: 1, delay: 1, ease: 'back.out' });
            else gsap.to(this.star.scale, { x: 0, y: 0, z: 0, duration: 0.5, ease: 'power2.in' });
        }

        this.photos.forEach((photo, i) => {
            if (stateName === 'tree') {
                const t = photo.userData.treePos;
                gsap.to(photo.position, { x: t.x, y: t.y, z: t.z, duration: duration, ease: 'power2.inOut' });
                const dummy = new THREE.Object3D();
                dummy.position.set(t.x, t.y, t.z); dummy.lookAt(0, t.y, 0); dummy.rotateY(Math.PI);
                gsap.to(photo.rotation, { x: dummy.rotation.x, y: dummy.rotation.y, z: dummy.rotation.z, duration: duration });
                gsap.to(photo.scale, { x: 1, y: 1, z: 1, duration: 0.5 });
            }
            else if (stateName === 'explode') {
                const e = photo.userData.explodePos;
                gsap.to(photo.position, { x: e.x, y: e.y, z: e.z, duration: duration, ease: 'power2.out' });
                gsap.to(photo.scale, { x: 1, y: 1, z: 1, duration: 0.5 });
            }
            else if (stateName.startsWith('text')) {
                const count = this.photos.length;
                const angle = (i / count) * Math.PI * 2;
                const r = 22;
                const x = r * Math.cos(angle);
                const z = r * Math.sin(angle);
                gsap.to(photo.position, { x: x, y: 0, z: z, duration: duration, ease: 'power2.out' });
                gsap.to(photo.scale, { x: 1.5, y: 1.5, z: 1.5, duration: 0.5 });
            }
        });
    }

    tick() {
        // Global Scene Spin (Stereo Rotation)
        if (this.state === 'explode') {
            this.group.rotation.y += 0.003;
        } else if (this.state && this.state.startsWith('text')) {
            this.group.rotation.y += 0.001;
        } else {
            this.group.rotation.y += 0.0005;
        }

        if (this.star) {
            this.star.rotation.y += 0.01;
            this.star.rotation.z = Math.sin(Date.now() * 0.001) * 0.1;
        }

        // State-specific Photo Updates
        if (this.state === 'explode') {
            this.photos.forEach((photo, idx) => {
                photo.rotation.y += 0.005;
                photo.position.y += Math.sin(Date.now() * 0.002 + idx) * 0.002;
                photo.rotation.z = Math.sin(Date.now() * 0.001 + idx) * 0.05;
            });
        }
        else if (this.state && this.state.startsWith('text')) {
            // Orbit Logic
            const orbitSpeed = 0.002;
            this.photos.forEach(photo => {
                const x = photo.position.x;
                const z = photo.position.z;
                photo.position.x = x * Math.cos(orbitSpeed) - z * Math.sin(orbitSpeed);
                photo.position.z = x * Math.sin(orbitSpeed) + z * Math.cos(orbitSpeed);
                photo.lookAt(0, 0, 0);
            });
        }

        const update = (mesh, data) => {
            for (let i = 0; i < data.length; i++) {
                const p = data[i];
                this.dummy.position.set(p.current.x, p.current.y, p.current.z);
                this.dummy.rotation.set(p.current.rx, p.current.ry, p.current.rz);
                this.dummy.scale.set(p.current.s, p.current.s, p.current.s);
                this.dummy.updateMatrix();
                mesh.setMatrixAt(i, this.dummy.matrix);
            }
            mesh.instanceMatrix.needsUpdate = true;
        };

        update(this.goldMesh, this.goldData);
        update(this.redMesh, this.redData);
        update(this.snowMesh, this.snowData);
        update(this.ornamentMesh, this.ornamentData);
    }

    loadFont() {
        return new Promise((resolve) => {
            const loader = new FontLoader();

            // Timeout after 5 seconds - continue without font if needed
            const timeout = setTimeout(() => {
                console.warn('Font loading timed out, continuing without external font');
                this.font = null;
                resolve();
            }, 5000);

            loader.load(
                'https://threejs.org/examples/fonts/helvetiker_bold.typeface.json',
                (font) => {
                    clearTimeout(timeout);
                    this.font = font;
                    resolve();
                },
                undefined, // onProgress
                (error) => {
                    clearTimeout(timeout);
                    console.warn('Font loading failed:', error);
                    this.font = null;
                    resolve(); // Still resolve to prevent hanging
                }
            );
        });
    }

    createStar() {
        const geo = new THREE.OctahedronGeometry(1.5, 0);
        const mat = new THREE.MeshStandardMaterial({
            color: 0xffff00, emissive: 0xffcc00, emissiveIntensity: 5.0, toneMapped: false, metalness: 1, roughness: 0
        });
        this.star = new THREE.Mesh(geo, mat);
        this.star.position.y = 13.5;
        this.group.add(this.star);
    }

    generateLayouts() {
        const goldCount = Math.floor(this.count * 0.45);
        const redCount = Math.floor(this.count * 0.15);
        const snowCount = this.count - goldCount - redCount;
        const ornamentCount = 350;

        const initParticle = (i) => ({
            current: { x: 0, y: 0, z: 0, s: 0, rx: 0, ry: 0, rz: 0 },
            target: { x: 0, y: 0, z: 0, s: 0, rx: 0, ry: 0, rz: 0 },
            layouts: {}
        });

        for (let i = 0; i < goldCount; i++) this.goldData.push(initParticle(i));
        for (let i = 0; i < redCount; i++) this.redData.push(initParticle(i));
        for (let i = 0; i < snowCount; i++) this.snowData.push(initParticle(i));
        for (let i = 0; i < ornamentCount; i++) this.ornamentData.push(initParticle(i));

        const baseParticles = [...this.goldData, ...this.redData, ...this.snowData];
        baseParticles.sort(() => Math.random() - 0.5);

        // Standard Tree Noise
        baseParticles.forEach(p => {
            const hNorm = Math.pow(Math.random(), 0.7);
            const y = 12 - (hNorm * 24);
            const baseR = (12 - y) * 0.45;
            const tierFreq = 4.0;
            const yMod = Math.abs(y - 12) % tierFreq;
            const bulge = (yMod / tierFreq) * 0.3 * (12 - y) * 0.1;
            let r = baseR + bulge;
            if (Math.random() > 0.7) r *= Math.random();
            const angle = Math.random() * Math.PI * 2;
            const x = r * Math.cos(angle);
            const z = r * Math.sin(angle);
            let s = Math.random() * 0.06 + 0.02;
            let yOff = 0;
            if (this.snowData.includes(p)) {
                if (r > baseR * 0.8) { yOff = 0.15; s += 0.02; }
            }
            if (this.redData.includes(p)) s = 0.1;
            p.layouts.tree = { x, y: y + yOff, z, s, rx: Math.random() * Math.PI, ry: Math.random() * Math.PI, rz: Math.random() * Math.PI };
        });

        // Ornament Spiral
        this.ornamentData.forEach((p, i) => {
            const progress = i / ornamentCount;
            const y = 11 - (progress * 23); // Slightly tighter height
            const r = ((12 - y) * 0.45) + 3.2; // Push out slightly
            const angle = progress * Math.PI * 12; // 6 Spirals
            const x = r * Math.cos(angle);
            const z = r * Math.sin(angle);
            p.layouts.tree = { x, y, z, s: 0.5 + Math.random() * 0.3, rx: Math.random(), ry: Math.random(), rz: Math.random() };
        });

        const allParticles = [...baseParticles, ...this.ornamentData];

        allParticles.forEach(p => {
            const r = 15 + Math.random() * 20;
            const theta = Math.random() * Math.PI * 2;
            const phi = Math.acos(2 * Math.random() - 1);
            p.layouts.explode = {
                x: r * Math.sin(phi) * Math.cos(theta),
                y: r * Math.sin(phi) * Math.sin(theta),
                z: r * Math.cos(phi),
                s: 0.02,
                rx: Math.random() * Math.PI, ry: Math.random() * Math.PI, rz: Math.random() * Math.PI
            };
        });

        const ptsHuang = this.sampleCanvasText("黄文轩");
        const ptsBirthday = this.sampleCanvasText("生日快乐");
        const ptsAnniv = this.sampleCanvasText("七周年快乐");

        const scrambled = [...allParticles].sort(() => Math.random() - 0.5);
        let idxH = 0, idxB = 0, idxA = 0;

        scrambled.forEach(p => {
            if (idxH < ptsHuang.length) {
                const pt = ptsHuang[idxH++];
                p.layouts.text_huang = { x: pt.x, y: pt.y, z: pt.z, s: 0.04 + Math.random() * 0.02, rx: 0, ry: 0, rz: 0 };
            } else p.layouts.text_huang = { x: 0, y: -200, z: 0, s: 0, rx: 0, ry: 0, rz: 0 };

            if (idxB < ptsBirthday.length) {
                const pt = ptsBirthday[idxB++];
                p.layouts.text_birthday = { x: pt.x, y: pt.y, z: pt.z, s: 0.04 + Math.random() * 0.02, rx: 0, ry: 0, rz: 0 };
            } else p.layouts.text_birthday = { x: 0, y: -200, z: 0, s: 0, rx: 0, ry: 0, rz: 0 };

            if (idxA < ptsAnniv.length) {
                const pt = ptsAnniv[idxA++];
                p.layouts.text_anniv = { x: pt.x, y: pt.y, z: pt.z, s: 0.04 + Math.random() * 0.02, rx: 0, ry: 0, rz: 0 };
            } else p.layouts.text_anniv = { x: 0, y: -200, z: 0, s: 0, rx: 0, ry: 0, rz: 0 };
        });
    }

    updateText(text, slotName = 'text_custom') {
        console.log(`Generating particles for: ${text} in slot ${slotName}`);
        const pts = this.sampleCanvasText(text);

        // Use all available particles
        const allParticles = [...this.goldData, ...this.redData, ...this.snowData, ...this.ornamentData];
        // Shuffle for random look
        const scrambled = [...allParticles].sort(() => Math.random() - 0.5);

        let idx = 0;
        scrambled.forEach(p => {
            if (idx < pts.length) {
                const pt = pts[idx++];
                p.layouts[slotName] = {
                    x: pt.x, y: pt.y, z: pt.z,
                    s: 0.04 + Math.random() * 0.02,
                    rx: 0, ry: 0, rz: 0
                };
            } else {
                // Hide unused particles for THIS slot
                p.layouts[slotName] = {
                    x: (Math.random() - 0.5) * 200,
                    y: -200 - Math.random() * 100,
                    z: (Math.random() - 0.5) * 200,
                    s: 0, rx: 0, ry: 0, rz: 0
                };
            }
        });

        // Trigger transition immediately
        this.transitionTo(slotName);
    }

    sampleCanvasText(text) {
        const canvas = document.createElement('canvas');
        const width = 4096; // ULTRA WIDE for Safety
        const height = 512;
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 200px "Microsoft YaHei", "SimHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(text, width / 2, height / 2);

        const imageData = ctx.getImageData(0, 0, width, height);
        const data = imageData.data;
        const points = [];
        const step = 4;

        for (let y = 0; y < height; y += step) {
            for (let x = 0; x < width; x += step) {
                const index = (y * width + x) * 4;
                if (data[index] > 128) {
                    points.push(new THREE.Vector3(
                        (x - width / 2) * 0.03, -(y - height / 2) * 0.03, 0
                    ));
                }
            }
        }
        return points;
    }
}
