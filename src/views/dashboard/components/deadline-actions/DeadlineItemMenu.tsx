import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import CheckCircleOutlineRoundedIcon from '@mui/icons-material/CheckCircleOutlineRounded';
import NotificationsActiveOutlinedIcon from '@mui/icons-material/NotificationsActiveOutlined';
import OpenInNewRoundedIcon from '@mui/icons-material/OpenInNewRounded';
import PersonOutlineRoundedIcon from '@mui/icons-material/PersonOutlineRounded';
import { Divider, ListItemIcon, ListItemText, Menu, MenuItem, PopoverPosition } from '@mui/material';
import { useModal } from '~/modals/Modal';
import { DashboardQueryKeys } from '~/proxies/aries-proxy/dashboard';
import { useModulePermission } from '~/proxies/aries-proxy/users';
import { RouteConfig } from '~/routes/routeConfig';
import { DashboardTimelineItem } from '~/types/aries-proxy/dashboard';
import { AriesModule } from '~/types/aries-proxy/users';
import DeadlineReminderModal from './DeadlineReminderModal';
import DeadlineTicketStatusModal from './DeadlineTicketStatusModal';
import MaterialReplacementModal from './MaterialReplacementModal';
import PeriodicCheckExecutionModal from './PeriodicCheckExecutionModal';
import SimRenewalModal from './SimRenewalModal';
import { canClose, canRequestReminder, getCloseAction, getCloseActionLabel } from './deadlineActionHelpers';

export type DeadlineItemMenuAnchor = { anchorEl: HTMLElement } | { anchorPosition: PopoverPosition };

interface Props {
  anchor: DeadlineItemMenuAnchor | null;
  item: DashboardTimelineItem | null;
  onClose: () => void;
}

/** Actions of a deadline card, from its "⋮" button or the right click: reminder, closing and links. */
const DeadlineItemMenu = ({ anchor, item, onClose }: Props) => {
  const modal = useModal();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { permission: systemsPermission } = useModulePermission(AriesModule.Systems);
  const { permission: ticketsPermission } = useModulePermission(AriesModule.Tickets);

  if (!item || !anchor) return null;

  const canEditDeadlines = !!systemsPermission?.canEdit;
  const canEditClose = item.type === 'expiring-ticket' ? !!ticketsPermission?.canEdit : canEditDeadlines;
  const isClosable = canClose(item);

  const openReminder = () => {
    onClose();
    void modal.showModal({ component: DeadlineReminderModal, props: { item } });
  };

  const openClose = async () => {
    onClose();
    switch (getCloseAction(item)) {
      case 'periodic-check-execution':
        await modal.showModal({ component: PeriodicCheckExecutionModal, props: { item } });
        break;
      case 'material-replacement':
        await modal.showModal({ component: MaterialReplacementModal, props: { item } });
        break;
      case 'sim-renewal':
        await modal.showModal({ component: SimRenewalModal, props: { item } });
        break;
      case 'ticket-status':
        await modal.showModal({ component: DeadlineTicketStatusModal, props: { ticketId: item.id } });
        // The ticket modal refreshes only the tickets.
        await queryClient.invalidateQueries({ queryKey: DashboardQueryKeys.all });
        break;
    }
  };

  const goTo = (link: string) => {
    onClose();
    void navigate(link);
  };

  const anchorProps =
    'anchorEl' in anchor
      ? { anchorEl: anchor.anchorEl }
      : { anchorReference: 'anchorPosition' as const, anchorPosition: anchor.anchorPosition };

  return (
    <Menu open onClose={onClose} {...anchorProps} slotProps={{ list: { dense: true } }}>
      {canEditDeadlines ? (
        <MenuItem onClick={openReminder} disabled={!canRequestReminder(item)}>
          <ListItemIcon>
            <NotificationsActiveOutlinedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Richiedi invio promemoria…</ListItemText>
        </MenuItem>
      ) : null}
      {canEditClose ? (
        <MenuItem onClick={() => void openClose()} disabled={!isClosable}>
          <ListItemIcon>
            <CheckCircleOutlineRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText secondary={item.isOpen ? undefined : 'Già chiusa'}>{getCloseActionLabel(item)}</ListItemText>
        </MenuItem>
      ) : null}
      {canEditDeadlines || canEditClose ? <Divider /> : null}
      {item.type === 'expiring-ticket' ? (
        <MenuItem onClick={() => goTo(RouteConfig.TicketDetail.buildLink({ ticketId: String(item.id) }))}>
          <ListItemIcon>
            <OpenInNewRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Apri ticket</ListItemText>
        </MenuItem>
      ) : null}
      {item.customerId ? (
        <MenuItem onClick={() => goTo(RouteConfig.CustomerDetail.buildLink({ customerId: String(item.customerId) }))}>
          <ListItemIcon>
            <PersonOutlineRoundedIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Vai al cliente</ListItemText>
        </MenuItem>
      ) : null}
    </Menu>
  );
};

export default DeadlineItemMenu;
