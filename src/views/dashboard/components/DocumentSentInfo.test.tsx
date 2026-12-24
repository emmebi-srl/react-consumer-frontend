import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import DocumentSentInfo from './DocumentSentInfo';

const timestamp = (year: number, month: number, day: number) => Date.UTC(year, month - 1, day, 23, 30) / 1000;

describe('DocumentSentInfo', () => {
  it('shows when the document and the last statement were sent', () => {
    render(
      <DocumentSentInfo feminine isSent sentAt={timestamp(2026, 7, 27)} lastStatementSentAt={timestamp(2026, 9, 5)} />,
    );
    expect(screen.getByText('Inviata il 27/07/2026')).toBeTruthy();
    expect(screen.getByText('Estratto conto del 05/09/2026')).toBeTruthy();
  });

  it('shows a document marked as sent without a date', () => {
    render(<DocumentSentInfo isSent sentAt={null} />);
    expect(screen.getByText('Inviato')).toBeTruthy();
    expect(screen.queryByText(/Estratto conto/)).toBeNull();
  });

  it('shows a document not sent', () => {
    render(<DocumentSentInfo isSent={false} />);
    expect(screen.getByText('Non inviato')).toBeTruthy();
  });

  it('shows an internal report instead of not sent', () => {
    render(<DocumentSentInfo isSent={false} isInternal />);
    expect(screen.getByText('Rapporto interno')).toBeTruthy();
    expect(screen.queryByText('Non inviato')).toBeNull();
  });

  it('shows nothing when the backend does not return the data', () => {
    const { container } = render(<DocumentSentInfo />);
    expect(container.childElementCount).toBe(0);
  });
});
