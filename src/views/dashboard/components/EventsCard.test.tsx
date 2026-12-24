import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { addDays } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { getEventsBetweenDates } from '~/proxies/aries-proxy/api/events';
import { fetchUpcomingEvents } from '~/proxies/aries-proxy/events';
import { Event } from '~/types/aries-proxy/events';
import EventsCard from './EventsCard';

vi.mock('~/proxies/aries-proxy/api/events', () => ({ getEventsBetweenDates: vi.fn() }));

// Backend dates carry the local calendar day encoded as UTC.
const toTimestamp = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 1000;

const createEvent = (id: number, daysFromToday: number, overrides: Partial<Event> = {}) =>
  ({
    id,
    subject: `Evento ${id}`,
    description: '',
    eventTypeId: 1,
    wasPerformed: false,
    isRemoved: false,
    executionDate: toTimestamp(addDays(new Date(), daysFromToday)),
    executionStartTime: 0,
    executionEndTime: 0,
    ...overrides,
  }) as Event;

const mockEvents = (events: Event[]) =>
  vi
    .mocked(getEventsBetweenDates)
    .mockResolvedValue({ data: events } as Awaited<ReturnType<typeof getEventsBetweenDates>>);

const renderCard = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <EventsCard />
    </QueryClientProvider>,
  );

describe('EventsCard', () => {
  beforeEach(() => vi.mocked(getEventsBetweenDates).mockReset());

  it('opens on the upcoming events, in order and with their dates highlighted', async () => {
    mockEvents([
      createEvent(3, 5),
      createEvent(2, 1),
      createEvent(1, 0, { executionStartTime: 9 * 3600, executionEndTime: 10 * 3600 }),
    ]);
    renderCard();

    const cards = within(await screen.findByRole('list', { name: 'Prossimi eventi' })).getAllByRole('listitem');
    expect(cards).toHaveLength(3);
    expect(cards[0]?.textContent).toContain('Oggi');
    expect(cards[0]?.textContent).toContain('09:00 - 10:00');
    expect(cards[1]?.textContent).toContain('Domani');
    expect(cards[2]?.textContent).toContain('Tra 5 giorni');
  });

  it('switches to the weekly calendar and back', async () => {
    mockEvents([]);
    renderCard();
    expect(await screen.findByText('Nessun evento in programma.')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Calendario settimanale' }));
    expect(screen.getByRole('heading', { name: 'Calendario settimanale' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Prossimi eventi' }));
    expect(screen.getByRole('heading', { name: 'Prossimi eventi' })).toBeTruthy();
  });
});

describe('fetchUpcomingEvents', () => {
  beforeEach(() => vi.mocked(getEventsBetweenDates).mockReset());

  it('stops at the first window with enough events and applies the limit', async () => {
    mockEvents(Array.from({ length: 30 }, (_, index) => createEvent(index + 1, 30 - index)));

    const events = await fetchUpcomingEvents(new Date(), 25);
    expect(events).toHaveLength(25);
    expect(events[0]?.id).toBe(30);
    expect(getEventsBetweenDates).toHaveBeenCalledTimes(1);
  });

  it('widens the window when the events are few, without removed, performed or duplicated ones', async () => {
    mockEvents([
      createEvent(1, 1),
      createEvent(1, 1),
      createEvent(2, 2, { isRemoved: true }),
      createEvent(3, 3, { wasPerformed: true }),
    ]);

    expect((await fetchUpcomingEvents(new Date(), 25)).map((event) => event.id)).toEqual([1]);
    expect(getEventsBetweenDates).toHaveBeenCalledTimes(4);
  });
});
