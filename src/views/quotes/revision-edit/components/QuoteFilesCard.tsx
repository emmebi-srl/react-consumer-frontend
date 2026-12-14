import { useState } from 'react';
import { DeleteOutlined, InsertDriveFile } from '@mui/icons-material';
import {
  Alert,
  CircularProgress,
  IconButton,
  Link,
  List,
  ListItem,
  ListItemIcon,
  ListItemText,
  Paper,
  Tooltip,
  Typography,
} from '@mui/material';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getQuoteFileContent } from '~/proxies/aries-proxy/api/quotes';
import { useDeleteQuoteFile, useQuoteFiles, useUploadQuoteFile } from '~/proxies/aries-proxy/quotes';
import { QuoteFile } from '~/types/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import FileDropArea from '../../components/FileDropArea';
import { MAX_UPLOAD_BYTES, openFile } from '../../components/openFile';
import { formatQuoteDate } from '../../components/quoteFormat';

interface Props {
  year: number;
  quoteId: number;
}

const formatSize = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} kB`
    : `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;

/** The folder of the quote on the server, shared with Delphi and by every revision. Changes are immediate. */
const QuoteFilesCard: React.FC<Props> = ({ year, quoteId }) => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const filesQuery = useQuoteFiles(year, quoteId);
  const upload = useUploadQuoteFile();
  const remove = useDeleteQuoteFile();
  const [uploading, setUploading] = useState(false);
  const files = filesQuery.data?.files ?? [];

  const save = async (selected: File[]) => {
    const tooBig = selected.filter((file) => file.size > MAX_UPLOAD_BYTES);
    if (tooBig.length) snackbar.error(`Oltre i 50 MB, non caricati: ${tooBig.map((file) => file.name).join(', ')}`);
    const accepted = selected.filter((file) => file.size <= MAX_UPLOAD_BYTES);
    setUploading(true);
    let saved = 0;
    try {
      for (const file of accepted) {
        await upload.mutateAsync({ year, id: quoteId, file });
        saved += 1;
      }
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, `Non è stato possibile caricare «${accepted[saved]?.name ?? ''}».`));
    } finally {
      setUploading(false);
    }
    if (saved) snackbar.success(saved === 1 ? 'Documento caricato' : `${saved} documenti caricati`);
  };

  const open = async (file: QuoteFile) => {
    try {
      await openFile(file.name, async () => (await getQuoteFileContent(year, quoteId, file.path)).data);
    } catch {
      snackbar.error('Non è stato possibile aprire il documento.');
    }
  };

  const confirmRemove = async (file: QuoteFile) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina documento',
        text: `Eliminare «${file.name}» dalla cartella del preventivo?`,
        alertText: 'Il file viene cancellato dal server e non si può recuperare.',
        alertSeverity: 'warning',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await remove.mutateAsync({ year, id: quoteId, path: file.path });
      snackbar.success('Documento eliminato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il documento.'));
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        Documenti del preventivo{' '}
        <Typography component="span" color="text.secondary">
          ({files.length})
        </Typography>
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 1.5, overflowWrap: 'anywhere' }}>
        {filesQuery.data?.folderName
          ? `Cartella «${filesQuery.data.folderName}», comune a tutte le revisioni`
          : 'Comuni a tutte le revisioni'}
      </Typography>

      {filesQuery.isLoading ? (
        <CircularProgress size={24} />
      ) : filesQuery.isError ? (
        <Alert severity="error">Non è stato possibile leggere i documenti del preventivo.</Alert>
      ) : !filesQuery.data?.folderName ? (
        <Alert severity="info">Il percorso dei preventivi non è configurato sul server.</Alert>
      ) : (
        <FileDropArea label="Carica documenti" multiple busy={uploading} onFiles={(selected) => void save(selected)}>
          {files.length ? (
            <List dense disablePadding sx={{ mb: 1, maxHeight: 320, overflowY: 'auto' }}>
              {files.map((file) => (
                <ListItem
                  key={file.path}
                  disableGutters
                  secondaryAction={
                    <Tooltip title="Elimina documento">
                      <IconButton
                        size="small"
                        aria-label={`Elimina ${file.name}`}
                        disabled={remove.isPending}
                        onClick={() => void confirmRemove(file)}
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  }
                >
                  <ListItemIcon sx={{ minWidth: 32 }}>
                    <InsertDriveFile fontSize="small" />
                  </ListItemIcon>
                  <ListItemText
                    primary={
                      <Link
                        component="button"
                        type="button"
                        variant="body2"
                        onClick={() => void open(file)}
                        sx={{ textAlign: 'left', overflowWrap: 'anywhere' }}
                      >
                        {file.path}
                      </Link>
                    }
                    secondary={`${formatQuoteDate(file.modifiedAt)} · ${formatSize(file.size)}`}
                  />
                </ListItem>
              ))}
            </List>
          ) : (
            <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
              Nessun documento nella cartella.
            </Typography>
          )}
        </FileDropArea>
      )}
    </Paper>
  );
};

export default QuoteFilesCard;
