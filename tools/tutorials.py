"""Runs every code step in content/tutorials/*.md and keeps the real output beside it.

python tools/tutorials.py                  check that each stored output is still what the code prints
python tools/tutorials.py --write [id ...] run the code and store what it prints (all tutorials, or the ones named)
Needs numpy and scikit-learn. Steps marked ```python norun are only checked for syntax.
Tutorials run side by side, one process each.
"""
import concurrent.futures, contextlib, io, os, pathlib, re, sys, tempfile

for k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[k] = "1"
root = pathlib.Path(__file__).resolve().parent.parent / "content/tutorials"
BLOCK = re.compile(r"```python( norun)?\n(.*?)\n```\n(?:```out\n(.*?)\n```\n)?", re.S)


def run(file, write):
    space, text, notes, home = {"__name__": "__tutorial__"}, file.read_text(encoding="utf-8"), [], os.getcwd()

    def step(m):
        norun, code, old = m.groups()
        if norun:
            compile(code, file.name, "exec")
            return m.group(0)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            exec(compile(code, file.name, "exec"), space)
        new = "\n".join(l.rstrip() for l in out.getvalue().rstrip().split("\n"))
        if not write and new != (old or ""):
            notes.append(f"{file.name}: output changed\n--- stored\n{old}\n--- now\n{new}")
        return f"```python\n{code}\n```\n" + (f"```out\n{new}\n```\n" if new else "")

    with tempfile.TemporaryDirectory() as tmp:
        os.chdir(tmp)
        try:
            result = BLOCK.sub(step, text)
        except Exception as e:
            result = text
            notes.append(f"{file.name}: {type(e).__name__}: {e}")
        os.chdir(home)
    if write and result != text:
        file.write_text(result, encoding="utf-8")
    return notes


if __name__ == "__main__":
    write, only = "--write" in sys.argv, {a for a in sys.argv[1:] if not a.startswith("--")}
    files = [f for f in sorted(root.glob("*.md")) if not only or f.stem in only]
    with concurrent.futures.ProcessPoolExecutor() as pool:
        notes = [n for f in pool.map(run, files, [write] * len(files)) for n in f]
    print(*notes, "FAILED" if notes else "All tutorials run", sep="\n")
    sys.exit(bool(notes))
