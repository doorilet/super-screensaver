// Makes ScreensaverAgeFilter/Web/clock.ttf: Noto Sans (SIL Open Font License) with only the letters, digits
// and signs of western European languages, in every thickness.
// usage: node make-clock-font.mjs <NotoSans variable .ttf> <output>
import fs from 'fs';

const [source, target] = process.argv.slice(2);
const font = fs.readFileSync(source);
// The parts of the font file, by name.
const tables = {};
for (let i = 0; i < font.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    tables[font.toString('latin1', at, at + 4)] = font.subarray(
        font.readUInt32BE(at + 8),
        font.readUInt32BE(at + 8) + font.readUInt32BE(at + 12)
    );
}

// Where the shape of each character lies.
const glyphCount = tables.maxp.readUInt16BE(4);
const glyphOffset = i =>
    tables.head.readInt16BE(50) ? tables.loca.readUInt32BE(i * 4) : tables.loca.readUInt16BE(i * 2) * 2;
const glyph = i => tables.glyf.subarray(glyphOffset(i), glyphOffset(i + 1));

/** Finds the shape that belongs to a character, in the font's format 4 table. */
function glyphFor(code) {
    const cmap = tables.cmap;
    for (let i = 0; i < cmap.readUInt16BE(2); i++) {
        const t = cmap.subarray(cmap.readUInt32BE(8 + i * 8));
        if (t.readUInt16BE(0) !== 4) continue;
        const size = t.readUInt16BE(6);
        for (let s = 0; s < size; s += 2) {
            if (code > t.readUInt16BE(14 + s)) continue;
            const start = t.readUInt16BE(16 + size + s),
                delta = t.readUInt16BE(16 + size * 2 + s),
                rangeAt = 16 + size * 3 + s,
                range = t.readUInt16BE(rangeAt);
            if (code < start) break;
            return range
                ? (t.readUInt16BE(rangeAt + range + (code - start) * 2) + delta) & 0xffff
                : (code + delta) & 0xffff;
        }
    }
    throw new Error('No glyph for ' + code);
}

// The characters to keep. Some are put together from others, which then stay too.
const keep = new Set([0]);

/** Keeps a shape, and those it is made of. */
function add(i) {
    keep.add(i);
    const g = glyph(i);
    if (!g.length || g.readInt16BE(0) >= 0) return;
    for (let at = 10, flags = 0x20; flags & 0x20;) {
        flags = g.readUInt16BE(at);
        add(g.readUInt16BE(at + 2));
        at += 4 + (flags & 1 ? 4 : 2) + (flags & 8 ? 2 : flags & 0x40 ? 4 : flags & 0x80 ? 8 : 0);
    }
}
// The same range is named in browser.js, so that other scripts are drawn in another font.
for (let code = 0x20; code <= 0xff; code++) if (code < 0x7f || code >= 0xa0) add(glyphFor(code));
add(glyphFor(0x2019)); // the curly apostrophe

/** Fills a part up to a multiple of n bytes. */
const pad = (b, n) => Buffer.concat([b, Buffer.alloc((n - (b.length % n)) % n)]);

/** Puts together a list of shapes, leaving every one that is not kept empty. Returns where each starts, and the shapes. */
function pack(read) {
    const parts = [],
        offsets = Buffer.alloc((glyphCount + 1) * 4);
    let at = 0;
    for (let i = 0; i < glyphCount; i++) {
        if (keep.has(i)) {
            const part = pad(read(i), 4);
            parts.push(part);
            at += part.length;
        }
        offsets.writeUInt32BE(at, (i + 1) * 4);
    }
    return [offsets, Buffer.concat(parts)];
}
// The part that makes the letters thinner or thicker, rebuilt for the characters that stay.
const gvar = tables.gvar,
    long = gvar.readUInt16BE(14) & 1,
    dataAt = gvar.readUInt32BE(16);
const change = i => dataAt + (long ? gvar.readUInt32BE(20 + i * 4) : gvar.readUInt16BE(20 + i * 2) * 2);
const sharedAt = gvar.readUInt32BE(8),
    shared = gvar.subarray(sharedAt, sharedAt + gvar.readUInt16BE(6) * gvar.readUInt16BE(4) * 2);
const [changeOffsets, changes] = pack(i => gvar.subarray(change(i), change(i + 1)));
const head = Buffer.from(gvar.subarray(0, 20));
head.writeUInt32BE(20 + changeOffsets.length, 8);
head.writeUInt16BE(1, 14);
head.writeUInt32BE(20 + changeOffsets.length + shared.length, 16);

// The shapes themselves, and the parts of the font that stay as they are.
const [loca, glyf] = pack(glyph);
const out = { gvar: Buffer.concat([head, changeOffsets, shared, changes]), loca, glyf, head: Buffer.from(tables.head) };
out.head.writeInt16BE(1, 50);
out.head.writeUInt32BE(0, 8);
for (const name of ['OS/2', 'cmap', 'hhea', 'hmtx', 'maxp', 'name', 'post', 'fvar', 'avar', 'HVAR', 'STAT'])
    if (tables[name]) out[name] = tables[name];

// Writes the new file: a list of its parts, then each part with its checksum.
const names = Object.keys(out).sort(),
    power = Math.floor(Math.log2(names.length));
const file = [Buffer.alloc(12 + names.length * 16)];
file[0].writeUInt32BE(0x00010000, 0);
[names.length, 16 << power, power, names.length * 16 - (16 << power)].forEach((n, i) =>
    file[0].writeUInt16BE(n, 4 + i * 2)
);
let at = file[0].length;

/** Adds up a part, as the font format asks. */
const sum = b => {
    let n = 0;
    for (let i = 0; i < b.length; i += 4) n = (n + b.readUInt32BE(i)) >>> 0;
    return n;
};

names.forEach((name, i) => {
    const data = pad(out[name], 4);
    file[0].write(name, 12 + i * 16, 'latin1');
    [sum(data), at, out[name].length].forEach((n, k) => file[0].writeUInt32BE(n, 16 + i * 16 + k * 4));
    file.push(data);
    at += data.length;
});
// The checksum of the whole file comes last.
const whole = Buffer.concat(file);
whole.writeUInt32BE((0xb1b0afba - sum(whole)) >>> 0, whole.readUInt32BE(12 + names.indexOf('head') * 16 + 8) + 8);
fs.writeFileSync(target, whole);
console.log(
    [...keep],
    whole.length,
    'bytes',
    Object.entries(out)
        .map(([n, b]) => n + ' ' + b.length)
        .join(', ')
);
