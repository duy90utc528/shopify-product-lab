// Portable, uncompressed ZIP for the small UTF-8 task files. No third-party runtime.
(function (root) {
  'use strict';
  const encode = new TextEncoder();
  function crc(bytes) {
    let n = 0xffffffff;
    for (const b of bytes) {
      n ^= b;
      for (let j = 0; j < 8; j++) n = (n >>> 1) ^ (n & 1 ? 0xedb88320 : 0);
    }
    return (n ^ 0xffffffff) >>> 0;
  }
  function header(length, values) {
    const bytes = new Uint8Array(length),
      view = new DataView(bytes.buffer);
    for (const [offset, n, width] of values) {
      if (width === 4) view.setUint32(offset, n, true);
      else view.setUint16(offset, n, true);
    }
    return bytes;
  }
  function zip(files) {
    const body = [],
      directory = [];
    let offset = 0,
      entries = 0,
      size = 0;
    for (const [name, text] of Object.entries(files)) {
      if (
        !/^(?:[A-Z][A-Za-z0-9.]{1,50}|\.specify\/memory\/constitution\.md|replica\/(?:features\.csv|feedback\.md|test-plan\.md)|specs\/001-(?:[a-z]+|custom-[a-z0-9-]{1,36}-[a-f0-9]{8})\/(?:checklists\/requirements|spec|plan|research|tasks)\.md)$/.test(
          name
        ) ||
        name.endsWith('.') ||
        typeof text !== 'string' ||
        text.length > (name === 'replica/feedback.md' || name.endsWith('/research.md') ? 3000000 : 500000) ||
        ++entries > 30
      )
        throw Error('Tệp không hợp lệ.');
      const path = encode.encode(name),
        content = encode.encode(text);
      const fields = [
        [4, 20],
        [6, 0x800],
        [12, 33],
        [14, crc(content), 4],
        [18, content.length, 4],
        [22, content.length, 4],
        [26, path.length]
      ];
      body.push(header(30, [[0, 0x04034b50, 4], ...fields]), path, content);
      directory.push(
        header(46, [[0, 0x02014b50, 4], [4, 20], ...fields.map(([at, ...v]) => [at + 2, ...v]), [42, offset, 4]]),
        path
      );
      offset += 30 + path.length + content.length;
      size += 46 + path.length;
    }
    return new Blob(
      [
        ...body,
        ...directory,
        header(22, [
          [0, 0x06054b50, 4],
          [8, entries],
          [10, entries],
          [12, size, 4],
          [16, offset, 4]
        ])
      ],
      { type: 'application/zip' }
    );
  }
  if (typeof module !== 'undefined') module.exports = zip;
  else root.AppStudioZip = zip;
})(globalThis);
