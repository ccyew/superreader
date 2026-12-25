"""Runs the code of the hardware projects and keeps the real output beside it. Same rules as tools/tutorials.py.

python tools/hardware.py                    check that each stored output is still what the code prints
python tools/hardware.py --write [id ...]   run the code and store what it prints (all projects, or the ones named)
python tools/hardware.py --file DRAFT.md [--write]   the same for a draft outside this folder
Run sh tools/hardware.sh first: some projects call Icarus Verilog, Yosys or ngspice.
"""
import concurrent.futures, pathlib, sys

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
from tutorials import run

if __name__ == "__main__":
    args = sys.argv[1:]
    write = "--write" in args
    if "--file" in args:
        files = [pathlib.Path(args[args.index("--file") + 1]).resolve()]
    else:
        only = {a for a in args if not a.startswith("--")}
        files = [f for f in sorted((pathlib.Path(__file__).resolve().parent.parent / "content/hardware/projects").glob("*.md")) if not only or f.stem in only]
    if not files:
        sys.exit("No such project")
    with concurrent.futures.ProcessPoolExecutor() as pool:
        notes = [n for f in pool.map(run, files, [write] * len(files)) for n in f]
    print(*notes, "FAILED" if notes else f"{len(files)} hardware projects run", sep="\n")
    sys.exit(bool(notes))
