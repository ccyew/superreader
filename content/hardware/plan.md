1 | fifo-testbench | Chips and FPGAs | verify | Trust an AI-written FIFO only after you attack it
2 | filter-parts | Circuits and parts | size | Let a search pick real parts for a filter
3 | hot-parts | Thermal | physics | Place three hot parts with a model that learns from a few simulations
4 | datasheet-check | Circuits and parts | read | Check what an AI read in a datasheet
5 | eye-channel | Signal integrity | signal | Open a closed eye with a few well-chosen trials
6 | decoupling-search | Power integrity | power | Check an AI's choice of decoupling capacitors
7 | return-path | PCB layout | layout | Find fast traces that cross a gap in their ground
8 | cpu-burst | Thermal | physics | Find how long a processor may boost before it gets too hot
9 | machine-check | x86 platform | platform | Decode machine-check errors and find the weak memory channel
10 | shmoo-map | Hardware validation | bench | Map where a board passes with fewer tests
11 | power-mode | Edge design | edge | Find a power mode for an edge camera with few measurements
12 | via-stub | Signal integrity | signal | Decide which vias to back-drill on a fast link
13 | pc-boot | x86 platform | platform | Compare a good and a bad PC boot
14 | reboot-proof | Hardware validation | logs | Decide how many clean boots prove a fix
15 | crosstalk-model | Signal integrity | signal | Learn crosstalk from a field solver and check the edges
16 | vr-droop | Power integrity | power | Set the load line of a processor regulator and check the droop
17 | length-match | PCB layout | layout | Check length matching on a DDR byte lane
18 | chassis-flow | Thermal | physics | Balance the airflow in a small server
19 | power-sequence | x86 platform | platform | Check an x86 power-up sequence against its rules
20 | log-triage | Hardware validation | logs | Sort a thousand boot logs into a handful of faults
21 | sealed-box | Edge design | edge | Predict whether a sealed box will slow down in the sun
22 | netlist-review | Circuits and parts | schematic | Review a KiCad netlist for missing pull-ups and lonely pins
23 | sparam-audit | Signal integrity | signal | Check an S-parameter file before you trust it
24 | plane-drop | Power integrity | power | Find the voltage drop across a power plane
25 | diff-pair-audit | PCB layout | layout | Audit the differential pairs of a finished board
26 | fan-curve | Thermal | physics | Learn a fan curve that keeps chips cool and quiet
27 | acpi-review | x86 platform | platform | Review ACPI tables with the compiler as judge
28 | spec-to-tests | Hardware validation | logs | Turn a specification into a test list with no gaps
29 | quantise-check | Edge design | edge | Shrink a model to 8 bits and find what broke
30 | uart-reference | Chips and FPGAs | rtl | Check an AI-written serial port against a Python model
31 | ddr-termination | Signal integrity | signal | Choose the termination for a DDR memory bus
32 | worst-load | Power integrity | power | Search for the load pattern that hurts a rail most
33 | bga-escape | PCB layout | layout | Plan the way out of a BGA before you route it
34 | thermal-paste | Thermal | physics | See how much the thermal paste decides
35 | pcie-lanes | x86 platform | platform | Check a PCIe lane map for swaps and lost lanes
36 | guard-band | Hardware validation | bench | Set a test limit when the meter is not perfect
37 | wide-input | Edge design | edge | Survive a noisy 24 volt supply
38 | errata-search | Circuits and parts | read | Search errata by meaning and keep the page number
39 | impedance-guess | Signal integrity | signal | Predict trace impedance and compare with the formula
40 | anti-resonance | Power integrity | power | Find the two capacitors that fight each other
41 | trace-width | PCB layout | layout | Check trace widths against current across a whole board
42 | fin-spacing | Thermal | physics | Find the best fin spacing for a heat sink
43 | spd-check | x86 platform | platform | Read a memory module and prove every byte
44 | corner-pick | Hardware validation | bench | Choose which temperature and voltage corners to test first
45 | camera-budget | Edge design | edge | Fit an AI camera into ten watts
46 | solder-paste | Mechanical and production | inspect | Predict bad solder joints from paste measurements
47 | clock-jitter | Signal integrity | signal | Split clock jitter into its causes
48 | via-current | Power integrity | power | Count the vias that a power path needs
49 | tiny-placer | PCB layout | layout | Write a small placer and compare annealing with learning
50 | thermal-camera | Thermal | physics | Find the hot fault in a thermal picture
51 | post-codes | x86 platform | platform | Turn POST codes into a fault tree
52 | scope-anomaly | Hardware validation | bench | Spot the odd waveform among ten thousand
53 | ota-update | Edge design | firmware | Survive a power cut in the middle of an update
54 | second-source | Circuits and parts | parts | Rank replacement parts and refuse the ones that don't fit
55 | eye-model | Signal integrity | signal | Learn an eye diagram and test it outside its range
56 | noise-budget | Power integrity | power | Build a noise budget for a rail and find the loudest part
57 | emc-check | PCB layout | layout | Find loops that may radiate before you order the board
58 | regulator-heat | Thermal | physics | Check a regulator stage at every operating point
59 | uefi-test | x86 platform | platform | Write a small UEFI test and run it in QEMU
60 | bench-limits | Hardware validation | bench | Let an agent run a safe bench with hard limits
61 | sleep-current | Edge design | edge | Find what wakes the device from a current trace
62 | arbiter-formal | Chips and FPGAs | verify | Prove that an arbiter never grants two requests
63 | skew-budget | Signal integrity | signal | Find the skew that a differential pair can bear
64 | cap-aging | Power integrity | power | Pick capacitors that still work hot, old and under voltage
65 | maze-router | PCB layout | layout | Write a grid router and let a model choose the net order
66 | solder-fatigue | Thermal | physics | Estimate solder fatigue from temperature cycles
67 | strap-check | x86 platform | platform | Check boot straps and pull resistors on a PC board
68 | requirement-trace | Hardware validation | logs | Link requirements to tests and find the orphans
69 | i2c-driver-sim | Edge design | firmware | Run an AI-written sensor driver on a simulated chip
70 | register-map | Circuits and parts | read | Turn a register table into a C header and prove they agree
