import { useState } from 'react';
import { Draw, Send } from '@mui/icons-material';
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
import ManualSignatureModal from '~/components/Modals/ManualSignatureModal';
import { ModalProps, useModal } from '~/modals/Modal';
import {
  useInvoiceSdIFileToSign,
  useInvoiceSdIStatus,
  useSendInvoiceToSdI,
  useSendSignedInvoiceToSdI,
} from '~/proxies/aries-proxy/invoices';
import { InvoiceSdISendResult } from '~/types/aries-proxy/invoices';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import InvoiceSdIStatusAlert from './InvoiceSdIStatusAlert';
import { getSdIProductionSendBlock } from './sdiStatus';
import { downloadXml } from './xmlDownload';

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
  const fileToSignMutation = useInvoiceSdIFileToSign();
  const sendSignedMutation = useSendSignedInvoiceToSdI();
  const modal = useModal();
  const [environment, setEnvironment] = useState<SdIEnvironment>(testEnvironmentEnabled ? 'test' : 'production');
  const [attachDdts, setAttachDdts] = useState(false);
  const [result, setResult] = useState<InvoiceSdISendResult>();
  const [error, setError] = useState<string>();

  const test = environment === 'test';
  const block = test ? null : getSdIProductionSendBlock(statusQuery.data, sentType);
  const sending = sendMutation.isPending;
  // The only way to send an invoice that needs the signature: download, sign by hand, upload.
  const manualSignature = !!statusQuery.data?.signatureRequired;
  const close = () => closeModal(result?.accepted && !test ? { action: 'SENT' } : { action: 'CLOSE' });

  const environmentNotice = (
    <Alert severity={test ? 'info' : 'warning'}>
      {test
        ? 'Invio al SdI di COLLAUDO: è una prova, la fattura non risulta inviata al cliente.'
        : 'Invio al SdI in PRODUZIONE: la fattura viene trasmessa al cliente.'}
    </Alert>
  );

  /** Download, sign with the user's own software, upload: the server checks the file and sends it. */
  const signAndSend = async () => {
    setError(undefined);
    let warnings: string[] = [];
    await modal.showModal({
      component: ManualSignatureModal,
      props: {
        title: `Firma e invia al SdI · ${title}`,
        notice: environmentNotice,
        uploadLabel: test ? 'Carica e invia in collaudo' : 'Carica e invia al SdI',
        download: async () => {
          const file = await fileToSignMutation.mutateAsync({ year, id, attachDdts, test });
          warnings = file.warnings;
          downloadXml(file.fileName, file.xml);
          return file.fileName;
        },
        upload: async (file: File) => {
          const sent = await sendSignedMutation.mutateAsync({ year, id, file, test });
          setResult({ ...sent, warnings: sent.warnings?.length ? sent.warnings : warnings });
        },
      },
    });
  };

  const send = async () => {
    if (manualSignature) {
      await signAndSend();
      return;
    }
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
              {!block && manualSignature ? (
                <Alert severity="info" icon={<Draw />}>
                  La fattura va firmata digitalmente (pubblica amministrazione o tipo cliente con firma richiesta): con
                  &quot;Firma e invia&quot; la scarichi, la firmi con il tuo programma di firma e carichi il file .p7m.
                </Alert>
              ) : null}
              {!block ? environmentNotice : null}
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
            startIcon={sending ? <CircularProgress size={16} color="inherit" /> : manualSignature ? <Draw /> : <Send />}
            disabled={sending || !!block || statusQuery.isLoading || statusQuery.isError}
            onClick={() => void send()}
          >
            {manualSignature
              ? test
                ? 'Firma e invia in collaudo'
                : 'Firma e invia al SdI'
              : test
                ? 'Invia in collaudo'
                : 'Invia al SdI'}
          </Button>
        ) : null}
      </DialogActions>
    </Dialog>
  );
};

export default InvoiceSdISendModal;
