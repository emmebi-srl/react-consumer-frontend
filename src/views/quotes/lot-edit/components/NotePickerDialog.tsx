import { useMemo, useState } from 'react';
import { Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  InputAdornment,
  List,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material';
import { useNotes } from '~/proxies/aries-proxy/notes';
import { Note } from '~/types/aries-proxy/notes';
import { decodeRtf } from '~/utils/rtf-utils';
import { formatEuro } from '../../components/quoteFormat';

interface Props {
  open: boolean;
  onSelect: (note: Note) => void;
  onClose: () => void;
}

/** Standard texts (`nota`): the ones with an amount become notes with amount. */
const NotePickerDialog: React.FC<Props> = ({ open, onSelect, onClose }) => {
  const notesQuery = useNotes(open);
  const [search, setSearch] = useState('');

  const notes = useMemo(() => {
    const term = search.trim().toLowerCase();
    return (notesQuery.data ?? [])
      .map((note) => ({ note, text: decodeRtf(note.notes) }))
      .filter(({ note, text }) => !term || note.name.toLowerCase().includes(term) || text.toLowerCase().includes(term))
      .sort((a, b) => a.note.name.localeCompare(b.note.name));
  }, [notesQuery.data, search]);

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Inserisci testo predefinito</DialogTitle>
      <DialogContent dividers sx={{ p: 0 }}>
        <Box sx={{ p: 2, pb: 1 }}>
          <TextField
            autoFocus
            fullWidth
            size="small"
            placeholder="Cerca per nome o testo"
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
        {notesQuery.isLoading ? (
          <Box sx={{ display: 'flex', justifyContent: 'center', p: 3 }}>
            <CircularProgress size={24} />
          </Box>
        ) : notesQuery.isError ? (
          <Alert severity="error" sx={{ m: 2 }}>
            Non è stato possibile caricare i testi predefiniti.
          </Alert>
        ) : notes.length === 0 ? (
          <Typography color="text.secondary" sx={{ p: 2 }}>
            Nessun testo trovato.
          </Typography>
        ) : (
          <List dense sx={{ maxHeight: 420, overflowY: 'auto' }}>
            {notes.map(({ note, text }) => {
              const withAmount = !!(note.price || note.cost || note.time);
              return (
                <ListItemButton key={note.id} onClick={() => onSelect(note)}>
                  <ListItemText
                    primary={
                      <>
                        {note.name}
                        {withAmount ? (
                          <Typography component="span" variant="caption" color="primary" sx={{ ml: 1 }}>
                            {formatEuro(note.price)}
                            {note.time ? ` · ${note.time} min` : ''}
                          </Typography>
                        ) : null}
                      </>
                    }
                    secondary={text}
                    slotProps={{
                      secondary: {
                        sx: {
                          display: '-webkit-box',
                          WebkitLineClamp: 2,
                          WebkitBoxOrient: 'vertical',
                          overflow: 'hidden',
                        },
                      },
                    }}
                  />
                </ListItemButton>
              );
            })}
          </List>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Annulla</Button>
      </DialogActions>
    </Dialog>
  );
};

export default NotePickerDialog;
