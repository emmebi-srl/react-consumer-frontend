import {
  Box,
  Button,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AssistantChartSpec,
  assistantChartPointColor,
  assistantChartSeriesColor,
  formatAssistantChartTick,
  formatAssistantChartValue,
} from '../assistantChartSpec';

const GRID_COLOR = '#ececec';
const AXIS_COLOR = '#d6d6d6';
const AXIS_TEXT = { fontSize: 11, fill: '#6b6b6b' };
const LEGEND_STYLE = { fontSize: 12 };

const seriesKey = (index: number) => `s${index}`;

/** Chart of an assistant answer (`chart` block). "Dati" shows the same numbers as a table. */
const AssistantChart: React.FC<{ chart: AssistantChartSpec }> = ({ chart }) => {
  const [showTable, setShowTable] = useState(false);
  const rows = useMemo(
    () =>
      chart.labels.map((label, index) => {
        const row: Record<string, string | number | null> = { label };
        chart.series.forEach((series, seriesIndex) => {
          row[seriesKey(seriesIndex)] = series.values[index] ?? null;
        });
        return row;
      }),
    [chart],
  );
  const formatValue = (value: unknown) =>
    formatAssistantChartValue(typeof value === 'number' ? value : null, chart.unit);

  return (
    <Box
      sx={{
        my: 1,
        p: 1.5,
        width: '100%',
        minWidth: { xs: 240, sm: 480 },
        border: '1px solid',
        borderColor: 'grey.200',
        borderRadius: 1,
        bgcolor: 'common.white',
      }}
    >
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', gap: 1, mb: 1 }}>
        <Typography variant="subtitle2" sx={{ fontWeight: 600 }}>
          {chart.title}
        </Typography>
        <Button size="small" onClick={() => setShowTable((value) => !value)}>
          {showTable ? 'Grafico' : 'Dati'}
        </Button>
      </Stack>
      {showTable ? (
        <ChartTable chart={chart} />
      ) : (
        <Box sx={{ width: '100%', height: 260 }}>
          <ResponsiveContainer width="100%" height="100%">
            {chart.type === 'pie' ? (
              <PieChart>
                <Pie
                  data={rows}
                  dataKey={seriesKey(0)}
                  nameKey="label"
                  name={chart.series[0]?.name}
                  innerRadius="45%"
                  outerRadius="80%"
                  stroke="#ffffff"
                  strokeWidth={2}
                  isAnimationActive={false}
                >
                  {rows.map((row, index) => (
                    <Cell key={String(row.label)} fill={assistantChartPointColor(chart, index)} />
                  ))}
                </Pie>
                <Tooltip formatter={formatValue} />
                <Legend wrapperStyle={LEGEND_STYLE} />
              </PieChart>
            ) : (
              <CartesianChart chart={chart} rows={rows} formatValue={formatValue} />
            )}
          </ResponsiveContainer>
        </Box>
      )}
    </Box>
  );
};

interface CartesianChartProps {
  chart: AssistantChartSpec;
  rows: Record<string, string | number | null>[];
  formatValue: (value: unknown) => string;
}

// recharts needs the chart element as the direct child of ResponsiveContainer: this returns it, not a wrapper.
const CartesianChart = ({ chart, rows, formatValue, ...containerProps }: CartesianChartProps) => {
  const common = {
    ...containerProps,
    data: rows,
    margin: { top: 8, right: 12, left: 0, bottom: 0 },
  };
  const axes = [
    <CartesianGrid key="grid" vertical={false} stroke={GRID_COLOR} />,
    <XAxis
      key="x"
      dataKey="label"
      tick={AXIS_TEXT}
      tickLine={false}
      axisLine={{ stroke: AXIS_COLOR }}
      interval="preserveStartEnd"
      minTickGap={8}
    />,
    <YAxis
      key="y"
      tick={AXIS_TEXT}
      tickLine={false}
      axisLine={false}
      width={72}
      tickFormatter={(value: number) => formatAssistantChartTick(value, chart.unit)}
    />,
    <Tooltip key="tooltip" formatter={formatValue} cursor={{ fill: 'rgba(0,0,0,0.04)', stroke: AXIS_COLOR }} />,
    chart.series.length > 1 ? <Legend key="legend" wrapperStyle={LEGEND_STYLE} /> : null,
  ];
  const stackId = chart.stacked ? 'stack' : undefined;
  const lastIndex = chart.series.length - 1;

  if (chart.type === 'line')
    return (
      <LineChart {...common}>
        {axes}
        {chart.series.map((series, index) => (
          <Line
            key={seriesKey(index)}
            dataKey={seriesKey(index)}
            name={series.name}
            type="monotone"
            stroke={assistantChartSeriesColor(chart, index)}
            strokeWidth={2}
            dot={{ r: 4, strokeWidth: 2, stroke: '#ffffff', fill: assistantChartSeriesColor(chart, index) }}
            activeDot={{ r: 5 }}
            connectNulls
            isAnimationActive={false}
          />
        ))}
      </LineChart>
    );

  if (chart.type === 'area')
    return (
      <AreaChart {...common}>
        {axes}
        {chart.series.map((series, index) => (
          <Area
            key={seriesKey(index)}
            dataKey={seriesKey(index)}
            name={series.name}
            type="monotone"
            stackId={stackId}
            stroke={assistantChartSeriesColor(chart, index)}
            strokeWidth={2}
            fill={assistantChartSeriesColor(chart, index)}
            fillOpacity={0.2}
            isAnimationActive={false}
          />
        ))}
      </AreaChart>
    );

  return (
    <BarChart {...common} barGap={2}>
      {axes}
      {chart.series.map((series, index) => (
        <Bar
          key={seriesKey(index)}
          dataKey={seriesKey(index)}
          name={series.name}
          stackId={stackId}
          fill={assistantChartSeriesColor(chart, index)}
          stroke="#ffffff"
          strokeWidth={stackId ? 1 : 0}
          radius={!stackId || index === lastIndex ? [4, 4, 0, 0] : 0}
          maxBarSize={40}
          isAnimationActive={false}
        >
          {/* A state per label (one series only): each bar has the color of its state. */}
          {chart.statuses
            ? rows.map((row, pointIndex) => (
                <Cell key={`${String(row.label)}-${pointIndex}`} fill={assistantChartPointColor(chart, pointIndex)} />
              ))
            : null}
        </Bar>
      ))}
    </BarChart>
  );
};

const ChartTable: React.FC<{ chart: AssistantChartSpec }> = ({ chart }) => (
  <TableContainer sx={{ maxHeight: 260 }}>
    <Table size="small" stickyHeader>
      <TableHead>
        <TableRow>
          <TableCell />
          {chart.series.map((series) => (
            <TableCell key={series.name} align="right" sx={{ fontWeight: 600 }}>
              {series.name}
            </TableCell>
          ))}
        </TableRow>
      </TableHead>
      <TableBody>
        {chart.labels.map((label, index) => (
          <TableRow key={`${label}-${index}`}>
            <TableCell>{label}</TableCell>
            {chart.series.map((series) => (
              <TableCell key={series.name} align="right">
                {formatAssistantChartValue(series.values[index], chart.unit)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  </TableContainer>
);

export default AssistantChart;
