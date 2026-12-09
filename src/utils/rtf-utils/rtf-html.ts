// RTF <-> HTML for the rich-text notes written by the Delphi app (report group notes...). Only the formatting the
// Delphi memos use survives: bold, italic, underline and font size; fonts, colours and alignment are dropped.
// The HTML is the one of the RichTextField editor: spans with inline styles (or b/i/u/font tags) and <br>.

interface RtfFormat {
  bold: boolean;
  italic: boolean;
  underline: boolean;
  /** Half points, as \fsN; 0 = not set. */
  fontSize: number;
}

const ignoredDestinations = new Set(['colortbl', 'fonttbl', 'info', 'pict', 'stylesheet']);

// Windows-1252 characters 0x80-0x9F (\'hh), the rest is Latin-1.
const cp1252: Record<number, number> = {
  0x80: 0x20ac,
  0x82: 0x201a,
  0x83: 0x0192,
  0x84: 0x201e,
  0x85: 0x2026,
  0x86: 0x2020,
  0x87: 0x2021,
  0x88: 0x02c6,
  0x89: 0x2030,
  0x8a: 0x0160,
  0x8b: 0x2039,
  0x8c: 0x0152,
  0x8e: 0x017d,
  0x91: 0x2018,
  0x92: 0x2019,
  0x93: 0x201c,
  0x94: 0x201d,
  0x95: 0x2022,
  0x96: 0x2013,
  0x97: 0x2014,
  0x98: 0x02dc,
  0x99: 0x2122,
  0x9a: 0x0161,
  0x9b: 0x203a,
  0x9c: 0x0153,
  0x9e: 0x017e,
  0x9f: 0x0178,
};

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const formatStyle = (format: RtfFormat) =>
  [
    format.bold ? 'font-weight: bold;' : '',
    format.italic ? 'font-style: italic;' : '',
    format.underline ? 'text-decoration: underline;' : '',
    format.fontSize > 0 ? `font-size: ${format.fontSize / 2}pt;` : '',
  ].join('');

const sameFormat = (a: RtfFormat, b: RtfFormat) =>
  a.bold === b.bold && a.italic === b.italic && a.underline === b.underline && a.fontSize === b.fontSize;

export const isRtf = (value?: string | null) => !!value && value.trimStart().startsWith('{\\rtf');

/** HTML of an RTF value; a value that is not RTF is escaped. Empty lines at the start and at the end are dropped. */
export const rtfToHtml = (value?: string | null) => {
  if (!value) return '';
  const rtf = value.replace(/\0/g, '');
  if (!isRtf(rtf)) return escapeHtml(rtf.trimEnd()).replace(/\r?\n/g, '<br>');

  let html = '';
  let text = '';
  let textFormat: RtfFormat | null = null;
  let format: RtfFormat = { bold: false, italic: false, underline: false, fontSize: 0 };
  const groups: { ignore: boolean; format: RtfFormat }[] = [];
  let ignore = false;

  const flush = () => {
    if (!text || !textFormat) return;
    const style = formatStyle(textFormat);
    html += style ? `<span style="${style}">${escapeHtml(text)}</span>` : escapeHtml(text);
    text = '';
  };
  const append = (chars: string) => {
    if (ignore) return;
    if (!textFormat || !sameFormat(textFormat, format)) {
      flush();
      textFormat = { ...format };
    }
    text += chars;
  };
  const lineBreak = () => {
    if (ignore) return;
    flush();
    html += '<br>';
  };

  for (let index = 0; index < rtf.length; index += 1) {
    const char = rtf.charAt(index);
    if (char === '{') {
      groups.push({ ignore, format: { ...format } });
      continue;
    }
    if (char === '}') {
      const previous = groups.pop();
      if (previous) ({ ignore, format } = previous);
      continue;
    }
    if (char === '\r' || char === '\n') continue;
    if (char !== '\\') {
      append(char);
      continue;
    }

    const next = rtf[index + 1];
    if (next === '\\' || next === '{' || next === '}') {
      append(next);
      index += 1;
      continue;
    }
    if (next === '*') {
      ignore = true;
      index += 1;
      continue;
    }
    if (next === '~') {
      append('\u00a0');
      index += 1;
      continue;
    }
    if (next === "'") {
      const code = Number.parseInt(rtf.slice(index + 2, index + 4), 16);
      if (!Number.isNaN(code)) append(String.fromCharCode(cp1252[code] ?? code));
      index += 3;
      continue;
    }

    const match = /^([a-zA-Z]+)(-?\d+)? ?/.exec(rtf.slice(index + 1));
    if (!match) {
      index += 1;
      continue;
    }
    index += match[0].length;
    const [, word = '', parameter] = match;
    const on = parameter !== '0';

    if (ignoredDestinations.has(word)) ignore = true;
    else if (word === 'par' || word === 'line') lineBreak();
    else if (word === 'tab') append('\t');
    else if (word === 'b') format.bold = on;
    else if (word === 'i') format.italic = on;
    else if (word === 'ul') format.underline = on;
    else if (word === 'ulnone') format.underline = false;
    else if (word === 'fs') format.fontSize = parameter ? Number(parameter) : 0;
    else if (word === 'plain') format = { bold: false, italic: false, underline: false, fontSize: format.fontSize };
    else if (word === 'u' && parameter) {
      const code = Number(parameter);
      append(String.fromCharCode(code < 0 ? code + 65536 : code));
      // The ANSI fallback character after \uN (\uc1).
      const fallback = rtf[index + 1];
      if (fallback !== undefined && fallback !== '\\' && fallback !== '{' && fallback !== '}') index += 1;
    }
  }
  flush();

  return html.replace(/^(<br>)+/, '').replace(/(<br>)+$/, '');
};

const keywordSizes: Record<string, number> = {
  'xx-small': 7,
  'x-small': 7.5,
  small: 10,
  medium: 12,
  large: 13.5,
  'x-large': 18,
  'xx-large': 24,
  'xxx-large': 36,
};
// <font size="1..7"> in points.
const fontTagSizes = [0, 7.5, 10, 12, 13.5, 18, 24, 36];

/** Half points of a CSS font size; 0 when unknown. */
const toHalfPoints = (size: string) => {
  const value = size.trim().toLowerCase();
  if (!value) return 0;
  const number = Number.parseFloat(value);
  if (value.endsWith('pt') && Number.isFinite(number)) return Math.round(number * 2);
  if (value.endsWith('px') && Number.isFinite(number)) return Math.round(number * 0.75 * 2);
  const keywordSize = keywordSizes[value];
  if (keywordSize !== undefined) return Math.round(keywordSize * 2);
  return 0;
};

const blockTags = new Set(['DIV', 'P', 'LI', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'PRE']);

const encodeRtfChar = (char: string) => {
  if (char === '\\' || char === '{' || char === '}') return `\\${char}`;
  if (char === '\t') return '\\tab ';
  const code = char.charCodeAt(0);
  if (code === 0xa0) return '\\~';
  if (code > 127) return `\\u${code > 32767 ? code - 65536 : code}?`;
  return char;
};

/**
 * RTF of the HTML of the editor, as the Delphi memos write it (MS Sans Serif, ANSI with \uN for the other
 * characters). Text without a size gets defaultFontSize (half points). An empty text gives ''.
 */
export const htmlToRtf = (html: string, defaultFontSize = 20) => {
  const document = new DOMParser().parseFromString(`<body>${html}</body>`, 'text/html');
  let body = '';
  let current: RtfFormat = { bold: false, italic: false, underline: false, fontSize: defaultFontSize };
  // An object: TypeScript would narrow a boolean changed only in the closures below.
  const state = { hasText: false };
  // A block (Chrome makes a <div> per line) starts on a new line, unless it is the first thing.
  let pendingBreak = false;
  let atLineStart = true;

  const write = (text: string, format: RtfFormat) => {
    if (!text) return;
    if (pendingBreak) {
      body += '\\par\n';
      pendingBreak = false;
    }
    const words: string[] = [];
    if (format.bold !== current.bold) words.push(format.bold ? '\\b' : '\\b0');
    if (format.italic !== current.italic) words.push(format.italic ? '\\i' : '\\i0');
    if (format.underline !== current.underline) words.push(format.underline ? '\\ul' : '\\ulnone');
    if (format.fontSize !== current.fontSize) words.push(`\\fs${format.fontSize}`);
    if (words.length) body += `${words.join('')} `;
    current = format;
    body += Array.from(text).map(encodeRtfChar).join('');
    state.hasText = state.hasText || text.trim().length > 0;
    atLineStart = false;
  };
  const lineBreak = () => {
    if (pendingBreak) body += '\\par\n';
    pendingBreak = true;
    atLineStart = true;
  };

  const walk = (node: Node, format: RtfFormat) => {
    if (node.nodeType === Node.TEXT_NODE) {
      write((node.textContent ?? '').replace(/[\r\n]+/g, ' '), format);
      return;
    }
    if (node.nodeType !== Node.ELEMENT_NODE) return;
    const element = node as HTMLElement;
    const tag = element.tagName;
    if (tag === 'BR') {
      lineBreak();
      return;
    }
    if (tag === 'SCRIPT' || tag === 'STYLE') return;

    const next = { ...format };
    if (tag === 'B' || tag === 'STRONG') next.bold = true;
    if (tag === 'I' || tag === 'EM') next.italic = true;
    if (tag === 'U') next.underline = true;
    const style = element.style;
    if (style.fontWeight)
      next.bold = style.fontWeight === 'bold' || style.fontWeight === 'bolder' || Number(style.fontWeight) >= 600;
    if (style.fontStyle) next.italic = style.fontStyle === 'italic' || style.fontStyle === 'oblique';
    const decoration = `${style.textDecoration} ${style.textDecorationLine}`;
    if (decoration.includes('underline')) next.underline = true;
    else if (decoration.includes('none')) next.underline = false;
    const size = toHalfPoints(style.fontSize);
    if (size > 0) next.fontSize = size;
    if (tag === 'FONT') {
      const fontSize = Number(element.getAttribute('size'));
      const points = fontTagSizes[fontSize];
      if (points !== undefined && fontSize >= 1) next.fontSize = Math.round(points * 2);
    }

    const isBlock = blockTags.has(tag);
    if (isBlock && !atLineStart) lineBreak();
    element.childNodes.forEach((child) => walk(child, next));
    if (isBlock && !atLineStart) lineBreak();
  };

  const base = { ...current };
  document.body.childNodes.forEach((child) => walk(child, base));
  if (!state.hasText) return '';

  return `{\\rtf1\\ansi\\ansicpg1252\\deff0{\\fonttbl{\\f0\\fnil MS Sans Serif;}}\n\\viewkind4\\uc1\\pard\\f0\\fs${defaultFontSize} ${body}\\par\n}`;
};
