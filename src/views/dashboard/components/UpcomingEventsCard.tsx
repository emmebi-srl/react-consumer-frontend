import { ReactNode, useRef } from 'react';
import { format, isSameDay, isSameYear } from 'date-fns';
import { it } from 'date-fns/locale';
import ChevronLeftRoundedIcon from '@mui/icons-material/ChevronLeftRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import EventNoteRoundedIcon from '@mui/icons-material/EventNoteRounded';
import ScheduleRoundedIcon from '@mui/icons-material/ScheduleRounded';
import {
  Alert,
  Box,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  IconButton,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useUpcomingEvents } from '~/proxies/aries-proxy/events';
import { Event as AriesEvent } from '~/types/aries-proxy/events';
import EventDescription from './EventDescription';
import {
  abbreviateEventSubject,
  capitalize,
  formatEventTimeRange,
  getEventColor,
  getEventDate,
  getRelativeDayLabel,
} from './eventHelpers';

const UPCOMING_EVENTS_LIMIT = 25;

interface UpcomingEventsCardProps {
  viewSwitch?: ReactNode;
}

const UpcomingEventItem = ({ event, today }: { event: AriesEvent; today: Date }) => {
  const color = getEventColor(event);
  const date = getEventDate(event);
  const isToday = isSameDay(date, today);
  const timeRange = formatEventTimeRange(event);

  return (
    <Box
      component="li"
      sx={{
        bgcolor: 'background.paper',
        border: 1,
        borderColor: isToday ? 'primary.main' : 'divider',
        borderRadius: 1,
        display: 'flex',
        flex: '0 0 auto',
        flexDirection: 'column',
        overflow: 'hidden',
        scrollSnapAlign: 'start',
        width: { sm: 270, xs: 'min(270px, 82%)' },
      }}
    >
      <Box
        sx={{
          alignItems: 'center',
          bgcolor: isToday ? 'primary.main' : alpha(color, 0.12),
          color: isToday ? 'primary.contrastText' : 'text.primary',
          display: 'flex',
          gap: 1.25,
          px: 1.5,
          py: 1,
        }}
      >
        <Typography component="span" sx={{ fontSize: 34, fontWeight: 800, lineHeight: 1 }}>
          {format(date, 'd')}
        </Typography>
        <Box sx={{ flex: '1 1 auto', minWidth: 0 }}>
          <Typography variant="subtitle2" sx={{ fontWeight: 800, lineHeight: 1.25 }}>
            {capitalize(format(date, 'EEEE', { locale: it }))}
          </Typography>
          <Typography variant="caption" sx={{ display: 'block', lineHeight: 1.25 }}>
            {capitalize(format(date, isSameYear(date, today) ? 'MMMM' : 'MMMM yyyy', { locale: it }))}
          </Typography>
        </Box>
        <Chip
          label={getRelativeDayLabel(date, today)}
          size="small"
          sx={{ bgcolor: 'background.paper', color: 'text.primary', flexShrink: 0, fontWeight: 700 }}
        />
      </Box>

      <Stack spacing={0.75} sx={{ borderLeft: 4, borderLeftColor: color, flex: '1 1 auto', p: 1.5 }}>
        {timeRange ? (
          <Stack direction="row" spacing={0.5} sx={{ alignItems: 'center', color: 'text.secondary' }}>
            <ScheduleRoundedIcon sx={{ fontSize: 16 }} />
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {timeRange}
            </Typography>
          </Stack>
        ) : null}
        <Typography title={event.subject} variant="subtitle2" sx={{ fontWeight: 800, overflowWrap: 'anywhere' }}>
          {abbreviateEventSubject(event.subject)}
        </Typography>
        {event.description ? (
          <Typography
            component="div"
            variant="caption"
            sx={{
              color: 'text.secondary',
              maxHeight: 130,
              overflowWrap: 'anywhere',
              overflowY: 'auto',
              whiteSpace: 'pre-wrap',
            }}
          >
            <EventDescription text={event.description} />
          </Typography>
        ) : null}
      </Stack>
    </Box>
  );
};

const UpcomingEventsCard = ({ viewSwitch }: UpcomingEventsCardProps) => {
  const scrollerRef = useRef<HTMLUListElement>(null);
  const eventsQuery = useUpcomingEvents(UPCOMING_EVENTS_LIMIT);
  const events = eventsQuery.data ?? [];
  const today = new Date();

  const scrollEvents = (direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    scroller?.scrollBy({ behavior: 'smooth', left: direction * scroller.clientWidth * 0.8 });
  };

  return (
    <Card variant="outlined">
      <CardContent sx={{ p: { md: 3, xs: 2 } }}>
        <Box
          sx={{
            alignItems: { md: 'center', xs: 'stretch' },
            display: 'flex',
            flexDirection: { md: 'row', xs: 'column' },
            gap: 2,
            justifyContent: 'space-between',
            mb: 2,
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: 'center' }}>
              <EventNoteRoundedIcon color="primary" fontSize="small" />
              <Typography variant="h5">Prossimi eventi</Typography>
            </Stack>
            <Typography variant="body2" sx={{ color: 'text.secondary', fontWeight: 700, mt: 0.5 }}>
              {`Da oggi, ${format(today, 'd MMMM yyyy', { locale: it })}`}
            </Typography>
          </Box>

          <Stack
            direction="row"
            spacing={0.75}
            sx={{ alignItems: 'center', alignSelf: { md: 'center', xs: 'flex-end' } }}
          >
            <Tooltip title="Scorri indietro">
              <IconButton aria-label="Scorri indietro" onClick={() => scrollEvents(-1)}>
                <ChevronLeftRoundedIcon />
              </IconButton>
            </Tooltip>
            <Tooltip title="Scorri avanti">
              <IconButton aria-label="Scorri avanti" onClick={() => scrollEvents(1)}>
                <ChevronRightRoundedIcon />
              </IconButton>
            </Tooltip>
            {viewSwitch}
          </Stack>
        </Box>

        {eventsQuery.isLoading ? (
          <Box sx={{ alignItems: 'center', display: 'flex', justifyContent: 'center', minHeight: 200 }}>
            <CircularProgress />
          </Box>
        ) : null}

        {eventsQuery.isError ? <Alert severity="error">Non sono riuscito a caricare i prossimi eventi.</Alert> : null}

        {eventsQuery.isSuccess && events.length === 0 ? (
          <Alert severity="info">Nessun evento in programma.</Alert>
        ) : null}

        {events.length > 0 ? (
          <Box
            ref={scrollerRef}
            aria-label="Prossimi eventi"
            component="ul"
            tabIndex={0}
            sx={{
              display: 'flex',
              gap: 1.5,
              listStyle: 'none',
              m: 0,
              overflowX: 'auto',
              p: 0,
              pb: 1,
              scrollSnapType: 'x proximity',
            }}
          >
            {events.map((event) => (
              <UpcomingEventItem key={event.id} event={event} today={today} />
            ))}
          </Box>
        ) : null}
      </CardContent>
    </Card>
  );
};

export default UpcomingEventsCard;
