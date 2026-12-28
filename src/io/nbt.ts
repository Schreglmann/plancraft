// Big-endian Java NBT. Keep 64-bit words exact; bound expansion before parsing.
export type Tag =
  | number
  | bigint
  | string
  | Uint8Array
  | Int32Array
  | BigInt64Array
  | Tag[]
  | Compound;
export interface Compound {
  [name: string]: Tag;
}
export const maxFile = 8 * 1024 * 1024;
const maxRaw = 24 * 1024 * 1024;
async function unpack(input: Uint8Array<ArrayBuffer>) {
  if (input.byteLength > maxFile) throw Error("Datei größer als 8 MiB");
  if (input[0] !== 31 || input[1] !== 139) return input;
  const reader = new Blob([input])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"))
    .getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > maxRaw) {
      await reader.cancel();
      throw Error("Entpackt größer als 24 MiB");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.length;
  }
  return out;
}
export async function decode(
  input: Uint8Array<ArrayBuffer>,
): Promise<Compound> {
  const bytes = await unpack(input),
    v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let cursor = 0,
    budget = 250000;
  function take(n: number) {
    const i = cursor;
    cursor += n;
    if (n < 0 || cursor > bytes.length) throw Error("Ungültige NBT-Länge");
    return i;
  }
  const byte = () => v.getUint8(take(1)),
    int = () => v.getInt32(take(4));
  // Java DataInput uses modified UTF-8 (NUL and UTF-16 surrogate pairs).
  function str() {
    const length = v.getUint16(take(2)),
      end = take(length) + length;
    let text = "";
    for (let i = end - length; i < end;) {
      const lead = bytes[i++];
      if (lead < 128) {
        text += String.fromCharCode(lead);
        continue;
      }
      const n = lead < 224 ? 1 : lead < 240 ? 2 : 3;
      if (lead < 192 || lead > 244 || i + n > end)
        throw Error("Ungültiges NBT-Zeichen");
      let cp = lead & (63 >> n);
      for (let j = 0; j < n; j++) {
        const b = bytes[i++];
        if ((b & 192) !== 128) throw Error("Ungültiges NBT-Zeichen");
        cp = cp * 64 + (b & 63);
      }
      if (
        cp < (n === 1 ? 128 : n === 2 ? 2048 : 65536) &&
        !(n === 1 && cp === 0)
      )
        throw Error("Ungültiges NBT-Zeichen");
      text += String.fromCodePoint(cp);
    }
    return text;
  }
  function parse(t: number, depth: number): Tag {
    if (depth > 48 || --budget < 0) throw Error("NBT zu komplex");
    switch (t) {
      case 1:
        return v.getInt8(take(1));
      case 2:
        return v.getInt16(take(2));
      case 3:
        return int();
      case 4:
        return v.getBigInt64(take(8));
      case 5:
        return v.getFloat32(take(4));
      case 6:
        return v.getFloat64(take(8));
      case 7: {
        const n = int();
        return bytes.slice(take(n), cursor);
      }
      case 8:
        return str();
      case 9: {
        const type = byte(),
          n = int();
        if (n < 0 || n > budget || type > 12) throw Error("NBT-Liste ungültig");
        return Array.from({ length: n }, () => parse(type, depth + 1));
      }
      case 10: {
        const obj: Compound = Object.create(null);
        for (;;) {
          const type = byte();
          if (!type) return obj;
          const name = str();
          if (Object.hasOwn(obj, name)) throw Error("Doppelter NBT-Schlüssel");
          obj[name] = parse(type, depth + 1);
        }
      }
      case 11: {
        const n = int(),
          start = take(n * 4),
          a = new Int32Array(n);
        for (let i = 0; i < n; i++) a[i] = v.getInt32(start + i * 4);
        return a;
      }
      case 12: {
        const n = int(),
          start = take(n * 8),
          a = new BigInt64Array(n);
        for (let i = 0; i < n; i++) a[i] = v.getBigInt64(start + i * 8);
        return a;
      }
      default:
        throw Error("Unbekannter NBT-Typ");
    }
  }
  if (byte() !== 10) throw Error("Kein NBT-Compound");
  str();
  const root = parse(10, 0) as Compound;
  if (cursor !== bytes.length) throw Error("Überzählige NBT-Daten");
  return root;
}
