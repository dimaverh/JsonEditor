import struct, zlib, math

S = 1024

def chaikin(pts, n=3):
    for _ in range(n):
        out = [pts[0]]
        for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
            out.append((0.75*x0 + 0.25*x1, 0.75*y0 + 0.25*y1))
            out.append((0.25*x0 + 0.75*x1, 0.25*y0 + 0.75*y1))
        out.append(pts[-1])
        pts = out
    return pts

left = chaikin([(430,220),(370,235),(345,290),(345,440),(330,490),(270,512),
                (330,534),(345,584),(345,734),(370,789),(430,804)])
right = [(S - x, y) for x, y in left]

def segs(pts):
    return list(zip(pts, pts[1:]))

brace_segs = segs(left) + segs(right)
bar_g = [((452, 430), (452, 594))]
bar_r = [((572, 430), (572, 594))]

def dist(px, py, seglist):
    best = 1e9
    for (x0, y0), (x1, y1) in seglist:
        dx, dy = x1 - x0, y1 - y0
        l2 = dx*dx + dy*dy
        t = 0 if l2 == 0 else max(0, min(1, ((px-x0)*dx + (py-y0)*dy) / l2))
        d = math.hypot(px - (x0 + t*dx), py - (y0 + t*dy))
        if d < best:
            best = d
    return best

def smooth(d, r):
    return max(0.0, min(1.0, r + 0.5 - d))

def mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))

def over(base, col, a):
    return tuple(base[i] * (1 - a) + col[i] * a for i in range(3))

def squircle_alpha(x, y):
    nx, ny = (x - S/2) / 448, (y - S/2) / 448
    v = abs(nx) ** 5 + abs(ny) ** 5
    return max(0.0, min(1.0, (1 - v) * 40)) if v < 1.05 else 0.0

BR_W = 26
BAR_W = 20
rows = []
for y in range(S):
    row = bytearray([0])
    for x in range(S):
        a = squircle_alpha(x, y)
        if a <= 0:
            row += b"\x00\x00\x00\x00"
            continue
        base = mix((15, 23, 42), (30, 41, 59), (x + y) / (2 * S))
        if 200 < y < 830:
            d = dist(x, y, brace_segs)
            if d < 70:
                base = over(base, (56, 189, 248), math.exp(-d / 22) * 0.35)
            c = smooth(d, BR_W)
            if c > 0:
                col = mix((56, 189, 248), (167, 139, 250), (y - 220) / 584)
                base = over(base, col, c)
            if 400 < y < 620 and 420 < x < 610:
                cg = smooth(dist(x, y, bar_g), BAR_W)
                cr = smooth(dist(x, y, bar_r), BAR_W)
                if cg > 0:
                    base = over(base, (74, 222, 128), cg)
                if cr > 0:
                    base = over(base, (248, 113, 113), cr)
        row += bytes((int(base[0]), int(base[1]), int(base[2]), int(a * 255)))
    rows.append(bytes(row))

def chunk(t, d):
    return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

png = (b"\x89PNG\r\n\x1a\n"
       + chunk(b"IHDR", struct.pack(">IIBBBBB", S, S, 8, 6, 0, 0, 0))
       + chunk(b"IDAT", zlib.compress(b"".join(rows), 9))
       + chunk(b"IEND", b""))

open("app-icon.png", "wb").write(png)
print("ok", len(png))
