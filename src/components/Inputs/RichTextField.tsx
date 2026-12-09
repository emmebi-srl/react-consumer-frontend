import { useEffect, useRef, useState } from 'react';
import { FormatBold, FormatItalic, FormatSize, FormatUnderlined } from '@mui/icons-material';
import { Box, IconButton, ListItemText, Menu, MenuItem, Paper, Stack, Tooltip, Typography } from '@mui/material';

export const RICH_TEXT_FONT_SIZES = [
  { label: 'Piccolo', points: 8 },
  { label: 'Normale', points: 10 },
  { label: 'Grande', points: 12 },
  { label: 'Molto grande', points: 14 },
];

interface Props {
  label: string;
  /** HTML: spans with inline styles and <br>, as rtfToHtml writes it. */
  value: string;
  onChange: (html: string) => void;
  disabled?: boolean;
  minRows?: number;
}

// document.execCommand is deprecated but is still the only way to format the selection of a contentEditable without
// an editor library, and every browser supports it.
const run = (command: string, argument?: string) => {
  document.execCommand(command, false, argument);
};

/**
 * Rich text with the formatting the Delphi memos keep (bold, italic, underline, size): convert it from and to RTF
 * with rtfToHtml / htmlToRtf. Pasted text loses its formatting.
 */
const RichTextField: React.FC<Props> = ({ label, value, onChange, disabled, minRows = 3 }) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [sizeMenu, setSizeMenu] = useState<HTMLElement | null>(null);
  const [focused, setFocused] = useState(false);

  // The editor owns its DOM while typing: only an outside change (load, reset) rewrites it.
  useEffect(() => {
    const editor = editorRef.current;
    if (editor && editor.innerHTML !== value) editor.innerHTML = value;
  }, [value]);

  const emit = () => {
    if (editorRef.current) onChange(editorRef.current.innerHTML);
  };

  const format = (command: 'bold' | 'italic' | 'underline') => {
    editorRef.current?.focus();
    run('styleWithCSS', 'false');
    run(command);
    emit();
  };

  const setSize = (points: number) => {
    setSizeMenu(null);
    const editor = editorRef.current;
    if (!editor) return;
    editor.focus();
    run('styleWithCSS', 'false');
    // The browser marks the selection with <font size="7">: it becomes a span with the size in points.
    run('fontSize', '7');
    editor.querySelectorAll('font[size="7"]').forEach((font) => {
      const span = document.createElement('span');
      span.style.fontSize = `${points}pt`;
      while (font.firstChild) span.appendChild(font.firstChild);
      font.replaceWith(span);
    });
    editor.querySelectorAll<HTMLElement>('[style*="xxx-large"]').forEach((element) => {
      element.style.fontSize = `${points}pt`;
    });
    emit();
  };

  // Keeps the selection of the editor when a button of the toolbar is clicked.
  const keepSelection = (event: React.MouseEvent) => event.preventDefault();

  return (
    <Stack spacing={0.5}>
      <Typography variant="caption" color={focused ? 'primary' : 'text.secondary'}>
        {label}
      </Typography>
      <Paper
        variant="outlined"
        sx={{
          borderColor: focused ? 'primary.main' : undefined,
          opacity: disabled ? 0.6 : 1,
        }}
      >
        {!disabled ? (
          <Stack direction="row" spacing={0.5} sx={{ px: 0.5, pt: 0.5 }} onMouseDown={keepSelection}>
            <Tooltip title="Grassetto (Ctrl+B)">
              <IconButton size="small" onClick={() => format('bold')}>
                <FormatBold fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Corsivo (Ctrl+I)">
              <IconButton size="small" onClick={() => format('italic')}>
                <FormatItalic fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Sottolineato (Ctrl+U)">
              <IconButton size="small" onClick={() => format('underline')}>
                <FormatUnderlined fontSize="small" />
              </IconButton>
            </Tooltip>
            <Tooltip title="Dimensione del testo">
              <IconButton size="small" onClick={(event) => setSizeMenu(event.currentTarget)}>
                <FormatSize fontSize="small" />
              </IconButton>
            </Tooltip>
            <Menu anchorEl={sizeMenu} open={!!sizeMenu} onClose={() => setSizeMenu(null)}>
              {RICH_TEXT_FONT_SIZES.map((size) => (
                <MenuItem key={size.points} onMouseDown={keepSelection} onClick={() => setSize(size.points)}>
                  <ListItemText
                    primary={size.label}
                    slotProps={{ primary: { sx: { fontSize: `${size.points}pt` } } }}
                  />
                </MenuItem>
              ))}
            </Menu>
          </Stack>
        ) : null}
        <Box
          ref={editorRef}
          role="textbox"
          aria-label={label}
          aria-multiline
          contentEditable={!disabled}
          suppressContentEditableWarning
          onInput={emit}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onPaste={(event: React.ClipboardEvent<HTMLDivElement>) => {
            event.preventDefault();
            run('insertText', event.clipboardData.getData('text/plain'));
          }}
          sx={{
            minHeight: `${minRows * 1.5}em`,
            px: 1.5,
            py: 1,
            typography: 'body2',
            outline: 'none',
            whiteSpace: 'pre-wrap',
            overflowWrap: 'anywhere',
            cursor: disabled ? 'default' : 'text',
          }}
        />
      </Paper>
    </Stack>
  );
};

export default RichTextField;
