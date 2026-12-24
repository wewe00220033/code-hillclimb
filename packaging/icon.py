"""Draws the dashboard's logo into a Windows .ico file, with the standard library alone. Usage: python icon.py <file.ico>

The shape is the one in the <link rel="icon"> of assets/dashboard/index.html: a rounded square and a climbing line.
"""
import math
import struct
import sys
import zlib
from itertools import pairwise
from pathlib import Path

SIZES = (16, 20, 24, 32, 40, 48, 64, 128, 256)
VIEW = 32
CORNER = 8
LINE = ((6, 24), (13, 12), (18, 19), (21, 14), (26, 24))
LINE_WIDTH = 3
BACKGROUND, STROKE = (0x0D, 0x14, 0x24), (0x38, 0xBD, 0xF8)
# Windows reads only the 256 size as PNG everywhere. Smaller sizes are safer as plain bitmaps.
PNG_SIZE = 256


def distance_to_square(x, y):
    """Negative inside the rounded square."""
    half = VIEW / 2
    across, down = abs(x - half) - (half - CORNER), abs(y - half) - (half - CORNER)
    return math.hypot(max(across, 0), max(down, 0)) + min(max(across, down), 0) - CORNER


def distance_to_segment(x, y, start, end):
    (x1, y1), (x2, y2) = start, end
    along = ((x - x1) * (x2 - x1) + (y - y1) * (y2 - y1)) / ((x2 - x1) ** 2 + (y2 - y1) ** 2)
    along = min(max(along, 0), 1)
    return math.hypot(x - x1 - along * (x2 - x1), y - y1 - along * (y2 - y1))


def draw(size):
    """Rows of (red, green, blue, alpha), from the top. An edge is as soft as the part of the pixel it covers."""
    scale = size / VIEW

    def covered(distance):
        return min(max(0.5 - distance * scale, 0), 1)

    def pixel(column, row):
        x, y = (column + 0.5) / scale, (row + 0.5) / scale
        line = covered(min(distance_to_segment(x, y, *ends) for ends in pairwise(LINE)) - LINE_WIDTH / 2)
        colour = (round(back + (front - back) * line) for back, front in zip(BACKGROUND, STROKE))
        return (*colour, round(255 * covered(distance_to_square(x, y))))

    return [[pixel(column, row) for column in range(size)] for row in range(size)]


def to_png(rows):
    def chunk(kind, data):
        return struct.pack(">I", len(data)) + kind + data + struct.pack(">I", zlib.crc32(kind + data))

    size = len(rows)
    raw = b"".join(b"\0" + b"".join(map(bytes, row)) for row in rows)
    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", header) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")


def to_bitmap(rows):
    """The bitmap form inside an icon: from the bottom, in blue-green-red order, then a mask that the alpha makes unused."""
    size = len(rows)
    pixels = b"".join(bytes((blue, green, red, alpha)) for row in reversed(rows) for red, green, blue, alpha in row)
    mask = bytes((size + 31) // 32 * 4 * size)
    return struct.pack("<IiiHHIIiiII", 40, size, size * 2, 1, 32, 0, len(pixels), 0, 0, 0, 0) + pixels + mask


def to_ico(sizes=SIZES):
    images = [(to_png if size == PNG_SIZE else to_bitmap)(draw(size)) for size in sizes]
    offset = 6 + 16 * len(images)
    entries = []
    for size, image in zip(sizes, images):
        # One byte holds the size, and 0 means 256.
        entries.append(struct.pack("<BBBBHHII", size % 256, size % 256, 0, 0, 1, 32, len(image), offset))
        offset += len(image)
    return struct.pack("<HHH", 0, 1, len(images)) + b"".join(entries) + b"".join(images)


if __name__ == "__main__":
    Path(sys.argv[1]).write_bytes(to_ico())
