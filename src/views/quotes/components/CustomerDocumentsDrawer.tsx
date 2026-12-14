import { useMemo, useState } from 'react';
import { Close, Search } from '@mui/icons-material';
import {
  Alert,
  Box,
  Chip,
  CircularProgress,
  Drawer,
  IconButton,
  InputAdornment,
  List,
  ListItem,
  ListItemButton,
  ListItemText,
  TextField,
  Typography,
} from '@mui/material';
import { useCustomerDocuments } from '~/proxies/aries-proxy/quotes';
import { RouteConfig } from '~/routes/routeConfig';
import { CustomerDocument, CustomerDocumentKind } from '~/types/aries-proxy/quotes';
import { formatQuoteDate } from './quoteFormat';

interface Props {
  open: boolean;
  customerId: number;
  onClose: () => void;
}

const PAGE_SIZE = 200;

const KINDS: { kind: CustomerDocumentKind; label: string; plural: string }[] = [
  { kind: 'quote', label: 'Preventivo', plural: 'Preventivi' },
  { kind: 'report', label: 'Rapporto', plural: 'Rapporti' },
  { kind: 'ticket', label: 'Ticket', plural: 'Ticket' },
  { kind: 'ddt', label: 'DDT', plural: 'DDT' },
  { kind: 'invoice', label: 'Fattura', plural: 'Fatture' },
  { kind: 'job', label: 'Commessa', plural: 'Commesse' },
  { kind: 'contract', label: 'Contratto', plural: 'Contratti' },
];

/** Page of the document; jobs and contracts have none on the web. */
const linkOf = (document: CustomerDocument) => {
  const id = String(document.id);
  const year = String(document.year ?? '');
  switch (document.kind) {
    case 'quote':
      return RouteConfig.QuoteRevisionEdit.buildLink({ year, quoteId: id, revisionId: document.number || '0' });
    case 'report':
      return RouteConfig.ReportEdit.buildLink({ year, reportId: id });
    case 'ddt':
      return RouteConfig.DdtDetail.buildLink({ year, ddtId: id });
    case 'invoice':
      return RouteConfig.InvoiceDetail.buildLink({ year, invoiceId: id });
    case 'ticket':
      return RouteConfig.TicketDetail.buildLink({ ticketId: id });
    default:
      return null;
  }
};

const titleOf = (document: CustomerDocument) => {
  const label = KINDS.find((item) => item.kind === document.kind)?.label ?? document.kind;
  const number = document.kind === 'ticket' ? document.number || document.id : document.id;
  const suffix = document.kind === 'quote' ? ` rev. ${document.number || 0}` : '';
  return `${label} ${number}${document.year ? `/${document.year}` : ''}${suffix}`;
};

/**
 * Documents of the customer, newest first (the bottom panel of the Delphi lot editor). They open in a new tab, so the
 * quote being edited stays where it is.
 */
const CustomerDocumentsDrawer: React.FC<Props> = ({ open, customerId, onClose }) => {
  const documentsQuery = useCustomerDocuments(customerId, open);
  const [kind, setKind] = useState<CustomerDocumentKind | null>(null);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE_SIZE);

  const documents = useMemo(() => documentsQuery.data ?? [], [documentsQuery.data]);
  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    return documents.filter(
      (item) =>
        (!kind || item.kind === kind) &&
        (!term || `${titleOf(item)} ${item.title} ${item.detail}`.toLowerCase().includes(term)),
    );
  }, [documents, kind, search]);

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={onClose}
      slotProps={{ paper: { sx: { width: { xs: '100%', sm: 460 } } } }}
    >
      <Box sx={{ display: 'flex', alignItems: 'center', p: 2, pb: 1 }}>
        <Typography variant="h6" sx={{ flex: 1 }}>
          Documenti del cliente
        </Typography>
        <IconButton aria-label="Chiudi" onClick={onClose}>
          <Close />
        </IconButton>
      </Box>
      <Box sx={{ px: 2, pb: 1 }}>
        <TextField
          fullWidth
          size="small"
          placeholder="Cerca per numero, oggetto, impianto"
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
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75, mt: 1 }}>
          {KINDS.map((item) => {
            const count = documents.filter((document) => document.kind === item.kind).length;
            if (!count) return null;
            const active = kind === item.kind;
            return (
              <Chip
                key={item.kind}
                size="small"
                label={`${item.plural} ${count}`}
                color={active ? 'primary' : 'default'}
                variant={active ? 'filled' : 'outlined'}
                onClick={() => setKind(active ? null : item.kind)}
              />
            );
          })}
        </Box>
      </Box>
      {documentsQuery.isLoading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress size={28} />
        </Box>
      ) : documentsQuery.isError ? (
        <Alert severity="error" sx={{ m: 2 }}>
          Non è stato possibile caricare i documenti del cliente.
        </Alert>
      ) : visible.length === 0 ? (
        <Typography color="text.secondary" sx={{ p: 2 }}>
          {documents.length ? 'Nessun documento trovato.' : 'Il cliente non ha documenti.'}
        </Typography>
      ) : (
        <List dense sx={{ overflowY: 'auto', flex: 1 }}>
          {visible.slice(0, limit).map((document) => {
            const link = linkOf(document);
            const key = `${document.kind}-${document.year ?? ''}-${document.id}`;
            const text = (
              <ListItemText
                primary={
                  <Box component="span" sx={{ display: 'flex', justifyContent: 'space-between', gap: 1 }}>
                    <span>{titleOf(document)}</span>
                    <Typography component="span" variant="caption" color="text.secondary">
                      {formatQuoteDate(document.date)}
                    </Typography>
                  </Box>
                }
                secondary={[document.title, document.detail].filter(Boolean).join(' · ') || undefined}
              />
            );
            return link ? (
              <ListItemButton key={key} component="a" href={link} target="_blank" rel="noopener">
                {text}
              </ListItemButton>
            ) : (
              <ListItem key={key}>{text}</ListItem>
            );
          })}
          {visible.length > limit ? (
            <ListItemButton onClick={() => setLimit((current) => current + PAGE_SIZE)}>
              <ListItemText primary={`Mostra altri (${visible.length - limit})`} />
            </ListItemButton>
          ) : null}
        </List>
      )}
    </Drawer>
  );
};

export default CustomerDocumentsDrawer;
