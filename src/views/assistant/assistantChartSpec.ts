import { z } from 'zod';
import { formatMoney } from '~/utils/money';

/**
 * Chart the assistant can put in an answer, as a fenced code block with language `chart` and this JSON inside
 * (the backend system prompt describes the same format: change both together). Only data travels: the web draws it
 * with recharts, nothing the model writes is executed.
 */
export const ASSISTANT_CHART_LANGUAGE = 'chart';

/** Fixed categorical order (dataviz reference palette, light mode): a series keeps its color by position. */
export const ASSISTANT_CHART_COLORS = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
] as const;

/**
 * Status colors (dataviz status palette): only for a value that means a state, never for "series 4". Red: overdue,
 * not working, gone wrong; yellow: warning, expiring, partly working; green: paid, done, fine. The label of the
 * series or of the slice says the state too, so the color is never the only cue.
 */
export const ASSISTANT_CHART_STATUS_COLORS = {
  good: '#0aac23',
  warning: '#fbb315',
  bad: '#dc3c3d',
} as const;

/** A series or a slice without a state, in a chart where others have one: neutral, so it does not look like a state. */
export const ASSISTANT_CHART_NEUTRAL_COLOR = '#9e9e9e';

const MAX_POINTS = 60;
const MAX_SERIES = ASSISTANT_CHART_COLORS.length;
const MAX_PIE_SLICES = 8;

const statusSchema = z.enum(['good', 'warning', 'bad']);

export type AssistantChartStatus = z.infer<typeof statusSchema>;

const chartSchema = z
  .object({
    type: z.enum(['bar', 'line', 'area', 'pie']),
    title: z.string().trim().max(150).optional(),
    labels: z.array(z.coerce.string().trim().max(80)).min(1).max(MAX_POINTS),
    series: z
      .array(
        z.object({
          name: z.string().trim().min(1).max(80),
          values: z.array(z.number().finite().nullable()),
          status: statusSchema.nullish().catch(undefined),
        }),
      )
      .min(1)
      .max(MAX_SERIES),
    unit: z.enum(['eur', 'number', 'percent', 'days']).default('number'),
    stacked: z.boolean().default(false),
    /** One state per label (pie slices, bars of a single series); null for a label without a state. */
    statuses: z.array(statusSchema.nullable().catch(null)).optional(),
  })
  .refine((chart) => chart.series.every((s) => s.values.length === chart.labels.length), {
    message: 'Every series needs one value per label.',
  })
  .refine((chart) => chart.type !== 'pie' || chart.series.length === 1, {
    message: 'A pie chart has exactly one series.',
  })
  // Per-label states only make sense when each label is one mark: wrong ones are dropped, the chart still shows.
  .transform((chart) =>
    chart.statuses && (chart.statuses.length !== chart.labels.length || chart.series.length !== 1)
      ? { ...chart, statuses: undefined }
      : chart,
  );

export type AssistantChartSpec = z.infer<typeof chartSchema>;

/**
 * Parses the text of a `chart` block. Null when it is not valid JSON or not a valid chart (also while the block is
 * still being written during streaming). A pie with more than 8 slices keeps the 7 biggest and folds the rest into
 * "Altri": more slices can't get distinct colors.
 */
export const parseAssistantChart = (text: string): AssistantChartSpec | null => {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return null;
  }

  const result = chartSchema.safeParse(json);
  if (!result.success) return null;
  const chart = result.data;
  if (chart.type !== 'pie' || chart.labels.length <= MAX_PIE_SLICES) return chart;

  const series = chart.series[0];
  if (!series) return null;
  const slices = chart.labels
    .map((label, index) => ({ label, value: series.values[index] ?? 0, status: chart.statuses?.[index] ?? null }))
    .sort((a, b) => b.value - a.value);
  const kept = slices.slice(0, MAX_PIE_SLICES - 1);
  const others = slices.slice(MAX_PIE_SLICES - 1).reduce((sum, slice) => sum + slice.value, 0);
  return {
    ...chart,
    labels: [...kept.map((s) => s.label), 'Altri'],
    series: [{ ...series, values: [...kept.map((s) => s.value), others] }],
    statuses: chart.statuses ? [...kept.map((s) => s.status), null] : undefined,
  };
};

/** True when some series or label has a state: then the marks without one are neutral, not categorical. */
const usesStatuses = (chart: AssistantChartSpec) =>
  chart.series.some((series) => series.status) || (chart.statuses?.some((status) => status) ?? false);

/** Color of a series: its state, else the categorical color of its position (neutral in a chart of states). */
export const assistantChartSeriesColor = (chart: AssistantChartSpec, seriesIndex: number): string => {
  const status = chart.series[seriesIndex]?.status;
  if (status) return ASSISTANT_CHART_STATUS_COLORS[status];
  if (usesStatuses(chart)) return ASSISTANT_CHART_NEUTRAL_COLOR;
  return ASSISTANT_CHART_COLORS[seriesIndex % ASSISTANT_CHART_COLORS.length] ?? ASSISTANT_CHART_NEUTRAL_COLOR;
};

/**
 * Color of one mark (a pie slice, a bar of a single series): the state of its label when the chart has per-label
 * states, else the color of the slice position (pie) or of the series.
 */
export const assistantChartPointColor = (chart: AssistantChartSpec, pointIndex: number): string => {
  if (chart.statuses) {
    const status = chart.statuses[pointIndex];
    return status ? ASSISTANT_CHART_STATUS_COLORS[status] : ASSISTANT_CHART_NEUTRAL_COLOR;
  }
  // One state for the whole pie would paint every slice the same: slices keep their position color.
  if (chart.type === 'pie')
    return ASSISTANT_CHART_COLORS[pointIndex % ASSISTANT_CHART_COLORS.length] ?? ASSISTANT_CHART_NEUTRAL_COLOR;
  return assistantChartSeriesColor(chart, 0);
};

const numberFormat = new Intl.NumberFormat('it-IT', { maximumFractionDigits: 2 });
const compactFormat = new Intl.NumberFormat('it-IT', { notation: 'compact', maximumFractionDigits: 1 });

/** Value as written in tooltips and in the data table. */
export const formatAssistantChartValue = (value: number | null | undefined, unit: AssistantChartSpec['unit']) => {
  if (value === null || value === undefined) return '–';
  switch (unit) {
    case 'eur':
      return formatMoney({ amount: String(value), currency: 'EUR' });
    case 'percent':
      return numberFormat.format(value) + '%';
    case 'days':
      return numberFormat.format(value) + ' gg';
    default:
      return numberFormat.format(value);
  }
};

/** Short value for the axis ticks (1,2 k €). */
export const formatAssistantChartTick = (value: number, unit: AssistantChartSpec['unit']) => {
  const text = Math.abs(value) >= 10_000 ? compactFormat.format(value) : numberFormat.format(value);
  switch (unit) {
    case 'eur':
      return text + ' €';
    case 'percent':
      return text + '%';
    default:
      return text;
  }
};
