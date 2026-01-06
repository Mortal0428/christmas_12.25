import { defineConfig } from 'vite';

export default defineConfig({
    server: {
        host: true, // Listen on all local IPs
        port: 5173
    },
    build: {
        outDir: 'dist',
        assetsDir: 'assets'
    }
});
