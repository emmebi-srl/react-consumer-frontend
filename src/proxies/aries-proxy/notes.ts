import { useQuery } from '@tanstack/react-query';
import { getNotes } from './api/notes';

export const NoteQueryKeys = {
  all: ['Notes'] as const,
};

/** Standard texts of quotes: they rarely change, so they are kept for the session. */
export const useNotes = (enabled = true) =>
  useQuery({
    queryKey: NoteQueryKeys.all,
    queryFn: async () => (await getNotes()).data.notes,
    staleTime: 10 * 60 * 1000,
    enabled,
  });
