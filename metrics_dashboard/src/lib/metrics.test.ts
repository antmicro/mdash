// Copyright (c) 2026 Antmicro <www.antmicro.com>
// SPDX-License-Identifier: Apache-2.0

import { describe, expect, it } from 'vitest';
import * as mt from '#lib/metrics.ts';

describe('parseDate', () => {
    it('parses the flow date format', () => {
        expect(mt.parseDate(' 2026-05-31 21:52 ')).toEqual(new Date(2026, 4, 31, 21, 52));
    });

    it('rejects other values', () => {
        expect(mt.parseDate('31.05.2026')).toBeNull();
        expect(mt.parseDate(1234)).toBeNull();
        expect(mt.parseDate(null)).toBeNull();
    });
});

describe('units', () => {
    it('labels axes with the unit', () => {
        expect(mt.axisLabel({ label: 'Area', unit: 'um^2' })).toBe('Area [µm²]');
        expect(mt.axisLabel({ label: 'Runtime', unit: 's' })).toBe('Runtime [h:mm:ss]');
    });

    it('formats single values with their unit', () => {
        expect(mt.formatValue(25000, 'um^2')).toBe('25,000 µm²');
        expect(mt.formatValue(0.000860818, 'mW')).toBe('860.818 nW');
        expect(mt.formatValue(42, '')).toBe('42');
    });

    it('formats values of a comparison in one unit', () => {
        expect(mt.formatValues([0.000999, 0.00101], 'mW')).toEqual(['0.999 µW', '1.01 µW']);
    });

    it('picks one display unit per axis', () => {
        const axis = mt.valueAxis({ label: 'Power', unit: 'mW' }, [0.00086, 0.0009]);
        expect([axis.label, axis.unit, axis.format(0.00087)]).toEqual(['Power [nW]', 'nW', '870']);
    });
});

describe('formatDiff', () => {
    it('with two decimals', () => {
        expect(mt.formatDiff(12.345, 0.11)).toBe('−12.24 (−99.11%)');
        expect(mt.formatDiff(-3, 6)).toBe('+9 (+300%)');
    });
    it('with no difference', () => {
        expect(mt.formatDiff(0, 0)).toBe('−');
        expect(mt.formatDiff(4, 4)).toBe('−');
    });
});

describe('empty data', () => {
    const dataset = mt.buildDataset({ metrics: [], refs: [] }, { labels: {}, units: {} });

    it('has no run, metrics or references', () => {
        expect(dataset.refs).toEqual([]);
        expect(dataset.runs.get(dataset.main)).toBeUndefined();
        expect(dataset.metrics.get(dataset.main)).toBeUndefined();
        expect(mt.seriesFor(dataset.main, dataset, mt.dateAxis())).toBeNull();
        expect(mt.latestValue(dataset, dataset.main, 'a.b')).toBeNull();
    });
});

describe('jobGrid', () => {
    const metadata = (date: string) => ({ date, current_commit: 'abc', is_pr: false, source_branch: 'main', source_repository: 'org/repo' });
    const dataset = mt.buildDataset(
        {
            metrics: [
                { path: ['jobs', 'wf', 'a', 'status'], unit: '' },
                { path: ['jobs', 'wf', 'a', 'url'], unit: '' },
                { path: ['jobs', 'wf', 'a', 'duration'], unit: 's' },
                { path: ['jobs', 'wf', 'b', 'status'], unit: '' },
                { path: ['other', 'status'], unit: '' }
            ],
            refs: [
                {
                    kind: 'branch',
                    name: 'main',
                    runs: [
                        { id: 1, metadata: metadata('2026-12-01 02:00') },
                        { id: 2, metadata: metadata('2026-12-02 02:00') },
                        { id: 3, metadata: metadata('2026-12-02 14:00') }
                    ],
                    values: [
                        ['failed', 'passed', 'failed'],
                        ['https://x/1', 'https://x/2', 'https://x/3'],
                        [60, null, 30],
                        ['passed', null, null],
                        ['passed', 'passed', 'passed']
                    ]
                }
            ]
        },
        { labels: {}, jobs: 'jobs' }
    );
    const grid = mt.jobGrid(dataset, dataset.main);

    it('groups the results by day, newest first', () => {
        expect(grid.days).toEqual(['2026-12-02', '2026-12-01']);
        expect(grid.rows.map((r) => r.path)).toEqual([
            ['wf', 'a'],
            ['wf', 'b']
        ]);
        expect(grid.rows[0].days.map((day) => day.map((r) => [r.run.id, r.status, r.url, r.duration]))).toEqual([
            [
                [3, 'failed', 'https://x/3', 30],
                [2, 'passed', 'https://x/2', undefined]
            ],
            [[1, 'failed', 'https://x/1', 60]]
        ]);
        expect(grid.rows[1].days[0]).toEqual([]);
        expect(grid.rows[1].latest.map((r) => r.run.id)).toEqual([1]);
    });

    it('sums up the results of a day', () => {
        expect(grid.rows.map((r) => mt.dayStatus(r.latest))).toEqual(['flaky', 'passed']);
        expect(mt.dayStatus(grid.rows[0].days[1])).toBe('failed');
        expect(mt.dayStatus([])).toBeNull();
    });

    it('has no jobs without the config', () => {
        expect(mt.jobGrid({ ...dataset, config: { labels: {} } }, dataset.main)).toEqual({ days: [], rows: [] });
    });
});
