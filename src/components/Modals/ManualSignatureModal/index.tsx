import { useRef, useState } from 'react';
import { CheckCircle, Download, Draw, UploadFile } from '@mui/icons-material';
import {
  Alert,
  Avatar,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  Typography,
} from '@mui/material';
import { ModalProps } from '~/modals/Modal';
import { getApiErrorMessage } from '~/utils/api-error-utils';

export interface ManualSignatureModalProps extends ModalProps {
  title: string;
  /** Shown above the steps, e.g. which environment the signed file goes to. */
  notice?: React.ReactNode;
  /** Fetches the document to sign and saves it on the user's computer; returns the saved file name. */
  download: () => Promise<string>;
  /** Sends the signed file. A thrown error is shown in the dialog and the user can try another file. */
  upload: (file: File) => Promise<void>;
  /** Label of the final button, e.g. "Carica e invia al SdI". */
  uploadLabel?: string;
  closeModal: (props?: { action: 'CLOSE' } | { action: 'SIGNED' }) => void;
}

const SIGNED_EXTENSION = '.p7m';

const Step = ({
  index,
  done,
  title,
  children,
}: React.PropsWithChildren<{ index: number; done: boolean; title: string }>) => (
  <Stack direction="row" spacing={2} sx={{ alignItems: 'flex-start' }}>
    <Avatar sx={{ width: 28, height: 28, fontSize: 14, bgcolor: done ? 'success.main' : 'primary.main' }}>
      {done ? <CheckCircle fontSize="small" /> : index}
    </Avatar>
    <Stack spacing={1} sx={{ flexGrow: 1, minWidth: 0 }}>
      <Typography variant="subtitle2">{title}</Typography>
      {children}
    </Stack>
  </Stack>
);

/**
 * Manual digital signature of a document, for any document type: 1) download the file, 2) sign it with the user's
 * own signature software (CAdES, .p7m), 3) upload the signed file, which the caller sends (and the server checks).
 */
const ManualSignatureModal = ({
  title,
  notice,
  download,
  upload,
  uploadLabel,
  closeModal,
}: ManualSignatureModalProps) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [downloadedName, setDownloadedName] = useState<string>();
  const [file, setFile] = useState<File>();
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string>();

  const busy = downloading || uploading;
  const close = () => closeModal({ action: 'CLOSE' });

  const handleDownload = async () => {
    setError(undefined);
    setDownloading(true);
    try {
      setDownloadedName(await download());
    } catch (err) {
      setError(getApiErrorMessage(err, 'Non sono riuscito a preparare il file da firmare.'));
    } finally {
      setDownloading(false);
    }
  };

  const handleUpload = async () => {
    if (!file) return;
    setError(undefined);
    setUploading(true);
    try {
      await upload(file);
      closeModal({ action: 'SIGNED' });
    } catch (err) {
      setError(getApiErrorMessage(err, 'Non sono riuscito a inviare il file firmato.'));
      setUploading(false);
    }
  };

  const notSigned = !!file && !file.name.toLowerCase().endsWith(SIGNED_EXTENSION);

  return (
    <Dialog fullWidth maxWidth="sm" open onClose={busy ? undefined : close}>
      <DialogTitle>{title}</DialogTitle>
      <DialogContent dividers>
        <Stack spacing={3}>
          {notice}
          <Step index={1} done={!!downloadedName} title="Scarica il file da firmare">
            <Box>
              <Button
                variant={downloadedName ? 'outlined' : 'contained'}
                size="small"
                startIcon={downloading ? <CircularProgress size={14} color="inherit" /> : <Download />}
                disabled={busy}
                onClick={() => void handleDownload()}
              >
                {downloadedName ? 'Scarica di nuovo' : 'Scarica'}
              </Button>
            </Box>
            {downloadedName ? (
              <Typography variant="body2" color="text.secondary">
                Salvato come <strong>{downloadedName}</strong> nella cartella dei download.
              </Typography>
            ) : null}
          </Step>

          <Step index={2} done={!!file} title="Firmalo con il tuo programma di firma digitale">
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <Draw fontSize="small" color="action" />
              <Typography variant="body2" color="text.secondary">
                Apri il file con il programma di firma (Dike, ArubaSign, FirmaCerta…) e firmalo in formato CAdES: si
                ottiene un file che termina con <strong>{SIGNED_EXTENSION}</strong>. Non modificare il file prima della
                firma.
              </Typography>
            </Stack>
          </Step>

          <Step index={3} done={false} title="Carica il file firmato">
            <Box>
              <input
                ref={inputRef}
                type="file"
                accept={SIGNED_EXTENSION}
                hidden
                onChange={(event) => {
                  setError(undefined);
                  setFile(event.target.files?.[0]);
                  event.target.value = '';
                }}
              />
              <Button
                variant="outlined"
                size="small"
                startIcon={<UploadFile />}
                disabled={busy}
                onClick={() => inputRef.current?.click()}
              >
                {file ? 'Scegli un altro file' : 'Scegli il file firmato'}
              </Button>
            </Box>
            {file ? (
              <Typography variant="body2">
                File scelto: <strong>{file.name}</strong>
              </Typography>
            ) : null}
            {notSigned ? (
              <Alert severity="warning">
                Il file non termina con {SIGNED_EXTENSION}: di solito è il file non firmato. Il server lo rifiuterà se
                non contiene una firma valida.
              </Alert>
            ) : null}
          </Step>

          {error ? <Alert severity="error">{error}</Alert> : null}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={close} disabled={busy}>
          Annulla
        </Button>
        <Button
          variant="contained"
          startIcon={uploading ? <CircularProgress size={16} color="inherit" /> : <UploadFile />}
          disabled={!file || busy}
          onClick={() => void handleUpload()}
        >
          {uploadLabel ?? 'Carica il file firmato'}
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default ManualSignatureModal;
