<!-- Copyright (c) 2026 Antmicro <www.antmicro.com> -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script lang="ts" generics="T">
    import { AesirSeparator, AesirTable } from '#lib/aesir/src/index.js';
    import { alignColumns } from '#lib/aesir.ts';
    import type { Group, Section } from '#lib/metrics.ts';

    type Column = { key: string; label: string; align?: 'start' | 'center' | 'end' };

    let {
        groups,
        columns,
        toRows
    }: {
        groups: Group<T>[];
        columns: Column[];
        toRows: (group: Group<T>, section: Section<T>) => Record<string, unknown>[];
    } = $props();
</script>

<!-- One table per category -->
<div class="metric-tables" use:alignColumns>
    {#each groups as group (group.name)}
        <div class="subtable">
            <div class="subtable-header">
                <h3>{group.label}</h3>
                <AesirSeparator class="subtable-separator" orientation="horizontal" />
            </div>
            <div class="sections">
                {#each group.sections as section (section.key)}
                    <div class="section">
                        {#if section.label === ''}
                            <div class="general-info">
                                <AesirTable {columns} rows={toRows(group, section)} variant="striped" density="compact" />
                            </div>
                        {:else}
                            <h4>{section.label}</h4>
                            <AesirTable {columns} rows={toRows(group, section)} variant="striped" density="compact" />
                        {/if}
                    </div>
                {/each}
            </div>
        </div>
    {/each}
</div>

<style>
    .subtable {
        --section-inset: var(--ds-spacing-4);
        margin: 0 0 var(--ds-spacing-12) 0;
        display: flex;
        flex-direction: column;
        gap: var(--ds-spacing-3);
    }

    .general-info {
        background-color: var(--ds-background-secondary);
        padding: var(--section-inset) var(--section-inset) var(--section-inset) var(--section-inset);
        border-radius: var(--ds-radius-md);
    }

    .subtable-header h3 {
        margin: 0;
    }

    .sections {
        display: flex;
        flex-direction: column;
        gap: var(--ds-spacing-2);
    }

    .section h4 {
        margin: 0;
        padding-top: var(--section-inset);
    }

    .section {
        display: flex;
        flex-direction: column;
        gap: var(--section-inset);
    }

    :global {
        .metric-tables table {
            table-layout: fixed;
            width: 100%;
        }

        .metric-tables.measuring table {
            table-layout: auto;
            width: auto;
        }
    }
</style>
