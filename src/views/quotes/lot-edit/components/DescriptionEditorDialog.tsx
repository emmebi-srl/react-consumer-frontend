import { useState } from 'react';
import { LibraryBooks } from '@mui/icons-material';
import {
  Alert,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
} from '@mui/material';
import RichTextField from '~/components/Inputs/RichTextField';
import { Note } from '~/types/aries-proxy/notes';
import { htmlToRtf, rtfToHtml } from '~/utils/rtf-utils/rtf-html';
import NotePickerDialog from './NotePickerDialog';

export interface DescriptionEditorResult {
  /** RTF of the text; null when the text is the one the dialog opened with (the original RTF is kept). */
  rtf: string | null;
  /** Standard text picked in the dialog. */
  note: Note | null;
  /** Also write the text as the 'GENERALE' note of the product. */
  saveToProduct: boolean;
}

interface Props {
  title: string;
  /** HTML of the current text (rtfToHtml). */
  initialHtml: string;
  /** Products: offers to save the text in the product sheet too, like "Salva e aggiorna" in Delphi. */
  productCode?: string;
  /** Notes: the text can start from a standard text. */
  allowStandardText?: boolean;
  confirmLabel?: string;
  onSave: (result: DescriptionEditorResult) => Promise<void> | void;
  onClose: () => void;
}

/**
 * Description of a lot row (Delphi TFNoteEditor on double click): rich text with the formatting the Delphi rows keep.
 * Mount it to open it.
 */
const DescriptionEditorDialog: React.FC<Props> = ({
  title,
  initialHtml,
  productCode,
  allowStandardText,
  confirmLabel = 'Applica',
  onSave,
  onClose,
}) => {
  const [html, setHtml] = useState(initialHtml);
  const [note, setNote] = useState<Note | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [saveToProduct, setSaveToProduct] = useState(false);
  const [saving, setSaving] = useState(false);
  const changed = html !== initialHtml || note !== null;

  const save = async () => {
    setSaving(true);
    try {
      await onSave({ rtf: changed ? htmlToRtf(html) : null, note, saveToProduct: !!productCode && saveToProduct });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog
      open
      fullWidth
      maxWidth="md"
      onClose={saving ? undefined : onClose}
      onKeyDown={(event) => {
        if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
          event.preventDefault();
          void save();
        }
      }}
    >
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <Stack spacing={1.5} sx={{ pt: 1 }}>
          <RichTextField label="Descrizione" value={html} onChange={setHtml} minRows={10} />
          {note ? (
            <Alert severity="info" onClose={() => setNote(null)}>
              Testo predefinito «{note.name}»: il collegamento resta sulla riga.
            </Alert>
          ) : null}
          <Stack direction="row" spacing={1} sx={{ alignItems: 'center', flexWrap: 'wrap', rowGap: 1 }}>
            {allowStandardText ? (
              <Button size="small" startIcon={<LibraryBooks />} onClick={() => setPickerOpen(true)}>
                Usa un testo predefinito
              </Button>
            ) : null}
            {productCode ? (
              <FormControlLabel
                control={
                  <Checkbox
                    size="small"
                    checked={saveToProduct}
                    onChange={(event) => setSaveToProduct(event.target.checked)}
                  />
                }
                label={`Aggiorna anche la descrizione estesa dell'articolo ${productCode}`}
              />
            ) : null}
          </Stack>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={saving}>
          Annulla
        </Button>
        <Button variant="contained" disabled={saving || (!changed && !saveToProduct)} onClick={() => void save()}>
          {saving ? 'Salvataggio…' : confirmLabel}
        </Button>
      </DialogActions>
      <NotePickerDialog
        open={pickerOpen}
        onSelect={(picked) => {
          setPickerOpen(false);
          setNote(picked);
          setHtml(rtfToHtml(picked.notes));
        }}
        onClose={() => setPickerOpen(false)}
      />
    </Dialog>
  );
};

export default DescriptionEditorDialog;
