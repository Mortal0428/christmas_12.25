import '/src/styles/style.css';
import { World } from './World/World.js';

async function main() {
    try {
        const container = document.querySelector('#canvas');
        const world = new World(container);
        await world.init();
        console.log("🎄 Christmas Tree loaded successfully!");
    } catch (err) {
        console.error("Failed to initialize:", err);
        // Always hide loading screen even on error
        const loading = document.getElementById('loading');
        if (loading) loading.classList.add('hidden');
        alert("加载失败，请刷新重试。错误: " + err.message);
    }
}

// Ensure loading screen is hidden after 10 seconds no matter what
setTimeout(() => {
    const loading = document.getElementById('loading');
    if (loading && !loading.classList.contains('hidden')) {
        console.warn("Forced hiding loading screen after timeout");
        loading.classList.add('hidden');
    }
}, 10000);

main();
