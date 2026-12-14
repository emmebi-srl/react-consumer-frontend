import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Typography } from '@mui/material';
import { Product } from '~/types/aries-proxy/products';
import ProductSearchField from './ProductSearchField';

interface Props {
  open: boolean;
  title: string;
  helperText?: string;
  busy?: boolean;
  onSelect: (product: Product) => void;
  onClose: () => void;
}

/** Product choice for "inserisci sopra/sotto" and "sostituisci articolo". */
const ProductPickerDialog: React.FC<Props> = ({ open, title, helperText, busy, onSelect, onClose }) => (
  <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
    <DialogTitle>{title}</DialogTitle>
    <DialogContent sx={{ pt: '8px !important' }}>
      {helperText ? (
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
          {helperText}
        </Typography>
      ) : null}
      <ProductSearchField label="Cerca articolo" onSelect={onSelect} busy={busy} autoFocus />
    </DialogContent>
    <DialogActions>
      <Button onClick={onClose}>Annulla</Button>
    </DialogActions>
  </Dialog>
);

export default ProductPickerDialog;
