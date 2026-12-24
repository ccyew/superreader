"""Runs every code block in content/deep/*.md and keeps the real output beside it.

python tools/deep.py                 check that each stored output is still what the code prints
python tools/deep.py --write [n ...] run the code and store what it prints (all lessons, or the ones named)
Needs numpy and scikit-learn. The blocks of one lesson share their variables; ```python norun is only checked for syntax.
Lessons run side by side, one process each.
"""
import concurrent.futures, contextlib, io, os, pathlib, re, sys

for k in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ[k] = "1"
folder = pathlib.Path(__file__).resolve().parent.parent / "content/deep"
BLOCK = re.compile(r"```python( norun)?\n(.*?)\n```\n(?:```out\n(.*?)\n```\n)?", re.S)


def run(part, write):
    n, space, notes = part.split(" | ")[0], {"__name__": "__deep__"}, []

    def step(m):
        norun, code, old = m.groups()
        if norun:
            compile(code, f"lesson {n}", "exec")
            return m.group(0)
        out = io.StringIO()
        with contextlib.redirect_stdout(out):
            exec(compile(code, f"lesson {n}", "exec"), space)
        new = "\n".join(l.rstrip() for l in out.getvalue().rstrip().split("\n"))
        if not write and new != (old or ""):
            notes.append(f"Lesson {n}: output changed\n--- stored\n{old}\n--- now\n{new}")
        return f"```python\n{code}\n```\n" + (f"```out\n{new}\n```\n" if new else "")

    try:
        return BLOCK.sub(step, part), notes
    except Exception as e:
        return part, [f"Lesson {n}: {type(e).__name__}: {e}"]


if __name__ == "__main__":
    write, only = "--write" in sys.argv, {a for a in sys.argv[1:] if a.isdigit()}
    failed = 0
    with concurrent.futures.ProcessPoolExecutor() as pool:
        for file in sorted(folder.glob("*.md")):
            text = file.read_text(encoding="utf-8")
            first, *parts = re.split(r"^=== ", text, flags=re.M)
            jobs = [pool.submit(run, p, write) if not only or p.split(" | ")[0] in only else None for p in parts]
            done = [j.result() if j else (p, []) for j, p in zip(jobs, parts)]
            for _, notes in done:
                failed += len(notes)
                for note in notes:
                    print(note)
            result = "=== ".join([first, *(p for p, _ in done)])
            if write and result != text:
                file.write_text(result, encoding="utf-8")
    print("FAILED" if failed else "All deep dives run")
    sys.exit(bool(failed))
