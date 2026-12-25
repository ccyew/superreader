# Trust an AI-written FIFO only after you attack it
no: 1
field: Chips and FPGAs
area: verify
level: Intermediate
minutes: 60
needs: Python 3, NumPy and Icarus Verilog (`sudo apt install iverilog yosys` on Ubuntu)
intro: An AI can write a small buffer in seconds. You build the test that decides whether it may go into your design, then prove that the test works by breaking the buffer on purpose.
ai: Drafts the Verilog from a written specification.
check: You own the specification, the reference model and the planted bugs. The AI must not write both the design and the only test of it.
## Write the request like a specification
A vague request gets a plausible answer. Name the ports, the reset, the behaviour at both limits, and what must never happen. This is the request that Claude was given:

- Write a synchronous FIFO in plain Verilog-2001, module `fifo`, parameters `W=8` and `A=3` (depth 2 to the power A).
- Inputs `clk`, `rst` (synchronous, active high), `push`, `pop`, `din`. Outputs `dout`, `full`, `empty`.
- `dout` shows the oldest word whenever `empty` is 0.
- A push while full is ignored, and so is a pop while empty. A push and a pop together both count if each is allowed.
- All 8 places must be usable.

The answer, saved as it came:
```python
from pathlib import Path
import subprocess, re

good = """
module fifo #(parameter W = 8, A = 3) (
  input clk, input rst, input push, input pop, input [W-1:0] din,
  output [W-1:0] dout, output full, output empty);
  reg [W-1:0] mem [0:(1<<A)-1];
  reg [A:0] wp, rp;                       // one extra bit tells full from empty
  wire do_push = push && !full;
  wire do_pop  = pop && !empty;
  assign empty = (wp == rp);
  assign full  = (wp[A] != rp[A]) && (wp[A-1:0] == rp[A-1:0]);
  assign dout  = mem[rp[A-1:0]];
  always @(posedge clk)
    if (rst) begin wp <= 0; rp <= 0; end
    else begin
      if (do_push) begin mem[wp[A-1:0]] <= din; wp <= wp + 1'b1; end
      if (do_pop) rp <= rp + 1'b1;
    end
endmodule
"""
Path("fifo.v").write_text(good)
print(len(good.strip().splitlines()), "lines of Verilog")
```
```out
17 lines of Verilog
```
## Make the test inputs and the right answers in Python
The reference model is a plain Python list, so it is easy to believe. It follows the specification and never looks at the Verilog. The traffic changes mood every 50 cycles: mostly pushes, mostly pops, then balanced. Even coin flips would reach the limits far less often. Every 400 cycles there is a reset in the middle of the traffic.
```python
import numpy as np

def traffic(cycles, seed):
    rng, rows, model = np.random.default_rng(seed), [], []
    for t in range(cycles):
        p, q = [(0.9, 0.2), (0.2, 0.9), (0.6, 0.6)][(t // 50) % 3]
        push, pop, din = int(rng.random() < p), int(rng.random() < q), int(rng.integers(256))
        rst = int(t % 400 == 380)
        full, empty = len(model) == 8, len(model) == 0
        rows.append((rst, push, pop, din, int(full), int(empty), model[0] if model else 0))
        if rst: model = []; continue
        if pop and not empty: model.pop(0)
        if push and not full: model.append(din)
    return rows

rows = traffic(3000, seed=1)
print("cycles full:", sum(r[4] for r in rows), " cycles empty:", sum(r[5] for r in rows))
print("push while full:", sum(r[1] and r[4] for r in rows), " pop while empty:", sum(r[2] and r[5] for r in rows))
print("resets with words waiting:", sum(r[0] and not r[5] for r in rows))
```
```out
cycles full: 691  cycles empty: 747
push while full: 606  pop while empty: 649
resets with words waiting: 4
```
These counts are your coverage. If one of them were 0, the test would pass without ever trying the hard cases.
## Compare the design with the model on every cycle
The testbench reads the rows, drives the inputs just after a clock edge, and compares the outputs before the next one. `!==` also catches unknown values, which `!=` lets through.
```python
bench = """
module tb;
  reg clk = 0, rst = 1, push = 0, pop = 0; reg [7:0] din = 0;
  wire [7:0] dout; wire full, empty;
  fifo dut(.clk(clk), .rst(rst), .push(push), .pop(pop), .din(din), .dout(dout), .full(full), .empty(empty));
  always #5 clk = ~clk;
  integer f, n, t, bad; reg xfull, xempty; reg [7:0] xdout;
  initial begin
    bad = 0; t = 0; f = $fopen("rows.txt", "r");
    @(posedge clk); @(posedge clk); #1;
    n = $fscanf(f, "%b %b %b %h %b %b %h", rst, push, pop, din, xfull, xempty, xdout);
    while (n == 7) begin
      #1 if (full !== xfull || empty !== xempty || (!xempty && dout !== xdout)) begin
        if (bad == 0) $display("first mismatch at cycle %0d", t);
        bad = bad + 1;
      end
      @(posedge clk); #1 t = t + 1;
      n = $fscanf(f, "%b %b %b %h %b %b %h", rst, push, pop, din, xfull, xempty, xdout);
    end
    $display("%0d cycles, %0d mismatches", t, bad); $finish;
  end
endmodule
"""
Path("tb.v").write_text(bench)

def simulate(verilog, rows):
    Path("dut.v").write_text(verilog)
    Path("rows.txt").write_text("\n".join("%d %d %d %02x %d %d %02x" % r for r in rows) + "\n")
    subprocess.run(["iverilog", "-g2001", "-o", "sim", "tb.v", "dut.v"], check=True)
    out = subprocess.run(["vvp", "sim"], capture_output=True, text=True, check=True).stdout
    return [l for l in out.splitlines() if "cycle" in l]

print(*simulate(good, rows), sep="\n")
```
```out
3000 cycles, 0 mismatches
```
## Test the test
A clean result can mean a good design or a blind test. Plant five believable bugs, one at a time. A useful test catches all of them.
```python
bugs = {
    "accepts a push when full": ("push && !full", "push"),
    "accepts a pop when empty": ("pop && !empty", "pop"),
    "full one word early": ("assign full  = (wp[A] != rp[A]) && (wp[A-1:0] == rp[A-1:0]);", "assign full  = ((wp - rp) >= (1<<A) - 1);"),
    "a pop blocks a push": ("if (do_push)", "if (do_push && !do_pop)"),
    "reset forgets the read pointer": ("wp <= 0; rp <= 0;", "wp <= 0;"),
}
for name, (old, new) in bugs.items():
    assert good.count(old) == 1
    print(f"{name:32}", " / ".join(simulate(good.replace(old, new), rows)))
```
```out
accepts a push when full         first mismatch at cycle 13 / 3000 cycles, 1087 mismatches
accepts a pop when empty         first mismatch at cycle 61 / 3000 cycles, 2270 mismatches
full one word early              first mismatch at cycle 11 / 3000 cycles, 1480 mismatches
a pop blocks a push              first mismatch at cycle 7 / 3000 cycles, 1680 mismatches
reset forgets the read pointer   first mismatch at cycle 0 / 3000 cycles, 3000 mismatches
```
## See what a lazy test would miss
Many first tests write a few words, read them back and stop. Run the same five bugs through that test.
```python
lazy, model = [], []
for t in range(12):
    push, pop, din = int(t < 6), int(t >= 6), 16 + t
    lazy.append((0, push, pop, din, 0, int(not model), model[0] if model else 0))
    if pop: model.pop(0)
    if push: model.append(din)

for name, (old, new) in bugs.items():
    caught = "0 mismatches" not in simulate(good.replace(old, new), lazy)[-1]
    print(f"{name:32}", "caught" if caught else "MISSED")
```
```out
accepts a push when full         MISSED
accepts a pop when empty         MISSED
full one word early              MISSED
a pop blocks a push              MISSED
reset forgets the read pointer   caught
```
The last bug is caught by luck. The simulator starts every register as unknown, so a pointer without a reset shows at once. Many FPGAs start registers at 0, and there the bug would hide until the first reset in real use. That is why the full test resets in mid-traffic.
## Ask what it costs
A design can be right and still not fit. Yosys turns the Verilog into generic cells, so you can count the storage and compare it with a sum on paper.
```python
log = subprocess.run(["yosys", "-p", "read_verilog fifo.v; synth -top fifo; stat"], capture_output=True, text=True, check=True).stdout
cells = {k: int(v) for k, v in re.findall(r"\$_(\w+)_\s+(\d+)", log.split("Printing statistics")[-1])}
flops = sum(v for k, v in cells.items() if "DFF" in k)
print("flip-flops:", flops, " expected:", 8 * 8 + 2 * 4)
```
```out
flip-flops: 75  expected: 72
```
The sum is 8 words of 8 bits plus two 4-bit pointers. Yosys reports three more, and its log says why: it copied the three address bits of the read pointer into a register of their own beside the memory. That is harmless here. When a tool's number differs from your sum, find the reason before you go on.
next: Give the same specification to an AI you use and run its answer through your test. Then ask for a version with separate read and write clocks. This test can't judge that one, because crossing clocks needs its own checks.
src: Icarus Verilog documentation | https://steveicarus.github.io/iverilog/
src: Yosys documentation | https://yosyshq.readthedocs.io/projects/yosys/en/latest/
src: CVDP benchmark, where test writing is harder for AI than design | https://arxiv.org/abs/2506.14074
