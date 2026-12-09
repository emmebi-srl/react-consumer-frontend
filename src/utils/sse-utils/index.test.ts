import { describe, expect, it } from 'vitest';
import { readServerSentEvents } from '.';

const streamOf = (...chunks: string[]) => {
  const encoder = new TextEncoder();
  return new ReadableStream<Uint8Array>({
    start(controller) {
      chunks.forEach((chunk) => controller.enqueue(encoder.encode(chunk)));
      controller.close();
    },
  });
};

const readAll = async (stream: ReadableStream<Uint8Array>) => {
  const events: string[] = [];
  await readServerSentEvents(stream, (data) => events.push(data));
  return events;
};

describe('readServerSentEvents', () => {
  it('reads events split across chunks', async () => {
    expect(await readAll(streamOf('data: {"a"', ':1}\n', '\ndata: two\n\n'))).toEqual(['{"a":1}', 'two']);
  });

  it('ignores comments and other fields, joins multi-line data', async () => {
    expect(await readAll(streamOf(': keep-alive\n\nevent: x\nid: 1\ndata: a\ndata: b\n\n'))).toEqual(['a\nb']);
  });

  it('accepts CRLF line endings and a last event without the blank line', async () => {
    expect(await readAll(streamOf('data: one\r\n\r\ndata: two'))).toEqual(['one', 'two']);
  });

  it('decodes a multi-byte character split between chunks', async () => {
    const bytes = new TextEncoder().encode('data: è\n\n');
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(bytes.slice(0, 7));
        controller.enqueue(bytes.slice(7));
        controller.close();
      },
    });
    expect(await readAll(stream)).toEqual(['è']);
  });

  it('stops and rethrows when the callback throws', async () => {
    await expect(
      readServerSentEvents(streamOf('data: a\n\ndata: b\n\n'), () => {
        throw new Error('stop');
      }),
    ).rejects.toThrow('stop');
  });
});
