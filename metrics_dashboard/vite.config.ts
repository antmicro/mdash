// Copyright (c) 2026 Antmicro <www.antmicro.com>
// SPDX-License-Identifier: Apache-2.0

import { svelte } from '@sveltejs/vite-plugin-svelte';
import { defineConfig } from 'vitest/config';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig({
    base: './',
    plugins: [svelte(), viteSingleFile()],
    define: {
        // Shown in the page's header, in the runs' date format
        __BUILD_DATE__: JSON.stringify(new Date().toISOString().slice(0, 16).replace('T', ' '))
    },
    build: {
        outDir: 'build'
    },
    test: {
        include: ['src/**/*.test.ts'],
        // Skip Aesir tests
        exclude: ['src/lib/aesir/**', 'src/lib/aesir-html/**']
    }
});
