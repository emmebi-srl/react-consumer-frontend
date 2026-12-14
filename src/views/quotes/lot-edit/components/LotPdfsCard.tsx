import { DeleteOutlined, PictureAsPdf } from '@mui/icons-material';
import { Alert, Box, IconButton, Link, Paper, Stack, Tooltip, Typography } from '@mui/material';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { getQuoteLotPdfFile } from '~/proxies/aries-proxy/api/quotes';
import { useDeleteQuoteLotPdf, useQuoteLotPdfs, useUploadQuoteLotPdf } from '~/proxies/aries-proxy/quotes';
import { QuoteLotPdf, QuoteLotPdfPosition } from '~/types/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import FileDropArea from '../../components/FileDropArea';
import { MAX_UPLOAD_BYTES, openFile } from '../../components/openFile';

interface Props {
  year: number;
  quoteId: number;
  revisionId: number;
  /** 0 while the lot is not saved yet. */
  lotPosition: number;
  readOnly: boolean;
}

const SLOTS = [
  { position: QuoteLotPdfPosition.Before, label: 'Prima del lotto' },
  { position: QuoteLotPdfPosition.After, label: 'Dopo il lotto' },
];

/** PDFs printed before and after the lot. They are saved at once, apart from the rest of the lot. */
const LotPdfsCard: React.FC<Props> = ({ year, quoteId, revisionId, lotPosition, readOnly }) => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const pdfsQuery = useQuoteLotPdfs(year, quoteId, revisionId, lotPosition);
  const upload = useUploadQuoteLotPdf();
  const remove = useDeleteQuoteLotPdf();
  const key = { year, id: quoteId, revisionId, position: lotPosition };

  const save = async (pdfPosition: number, file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      snackbar.error('Il file deve essere un PDF.');
      return;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      snackbar.error('Il file supera i 50 MB.');
      return;
    }
    try {
      await upload.mutateAsync({ ...key, pdfPosition, file });
      snackbar.success('PDF allegato al lotto');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile caricare il PDF.'));
    }
  };

  const open = async (pdf: QuoteLotPdf) => {
    try {
      await openFile(
        pdf.fileName,
        async () => (await getQuoteLotPdfFile(year, quoteId, revisionId, lotPosition, pdf.position)).data,
      );
    } catch {
      snackbar.error('Non è stato possibile aprire il PDF.');
    }
  };

  const confirmRemove = async (pdf: QuoteLotPdf) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: { title: 'Togli PDF', text: `Togliere «${pdf.fileName}» dal lotto?` },
    });
    if (answer.action !== 'YES') return;
    try {
      await remove.mutateAsync({ ...key, pdfPosition: pdf.position });
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile togliere il PDF.'));
    }
  };

  return (
    <Paper variant="outlined" sx={{ p: 2 }}>
      <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
        PDF da stampare con il lotto
      </Typography>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: lotPosition ? 1.5 : 0 }}>
        {lotPosition
          ? 'Si salvano subito, senza «Salva lotto»'
          : 'Salva il lotto per allegare i PDF da stampare prima e dopo'}
      </Typography>
      {pdfsQuery.isError ? (
        <Alert severity="error">Non è stato possibile leggere i PDF del lotto.</Alert>
      ) : lotPosition ? (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' } }}>
          {SLOTS.map((slot) => {
            const pdf = pdfsQuery.data?.find((item) => item.position === slot.position);
            return (
              <Box key={slot.position}>
                <Typography variant="body2" sx={{ mb: 0.5 }}>
                  {slot.label}
                </Typography>
                <FileDropArea
                  label={pdf ? 'Sostituisci PDF' : 'Scegli PDF'}
                  accept="application/pdf,.pdf"
                  busy={upload.isPending && upload.variables.pdfPosition === slot.position}
                  disabled={readOnly || pdfsQuery.isLoading}
                  onFiles={(files) => void save(slot.position, files[0])}
                >
                  {pdf ? (
                    <Stack direction="row" spacing={1} sx={{ alignItems: 'center', mb: readOnly ? 0 : 1 }}>
                      <PictureAsPdf fontSize="small" color={pdf.available ? 'error' : 'disabled'} />
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        {pdf.available ? (
                          <Link
                            component="button"
                            type="button"
                            variant="body2"
                            onClick={() => void open(pdf)}
                            sx={{ textAlign: 'left', overflowWrap: 'anywhere' }}
                          >
                            {pdf.fileName}
                          </Link>
                        ) : (
                          <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                            {pdf.fileName} · file non trovato nella cartella
                          </Typography>
                        )}
                      </Box>
                      {readOnly ? null : (
                        <Tooltip title="Togli PDF">
                          <IconButton
                            size="small"
                            aria-label={`Togli ${pdf.fileName}`}
                            disabled={remove.isPending}
                            onClick={() => void confirmRemove(pdf)}
                          >
                            <DeleteOutlined fontSize="small" />
                          </IconButton>
                        </Tooltip>
                      )}
                    </Stack>
                  ) : readOnly ? (
                    <Typography variant="body2" color="text.secondary">
                      Nessun PDF
                    </Typography>
                  ) : null}
                </FileDropArea>
              </Box>
            );
          })}
        </Box>
      ) : null}
    </Paper>
  );
};

export default LotPdfsCard;
