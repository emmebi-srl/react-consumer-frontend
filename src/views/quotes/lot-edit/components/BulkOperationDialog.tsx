import { useEffect, useState } from 'react';
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from '@mui/material';
import { QuoteBulkOperation } from '../../quoteCalculations';
import DecimalField from '../../components/DecimalField';
import { isInvalidNumber, parseNumber } from '../lotEditorState';

export type BulkTarget = 'price' | 'quantity';

interface Props {
  open: boolean;
  /** Rows that will change: products and notes with amount, locked rows excluded. */
  affectedRows: number;
  onApply: (target: BulkTarget, operation: QuoteBulkOperation, operand: number) => void;
  onClose: () => void;
}

const OPERATIONS: { value: QuoteBulkOperation; label: string; verb: string }[] = [
  { value: 'multiply', label: '×', verb: 'moltiplicati per' },
  { value: 'divide', label: '÷', verb: 'divisi per' },
  { value: 'add', label: '+', verb: 'aumentati di' },
  { value: 'subtract', label: '−', verb: 'diminuiti di' },
];

/** "OPERAZIONE SU TUTTI ARTICOLI" of Delphi: one operation on price or quantity of every row with amounts. */
const BulkOperationDialog: React.FC<Props> = ({ open, affectedRows, onApply, onClose }) => {
  const [target, setTarget] = useState<BulkTarget>('price');
  const [operation, setOperation] = useState<QuoteBulkOperation>('multiply');
  const [operand, setOperand] = useState('');

  useEffect(() => {
    if (open) setOperand('');
  }, [open]);

  const value = parseNumber(operand);
  const invalid = operand.trim() === '' || isInvalidNumber(operand) || (operation === 'divide' && value === 0);
  const verb = OPERATIONS.find((item) => item.value === operation)?.verb;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="xs" fullWidth>
      <DialogTitle>Operazione su tutte le righe</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <ToggleButtonGroup
            exclusive
            fullWidth
            size="small"
            value={target}
            onChange={(_, next: BulkTarget | null) => next && setTarget(next)}
          >
            <ToggleButton value="price">Prezzo</ToggleButton>
            <ToggleButton value="quantity">Quantità</ToggleButton>
          </ToggleButtonGroup>
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
            <ToggleButtonGroup
              exclusive
              size="small"
              value={operation}
              onChange={(_, next: QuoteBulkOperation | null) => next && setOperation(next)}
            >
              {OPERATIONS.map((item) => (
                <ToggleButton key={item.value} value={item.value} sx={{ px: 2, fontSize: 18, lineHeight: 1 }}>
                  {item.label}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <DecimalField
              autoFocus
              label="Valore"
              value={operand}
              onValueChange={setOperand}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !invalid) onApply(target, operation, value);
              }}
              sx={{ flex: 1 }}
            />
          </Stack>
          <Typography variant="body2" color="text.secondary">
            {affectedRows === 0
              ? 'Nessuna riga da modificare: le note e le righe bloccate sono escluse.'
              : `${target === 'price' ? 'I prezzi' : 'Le quantità'} di ${affectedRows} ${
                  affectedRows === 1 ? 'riga' : 'righe'
                } (articoli e note con importo, righe bloccate escluse) vengono ${verb} ${
                  operand.trim() || '…'
                }. Puoi annullare con «Annulla ultima operazione».`}
          </Typography>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Annulla</Button>
        <Button
          variant="contained"
          disabled={invalid || affectedRows === 0}
          onClick={() => onApply(target, operation, value)}
        >
          Applica
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default BulkOperationDialog;
