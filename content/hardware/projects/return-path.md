# Find fast traces that cross a gap in their ground
no: 7
field: PCB layout
area: layout
level: Intermediate
minutes: 60
needs: Python 3 only. The board is text in the format of a KiCad file
intro: A rule check can pass while a fast trace crosses a slot in the plane below it. Build a small check that reads the board file and finds those places, and see how an easy version of it misses the worst one.
ai: Claude drafts the reader for the board file and the checks.
check: You say which nets are fast and which layer carries their return current. You plant faults whose answer you know, and count how many the check finds.
## Start with a board that has known faults
At high speed, the return current flows in the plane right under the trace. If the plane has a slot there, the current must go round it. That makes a loop, which radiates and picks up noise. This invented board has a slot from x = 48 to 52 mm that splits the plane at the top but not at the bottom. Four fast traces run on it. You can see the right answers from the numbers.
```python
BOARD = """(kicad_pcb (version 20221018)
 (net 0 "") (net 1 "GND") (net 2 "PCIE_TX") (net 3 "USB_DP") (net 4 "CLK100") (net 5 "LED") (net 6 "SATA_RX")
 (zone (net 1) (layer "In1.Cu") (polygon (pts (xy 0 0) (xy 100 0) (xy 100 80) (xy 0 80))) (filled_polygon (layer "In1.Cu")
   (pts (xy 0 0) (xy 48 0) (xy 48 60) (xy 52 60) (xy 52 0) (xy 100 0) (xy 100 80) (xy 0 80))))
 (segment (start 10 20) (end 90 20) (width 0.15) (layer "F.Cu") (net 2))
 (segment (start 10 70) (end 90 70) (width 0.15) (layer "F.Cu") (net 3))
 (segment (start 20 10) (end 50 40) (width 0.15) (layer "F.Cu") (net 4)) (segment (start 50 40) (end 50 58) (width 0.15) (layer "F.Cu") (net 4))
 (segment (start 10 30) (end 90 30) (width 0.25) (layer "F.Cu") (net 5))
 (segment (start 60 50) (end 80 50) (width 0.15) (layer "F.Cu") (net 6)) (via (at 80 50) (size 0.5) (drill 0.25) (layers "F.Cu" "B.Cu") (net 6))
 (segment (start 80 50) (end 95 50) (width 0.15) (layer "B.Cu") (net 6))
 (via (at 20 72) (size 0.5) (drill 0.25) (layers "F.Cu" "B.Cu") (net 1)))"""
FAST = {"PCIE_TX", "USB_DP", "CLK100", "SATA_RX"}
print(len(BOARD.splitlines()), "lines of board file")
```
```out
11 lines of board file
```
PCIE_TX crosses the slot. CLK100 runs along inside it. USB_DP passes below its end, so it is fine. LED crosses too, but it is slow. SATA_RX changes layer with no ground via near it.
## Read the file
KiCad files are nested brackets. This reader turns them into nested lists. It was drafted by Claude and needs nothing outside Python.
```python
import re, math

def parse(text):
    stack = [[]]
    for quoted, bracket, word in re.findall(r'"([^"]*)"|([()])|([^\s()"]+)', text):
        if bracket == "(": stack.append([])
        elif bracket == ")": done = stack.pop(); stack[-1].append(done)
        else: stack[-1].append(word or quoted)
    return stack[0][0]

pick = lambda node, name: [x for x in node if isinstance(x, list) and x and x[0] == name]
one = lambda node, name: pick(node, name)[0][1:]
xy = lambda v: tuple(map(float, v[:2]))

board = parse(BOARD)
nets = {n[1]: n[2] for n in pick(board, "net")}; name = lambda v: nets.get(v, v)          # newer files give the name itself
REF = "In1.Cu"                                          # the layer that carries the return current of the top layer
tracks = [(name(one(s, "net")[0]), one(s, "layer")[0], xy(one(s, "start")), xy(one(s, "end"))) for s in pick(board, "segment")]
vias = [(name(one(v, "net")[0]), xy(one(v, "at"))) for v in pick(board, "via")]
def ground(b): return [[xy(p[1:]) for p in pick(pick(fill, "pts")[0], "xy")] for z in pick(b, "zone") if name(one(z, "net")[0]) == "GND"
                       for fill in pick(z, "filled_polygon") if one(fill, "layer")[0] == REF]
planes = ground(board)
print(f"{len(nets) - 1} nets, {len(tracks)} track pieces, {len(vias)} vias, {len(planes)} filled plane")
```
```out
6 nets, 7 track pieces, 2 vias, 1 filled plane
```
Notice `filled_polygon`. The outline that the designer drew has no slot in it. Only the filled copper does. A check that reads the outline finds nothing. Notice `REF` too. Most boards also have ground copper on the outer layers, and that must not hide a slot in the plane.
## Try the easy check first
The easy check asks whether both ends of each piece have copper below. It looks reasonable.
```python
def inside(p, poly):                                    # count how often a line to the right crosses the edge
    x, y = p; hit = False
    for (x1, y1), (x2, y2) in zip(poly, poly[1:] + poly[:1]):
        if (y1 > y) != (y2 > y) and x < (x2 - x1) * (y - y1) / (y2 - y1) + x1: hit = not hit
    return hit

copper = lambda p: any(inside(p, poly) for poly in planes)
fast = [t for t in tracks if t[0] in FAST]
print("ends only:", sorted({n for n, _, a, b in fast if not (copper(a) and copper(b))}))
```
```out
ends only: ['CLK100']
```
It finds the clock and misses PCIE_TX, the clearest fault on the board. Both of that trace's ends are on solid ground.
## Walk along the trace
Test a point every 0.1 mm and add up the length without copper below. Leave out pieces on the bottom layer, because their nearest plane is a different one.
```python
def gap(a, b, step=0.1):
    d = math.dist(a, b); n = max(1, round(d / step))
    return sum(not copper((a[0] + (b[0] - a[0]) * (i + .5) / n, a[1] + (b[1] - a[1]) * (i + .5) / n)) for i in range(n)) * d / n

found = {}
for net, layer, a, b in fast:
    if layer == "F.Cu": found[net] = found.get(net, 0) + gap(a, b)
for net, mm in sorted(found.items(), key=lambda r: -r[1]): print(f"{net:8} {mm:5.1f} mm without ground below", "FAULT" if mm > 0.5 else "ok")
```
```out
CLK100    20.8 mm without ground below FAULT
PCIE_TX    4.0 mm without ground below FAULT
USB_DP     0.0 mm without ground below ok
SATA_RX    0.0 mm without ground below ok
```
By hand, PCIE_TX has 4 mm over the slot. CLK100 enters at x = 48 and has 2.8 mm on the slope plus 18 mm straight, which makes 20.8 mm.
## Look at the layer changes
When a fast trace changes layer, its return current must change plane too. Without a ground via close by, it takes a long way round. A common rule asks for one within about 1 mm. Choose your own limit.
```python
def nearest(net_at): return min(math.dist(net_at, p) for n, p in vias if n == "GND")
for net, p in vias:
    if net in FAST: print(f"{net} changes layer at {p}: nearest ground via {nearest(p):.1f} mm away", "FAULT" if nearest(p) > 1 else "ok")
```
```out
SATA_RX changes layer at (80.0, 50.0): nearest ground via 63.9 mm away FAULT
```
## Test the test
Move the slot, and the answers must move with it. Close it, and the slot faults must go. Pour ground on the bottom layer, or make the plane a power plane, and the faults must not disappear.
```python
def faults(text):
    global planes
    planes = ground(parse(text))
    total = {}
    for net, layer, p, q in fast:
        if layer == "F.Cu": total[net] = total.get(net, 0) + gap(p, q)
    return sorted(n for n, mm in total.items() if mm > 0.5)

print("as drawn:     ", faults(BOARD))
print("slot closed:  ", faults(BOARD.replace("(xy 48 0) (xy 48 60) (xy 52 60) (xy 52 0) ", "")))
print("slot longer:  ", faults(BOARD.replace("48 60", "48 75").replace("52 60", "52 75")))
pour = ' (zone (net 1) (layer "B.Cu") (filled_polygon (layer "B.Cu") (pts (xy 0 0) (xy 100 0) (xy 100 80) (xy 0 80))))\n (segment (start 10 20)'
print("ground pour:  ", faults(BOARD.replace(" (segment (start 10 20)", pour)))
print("not ground:   ", faults(BOARD.replace("(zone (net 1)", "(zone (net 5)")))
```
```out
as drawn:      ['CLK100', 'PCIE_TX']
slot closed:   []
slot longer:   ['CLK100', 'PCIE_TX', 'USB_DP']
ground pour:   ['CLK100', 'PCIE_TX']
not ground:    ['CLK100', 'PCIE_TX', 'SATA_RX', 'USB_DP']
```
This check knows only one plane, straight tracks and one layer above it. It ignores arcs, plane changes and the width of the return path. Use it to choose where to look. Then look.
next: Save a board of your own as a `.kicad_pcb` file, read it with `open(...).read()`, and list your own fast nets. Fill all zones in KiCad before you save. Set `REF` to the plane under your top layer. We tested the reader on this small board only, so compare a few of its tracks with KiCad first. Then add the bottom layer with its own plane.
src: The KiCad board file format | https://dev-docs.kicad.org/en/file-formats/sexpr-pcb/
src: PrimePCB: boards that pass the rule check and still fail, 2026 | https://arxiv.org/abs/2612.31262
