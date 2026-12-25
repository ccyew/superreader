# Compare a good and a bad PC boot
no: 13
field: x86 platform
area: platform
level: Beginner
minutes: 45
needs: Python 3 and QEMU (`sudo apt install qemu-system-x86` on Ubuntu). Works without a real PC
intro: One machine starts and its twin does not. Boot a simulated x86 PC, take its firmware log, break the machine in three ways, and build a comparison that shows the lines that matter instead of dozens that don't.
ai: Claude reads the shortened difference and names the likely fault.
check: You make each fault yourself, so you know the right answer. You also check that the shortened log still holds the line that proves it.
## Record a real firmware log
QEMU simulates a PC, and its firmware, SeaBIOS, writes a log to a debug port. The machine has 512 MB of memory and one empty disk. We stop it after four seconds. Run `qemu-system-x86_64 --version` first. If it isn't found, install QEMU. It also exists for Windows and Mac, on qemu.org.
```python
import subprocess, tempfile, pathlib, re, difflib
folder = pathlib.Path(tempfile.mkdtemp()); disk = folder / "disk.img"
with open(disk, "wb") as d: d.truncate(64 * 2 ** 20)
DISK = ["-drive", f"file={disk},format=raw,if=virtio"]

def boot(memory=512, extra=()):
    log = folder / "boot.log"; log.unlink(missing_ok=True)
    try: subprocess.run(["qemu-system-x86_64", "-M", "q35", "-accel", "tcg", "-m", str(memory), "-display", "none", "-serial", "none", "-monitor", "none", "-no-reboot",
                         "-chardev", f"file,id=d,path={log}", "-device", "isa-debugcon,iobase=0x402,chardev=d", *extra], timeout=4, capture_output=True)
    except subprocess.TimeoutExpired: pass
    return log.read_text(errors="replace").splitlines()

good = boot(512, DISK)
print(len(good), "lines. Some of them:")
for line in good:
    if re.search(r"^Found \d+ (PCI|cpu)|virtio-blk at|^Booting|^Boot failed", line): print("  " + line)
```
```out
132 lines. Some of them:
  Found 7 PCI devices (max PCI bus is 00)
  Found 1 cpu(s) max supported 1 cpu(s)
  found virtio-blk at 00:03.0
  Booting from Hard Disk...
  Boot failed: not a bootable disk
  Booting from DVD/CD...
  Boot failed: Could not read from CDROM (code 0003)
  Booting from ROM...
  Booting from ca00:0386
```
The disk is empty, so "Boot failed" is expected. Good means here that the firmware finds every part. Another version of QEMU may print slightly different lines.
## Check that the log is steady
Boot the same machine twice. If two good boots differ, those lines are noise, and you must know them before you compare.
```python
def changed(a, b): return [l for l in difflib.ndiff(a, b) if l[0] in "+-"]
print("two good boots:", len(changed(good, boot(512, DISK))), "lines differ")
```
```out
two good boots: 0 lines differ
```
A simulator is steadier than a real PC. On real hardware, record ten good boots and drop every line that changes among them.
## Break it three ways
Remove the disk. Take away half the memory. Exchange the network card for another model.
```python
faults = {"no disk": boot(512), "half the memory": boot(256, DISK), "other network card": boot(512, [*DISK, "-nic", "user,model=rtl8139"])}
for name, log in faults.items(): print(f"{name:19} {len(changed(good, log)):3} lines differ")
```
```out
no disk              46 lines differ
half the memory      16 lines differ
other network card   26 lines differ
```
A missing disk moves the addresses of other devices, so harmless lines change too. That is the trap of comparing raw logs.
## Hide what only moved
Replace every address and size by a mark, and compare which lines exist, not where they stand. Keep PCI identity numbers, because they say which part it is.
```python
def shape(line):
    line = re.sub(r"\b(0x)?[0-9a-f]{7,16}\b(?!:)|0x[0-9a-f]+(/[0-9a-f]+)?", "#", line)          # long hex numbers
    line = re.sub(r"\b[0-9a-f]{4,5}-[0-9a-f]{4,5}\b|IO: \w+ - \w+", "#", line)                 # ranges, as in ca00-cbff
    return re.sub(r"\(len \d+\)|Returned \d+", "#", line)                              # lengths and return values

def short(a, b):
    A, B = [shape(l) for l in a], [shape(l) for l in b]
    return ["- " + l for l in dict.fromkeys(A) if l not in B] + ["+ " + l for l in dict.fromkeys(B) if l not in A]
for name, log in faults.items(): print(f"{name:19} {len(changed(good, log)):3} lines become {len(short(good, log))}")
```
```out
no disk              46 lines become 18
half the memory      16 lines become 0
other network card   26 lines become 6
```
## Read the result
```python
for name, log in faults.items():
    print(name.upper())
    for l in short(good, log)[:9]: print("  " + l[:88])
```
```out
NO DISK
  - Found 7 PCI devices (max PCI bus is 00)
  - PCI: map device bdf=00:03.0  bar 0, addr #, size # [io]
  - PCI: map device bdf=00:03.0  bar 1, addr #, size # [mem]
  - PCI: map device bdf=00:03.0  bar 4, addr #, size # [prefmem]
  - PCI: init bdf=00:03.0 id=1af4:1001
  - found virtio-blk at 00:03.0
  - pci dev 00:03.0 virtio cap at # type 5 [pci cfg access]
  - pci dev 00:03.0 virtio cap at # type 2 bar 4 at # off +# [mmio]
  - pci dev 00:03.0 virtio cap at # type 4 bar 4 at # off +# [mmio]
HALF THE MEMORY
OTHER NETWORK CARD
  - PCI: map device bdf=00:02.0  bar 2, addr #, size # [io]
  - PCI: map device bdf=00:02.0  bar 0, addr #, size # [mem]
  - PCI: map device bdf=00:02.0  bar 3, addr #, size # [mem]
  - PCI: init bdf=00:02.0 id=8086:10d3
  + PCI: map device bdf=00:02.0  bar 0, addr #, size # [io]
  + PCI: init bdf=00:02.0 id=10ec:8139
```
The missing disk and the exchanged card are plain to see. Half the memory leaves no trace. We hid it ourselves, because memory size is written as an address. A filter that removes noise can remove the fault too.
## Keep the facts that matter
Read a few facts from the full log before you hide anything. Then a change in memory can't slip through.
```python
def facts(log):
    text = "\n".join(log); ram = re.findall(r"qemu/e820: addr 0x(\w+) len 0x(\w+) \[RAM\]", text)
    return {"memory MB": sum(int(n, 16) for _, n in ram) // 2 ** 20, "PCI devices": int(re.search(r"Found (\d+) PCI", text)[1]),
            "CPUs": int(re.search(r"Found (\d+) cpu", text)[1]), "disk found": "virtio-blk at" in text}
ram = lambda log: [l for l in log if "qemu/e820" in l and "[RAM]" in l]                 # the lines behind the memory size
base = facts(good); print("good:", base, *ram(good), sep="\n  ")
for name, log in faults.items(): print(f"{name}:", {k: v for k, v in facts(log).items() if v != base[k]} or "no fact changed")
print("half the memory:", *ram(faults["half the memory"]), sep="\n  ")
```
```out
good:
  {'memory MB': 512, 'PCI devices': 7, 'CPUs': 1, 'disk found': True}
  qemu/e820: addr 0x0000000000000000 len 0x0000000020000000 [RAM]
no disk: {'PCI devices': 6, 'disk found': False}
half the memory: {'memory MB': 256}
other network card: no fact changed
half the memory:
  qemu/e820: addr 0x0000000000000000 len 0x0000000010000000 [RAM]
```
The facts catch the memory, and the short difference catches the card. You need both.
## Ask for a diagnosis with evidence
Claude was given the facts, the memory lines and the short difference, and this request: "Name the likely fault, quote the line that proves it, and give one test that could show you wrong." It did not know what we had changed. Its answers, shortened:
```python
answers = {"no disk": ("The virtio disk at PCI 00:03.0 is missing.", "PCI: init bdf=00:03.0 id=1af4:1001", "List the PCI devices. If 1af4:1001 is there, the disk is attached."),
           "half the memory": ("The machine has 256 MB instead of 512 MB.", "qemu/e820: addr 0x0000000000000000 len 0x0000000020000000 [RAM]", "Check the configured size. If it is 512 MB, the firmware reports too little."),
           "other network card": ("A Realtek RTL8139 is fitted instead of the Intel 82574L.", "PCI: init bdf=00:02.0 id=8086:10d3", "Fit the Intel card. If the log still shows 10ec:8139, the card is not the cause.")}
for name, (says, proof, test) in answers.items():
    print(f"{name}: {says}\n   line is in the good log: {proof in good}, and in the bad log: {proof in faults[name]}")
```
```out
no disk: The virtio disk at PCI 00:03.0 is missing.
   line is in the good log: True, and in the bad log: False
half the memory: The machine has 256 MB instead of 512 MB.
   line is in the good log: True, and in the bad log: False
other network card: A Realtek RTL8139 is fitted instead of the Intel 82574L.
   line is in the good log: True, and in the bad log: False
```
Each quoted line exists in the good log and is gone from the bad one. Check that every time. A diagnosis without a line you can find is only a guess.
next: Hide the fault from yourself. Let a friend change the memory, the number of processors (`-smp 2`) or the network card (`-nic none`), and find it from the log alone. Then record the serial log of a real board. It needs firmware with debug output switched on, such as a development board or a debug build.
src: SeaBIOS: how to read its debug log | https://seabios.org/Debugging.html
src: Log clean-up can remove what matters, 2026 | https://arxiv.org/abs/2610.14009
