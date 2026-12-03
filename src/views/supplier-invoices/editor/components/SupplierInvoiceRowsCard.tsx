import { MouseEvent, useMemo, useState } from 'react';
import {
  Add,
  ArrowDownward,
  ArrowUpward,
  Delete,
  FileDownload,
  LinkOff,
  MoreVert,
  NoteAdd,
  PostAdd,
} from '@mui/icons-material';
import {
  Autocomplete,
  Button,
  Card,
  CardContent,
  CardHeader,
  Chip,
  IconButton,
  Menu,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { Controller, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import { useDebounce } from 'use-debounce';
import ConfirmationModal from '~/components/Modals/ConfirmationModal';
import useSnackbar from '~/hooks/useSnackbar';
import { useModal } from '~/modals/Modal';
import {
  getSupplierInvoiceProductDefaults,
  importSupplierInvoiceDocument,
} from '~/proxies/aries-proxy/api/supplier-invoices';
import { useMeasurementUnits, useProductsAutocomplete } from '~/proxies/aries-proxy/products';
import { useSupplierInvoiceLookups } from '~/proxies/aries-proxy/supplier-invoices';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { Product } from '~/types/aries-proxy/products';
import {
  SUPPLIER_INVOICE_ROW_TYPE_DDT,
  SUPPLIER_INVOICE_ROW_TYPE_NOTE_WITH_AMOUNT,
  SUPPLIER_INVOICE_ROW_TYPE_PRODUCT,
  SupplierInvoiceDocument,
} from '~/types/aries-proxy/supplier-invoices';
import { AriesModule } from '~/types/aries-proxy/users';
import { getApiErrorMessage } from '~/utils/api-error-utils';
import { formatMoney, newMoney } from '~/utils/money';
import {
  addDocument,
  isTextRow,
  newRow,
  noteRow,
  noteWithAmountRow,
  parseDecimal,
  removeDocument,
  rowTotal,
  SupplierInvoiceFormValues,
  SupplierInvoiceRowValues,
} from '../supplierInvoiceFormValues';
import QuickProductModal from './QuickProductModal';
import SupplierInvoiceImportDialog from './SupplierInvoiceImportDialog';

const toEuro = (amount: number) => formatMoney(newMoney(amount, 'EUR'));
const decimalInput = { htmlInput: { inputMode: 'decimal' as const, style: { textAlign: 'right' as const } } };

const ROW_TYPE_LABELS: Record<string, string> = { N: 'Nota', '?': 'Rif. DDT', '+': 'Da DDT' };

/** Body of the invoice (GridInvoiceBody): products, notes, notes with amount and rows of the DDTs. */
const SupplierInvoiceRowsCard = () => {
  const { control, getValues, setValue } = useFormContext<SupplierInvoiceFormValues>();
  const modal = useModal();
  const snackbar = useSnackbar();
  const { permission: productPermission } = useModulePermission(AriesModule.Products);
  const { fields, append, remove, move } = useFieldArray({ control, name: 'rows', keyName: 'fieldKey' });
  const rows = useWatch({ control, name: 'rows' });
  const documents = useWatch({ control, name: 'documents' });
  const supplier = useWatch({ control, name: 'supplier' });
  const btiVat = useWatch({ control, name: 'btiVat' });
  const { data: lookups } = useSupplierInvoiceLookups();
  const { data: unitData } = useMeasurementUnits();
  const [searchText, setSearchText] = useState('');
  const [search] = useDebounce(searchText, 300);
  const productsQuery = useProductsAutocomplete(search);
  const [busy, setBusy] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [rowMenu, setRowMenu] = useState<{ anchor: HTMLElement; index: number } | null>(null);
  /** Row waiting for a product of the search ("Sostituisci articolo"). */
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);

  const invoiceRate = useMemo(() => {
    const vat = lookups?.vatTypes.find((item) => item.id === btiVat);
    return vat ? Math.round(vat.rate) : '';
  }, [lookups, btiVat]);
  const rates = useMemo(
    () => [...new Set((lookups?.vatTypes ?? []).map((vat) => Math.round(vat.rate)))].sort((a, b) => a - b),
    [lookups],
  );
  const units = unitData?.measurementUnits ?? [];

  const updateRow = (index: number, values: Partial<SupplierInvoiceRowValues>) => {
    const row = getValues(`rows.${index}`);
    setValue(`rows.${index}`, { ...row, ...values }, { shouldDirty: true });
  };

  const addProduct = async (product: Product | null) => {
    if (!product) return;
    setBusy(true);
    try {
      const defaults = (await getSupplierInvoiceProductDefaults(product.productCode, getValues('supplier')?.id)).data;
      if (replaceIndex !== null) {
        // The text and the prices are the ones of the supplier: only the product changes.
        const row = getValues(`rows.${replaceIndex}`);
        updateRow(replaceIndex, {
          productCode: defaults.productCode,
          supplierCode: row.supplierCode || (defaults.supplierCode ?? ''),
          unitOfMeasure: row.unitOfMeasure || (defaults.unitOfMeasure ?? ''),
          type: row.type === SUPPLIER_INVOICE_ROW_TYPE_DDT ? row.type : SUPPLIER_INVOICE_ROW_TYPE_PRODUCT,
        });
        setReplaceIndex(null);
      } else
        append(
          newRow({
            type: SUPPLIER_INVOICE_ROW_TYPE_PRODUCT,
            productCode: defaults.productCode,
            text: defaults.description ?? '',
            supplierCode: defaults.supplierCode ?? '',
            quantity: '1',
            unitOfMeasure: defaults.unitOfMeasure ?? '',
            unitPrice: String(defaults.unitPrice),
            discount: String(defaults.discount),
            vatRate: invoiceRate,
          }),
        );
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, "Non è stato possibile aggiungere l'articolo."));
    } finally {
      setBusy(false);
      setSearchText('');
    }
  };

  const createProduct = async (index: number) => {
    const row = getValues(`rows.${index}`);
    const price = parseDecimal(row.unitPrice);
    const answer = await modal.showModal({
      component: QuickProductModal,
      props: {
        description: row.text,
        supplierProductCode: row.supplierCode,
        supplierId: getValues('supplier')?.id ?? null,
        cost: price === null ? null : (price * (100 - (parseDecimal(row.discount) ?? 0))) / 100,
      },
    });
    if (answer.action === 'CREATED')
      updateRow(index, {
        productCode: answer.productCode,
        type: row.type === SUPPLIER_INVOICE_ROW_TYPE_DDT ? row.type : SUPPLIER_INVOICE_ROW_TYPE_PRODUCT,
      });
  };

  const setDocumentValues = (next: ReturnType<typeof addDocument>) => {
    setValue('rows', next.rows, { shouldDirty: true });
    setValue('documents', next.documents, { shouldDirty: true });
    setValue('documentsToAdd', next.documentsToAdd, { shouldDirty: true });
    setValue('documentsToRemove', next.documentsToRemove, { shouldDirty: true });
  };

  const importDocument = async (document: SupplierInvoiceDocument, onlyReference: boolean) => {
    setBusy(true);
    try {
      const result = (
        await importSupplierInvoiceDocument({
          type: document.type,
          id: document.id,
          year: document.year,
          onlyReference,
          vatRate: invoiceRate === '' ? null : invoiceRate,
        })
      ).data;
      setDocumentValues(addDocument(getValues(), result.document, result.rows));
      setImportOpen(false);
      snackbar.success('DDT importato: salva la fattura per collegarlo.');
    } catch (error) {
      snackbar.error(getApiErrorMessage(error, 'Non è stato possibile importare il DDT.'));
    } finally {
      setBusy(false);
    }
  };

  const unlinkDocument = async (document: SupplierInvoiceDocument) => {
    const answer = await modal.showModal({
      component: ConfirmationModal,
      props: {
        title: 'Rimuovi DDT',
        text: `Rimuovere il DDT ${document.number ?? document.id}/${document.year} e le sue righe dalla fattura?`,
      },
    });
    if (answer.action === 'YES') setDocumentValues(removeDocument(getValues(), document));
  };

  const runMenu = (action: (index: number) => unknown) => () => {
    const index = rowMenu?.index;
    setRowMenu(null);
    if (index !== undefined) void action(index);
  };

  const menuRow = rowMenu ? rows[rowMenu.index] : undefined;

  const decimalCell = (index: number, name: 'quantity' | 'unitPrice' | 'discount') => (
    <TableCell>
      <Controller
        name={`rows.${index}.${name}`}
        control={control}
        render={({ field }) => <TextField {...field} size="small" fullWidth slotProps={decimalInput} />}
      />
    </TableCell>
  );

  return (
    <Card variant="outlined">
      <CardHeader title="Righe" slotProps={{ title: { variant: 'subtitle1' } }} />
      <CardContent sx={{ pt: 0 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1} sx={{ mb: 2, alignItems: { md: 'center' } }}>
          <Autocomplete<Product>
            value={null}
            inputValue={searchText}
            options={productsQuery.data ?? []}
            loading={productsQuery.isFetching || busy}
            filterOptions={(items) => items}
            getOptionKey={(option) => option.productCode}
            getOptionLabel={(option) => `${option.productCode} - ${option.description ?? ''}`}
            noOptionsText={search.trim().length < 2 ? 'Scrivi almeno 2 caratteri' : 'Nessun articolo'}
            onInputChange={(_, value, reason) => {
              if (reason === 'input') setSearchText(value);
            }}
            onChange={(_, value) => void addProduct(value)}
            sx={{ flexGrow: 1 }}
            renderInput={(params) => (
              <TextField
                {...params}
                size="small"
                label={
                  replaceIndex === null
                    ? 'Aggiungi articolo (codice, descrizione, cod. fornitore)'
                    : `Scegli l'articolo della riga ${replaceIndex + 1}`
                }
                focused={replaceIndex === null ? undefined : true}
              />
            )}
          />
          {replaceIndex !== null ? <Button onClick={() => setReplaceIndex(null)}>Annulla</Button> : null}
          <Button startIcon={<Add />} onClick={() => append(noteWithAmountRow(invoiceRate))}>
            Nota con importo
          </Button>
          <Button startIcon={<NoteAdd />} onClick={() => append(noteRow())}>
            Nota
          </Button>
          <Button
            startIcon={<FileDownload />}
            onClick={() => (supplier ? setImportOpen(true) : snackbar.error('Indicare prima il fornitore.'))}
          >
            Importa DDT
          </Button>
        </Stack>

        {documents.length ? (
          <Stack direction="row" useFlexGap sx={{ gap: 1, flexWrap: 'wrap', mb: 2 }}>
            {documents.map((document) => (
              <Chip
                key={`${document.type}-${document.year}-${document.id}`}
                variant="outlined"
                label={`${document.type === 'ddt' ? 'Nostro DDT' : 'DDT'} ${document.number ?? document.id}/${document.year}`}
                deleteIcon={<LinkOff />}
                onDelete={() => void unlinkDocument(document)}
              />
            ))}
          </Stack>
        ) : null}

        <TableContainer sx={{ border: 1, borderColor: 'divider', borderRadius: 1 }}>
          <Table size="small" sx={{ minWidth: 1150 }}>
            <TableHead>
              <TableRow>
                <TableCell sx={{ width: 120 }}>Codice</TableCell>
                <TableCell>Descrizione</TableCell>
                <TableCell sx={{ width: 140 }}>Cod. fornitore</TableCell>
                <TableCell sx={{ width: 90 }} align="right">
                  Q.tà
                </TableCell>
                <TableCell sx={{ width: 85 }}>U.M.</TableCell>
                <TableCell sx={{ width: 110 }} align="right">
                  Prezzo
                </TableCell>
                <TableCell sx={{ width: 85 }} align="right">
                  Sc. %
                </TableCell>
                <TableCell sx={{ width: 85 }}>IVA %</TableCell>
                <TableCell sx={{ width: 110 }} align="right">
                  Totale
                </TableCell>
                <TableCell sx={{ width: 150 }} />
              </TableRow>
            </TableHead>
            <TableBody>
              {fields.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={10}>
                    <Typography variant="body2" sx={{ color: 'text.secondary', py: 1 }}>
                      Nessuna riga: aggiungi un articolo o una nota, importa un DDT o la fattura elettronica.
                    </Typography>
                  </TableCell>
                </TableRow>
              ) : null}
              {fields.map((field, index) => {
                const row = rows[index] ?? field;
                const text = isTextRow(row);
                const typeLabel = ROW_TYPE_LABELS[row.type];
                const missingProduct =
                  !row.productCode && (row.type === SUPPLIER_INVOICE_ROW_TYPE_PRODUCT || row.type === '+');
                return (
                  <TableRow key={field.fieldKey} sx={text ? { bgcolor: 'grey.50' } : undefined}>
                    <TableCell>
                      <Stack spacing={0.5} sx={{ alignItems: 'flex-start' }}>
                        {row.productCode ? <Typography variant="body2">{row.productCode}</Typography> : null}
                        {typeLabel ? <Chip size="small" variant="outlined" label={typeLabel} /> : null}
                        {missingProduct ? (
                          <Chip
                            size="small"
                            color="warning"
                            variant="outlined"
                            label="Senza articolo"
                            onClick={() => setReplaceIndex(index)}
                          />
                        ) : null}
                        {row.anomalous ? <Chip size="small" color="error" label="Anomalo" /> : null}
                        {row.repair ? <Chip size="small" color="info" label="Riparazione" /> : null}
                      </Stack>
                    </TableCell>
                    <TableCell colSpan={text ? 8 : 1}>
                      <Controller
                        name={`rows.${index}.text`}
                        control={control}
                        render={({ field: input }) => (
                          <TextField
                            {...input}
                            size="small"
                            fullWidth
                            multiline
                            maxRows={8}
                            placeholder={text ? 'Testo della nota' : 'Descrizione'}
                            error={!input.value.trim()}
                          />
                        )}
                      />
                    </TableCell>
                    {text ? null : (
                      <>
                        <TableCell>
                          <Controller
                            name={`rows.${index}.supplierCode`}
                            control={control}
                            render={({ field: input }) => (
                              <TextField
                                {...input}
                                size="small"
                                fullWidth
                                slotProps={{ htmlInput: { maxLength: 45 } }}
                              />
                            )}
                          />
                        </TableCell>
                        {decimalCell(index, 'quantity')}
                        <TableCell>
                          <Controller
                            name={`rows.${index}.unitOfMeasure`}
                            control={control}
                            render={({ field: input }) => (
                              <TextField {...input} select size="small" fullWidth>
                                <MenuItem value="">-</MenuItem>
                                {input.value && !units.some((unit) => unit.id === input.value) ? (
                                  <MenuItem value={input.value}>{input.value}</MenuItem>
                                ) : null}
                                {units.map((unit) => (
                                  <MenuItem key={unit.id} value={unit.id}>
                                    {unit.id}
                                  </MenuItem>
                                ))}
                              </TextField>
                            )}
                          />
                        </TableCell>
                        {decimalCell(index, 'unitPrice')}
                        {decimalCell(index, 'discount')}
                        <TableCell>
                          <Controller
                            name={`rows.${index}.vatRate`}
                            control={control}
                            render={({ field: input }) => (
                              <TextField
                                {...input}
                                select
                                size="small"
                                fullWidth
                                onChange={(event) =>
                                  input.onChange(event.target.value === '' ? '' : Number(event.target.value))
                                }
                              >
                                <MenuItem value="">-</MenuItem>
                                {input.value !== '' && !rates.includes(input.value) ? (
                                  <MenuItem value={input.value}>{input.value}</MenuItem>
                                ) : null}
                                {rates.map((rate) => (
                                  <MenuItem key={rate} value={rate}>
                                    {rate}
                                  </MenuItem>
                                ))}
                              </TextField>
                            )}
                          />
                        </TableCell>
                        <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                          {toEuro(rowTotal(row))}
                        </TableCell>
                      </>
                    )}
                    <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                      <Tooltip title="Sposta su">
                        <span>
                          <IconButton size="small" disabled={index === 0} onClick={() => move(index, index - 1)}>
                            <ArrowUpward fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      <Tooltip title="Sposta giù">
                        <span>
                          <IconButton
                            size="small"
                            disabled={index === fields.length - 1}
                            onClick={() => move(index, index + 1)}
                          >
                            <ArrowDownward fontSize="small" />
                          </IconButton>
                        </span>
                      </Tooltip>
                      {text ? null : (
                        <IconButton
                          size="small"
                          aria-label="Altre azioni"
                          onClick={(event: MouseEvent<HTMLElement>) =>
                            setRowMenu({ anchor: event.currentTarget, index })
                          }
                        >
                          <MoreVert fontSize="small" />
                        </IconButton>
                      )}
                      <Tooltip title="Elimina riga">
                        <IconButton
                          size="small"
                          color="error"
                          onClick={() => {
                            setReplaceIndex(null);
                            remove(index);
                          }}
                        >
                          <Delete fontSize="small" />
                        </IconButton>
                      </Tooltip>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </TableContainer>

        <Menu anchorEl={rowMenu?.anchor} open={!!rowMenu} onClose={() => setRowMenu(null)}>
          <MenuItem onClick={runMenu((index) => setReplaceIndex(index))}>
            {menuRow?.productCode ? 'Sostituisci articolo' : 'Associa un articolo'}
          </MenuItem>
          {!menuRow?.productCode && productPermission?.canInsert ? (
            <MenuItem onClick={runMenu(createProduct)}>
              <PostAdd fontSize="small" sx={{ mr: 1 }} /> Crea articolo
            </MenuItem>
          ) : null}
          {menuRow?.productCode ? (
            <MenuItem
              onClick={runMenu((index) =>
                updateRow(index, {
                  productCode: '',
                  type:
                    menuRow.type === SUPPLIER_INVOICE_ROW_TYPE_DDT
                      ? menuRow.type
                      : SUPPLIER_INVOICE_ROW_TYPE_NOTE_WITH_AMOUNT,
                }),
              )}
            >
              Togli articolo (nota con importo)
            </MenuItem>
          ) : null}
          <MenuItem onClick={runMenu((index) => updateRow(index, { anomalous: !menuRow?.anomalous }))}>
            {menuRow?.anomalous ? 'Togli anomalo' : 'Segna anomalo'}
          </MenuItem>
          <MenuItem onClick={runMenu((index) => updateRow(index, { repair: !menuRow?.repair }))}>
            {menuRow?.repair ? 'Togli riparazione' : 'Segna riparazione'}
          </MenuItem>
        </Menu>

        {importOpen && supplier ? (
          <SupplierInvoiceImportDialog
            supplierId={supplier.id}
            excluded={documents}
            importing={busy}
            onImport={(document, onlyReference) => void importDocument(document, onlyReference)}
            onClose={() => setImportOpen(false)}
          />
        ) : null}
      </CardContent>
    </Card>
  );
};

export default SupplierInvoiceRowsCard;
