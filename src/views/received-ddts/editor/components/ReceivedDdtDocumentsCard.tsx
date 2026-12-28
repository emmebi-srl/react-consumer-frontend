import { useState } from 'react';
import { Close, Download } from '@mui/icons-material';
import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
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
  TableHead,
  TableRow,
  Typography,
} from '@mui/material';
import { useFormContext, useWatch } from 'react-hook-form';
import useSnackbar from '~/hooks/useSnackbar';
import { importReceivedDdtDocument } from '~/proxies/aries-proxy/api/received-ddts';
import { useReceivedDdtAvailableDocuments } from '~/proxies/aries-proxy/received-ddts';
import { ReceivedDdtDocument, ReceivedDdtDocumentKey } from '~/types/aries-proxy/received-ddts';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { getStringDateByUnixtimestamp } from '~/utils/datetime-utils';
import { documentLabel } from '../../receivedDdtHelpers';
import {
  isEditableDocument,
  isRowOfDocument,
  isSameDocument,
  ReceivedDdtFormValues,
  toRowValues,
} from '../receivedDdtFormValues';

const documentKey = (document: ReceivedDdtDocumentKey) => `${document.type}-${document.year}-${document.id}`;

interface Props {
  /** Documents of the saved DDT: the invoice and the jobs are only shown. */
  savedDocuments: ReceivedDdtDocument[];
}

/** "Importa DDT" and "Importa ordine" of the Delphi editor: issued DDTs whose goods come back, supplier orders. */
const ReceivedDdtDocumentsCard: React.FC<Props> = ({ savedDocuments }) => {
  const snackbar = useSnackbar();
  const { control, getValues, setValue } = useFormContext<ReceivedDdtFormValues>();
  const sender = useWatch({ control, name: 'sender' });
  const isCustomer = useWatch({ control, name: 'isCustomer' });
  const documents = useWatch({ control, name: 'documents' });
  const [open, setOpen] = useState(false);
  const [importing, setImporting] = useState<string | null>(null);
  const senderType = isCustomer ? 'customer' : 'supplier';
  const documentsQuery = useReceivedDdtAvailableDocuments(senderType, sender?.id, open);
  const available = (documentsQuery.data ?? []).filter(
    (document) => !documents.some((linked) => isSameDocument(linked, document)),
  );
  const readOnly = savedDocuments.filter((document) => !isEditableDocument(document));

  const importDocument = async (document: ReceivedDdtDocument) => {
    if (!sender) return;
    setImporting(documentKey(document));
    try {
      const depotId = getValues('defaultDepotId');
      const { data } = await importReceivedDdtDocument(
        senderType,
        sender.id,
        document,
        depotId === '' ? null : depotId,
      );
      setValue('rows', [...getValues('rows'), ...data.rows.map(toRowValues)], { shouldDirty: true });
      setValue('documents', [...getValues('documents'), document], { shouldDirty: true });
      // The first row is the reference to the document.
      const products = data.rows.filter((row) => row.productCode).length;
      if (products) snackbar.success(`${documentLabel(document)}: ${products} articoli aggiunti`);
      else snackbar.info(`${documentLabel(document)}: nessun articolo ancora da ricevere`);
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile importare il documento.'));
    } finally {
      setImporting(null);
    }
  };

  const unlink = (document: ReceivedDdtDocument) => {
    setValue(
      'rows',
      getValues('rows').filter((row) => !isRowOfDocument(row, document)),
      { shouldDirty: true },
    );
    setValue(
      'documents',
      getValues('documents').filter((linked) => !isSameDocument(linked, document)),
      { shouldDirty: true },
    );
    snackbar.info(`${documentLabel(document)} scollegato, con le sue righe`);
  };

  return (
    <Card variant="outlined">
      <CardHeader
        title="Documenti collegati"
        slotProps={{ title: { variant: 'subtitle1' }, subheader: { variant: 'caption' } }}
        subheader="Al salvataggio gli ordini e i DDT emessi si chiudono quando tutta la merce è arrivata."
        action={
          <Button startIcon={<Download />} disabled={!sender} onClick={() => setOpen(true)} sx={{ mt: 0.5 }}>
            {isCustomer ? 'Importa DDT emesso' : 'Importa ordine o DDT emesso'}
          </Button>
        }
      />
      <CardContent sx={{ pt: 0 }}>
        <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap' }}>
          {documents.map((document) => (
            <Chip
              key={documentKey(document)}
              label={documentLabel(document)}
              onDelete={() => unlink(document)}
              deleteIcon={<Close />}
            />
          ))}
          {readOnly.map((document) => (
            <Chip key={documentKey(document)} variant="outlined" label={documentLabel(document)} />
          ))}
          {!documents.length && !readOnly.length ? (
            <Typography variant="body2" sx={{ color: 'text.secondary' }}>
              Nessun documento collegato.
            </Typography>
          ) : null}
        </Stack>
      </CardContent>

      <Dialog open={open} onClose={() => setOpen(false)} fullWidth maxWidth="md">
        <DialogTitle>Importa documento</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2 }}>
            {isCustomer
              ? 'DDT emessi al cliente con merce da rientrare.'
              : 'Ordini ancora da consegnare e DDT emessi al fornitore con merce da rientrare.'}{' '}
            Vengono aggiunte le righe che mancano.
          </Typography>
          {documentsQuery.isError ? <Alert severity="error">Non sono riuscito a caricare i documenti.</Alert> : null}
          {documentsQuery.isLoading ? (
            <Stack sx={{ alignItems: 'center', py: 4 }}>
              <CircularProgress />
            </Stack>
          ) : available.length ? (
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Documento</TableCell>
                  <TableCell>Data</TableCell>
                  <TableCell>Descrizione</TableCell>
                  <TableCell>Stato</TableCell>
                  <TableCell />
                </TableRow>
              </TableHead>
              <TableBody>
                {available.map((document) => {
                  const key = documentKey(document);
                  return (
                    <TableRow key={key} hover>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>{documentLabel({ ...document, date: null })}</TableCell>
                      <TableCell sx={{ whiteSpace: 'nowrap' }}>
                        {document.date ? getStringDateByUnixtimestamp(document.date) : ''}
                      </TableCell>
                      <TableCell>{document.description}</TableCell>
                      <TableCell>{document.status}</TableCell>
                      <TableCell align="right">
                        <Button
                          size="small"
                          variant="outlined"
                          disabled={importing !== null}
                          startIcon={importing === key ? <CircularProgress size={14} /> : undefined}
                          onClick={() => void importDocument(document)}
                        >
                          Importa
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          ) : documentsQuery.isSuccess ? (
            <Typography variant="body2" sx={{ py: 3, textAlign: 'center', color: 'text.secondary' }}>
              Nessun documento da importare.
            </Typography>
          ) : null}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setOpen(false)}>Chiudi</Button>
        </DialogActions>
      </Dialog>
    </Card>
  );
};

export default ReceivedDdtDocumentsCard;
