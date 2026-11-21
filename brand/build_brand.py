import math
import os

OUT = os.path.dirname(os.path.abspath(__file__))
INK, PAPER, SIGNAL = "#141414", "#F5F5F2", "#FF5A1F"
os.makedirs(OUT, exist_ok=True)


def f(v):
    return f"{v:.2f}".rstrip("0").rstrip(".")


def pill(cx, cy, r_from, r_to, width, angle_deg=-45):
    a = math.radians(angle_deg)
    u = (math.cos(a), math.sin(a))
    n = (-u[1], u[0])
    r = width / 2
    c1 = (cx + (r_from + r) * u[0], cy + (r_from + r) * u[1])
    c2 = (cx + (r_to - r) * u[0], cy + (r_to - r) * u[1])
    p = lambda c, s: (c[0] + s * r * n[0], c[1] + s * r * n[1])
    a1, a2, b1, b2 = p(c1, 1), p(c2, 1), p(c2, -1), p(c1, -1)
    return (f"M{f(a1[0])},{f(a1[1])} L{f(a2[0])},{f(a2[1])} A{f(r)},{f(r)} 0 0 0 {f(b1[0])},{f(b1[1])} "
            f"L{f(b2[0])},{f(b2[1])} A{f(r)},{f(r)} 0 0 0 {f(a1[0])},{f(a1[1])} Z")


def disc(cx, cy, r):
    return f"M{f(cx - r)},{f(cy)} A{f(r)},{f(r)} 0 1 0 {f(cx + r)},{f(cy)} A{f(r)},{f(r)} 0 1 0 {f(cx - r)},{f(cy)} Z"


# master: knob r96 on 256, indicator 24 wide from r32 to r82, turned up to 45°
def knob(cx=128, cy=128, r=96, scale=1.0):
    k = r / 96
    return disc(cx, cy, r), pill(cx, cy, 32 * k, 82 * k, 24 * k)


# small-size cut: fuller disc, indicator doubled in width so it survives at 16 px
def knob_small(cx=128, cy=128, r=118):
    k = r / 118
    return disc(cx, cy, r), pill(cx, cy, 18 * k, 96 * k, 48 * k)


def svg(view_w, view_h, title, body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {view_w} {view_h}" width="{view_w}" height="{view_h}" '
            f'role="img" aria-labelledby="title">\n  <title id="title">{title}</title>\n{body}</svg>\n')


def write(name, content):
    with open(os.path.join(OUT, name), "w") as fh:
        fh.write(content)


# ---- wordmark "Rein": cap 168 (y40→208), x-height 120 (y88→208), stems 32, bars thinned to 28
def wordmark(x0=0.0, fill="#000"):
    parts = []
    # R: stem, bowl (96 tall, outer r48, counter r16), 60° leg
    rx = x0
    parts.append(f"M{f(rx)},40 H{f(rx + 32)} V208 H{f(rx)} Z")
    parts.append(f"M{f(rx)},40 H{f(rx + 56)} A48,48 0 0 1 {f(rx + 56)},136 H{f(rx)} Z "
                 f"M{f(rx + 32)},72 H{f(rx + 56)} A16,16 0 0 1 {f(rx + 56)},104 H{f(rx + 32)} Z")
    leg = math.radians(64)
    dx = 88 / math.tan(leg)
    lw = 32 / math.sin(leg)
    parts.append(f"M{f(rx + 46)},120 H{f(rx + 46 + lw)} L{f(rx + 46 + lw + dx)},208 H{f(rx + 46 + dx)} Z")
    r_right = rx + 46 + lw + dx
    # e: ring r62/32 (2 units of overshoot), bar 24 thick sitting just below centre so the eye stays open;
    # the ring ends in a horizontal cut flush with the bar's underside, the aperture terminal is radial at 45°
    ex = r_right + 10 + 62
    ey = 148
    bar_top, bar_bottom = ey - 8, ey + 16
    o = lambda t, r: (ex + r * math.cos(math.radians(t)), ey + r * math.sin(math.radians(t)))
    t_out_end = math.degrees(math.asin(16 / 62))
    t_in_end = math.degrees(math.asin(16 / 32))
    o1, o2, i2, i1 = o(45, 62), o(t_out_end, 62), o(t_in_end, 32), o(45, 32)
    parts.append(f"M{f(o1[0])},{f(o1[1])} A62,62 0 1 1 {f(o2[0])},{f(o2[1])} L{f(i2[0])},{f(i2[1])} "
                 f"A32,32 0 1 0 {f(i1[0])},{f(i1[1])} Z")
    parts.append(f"M{f(ex - 40)},{f(bar_top)} H{f(ex + 46)} V{f(bar_bottom)} H{f(ex - 40)} Z")
    e_right = ex + 62
    # i: stem on the x-height, round tittle echoing the knob
    ix = e_right + 18
    parts.append(f"M{f(ix)},88 H{f(ix + 32)} V208 H{f(ix)} Z")
    parts.append(disc(ix + 16, 54, 19))
    # n: left stem, half-ring arch r52/20, right stem
    nx = ix + 32 + 18
    # arch and stems as one contour so no seam shows where they meet; the overlapping left stem squares the shoulder
    parts.append(f"M{f(nx)},208 V140 A52,52 0 0 1 {f(nx + 104)},140 V208 H{f(nx + 72)} V140 "
                 f"A20,20 0 0 0 {f(nx + 32)},140 V208 Z")
    parts.append(f"M{f(nx)},88 H{f(nx + 32)} V208 H{f(nx)} Z")
    width = nx + 104 - x0
    body = "".join(f'  <path fill="{fill}" fill-rule="evenodd" d="{d}"/>\n' for d in parts)
    return body, width


def knob_paths(knob_d, ind_d, knob_fill, ind_fill=None):
    if ind_fill is None:
        return f'  <path fill="{knob_fill}" fill-rule="evenodd" d="{knob_d} {ind_d}"/>\n'
    return f'  <path fill="{knob_fill}" d="{knob_d}"/>\n  <path fill="{ind_fill}" d="{ind_d}"/>\n'


# ---- symbol variants
k, i = knob()
write("rein-symbol.svg", svg(256, 256, "Rein symbol", knob_paths(k, i, "#000")))
write("rein-symbol-color.svg", svg(256, 256, "Rein symbol, colour on light", knob_paths(k, i, INK, SIGNAL)))
write("rein-symbol-color-dark.svg", svg(256, 256, "Rein symbol, colour on dark", knob_paths(k, i, PAPER, SIGNAL)))
write("rein-symbol-white.svg", svg(256, 256, "Rein symbol, white", knob_paths(k, i, "#FFFFFF")))
ks, is_ = knob_small()
write("rein-symbol-small.svg", svg(256, 256, "Rein symbol, small-size cut", knob_paths(ks, is_, "#000")))

# ---- wordmark + lockups (symbol diameter = cap height + overshoot)
wm, wm_w = wordmark()
write("rein-wordmark.svg", svg(int(math.ceil(wm_w)) + 8, 256, "Rein wordmark", wordmark(4)[0]))

sym_r = 86
gap = 44
lock_w = 24 + 2 * sym_r + gap + wm_w + 24
for name, kf, inf, wf in [
    ("rein-horizontal.svg", "#000", None, "#000"),
    ("rein-horizontal-color.svg", INK, SIGNAL, INK),
    ("rein-horizontal-white.svg", "#FFFFFF", None, "#FFFFFF"),
    ("rein-horizontal-color-dark.svg", PAPER, SIGNAL, PAPER),
]:
    kk, ii = knob(24 + sym_r, 124, sym_r)
    body = knob_paths(kk, ii, kf, inf) + wordmark(24 + 2 * sym_r + gap, wf)[0]
    write(name, svg(int(math.ceil(lock_w)), 256, "Rein logo", body))

# stacked: symbol 160 above the wordmark scaled to 0.55
st_scale = 0.55
st_w = max(wm_w * st_scale, 160) + 48
kk, ii = knob(st_w / 2, 104, 80)
body = knob_paths(kk, ii, INK, SIGNAL)
body += f'  <g transform="translate({f(st_w / 2 - wm_w * st_scale / 2)} {f(200)}) scale({st_scale})">\n' + wordmark(0, INK)[0] + "  </g>\n"
write("rein-stacked-color.svg", svg(int(math.ceil(st_w)), 336, "Rein logo, stacked", body))

# ---- app icons
# iOS / PWA: full-bleed square (the OS applies the mask); knob ~58% of the tile
kk, ii = knob(512, 512, 300)
write("app-icon-ios.svg", svg(1024, 1024, "Rein app icon",
                              f'  <rect width="1024" height="1024" fill="{INK}"/>\n' + knob_paths(kk, ii, PAPER, SIGNAL)))
# PWA maskable: keep the knob inside the 80% safe zone
kk, ii = knob(512, 512, 260)
write("app-icon-maskable.svg", svg(1024, 1024, "Rein app icon, maskable",
                                   f'  <rect width="1024" height="1024" fill="{INK}"/>\n' + knob_paths(kk, ii, PAPER, SIGNAL)))
# macOS: 824 tile on a 1024 canvas (Big Sur grid), knob scaled to the tile
kk, ii = knob(512, 512, 244)
write("app-icon-macos.svg", svg(1024, 1024, "Rein macOS icon",
                                f'  <rect x="100" y="100" width="824" height="824" rx="185" fill="{INK}"/>\n' + knob_paths(kk, ii, PAPER, SIGNAL)))
# favicon: small cut on the ink tile
ks, is_ = knob_small(128, 128, 100)
write("favicon.svg", svg(256, 256, "Rein favicon",
                         f'  <rect width="256" height="256" rx="56" fill="{INK}"/>\n' + knob_paths(ks, is_, PAPER, SIGNAL)))
# macOS menu bar template icons (black + alpha; macOS tints them). Connected = solid knob, idle = ring.
ks, is_ = knob_small(128, 128, 118)
write("menubar-connected.svg", svg(256, 256, "Rein menu bar, connected", knob_paths(ks, is_, "#000")))
ring = disc(128, 128, 118) + " " + disc(128, 128, 88)
write("menubar-idle.svg", svg(256, 256, "Rein menu bar, idle",
                              f'  <path fill="#000" fill-rule="evenodd" d="{ring}"/>\n  <path fill="#000" d="{pill(128, 128, 18, 96, 48)}"/>\n'))
print("wordmark width", round(wm_w, 1), "lockup width", round(lock_w, 1))
