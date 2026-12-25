title: AI for hardware design
intro: Where AI helps with signal and power integrity, layout, thermal design, x86 platforms, validation and edge devices, how far to trust it, and real projects to try it on.
checked: 2026-12-25

=== short
**AI is good at drafts and at guessing what to try next. It is poor at knowing when it is wrong.** So the areas where it helps most today are the ones where a machine can check the answer: a simulator, a compiler, a rule check, or a quote you can find on the page.

That gives you one working pattern for the whole field. AI proposes, a tool that isn't AI checks, and an engineer decides. Every project in this chapter follows it.

=== start
1. **Datasheets and reviews.** Let AI read, and make it quote. You risk little, you save time on the first day, and the checks are simple. Begin with [project 4](#hw-datasheet-check).
2. **Logs, test plans and scripts.** Boot logs, error registers, bring-up scripts and small tools. Mistakes show quickly, if you test the test. Begin with [project 13](#hw-pc-boot) or [project 14](#hw-reboot-proof).
3. **Searches around a simulator you already trust.** Let a model choose what to try next. Begin with [project 6](#hw-decoupling-search) for power, or [project 5](#hw-eye-channel) for fast links.

Leave whole boards, whole chips and anything about safety until your checks are strong. A draft that looks finished is the most expensive kind of mistake.

=== rules
- **Keep a simple rival.** Compare with a formula, a random search or the old way. In project 2 the textbook formula wins, and we show it.
- **Plant mistakes on purpose.** A check that has never caught an error has not been tested.
- **Ask who may see the design.** Customer drawings, foundry design kits and files under export control often may not leave your company. Read the contract and ask before you paste anything into an online service. A model on your own computer is one way round it.
- **Never let the same AI write the design and be its only judge.** It repeats its own misunderstanding.
- **Write down what was checked, with which tool version.** You will need it when the board comes back.

=== quiz
?? An AI writes both a serial port and its testbench, and every test passes. What do you know?
- The serial port is correct
+ The two agree with each other, which may include a shared misunderstanding
- The testbench covers every case
- The AI has seen this design before
! Both came from one reading of the specification. Write the reference yourself, and plant bugs to see whether the test catches them.
?? Your search finds a filter with 0.016 dB error. Boards with real parts land within about 0.3 dB whichever good design you pick. What next?
- Run the search for longer
- Use a larger model
+ Improve the parts or change the circuit, because tolerance now decides the result
- Report 0.016 dB as the performance
! Once the spread of the parts is larger than the difference between designs, more searching buys nothing.
?? A company says that its AI cut layout from 428 hours to 38.5. What do you ask first?
- Which programming language it uses
- How large the company is
+ Where the 428 hours came from
- Whether the boards were green
! In that case the baseline was a quoted price for manual work, and the company measured itself. It may still be true, but it is not a controlled test.
?? Firmware from an AI compiles without a warning. What does the evidence say?
- It will work on the board
+ It still needs to run on a simulated or real chip, because about a fifth of the firmware that compiled in one benchmark failed when it ran
- It is safe if the AI explains it well
- Compiling proves the register addresses
! In the EmbedGym benchmark, 99.7% of the firmware compiled, and 19.9% of what compiled failed when it ran.
?? A heat model trained on your simulator answers in a millisecond and matches it to within 1 K on average. What can you still not claim?
- That it is quick enough to explore many layouts
- That it learned from the simulator's results
+ That the real board will be within 1 K
- That the average error is small
! The model copies the simulator, including everything the simulator leaves out. Only a measurement tests both.
