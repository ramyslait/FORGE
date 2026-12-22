from pathlib import Path
import struct
import zlib

def chunk(tag, data):
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data))

def icon(size, filename):
    rows = bytearray()
    for y in range(size):
        rows.append(0)
        for x in range(size):
            px, py = x / size, y / size
            stem = .33 <= px <= .43 and .29 <= py <= .71
            top = .33 <= px <= .69 and .29 <= py <= .38
            middle = .33 <= px <= .59 and .45 <= py <= .54
            rows.extend((200, 239, 131) if stem or top or middle else (17, 19, 17))
    header = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    Path("public", filename).write_bytes(b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(rows)) + chunk(b"IEND", b""))

icon(192, "icon-192.png")
icon(512, "icon-512.png")
icon(512, "icon-maskable.png")
