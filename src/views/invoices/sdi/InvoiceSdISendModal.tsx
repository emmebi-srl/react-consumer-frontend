import { useState } from 'react';
import { Send } from '@mui/icons-material';
import {
  Alert,
  AlertTitle,
  Box,
  Button,
  Checkbox,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  RadioGroup,
  Stack,
  Typography,
} from '@mui/material';
import { ModalProps } from '~/modals/Modal';
import { useInvoiceSdIStatus, useSendInvoiceToSdI } from '~/proxies/aries-proxy/invoices';
import { InvoiceSdISendResult } from '~/types/aries-proxy/invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import InvoiceSdIStatusAlert from './InvoiceSdIStatusAlert';
import { getSdIProductionSendBlock } from './sdiStatus';

type SdIEnvironment = 'test' | 'production';

interface Props extends ModalProps {
  year: number;
  id: number;
  title: string;
  /** fattura.inviato: an invoice sent by PEC can't go to the SdI again. */
  sentType: number;
  hasDdts: boolean;
  /** ENABLE_SDI_TEST_ENVIRONMENT: without it the send goes straight to production, like Delphi. */
  testEnvironmentEnabled: boolean;
  closeModal: (props?: { action: 'CLOSE' } | { action: 'SENT' }) => void;
}

/** "Invia" of the Delphi module FATTURA SDI (TInvoiceSdIPrints.Send), in one dialog. */
const InvoiceSdISendModal = ({ year, id, title, sentType, hasDdts, testEnvironmentEnabled, closeModal }: Props) => {
  const statusQuery = useInvoiceSdIStatus(year, id);
  const sendMutation = useSendInvoiceToSdI();
  const [environment, setEnvironment] = useState<SdIEnvironment>(testEnvironmentEnabled ? 'test' : 'production');
  const [attachDdts, setAttachDdts] = useState(false);
  const [result, setResult] = useState<InvoiceSdISendResult>();
  const [error, setError] = useState<string>();

  const test = environment === 'test';
  const block = test ? null : getSdIProductionSendBlock(statusQuery.data, sentType);
  const sending = sendMutation.isPending;
  const close = () => closeModal(result?.accepted && !test ? { action: 'SENT' } : { action: 'CLOSE' });

  const send = async () => {
    setError(undefined);
    try {
      setResult(await sendMutation.mutateAsync({ year, id, attachDdts, test }));
    } catch (err) {
      setError(getApiErrorMessage(err, 'Server Aries non raggiungibile: la fattura non è stata inviata.'));
    }
  };

  const renderResult = (sent: InvoiceSdISendResult) =>
    sent.accepted ? (
      <Alert severity="success">
        <AlertTitle>
          File {sent.fileName} accettato dal SdI{test ? ' di COLLAUDO' : ''}
        </AlertTitle>
        <Typography variant="body2">Identificativo SdI: {sent.sdiIdentifier}</Typography>
        <Typography variant="body2" sx={{ mt: 1 }}>
          L&apos;esito (consegna o scarto) arriva con una notifica del SdI.
          {test
            ? ''
            : " In caso di scarto il messaggio e l'analisi del problema si vedono nell'anteprima SdI e arrivano per email all'amministrazione."}
        </Typography>
      </Alert>
    ) : (
      <Alert severity="error">
        <AlertTitle>Il SdI non ha accettato il file {sent.fileName}</AlertTitle>
        {sent.errorCode ? <Typography variant="body2">Codice: {sent.errorCode}</Typography> : null}
        {sent.message ? <Typography variant="body2">{sent.message}</Typography> : null}
      </Alert>
    );

  return (
    <Dialog fullWidth maxWidth="sm" open onClose={sending ? undefined : close}>
      <DialogTitle>Invia al SdI · {title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={2}>
          {statusQuery.isLoading ? (
            <Box sx={{ display: 'flex', justifyContent: 'center', py: 2 }}>
              <CircularProgress size={24} />
            </Box>
          ) : null}
          {statusQuery.isError ? (
            <Alert severity="error">
              {getApiErrorMessage(statusQuery.error, 'Stato SdI della fattura non disponibile.')}
            </Alert>
          ) : null}
          {statusQuery.data ? <InvoiceSdIStatusAlert status={statusQuery.data} /> : null}

          {result ? (
            <>
              {renderResult(result)}
              {result.warnings?.length ? (
                <Alert severity="warning">
                  <AlertTitle>Segnalazioni</AlertTitle>
                  {result.warnings.map((warning, index) => (
                    <Typography key={index} variant="body2">
                      {warning}
                    </Typography>
                  ))}
                </Alert>
              ) : null}
            </>
          ) : (
            <>
              {testEnvironmentEnabled ? (
                <FormControl>
                  <FormLabel>Ambiente</FormLabel>
                  <RadioGroup
                    value={environment}
                    onChange={(event) => setEnvironment(event.target.value as SdIEnvironment)}
                  >
                    <FormControlLabel
                      value="test"
                      control={<Radio />}
                      label="Collaudo (prova, non vale come invio)"
                      disabled={sending}
                    />
                    <FormControlLabel
                      value="production"
                      control={<Radio />}
                      label="Produzione (invio reale al cliente)"
                      disabled={sending}
                    />
                  </RadioGroup>
                </FormControl>
              ) : null}
              {hasDdts ? (
                <FormControlLabel
                  control={
                    <Checkbox
                      checked={attachDdts}
                      onChange={(event) => setAttachDdts(event.target.checked)}
                      disabled={sending}
                    />
                  }
                  label="Allegare alla fattura elettronica il PDF dei DDT collegati"
                />
              ) : null}
              {block ? <Alert severity="error">{block.reason}</Alert> : null}
              {!block ? (
                <Alert severity={test ? 'info' : 'warning'}>
                  {test
                    ? 'Invio al SdI di COLLAUDO: è una prova, la fattura non risulta inviata al cliente.'
                    : 'Invio al SdI in PRODUZIONE: la fattura viene trasmessa al cliente.'}
                </Alert>
              ) : null}
              {error ? <Alert severity="error">{error}</Alert> : null}
            </>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={sending}>
          {result ? 'Chiudi' : 'Annulla'}
        </Button>
        {!result ? (
          <Button
            variant="contained"
            color={test ? 'primary' : 'warning'}
            startIcon={sending ? <CircularProgress size={16} color="inherit" /> : <Send />}
            disabled={sending || !!block || statusQuery.isLoading || statusQuery.isError}
            onClick={() => void send()}
          >
            {test ? 'Invia in collaudo' : 'Invia al SdI'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
};

export default InvoiceSdISendModal;
