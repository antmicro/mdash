<!-- Copyright (c) 2026 Antmicro <www.antmicro.com> -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script lang="ts">
    import type { Action } from 'svelte/action';
    import { AesirCollapsible } from '#lib/aesir/src/index.js';
    import { Data } from '#lib/data.ts';
    import { dateAxis, groupByCategory, latestRuns, seriesFor, valueAxis, type Series } from '#lib/metrics.ts';
    import { plot } from '#lib/plot.ts';
    import Summary from '#lib/components/summary.svelte';

    const axis = dateAxis();
    // History view provides chart title only
    axis.label = null;
    const groups = Data === null ? [] : groupByCategory(seriesFor(Data.main, Data, axis) ?? [], (s) => s.path, Data.config);
    const latest = Data === null ? [] : latestRuns(Data, Data.main);

    // Render plot only on request (expand collapsible)
    const mountPlot: Action<HTMLElement, Series<Date>> = (node, s) => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((e) => e.isIntersecting)) return;
                observer.disconnect();
                const yAxis = valueAxis(
                    s,
                    s.data.map((d) => d.param)
                );
                // History view provides chart title only
                const title = yAxis.label;
                yAxis.label = null;
                node.append(plot(s, axis, yAxis, title));
            },
            { rootMargin: '25% 0px' }
        );
        observer.observe(node);
        return { destroy: () => observer.disconnect() };
    };
</script>

<div class="run-overview">
    {#if latest.length}
        <section class="summary">
            {#each latest as run (run.value)}
                <Summary title={['Latest run', run.configuration].filter(Boolean).join(' · ')} {run}></Summary>
            {/each}
        </section>
    {:else}
        <p class="empty">No runs yet.</p>
    {/if}

    <section class="categories">
        {#each groups as group (group.name)}
            <AesirCollapsible title={group.label}>
                {#each group.sections as section (section.key)}
                    <section class="category-section">
                        {#if section.label}
                            <h3>{section.label}</h3>
                        {/if}
                        <div class="chart-grid">
                            {#each section.items as s (s.key)}
                                <div class="chart" use:mountPlot={s}></div>
                            {/each}
                        </div>
                    </section>
                {/each}
            </AesirCollapsible>
        {/each}
    </section>
</div>

<style>
    .run-overview {
        display: flex;
        flex-direction: column;
        gap: var(--ds-spacing-3);
        max-width: var(--ds-sizing-7xl);
        margin-inline: auto;
    }

    .summary {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(min(var(--ds-sizing-md), 100%), 1fr));
        gap: var(--ds-spacing-4);
    }

    .categories {
        display: grid;
        gap: var(--ds-spacing-3);
    }

    .categories :global(.aesir-collapsible__trigger-content) {
        font-size: var(--ds-font-size-xl);
        font-weight: var(--ds-font-weight-normal);
    }

    .category-section h3 {
        margin: 0 0 var(--ds-spacing-2);
        font-size: var(--ds-font-size-lg);
        font-weight: var(--ds-font-weight-normal);
        color: var(--ds-foreground-muted);
    }

    .category-section + .category-section {
        margin: var(--ds-spacing-4) 0 var(--ds-spacing-4);
    }

    .chart-grid {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(min(var(--ds-sizing-xl), 100%), 1fr));
    }

    .chart-grid :global(svg) {
        max-width: 100%;
        height: auto;
        /* Plot's tooltip defaults to a white box */
        --plot-background: var(--ds-background);
    }

    .chart :global(h2) {
        font-size: var(--ds-font-size-base);
        font-weight: var(--ds-font-weight-normal);
        text-align: center;
    }

    .chart :global(h3) {
        font-size: var(--ds-font-size-lg);
        text-align: center;
    }

    .chart :global([aria-label='x-axis label']),
    .chart :global([aria-label='y-axis label']) {
        font-size: var(--ds-font-size-xl);
    }

    .chart :global([aria-label='x-axis tick label']),
    .chart :global([aria-label='y-axis tick label']) {
        font-size: var(--ds-font-size-base);
        fill: var(--ds-foreground-muted);
    }

    .chart :global(figure) {
        margin: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
    }
</style>
