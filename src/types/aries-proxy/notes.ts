/** Standard texts (`nota`) inserted as rows of quotes: the text is RTF. */
export interface Note {
  id: number;
  name: string;
  /** RTF. */
  notes?: string | null;
  price: number;
  cost: number;
  /** Installation time in minutes. */
  time: number;
  status: number;
  updatedAt?: number | null;
}

export interface NoteList {
  notes: Note[];
}
