import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import AssistantMarkdown, { assistantUrlTransform } from './AssistantMarkdown';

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

  it('renders phone and email links that open the phone or the mail client', () => {
    render(
      <AssistantMarkdown
        content={
          'Chiama [0423 123456](tel:+39-0423-123456) o scrivi a [info@esempio.it](mailto:info@esempio.it) o a altro@esempio.it'
        }
      />,
    );

    const phone = screen.getByRole('link', { name: '0423 123456' });
    expect(phone.getAttribute('href')).toBe('tel:+390423123456');
    expect(phone.getAttribute('target')).toBeNull();
    expect(screen.getByRole('link', { name: 'info@esempio.it' }).getAttribute('href')).toBe('mailto:info@esempio.it');
    expect(screen.getByRole('link', { name: 'altro@esempio.it' }).getAttribute('href')).toBe('mailto:altro@esempio.it');
  });

  it('keeps only digits in tel links and drops the other unsafe ones', () => {
    expect(assistantUrlTransform('tel:+39 (0423) 12.34.56')).toBe('tel:+390423123456');
    expect(assistantUrlTransform('tel:javascript:alert(1)')).toBe('');
    expect(assistantUrlTransform('tel:abc')).toBe('');
    expect(assistantUrlTransform('javascript:alert(1)')).toBe('');
    expect(assistantUrlTransform('https://example.com')).toBe('https://example.com');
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
