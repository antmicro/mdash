<!-- Copyright (c) 2026 Antmicro <www.antmicro.com> -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script lang="ts">
    import '#lib/aesir/src/styles/aesir-global.css';
    import '#lib/aesir/src/styles/aesir-motion.css';
    import '#lib/aesir/src/styles/aesir-typography.css';
    import { AesirTabs, AesirButton, AesirIcon } from '#lib/aesir/src/index.js';

    import Overview from '#lib/components/overview.svelte';
    import History from '#lib/components/history.svelte';
    import Compare from '#lib/components/compare.svelte';
    import Jobs from '#lib/components/jobs.svelte';
    import { Data } from '#lib/data.ts';

    // Keep in sync with the inline script in index.html
    const THEME_STORAGE_KEY = 'aesir-html-theme';

    // Jobs view only with job results configured, then it's the default one
    const tabs = [
        ...(Data?.config.jobs ? [{ label: 'Jobs', value: 'jobs' }] : []),
        { label: 'Overview', value: 'overview' },
        { label: 'History', value: 'history' },
        { label: 'Compare', value: 'compare' }
    ].filter((tab) => !Data?.config.hidden_tabs?.includes(tab.value));

    let activeTab = $state(tabs[0]?.value);
    // The initial theme is applied by index.html
    let dark = $state(document.documentElement.classList.contains('dark'));

    function toggleTheme() {
        dark = !dark;
        const theme = dark ? 'dark' : 'light';
        document.documentElement.classList.toggle('dark', dark);
        document.documentElement.dataset.theme = theme;
        // Only an explicit choice is stored, so the OS preference is followed until then
        try {
            localStorage.setItem(THEME_STORAGE_KEY, theme);
        } catch {
            // Storage may be unavailable (e.g. incognito mode)
        }
    }
</script>

<!-- The default title is set in index.html -->
<svelte:head>
    {#if Data?.config.title}
        <title>{Data.config.title}</title>
    {/if}
</svelte:head>

<main class="page-width">
    <header class="page-header">
        <div class="tabs-wrap">
            {#if tabs.length > 1}
                <AesirTabs bind:value={activeTab} items={tabs} label="Metric views" variant="line" border />
            {/if}
        </div>

        <div class="header-actions">
            <span class="generated">Generated {__BUILD_DATE__} UTC</span>
            <AesirButton variant="outline" size="sm" aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'} onclick={toggleTheme}>
                <AesirIcon name={dark ? 'sun' : 'moon'} size="16" />
                <span>{dark ? 'Light' : 'Dark'}</span>
            </AesirButton>
        </div>
    </header>

    <section class="metric-views">
        {#if activeTab === 'jobs'}
            <Jobs />
        {:else if activeTab === 'compare'}
            <Compare />
        {:else if activeTab === 'history'}
            <History />
        {:else}
            <Overview />
        {/if}
    </section>
</main>

<style>
    :global {
        .page-width {
            width: min(calc(100% - var(--ds-spacing-8)), 95%);
            margin-inline: auto;
        }

        body {
            min-height: 100vh;
            margin: 0;
            background: var(--ds-background);
            color: var(--ds-foreground);
        }

        html.dark {
            color-scheme: dark;
        }

        .empty {
            margin: 0;
            color: var(--ds-foreground-muted);
            font-size: var(--ds-font-size-sm);
        }

        /* Overrides the font size of the plots' legends */
        [class*='-swatches'] {
            font-size: var(--ds-font-size-xs);
        }

        [aria-label='x-axis label'] {
            font-size: var(--ds-font-size-base);
        }
        [aria-label='y-axis label'] {
            font-size: var(--ds-font-size-base);
        }
    }

    main {
        display: grid;
        grid-template-columns: minmax(0, 1fr);
        gap: var(--ds-spacing-8);
        padding-block: var(--ds-spacing-8) var(--ds-spacing-20);
    }

    .page-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--ds-spacing-4);
    }

    .tabs-wrap {
        flex: 0 0 auto;
    }

    .header-actions {
        display: flex;
        align-items: center;
        gap: var(--ds-spacing-3);
    }

    .generated {
        color: var(--ds-foreground-muted);
        font-size: var(--ds-font-size-sm);
    }

    .metric-views {
        min-width: 0;
    }

    @media (max-width: 640px) {
        main {
            padding-top: var(--ds-spacing-4);
        }

        .page-header {
            gap: var(--ds-spacing-2);
        }
    }
</style>
