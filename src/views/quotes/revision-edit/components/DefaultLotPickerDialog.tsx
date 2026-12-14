import { useMemo, useState } from 'react';
import { DeleteOutlined, Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  Table,
  TableBody,
  TableCell,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import { useDeleteQuoteDefaultLot, useQuoteDefaultLotById, useQuoteDefaultLots } from '~/proxies/aries-proxy/quotes';
import { QuoteDefaultLot, QuoteItemType } from '~/types/aries-proxy/quotes';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { decodeRtf } from '~/utils/rtf-utils';

interface Props {
  onSelect: (lot: QuoteDefaultLot) => void;
  onClose: () => void;
}

/** Default lots on the left, the rows of the selected one on the right. Mount it to open it. */
const DefaultLotPickerDialog: React.FC<Props> = ({ onSelect, onClose }) => {
  const snackbar = useSnackbar();
  const modal = useModal();
  const lotsQuery = useQuoteDefaultLots();
  const deleteLot = useDeleteQuoteDefaultLot();
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<QuoteDefaultLot | null>(null);
  const detailQuery = useQuoteDefaultLotById(selected?.id ?? 0);

  const lots = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (lotsQuery.data ?? []).filter((lot) => !term || lot.name.toLowerCase().includes(term));
  }, [lotsQuery.data, search]);

  const remove = async (lot: QuoteDefaultLot) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Elimina lotto predefinito',
        text: `Eliminare «${lot.name}» con le sue ${lot.rowCount} righe dai lotti predefiniti?`,
        alertText: 'I preventivi che lo hanno già usato restano come sono.',
        alertSeverity: 'info',
      },
    });
    if (answer.action !== 'YES') return;
    try {
      await deleteLot.mutateAsync(lot.id);
      setSelected(null);
      snackbar.success('Lotto predefinito eliminato');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile eliminare il lotto predefinito.'));
    }
  };

  return (
    <Dialog open fullWidth maxWidth="md" onClose={onClose}>
      <DialogTitle>Nuovo lotto da predefinito</DialogTitle>
      <DialogContent dividers sx={{ p: 0 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', md: '5fr 7fr' }, minHeight: { md: 440 } }}>
          <Box sx={{ borderRight: { md: 1 }, borderColor: { md: 'divider' } }}>
            <Box sx={{ p: 2, pb: 1 }}>
              <TextField
                autoFocus
                fullWidth
                size="small"
                placeholder="Cerca lotto"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                slotProps={{
                  input: {
                    startAdornment: (
                      <InputAdornment position="start">
                        <Search fontSize="small" />
                      </InputAdornment>
                    ),
                  },
                }}
              />
            </Box>
            {lotsQuery.isLoading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
                <CircularProgress size={24} />
              </Box>
            ) : lotsQuery.isError ? (
              <Alert severity="error" sx={{ m: 2 }}>
                Non è stato possibile caricare i lotti predefiniti.
              </Alert>
            ) : lots.length === 0 ? (
              <Typography color="text.secondary" sx={{ p: 2 }}>
                {search.trim()
                  ? 'Nessun lotto trovato.'
                  : 'Non ci sono lotti predefiniti. Puoi crearne uno da un lotto, con «Salva come predefinito».'}
              </Typography>
            ) : (
              <List dense sx={{ maxHeight: { xs: 220, md: 380 }, overflowY: 'auto' }}>
                {lots.map((lot) => (
                  <ListItemButton
                    key={lot.id}
                    selected={selected?.id === lot.id}
                    onClick={() => setSelected(lot)}
                    onDoubleClick={() => onSelect(lot)}
                  >
                    <ListItemText
                      primary={lot.name}
                      secondary={`${lot.rowCount} ${lot.rowCount === 1 ? 'riga' : 'righe'}`}
                    />
                    {lot.locked ? <Chip size="small" label="Bloccato" /> : null}
                  </ListItemButton>
                ))}
              </List>
            )}
          </Box>

          <Box sx={{ p: 2, minWidth: 0 }}>
            {!selected ? (
              <Typography color="text.secondary">Scegli un lotto per vederne il contenuto.</Typography>
            ) : (
              <>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                  <Typography variant="subtitle1" sx={{ fontWeight: 600, flex: 1 }}>
                    {selected.name}
                  </Typography>
                  {selected.locked ? null : (
                    <Tooltip title="Elimina dai lotti predefiniti">
                      <IconButton
                        size="small"
                        aria-label={`Elimina ${selected.name}`}
                        disabled={deleteLot.isPending}
                        onClick={() => void remove(selected)}
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}
                </Box>
                {detailQuery.isLoading ? (
                  <CircularProgress size={24} />
                ) : detailQuery.isError ? (
                  <Alert severity="error">Non è stato possibile leggere le righe.</Alert>
                ) : (
                  <Box sx={{ maxHeight: 360, overflowY: 'auto' }}>
                    <Table size="small">
                      <TableBody>
                        {(detailQuery.data?.items ?? []).map((item, index) => (
                          <TableRow key={index}>
                            <TableCell sx={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              {item.type === QuoteItemType.Product ? item.articleId : 'Nota'}
                            </TableCell>
                            <TableCell>
                              <Typography
                                variant="body2"
                                sx={{
                                  display: '-webkit-box',
                                  WebkitLineClamp: 2,
                                  WebkitBoxOrient: 'vertical',
                                  overflow: 'hidden',
                                }}
                              >
                                {decodeRtf(item.shortDescription)}
                              </Typography>
                            </TableCell>
                            <TableCell align="right" sx={{ whiteSpace: 'nowrap', verticalAlign: 'top' }}>
                              {item.type === QuoteItemType.Note
                                ? ''
                                : `${String(item.quantity ?? 0).replace('.', ',')} ${item.unitOfMeasure ?? ''}`}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </Box>
                )}
              </>
            )}
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Annulla</Button>
        <Button variant="contained" disabled={!selected} onClick={() => selected && onSelect(selected)}>
          Usa questo lotto
        </Button>
      </DialogActions>
    </Dialog>
  );
};

export default DefaultLotPickerDialog;
