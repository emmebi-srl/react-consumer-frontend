/**
 * Reads a server-sent events body and calls onData with the data of each event, in order (several "data:" lines of
 * one event are joined with a new line). Other fields (event, id, retry) and comments are ignored. Resolves when the
 * stream ends; an exception thrown by onData stops the reading and is thrown again.
 */
export const readServerSentEvents = async (
  stream: ReadableStream<Uint8Array>,
  onData: (data: string) => void,
): Promise<void> => {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const flushEvent = (block: string) => {
    const data = block
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice('data:'.length).replace(/^ /, ''));
    if (data.length) onData(data.join('\n'));
  };

  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += done ? decoder.decode() : decoder.decode(value, { stream: true });
      buffer = buffer.replace(/\r\n?/g, '\n');

      let end = buffer.indexOf('\n\n');
      while (end >= 0) {
        flushEvent(buffer.slice(0, end));
        buffer = buffer.slice(end + 2);
        end = buffer.indexOf('\n\n');
      }

      if (done) {
        if (buffer.trim()) flushEvent(buffer);
        return;
      }
    }
  } finally {
    // Stops the download when onData throws or the caller stops early.
    void reader.cancel().catch(() => undefined);
  }
};
