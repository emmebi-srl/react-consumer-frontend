# AGENTS.md

## Purpose

This repository is the Aries React frontend.
It is a Vite + React + TypeScript application with MUI, React Query, React Router, React Hook Form, Zod, and Axios-based API clients.

This file defines project-specific guardrails so changes stay consistent with the codebase.

## Project Shape

- `src/views`
  Route-level screens and page composition.

- `src/components`
  Reusable UI building blocks.

- `src/components/Modals`
  Shared modal components.

- `src/routes`
  Router setup, guards, and route definitions.

- `src/proxies/aries-proxy/api`
  Raw API calls.

- `src/proxies/aries-proxy`
  React Query hooks and higher-level client-facing wrappers.

- `src/types/aries-proxy`
  API-facing TypeScript models.

- `src/clients`
  Axios clients and request/response interception.

- `src/styles/theme`
  MUI theme, palette, and component overrides.

- `src/utils`
  Narrow helpers only. Keep them focused and reusable.

## Core Stack

- React 19
- TypeScript 5
- Vite 8
- MUI 7
- TanStack React Query 5
- React Router 7
- React Hook Form 7
- Zod 4
- Vitest

## Routing Rules

- Define routes through `src/routes/routeConfig.ts`.
- Prefer using `RouteConfig.<Route>.buildLink(...)` instead of hand-building paths.
- Keep route guards in `src/routes`, not inside views.
- Treat `views` as route-level entry points and keep most reusable UI in `components`.

## API And Data Rules

- Raw HTTP calls belong in `src/proxies/aries-proxy/api`.
- React Query hooks belong in `src/proxies/aries-proxy`.
- Shared response/request types belong in `src/types/aries-proxy`.
- Use the existing Axios clients in `src/clients`.
- Respect the request/response object mapping already handled by the clients.
- Do not invent local date/currency formatters inside views or modals when shared utilities already exist.
- For money formatting, reuse the helpers in `src/utils/money`.
- For backend date formatting/parsing, reuse the helpers in `src/utils/datetime-utils`.
- Aries backend `DateTime` values are serialized as Unix timestamps in seconds from `1970-01-01T00:00:00Z`, so frontend API-facing date fields should normally be typed as `number`, not `string`.
- Do not use `new Date(apiValue)` directly on Aries API date fields unless you have first verified that the specific endpoint returns an ISO string instead of the standard Unix-seconds contract.
- When converting an Aries API timestamp for rendering or sorting, prefer `getDateByUnixtimestamp({ unixTimestamp })` from `src/utils/datetime-utils` instead of `new Date(...)`.
- If a response model in `src/types/aries-proxy` represents a standard Aries API date, type it as `number`, not `number | string`.

Preferred flow:

1. Add/update TypeScript models in `src/types/aries-proxy`.
2. Add/update raw API call in `src/proxies/aries-proxy/api`.
3. Add/update React Query hook in `src/proxies/aries-proxy`.
4. Consume the hook from a view or component.

Avoid:

- calling Axios directly from views
- duplicating API paths in multiple files
- mixing response shaping into route components when it belongs in hooks/helpers
- assuming the backend will add a dedicated `latest` or `by-system/{id}` route when the existing searchable `GET` endpoint can already support filters and ordering
- adding one-off `formatCurrency`, `formatDate`, or `formatDateTime` helpers inside components when the repo already has shared utils for that concern

When a backend resource exposes both a legacy endpoint and a newer `/new` endpoint:

- prefer `/new` for React flows unless a screen explicitly needs the legacy mobile contract
- keep the response wrapper from the backend visible in `src/types/aries-proxy`
- flatten it in the proxy hook only if that makes component consumption simpler

## UI Rules

- Use MUI components and the shared theme before introducing custom styling patterns.
- Prefer existing layout primitives such as `PageContainer`, table components, filters, and shared labels.
- Reuse existing modal patterns from `src/components/Modals`.
- Keep route views focused on composition; extract repeatable sections into local `components` folders when they grow.

### Page Header And Back Navigation

Detail/create/edit pages reached from a list always use `DetailPageHeader` (`src/components/Layout/DetailPageHeader`). Don't build the header by hand with `BackButton` + `Typography`.

- Desktop: back arrow, `h4` title and badges on the left, page actions on the right.
- Mobile (< `sm`): first line "← Torna indietro" with the badges (status chips) next to it, then the title on its own lines (long names wrap, never truncated), then the actions.
- Status and similar chips go in `badges`, not in the title or in a separate row.

```tsx
<DetailPageHeader
  backTo={RouteConfig.CustomerList.buildLink()}
  title={customer.companyName}
  badges={<CustomerStatusChip statusId={customer.status} status={customer.customerStatus} />}
  actions={<Button>Estratto conto</Button>}
/>
```

### Mobile Layout

Below `md` the `Sidebar` is a temporary drawer opened from `MobileHeader`: a sticky top bar (`MOBILE_HEADER_HEIGHT`) with the menu button and the label of the active sidebar item (detail pages show their list, e.g. CLIENTI). `PrivateAreaLayout` stacks header and content in a column of `100dvh`. Pages must not add their own offset for a floating menu button.

### Mobile Lists (Tables As Cards)

**Always do this**: every new list/table must work on a phone in the same change that adds it. Below `sm`, `DataTable` turns each row into a card automatically, so you only have to build the table with the shared pieces and follow the column conventions below. No per-view mobile code.

How a list must be built:

- Use `DataTable`, `DataTableHead`, `DataTableBody`, `DataTableRow` (and `DataTableContainer`) from `src/components/Table`, also as the `TableVirtuoso` `components`. Don't use MUI `<Table>` directly for lists: it won't become cards. Pass `responsive={false}` to `DataTable` only for tables that must stay tables on mobile (e.g. a small numeric grid).
- Column headers through `DataTableHeading` (`headLabel`): their labels become the field labels of the card, and sortable columns become chips.
- Top of the page: a `<List>Tabs` component built on `ListTabs` (`src/components/Layout/ListTabs`), **no `h4` title** (the sidebar and the mobile header already name the section). Tabs on the left are quick filters, page actions ("Aggiorna", "Nuovo …") on the right; on mobile the buttons wrap below and many tabs scroll sideways.
  - Keep the tabs few: **don't make one tab per status**. When the entity has open/closed statuses, use "Tutti" + "Aperti" (`OPEN_TAB_KEY`). The filter state keeps an `open` flag; the request sends the open statuses as `statusIds` (`QUOTE_OPEN_STATUS_IDS`, `DDT_OPEN_STATUS_IDS`, `SUPPLIER_INVOICE_OPEN_STATUS_IDS` next to the types: change the definition there). Send the same request to list, metadata and totals (DDT: `toDdtSearchRequest`) so the counts agree. The "Stato" select stays in "Più filtri". Examples: `QuoteTabs`, `DdtTabs`.
  - Array query params go out as repeated keys (`statusIds=1&statusIds=2`, `paramsSerializer: { indexes: null }` on `ariesServicesClient`), the format the backend `[FromQuery]` binds. A new search filter with many values on the backend: add a `List<int> …Ids` to the request model the same way (backend `AGENTS.md`, "Multiple Statuses In Searches").
  - A specific status that people check on its own can get its own tab, filtered with `statusId`: email list (Tutte / Bozze / Fallite). `SupplierInvoiceTabs` is Tutte / Aperte, plus "Da importare" which is its own page (no "Prefatture": they exist only for customer invoices).
  - Other quick filters are fine too (`CampaignTabs`: Tutte / Attive / Non attive; reports: Rapporti / Mobile da gestire). With nothing to filter, a single "Tutti" tab (`CustomerTabs`, systems).
- Inside the table header (`fixedHeaderContent` → `<List>TableHeading` → `<List>Bar`): `CollapsibleFilters` with `InlineSearchFilter` + "Più filtri", then `Metadata` (results count). On mobile the filters have no side padding and "Più filtri" shows only its icon.
- `ListPageHeader` (title + buttons that wrap) is only for list-like sub-pages without tabs, e.g. the supplier invoice periodic configurations reached from the invoices.

How the card is built (`useResponsiveCardCells` reads header labels and cell text, `DataTable` styles it). Order and label the columns so the roles come out right:

- **ID**: the first column (or one labelled `ID`/`N.`/`Cod.`) with a number, optionally plus a year on a second line → small `#123` above the title.
- **Title**: the first column with text that is not only a status chip or a checkbox → card heading. Put the most meaningful column (name, customer, subject) right after the ID.
- **Date**: the first cell that contains only a date (`dd/MM/yyyy`, optional time) or sits in a `Data…`/`Scadenza…` column → pinned top-right. Render the date alone in its cell, with `getStringDateByUnixtimestamp`.
- **Menu**: a column with an empty or `Azioni` label containing only icon buttons → pinned top-right (e.g. the `MoreVert` row menu). With text buttons → full-width footer.
- **Select**: an unlabeled checkbox column → top-left.
- Every other cell is a field (label above value, two per row; text longer than ~24 chars takes the full width). Empty cells are hidden.

Don'ts:

- Don't put `margin` on rows or cells: Virtuoso measures rows with `offsetHeight`, margins break scrolling. The card spacing is inside the row.
- Don't set `overflow` on the table, and don't hide/collapse Virtuoso's filler rows (`<tr><td style="height">` with an empty cell): they hold the height of the unrendered rows; without them the list stops scrolling and `endReached` (infinite scroll) never fires.
- Don't rely on fixed widths (`width`, `minWidth`, `maxWidth: 0`) for mobile: they are ignored in card mode, which is fine; desktop keeps them.

Check it in the browser devtools at a phone width (< 600px): scroll to the end of the list (the next page must load), tap a row, open the row menu.

### Delphi Colors

Some data carries colors written by the Delphi desktop app, in Delphi `TColor` format: named constants (`clRed`, `clMoneyGreen`, ...), `$00BBGGRR` hex (BGR, not RGB) or a decimal integer. The backend returns them **raw**; the conversion happens **only here**:

- Convert with `normalizeToHexColor` from `src/utils/color-utils` (returns `#RRGGBB` or `null` for missing/OS-dependent system colors) and pick the text color with `getReadableTextColor`. Do not write another converter, and do not ask the backend to convert.
- For status chips use `src/components/DataDisplay/DelphiColorChip`, which falls back to a neutral outlined chip when the color can't be converted.
- Known sources: customer status (`stato_clienti.Id_stato`: the **status id itself is the color**, see `CustomerStatusChip`), product status (`productStatus.color` from the `status` include of `product/new`). Campaign and subscription colors use the same utils.

### Delphi RTF Text

Several long-text fields are stored as RTF by the Delphi app (quote bodies/items, product extended description and notes). The backend returns them raw.

- Decode/encode only with `decodeRtf` / `encodeRtfText` from `src/utils/rtf-utils`. Do not inline another RTF parser.
- The web edits them as plain text: re-encode and send the field **only when the user changed it** (dirty), because re-encoding drops the original Delphi formatting.

### API Errors

- Backend business validations (`AriesException`) arrive as HTTP 400 `{ message }`. Show them with `getApiErrorMessage(error, fallback)` from `src/utils/api-error-utils` instead of a generic error toast.

## Forms And Mutations

- Prefer React Hook Form for non-trivial forms.
- Prefer Zod for request validation/parsing when the form has real rules.
- Keep mutation logic close to the proxy hook layer, not inline in large UI components.
- For modal-based create/update flows, keep the modal UI small and move API wiring into hooks/helpers where possible.
- If a create modal is backed by an API that performs upsert-like behavior, never default identity fields in a way that can silently overwrite the latest record.
  Example: for "create next subscription" flows, derive the suggested year from the latest existing subscription instead of reusing the same year by default.
- Template initialization helpers should support partial form data.
  Do not require unrelated fields just to prefill months, prices, or flags from a previous record.
- When a modal merges campaign data with accepted-proposal data, treat the campaign as the primary business card.
  Show proposal-derived values and initialization actions only when the campaign status actually allows them.
  If proposal data belongs to a specific campaign mail, filter by that campaign mail id instead of loading unrelated proposal history for the same system.

## Naming And File Organization

- Keep file and component names in English.
- Use one main component per file where practical.
- Put route-specific helper components under the local `views/.../components` folder.
- Put generic reusable components under `src/components`.
- Keep types in `src/types`, not mixed into view files unless they are strictly local.
- Prefer English API-facing field names in `src/types/aries-proxy`, even when on-screen labels remain Italian.
  Example: use `reportGroupCount`, `invoiceCount`, and `jobCount`.

## Existing Patterns To Preserve

- `~` path alias points to `src`
- table/list views often use `react-virtuoso`
- filters are usually split into small reusable components
- route-level list screens commonly use a `View + local components + local state` structure
- token refresh is handled by the Axios/auth client layer

## Validation

Use these commands for verification:

```powershell
npm run typelint
npm run lint
npm run test
npm run build
```

Prefer the smallest useful validation set for the files you changed, but do not skip `typelint` when touching TypeScript-heavy flows.

## What To Avoid

- Do not introduce a second API access pattern when `clients` + `proxies` already cover it.
- Do not hardcode routes when `RouteConfig` already models them.
- Do not move shared UI concerns into route files if they are reusable.
- Do not create frontend-only data shapes when the existing `types/aries-proxy` model can be extended cleanly.
- Do not bypass the shared Axios clients for authenticated requests.
- Do not add new styling systems or one-off UI conventions unless the repo clearly needs them.

## Notes For Customer Search/Detail Work

- The customer list (`src/views/customers/list`) now uses server-side search/pagination via `GET customer/search` (`useCustomersSearch`, `useInfiniteQuery`), mirroring the quotes list pattern in `src/views/quotes/list`. Do not reintroduce client-side `.filter()` over a fully-fetched customer array.
- List rows have no "Dettaglio" button: `CustomerTableRow` navigates on click, and opens a new tab on Cmd/Ctrl+click or middle-click (a `<tr>` can't be an `<a>`). The company name is also a real `RouterLink` (with `stopPropagation`) so right-click → "open in new tab" works. Reuse this pattern for other lists that should behave like links.
- The status chip reads the backend-included `customerStatus` (`includes=status`, JSON `customer_status`) — `CustomerStatusChip` is purely presentational and no longer fetches the status list itself. Pass `status` from the include; `statusId` is only a fallback label. The chip color is the status id converted as a Delphi color (see "Delphi Colors" above), not a keyword match on the name.
- Customer create (`RouteConfig.CustomerNew`, `customers/new`, `src/views/customers/new/CustomerNewView.tsx`) and edit (`CustomerDetailView`) share the same form: `src/views/customers/form/CustomerFormFields.tsx` (`mode: 'create' | 'edit'`), `customerFormValues.ts` and the shared `src/components/Layout/FormSaveBar.tsx`. Change fields there, not in the views. In `create` mode Comune/Frazione of the main destination are editable (comune autocomplete is required), the read-only commercial ids and the contacts/destinations tables are hidden, and the dirty highlight is off. After `POST customer` the view navigates to the detail with `replace: true`. Status `ATTIVO` and customer type 1 are preselected, as the Delphi client does.
- `customer/status` and `customer/type` are two distinct lookup endpoints (`useCustomerStatuses`, `useCustomerTypes`) backing the two list filters. **`statusId` is a string** (backend `Stato_cliente` is a short varchar code, not numeric), while `customerTypeId` is numeric. Don't assume both are numbers.
- `GET customer` (no params, full unfiltered list) and `GET customer/mobile-sync` still exist unchanged for backward compatibility (Android + any other legacy consumer). Do not repurpose them for the searchable list; use `customer/search` instead.
- `RouteConfig.CustomerDetail` (`customers/:customerId`) is wired to `src/views/customers/detail/CustomerDetailView.tsx`. It's a single React Hook Form (`useForm` with `values: defaultValues, resetOptions: { keepDirtyValues: true }`) covering the customer's core fields, main contact, and main destination, with a sticky bottom save bar (shown only when `isDirty`) and changed fields highlighted via `formState.dirtyFields` (light-yellow `#fff9c4` background). On submit it fires up to 3 independent PATCH mutations (`useUpdateCustomer`, `useUpdateCustomerMainContact`, `useUpdateCustomerMainDestination`), each only if its own section has dirty fields.
- On the **edit** modals/forms, Comune, Frazione, Figura, and CAP are still read-only (disabled `TextField`s) — those are FK ids the backend only resolves to display strings on read, and `CustomerDestinationUpdateModel`/`CustomerContactUpdateModel` still don't accept them. They're only settable once, at **creation** time (see below). Don't make them editable on existing rows without backend support for that first, or a save would corrupt the underlying id.
- Every row in the destinations/contacts tables (including the main one) now has an `EditIcon` `IconButton` opening `CustomerDestinationEditModal`/`CustomerContactEditModal` (`src/views/customers/components`, via `useModal().showModal`), backed by `useUpdateCustomerDestination`/`useUpdateCustomerContact`. The main row additionally keeps its "Principale" chip and is still also editable inline through the top sticky-save form (two edit paths for the same row, by design, per explicit request) — don't remove either without checking first.
- Non-main rows additionally get a `MoreVertIcon` menu with a single "Elimina" item, which opens `ConfirmationModal` (`src/components/Modals/ConfirmationModal`) before calling `useDeleteCustomerDestination`/`useDeleteCustomerContact` (`DELETE customer/{id}/destination/{destinationId}` / `.../contact/{contactId}`). This logic lives in `CustomerDestinationRowActions`/`CustomerContactRowActions` — the main row never renders the menu at all (backend also refuses to delete it, but don't rely on that alone; keep the frontend guard too).
- Each table's `CardHeader` has an "Aggiungi destinazione"/"Aggiungi contatto" action opening `CustomerDestinationCreateModal`/`CustomerContactCreateModal`. The destination modal uses a debounced `Autocomplete` (`useComuneSearch` from `src/proxies/aries-proxy/geo.ts`, enabled only once the query is 2+ chars, since `comune` has ~8000 rows) and a dependent Frazione `TextField select` (`useFrazioniByComune`, only rendered once a comune is picked and has frazioni); the contact modal uses a plain `TextField select` backed by `useCustomerContactFigures` (small bounded list, fetched whole). Follow the same shape for any similar FK-backed create field — full list only when the lookup is genuinely small, autocomplete-search when it isn't.
- Saving the detail with changed billing data (company name, company name 2, VAT, tax code) asks the same two questions as Delphi (`UFCustomers.BtnEditClick`): "yes" sends `markAsVaried: true` on `PATCH customer/{id}`, the backend copies the customer (`sp_ariesCustomerMarkAsVaried`), applies the changes to the copy and sets the original to VARIATO; the response contains the **new** customer, so the main contact/destination PATCHes go to that id and the view navigates there. Folder/PDF renames (customer, systems, report PDFs) happen server-side on every save — never try to do them from the frontend.
- Invoices statement ("Estratto conto"): the `MoreVert` menu at the end of each list row (`CustomerTableRowActions`: "Vedi estratto conto"; sending is only from the preview) and the "Estratto conto" button of the detail header, both through `useCustomerInvoicesStatement` (`src/views/customers/components`). The PDF is `GET customer/{id}/invoices-statement/pdf`; the preview (`PdfPreviewModal` with `sendLabel`) closes with `SEND` to open `EmailComposeModal`. The email goes to the billing contacts (`isBilling`, as the monthly campaign), else the main contact with a warning, and carries `document: { type: EmailDocumentType.CustomerInvoicesStatement, id: customerId }`: the server then records the send like Delphi (installment communications, follow-up event). Don't drop the `document`. "Invia" needs the email module `canInsert`. Row-action clicks must `stopPropagation` (also on the `Menu`: React events bubble through the portal to the row, which navigates).
- The `Customer` type in `src/types/aries-proxy/customers.ts` only covers the fields the backend `CustomerModel` exposes; the legacy Delphi desktop form has many more (bank accounts, notes, sales, tags, highway/ZTL avoidance, extra destination fields). Extend the backend first if a future edit form needs parity with it.

## Notes For Subscription Work

There is already a placeholder modal at:

- `src/components/Modals/CreateSystemSubscriptionModal/index.tsx`

When extending system subscription flows:

- keep API integration aligned with the `proxies` pattern
- prefer dedicated typed models in `src/types/aries-proxy/systems.ts` or `shared.ts` as appropriate
- keep modal UX thin and avoid burying domain logic in the JSX file
- distinguish clearly between current campaign context and latest accepted proposal data
- if the UI shows a single "latest subscription campaign" summary, merge secondary data into that card instead of rendering separate cards with overlapping labels
- if the modal offers "initialize from previous data", keep the initialization logic in small helpers and validate that the chosen year still represents a new record
- if the page supports deep links that auto-open the modal, drive them from query string parameters, resolve the target mail explicitly, and clear the trigger params immediately after opening

## Notes For Email List Work

- `RouteConfig.EmailList` (`emails`, `src/views/emails/EmailListView.tsx`) is the read-only list of the Delphi `UFEmails` screen: server-side search on `GET email` / `email/metadata` (includes `status,group,sender`), visibility decided by the backend. The search results have an empty `body`.
- The preview is `src/components/Modals/EmailPreviewModal`, shared with the campaign detail. It prefers the `.eml`; when it is missing it falls back to the stored body, which is RTF for Delphi emails and HTML for campaign emails. It strips the tracking pixel, so previewing does not mark the email as read.
- `sentAt` is 0 for drafts (Delphi stores 1899-12-30, the API clamps dates before 1970 to 0): don't render it as a date.
- New email, forward and resend live in `src/components/Modals/EmailComposeModal` and in the preview actions (`allowActions`, the close action is `RESEND` or `FORWARD`). The body is plain text: the server stores it as RTF for Delphi and sends text + HTML. Attachments go as multipart (`email/send`), and the JSON `payload` is written in snake_case by hand because FormData is not mapped by the client. The sender list (`email/senders`) only has users with an SMTP server marked `canSend`; their signature is plain text and is swapped when the sender changes.
- A send refused by the mail server is not an HTTP error: the response is the saved email with status Failed (`EmailStatusId.Failed`) and `errorMessage`. Check it.

## Notes For Ticket Work

- `RouteConfig.TicketList` (`tickets`, `src/views/tickets/list`) ports the Delphi `TFTickets` screen (module 13, `AriesModule.Tickets`), same structure as the DDT list: server-side search on `GET ticket/new` / `ticket/new/metadata`, infinite scroll, tabs Tutti / Aperti / Scaduti. The open statuses are **not** a constant: they come from `GET ticket/status` (`isOpen`, the `stato_ticket.aperto` flag the ticket triggers also use), through `useTicketOpenStatusIds`; `toTicketSearchRequest` returns null until they are loaded and the queries wait. "Ore da svolgere" is `ticket/new/workload`.
- A click on a row opens `TicketAside` (`TicketDetails` + `TicketActions`), a double click the editor, Cmd/Ctrl+click and middle-click the editor in a new tab. The selection id is `ticket.id` (the autoincrement key, not number/year).
- Editor: `RouteConfig.TicketNew` / `RouteConfig.TicketDetail` (`tickets/:ticketId`) render `src/views/tickets/editor/TicketEditorView.tsx`; conversions and the required-field messages of Delphi are in `ticketFormValues.ts` (tested). A customer just picked with a single system gets it automatically, like Delphi. Status / sending / solution date (`TicketStatusModal`), "stampato" and delete are actions (`TicketActions`), not form fields, as in the Delphi list menu.
- Legacy JSON names of `Ticket`: `communicatedVia` is the request channel, `rememberMeDate` the reminder date. Attachments are opened as blob URLs (`getTicketAttachment`, `arraybuffer`); an upload (`TicketAttachmentsList` with `canUpload`, FormData) replaces the ticket attachment, like Delphi.
- `TicketActions` (aside and editor header): Modifica, Cambia stato, Stampa menu (summary PDFs `system` / `customer` / `customer_systems` in `PdfPreviewModal`), Altro menu (stampato, `TicketTagsModal`, `TicketEventModal` "Fissa a calendario" only while there is no `kind: 'ticket'` event, Genera / Duplica preventivo then navigate to the quote, Elimina). Quote actions also need the Quotes `canInsert`; "Genera preventivo" closes the ticket on the server, so it asks first.
- The detail shows `systemConditions` (`TicketSystemConditions`: subscription of the year, prices, periodic checks), tags and `events` with technicians (`TicketEventsList`).
- List: "In scadenza" (`TicketExpiringExportModal`) downloads the CSV; "Più filtri" has the tag filter (`tagId`). The periodic checks ("controlli" of the Delphi ticket list) are not here: they are in the "Scadenze" page.

## Notes For Invoice Work

- `RouteConfig.InvoiceList` (`invoices`, `src/views/invoices/list`) ports the Delphi `TFInvoices` screen (module 3, `AriesModule.Invoices`), same structure as the DDT list: `GET invoice` / `invoice/metadata` / `invoice/totals`, tabs Fatture / Da incassare (`INVOICE_OPEN_STATUS_IDS`, statuses 1 and 4) / Prefatture / Tutte. The tabs drive the `kind` filter (`invoice` / `preinvoice`) and `open`; they are excluded from the "Più filtri" dirty state.
- Preinvoices ("prefatture") are invoices with **year 0** and status 5: every key is `year` + `id`, the selection id is `year:id` (`toInvoiceSelectionId` / `parseInvoiceSelectionId`, year 0 is valid), labels go through `formatInvoiceNumber`.
- A click on a row opens `InvoiceAside`, a double click the editor (`RouteConfig.InvoiceNew` / `InvoiceDetail`, `invoices/:year/:invoiceId`). `InvoiceActions` (aside and editor header): Modifica, Trasforma in fattura (`InvoicePromoteModal`: next number of the year of the chosen date, Delphi offers the last invoice date), Duplica (the copy is always a new preinvoice), Altro menu (stampata, "inviata con", Elimina asked twice for an invoice like Delphi).
- Editor (`src/views/invoices/editor`): one React Hook Form, conversions and the totals preview in `invoiceFormValues.ts` (tested). `computeTotals` is the same computation as the server (`InvoiceAmountByTaxLogic.CreateFromEditorRows`): change both together. Row VAT is a **rate** (`vatRate`, `fattura_articoli.Iva`), not a `tipo_iva` id; a row with the rate of the invoice VAT goes on that VAT (e.g. split payment). Text rows (`INVOICE_TEXT_ROW_TYPES`: notes and references to reports / DDTs / report groups) have no price nor VAT. Descriptions and annotations written by Delphi can be RTF: sent back unchanged when the text didn't change.
- Delphi questions kept on save: rows at price 0, VAT 10% products vs labour, invoice already sent, date before the last invoice, VAT nature / VAT note and intent letter note (create only), renumbering. Changing the VAT asks to apply its rate to every row; choosing a credit note (type 2) asks to make the prices negative; the type sets "movimenta magazzino".
- Settings: `RouteConfig.InvoiceSettings` (`invoices/settings`, `InvoiceSettingsView`, button "Impostazioni" of the list), needs `canEdit` to save.
- `InvoiceActions`: "PDF" (`invoice/{year}/{id}/print`, courtesy copy in `PdfPreviewModal`) and "Fattura elettronica" (`invoice/{year}/{id}/einvoice`, asks to attach the DDTs like Delphi, downloads the XML and shows the warnings and where the server saved it for the Delphi client), both with `canPrint`.
- SDICoop (`src/views/invoices/sdi`, only when `invoice/sdicoop-status` says `enabled`, not for preinvoices, `canPrint`): "Anteprima SdI" (`InvoiceSdIPreviewModal`: `sdi-preview`, nothing saved, rendered by `parseFatturaPa` + `FatturaPaView` instead of the official XSL, XML download) and "Invia al SdI" (`InvoiceSdISendModal`: `sdi-status` with the rejection analysis, Collaudo / Produzione only when `testEnvironmentEnabled` = env var `ENABLE_SDI_TEST_ENVIRONMENT`, otherwise straight to production like Delphi; DDT attachment; result in the dialog). A refused file is not an HTTP error: check `accepted`. The server marks a production send as sent (`sentType` 1); the production send is blocked when the SdI already has the file or the invoice was sent by PEC (`getSdIProductionSendBlock`, tested). When `sdi-status` says `signatureRequired` (PA or a customer type that needs it) the button becomes "Firma e invia" (the only way: there is no remote signature, `sdi-send` refuses these invoices), which opens the generic `ManualSignatureModal` (`src/components/Modals`: download, sign with own software, upload the .p7m) wired to `sdi-file-to-sign` + `sdi-send-signed`; the server refuses a file that is not this invoice as it is now. Reuse `ManualSignatureModal` for any other document to sign (pass `download` and `upload`). The customer types are set in Impostazioni azienda, "Firma digitale dei documenti" (`DocumentSignatureSection`, `company/document-signature`).
- `SdICoopStatusCard` (invoice settings) also shows the two downloads of the received invoices done by SdICoopService (the status is polled every 30 seconds while one is `running`; the downloaded invoices appear in the supplier invoices "Da importare" like the SDICoop ones):
  - `portalDownload` (`SdICoopPortalDownloadPanel`): the **daily** download from Fatture e Corrispettivi with the Fisconline/Entratel credentials entered here ("Inserisci/Modifica credenziali", Settings edit permission, `PUT/DELETE invoice/sdicoop-portal-credentials`; password and PIN are never returned, empty fields keep the saved ones, the date of the last password change gives the 90-day expiry; saving starts a download that checks them). `blocked` = credentials refused (suspended until new ones are saved), `credentials.passwordExpiring` / `daysToPasswordExpiry`. "Scarica ora" (`POST invoice/sdicoop-portal-download`, invoices edit permission).
  - `bulkDownload` (`SdICoopBulkDownloadPanel`): Servizi massivi SDICoop **on request**, for gaps up to 90 days: "Richiedi scarico" (received / made available, days, default `proposedDays`) opens `ManualSignatureModal` with `sdicoop-bulk-download/file-to-sign` (base64 file saved as is) and `sdicoop-bulk-download/signed`; closing it without uploading calls `DELETE .../file-to-sign`. A run lasts hours: `running` with `phase` (Italian text from the server), `awaitingSignature` while the request waits for the file.
  - `SdICoopHealthBanner` (`views/invoices/components`) shows the status as a band over the invoice list (scope `issued`: service, certificate) and over the supplier invoice list and the "Da importare" tab (scope `received`). Logic in `getSdICoopHealth` (tested), nothing for installations without SDICoop. On `received` the download part has two versions: **with Fisconline/Entratel credentials saved** (`configured` or `error`; few companies can get them, so the band never asks to insert them) the daily download from Fatture e Corrispettivi: yellow when the password expires within the warning days or the last completed download is older than `PORTAL_DOWNLOAD_STALE_DAYS` = 3 days, red when suspended, unreadable or the password expired; **without them** the Servizi massivi: yellow when never done, when the last request failed or when the last completed one is older than `BULK_DOWNLOAD_REMINDER_DAYS` = 10 days, with "Richiedi scarico" (`health.bulkRequest`, invoices edit permission) that runs `useSdICoopBulkDownloadRequest` (same flow as the settings panel: `ManualSignatureModal`, file-to-sign / signed / cancel; the service proposes the days since the last download, 90 the first time). The credential warnings win. When the problem is the credentials (`health.credentials`: `renew` from 15 days before the expiry or once expired, `edit` when unreadable or refused) users with the Settings edit permission get "Aggiorna password" / "Aggiorna credenziali" in the band, which opens `SdICoopPortalCredentialsDialog` (same component as the settings panel; `quick` = only new password, PIN and change date for the saved user, with "Modifica anche utente e azienda"). The reminder emails (15/7/3/1 days before) are sent by SdICoopService to the recipients of the internal alert Id 7 "Scadenza password Fisconline/Entratel" (Impostazioni servizi, Alert interni: only "Giorni prima", the first reminder). Without credentials SdICoopService emails the recipients of the internal alert Id 8 "Promemoria scarico massivo fatture fornitori" (only "Intervallo di giorni", 10) after 10 and 20 days without a completed bulk download.

- Import (`InvoiceImportDialog` from "Importa documenti" in `InvoiceRowsCard`, customer required): `invoice/available-documents` + `invoice/import-document`; the rows are appended with `addDocuments` and the documents kept in `documentsToAdd` / `documentsToRemove` (`invoiceFormValues.ts`, tested), sent with the save: the server links them, never derive them from the rows. The DDTs of an imported report are offered one by one; the study types are set when empty. The unlink button of a reference row (`removeDocument`) removes its rows (report: `!`, `-`, `I`; DDT: `?`, `+`; report group: `(`, `:`). Deleting only the reference row does not unlink, like Delphi.
- "Raggruppa" menu of `InvoiceRowsCard` (`groupRows` / `groupSystems`, tested): documenti, rapporti, documenti selezionati (`InvoiceGroupDocumentsDialog`) become one `R` row (quantity 1, price = sum of the row totals, cost = total cost, discount 0: Delphi summed unit costs and re-applied the header discount); "impianti" turns the `I` rows into one note (same system: its description; same destination: the address). Documents stay linked. Kits of an imported DDT: the editor asks whether to use `kit_descriptions` (RTF). Reports with material and no DDT (`reports_without_ddt`): the new DDT opens in another tab as `ddts/new?customerId=&customerName=&reportId=&reportYear=` (`DdtEditorView` presets the customer, `DdtDocumentsCard` imports the report once); the import dialog refetches on open.
- Payments (`src/views/invoices/payments`, API `invoice-installment`): the key of an installment is `invoiceYear` + `invoiceId` + `paymentId` (due date as yyyyMMdd). `InvoiceInstallmentsSection` is in the invoice aside and in the editor (not for preinvoices); the editor passes `disabledReason` while it has unsaved changes, because a payment reloads the invoice and resets the form. `RouteConfig.InvoicePayments` (`invoice-payments`, sidebar "Pagamenti") is the schedule with tabs Da incassare / Scadute / Insolute / Pagate / Tutte, aside and "Stampa".
- The payment itself is saved by the shared dashboard `InvoicePaymentModal` (`invoice/payment/...`, no module on the server: the web shows it with `canEdit`). Every payment mutation goes through `invalidateInvoicePayments` (installments, invoices, payments, dashboard).
- `InvoiceReminderModal`: the preview records nothing; the reminder is recorded after the email is sent (channel MAIL) or with "Registra senza email". The level of the letter is the number of reminders already sent, so record only after printing.
- `useCustomerInvoicesStatement` takes text and sender from the invoice settings (`statementEmailText`, `statementSenderEmail` matched to a user that can send), with the fixed text as fallback. `statementReplyToEmail` is not used: the email API has no reply-to.
- Not ported: jobs.

## Notes For Supplier Invoice Work

- `src/views/supplier-invoices`: `list` (aside on click, editor on double click), `editor`, `received` ("Da importare": a tab of `SupplierInvoiceTabs` with the count, own route `SupplierInvoiceReceived`, rendered with `receivedPage`; the other tabs go back to the list, the tab is shown with the supplier invoices `canInsert`; "Ignora" hides an invoice without deleting its file, "Mostra ignorate" lists them with "Ripristina"), `payments` (`RouteConfig.SupplierInvoicePayments`, sidebar "Pagamenti Fornitori"), `periodic-configurations`.
- Totals cards of the list: always the same request as the list, so their count is the one of the results; the note under the cards says which year they cover.
- `computeTotals` in `supplierInvoiceFormValues.ts` (tested) is the same computation as the server: change both. "Totali manuali" sends the typed totals.
- Electronic invoice: `SupplierEInvoicePreview` shows the HTML made by the server with the official stylesheet, in a sandboxed iframe (the content is of the supplier; no XSLT in the browser, it is being removed). `SupplierEInvoiceButton` opens it from the list; the editor is split in two from `xl` up when there is an electronic invoice, below there is a button for the full screen modal. The editor cards use container queries (`@container`), not breakpoints: their width depends on the split.
- DDTs: `documents` are the linked ones, `documentsToAdd` / `documentsToRemove` go with the save; use `addDocument` / `removeDocument`, never derive them from the rows.
- After a save `useSupplierInvoicePriceReview` opens the price lists modal when there is something to ask; preferred suppliers only on create.
- Payments are blocked while the editor has unsaved changes. Every payment mutation goes through `invalidateSupplierInvoicePayments`.

## Notes For Deadlines

- `RouteConfig.Deadlines` (`deadlines`, `src/views/deadlines`, sidebar "Scadenze" in Operatività, `AriesModule.Systems`): system deadlines in two tabs, kept in the query string (`?tab=components`): "Controlli periodici" (`PeriodicChecksTable`, `system/periodic-check`, year + "solo da eseguire") and "Materiali in scadenza" (`ExpiringComponentsTable`, `system/component/expiring`, installed components up to a date, already expired ones included by default). Hooks `useSystemPeriodicChecks` / `useExpiringSystemComponents` in `proxies/aries-proxy/systems.ts`. Both are read-only lists: the checks and replacements are done with the reports.

## Notes For DDT List Work

- `RouteConfig.DdtList` (`ddts`, `src/views/ddts/list`) is the read-only list of the Delphi `UFDDTs` screen, with the same `View + state + Bar + TableHeading` structure as the supplier invoices: server-side search on `GET ddt` / `ddt/metadata`, infinite scroll. Received DDTs have their own pages, see below.
- A click on a row opens `DdtAside` (read-only summary from `ddt/{year}/{id}` with the detail includes, plus Modifica / PDF / Email / Elimina), a double click opens the editor, Cmd/Ctrl+click and middle-click open the editor in a new tab. The selection id is `year:id` (`toDdtSelectionId` / `parseDdtSelectionId` in `state.ts`). "Email" works like "Invia" of the Delphi list: `EmailComposeModal` with `initialFiles` (the PDF), `initialSubject` "Invio DDT n<id> <year>" and `initialTo` = email of the customer main contact (none for suppliers: there is no web API for supplier contacts). Delphi also proposes the administration contact (figura 19/23): not done, because the `contacts` include returns the figure name, not its id.
- A DDT goes to a customer or to a supplier: use `supplierName` / `supplierDestination` when `supplierId` is set, `customerName` / `destination` otherwise. The key is `year` + `id`.
- `causalId` is a short text code, not a number. The status color is a raw Delphi color: use `DelphiColorChip`.
- `DdtTotalsCards` shows the totals of the current filters and is rendered only with `canTotals`; the server answers 403 otherwise.
- Editor: `RouteConfig.DdtNew` / `RouteConfig.DdtDetail` (`ddts/:year/:ddtId`) render `src/views/ddts/editor/DdtEditorView.tsx`, one React Hook Form with `FormProvider`; the conversions are in `ddtFormValues.ts` (tested). Changing the number, or a date in another year, renumbers the DDT after a confirmation and the page moves to the new URL. Note rows written by Delphi can be RTF: the original value is sent back when the text didn't change. The rows are always sent: the server rewrites them and recomputes the job link. Product rows with a depot move the stock through the database triggers on save. Prices need `canPrices`, totals `canTotals`, PDF `canPrint`, delete `canDelete`.
- Editor cards: `DdtJobCard` (job lot of the customer; the rows card then shows the economy column and the remaining quantity of `ddt/job-remaining`, with "Eccedenza in economia"), `DdtRowsCard` (kit components with their serial numbers, price from `product-defaults` with the customer), `DdtDocumentsCard` (report links, pick lists, "Importa materiale" from `ddt/documents`: imported rows are added with `setValue('rows', ...)` so the rows field array stays in sync; on a new DDT the first imported report with signatures becomes `signatureReport`), `DdtSignaturesCard` (saved DDTs only: driver/recipient signature from a linked report or an employee).
- Support tables (causals, porto resa, trasporto a cura, carriers): `RouteConfig.DdtSettings` (`ddts/settings`), they need `canEdit` to change. The "aspetto" checkboxes only show the bits returned by `ddt/aspect` (codes present in the `aspetto` table).

## Notes For Received DDT Work

- `RouteConfig.ReceivedDdtList` (`received-ddts`, `src/views/received-ddts/list`) ports the Delphi `UFReceivedDDTs` / `UFReceivedDDTEditor` screens (table `ddt_ricevuti`, module 17, `AriesModule.ReceivedDdts`), same structure as the DDT list: list, metadata and totals of `received-ddt` get the filter state as it is. Tabs Tutti / Da fatturare (`status=to_invoice`) / Anomali (`isAnomalous`).
- Two numbers: `number` is the one written by the sender and the main one on screen (`receivedDdtLabel`), `id`/`year` the internal key given by the server. It changes only when the date moves to another year: use the key in the save response.
- `status` is computed by the server (`to_invoice`, `invoiced`, `closed`): labels and colors in `RECEIVED_DDT_STATUSES`. An invoiced DDT can't be deleted or closed.
- Every choice of the editor comes from `received-ddt/lookups` and `received-ddt/sender/{type}/{id}`, not from `ddt/...`: those need the module of the issued DDTs.
- Conversions and row totals are in `editor/receivedDdtFormValues.ts` (tested). The rows are always sent. Changing causal or depot asks whether to change the depot of the rows; the transport times exist only with a carrier.
- Documents: only issued DDTs and supplier orders are edited (`isEditableDocument`), the supplier invoice and the jobs are shown. Unlinking one also removes its rows (`isRowOfDocument`).
- The PDF is not generated: it is the scan, attached by the user (`received-ddt/{year}/{id}/pdf`). On a new DDT `useCreateReceivedDdt` uploads it after the insert; a failed upload is a warning, the DDT exists. `ReceivedDdtActions` (aside and editor) has every command; it is disabled with unsaved changes, because a reload would lose them.
- Not ported: scanner, "Genera DDT", price list update.

## Notes For Campaigns

- The campaign forms (`CampaignNewView`, `CampaignAside`) share `WhatsappMailBodyPdfFields` (`src/views/campaigns`), next to the WhatsApp template: "Su WhatsApp invia l'email in PDF" (`whatsappMailBodyPdf`) and the PDF name with placeholders (`whatsappMailBodyPdfFileName`, empty = subject). The server uses it for the document header of the WhatsApp template only when the dispatch has no attachment (the first attachment always wins); it is not attached to the email.
- Campaign type settings live in `CampaignTypeSettingsModal`, opened by "Impostazioni" next to "Crea campagna" (`CampaignTabs`), not in the campaign aside: they belong to the **campaign type** and apply to every campaign of that type. The modal picks the type, then `CampaignTypeCustomerTypeSettings` shows "WhatsApp per tipo cliente" (`GET campaign/type/customer-type?campaignTypeId=`, `PUT campaign/type/customer-type` per pair): one switch per customer type, saved on change; a type without a row is on. Put further campaign type settings in the same modal.

## Notes For WhatsApp Conversations

- `RouteConfig.WhatsappMessageList` (`whatsapp/messages`) has two tabs (`ListTabs`, `?tab=sent`): "Ricevuti" (messages written by the customers) and "Inviati" (`WhatsappSentMessagesTable`, `useWhatsappSentMessages`: campaign templates and operator replies, key `kind` + `id`, status chip `WhatsappSentStatusChip`). "Aggiorna" invalidates `WhatsappQueryKeys.all`. In both tabs a click on a row opens `WhatsappConversationModal` (`src/views/whatsapp/components`) for the sender phone (links to customer/campaign inside the row `stopPropagation`). The phone is digits only, as Meta sends it.
- The modal reads `GET whatsapp/conversations/{phone}` (`useWhatsappConversation`, refreshed every 15 seconds because new messages arrive through the Meta webhook) and replies with `useSendWhatsappReply`, which writes the returned conversation into the query cache.
- Free text replies are allowed by Meta only within 24 hours from the last message of the customer: show the reply box only when `canReply`, and the window end (`replyWindowEnd`) under it. The server checks the window too and answers 400 with the reason. A reply refused by Meta is not an HTTP error: it comes back as an outbound message with status `failed` and `error`; check it after sending.
- Enter sends, Shift+Enter goes to a new line. Message type labels for media without text are in `whatsappMessageLabels.ts`, shared with the list.
- The list rows carry `senderPhone` as `+<digits>`: the modal strips it to digits itself.
- The conversation also contains the campaign templates (`type === WhatsappTemplateMessageType`): shown with template name and campaign link, no text (not stored). Message keys are `direction-type-id` (`getMessageKey`): ids repeat across the three sources.
- Outside the 24 hours the info box offers "Rispondi via email" (email module `canInsert`): `EmailComposeModal` with the first of `customerEmails` (contacts with that phone first, then the main contact) and the last customer message quoted.
- "Impostazioni" in the list header opens `WhatsappSettingsModal` (`GET/PUT whatsapp/settings`): fallback recipients of the messages not linked to a campaign (or whose campaign has no notification addresses).

## Notes For The AI Assistant

- `RouteConfig.Assistant` (`assistant`, `AssistantView`): chat with the backend AI assistant (`POST assistant/chat/stream`, `useAssistantChat`). No module guard: the MCP tools behind it check the module of each data on the server. Shown only when `GET assistant/status` (`useAssistantStatus`) says `available` (company configuration active + role "AI Assistant" of the user): the sidebar item has `assistant: true` and the route is wrapped in `AssistantGuard`, which explains why it is not available.
- Conversations are saved on the server for the user (`assistant/conversations`, hooks in `proxies/aries-proxy/assistant.ts`): the view sends only `{ conversationId, content }`, without `conversationId` for a new one. The open conversation is the `c` search param. `AssistantConversationList` (side column, a drawer on narrow screens) lists, opens and deletes them (deleting also removes it from the AI service; if that fails the server keeps it and answers 400). `AssistantConversationTitle` renames it: the title is set from the first question until the user changes it.
- The `done` response carries `conversation`, `questionMessageId` and `messageId`: `useAssistantChat` puts question and answer in the cached conversation (`staleTime: Infinity`, nothing is read again) and refreshes the list. Question and answer are saved only when the answer arrives: on error or stop the question goes back into the input. The dates of the stream `conversation` are not unix timestamps: use the list for dates.
- The view uses `POST assistant/chat/stream` (`streamAssistantChat`): the shared axios client with `adapter: 'fetch'` and `responseType: 'stream'`, so token and refresh on 401 still work; the response interceptor lets `ReadableStream` bodies through unmapped. Events are read with `readServerSentEvents` (`src/utils/sse-utils`, tested). The answer appears while it is written and the running tool is shown by its label; text received before a `tool_start` is a preamble and is dropped. A stream `error` event is an `AssistantChatStreamError`; errors before the stream are the usual axios 400.
- The send button becomes "Interrompi" while answering (aborts the request, the question goes back into the input); leaving the page aborts too.
- An answer can carry `actions` (stream event `action`): `AssistantActionCard` shows the data computed by the server and a confirmation button; `send_customer_statement` (`useSendCustomerInvoicesStatement`, `POST customer/{id}/invoices-statement/send`; for a customer without billing contact the preview carries `billingContactId` or `newBillingContactEmail`/`Name`, sent back as the request body so the server sets or creates the billing contact before sending; the card says so and the button reads "Segna/Crea contatto di fatturazione e invia"), `send_email` (`AssistantEmailActionCard`: sender, recipients, subject, text and signature; "Invia email" = `useSendEmail` with text + empty line + signature like `EmailComposeModal`, a Failed status keeps the button and shows the reason; "Modifica" opens `EmailComposeModal` prefilled) and `send_subscription_campaign` (`AssistantSubscriptionCampaignActionCard`, `useCreateSystemSubscriptionCampaignRequest`, `POST system/{id}/subscription-campaign-request`, warnings shown) and `create_ticket` (`AssistantTicketActionCard`, `useCreateTicket`, `POST ticket/new` with the fields of the preview; `sentTo` = [ticket id, ticket title], the done line links the ticket). Nothing runs without the button. The sent state (`sentTo`) is saved with the message (`useMarkAssistantActionSent`, optimistic: the button must not offer the send again even if saving fails).
- Each answer shows the tools the assistant called as chips (`assistantToolLabels.ts`, keep in sync with the backend `Mcp/AriesMcpTools.cs`), with the arguments in the tooltip.
- Assistant answers are Markdown, rendered by `AssistantMarkdown` (`react-markdown` + `remark-gfm`, MUI components; the backend system prompt asks for Markdown: change both together). Raw HTML is never rendered and images show only their alt text: the answer may repeat customer data, and an image would be fetched without a click. Phone numbers come as `tel:` links (`assistantUrlTransform` allows them, keeping only digits and a leading +; react-markdown drops `tel:` by default) and emails as `mailto:` links; both open without a new tab. Charts: a fenced block with language `chart` holds a JSON spec, validated by `parseAssistantChart` (`assistantChartSpec.ts`, zod, tested: type bar/line/area/pie, labels, series, unit, stacked; at most 8 series in the fixed categorical order, pies over 8 slices folded into "Altri"; status colors: `series[].status` or per-label `statuses` good/warning/bad drawn with the status palette green/yellow/red, the other marks of such a chart neutral gray, per-label states dropped when their length is wrong or there are several series) and drawn by `AssistantChart` (recharts, "Dati" shows the numbers as a table). While the answer streams an incomplete block shows "Preparo il grafico…" (`isStreaming`); an invalid one shows its text. The backend system prompt describes the same format: change both together. User questions stay plain text (`white-space: pre-line`).
- When the installation has no active `assistente_aries` configuration the server answers 400 with the reason, shown as a toast.

## Notes For Report Outputs

- The report editor (`src/views/reports/edit`) has the "Uscite" section of the Delphi editor (`ReportOutputsFields`): warranty radio, output checkboxes, "Da reperibilità telefonica". The rules are in `reportOutputs.ts` (tested): always exactly one of 6/7, codes without a checkbox are kept as they are, and a new report on a system still under warranty asks "Impianto in garanzia, vuoi considerarlo tale?" like Delphi.
- The outputs are sent only when the detail returned `outputTypeIds`, so an older backend can't overwrite them. "Da mobile" sends nothing: the server copies them from the mobile report.

## Module Permissions

**Always do this**: every new page that belongs to an Aries module must be protected, in the same change that adds it. If the module has no `AriesModule` id yet, add it. If a page has no Delphi module, say so explicitly when you hand over the work instead of skipping silently.

- Add the module id to `AriesModule` (`src/types/aries-proxy/users.ts`, same ids as the Delphi `ARIES_MODULE_*`).
- Wrap **every** route of the module with `ModuleGuard` in `src/routes/routes.tsx`, not only the list.
- Set `moduleId` on its `Sidebar` item.
- Protect the backend too (see its `AGENTS.md`): the frontend only adapts the UI and must never be the only check.
- For single actions use `useModulePermission(moduleId)`, e.g. `permission?.canTotals`.

Currently protected: customers, products, reports, DDTs, received DDTs, invoices, quotes, systems (also the interventions and deadlines pages, which read systems), supplier invoices, tickets, emails, company settings. Without a Delphi module, so open to every logged-in user: dashboard, AI assistant (it has its own role, see "Notes For The AI Assistant"), checklists, campaigns, WhatsApp.

Admin-only pages (Delphi "Admin" settings, role `aries_admin`): wrap the route with `AdminGuard`, set `adminOnly` on the `Sidebar` item, read it with `useIsAriesAdmin`; the backend uses `[RequireAriesAdmin]`. Currently: services settings, users management.

Only opening the module is applied everywhere. The DDT and email pages read the action permissions (`canInsert`, `canEdit`, `canDelete`, `canPrint`, `canPrices`, `canTotals`), but for now the server always returns them true, like Delphi `TUserTypePermission`. Don't treat a missing `tipo_utente_permessi` row as "no actions".

## Notes For Users, Profile And Passkeys

- "Gestisci utenti" (`RouteConfig.UserSettingsList` / `UserSettingsNew` / `UserSettingsDetail`, `settings/users`, admin only, Delphi `TFSettingsUsers`): list + editor in `src/views/settings/users`, hooks in `proxies/aries-proxy/user-accounts.ts` (`api/user-account`). Use `UserAccount`, never the legacy `User` (`api/user`, it carries password hash and salt for the Android app). The email password is write-only (`hasEmailPassword`): an empty field keeps it. The current admin can't remove their own `aries_admin` role nor delete themselves (the server refuses it too).
- "Il mio profilo" (`RouteConfig.Profile`, `profile`, every logged-in user, from the user menu next to Logout): email settings, password change, passkeys. The email fields are shared with the admin editor: `src/components/Users` (`UserEmailSettingsFields`, `userEmailSettingsForm`, `PasskeyList`, `userPasswordRules`).
- Passkeys are switched on per company with `VITE_PASSKEY_ENABLED=true` (today only `.env.emmebi`) and need the API section `Authentication:Passkey` for the same domain; they only work on HTTPS or `localhost` (not on an IP). Check with `isPasskeyConfigured()` (env) / `isPasskeyEnabled()` (env + browser support) from `src/utils/passkey-utils`.
- Flow with `@simplewebauthn/browser`: options arrive as a JSON string (`optionsJson`) and the browser response is sent back with `JSON.stringify` (`credentialJson`), because the client would rename the WebAuthn keys of a JSON object. Login: `useAuthenticateWithPasskey` (usernameless, then `oauth2/Token` with `grant_type=passkey`); registration: `useRegisterPasskey`. Closing the browser dialog (`isPasskeyCancelled`) is not an error.
- After the login, `PasskeyLoginPrompt` (mounted in `PrivateAreaLayout`) suggests adding a passkey to users without one: once per user on each device, whatever the answer. The shown user ids are in localStorage `ARIES_PASSKEY_PROMPT_SHOWN`, which `LogoutView` keeps (`KEYS_KEPT_ON_LOGOUT`, add there any key that must survive the logout). Profile and prompt share `useAddPasskey`.
- Local test: run Vite on `localhost` (`VITE_DEV_HOST=localhost`, `VITE_PASSKEY_ENABLED=true`) and the API with `Authentication__Passkey__Enabled=true`, `__RpId=localhost`, `__Origins__0=http://localhost:5173`.

## Notes For Settings Work

- The sidebar "Impostazioni" section holds the settings pages: "Azienda" (`RouteConfig.CompanySettings`, module Settings; it used to be in the user menu) and "Servizi" (`RouteConfig.ServiceSettings`, `settings/services`, admin only). Put new settings pages there.
- Services (`src/views/settings/services`, Delphi `TFSettingsServicesConfig`): tab "Alert interni" (SMTP, services, recipients) and tab "Promemoria cliente" (SMTP + SMS host, reminders, placeholders). Each card saves on its own with an explicit "Salva" (Delphi saved on every field exit). In campaign delivery the schedule is hidden, except for the invoices statement (`CUSTOMER_INVOICES_STATEMENT_REMINDER_ID`, `showsSchedule`), and the email/SMS texts are not used.
- Alert interval types come from the server (`allowedIntervalTypes` of each alert, fallback `ALERT_INTERVAL_TYPES`): "Anteprima estratti conto" (alert 6, the email with the statements the reminder 10 will send) also allows "Giorni prima" (N days before the statement day).

## Notes For Product Search/Detail Work

- Product endpoints: list/count use `product/new` and `product/new/metadata` (because `GET product` is still the full-list sync of old Android versions); the detail uses `GET product/{code}?includes=...` and saves with `PUT product/{code}` (the Android app shares the GET without includes and keeps its own `PATCH`). Do not call the legacy `product/search` from the web.
- Product codes are free text (e.g. `1303131**`): build detail links with `buildProductDetailLink` (`src/views/products/productHelpers.ts`), which URL-encodes the code; API calls encode it too.
- The detail page (`src/views/products/detail`) mirrors the customer one: one React Hook Form, sticky `FormSaveBar`, dirty fields highlighted. Save is `PUT product/{code}` with the **full editable state** (`toProductSaveRequest`), so nullable FKs (brand, supplier, subcategories, color) can be cleared. `extendedDescription` is sent only when dirty (RTF, see above).
- Before saving, a changed barcode / supplier code already used by another product asks for confirmation (exact-match search with `barcode` / `supplierProductCode`), like the Delphi client. Hard validations (category required, multiplier != 0, production cost type when `ENABLE_PRODUCT_REQUIRED_PRODUCTION_COST_TYPE` is on, subcategory consistency) are enforced by the backend and shown via `getApiErrorMessage`.
- Detail tables (codes, spare parts / equipment / operations, notes, regulations) are editable through modals in `src/views/products/detail/components` with `ProductDetailRowActions` (edit + confirmed delete); every mutation invalidates all `ProductsQueryKeys.all` queries. Notes are RTF: re-encode only when the text changed. Prices stay read-only.
- New product: `products/new` (`ProductNewView`) reuses `ProductFormFields` without `product` (code editable, empty = automatic code). Duplicate / delete / label are in `ProductDetailActions`; the label opens the JPEG in a new tab. The picture card (`ProductPictureCard`) uploads with `FormData`.
- Binary endpoints (picture, label) are requested with `responseType: 'arraybuffer'`, because the client response interceptor would mangle a Blob; `FormData` bodies are skipped by the request interceptor's camelCase -> snake_case mapping and sent as multipart (it drops the default JSON content type, with which axios would send `{"file":{}}`; tested in `aries-services-client.test.ts`). Query params are never mapped: pass snake_case keys when the backend expects them (e.g. `label_width`).
- Code change: "Cambia codice" in `ProductDetailActions` (`ProductRenameModal`, `POST product/{code}/rename`), then the page navigates (replace) to the new code. The backend also moves documents folder and picture.
- Kits: "Articolo composto" can only be ticked when creating. On kit products `ProductKitCard` edits the composition locally (add via product autocomplete with the component's internal cost/price/installation time, edit qty/cost/price/t.inst, reorder, remove) and saves it as a whole (`PUT product/{code}/kit-components`): the backend recalculates kit price, cost and installation time. The card is inside the product `<form>`, so it swallows Enter.
- Prices: the Listino card edits a row or adds a supplier/brand price list with `ProductPriceModal` (`PUT product/{code}/prices`; brand lists only have a price).
- Catalogue-wide actions live in `ProductTabs`: "Stampa listino" (asks whether to exclude obsolete products, opens the PDF of `product/price-list/print`) and "Ricarico prezzi" (`products/price-charge`, `ProductPriceChargeView`: cost bands + options + zero-cost anomalies, double confirmation).
- The "Listino" `%` column is computed client-side by `getPriceListEntryMargin`: the internal row follows the Ricarico/Sconto toggle, supplier rows always use the discount formula, brand rows have no cost.

## Notes For The Dashboard Events

- `EventsCard` switches between `UpcomingEventsCard` (default at every access: next 25 events as cards that scroll sideways) and `WeeklyEventsCard`. Shared event formatting and sorting are in `eventHelpers.ts`.
- `event/between-dates` has no limit: `useUpcomingEvents` widens the date window until it has enough events. Removed and performed events are left out; the ones of today stay until performed.

## Notes For The Dashboard Documents

- The aside of "Andamento Documenti" shows for each document whether and when it was sent (`DocumentSentInfo`; `isSent` without `sentAt` = sent, date unknown) and, for the invoices, the last statement sent to the customer. The title links the detail (`documentLink.ts`), only for users who can open the module; jobs have no detail page yet: add them there when they do.
- "Invia" in the same aside (`useSendDocumentEmail`, Emails insert permission) opens the email composer with the PDF, the customer address (billing contact for invoices) and the Delphi subject, and passes the document (`EmailDocumentType`): the server marks it sent like Delphi. Internal reports of the app show "Rapporto interno" instead of "Non inviato".
- Report groups have no detail page: link them with `buildReportGroupLink` (`report-groups?year=&id=`), which opens the aside of the list.
- The deadline timeline cards open a menu (right click or the "⋮" button, `deadline-actions/DeadlineItemMenu`): reminder request (`DeadlineReminderModal`, Systems edit) and a closing dialog per type (periodic check done, ticket status with the Tickets permission, material replaced, SIM renewed). The mutations in `proxies/aries-proxy/deadlines.ts` invalidate the whole dashboard. `HorizontalTimeline` and `TimelineScheduler` take `onItemContextMenu`.

## Notes For Supplier Work

- Suppliers (`src/views/suppliers`, module `AriesModule.Suppliers`, Delphi `TFSuppliers`) mirror the customers views. `useSuppliersSearch` (`GET supplier`) is only the picker of DDTs, products and supplier invoices, open to every user: the list uses `useSupplierList` (`GET supplier/search`).
- `PUT supplier/{id}` saves the **whole record** in one transaction: a missing field is emptied. `mainContact` and `mainDestination` are the exception, sent only when changed (`buildSupplierSaveRequest`).
- The main contact (`isMain`, id 1) is the supplier's own phone numbers and emails: it is in the "Recapiti" fields and not in the contacts table, like Delphi.
- Every sub-table (destinations, contacts, banks, brands, notes) uses `SupplierSubTableCard`, `SupplierEditDialog` and `useSupplierRowAction`: reuse them for a new one. All the lookups come from `supplier/lookups`.
