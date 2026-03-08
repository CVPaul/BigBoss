#!/usr/bin/env python3

from __future__ import annotations

import struct
import sys
from io import BytesIO
from pathlib import Path
from typing import NoReturn

from PIL import Image


FRAME_DIR = Path(".sisyphus/tmp/golden-path-frames")
OUTPUT_PATH = Path(".sisyphus/evidence/task-10-golden-path.mp4")
FPS = 1
TIMESCALE = 1000


def fail(message: str) -> NoReturn:
    print(f"Error: {message}", file=sys.stderr)
    raise SystemExit(1)


def atom(kind: str, *payload_parts: bytes) -> bytes:
    payload = b"".join(payload_parts)
    return struct.pack(">I4s", 8 + len(payload), kind.encode("ascii")) + payload


def full_atom(kind: str, version: int, flags: int, *payload_parts: bytes) -> bytes:
    header = struct.pack(">B3s", version, flags.to_bytes(3, "big"))
    return atom(kind, header, *payload_parts)


def build_ftyp() -> bytes:
    return atom("ftyp", b"qt  ", struct.pack(">I", 0), b"qt  ")


def build_mvhd(duration: int) -> bytes:
    matrix = struct.pack(
        ">9I",
        0x00010000,
        0,
        0,
        0,
        0x00010000,
        0,
        0,
        0,
        0x40000000,
    )
    payload = b"".join(
        [
            struct.pack(">4I", 0, 0, TIMESCALE, duration),
            struct.pack(">I", 0x00010000),
            struct.pack(">H", 0x0100),
            struct.pack(">H", 0),
            struct.pack(">2I", 0, 0),
            matrix,
            struct.pack(">6I", 0, 0, 0, 0, 0, 0),
            struct.pack(">I", 2),
        ]
    )
    return full_atom("mvhd", 0, 0, payload)


def build_tkhd(duration: int, width: int, height: int) -> bytes:
    matrix = struct.pack(
        ">9I",
        0x00010000,
        0,
        0,
        0,
        0x00010000,
        0,
        0,
        0,
        0x40000000,
    )
    payload = b"".join(
        [
            struct.pack(">2I", 0, 0),
            struct.pack(">I", 1),
            struct.pack(">I", 0),
            struct.pack(">I", duration),
            struct.pack(">2I", 0, 0),
            struct.pack(">h", 0),
            struct.pack(">h", 0),
            struct.pack(">h", 0),
            struct.pack(">H", 0),
            matrix,
            struct.pack(">I", width << 16),
            struct.pack(">I", height << 16),
        ]
    )
    return full_atom("tkhd", 0, 0x000007, payload)


def build_mdhd(duration: int) -> bytes:
    payload = b"".join(
        [
            struct.pack(">2I", 0, 0),
            struct.pack(">I", TIMESCALE),
            struct.pack(">I", duration),
            struct.pack(">H", 0),
            struct.pack(">H", 0),
        ]
    )
    return full_atom("mdhd", 0, 0, payload)


def build_hdlr(handler_type: str, name: str) -> bytes:
    payload = b"".join(
        [
            struct.pack(">I", 0),
            handler_type.encode("ascii"),
            struct.pack(">3I", 0, 0, 0),
            name.encode("utf-8") + b"\x00",
        ]
    )
    return full_atom("hdlr", 0, 0, payload)


def build_vmhd() -> bytes:
    return full_atom("vmhd", 0, 0x000001, struct.pack(">4H", 0, 0, 0, 0))


def build_dinf() -> bytes:
    url = full_atom("url ", 0, 0x000001)
    dref = full_atom("dref", 0, 0, struct.pack(">I", 1), url)
    return atom("dinf", dref)


def build_stsd(width: int, height: int) -> bytes:
    compressor_name = bytes([3]) + b"PNG" + (b"\x00" * 28)
    sample_entry = b"".join(
        [
            b"\x00" * 6,
            struct.pack(">H", 1),
            struct.pack(">H", 0),
            struct.pack(">H", 0),
            struct.pack(">3I", 0, 0, 0),
            struct.pack(">H", width),
            struct.pack(">H", height),
            struct.pack(">I", 0x00480000),
            struct.pack(">I", 0x00480000),
            struct.pack(">I", 0),
            struct.pack(">H", 1),
            compressor_name,
            struct.pack(">H", 0x0018),
            struct.pack(">h", -1),
        ]
    )
    png_entry = atom("png ", sample_entry)
    return full_atom("stsd", 0, 0, struct.pack(">I", 1), png_entry)


def build_stts(frame_count: int) -> bytes:
    return full_atom("stts", 0, 0, struct.pack(">III", 1, frame_count, TIMESCALE // FPS))


def build_stsc() -> bytes:
    return full_atom("stsc", 0, 0, struct.pack(">IIII", 1, 1, 1, 1))


def build_stsz(sample_sizes: list[int]) -> bytes:
    entries = b"".join(struct.pack(">I", size) for size in sample_sizes)
    return full_atom("stsz", 0, 0, struct.pack(">II", 0, len(sample_sizes)), entries)


def build_stco(chunk_offsets: list[int]) -> bytes:
    entries = b"".join(struct.pack(">I", offset) for offset in chunk_offsets)
    return full_atom("stco", 0, 0, struct.pack(">I", len(chunk_offsets)), entries)


def build_stbl(width: int, height: int, sample_sizes: list[int], chunk_offsets: list[int]) -> bytes:
    return atom(
        "stbl",
        build_stsd(width, height),
        build_stts(len(sample_sizes)),
        build_stsc(),
        build_stsz(sample_sizes),
        build_stco(chunk_offsets),
    )


def build_minf(width: int, height: int, sample_sizes: list[int], chunk_offsets: list[int]) -> bytes:
    return atom("minf", build_vmhd(), build_dinf(), build_stbl(width, height, sample_sizes, chunk_offsets))


def build_mdia(duration: int, width: int, height: int, sample_sizes: list[int], chunk_offsets: list[int]) -> bytes:
    return atom(
        "mdia",
        build_mdhd(duration),
        build_hdlr("vide", "VideoHandler"),
        build_minf(width, height, sample_sizes, chunk_offsets),
    )


def build_trak(duration: int, width: int, height: int, sample_sizes: list[int], chunk_offsets: list[int]) -> bytes:
    return atom(
        "trak",
        build_tkhd(duration, width, height),
        build_mdia(duration, width, height, sample_sizes, chunk_offsets),
    )


def build_moov(width: int, height: int, frame_count: int, sample_sizes: list[int], chunk_offsets: list[int]) -> bytes:
    duration = frame_count * (TIMESCALE // FPS)
    return atom(
        "moov",
        build_mvhd(duration),
        build_trak(duration, width, height, sample_sizes, chunk_offsets),
    )


def load_frames() -> tuple[int, int, list[bytes]]:
    frame_paths = sorted(FRAME_DIR.glob("*.png"))
    if not frame_paths:
        fail(f"no PNG frames found in {FRAME_DIR}")

    images: list[Image.Image] = []
    max_width = 0
    max_height = 0

    for frame_path in frame_paths:
        try:
            with Image.open(frame_path) as image:
                image.load()
                frame = image.convert("RGB")
        except Exception as error:
            fail(f"could not read frame {frame_path}: {error}")

        max_width = max(max_width, frame.width)
        max_height = max(max_height, frame.height)
        images.append(frame)

    png_payloads: list[bytes] = []
    for image in images:
        canvas = Image.new("RGB", (max_width, max_height))
        canvas.paste(image, (0, 0))
        buffer = BytesIO()
        canvas.save(buffer, format="PNG")
        png_payloads.append(buffer.getvalue())

    if not png_payloads:
        fail(f"no PNG frames found in {FRAME_DIR}")

    return max_width, max_height, png_payloads


def main() -> int:
    width, height, sample_payloads = load_frames()
    OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    ftyp = build_ftyp()
    sample_sizes = [len(payload) for payload in sample_payloads]

    data_offset = len(ftyp) + 8
    chunk_offsets: list[int] = []
    for size in sample_sizes:
        chunk_offsets.append(data_offset)
        data_offset += size

    mdat = atom("mdat", *sample_payloads)
    moov = build_moov(width, height, len(sample_payloads), sample_sizes, chunk_offsets)

    try:
        OUTPUT_PATH.write_bytes(ftyp + mdat + moov)
    except OSError as error:
        fail(f"video writing failed for {OUTPUT_PATH}: {error}")

    if not OUTPUT_PATH.exists() or OUTPUT_PATH.stat().st_size == 0:
        fail(f"video writing failed for {OUTPUT_PATH}")

    print(f"Wrote {OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
