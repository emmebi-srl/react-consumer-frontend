import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ManualSignatureModal from '.';

const setup = (overrides: Partial<React.ComponentProps<typeof ManualSignatureModal>> = {}) => {
  const props = {
    title: 'Firma e invia',
    download: vi.fn(() => Promise.resolve('IT01234567890_26001.xml')),
    upload: vi.fn(() => Promise.resolve()),
    uploadLabel: 'Carica e invia al SdI',
    closeModal: vi.fn(),
    ...overrides,
  };
  render(<ManualSignatureModal {...props} />);
  return props;
};

const chooseFile = async (name: string) => {
  const input = document.querySelector<HTMLInputElement>('input[type="file"]');
  if (!input) throw new Error('file input missing');
  await userEvent.upload(input, new File(['signed'], name), { applyAccept: false });
};

describe('ManualSignatureModal', () => {
  it('downloads the file, uploads the signed one and closes as SIGNED', async () => {
    const props = setup();
    const send = screen.getByRole<HTMLButtonElement>('button', { name: 'Carica e invia al SdI' });
    expect(send.disabled).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: 'Scarica' }));
    expect(props.download).toHaveBeenCalledTimes(1);
    expect(await screen.findByText('IT01234567890_26001.xml')).toBeTruthy();

    await chooseFile('IT01234567890_26001.xml.p7m');
    expect(screen.queryByText(/non termina con .p7m/)).toBeNull();
    expect(send.disabled).toBe(false);
    await userEvent.click(send);

    await waitFor(() => expect(props.closeModal).toHaveBeenCalledWith({ action: 'SIGNED' }));
    expect(props.upload).toHaveBeenCalledWith(expect.objectContaining({ name: 'IT01234567890_26001.xml.p7m' }));
  });

  it('warns about a file that is not a .p7m', async () => {
    setup();
    await chooseFile('IT01234567890_26001.xml');
    expect(screen.getByText(/non termina con .p7m/)).toBeTruthy();
  });

  it('shows the server error and stays open', async () => {
    const props = setup({
      upload: vi.fn(() =>
        Promise.reject(
          Object.assign(new Error('400'), {
            isAxiosError: true,
            response: { status: 400, data: { message: 'Il file firmato non corrisponde a questa fattura.' } },
          }),
        ),
      ),
    });
    await chooseFile('altro.xml.p7m');
    await userEvent.click(screen.getByRole('button', { name: 'Carica e invia al SdI' }));

    expect(await screen.findByText(/Non sono riuscito|non corrisponde/)).toBeTruthy();
    expect(props.closeModal).not.toHaveBeenCalled();
  });
});
