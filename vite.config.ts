import fs from 'node:fs';
import inertia from '@inertiajs/vite';
import tailwindcss from '@tailwindcss/vite';
import { wgslVitePlugin } from '@vgpu/wgsl/loader-vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { defineConfig, lazyPlugins, loadEnv } from 'vite-plus';

export default defineConfig(({ mode }) => {
    const env = loadEnv(mode, process.cwd(), '');
    const vitePort = Number(env.FORWARD_VITE_PORT ?? 5173);
    const certDir = env.FORWARD_CERT_DIR ?? 'storage/certs';
    const https =
        env.FORWARD_VITE_HTTPS === 'true'
            ? {
                  cert: fs.readFileSync(`${certDir}/localhost.pem`),
                  key: fs.readFileSync(`${certDir}/localhost-key.pem`),
              }
            : undefined;

    return {
        lint: {
            ignorePatterns: ['public/**', 'bootstrap/ssr/**', 'storage/**', 'target/**'],
            options: { denyWarnings: true, typeAware: true, typeCheck: true },
        },
        fmt: {
            printWidth: 120,
            tabWidth: 4,
            singleQuote: true,
            ignorePatterns: ['**/*.md', 'resources/views/**'],
        },
        plugins: lazyPlugins(() => [
            laravel({
                input: 'resources/js/app.tsx',
                refresh: ['resources/views/**'],
                // The Rust server uses HTTP by default.
                detectTls: false,
            }),
            inertia(),
            react(),
            tailwindcss(),
            wgslVitePlugin(),
        ]),
        server: {
            host: 'localhost',
            port: vitePort,
            https,
            // The app writes to storage/ and Cargo to target/: neither is a change to the frontend.
            watch: { ignored: ['**/storage/**', '**/target/**'] },
        },
    };
});
