import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GeometricTree } from './components/GeometricTree.js';
import { Interaction } from './systems/interaction.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';

import { GestureTracker } from '../input/GestureTracker.js';

export class World {
    constructor(container) {
        this.container = container;

        // Scene
        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(0x0a1024, 0.02); // Deep Blue Fog

        // Camera
        this.camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 100);
        this.camera.position.set(0, 5, 25);

        // Renderer
        this.renderer = new THREE.WebGLRenderer({
            canvas: container,
            antialias: false, // Post-processing handles this or makes it heavy
            alpha: true,
            powerPreference: "high-performance"
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5)); // Optimize perf
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
        this.renderer.toneMappingExposure = 1.0;

        // Post Processing - BLOOM
        this.composer = new EffectComposer(this.renderer);
        const renderPass = new RenderPass(this.scene, this.camera);
        this.composer.addPass(renderPass);

        const bloomPass = new UnrealBloomPass(
            new THREE.Vector2(window.innerWidth, window.innerHeight),
            1.5, // Strength: High for sparkle
            0.5, // Radius: Medium
            0.1  // Threshold: Low so even small lights glow
        );
        this.composer.addPass(bloomPass);

        // Environment
        this.createEnvironment();

        // Components
        this.tree = new GeometricTree();
        this.scene.add(this.tree.group);

        // Interaction
        this.interaction = new Interaction(this.camera, this.tree);

        // Gesture Tracker
        this.gesture = new GestureTracker();
        this.interaction.setGesture(this.gesture);

        // Controls
        this.controls = new OrbitControls(this.camera, this.container);
        this.controls.enableDamping = true;
        this.controls.dampingFactor = 0.05;
        this.controls.maxPolarAngle = Math.PI / 2 + 0.1;
        this.controls.minDistance = 5;
        this.controls.maxDistance = 50;
        this.controls.autoRotate = true;
        this.controls.autoRotateSpeed = 0.6;

        window.addEventListener('resize', this.onResize.bind(this));

        // Gesture Button Logic
        const btnGesture = document.getElementById('btn-gesture');
        if (btnGesture) {
            btnGesture.addEventListener('click', () => {
                if (!this.gesture.isActive) {
                    this.gesture.start();
                    btnGesture.textContent = "🖐️ Stop Hand";
                    this.controls.autoRotate = false; // Disable auto rotate to let hand take over
                } else {
                    this.gesture.stop();
                    btnGesture.textContent = "🪄 Hand Control";
                    this.controls.autoRotate = true;
                }
            });
        }
    }

    async init() {
        await this.tree.init();
        document.getElementById('loading').classList.add('hidden');
        this.renderer.setAnimationLoop(() => this.render());
    }

    createEnvironment() {
        // 1. Moonlight (Cold, Side)
        const moonlight = new THREE.DirectionalLight(0xaaccff, 2.0);
        moonlight.position.set(-10, 20, 10);
        moonlight.castShadow = true;
        this.scene.add(moonlight);

        // 2. Ambient (Deep Blue)
        const ambient = new THREE.AmbientLight(0x050510, 0.6);
        this.scene.add(ambient);

        // 3. Warm Point Lights (To light up the gold from inside)
        const warmLight = new THREE.PointLight(0xffaa00, 3, 40);
        warmLight.position.set(5, 5, 5);
        this.scene.add(warmLight);

        const warmLight2 = new THREE.PointLight(0xff4400, 2, 40);
        warmLight2.position.set(-5, 2, -5);
        this.scene.add(warmLight2);

        // 4. Falling Snow (Background)
        const snowGeo = new THREE.BufferGeometry();
        const snowCount = 1500;
        const pos = [];
        for (let i = 0; i < snowCount; i++) {
            pos.push(
                (Math.random() - 0.5) * 60,
                (Math.random() - 0.5) * 60,
                (Math.random() - 0.5) * 60
            );
        }
        snowGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        const snowMat = new THREE.PointsMaterial({
            color: 0xffffff,
            size: 0.08,
            transparent: true,
            opacity: 0.7,
            blending: THREE.AdditiveBlending
        });
        this.fallingSnow = new THREE.Points(snowGeo, snowMat);
        this.scene.add(this.fallingSnow);
    }

    onResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.composer.setSize(window.innerWidth, window.innerHeight);
    }

    render() {
        this.controls.update();
        if (this.tree) this.tree.tick();
        if (this.interaction) this.interaction.update();

        // Gesture Rotation
        if (this.gesture && this.gesture.isActive) {
            const rot = this.gesture.getRotation(); // -2 to 2 typically
            if (Math.abs(rot) > 0.01) {
                // Rotate tree group? Or camera? Rotating tree is clearer.
                this.tree.group.rotation.y += rot * 0.02;
            }
        }

        // Snow Animation - More turbulent
        if (this.fallingSnow) {
            // this.fallingSnow.rotation.y -= 0.001;
            const positions = this.fallingSnow.geometry.attributes.position.array;
            for (let i = 1; i < positions.length; i += 3) {
                positions[i] -= 0.03;
                if (positions[i] < -30) positions[i] = 30;
            }
            this.fallingSnow.geometry.attributes.position.needsUpdate = true;
            this.fallingSnow.rotation.y += 0.0005; // Gentle spin of whole system
        }

        // Render via Composer
        this.composer.render();
    }
}
