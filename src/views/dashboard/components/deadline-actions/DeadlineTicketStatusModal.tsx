import { CircularProgress, Dialog, DialogContent } from '@mui/material';
import { ModalProps } from '~/modals/Modal';
import { useTicketById } from '~/proxies/aries-proxy/tickets';
import TicketStatusModal from '~/views/tickets/components/TicketStatusModal';

interface Props extends ModalProps {
  ticketId: number;
}

/** Loads the ticket of a deadline and opens the "Cambia stato" of the ticket list. */
const DeadlineTicketStatusModal = ({ ticketId, closeModal }: Props) => {
  const ticketQuery = useTicketById(ticketId);
  const ticket = ticketQuery.data;

  if (!ticket) {
    return (
      <Dialog open onClose={() => closeModal()}>
        <DialogContent sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          {ticketQuery.isError || ticketQuery.isSuccess ? 'Ticket non trovato.' : <CircularProgress />}
        </DialogContent>
      </Dialog>
    );
  }

  return <TicketStatusModal ticket={ticket} closeModal={closeModal} />;
};

export default DeadlineTicketStatusModal;
