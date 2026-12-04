import { describe, expect, it } from 'vitest';
import { parseFatturaPa } from './fatturaPa';

const xml = `<?xml version="1.0" encoding="utf-8"?>
<?xml-stylesheet type="text/xsl" href="http://www.fatturapa.gov.it/foglio.xsl"?>
<p:FatturaElettronica versione="FPR12" xmlns:p="http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2">
  <FatturaElettronicaHeader>
    <DatiTrasmissione>
      <IdTrasmittente><IdPaese>IT</IdPaese><IdCodice>01234567890</IdCodice></IdTrasmittente>
      <ProgressivoInvio>00002</ProgressivoInvio>
      <FormatoTrasmissione>FPR12</FormatoTrasmissione>
      <CodiceDestinatario>F6FFNHY</CodiceDestinatario>
    </DatiTrasmissione>
    <CedentePrestatore>
      <DatiAnagrafici>
        <IdFiscaleIVA><IdPaese>IT</IdPaese><IdCodice>01234567890</IdCodice></IdFiscaleIVA>
        <Anagrafica><Denominazione>ALFA SRL</Denominazione></Anagrafica>
        <RegimeFiscale>RF01</RegimeFiscale>
      </DatiAnagrafici>
      <Sede><Indirizzo>VIA ROMA 1</Indirizzo><CAP>31100</CAP><Comune>Treviso</Comune><Provincia>TV</Provincia><Nazione>IT</Nazione></Sede>
    </CedentePrestatore>
    <CessionarioCommittente>
      <DatiAnagrafici>
        <CodiceFiscale>RSSMRA80A01L407X</CodiceFiscale>
        <Anagrafica><Nome>MARIO</Nome><Cognome>ROSSI</Cognome></Anagrafica>
      </DatiAnagrafici>
      <Sede><Indirizzo>VIA DI PROVA</Indirizzo><NumeroCivico>1</NumeroCivico><CAP>31100</CAP><Comune>Treviso</Comune><Nazione>IT</Nazione></Sede>
    </CessionarioCommittente>
  </FatturaElettronicaHeader>
  <FatturaElettronicaBody>
    <DatiGenerali>
      <DatiGeneraliDocumento>
        <TipoDocumento>TD01</TipoDocumento>
        <Divisa>EUR</Divisa>
        <Data>2026-12-04</Data>
        <Numero>2026/2</Numero>
        <ImportoTotaleDocumento>187.58</ImportoTotaleDocumento>
        <Causale>Fattura di test</Causale>
      </DatiGeneraliDocumento>
    </DatiGenerali>
    <DatiBeniServizi>
      <DettaglioLinee>
        <NumeroLinea>1</NumeroLinea>
        <Descrizione>MATERIALE</Descrizione>
        <Quantita>3.00</Quantita>
        <UnitaMisura>PZ</UnitaMisura>
        <PrezzoUnitario>12.50</PrezzoUnitario>
        <ScontoMaggiorazione><Tipo>SC</Tipo><Percentuale>10.00</Percentuale></ScontoMaggiorazione>
        <PrezzoTotale>33.75</PrezzoTotale>
        <AliquotaIVA>22.00</AliquotaIVA>
      </DettaglioLinee>
      <DatiRiepilogo>
        <AliquotaIVA>22.00</AliquotaIVA>
        <ImponibileImporto>33.75</ImponibileImporto>
        <Imposta>7.43</Imposta>
        <EsigibilitaIVA>I</EsigibilitaIVA>
      </DatiRiepilogo>
    </DatiBeniServizi>
    <DatiPagamento>
      <CondizioniPagamento>TP02</CondizioniPagamento>
      <DettaglioPagamento>
        <ModalitaPagamento>MP05</ModalitaPagamento>
        <DataScadenzaPagamento>2026-12-31</DataScadenzaPagamento>
        <ImportoPagamento>41.18</ImportoPagamento>
        <IBAN>IT60X0542811101000000123456</IBAN>
      </DettaglioPagamento>
    </DatiPagamento>
    <Allegati><NomeAttachment>FATTURA 2 del 04-12-2026.pdf</NomeAttachment><Attachment>AA==</Attachment></Allegati>
  </FatturaElettronicaBody>
</p:FatturaElettronica>`;

describe('parseFatturaPa', () => {
  it('reads transmission data and parties', () => {
    const invoice = parseFatturaPa(xml);

    expect(invoice.format).toBe('FPR12');
    expect(invoice.recipientCode).toBe('F6FFNHY');
    expect(invoice.seller).toEqual({
      name: 'ALFA SRL',
      vatNumber: 'IT01234567890',
      taxCode: undefined,
      address: 'VIA ROMA 1, 31100 Treviso (TV), IT',
    });
    expect(invoice.buyer.name).toBe('MARIO ROSSI');
    expect(invoice.buyer.vatNumber).toBeUndefined();
    expect(invoice.buyer.taxCode).toBe('RSSMRA80A01L407X');
    expect(invoice.buyer.address).toBe('VIA DI PROVA 1, 31100 Treviso, IT');
  });

  it('reads the body: lines, summaries, payments and attachments', () => {
    const [body] = parseFatturaPa(xml).bodies;

    expect(body).toMatchObject({
      documentType: 'TD01',
      number: '2026/2',
      date: '2026-12-04',
      total: '187.58',
      causals: ['Fattura di test'],
      paymentCondition: 'TP02',
      attachments: ['FATTURA 2 del 04-12-2026.pdf'],
    });
    expect(body?.lines).toEqual([
      {
        number: '1',
        description: 'MATERIALE',
        quantity: '3.00',
        unit: 'PZ',
        unitPrice: '12.50',
        discounts: ['-10.00%'],
        total: '33.75',
        vatRate: '22.00',
        nature: undefined,
      },
    ]);
    expect(body?.summaries[0]).toMatchObject({ vatRate: '22.00', taxableAmount: '33.75', tax: '7.43' });
    expect(body?.payments).toEqual([
      { method: 'MP05', dueDate: '2026-12-31', amount: '41.18', iban: 'IT60X0542811101000000123456' },
    ]);
  });

  it('refuses a file that is not a FatturaPA', () => {
    expect(() => parseFatturaPa('<html><body/></html>')).toThrow();
    expect(() => parseFatturaPa('not xml')).toThrow();
  });
});
