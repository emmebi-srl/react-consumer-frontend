import { describe, expect, it } from 'vitest';
import { htmlToRtf, isRtf, rtfToHtml } from './rtf-html';

// A nota_fine written by Delphi (TRichEdit), with the trailing NUL it saves.
const delphiEndNotes =
  '{\\rtf1\\ansi\\ansicpg1252\\deff0\\deflang1033{\\fonttbl{\\f0\\fnil MS Sans Serif;}}\r\n' +
  '{\\colortbl ;\\red0\\green0\\blue0;}\r\n' +
  '\\viewkind4\\uc1\\pard\\cf1\\f0\\fs24\\par\r\n\\par\r\n' +
  'LAVORO  \\fs22     \\ul\\b\\fs28 NON\\ulnone\\b0\\fs22      \\fs24 TERMINATO\\par\r\n\\par\r\n}\r\n\0';

describe('rtfToHtml', () => {
  // The space after a control word is its delimiter, not text.
  it('keeps bold, underline and size of the Delphi notes, without the empty lines around', () => {
    expect(rtfToHtml(delphiEndNotes)).toBe(
      '<span style="font-size: 12pt;">LAVORO  </span>' +
        '<span style="font-size: 11pt;">    </span>' +
        '<span style="font-weight: bold;text-decoration: underline;font-size: 14pt;">NON</span>' +
        '<span style="font-size: 11pt;">     </span>' +
        '<span style="font-size: 12pt;">TERMINATO</span>',
    );
  });

  it('escapes plain text and keeps its lines', () => {
    expect(rtfToHtml('a < b\nc & d')).toBe('a &lt; b<br>c &amp; d');
  });

  it('decodes Windows-1252 and unicode characters', () => {
    expect(rtfToHtml("{\\rtf1\\ansi \\'80 \\'e8 \\u8364?}")).toBe('€ è €');
  });

  it('is empty for an empty Delphi memo', () => {
    expect(
      rtfToHtml(
        '{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fnil\\fcharset0 MS Sans Serif;}}\n{\\colortbl ;\\red0\\green0\\blue0;}\n\\viewkind4\\uc1\\pard\\cf1\\lang1040\\f0\\fs16\\par\n}\n\0',
      ),
    ).toBe('');
  });
});

describe('htmlToRtf', () => {
  it('round-trips the formatting of the Delphi notes', () => {
    const html = rtfToHtml(delphiEndNotes);
    const rtf = htmlToRtf(html);
    expect(isRtf(rtf)).toBe(true);
    expect(rtfToHtml(rtf)).toBe(html);
  });

  it('writes a line per Chrome block, empty lines included', () => {
    const rtf = htmlToRtf('uno<div><b>due</b></div><div><br></div><div>tre €</div>');
    expect(rtfToHtml(rtf)).toBe(
      '<span style="font-size: 10pt;">uno</span><br>' +
        '<span style="font-weight: bold;font-size: 10pt;">due</span><br><br>' +
        '<span style="font-size: 10pt;">tre €</span>',
    );
    expect(rtf).toContain('\\u8364?');
  });

  it('reads font tags and escapes the RTF characters', () => {
    const rtf = htmlToRtf('<font size="4">a {b} \\ c</font>');
    expect(rtf).toContain('\\fs27 a \\{b\\} \\\\ c');
  });

  it('is empty without text', () => {
    expect(htmlToRtf('<div><br></div>')).toBe('');
    expect(htmlToRtf('')).toBe('');
  });
});
