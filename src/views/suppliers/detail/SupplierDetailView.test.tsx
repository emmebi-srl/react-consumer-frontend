import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ModalProvider } from '~/modals/Modal';
import * as api from '~/proxies/aries-proxy/api/suppliers';
import { Supplier } from '~/types/aries-proxy/suppliers';
import SupplierDetailView from './SupplierDetailView';

const permission = { isEnabled: true, canInsert: true, canEdit: true, canDelete: true };
vi.mock('~/proxies/aries-proxy/users', () => ({ useModulePermission: () => ({ permission }) }));
vi.mock('~/hooks/useSnackbar', () => ({ default: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('~/hooks/useExceptionLogger', () => ({ default: () => ({ captureException: vi.fn() }) }));
vi.mock('~/proxies/aries-proxy/api/suppliers');

const supplier: Supplier = {
  id: 5,
  companyName: 'Rossi Srl',
  statusId: 'cllime',
  status: 'ATTIVO',
  supplierTypeId: 1,
  relationshipTypeId: 1,
  contacts: [
    { contactId: 1, supplierId: 5, phone: '0721111', isMain: true },
    { contactId: 2, supplierId: 5, name: 'Mario Bianchi', figureId: 3, isMain: false },
  ],
  destinations: [{ destinationId: 1, supplierId: 5, description: 'Sede Principale', isMain: true, isActive: true }],
  banks: [{ supplierId: 5, branchId: 7, bankName: 'Banca Prova', iban: 'IT60X' }],
  brands: [{ supplierId: 5, brandId: 'AIPS', brandName: 'Marca Prova', discount: 10 }],
  notes: [{ supplierId: 5, noteId: 1, title: 'Orari', text: 'Chiuso il lunedì' }],
};

const response = <T,>(data: T) => Promise.resolve({ data } as never);

const renderView = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={['/suppliers/5']}>
        <ModalProvider>
          <Routes>
            <Route path="/suppliers/:supplierId" element={<SupplierDetailView />} />
          </Routes>
        </ModalProvider>
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('SupplierDetailView', () => {
  beforeEach(() => {
    permission.canEdit = true;
    permission.canDelete = true;
    vi.mocked(api.getSupplierById).mockImplementation(() => response({ suppliers: [supplier] }));
    vi.mocked(api.updateSupplier).mockImplementation(() => response({ suppliers: [supplier] }));
    vi.mocked(api.saveSupplierNote).mockImplementation(() => response(undefined));
    vi.mocked(api.getSupplierLookups).mockImplementation(() =>
      response({
        statuses: [{ id: 'cllime', name: 'ATTIVO' }],
        types: [{ id: 1, name: 'PREFERENZIALE' }],
        relationshipTypes: [{ id: 1, name: 'PREFERENZIALE' }],
        paymentConditions: [],
        vatTypes: [],
        activities: [],
        figures: [{ id: 3, name: 'Titolare' }],
        brands: [],
        noteTitles: ['Orari'],
      }),
    );
  });

  it('shows the main contact in the form and the other lists in their tables', async () => {
    renderView();
    expect(await screen.findByDisplayValue('0721111')).toBeTruthy();
    for (const text of ['Mario Bianchi', 'Sede Principale', 'Banca Prova', 'Marca Prova', 'Chiuso il lunedì']) {
      expect(screen.getByText(text)).toBeTruthy();
    }
  });

  it('saves only the changed sections', async () => {
    renderView();
    fireEvent.change(await screen.findByLabelText('Ragione sociale 2'), { target: { value: 'Filiale' } });
    fireEvent.click(await screen.findByText('Salva modifiche'));

    await waitFor(() => expect(api.updateSupplier).toHaveBeenCalled());
    const [id, model] = vi.mocked(api.updateSupplier).mock.lastCall!;
    expect(id).toBe(5);
    expect(model).toMatchObject({ companyName: 'Rossi Srl', companyName2: 'Filiale', statusId: 'cllime' });
    expect(model.mainContact).toBeUndefined();
    expect(model.mainDestination).toBeUndefined();
  });

  it('adds a note from its dialog without saving the supplier form', async () => {
    vi.mocked(api.updateSupplier).mockClear();
    renderView();
    fireEvent.click(await screen.findByText('Aggiungi nota'));
    fireEvent.change(await screen.findByLabelText(/Titolo/), { target: { value: 'Consegne' } });
    fireEvent.change(screen.getByLabelText('Testo'), { target: { value: 'Solo mattina' } });
    fireEvent.click(screen.getByText('Salva'));

    await waitFor(() =>
      expect(api.saveSupplierNote).toHaveBeenCalledWith(5, undefined, { title: 'Consegne', text: 'Solo mattina' }),
    );
    expect(api.updateSupplier).not.toHaveBeenCalled();
  });

  it('is read only without the edit permission', async () => {
    permission.canEdit = false;
    permission.canDelete = false;
    renderView();
    expect((await screen.findByLabelText<HTMLInputElement>('Ragione sociale 2')).disabled).toBe(true);
    expect(screen.queryByText('Aggiungi contatto')).toBeNull();
    expect(screen.queryByLabelText('Modifica')).toBeNull();
    expect(screen.queryByText('Elimina')).toBeNull();
  });
});
