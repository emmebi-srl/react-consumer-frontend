import { describe, expect, it } from 'vitest';
import {
  ASSISTANT_CHART_COLORS,
  ASSISTANT_CHART_NEUTRAL_COLOR,
  ASSISTANT_CHART_STATUS_COLORS,
  assistantChartPointColor,
  assistantChartSeriesColor,
  formatAssistantChartTick,
  formatAssistantChartValue,
  parseAssistantChart,
} from './assistantChartSpec';

describe('parseAssistantChart', () => {
  it('reads a valid chart with defaults', () => {
    const chart = parseAssistantChart(
      JSON.stringify({ type: 'bar', labels: ['2024', 2025], series: [{ name: 'Fatturato', values: [10, null] }] }),
    );

    expect(chart).toEqual({
      type: 'bar',
      labels: ['2024', '2025'],
      series: [{ name: 'Fatturato', values: [10, null] }],
      unit: 'number',
      stacked: false,
    });
  });

  it('refuses incomplete JSON, unknown types and series of the wrong length', () => {
    expect(parseAssistantChart('{"type":"bar","labels":["a"')).toBeNull();
    expect(
      parseAssistantChart(JSON.stringify({ type: 'radar', labels: ['a'], series: [{ name: 'x', values: [1] }] })),
    ).toBeNull();
    expect(
      parseAssistantChart(JSON.stringify({ type: 'line', labels: ['a', 'b'], series: [{ name: 'x', values: [1] }] })),
    ).toBeNull();
    expect(
      parseAssistantChart(
        JSON.stringify({
          type: 'pie',
          labels: ['a'],
          series: [
            { name: 'x', values: [1] },
            { name: 'y', values: [2] },
          ],
        }),
      ),
    ).toBeNull();
  });

  it('folds the smallest pie slices into "Altri"', () => {
    const labels = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    const chart = parseAssistantChart(
      JSON.stringify({ type: 'pie', labels, series: [{ name: 'x', values: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] }] }),
    );

    expect(chart?.labels).toEqual(['j', 'i', 'h', 'g', 'f', 'e', 'd', 'Altri']);
    expect(chart?.series[0]?.values).toEqual([10, 9, 8, 7, 6, 5, 4, 6]);
  });
});

describe('formatAssistantChartValue', () => {
  it('formats by unit', () => {
    expect(formatAssistantChartValue(1234.5, 'eur')).toBe('1234,50 €');
    expect(formatAssistantChartValue(12.5, 'percent')).toBe('12,5%');
    expect(formatAssistantChartValue(30, 'days')).toBe('30 gg');
    expect(formatAssistantChartValue(null, 'eur')).toBe('–');
    expect(formatAssistantChartTick(56673, 'eur')).toBe('56.673 €');
    expect(formatAssistantChartTick(1234567, 'eur')).toBe('1,2 Mln €');
  });
});

describe('chart status colors', () => {
  it('paints a series with a state in the status color and the others neutral', () => {
    const chart = parseAssistantChart(
      JSON.stringify({
        type: 'bar',
        labels: ['2024', '2025'],
        series: [
          { name: 'Pagato', values: [10, 12], status: 'good' },
          { name: 'Scaduto', values: [2, 3], status: 'bad' },
          { name: 'Fatturato', values: [12, 15] },
        ],
      }),
    );

    expect(chart).not.toBeNull();
    expect(assistantChartSeriesColor(chart!, 0)).toBe(ASSISTANT_CHART_STATUS_COLORS.good);
    expect(assistantChartSeriesColor(chart!, 1)).toBe(ASSISTANT_CHART_STATUS_COLORS.bad);
    expect(assistantChartSeriesColor(chart!, 2)).toBe(ASSISTANT_CHART_NEUTRAL_COLOR);
  });

  it('keeps the categorical order when no state is given and ignores unknown states', () => {
    const chart = parseAssistantChart(
      JSON.stringify({
        type: 'line',
        labels: ['a'],
        series: [
          { name: 'x', values: [1], status: 'purple' },
          { name: 'y', values: [2] },
        ],
      }),
    );

    expect(chart).not.toBeNull();
    expect(assistantChartSeriesColor(chart!, 0)).toBe(ASSISTANT_CHART_COLORS[0]);
    expect(assistantChartSeriesColor(chart!, 1)).toBe(ASSISTANT_CHART_COLORS[1]);
  });

  it('colors pie slices by their state and keeps the states when slices are folded into "Altri"', () => {
    const labels = ['Pagate', 'In scadenza', 'Scadute', 'd', 'e', 'f', 'g', 'h', 'i'];
    const chart = parseAssistantChart(
      JSON.stringify({
        type: 'pie',
        labels,
        series: [{ name: 'Rate', values: [90, 80, 70, 6, 5, 4, 3, 2, 1] }],
        statuses: ['good', 'warning', 'bad', null, null, null, null, null, null],
      }),
    );

    expect(chart?.labels).toEqual(['Pagate', 'In scadenza', 'Scadute', 'd', 'e', 'f', 'g', 'Altri']);
    expect(chart?.statuses).toEqual(['good', 'warning', 'bad', null, null, null, null, null]);
    expect(assistantChartPointColor(chart!, 0)).toBe(ASSISTANT_CHART_STATUS_COLORS.good);
    expect(assistantChartPointColor(chart!, 1)).toBe(ASSISTANT_CHART_STATUS_COLORS.warning);
    expect(assistantChartPointColor(chart!, 2)).toBe(ASSISTANT_CHART_STATUS_COLORS.bad);
    expect(assistantChartPointColor(chart!, 7)).toBe(ASSISTANT_CHART_NEUTRAL_COLOR);
  });

  it('drops per-label states of the wrong length or with several series, keeping the chart', () => {
    const chart = parseAssistantChart(
      JSON.stringify({
        type: 'bar',
        labels: ['a', 'b'],
        series: [{ name: 'x', values: [1, 2] }],
        statuses: ['good'],
      }),
    );

    expect(chart).not.toBeNull();
    expect(chart?.statuses).toBeUndefined();
    expect(assistantChartPointColor(chart!, 1)).toBe(ASSISTANT_CHART_COLORS[0]);
  });
});
