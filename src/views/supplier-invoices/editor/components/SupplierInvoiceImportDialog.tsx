import {
  Alert,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
} from '@mui/material';
import { useSupplierInvoiceAvailableDocuments } from '~/proxies/aries-proxy/supplier-invoices';
import { SupplierInvoiceDocument, SupplierInvoiceDocumentKey } from '~/types/aries-proxy/supplier-invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { sameDocument } from '../supplierInvoiceFormValues';

interface Props {
  supplierId: number;
  /** Documents already in the invoice. */
  excluded: SupplierInvoiceDocumentKey[];
  importing: boolean;
  onImport: (document: SupplierInvoiceDocument, onlyReference: boolean) => void;
  onClose: () => void;
}

/** DDTs of the supplier still to invoice: "Importa corpo" or "Importa solo riferimento", like Delphi. */
const SupplierInvoiceImportDialog: React.FC<Props> = ({ supplierId, excluded, importing, onImport, onClose }) => {
  const query = useSupplierInvoiceAvailableDocuments(supplierId);
  const documents = (query.data ?? []).filter((document) => !excluded.some((item) => sameDocument(item, document)));

  return (
    <Dialog open fullWidth maxWidth="lg" onClose={importing ? undefined : onClose}>
      <DialogTitle>Importa DDT</DialogTitle>
      <DialogContent>
        {query.isError ? (
          <Alert severity="error">{getApiErrorMessage(query.error, 'DDT non disponibili.')}</Alert>
        ) : query.isLoading ? (
          <Stack sx={{ alignItems: 'center', py: 4 }}>
            <CircularProgress />
          </Stack>
        ) : documents.length === 0 ? (
          <Alert severity="info">Nessun DDT da fatturare per il fornitore.</Alert>
        ) : (
          <TableContainer sx={{ maxHeight: 480 }}>
            <Table size="small" stickyHeader>
              <TableHead>
                <TableRow>
                  <TableCell>Documento</TableCell>
                  <TableCell>Data</TableCell>
                  <TableCell>Causale</TableCell>
                  <TableCell>Destinazione</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {documents.map((document) => (
                  <TableRow key={`${document.type}-${document.year}-${document.id}`} hover>
                    <TableCell sx={{ whiteSpace: 'nowrap' }}>
                      <Chip
                        size="small"
                        variant="outlined"
                        label={document.type === 'ddt' ? 'Nostro DDT' : 'DDT ricevuto'}
                        sx={{ mr: 1 }}
                      />
                      {document.number ?? document.id}/{document.year}
                    </TableCell>
                    <TableCell>{getStringDateByUnixtimestamp(document.date)}</TableCell>
                    <TableCell>{document.causal}</TableCell>
                    <TableCell>{document.address}</TableCell>
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Button size="small" disabled={importing} onClick={() => onImport(document, true)}>
                        Solo riferimento
                      </Button>
                      <Button
                        size="small"
                        variant="contained"
                        disabled={importing}
                        onClick={() => onImport(document, false)}
                      >
                        Importa corpo
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={importing}>
          Chiudi
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default SupplierInvoiceImportDialog;
