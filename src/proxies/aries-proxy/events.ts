import { useQuery } from '@tanstack/react-query';
import { addDays, endOfDay, getUnixTime, startOfDay } from 'date-fns';
import { getEventsBetweenDates } from './api/events';
import { Event, EventsBetweenDatesRequest } from '~/types/aries-proxy/events';

export const EventsQueryKeys = {
  all: ['Events'] as const,
  betweenDates: (params: EventsBetweenDatesRequest) => ['Events', 'between-dates', params] as const,
  upcoming: (fromDate: number, limit: number) => ['Events', 'upcoming', fromDate, limit] as const,
};

/** Days ahead to look at: the endpoint has no limit, so the window grows only when the events are too few. */
const UPCOMING_WINDOWS_IN_DAYS = [30, 120, 365, 1095];

export const useEventsBetweenDates = (params: EventsBetweenDatesRequest) => {
  return useQuery({
    queryKey: EventsQueryKeys.betweenDates(params),
    queryFn: async () => (await getEventsBetweenDates(params)).data,
  });
};

/** Events to do from today on, without duplicates (an event in more groups comes once per group). */
const getEventsToDo = (events: Event[]) => [
  ...new Map(
    events.filter((event) => !event.isRemoved && !event.wasPerformed).map((event) => [event.id, event]),
  ).values(),
];

export const fetchUpcomingEvents = async (from: Date, limit: number) => {
  let events: Event[] = [];

  for (const days of UPCOMING_WINDOWS_IN_DAYS) {
    const { data } = await getEventsBetweenDates({
      fromDate: getUnixTime(startOfDay(from)),
      toDate: getUnixTime(endOfDay(addDays(from, days))),
    });
    events = getEventsToDo(data);
    if (events.length >= limit) break;
  }

  return events
    .sort(
      (left, right) =>
        left.executionDate + left.executionStartTime - (right.executionDate + right.executionStartTime) ||
        left.subject.localeCompare(right.subject),
    )
    .slice(0, limit);
};

export const useUpcomingEvents = (limit: number) => {
  // Same key for the whole day, a new one after midnight.
  const today = startOfDay(new Date());

  return useQuery({
    queryKey: EventsQueryKeys.upcoming(getUnixTime(today), limit),
    queryFn: () => fetchUpcomingEvents(today, limit),
  });
};
