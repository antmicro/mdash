<!-- Copyright (c) 2026 Antmicro <www.antmicro.com> -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script lang="ts">
    import type { Action } from 'svelte/action';
    import { SvelteSet } from 'svelte/reactivity';
    import { AesirChart, AesirCollapsible } from '#lib/aesir/src/index.js';
    import { Data } from '#lib/data.ts';
    import { dateAxis, groupByCategory, latestRuns, seriesFor, valueAxis } from '#lib/metrics.ts';
    import { withUnit } from '#lib/units.ts';
    import Summary from '#lib/components/summary.svelte';

    const groups = Data === null ? [] : groupByCategory(seriesFor(Data.main, Data, dateAxis()) ?? [], (s) => s.path, Data.config);
    const latest = Data === null ? [] : latestRuns(Data, Data.main);

    // Plots are drawn once they scroll into view (their group is expanded)
    const shown = new SvelteSet<string>();
    const onVisible: Action<HTMLElement, () => void> = (node, show) => {
        const observer = new IntersectionObserver(
            (entries) => {
                if (!entries.some((e) => e.isIntersecting)) return;
                observer.disconnect();
                show();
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
                                <div class="chart" use:onVisible={() => shown.add(s.key)}>
                                    {#if shown.has(s.key)}
                                        {@const yAxis = valueAxis(
                                            s,
                                            s.data.map((d) => d.param)
                                        )}
                                        <!-- The ticks show the values in the axis' display unit, the tooltip formats the raw value -->
                                        <AesirChart
                                            type="area"
                                            curve="monotone"
                                            data={s.data.map((d) => ({ date: d.x, value: d.param, configuration: d.configuration }))}
                                            x="date"
                                            seriesKey={new Set(s.data.map((d) => d.configuration)).size > 1 ? 'configuration' : undefined}
                                            label={s.label}
                                            axisLabel={yAxis.label ?? undefined}
                                            scale={1 / yAxis.factor}
                                            formatValue={(v) => withUnit(yAxis.format(v), yAxis.unit)}
                                        />
                                    {/if}
                                </div>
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

    /* The placeholder of a plot not drawn yet takes its place */
    .chart {
        min-height: var(--ds-spacing-64);
    }
</style>
