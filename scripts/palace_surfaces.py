"""Clip overlapping rectangular cladding before Blender triangulates the boxes.

All coordinates are metres. Work within one static export group only. Never
discard overlapping faces from independently toggled objects or alpha cards.
"""
from collections import defaultdict

EPS = 0.00001


def subtract(rect, cut):
    """Remainder of a rectangle with the intersection removed, in disjoint strips."""
    l, b, r, t = rect
    x0, y0, x1, y1 = cut
    x0, y0, x1, y1 = max(l, x0), max(b, y0), min(r, x1), min(t, y1)
    if x1-x0 <= EPS or y1-y0 <= EPS:
        yield rect
        return
    if x0-l > EPS:
        yield l, b, x0, t
    if r-x1 > EPS:
        yield x1, b, r, t
    if y0-b > EPS:
        yield x0, b, x1, y0
    if t-y1 > EPS:
        yield x0, y1, x1, t


def clipped_faces(faces, vertices, uvs, colors, materials, boxes, paving):
    """Return face replacements, leaving other faces and indexing intact.

    Later trim owns the common area of two outward-facing surfaces. On
    overlapping paving slabs the higher walk owns its footprint, including
    tiny designed steps that can disappear at Draco or camera precision.
    """
    groups = defaultdict(list)
    for start in boxes:
        for idx in range(start, start+5):  # buried downward caps are never sampled
            poly = faces[idx]
            p0, p1, _, p3 = [vertices[k] for k in poly]
            u = max(range(3), key=lambda a: abs(p1[a]-p0[a]))
            v = max(range(3), key=lambda a: abs(p3[a]-p0[a]))
            if u == v or abs(p1[u]-p0[u]) < EPS or abs(p3[v]-p0[v]) < EPS:
                continue
            n = 3-u-v
            a, b = (n+1) % 3, (n+2) % 3
            sign = ((p1[a]-p0[a])*(p3[b]-p0[b]) - (p1[b]-p0[b])*(p3[a]-p0[a])) > 0
            plane = round(p0[n], 6)
            rect = (min(p0[a],p3[a],p1[a]), min(p0[b],p3[b],p1[b]),
                    max(p0[a],p3[a],p1[a]), max(p0[b],p3[b],p1[b]))
            item = (rect, idx, plane, u, v)
            groups[n, sign, plane].append(item)
            if n == 2 and sign and -.1 <= plane < .25 and materials[idx] in paving:
                groups[n, sign, None].append(item)

    cuts = defaultdict(list)
    for (_, _, plane), group in groups.items():
        # Sweep from left to right. Frieze panels that only share an edge
        # never enter the cut list. Opposite normals remain independent.
        active = []
        for item in sorted(group):
            rect, idx, z, u, v = item
            active = [old for old in active if old[0][2]-rect[0] > EPS]
            for other, oi, oz, ou, ov in active:
                if rect[1]+EPS >= other[3] or other[1]+EPS >= rect[3]:
                    continue
                if plane is None and (z == oz or abs(z-oz) > .024):
                    continue
                if (z, idx) > (oz, oi):
                    cuts[oi, ou, ov, other].append(rect)
                else:
                    cuts[idx, u, v, rect].append(other)
            active.append(item)

    results = {}
    for (idx, u, v, rect), masks in cuts.items():
        pieces = [rect]
        for mask in masks:
            pieces = [r for piece in pieces for r in subtract(piece, mask)]
            if not pieces:
                break
        # Interpolate from the original face, never remap or repeat the
        # painting on each fragment. Maintain the initial winding order.
        poly = faces[idx]
        i0, i1, _, i3 = poly
        base = vertices[i0]
        fwd_u, fwd_v = vertices[i1][u]-base[u], vertices[i3][v]-base[v]
        a = (4-u-v) % 3
        replacements = []
        for piece in pieces:
            first = len(vertices)
            for i in poly:
                point = list(vertices[i])
                for axis in (u, v):
                    xy = 0 if axis == a else 1
                    point[axis] = piece[xy+2] if point[axis] > (rect[xy]+rect[xy+2])/2 else piece[xy]
                t, s = (point[u]-base[u])/fwd_u, (point[v]-base[v])/fwd_v
                uv = tuple(uvs[i0][k] + t*(uvs[i1][k]-uvs[i0][k]) + s*(uvs[i3][k]-uvs[i0][k]) for k in (0,1))
                vertices.append(tuple(point))
                uvs.append(uv)
                colors.append(colors[i])
            replacements.append(tuple(range(first,first+4)))
        results[idx] = replacements
    return results
