<!-- Copyright (c) 2026 Antmicro <www.antmicro.com> -->
<!-- SPDX-License-Identifier: Apache-2.0 -->

<script lang="ts">
    import { tick } from 'svelte';
    import { SvelteSet } from 'svelte/reactivity';
    import {
        AesirAutocompleteBox,
        AesirBadge,
        AesirButton,
        AesirCollapsible,
        AesirDialog,
        AesirIcon,
        AesirSwitch,
        AesirTable
    } from '#lib/aesir/src/index.js';
    import { Data } from '#lib/data.ts';
    import {
        dayStatus,
        formatDuration,
        groupByCategory,
        pipelineBadge,
        jobGrid,
        type PipelineStatus,
        type JobResult,
        type JobRow
    } from '#lib/metrics.ts';

    // Results of the main branch's runs, one column per day
    const { days, rows } = Data === null ? { days: [], rows: [] } : jobGrid(Data, Data.main);
    const DAY_MS = 24 * 60 * 60 * 1000;
    // Calendar days from the oldest to the newest day with runs (the newest is first)
    const span = days.length && (Date.parse(days[0]) - Date.parse(days[days.length - 1])) / DAY_MS + 1;

    let search = $state('');
    // The grid is filtered once the typing pauses
    let filter = $state('');
    $effect(() => {
        const query = search;
        const timer = setTimeout(() => (filter = query), 500);
        return () => clearTimeout(timer);
    });
    // Searched and completed by the path below the jobs' category
    const jobName = (row: JobRow) => row.path.join(' > ');
    let failingOnly = $state(false);
    // Groups open, kept while the filters hide them; only their tables are rendered
    const opened = new SvelteSet<string>();
    // End of the grid's re-render after toggling the filter (layout included), clicks made before it are dropped
    let settled = 0;
    const settle = async () => {
        await tick();
        void document.body.offsetHeight;
        settled = performance.now();
    };

    let groups = $derived(
        Data === null
            ? []
            : groupByCategory(
                  rows.filter(
                      (r) =>
                          (!failingOnly || ['failed', 'flaky'].includes(dayStatus(r.latest) ?? '')) &&
                          jobName(r).toLowerCase().includes(filter.trim().toLowerCase())
                  ),
                  (r) => r.path,
                  Data.config
              )
    );
    const latestCount = (status: string) => rows.filter((r) => dayStatus(r.latest) === status).length;

    const variant = (status: string) => (status === 'flaky' ? 'warning' : pipelineBadge(status as PipelineStatus).variant);
    const count = (results: JobResult[], status: string) => results.filter((r) => r.status === status).length;

    // Tile shaded from red to green by the pass rate of the day's passed and failed results
    const tileStyle = (results: JobResult[]) => {
        const decided = count(results, 'passed') + count(results, 'failed');
        return decided ? `--pass-rate: ${(100 * count(results, 'passed')) / decided}%` : undefined;
    };

    // Day of the job shown in the dialog
    let picked = $state.raw<{ row: JobRow; day: number } | null>(null);
    let open = $state(false);
    let failedResultsOnly = $state(false);
    const show = (row: JobRow, day: number) => {
        picked = { row, day };
        open = true;
    };

    let stats = $derived.by(() => {
        if (!picked) return [];
        const results = picked.row.days.flat();
        const durations = results.flatMap((r) => (r.duration === undefined ? [] : [r.duration]));
        return [
            {
                label: `Results in the last ${span} days`,
                value: `${results.length} (${count(results, 'passed')} passed, ${count(results, 'failed')} failed)`
            },
            {
                label: 'Average duration',
                value: durations.length ? formatDuration(durations.reduce((a, b) => a + b, 0) / durations.length) : '-'
            },
            { label: 'Last failure', value: results.find((r) => r.status === 'failed')?.run.metadata.date ?? '-' }
        ];
    });

    // Fixed column widths, so that the columns of all the groups line up, one column per day keyed by the day
    const gridColumns = [
        { key: 'name', label: 'Job', width: 'var(--ds-sizing-md)', rowHeader: true, cell: nameCell },
        { key: 'latest', label: 'Latest result', width: 'var(--ds-spacing-32)', cell: latestCell },
        { key: 'run', label: 'Latest run', width: 'var(--ds-spacing-40)' },
        // Wide enough for the day's biggest "passed/total", the year is above the first (newest) day of each year
        ...days.map((day, i) => ({
            key: day,
            label: `${days[i - 1]?.slice(0, 4) === day.slice(0, 4) ? '' : day.slice(0, 4)}\n${day.slice(5)}`,
            width: `max(var(--ds-spacing-12), ${2 * String(Math.max(...rows.map((r) => r.days[i].length))).length + 1}ch)`,
            cell: dayCell
        }))
    ];
    // Sum of the fixed column widths, the groups are no wider than their grids
    const gridWidth = `calc(${gridColumns.map((c) => c.width).join(' + ')})`;
    const gridRows = (section: { label: string; items: JobRow[] }) =>
        section.items.map((row) => ({
            ...row,
            ...Object.fromEntries(days.map((day, i) => [day, row.days[i]])),
            name: [section.label, row.path[row.path.length - 1]].filter(Boolean).join(' > '),
            run: row.latest[0]?.run.metadata.date ?? '-'
        }));
    type GridRow = ReturnType<typeof gridRows>[number];
    // Newest day of the latest run first (jobs without runs last), then by name
    const byDayAndName = (a: GridRow, b: GridRow) =>
        b.run.slice(0, 10).localeCompare(a.run.slice(0, 10)) || a.name.localeCompare(b.name, undefined, { numeric: true });

    const resultColumns = [
        { key: 'time', label: 'Time', width: 'var(--ds-spacing-16)' },
        { key: 'status', label: 'Status', width: 'var(--ds-spacing-24)', cell: statusCell },
        { key: 'commit', label: 'Commit' },
        { key: 'duration', label: 'Duration', width: 'var(--ds-spacing-24)' },
        // Links the job's page, or its run's page if the job has no URL (a job's page links to its run anyway)
        { key: 'url', label: 'Link', width: 'var(--ds-spacing-24)', align: 'end' as const, cell: linkCell }
    ];
    let resultRows = $derived(
        (picked?.row.days[picked.day] ?? [])
            .filter((result) => !failedResultsOnly || result.status === 'failed')
            .map((result) => ({
                id: result.run.value,
                time: result.run.metadata.date.trim().slice(11),
                status: result.status,
                commit: [result.run.metadata.current_commit, result.run.metadata.commit_message].filter(Boolean).join(' · '),
                duration: result.duration === undefined ? '-' : formatDuration(result.duration),
                url: result.url ?? result.run.metadata.url,
                label: result.url ? 'Job' : 'Run'
            }))
    );

    const statsColumns = [
        { key: 'label', label: 'Field' },
        { key: 'value', label: 'Value', align: 'end' as const }
    ];
</script>

<!-- Ignores the clicks made while the page was busy re-rendering after a filter toggle -->
<div class="jobs" style:--grid-width={gridWidth} onclickcapture={(e) => e.timeStamp < settled && (e.preventDefault(), e.stopPropagation())}>
    {#if rows.length}
        <div class="jobs__toolbar">
            <AesirAutocompleteBox
                class="jobs__search"
                bind:query={search}
                options={rows.map(jobName)}
                label=""
                placeholder="Search jobs"
                emptyText="No jobs match."
            />
            <AesirSwitch bind:checked={failingOnly} onchange={settle} label="Failing only" />
            <span class="empty">{rows.length} jobs, {latestCount('failed')} failed and {latestCount('flaky')} flaky on their latest day</span>
        </div>

        {#each groups as group (group.name)}
            <AesirCollapsible
                title={group.label}
                bind:open={() => opened.has(group.name), (open) => (open ? opened.add(group.name) : opened.delete(group.name))}
            >
                {#if opened.has(group.name)}
                    <AesirTable
                        columns={gridColumns}
                        rows={group.sections.flatMap(gridRows).sort(byDayAndName)}
                        rowKey="key"
                        layout="fixed"
                        tableStyle="width: 0"
                        density="sm"
                        class="jobs__grid"
                    />
                {/if}
            </AesirCollapsible>
        {:else}
            <p class="empty">No jobs match.</p>
        {/each}
    {:else}
        <p class="empty">No job results yet.</p>
    {/if}
</div>

{#snippet nameCell({ value }: { row: GridRow; value: unknown })}
    <span title={String(value)}>{value}</span>
{/snippet}

{#snippet latestCell({ row }: { row: GridRow; value: unknown })}
    {#if row.latest.length}
        {@const status = dayStatus(row.latest) ?? ''}
        <AesirButton variant="ghost" size="sm" class="jobs__latest" onclick={() => show(row, row.days.indexOf(row.latest))}>
            <AesirBadge variant={variant(status)}>
                {status}
                {count(row.latest, 'passed')}/{row.latest.length}
            </AesirBadge>
        </AesirButton>
    {:else}
        -
    {/if}
{/snippet}

<!-- Tile shaded by the day's pass rate, opening the day's results -->
{#snippet dayCell({ row, value }: { row: GridRow; value: unknown })}
    {@const results = value as JobResult[]}
    {#if results.length}
        {@const day = row.days.indexOf(results)}
        <button
            class="jobs__tile"
            style={tileStyle(results)}
            onclick={() => show(row, day)}
            aria-label={`${count(results, 'passed')} of ${results.length} passed on ${days[day]}`}
        >
            {count(results, 'passed')}/{results.length}
        </button>
    {/if}
{/snippet}

{#snippet statusCell({ value }: { row: Record<string, unknown>; value: unknown })}
    <AesirBadge variant={variant(String(value))}>{value}</AesirBadge>
{/snippet}

{#snippet linkCell({ row, value }: { row: Record<string, unknown>; value: unknown })}
    {#if value}
        <AesirButton href={String(value)} target="_blank" rel="noopener noreferrer" variant="outline" size="sm">
            {row.label}<AesirIcon name="external-link" size="16" />
        </AesirButton>
    {/if}
{/snippet}

{#if picked}
    <AesirDialog
        bind:open
        title={picked.row.path[picked.row.path.length - 1]}
        description={picked.row.path.slice(0, -1).join(' > ')}
        closeLabel="Close job results"
        class="jobs-dialog"
    >
        <div class="jobs__dialog">
            <AesirTable columns={statsColumns} rows={stats} showHeader={false} density="sm" variant="minimal" />
            <div class="jobs__results-header">
                <h3>Results on {days[picked.day]}</h3>
                <AesirSwitch bind:checked={failedResultsOnly} label="Failing only" />
            </div>
            {#if resultRows.length}
                <AesirTable
                    columns={resultColumns}
                    rows={resultRows}
                    showHeader={false}
                    layout="fixed"
                    density="md"
                    variant="minimal"
                    class="jobs__results"
                />
            {:else}
                <p class="jobs__no-results">No failed results on this day.</p>
            {/if}
        </div>
    </AesirDialog>
{/if}

<style>
    .jobs {
        display: grid;
        gap: var(--ds-spacing-3);
        max-width: var(--ds-sizing-7xl);
        margin-inline: auto;
    }

    .jobs__toolbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ds-spacing-4);
    }

    .jobs__toolbar :global(.jobs__search) {
        flex: 1 1 auto;
        max-width: var(--ds-sizing-xl);
    }

    /* Completions have a fixed height, long job names are cut at the start, as their ends tell them apart */
    :global(.autocomplete-box__list button span) {
        overflow: hidden;
        white-space: nowrap;
        text-overflow: ellipsis;
        direction: rtl;
        text-align: left;
    }

    /* Keeps the trailing punctuation at the end in the right-to-left box */
    :global(.autocomplete-box__list button span)::after {
        content: '\200E';
    }

    /* Job names stay in view while scrolling through the days */
    /* Narrower than the page when there are only a few days: the grid, its and its group's borders and the group's padding */
    .jobs :global(.aesir-collapsible) {
        max-width: calc(var(--grid-width) + 4 * var(--ds-spacing-px) + 2 * var(--ds-spacing-3));
    }

    :global(.jobs__grid .aesir-table tr > :first-child) {
        position: sticky;
        left: 0;
        z-index: 1;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    :global(.jobs__grid .aesir-table tbody th) {
        background: var(--ds-background);
        color: var(--ds-foreground);
        font-weight: var(--ds-font-weight-normal);
    }

    :global(.jobs__grid .aesir-table tbody tr:hover th) {
        background: var(--ds-surface);
    }

    :global(.jobs__grid .aesir-table thead th) {
        white-space: pre-line;
    }

    :global(.jobs__grid .aesir-table :is(th, td):nth-child(n + 4)) {
        position: relative;
        padding-inline: 0;
        text-align: center;
    }

    /* The whole tile opens the day's results, only results other than passed and failed are not shaded */
    .jobs__tile {
        position: absolute;
        inset: 0 var(--ds-spacing-px);
        border: 0;
        background: var(--ds-surface-hover-orange);
        color: var(--ds-foreground);
        font-size: var(--ds-font-size-xs);
        cursor: pointer;
    }

    .jobs__tile[style] {
        background: color-mix(in oklch, var(--ds-surface-hover-green) var(--pass-rate), var(--ds-surface-hover-red));
    }

    /* Grey tint over the shading, like the hover of the latest result */
    .jobs__tile:hover {
        background-image: linear-gradient(var(--tint), var(--tint));
        --tint: color-mix(in oklch, var(--ds-foreground) calc(var(--ds-opacity-10) * 100%), transparent);
    }

    /* Inset, so that the neighbouring tiles don't cover it */
    .jobs__tile:focus-visible {
        outline: none;
        box-shadow: inset 0 0 0 var(--ds-spacing-0-5) var(--ds-accent-ring);
    }

    /* The badge lines up with the column's header */
    :global(.aesir-button.jobs__latest) {
        margin-inline-start: calc(-1 * var(--ds-spacing-3));
    }

    :global(.aesir-dialog.jobs-dialog) {
        width: min(100%, var(--ds-sizing-4xl));
    }

    .jobs__dialog {
        display: grid;
        gap: var(--ds-spacing-4);
    }

    .jobs__results-header {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: var(--ds-spacing-4);
    }

    .jobs__no-results {
        margin: 0;
        color: var(--ds-foreground-muted);
    }

    .jobs__dialog h3 {
        margin: 0;
        font-size: var(--ds-font-size-base);
    }

    :global(.jobs__results td:nth-child(3)) {
        overflow: hidden;
        text-overflow: ellipsis;
    }
</style>
