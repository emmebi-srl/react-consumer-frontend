import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AssistantMarkdown from './AssistantMarkdown';

describe('AssistantMarkdown', () => {
  it('renders bold text, lists and tables', () => {
    const content = [
      'Fatture **scadute** del cliente:',
      '',
      '- prima',
      '- seconda',
      '',
      '| Fattura | Importo |',
      '|---|---:|',
      '| 12/2026 | 1.234,56 € |',
    ].join('\n');

    const { container } = render(<AssistantMarkdown content={content} />);

    expect(screen.getByText('scadute').tagName).toBe('STRONG');
    expect(container.querySelectorAll('li')).toHaveLength(2);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByRole('columnheader', { name: 'Fattura' })).toBeTruthy();
    expect(screen.getByRole('cell', { name: '1.234,56 €' })).toBeTruthy();
  });

  it('never renders raw HTML or loads images', () => {
    const { container } = render(
      <AssistantMarkdown
        content={'<b>html</b> <img src="https://example.com/a.png">\n\n![testo alt](https://example.com/b.png)'}
      />,
    );

    expect(container.querySelector('b')).toBeNull();
    expect(container.querySelector('img')).toBeNull();
    expect(screen.getByText(/testo alt/)).toBeTruthy();
  });
});
