import { ReactNode, useRef, useState } from 'react';
import { UploadFile } from '@mui/icons-material';
import { Box, Button, CircularProgress, Typography } from '@mui/material';

interface Props {
  label: string;
  accept?: string;
  multiple?: boolean;
  busy?: boolean;
  disabled?: boolean;
  /** Shown above the button: the files already there. */
  children?: ReactNode;
  onFiles: (files: File[]) => void;
}

/** Box that takes files from a button or dropped on it. */
const FileDropArea: React.FC<Props> = ({ label, accept, multiple, busy, disabled, children, onFiles }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const blocked = !!disabled || !!busy;

  const take = (list: FileList | null) => {
    const files = [...(list ?? [])];
    if (files.length) onFiles(multiple ? files : files.slice(0, 1));
  };

  return (
    <Box
      onDragOver={(event) => {
        if (blocked || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={(event) => {
        if (blocked || !event.dataTransfer.types.includes('Files')) return;
        event.preventDefault();
        setOver(false);
        take(event.dataTransfer.files);
      }}
      sx={{
        p: 1.5,
        border: 1,
        borderStyle: 'dashed',
        borderRadius: 1,
        borderColor: over ? 'primary.main' : 'divider',
        bgcolor: over ? 'action.hover' : undefined,
      }}
    >
      {children}
      {disabled ? null : (
        <Box sx={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 1 }}>
          <Button
            size="small"
            startIcon={busy ? <CircularProgress size={16} /> : <UploadFile />}
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? 'Caricamento…' : label}
          </Button>
          <Typography variant="caption" color="text.secondary">
            o trascina qui {multiple ? 'i file' : 'il file'}
          </Typography>
          <input
            ref={inputRef}
            hidden
            type="file"
            accept={accept}
            multiple={multiple}
            onChange={(event) => {
              take(event.target.files);
              event.target.value = '';
            }}
          />
        </Box>
      )}
    </Box>
  );
};

export default FileDropArea;
