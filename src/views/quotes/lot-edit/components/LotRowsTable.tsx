import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AddBox,
  ArrowDownward,
  ArrowUpward,
  CheckCircleOutlined,
  ContentCopy,
  DeleteOutlined,
  EditNote,
  FindReplace,
  LibraryBooks,
  NoteAdd,
  OpenInNew,
  PostAdd,
  PriceChange,
  RadioButtonUnchecked,
  VerticalAlignBottom,
  VerticalAlignTop,
} from '@mui/icons-material';
import {
  Box,
  Button,
  Checkbox,
  Divider,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tooltip,
  Typography,
} from '@mui/material';
import { Note } from '~/types/aries-proxy/notes';
import { Product } from '~/types/aries-proxy/products';
import { QuoteItemType, QuoteProductInfo } from '~/types/aries-proxy/quotes';
import { buildProductDetailLink } from '~/views/products/productHelpers';
import { decodeRtf } from '~/utils/rtf-utils';
import { descriptionHtml, descriptionPatch, descriptionRtf, LotRow } from '../lotEditorState';
import DescriptionEditorDialog, { DescriptionEditorResult } from './DescriptionEditorDialog';
import LotRowItem, { DropPosition, LOT_TABLE_COLUMNS } from './LotRowItem';
import NotePickerDialog from './NotePickerDialog';
import ProductPickerDialog from './ProductPickerDialog';
import ProductSearchField from './ProductSearchField';
import QuickProductDialog from './QuickProductDialog';

export interface LotRowActions {
  change: (key: string, patch: Partial<LotRow>) => void;
  /** Adds a product at the index; resolves false when it could not be read. */
  insertProduct: (index: number, product: Product) => Promise<boolean>;
  replaceProduct: (key: string, product: Product) => Promise<boolean>;
  /** Returns the key of the new row, to focus it. */
  insertNote: (index: number, withAmount: boolean, patch?: Partial<LotRow>) => string;
  /** Writes the text as the 'GENERALE' note of the product; false when it failed (the error is shown). */
  saveProductDescription: (productCode: string, rtf: string) => Promise<boolean>;
  insertStandardNote: (index: number, note: Note) => string;
  reloadPrice: (key: string) => void;
  duplicate: (key: string) => void;
  remove: (key: string) => void;
  move: (from: number, to: number) => void;
  setAllMounted: (mounted: boolean) => void;
}

interface Props {
  rows: LotRow[];
  infos: Map<string, QuoteProductInfo>;
  readOnly: boolean;
  actions: LotRowActions;
}

interface MenuAnchor {
  key: string;
  element?: HTMLElement;
  position?: { top: number; left: number };
}
type Picker = { kind: 'insert'; index: number } | { kind: 'replace'; key: string } | null;
type DescriptionEditor = { kind: 'row'; key: string } | { kind: 'new'; index: number; withAmount: boolean } | null;

const headCell = { px: 0.75, py: 1, whiteSpace: 'nowrap', fontWeight: 600 } as const;

/**
 * The rows of a lot, edited in place. Rows move with the handle (drag and drop) or from the row menu; the menu
 * opens with ⋮ or right click, like the Delphi grid.
 */
const LotRowsTable: React.FC<Props> = ({ rows, infos, readOnly, actions }) => {
  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const [menu, setMenu] = useState<MenuAnchor | null>(null);
  const [picker, setPicker] = useState<Picker>(null);
  const [notePickerIndex, setNotePickerIndex] = useState<number | null>(null);
  const [quickProductIndex, setQuickProductIndex] = useState<number | null>(null);
  const [pickerBusy, setPickerBusy] = useState(false);
  const [adding, setAdding] = useState(false);
  const [armedKey, setArmedKey] = useState<string | null>(null);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [drop, setDrop] = useState<{ index: number; position: DropPosition } | null>(null);
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const [editor, setEditor] = useState<DescriptionEditor>(null);
  const addFieldRef = useRef<HTMLInputElement>(null);

  // Bring a row just added into view.
  useEffect(() => {
    if (!focusKey) return;
    document
      .querySelector<HTMLElement>(`tr[data-row-key="${focusKey}"]`)
      ?.scrollIntoView({ block: 'center', behavior: 'smooth' });
    setFocusKey(null);
  }, [focusKey, rows]);

  const openDescription = useCallback((key: string) => setEditor({ kind: 'row', key }), []);
  const editorRow = editor?.kind === 'row' ? rows.find((row) => row.key === editor.key) : undefined;

  const saveDescription = async (result: DescriptionEditorResult) => {
    if (!editor) return;
    const noteId = result.note ? { noteId: result.note.id } : {};
    if (editor.kind === 'new') {
      // Like Delphi, an empty note is not added.
      if (!result.rtf || !decodeRtf(result.rtf).trim()) return;
      setFocusKey(actions.insertNote(editor.index, editor.withAmount, { ...descriptionPatch(result.rtf), ...noteId }));
      return;
    }
    if (!editorRow) return;
    if (result.rtf !== null) actions.change(editorRow.key, { ...descriptionPatch(result.rtf), ...noteId });
    if (result.saveToProduct)
      await actions.saveProductDescription(editorRow.articleId, result.rtf ?? descriptionRtf(editorRow));
  };

  useEffect(() => {
    if (!armedKey) return;
    const disarm = () => setArmedKey(null);
    window.addEventListener('pointerup', disarm);
    return () => window.removeEventListener('pointerup', disarm);
  }, [armedKey]);

  const toggleExpand = useCallback((key: string) => {
    setExpanded((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const openMenu = useCallback((key: string, anchor: HTMLElement | { top: number; left: number }) => {
    setMenu(anchor instanceof HTMLElement ? { key, element: anchor } : { key, position: anchor });
  }, []);

  // Refs keep the drag handlers stable, so rows do not re-render while the pointer moves.
  const dragIndexRef = useRef<number | null>(null);
  const dropRef = useRef<{ index: number; position: DropPosition } | null>(null);

  const handleDragStart = useCallback((index: number, event: React.DragEvent) => {
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
    dragIndexRef.current = index;
    setDragIndex(index);
  }, []);

  const handleDragOver = useCallback((index: number, event: React.DragEvent<HTMLTableRowElement>) => {
    if (dragIndexRef.current === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    const rect = event.currentTarget.getBoundingClientRect();
    const position: DropPosition = event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    const current = dropRef.current;
    if (current?.index === index && current.position === position) return;
    dropRef.current = { index, position };
    setDrop(dropRef.current);
  }, []);

  const resetDrag = useCallback(() => {
    dragIndexRef.current = null;
    dropRef.current = null;
    setDragIndex(null);
    setDrop(null);
    setArmedKey(null);
  }, []);

  const move = actions.move;
  const handleDrop = useCallback(
    (index: number, event: React.DragEvent) => {
      event.preventDefault();
      const from = dragIndexRef.current;
      const target = dropRef.current;
      if (from !== null && target) {
        let to = target.position === 'before' ? index : index + 1;
        if (from < to) to -= 1;
        if (to !== from) move(from, to);
      }
      resetDrag();
    },
    [move, resetDrag],
  );

  const menuRowIndex = menu ? rows.findIndex((row) => row.key === menu.key) : -1;
  const menuRow = menuRowIndex >= 0 ? rows[menuRowIndex] : null;
  const closeMenu = () => setMenu(null);
  const runAndClose = (action: () => void) => () => {
    closeMenu();
    action();
  };

  const pickProduct = async (product: Product) => {
    if (!picker) return;
    setPickerBusy(true);
    try {
      const done =
        picker.kind === 'insert'
          ? await actions.insertProduct(picker.index, product)
          : await actions.replaceProduct(picker.key, product);
      if (done) setPicker(null);
    } finally {
      setPickerBusy(false);
    }
  };

  const addProduct = async (product: Product) => {
    setAdding(true);
    try {
      await actions.insertProduct(rows.length, product);
    } finally {
      setAdding(false);
      addFieldRef.current?.focus();
    }
  };

  const amountRows = rows.filter((row) => row.type !== QuoteItemType.Note);
  const mountedCount = amountRows.filter((row) => row.mounted).length;
  const allMounted = amountRows.length > 0 && mountedCount === amountRows.length;

  return (
    <Box>
      <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
        <Table size="small" sx={{ minWidth: 1080 }}>
          <TableHead>
            <TableRow>
              <TableCell sx={{ ...headCell, px: 0, width: 28 }} />
              <TableCell sx={headCell} align="right">
                #
              </TableCell>
              <TableCell sx={headCell}>Articolo</TableCell>
              <TableCell sx={headCell}>Descrizione</TableCell>
              <TableCell sx={headCell} align="right">
                Q.tà
              </TableCell>
              <TableCell sx={headCell} align="right">
                Prezzo €
              </TableCell>
              <TableCell sx={headCell} align="right">
                Costo €
              </TableCell>
              <TableCell sx={headCell} align="right">
                <Tooltip title="Sconto di riga, su materiale e manodopera">
                  <span>Sc. %</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={headCell} align="right">
                <Tooltip title="Tempo di posa per unità, in minuti">
                  <span>Posa min</span>
                </Tooltip>
              </TableCell>
              <TableCell sx={{ ...headCell, px: 0 }} align="center">
                <Tooltip
                  title={
                    allMounted
                      ? 'Togli la manodopera da tutte le righe'
                      : 'Metti la manodopera su tutte le righe (anche quelle nuove)'
                  }
                >
                  <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                    <Typography variant="caption" sx={{ fontWeight: 600, lineHeight: 1 }}>
                      Manod.
                    </Typography>
                    <Checkbox
                      size="small"
                      sx={{ p: 0.25 }}
                      checked={allMounted}
                      indeterminate={mountedCount > 0 && !allMounted}
                      disabled={readOnly || amountRows.length === 0}
                      onChange={(event) => actions.setAllMounted(event.target.checked)}
                      slotProps={{ input: { 'aria-label': 'Manodopera su tutte le righe' } }}
                    />
                  </Box>
                </Tooltip>
              </TableCell>
              <TableCell sx={headCell} align="right">
                Totale
              </TableCell>
              <TableCell sx={headCell} />
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={LOT_TABLE_COLUMNS} sx={{ py: 5, textAlign: 'center' }}>
                  <Typography color="text.secondary">
                    Il lotto è vuoto. Cerca un articolo qui sotto oppure aggiungi una nota.
                  </Typography>
                </TableCell>
              </TableRow>
            ) : (
              rows.map((row, index) => (
                <LotRowItem
                  key={row.key}
                  row={row}
                  index={index}
                  info={row.type === QuoteItemType.Product ? infos.get(row.articleId) : undefined}
                  readOnly={readOnly}
                  expanded={expanded.has(row.key)}
                  dragging={dragIndex === index}
                  dragArmed={armedKey === row.key}
                  dropPosition={drop?.index === index && dragIndex !== null ? drop.position : null}
                  onChange={actions.change}
                  onToggleExpand={toggleExpand}
                  onEditDescription={openDescription}
                  onOpenMenu={openMenu}
                  onHandlePointerDown={setArmedKey}
                  onDragStart={handleDragStart}
                  onDragOver={handleDragOver}
                  onDrop={handleDrop}
                  onDragEnd={resetDrag}
                />
              ))
            )}
          </TableBody>
        </Table>
      </TableContainer>

      {readOnly ? null : (
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          spacing={1}
          sx={{ mt: 1.5, alignItems: { xs: 'stretch', md: 'center' } }}
        >
          <ProductSearchField
            ref={addFieldRef}
            label="Aggiungi articolo in fondo (codice, descrizione, cod. fornitore)"
            onSelect={addProduct}
            busy={adding}
          />
          <Stack direction="row" spacing={1} sx={{ flexWrap: 'wrap', rowGap: 1 }}>
            <Button startIcon={<AddBox />} onClick={() => setQuickProductIndex(rows.length)}>
              Articolo veloce
            </Button>
            <Button
              startIcon={<NoteAdd />}
              onClick={() => setEditor({ kind: 'new', index: rows.length, withAmount: false })}
            >
              Nota
            </Button>
            <Button
              startIcon={<PostAdd />}
              onClick={() => setEditor({ kind: 'new', index: rows.length, withAmount: true })}
            >
              Nota con importo
            </Button>
            <Button startIcon={<LibraryBooks />} onClick={() => setNotePickerIndex(rows.length)}>
              Testo predefinito
            </Button>
          </Stack>
        </Stack>
      )}

      <Menu
        open={!!menu && !!menuRow}
        onClose={closeMenu}
        anchorEl={menu?.element}
        anchorReference={menu?.position ? 'anchorPosition' : 'anchorEl'}
        anchorPosition={menu?.position}
        slotProps={{ list: { dense: true } }}
      >
        {menuRow ? (
          [
            <MenuItem key="edit-description" onClick={runAndClose(() => openDescription(menuRow.key))}>
              <ListItemIcon>
                <EditNote fontSize="small" />
              </ListItemIcon>
              <ListItemText primary="Modifica descrizione" secondary="Anche con doppio clic sul testo" />
            </MenuItem>,
            <Divider key="divider-0" />,
            <MenuItem
              key="insert-above"
              onClick={runAndClose(() => setPicker({ kind: 'insert', index: menuRowIndex }))}
            >
              <ListItemIcon>
                <VerticalAlignTop fontSize="small" />
              </ListItemIcon>
              <ListItemText>Inserisci articolo sopra</ListItemText>
            </MenuItem>,
            <MenuItem
              key="insert-below"
              onClick={runAndClose(() => setPicker({ kind: 'insert', index: menuRowIndex + 1 }))}
            >
              <ListItemIcon>
                <VerticalAlignBottom fontSize="small" />
              </ListItemIcon>
              <ListItemText>Inserisci articolo sotto</ListItemText>
            </MenuItem>,
            <MenuItem key="quick-below" onClick={runAndClose(() => setQuickProductIndex(menuRowIndex + 1))}>
              <ListItemIcon>
                <AddBox fontSize="small" />
              </ListItemIcon>
              <ListItemText>Crea articolo veloce sotto</ListItemText>
            </MenuItem>,
            <MenuItem
              key="note-below"
              onClick={runAndClose(() => setEditor({ kind: 'new', index: menuRowIndex + 1, withAmount: false }))}
            >
              <ListItemIcon>
                <NoteAdd fontSize="small" />
              </ListItemIcon>
              <ListItemText>Inserisci nota sotto</ListItemText>
            </MenuItem>,
            <MenuItem
              key="amount-note-below"
              onClick={runAndClose(() => setEditor({ kind: 'new', index: menuRowIndex + 1, withAmount: true }))}
            >
              <ListItemIcon>
                <PostAdd fontSize="small" />
              </ListItemIcon>
              <ListItemText>Inserisci nota con importo sotto</ListItemText>
            </MenuItem>,
            <MenuItem key="standard-note-below" onClick={runAndClose(() => setNotePickerIndex(menuRowIndex + 1))}>
              <ListItemIcon>
                <LibraryBooks fontSize="small" />
              </ListItemIcon>
              <ListItemText>Inserisci testo predefinito sotto</ListItemText>
            </MenuItem>,
            <Divider key="divider-1" />,
            menuRow.type !== QuoteItemType.Note ? (
              <MenuItem key="replace" onClick={runAndClose(() => setPicker({ kind: 'replace', key: menuRow.key }))}>
                <ListItemIcon>
                  <FindReplace fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary={menuRow.type === QuoteItemType.Product ? 'Sostituisci articolo' : 'Trasforma in articolo'}
                  secondary="Quantità, sconti e manodopera restano"
                />
              </MenuItem>
            ) : null,
            menuRow.type === QuoteItemType.Product ? (
              <MenuItem key="reload" onClick={runAndClose(() => actions.reloadPrice(menuRow.key))}>
                <ListItemIcon>
                  <PriceChange fontSize="small" />
                </ListItemIcon>
                <ListItemText
                  primary="Ricarica costo e prezzo"
                  secondary="Dai listini attuali, col tipo prezzo del lotto"
                />
              </MenuItem>
            ) : null,
            <MenuItem key="duplicate" onClick={runAndClose(() => actions.duplicate(menuRow.key))}>
              <ListItemIcon>
                <ContentCopy fontSize="small" />
              </ListItemIcon>
              <ListItemText>Duplica riga</ListItemText>
            </MenuItem>,
            <MenuItem
              key="checked"
              onClick={runAndClose(() => actions.change(menuRow.key, { checked: !menuRow.checked }))}
            >
              <ListItemIcon>
                {menuRow.checked ? <RadioButtonUnchecked fontSize="small" /> : <CheckCircleOutlined fontSize="small" />}
              </ListItemIcon>
              <ListItemText>{menuRow.checked ? 'Segna da controllare' : 'Segna come controllata'}</ListItemText>
            </MenuItem>,
            menuRow.type === QuoteItemType.Product ? (
              <MenuItem
                key="open"
                component="a"
                href={buildProductDetailLink(menuRow.articleId)}
                target="_blank"
                rel="noopener"
                onClick={closeMenu}
              >
                <ListItemIcon>
                  <OpenInNew fontSize="small" />
                </ListItemIcon>
                <ListItemText>Apri scheda articolo</ListItemText>
              </MenuItem>
            ) : null,
            <Divider key="divider-2" />,
            <MenuItem
              key="up"
              disabled={menuRowIndex === 0}
              onClick={runAndClose(() => actions.move(menuRowIndex, menuRowIndex - 1))}
            >
              <ListItemIcon>
                <ArrowUpward fontSize="small" />
              </ListItemIcon>
              <ListItemText>Sposta su</ListItemText>
            </MenuItem>,
            <MenuItem
              key="down"
              disabled={menuRowIndex === rows.length - 1}
              onClick={runAndClose(() => actions.move(menuRowIndex, menuRowIndex + 1))}
            >
              <ListItemIcon>
                <ArrowDownward fontSize="small" />
              </ListItemIcon>
              <ListItemText>Sposta giù</ListItemText>
            </MenuItem>,
            <MenuItem
              key="top"
              disabled={menuRowIndex === 0}
              onClick={runAndClose(() => actions.move(menuRowIndex, 0))}
            >
              <ListItemIcon>
                <VerticalAlignTop fontSize="small" />
              </ListItemIcon>
              <ListItemText>Sposta in cima</ListItemText>
            </MenuItem>,
            <MenuItem
              key="bottom"
              disabled={menuRowIndex === rows.length - 1}
              onClick={runAndClose(() => actions.move(menuRowIndex, rows.length - 1))}
            >
              <ListItemIcon>
                <VerticalAlignBottom fontSize="small" />
              </ListItemIcon>
              <ListItemText>Sposta in fondo</ListItemText>
            </MenuItem>,
            <Divider key="divider-3" />,
            <MenuItem
              key="delete"
              onClick={runAndClose(() => actions.remove(menuRow.key))}
              sx={{ color: 'error.main' }}
            >
              <ListItemIcon>
                <DeleteOutlined fontSize="small" color="error" />
              </ListItemIcon>
              <ListItemText>Elimina riga</ListItemText>
            </MenuItem>,
          ]
        ) : (
          <MenuItem disabled>—</MenuItem>
        )}
      </Menu>

      <ProductPickerDialog
        open={!!picker}
        busy={pickerBusy}
        title={
          picker?.kind === 'replace'
            ? 'Sostituisci articolo'
            : picker
              ? `Inserisci articolo in posizione ${picker.index + 1}`
              : ''
        }
        helperText={
          picker?.kind === 'replace'
            ? 'Codice, descrizione, costo, prezzo e tempo di posa vengono presi dal nuovo articolo.'
            : undefined
        }
        onSelect={(product) => void pickProduct(product)}
        onClose={() => setPicker(null)}
      />
      {quickProductIndex !== null ? (
        <QuickProductDialog
          onCreated={(product) => actions.insertProduct(quickProductIndex, product)}
          onClose={() => setQuickProductIndex(null)}
        />
      ) : null}
      {editor && (editor.kind === 'new' || editorRow) ? (
        <DescriptionEditorDialog
          title={
            editor.kind === 'new'
              ? editor.withAmount
                ? 'Nuova nota con importo'
                : 'Nuova nota'
              : `Descrizione riga ${rows.findIndex((row) => row.key === editor.key) + 1}${
                  editorRow?.type === QuoteItemType.Product ? ` · ${editorRow.articleId}` : ''
                }`
          }
          initialHtml={editorRow ? descriptionHtml(editorRow) : ''}
          productCode={editorRow?.type === QuoteItemType.Product ? editorRow.articleId : undefined}
          allowStandardText={editorRow?.type !== QuoteItemType.Product}
          confirmLabel={editor.kind === 'new' ? 'Inserisci nota' : 'Applica'}
          onSave={saveDescription}
          onClose={() => setEditor(null)}
        />
      ) : null}
      <NotePickerDialog
        open={notePickerIndex !== null}
        onSelect={(note) => {
          if (notePickerIndex === null) return;
          setFocusKey(actions.insertStandardNote(notePickerIndex, note));
          setNotePickerIndex(null);
        }}
        onClose={() => setNotePickerIndex(null)}
      />
    </Box>
  );
};

export default LotRowsTable;
