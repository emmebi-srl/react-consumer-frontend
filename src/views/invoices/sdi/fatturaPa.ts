/**
 * Reads the parts of a FatturaPA (FPR12 / FPA12) shown by the SdI preview. The Delphi client shows the XML through the
 * official stylesheet; the web renders these fields instead, so the preview doesn't depend on an external XSL.
 */

export interface FatturaPaParty {
  name: string;
  vatNumber?: string;
  taxCode?: string;
  address?: string;
}

export interface FatturaPaLine {
  number: string;
  description: string;
  quantity?: string;
  unit?: string;
  unitPrice: string;
  discounts: string[];
  total: string;
  vatRate: string;
  nature?: string;
}

export interface FatturaPaSummary {
  vatRate: string;
  nature?: string;
  taxableAmount: string;
  tax: string;
  vatChargeability?: string;
  legalReference?: string;
}

export interface FatturaPaPayment {
  method?: string;
  dueDate?: string;
  amount?: string;
  iban?: string;
}

export interface FatturaPaBody {
  documentType: string;
  number: string;
  date: string;
  total?: string;
  stampDuty?: string;
  causals: string[];
  lines: FatturaPaLine[];
  summaries: FatturaPaSummary[];
  paymentCondition?: string;
  payments: FatturaPaPayment[];
  attachments: string[];
}

export interface FatturaPa {
  format?: string;
  recipientCode?: string;
  recipientPec?: string;
  seller: FatturaPaParty;
  buyer: FatturaPaParty;
  bodies: FatturaPaBody[];
}

export const FATTURA_PA_DOCUMENT_TYPES: Record<string, string> = {
  TD01: 'Fattura',
  TD02: 'Acconto/anticipo su fattura',
  TD03: 'Acconto/anticipo su parcella',
  TD04: 'Nota di credito',
  TD05: 'Nota di debito',
  TD06: 'Parcella',
  TD07: 'Fattura semplificata',
  TD08: 'Nota di credito semplificata',
  TD16: 'Integrazione reverse charge interno',
  TD17: "Integrazione/autofattura per acquisto di servizi dall'estero",
  TD18: 'Integrazione per acquisto di beni intraunionali',
  TD19: 'Integrazione/autofattura per acquisto di beni da non residenti',
  TD20: 'Autofattura per regolarizzazione e integrazione',
  TD21: 'Autofattura per splafonamento',
  TD22: 'Estrazione beni da deposito IVA',
  TD23: "Estrazione beni da deposito IVA con versamento dell'IVA",
  TD24: 'Fattura differita (lett. a)',
  TD25: 'Fattura differita (lett. b)',
  TD26: 'Cessione di beni ammortizzabili e passaggi interni',
  TD27: 'Fattura per autoconsumo o cessioni gratuite senza rivalsa',
  TD28: 'Acquisti da San Marino con IVA',
  TD29: 'Comunicazione per omessa o irregolare fatturazione',
};

export const FATTURA_PA_PAYMENT_METHODS: Record<string, string> = {
  MP01: 'Contanti',
  MP02: 'Assegno',
  MP05: 'Bonifico',
  MP08: 'Carta di pagamento',
  MP12: 'RIBA',
  MP19: 'SEPA Direct Debit',
  MP23: 'PagoPA',
};

/** Direct children with that local name (the elements under the root have no namespace, the root has one). */
const children = (parent: Element | null | undefined, name: string): Element[] =>
  parent ? Array.from(parent.children).filter((child) => child.localName === name) : [];

const child = (parent: Element | null | undefined, name: string): Element | undefined => children(parent, name)[0];

/** Element at a path of local names, e.g. path(header, 'DatiTrasmissione', 'CodiceDestinatario'). */
const path = (parent: Element | null | undefined, ...names: string[]): Element | undefined =>
  names.reduce<Element | undefined>((current, name) => child(current, name), parent ?? undefined);

const text = (parent: Element | null | undefined, ...names: string[]): string | undefined => {
  const value = path(parent, ...names)?.textContent.trim();
  return value ? value : undefined;
};

const readParty = (party: Element | undefined): FatturaPaParty => {
  const data = child(party, 'DatiAnagrafici');
  const registry = child(data, 'Anagrafica');
  const name =
    text(registry, 'Denominazione') ?? [text(registry, 'Nome'), text(registry, 'Cognome')].filter(Boolean).join(' ');
  const vatCountry = text(data, 'IdFiscaleIVA', 'IdPaese');
  const vatCode = text(data, 'IdFiscaleIVA', 'IdCodice');
  const office = child(party, 'Sede');
  const address = [
    [text(office, 'Indirizzo'), text(office, 'NumeroCivico')].filter(Boolean).join(' '),
    [text(office, 'CAP'), text(office, 'Comune'), text(office, 'Provincia') && `(${text(office, 'Provincia')})`]
      .filter(Boolean)
      .join(' '),
    text(office, 'Nazione'),
  ]
    .filter(Boolean)
    .join(', ');

  return {
    name,
    vatNumber: vatCode ? `${vatCountry ?? ''}${vatCode}` : undefined,
    taxCode: text(data, 'CodiceFiscale'),
    address: address || undefined,
  };
};

const readDiscount = (discount: Element): string => {
  const kind = text(discount, 'Tipo') === 'MG' ? '+' : '-';
  const percent = text(discount, 'Percentuale');
  const amount = text(discount, 'Importo');
  return percent ? `${kind}${percent}%` : `${kind}${amount ?? ''}`;
};

const readBody = (body: Element): FatturaPaBody => {
  const general = path(body, 'DatiGenerali', 'DatiGeneraliDocumento');
  const goods = child(body, 'DatiBeniServizi');
  const payment = child(body, 'DatiPagamento');

  return {
    documentType: text(general, 'TipoDocumento') ?? '',
    number: text(general, 'Numero') ?? '',
    date: text(general, 'Data') ?? '',
    total: text(general, 'ImportoTotaleDocumento'),
    stampDuty: text(general, 'DatiBollo', 'ImportoBollo'),
    causals: children(general, 'Causale')
      .map((causal) => causal.textContent.trim())
      .filter(Boolean),
    lines: children(goods, 'DettaglioLinee').map((line) => ({
      number: text(line, 'NumeroLinea') ?? '',
      description: text(line, 'Descrizione') ?? '',
      quantity: text(line, 'Quantita'),
      unit: text(line, 'UnitaMisura'),
      unitPrice: text(line, 'PrezzoUnitario') ?? '',
      discounts: children(line, 'ScontoMaggiorazione').map(readDiscount),
      total: text(line, 'PrezzoTotale') ?? '',
      vatRate: text(line, 'AliquotaIVA') ?? '',
      nature: text(line, 'Natura'),
    })),
    summaries: children(goods, 'DatiRiepilogo').map((summary) => ({
      vatRate: text(summary, 'AliquotaIVA') ?? '',
      nature: text(summary, 'Natura'),
      taxableAmount: text(summary, 'ImponibileImporto') ?? '',
      tax: text(summary, 'Imposta') ?? '',
      vatChargeability: text(summary, 'EsigibilitaIVA'),
      legalReference: text(summary, 'RiferimentoNormativo'),
    })),
    paymentCondition: text(payment, 'CondizioniPagamento'),
    payments: children(payment, 'DettaglioPagamento').map((detail) => ({
      method: text(detail, 'ModalitaPagamento'),
      dueDate: text(detail, 'DataScadenzaPagamento'),
      amount: text(detail, 'ImportoPagamento'),
      iban: text(detail, 'IBAN'),
    })),
    attachments: children(body, 'Allegati')
      .map((attachment) => text(attachment, 'NomeAttachment') ?? '')
      .filter(Boolean),
  };
};

/** Throws when the text is not a FatturaPA. */
export const parseFatturaPa = (xml: string): FatturaPa => {
  const document = new DOMParser().parseFromString(xml, 'application/xml');
  const root = document.documentElement;
  if (root.getElementsByTagName('parsererror').length > 0 || root.localName !== 'FatturaElettronica') {
    throw new Error('Il file non è una fattura elettronica leggibile.');
  }

  const header = child(root, 'FatturaElettronicaHeader');
  const transmission = child(header, 'DatiTrasmissione');

  return {
    format: text(transmission, 'FormatoTrasmissione'),
    recipientCode: text(transmission, 'CodiceDestinatario'),
    recipientPec: text(transmission, 'PECDestinatario'),
    seller: readParty(child(header, 'CedentePrestatore')),
    buyer: readParty(child(header, 'CessionarioCommittente')),
    bodies: children(root, 'FatturaElettronicaBody').map(readBody),
  };
};
