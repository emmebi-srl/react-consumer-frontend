import ariesServicesClient from '~/clients/aries-services-client';
import { NoteList } from '~/types/aries-proxy/notes';

export const getNotes = () => ariesServicesClient.get<NoteList>('notes');
