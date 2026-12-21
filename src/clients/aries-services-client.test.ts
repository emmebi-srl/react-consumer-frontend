import { AxiosAdapter, AxiosHeaders, InternalAxiosRequestConfig } from 'axios';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { sendSignedInvoiceToSdI, sendSignedSdICoopBulkDownload } from '~/proxies/aries-proxy/api/invoices';
import { uploadProductPicture } from '~/proxies/aries-proxy/api/products';
import { uploadSupplierInvoicePdf } from '~/proxies/aries-proxy/api/supplier-invoices';
import { uploadTicketAttachment } from '~/proxies/aries-proxy/api/tickets';
import ariesServicesClient from './aries-services-client';

const originalAdapter = ariesServicesClient.defaults.adapter;
let sent: InternalAxiosRequestConfig | undefined;

const captureAdapter: AxiosAdapter = (config) => {
  sent = config;
  return Promise.resolve({ data: {}, status: 200, statusText: 'OK', headers: new AxiosHeaders(), config });
};

describe('ariesServicesClient', () => {
  beforeEach(() => {
    sent = undefined;
    ariesServicesClient.defaults.adapter = captureAdapter;
  });
  afterEach(() => {
    ariesServicesClient.defaults.adapter = originalAdapter;
  });

  const file = new File(['signed content'], 'IT01234567890_00001.xml.p7m');

  it.each([
    ['signed invoice', () => sendSignedInvoiceToSdI(2026, 1, file, false)],
    ['signed bulk download request', () => sendSignedSdICoopBulkDownload(file)],
    ['supplier invoice PDF', () => uploadSupplierInvoicePdf(2026, 1, file)],
    ['ticket attachment', () => uploadTicketAttachment(1, file)],
    ['product picture', () => uploadProductPicture('A1', file)],
  ])('uploads the file as multipart, not as JSON: %s', async (_name, upload) => {
    await upload();
    // With a JSON content type axios turns the FormData into '{"file":{}}' and the server gets no file.
    expect(sent?.data).toBeInstanceOf(FormData);
    const uploaded = (sent?.data as FormData).get('file') as File;
    expect(uploaded.name).toBe(file.name);
    expect(uploaded.size).toBe(file.size);
    expect(String(sent?.headers.getContentType() ?? '')).not.toContain('application/json');
  });

  it('still sends objects as snake_case JSON', async () => {
    await ariesServicesClient.post('test', { someField: 1 });
    expect(sent?.data).toBe('{"some_field":1}');
    expect(String(sent?.headers.getContentType())).toContain('application/json');
  });
});
