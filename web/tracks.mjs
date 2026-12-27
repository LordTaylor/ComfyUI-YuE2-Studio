// A flat ZIP (stored entries) avoids both multiple-download prompts and
// uploading local WAVs. Only read one chunk at a time for the CRC.
const crcTable = Uint32Array.from({ length: 256 }, (_, i) => {
  for (let k = 0; k < 8; k++) i = (i >>> 1) ^ (i & 1 ? 0xedb88320 : 0);
  return i;
});
async function checksum(blob) {
  let crc = -1;
  for (let i = 0; i < blob.size; i += 1048576) {
    const chunk = await blob.slice(i, i + 1048576).arrayBuffer();
    for (const byte of new Uint8Array(chunk))
      crc = (crc >>> 8) ^ crcTable[(crc ^ byte) & 255];
  }
  return ~crc;
}

export function clipName(name, index) {
  const clean = String(name)
    .normalize("NFC")
    .replace(/\.(wav|flac|mp3|ogg|opus|m4a|aac|aif|aiff)$/i, "")
    .replace(/[^\p{L}\p{M}\p{N} ()_•-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const part = [...(clean || "Ścieżka")].slice(0, 48).join("");
  return String(index + 1).padStart(2, "0") + " - " + part;
}

export function trackArchive() {
  const entries = [],
    directory = [];
  let offset = 0,
    size = 0;
  return {
    async add(name, blob) {
      const bytes = new TextEncoder().encode(name);
      const local = new DataView(new ArrayBuffer(30));
      const central = new DataView(new ArrayBuffer(46));
      if (
        directory.length / 2 >= 65534 ||
        offset + size + 98 + 2 * bytes.length + blob.size >= 2 ** 31
      )
        throw Error(
          "Paczka przekracza limit ZIP w Studio. Zaznacz mniej ścieżek.",
        );
      local.setUint32(0, 0x04034b50, true);
      local.setUint16(4, 20, true);
      local.setUint16(6, 0x800, true); // UTF-8
      local.setUint16(12, 0x21, true); // Minimum valid DOS date
      local.setUint32(14, await checksum(blob), true);
      local.setUint32(18, blob.size, true);
      local.setUint32(22, blob.size, true);
      local.setUint16(26, bytes.length, true);
      central.setUint32(0, 0x02014b50, true);
      central.setUint16(4, 20, true);
      new Uint8Array(central.buffer).set(
        new Uint8Array(local.buffer, 4, 24),
        6,
      );
      central.setUint32(42, offset, true);
      entries.push(local, bytes, blob);
      directory.push(central, bytes);
      offset += local.byteLength + bytes.length + blob.size;
      size += central.byteLength + bytes.length;
    },
    finish() {
      const end = new DataView(new ArrayBuffer(22));
      end.setUint32(0, 0x06054b50, true);
      end.setUint16(8, directory.length / 2, true);
      end.setUint16(10, directory.length / 2, true);
      end.setUint32(12, size, true);
      end.setUint32(16, offset, true);
      return new Blob([...entries, ...directory, end], {
        type: "application/zip",
      });
    },
  };
}
