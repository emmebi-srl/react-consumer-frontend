import { useState } from 'react';
import CalendarViewWeekRoundedIcon from '@mui/icons-material/CalendarViewWeekRounded';
import ViewCarouselRoundedIcon from '@mui/icons-material/ViewCarouselRounded';
import { ToggleButton, ToggleButtonGroup, Tooltip } from '@mui/material';
import UpcomingEventsCard from './UpcomingEventsCard';
import WeeklyEventsCard from './WeeklyEventsCard';

type EventsView = 'upcoming' | 'weekly';

const EventsCard = () => {
  const [view, setView] = useState<EventsView>('upcoming');

  const viewSwitch = (
    <ToggleButtonGroup
      exclusive
      aria-label="Vista eventi"
      onChange={(_, value: EventsView | null) => value && setView(value)}
      size="small"
      value={view}
    >
      <Tooltip title="Prossimi eventi">
        <ToggleButton aria-label="Prossimi eventi" value="upcoming">
          <ViewCarouselRoundedIcon fontSize="small" />
        </ToggleButton>
      </Tooltip>
      <Tooltip title="Calendario settimanale">
        <ToggleButton aria-label="Calendario settimanale" value="weekly">
          <CalendarViewWeekRoundedIcon fontSize="small" />
        </ToggleButton>
      </Tooltip>
    </ToggleButtonGroup>
  );

  return view === 'upcoming' ? (
    <UpcomingEventsCard viewSwitch={viewSwitch} />
  ) : (
    <WeeklyEventsCard viewSwitch={viewSwitch} />
  );
};

export default EventsCard;
