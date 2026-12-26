"""Build the cropped CC0 MakeHuman head GLB. Usage: python3 build-head.py base.obj out.glb."""

import json
import math
from pathlib import Path
import struct
import sys

vertices = [(0, 0, 0)]
points, colors, triangles = [], [], []
lookup = {}
body = False


def smooth(lo, hi, value):
    t = max(0, min(1, (value - lo) / (hi - lo)))
    return t * t * (3 - 2 * t)


def paint(x, y, z):
    hairline = 7.66 + 0.21 * math.sin(x * 2.6) ** 2 - 0.56 * (1 - smooth(0.24, 1.32, z))
    hair = smooth(hairline - 0.025, hairline + 0.067, y) if abs(x) < 0.91 else 0
    temple = smooth(0.54, 0.78, abs(x)) * smooth(7.11, 7.32, y) * (1 - smooth(0.76, 1.06, z))
    front = smooth(0.85, 1.35, z)
    beard = front * (1 - smooth(6.56, 6.955, y)) * (0.44 + 0.29 * smooth(0.17, 0.56, abs(x)))
    brow_y = 7.48 - 0.45 * (abs(x) - 0.33) ** 2
    brow = math.exp(-((y - brow_y) / 0.039) ** 2) * smooth(0.11, 0.23, abs(x)) * (1 - smooth(0.49, 0.63, abs(x))) * front
    lips = math.exp(-((y - 6.73) / 0.076) ** 2) * (1 - smooth(0.15, 0.33, abs(x))) * smooth(1.40, 1.56, z)
    variation = 0.93 + 0.055 * math.sin(x * 53 + y * 37) * math.cos(z * 48 - y * 37)
    base = [0.52 + lips * 0.075, 0.32 - lips * 0.067, 0.199 - lips * 0.028]
    dark = max(hair, temple * 0.87, brow * 0.91, beard)
    strand = 0.008 + 0.012 * (0.5 + 0.5 * math.sin(89 * x + 21 * z + 4 * math.sin(y * 3)))
    return [round(255 * (channel * (1 - dark) * variation + strand * dark)) for channel in base] + [255]


for line in Path(sys.argv[1]).read_text().splitlines():
    fields = line.split()
    if not fields:
        continue
    if fields[0] == "v":
        vertices.append(tuple(map(float, fields[1:])))
    elif fields[0] == "g":
        body = fields[1] == "body"
    elif fields[0] == "f" and body:
        face = [int(value.split("/")[0]) for value in fields[1:]]
        if min(vertices[i][1] for i in face) < 5.96:
            continue
        indices = []
        for i in face:
            x, y, z = vertices[i]
            key = tuple(round(v / 0.019) for v in (x, y, z))
            if key not in lookup:
                lookup[key] = len(points)
                points.append((0.112 * x, 0.112 * (y - 6.94), 0.112 * (z - 0.60)))
                colors.extend(paint(x, y, z))
            indices.append(lookup[key])
        for j in range(1, len(indices) - 1):
            triangle = (indices[0], indices[j], indices[j + 1])
            if len(set(triangle)) == 3:
                triangles.append(triangle)

normals = [[0.0, 0.0, 0.0] for _ in points]
for ia, ib, ic in triangles:
    a, b, c = (points[i] for i in (ia, ib, ic))
    ab, ac = ([p - q for p, q in zip(v, a)] for v in (b, c))
    face_normal = (ab[1] * ac[2] - ab[2] * ac[1], ab[2] * ac[0] - ab[0] * ac[2], ab[0] * ac[1] - ab[1] * ac[0])
    for index in (ia, ib, ic):
        for axis, component in enumerate(face_normal):
            normals[index][axis] += component

data = bytearray()
views, accessors = [], []


def accessor(payload, count, component, shape, **extras):
    while len(data) % 4:
        data.append(0)
    views.append({"buffer": 0, "byteOffset": len(data), "byteLength": len(payload)})
    data.extend(payload)
    accessors.append({"bufferView": len(views) - 1, "count": count, "componentType": component, "type": shape, **extras})
    return len(accessors) - 1


def floats(rows):
    return b"".join(struct.pack("<3f", *row) for row in rows)


pos = accessor(floats(points), len(points), 5126, "VEC3", min=list(map(min, zip(*points))), max=list(map(max, zip(*points))))
unit_normals = [tuple(n / (math.hypot(*normal) or 1) for n in normal) for normal in normals]
norm = accessor(floats(unit_normals), len(points), 5126, "VEC3")
tint = accessor(bytes(colors), len(points), 5121, "VEC4", normalized=True)
index = accessor(b"".join(struct.pack("<3H", *row) for row in triangles), len(triangles) * 3, 5123, "SCALAR")
asset = {
    "asset": {"version": "2.0", "copyright": "Base geometry MakeHuman project, CC0 1.0 Universal"},
    "scene": 0,
    "scenes": [{"nodes": [0]}],
    "nodes": [{"mesh": 0, "name": "Commuter head"}],
    "meshes": [{"primitives": [{"attributes": {"POSITION": pos, "NORMAL": norm, "COLOR_0": tint}, "indices": index}]}],
    "buffers": [{"byteLength": len(data)}],
    "bufferViews": views,
    "accessors": accessors,
}
description = json.dumps(asset, separators=(",", ":")).encode()
description += b" " * (-len(description) % 4)
data.extend(b"\0" * (-len(data) % 4))
glb = struct.pack("<4sII", b"glTF", 2, 28 + len(description) + len(data))
glb += struct.pack("<I4s", len(description), b"JSON") + description
glb += struct.pack("<I4s", len(data), b"BIN\0") + data
Path(sys.argv[2]).write_bytes(glb)
print(f"{len(points)} vertices, {len(triangles)} triangles, {len(glb)} bytes")
