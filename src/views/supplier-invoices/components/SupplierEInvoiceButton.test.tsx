import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SupplierInvoice } from '~/types/aries-proxy/supplier-invoices';
import SupplierEInvoiceButton from './SupplierEInvoiceButton';

const { showModal } = vi.hoisted(() => ({ showModal: vi.fn(() => Promise.resolve({ action: 'CLOSE' })) }));
vi.mock('~/modals/Modal', () => ({ useModal: () => ({ showModal }) }));
vi.mock('./SupplierEInvoiceModal', () => ({ default: () => null }));

const invoice = (eInvoiceFileName: string | null) =>
  ({ id: 7, year: 2026, supplierInvoiceCode: '123/A', eInvoiceFileName }) as SupplierInvoice;

describe('SupplierEInvoiceButton', () => {
  beforeEach(() => showModal.mockClear());

  it('opens the invoice without triggering the row', () => {
    const onRow = vi.fn();
    render(
      <div onClick={onRow} onDoubleClick={onRow}>
        <SupplierEInvoiceButton invoice={invoice('IT01_a.xml')} />
      </div>,
    );
    const button = screen.getByRole('button', { name: 'Visualizza fattura elettronica' });
    fireEvent.click(button);
    fireEvent.doubleClick(button);
    expect(showModal).toHaveBeenCalledWith(
      expect.objectContaining({
        props: expect.objectContaining({ source: { type: 'invoice', year: 2026, id: 7 } }) as unknown,
      }),
    );
    expect(onRow).not.toHaveBeenCalled();
  });

  it('shows nothing without an electronic invoice', () => {
    render(<SupplierEInvoiceButton invoice={invoice(null)} />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});
