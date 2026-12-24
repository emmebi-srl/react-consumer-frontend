import { differenceInCalendarDays } from 'date-fns';
import { Event as AriesEvent } from '~/types/aries-proxy/events';
import { getDateByUnixtimestamp } from '~/utils/datetime-utils';

const eventColors = ['#2563EB', '#00897B', '#D14343', '#7E57C2', '#E0A100', '#546E7A'];

export const capitalize = (value: string) => (value ? value.charAt(0).toUpperCase() + value.slice(1) : value);

export const abbreviateEventSubject = (subject: string) =>
  subject.replace(/^Scadenza\b/i, 'Scad.').replace(/^Promemoria\b/i, 'Prom.');

export const getEventColor = (event: AriesEvent) =>
  eventColors[Math.abs(event.eventTypeId) % eventColors.length] ?? '#2563EB';

const formatEventTime = (seconds: number) => {
  const normalizedSeconds = Math.max(0, seconds);
  const hours = Math.floor(normalizedSeconds / 3600);
  const minutes = Math.floor((normalizedSeconds % 3600) / 60);

  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
};

export const formatEventTimeRange = (event: AriesEvent) => {
  if (!event.executionStartTime && !event.executionEndTime) {
    return '';
  }

  const startTime = formatEventTime(event.executionStartTime);
  const endTime = event.executionEndTime > event.executionStartTime ? formatEventTime(event.executionEndTime) : '';

  return endTime ? `${startTime} - ${endTime}` : startTime;
};

export const getEventDate = (event: AriesEvent) => getDateByUnixtimestamp({ unixTimestamp: event.executionDate });

const getEventSortTime = (event: AriesEvent) => getEventDate(event).getTime() + event.executionStartTime * 1000;

export const compareEvents = (left: AriesEvent, right: AriesEvent) =>
  getEventSortTime(left) - getEventSortTime(right) || left.subject.localeCompare(right.subject);

export const getRelativeDayLabel = (date: Date, today: Date) => {
  const days = differenceInCalendarDays(date, today);

  if (days === 0) return 'Oggi';
  if (days === 1) return 'Domani';
  return `Tra ${days} giorni`;
};
