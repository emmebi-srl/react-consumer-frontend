import { StrictMode } from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { buildReportGroupLink } from './reportGroupLink';
import { useActiveId } from './state';
import { useOpenLinkedReportGroup } from './useOpenLinkedReportGroup';

const Probe = () => {
  useOpenLinkedReportGroup();
  const activeId = useActiveId();
  const { pathname, search } = useLocation();
  return <div>{`${activeId} ${pathname}${search}`}</div>;
};

const open = () =>
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[buildReportGroupLink({ id: 12, year: 2026 })]}>
        <Probe />
      </MemoryRouter>
    </StrictMode>,
  );

describe('useOpenLinkedReportGroup', () => {
  it('opens the report group and keeps it open when the same link is followed again', () => {
    const { unmount } = open();
    expect(screen.getByText('2026:12 /report-groups')).toBeTruthy();
    unmount();

    open();
    expect(screen.getByText('2026:12 /report-groups')).toBeTruthy();
  });
});
