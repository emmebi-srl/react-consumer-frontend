import { useEffect, useMemo, useState } from 'react';
import { Restore, Save } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
  useMediaQuery,
  useTheme,
} from '@mui/material';
import { QuoteMarginCategory, QuoteMarginSetting } from '~/types/aries-proxy/quotes';
import {
  computeMarginColumn,
  MarginAnalysisColumn,
  profitTone,
  QuoteLotTotals,
  sumMarginColumns,
  valueOfMaterialAndLabor,
} from '../quoteCalculations';
import { parseNumber } from '../lot-edit/lotEditorState';
import DecimalField from './DecimalField';
import { formatEuro, formatPercent } from './quoteFormat';

interface Props {
  open: boolean;
  onClose: () => void;
  totals: QuoteLotTotals;
  settings: QuoteMarginSetting[];
  /** Shows "Salva parametri" (admin only, as in Delphi). */
  canSaveSettings: boolean;
  onSaveSettings?: (settings: QuoteMarginSetting[]) => Promise<void>;
  /** What the analysis is about, e.g. "Lotto 2 · Impianto antifurto". */
  subtitle?: string;
}

type ParameterKey = 'fixedCostsPercentage' | 'profitPercentage' | 'agentsPercentage' | 'firstFactor' | 'secondFactor';

const PARAMETERS: { key: ParameterKey; label: string; suffix?: string; help?: string }[] = [
  { key: 'fixedCostsPercentage', label: 'Costi fissi', suffix: '%' },
  { key: 'profitPercentage', label: 'Utile', suffix: '%' },
  { key: 'agentsPercentage', label: 'Agenti', suffix: '%' },
  {
    key: 'firstFactor',
    label: 'Fattore 1',
    help: 'Con fattore 2 dà quanta parte dello sconto (o del sovrapprezzo) ricade sulla provvigione agenti.',
  },
  { key: 'secondFactor', label: 'Fattore 2' },
];

type Draft = Record<ParameterKey, string>;

const toDraft = (setting: QuoteMarginSetting): Draft => ({
  fixedCostsPercentage: String(setting.fixedCostsPercentage),
  profitPercentage: String(setting.profitPercentage),
  agentsPercentage: String(setting.agentsPercentage),
  firstFactor: String(setting.firstFactor),
  secondFactor: String(setting.secondFactor),
});

const fromDraft = (base: QuoteMarginSetting, draft: Draft): QuoteMarginSetting => ({
  ...base,
  fixedCostsPercentage: parseNumber(draft.fixedCostsPercentage),
  profitPercentage: parseNumber(draft.profitPercentage),
  agentsPercentage: parseNumber(draft.agentsPercentage),
  firstFactor: parseNumber(draft.firstFactor),
  secondFactor: parseNumber(draft.secondFactor),
});

const emptySetting = (categoryId: number): QuoteMarginSetting => ({
  categoryId,
  fixedCostsPercentage: 0,
  profitPercentage: 0,
  agentsPercentage: 0,
  salePercentage: 0,
  firstFactor: 1,
  secondFactor: 1,
});

const settingError = (setting: QuoteMarginSetting) => {
  if (valueOfMaterialAndLabor(setting) <= 0) return 'Costi fissi, utile e agenti devono restare sotto il 100%.';
  if (!setting.secondFactor) return 'Il fattore 2 non può essere 0.';
  return null;
};

interface ResultRow {
  label: string;
  value: (column: MarginAnalysisColumn) => string;
  help?: string;
  strong?: boolean;
  tone?: (column: MarginAnalysisColumn) => string | undefined;
}

const RESULT_ROWS: ResultRow[] = [
  { label: 'Costo', value: (c) => formatEuro(c.cost) },
  {
    label: 'Prezzo consigliato',
    value: (c) => formatEuro(c.suggestedPrice),
    help: 'Il prezzo che copre costo, costi fissi, utile e agenti con i parametri sopra.',
    strong: true,
  },
  { label: '· di cui agenti', value: (c) => formatEuro(c.agents) },
  { label: '· di cui utile', value: (c) => formatEuro(c.profit) },
  { label: '· di cui costi fissi', value: (c) => formatEuro(c.fixedCosts) },
  { label: 'Prezzo nel preventivo', value: (c) => formatEuro(c.price), strong: true },
  {
    label: 'Sconto sul consigliato',
    value: (c) => formatPercent(c.salePercentage),
    help: 'Negativo quando il preventivo è sopra il prezzo consigliato.',
    tone: (c) => (c.salePercentage > 0 ? 'warning.main' : undefined),
  },
  { label: 'Nuova % agenti', value: (c) => formatPercent(c.newAgentsPercentage) },
  { label: 'Provvigione agenti', value: (c) => formatEuro(c.newAgents) },
  { label: 'Costo finale', value: (c) => formatEuro(c.finalCost) },
  {
    label: 'Utile finale',
    value: (c) => formatEuro(c.finalProfit),
    strong: true,
    tone: (c) => `${profitTone(c.finalProfit)}.main`,
  },
];

/**
 * "ANALISI MARGINE" (Delphi TFAgentsFinalPercentages): from the cost of labour and material, the price that pays
 * fixed costs, profit and agents, compared with the price of the quote. Parameters can be changed to simulate;
 * an admin can save them for the next quotes.
 */
const MarginAnalysisDialog: React.FC<Props> = ({
  open,
  onClose,
  totals,
  settings,
  canSaveSettings,
  onSaveSettings,
  subtitle,
}) => {
  const theme = useTheme();
  const fullScreen = useMediaQuery(theme.breakpoints.down('sm'));
  const savedLabor = useMemo(
    () => settings.find((s) => s.categoryId === QuoteMarginCategory.Labor) ?? emptySetting(QuoteMarginCategory.Labor),
    [settings],
  );
  const savedMaterial = useMemo(
    () =>
      settings.find((s) => s.categoryId === QuoteMarginCategory.Material) ?? emptySetting(QuoteMarginCategory.Material),
    [settings],
  );
  const [laborDraft, setLaborDraft] = useState(() => toDraft(savedLabor));
  const [materialDraft, setMaterialDraft] = useState(() => toDraft(savedMaterial));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setLaborDraft(toDraft(savedLabor));
    setMaterialDraft(toDraft(savedMaterial));
  }, [open, savedLabor, savedMaterial]);

  const labor = fromDraft(savedLabor, laborDraft);
  const material = fromDraft(savedMaterial, materialDraft);
  const errors = [settingError(labor), settingError(material)];
  const valid = !errors[0] && !errors[1];

  const laborColumn = computeMarginColumn(labor, totals.labor.cost, totals.labor.price);
  const materialColumn = computeMarginColumn(material, totals.material.cost, totals.material.price);
  const totalColumn = sumMarginColumns(laborColumn, materialColumn);
  const columns = [laborColumn, materialColumn, totalColumn];

  const changed =
    JSON.stringify(laborDraft) !== JSON.stringify(toDraft(savedLabor)) ||
    JSON.stringify(materialDraft) !== JSON.stringify(toDraft(savedMaterial));

  const restore = () => {
    setLaborDraft(toDraft(savedLabor));
    setMaterialDraft(toDraft(savedMaterial));
  };

  const save = async () => {
    if (!onSaveSettings || !valid) return;
    setSaving(true);
    try {
      await onSaveSettings([
        { ...labor, salePercentage: laborColumn.salePercentage },
        { ...material, salePercentage: materialColumn.salePercentage },
      ]);
    } finally {
      setSaving(false);
    }
  };

  const cell = { py: 0.75 } as const;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth fullScreen={fullScreen}>
      <DialogTitle>
        Analisi margine
        {subtitle ? (
          <Typography variant="body2" color="text.secondary">
            {subtitle}
          </Typography>
        ) : null}
      </DialogTitle>
      <DialogContent dividers>
        <Box sx={{ overflowX: 'auto' }}>
          <Table size="small" sx={{ minWidth: 520 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: '34%' }} />
                <TableCell align="right">Manodopera</TableCell>
                <TableCell align="right">Materiale</TableCell>
                <TableCell align="right">Totale</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              <TableRow>
                <TableCell colSpan={4} sx={{ ...cell, bgcolor: 'action.hover' }}>
                  <Typography variant="overline">Parametri {changed ? '· simulazione' : ''}</Typography>
                </TableCell>
              </TableRow>
              {PARAMETERS.map((parameter) => (
                <TableRow key={parameter.key}>
                  <TableCell sx={cell}>
                    {parameter.help ? (
                      <Tooltip title={parameter.help}>
                        <span style={{ borderBottom: '1px dotted' }}>{parameter.label}</span>
                      </Tooltip>
                    ) : (
                      parameter.label
                    )}
                  </TableCell>
                  <TableCell align="right" sx={cell}>
                    <DecimalField
                      value={laborDraft[parameter.key]}
                      onValueChange={(value) => setLaborDraft((draft) => ({ ...draft, [parameter.key]: value }))}
                      suffix={parameter.suffix}
                      sx={{ width: 120 }}
                      slotProps={{ htmlInput: { 'aria-label': `${parameter.label} manodopera` } }}
                    />
                  </TableCell>
                  <TableCell align="right" sx={cell}>
                    <DecimalField
                      value={materialDraft[parameter.key]}
                      onValueChange={(value) => setMaterialDraft((draft) => ({ ...draft, [parameter.key]: value }))}
                      suffix={parameter.suffix}
                      sx={{ width: 120 }}
                      slotProps={{ htmlInput: { 'aria-label': `${parameter.label} materiale` } }}
                    />
                  </TableCell>
                  <TableCell sx={cell} />
                </TableRow>
              ))}
              <TableRow>
                <TableCell colSpan={4} sx={{ ...cell, bgcolor: 'action.hover' }}>
                  <Typography variant="overline">Risultato</Typography>
                </TableCell>
              </TableRow>
              {RESULT_ROWS.map((row) => (
                <TableRow key={row.label}>
                  <TableCell sx={{ ...cell, fontWeight: row.strong ? 600 : undefined }}>
                    {row.help ? (
                      <Tooltip title={row.help}>
                        <span style={{ borderBottom: '1px dotted' }}>{row.label}</span>
                      </Tooltip>
                    ) : (
                      row.label
                    )}
                  </TableCell>
                  {columns.map((column, index) => (
                    <TableCell
                      key={index}
                      align="right"
                      sx={{
                        ...cell,
                        fontWeight: row.strong || index === 2 ? 600 : undefined,
                        color: row.tone?.(column),
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {row.value(column)}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Box>
        {errors.filter(Boolean).map((error, index) => (
          <Alert key={index} severity="error" sx={{ mt: 2 }}>
            {index === 0 && errors[0] ? 'Manodopera: ' : 'Materiale: '}
            {error}
          </Alert>
        ))}
        {changed && valid ? (
          <Alert severity="info" sx={{ mt: 2 }}>
            Stai simulando con parametri diversi da quelli salvati: il preventivo non cambia.
            {canSaveSettings ? ' Salvali per usarli nei prossimi preventivi.' : ''}
          </Alert>
        ) : null}
      </DialogContent>
      <DialogActions sx={{ flexWrap: 'wrap', gap: 1 }}>
        <Button startIcon={<Restore />} onClick={restore} disabled={!changed || saving}>
          Ripristina parametri
        </Button>
        <Box sx={{ flex: 1 }} />
        {canSaveSettings && onSaveSettings ? (
          <Button startIcon={<Save />} variant="outlined" onClick={save} disabled={!changed || !valid || saving}>
            {saving ? 'Salvataggio…' : 'Salva parametri per i prossimi preventivi'}
          </Button>
        ) : null}
        <Button variant="contained" onClick={onClose}>
          Chiudi
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default MarginAnalysisDialog;
