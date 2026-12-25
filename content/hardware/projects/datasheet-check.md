# Check what an AI read in a datasheet
no: 4
field: Circuits and parts
area: read
level: Beginner
minutes: 40
needs: Python 3, and one file, `check.py`. Add each step below the last and run `python3 check.py`
intro: AI reads datasheets quickly and gets some facts wrong. Make it give its evidence, then let a short program refuse every number that the page does not support.
ai: Finds the limits on a datasheet page and copies the line that each number came from.
check: You decide which facts you need and which row of which table they must come from. That list is your engineering judgement, and the program holds the AI to it.
## Start with a page you can check by eye
This part is invented, so that you can see every line and nothing here goes out of date. The traps are real ones: a limit for survival beside a limit for use, a typical value beside a maximum, and two units for current. Each heading ends with a colon, so that the program can find it.
```python
page = """ABSOLUTE MAXIMUM RATINGS:
Input voltage VIN to GND: -0.3 V to 20 V
Junction temperature: 150 C
RECOMMENDED OPERATING CONDITIONS:
Input voltage VIN: 4.5 V to 17 V
Output current: 0 A to 3 A
Junction temperature: -40 C to 125 C
ELECTRICAL CHARACTERISTICS:
Feedback voltage VFB: min 0.788 V, typ 0.800 V, max 0.812 V
Quiescent current: typ 190 uA, max 280 uA
Switching frequency: typ 500 kHz"""

sections = {}
for line in page.splitlines():
    if line.endswith(":"): now = line[:-1]; sections[now] = []
    else: sections[now].append(line)
for name, lines in sections.items(): print(name, len(lines), "lines")
```
```out
ABSOLUTE MAXIMUM RATINGS 2 lines
RECOMMENDED OPERATING CONDITIONS 3 lines
ELECTRICAL CHARACTERISTICS 3 lines
```
On a real datasheet, print this list first. If a heading is missing, its lines land in the wrong section.
## Write down what you need, and where it must come from
For each fact, name the section, the words that begin the row, and which number in the row you want. In a range such as "4.5 V to 17 V", the first is the minimum and the second the maximum.
```python
OP, EL = "RECOMMENDED OPERATING CONDITIONS", "ELECTRICAL CHARACTERISTICS"
want = {
    "vin_max":  (OP, "Input voltage VIN", "max"),
    "iout_max": (OP, "Output current", "max"),
    "tj_max":   (OP, "Junction temperature", "max"),
    "vfb_typ":  (EL, "Feedback voltage VFB", "typ"),
    "iq_typ":   (EL, "Quiescent current", "typ"),
    "iq_max":   (EL, "Quiescent current", "max"),
    "fsw_typ":  (EL, "Switching frequency", "typ"),
    "soft_start_typ": (EL, "Soft-start time", "typ"),
}
print("Read the datasheet page below. Answer in JSON only: a list with one object for each fact,")
print("with name, value, unit and quote. Copy the quote exactly, as one whole line of the page.")
print("If the page doesn't give a fact, set value, unit and quote to null.")
for name, (section, row, which) in want.items(): print(f"- {name}: {which} of {row}, from {section}")
```
```out
Read the datasheet page below. Answer in JSON only: a list with one object for each fact,
with name, value, unit and quote. Copy the quote exactly, as one whole line of the page.
If the page doesn't give a fact, set value, unit and quote to null.
- vin_max: max of Input voltage VIN, from RECOMMENDED OPERATING CONDITIONS
- iout_max: max of Output current, from RECOMMENDED OPERATING CONDITIONS
- tj_max: max of Junction temperature, from RECOMMENDED OPERATING CONDITIONS
- vfb_typ: typ of Feedback voltage VFB, from ELECTRICAL CHARACTERISTICS
- iq_typ: typ of Quiescent current, from ELECTRICAL CHARACTERISTICS
- iq_max: max of Quiescent current, from ELECTRICAL CHARACTERISTICS
- fsw_typ: typ of Switching frequency, from ELECTRICAL CHARACTERISTICS
- soft_start_typ: typ of Soft-start time, from ELECTRICAL CHARACTERISTICS
```
What this prints is the request. Send it to an AI with the page below it.
## Load the answer
AI answers in JSON, which Python reads with `json.loads`. The answer below is an example that we wrote, with four typical mistakes in it. Try to find them before you run the next step.
```python
import json
answer = json.loads("""[
 {"name": "vin_max",  "value": 20,   "unit": "V",   "quote": "Input voltage VIN to GND: -0.3 V to 20 V"},
 {"name": "iout_max", "value": 3,    "unit": "A",   "quote": "Output current: 0 A to 3 A"},
 {"name": "tj_max",   "value": 17,   "unit": "V",   "quote": "Input voltage VIN: 4.5 V to 17 V"},
 {"name": "vfb_typ",  "value": 0.8,  "unit": "V",   "quote": "Feedback voltage VFB: min 0.788 V, typ 0.800 V, max 0.812 V"},
 {"name": "iq_typ",   "value": 280,  "unit": "uA",  "quote": "Quiescent current: typ 190 uA, max 280 uA"},
 {"name": "iq_max",   "value": 280,  "unit": "mA",  "quote": "Quiescent current: typ 190 uA, max 280 uA"},
 {"name": "fsw_typ",  "value": 500,  "unit": "kHz", "quote": "Switching frequency: typ 500 kHz"},
 {"name": "soft_start_typ", "value": null, "unit": null, "quote": null}
]""")
print(len(answer), "facts")
```
```out
8 facts
```
## Refuse what the page does not support
The program asks plain questions in order, and the first "no" ends the matter.
```python
import re

def numbers(line):                                   # {"min": (4.5, "V"), "max": (17.0, "V")}
    text = line.split(":")[1].replace("\u2212", "-")               # many PDFs use a long minus sign
    labels = ["min", "max"] if " to " in text else re.findall(r"\b(min|typ|max)\b", text)
    pairs = re.findall(r"(-?\d+(?:\.\d+)?) ([A-Za-zµΩ%]+)", text)  # every number with its unit
    if len(re.findall(r"\d[\d.,]*", text)) != len(labels) or len(pairs) != len(labels) or re.search(r"\d,\d|±", text): return {}
    return {w: (float(v), u) for w, (v, u) in zip(labels, pairs)}

def problem(fact):
    section, row, which = want[fact["name"]]
    if fact["value"] is None: return "the AI says that the page doesn't give it"
    if fact["quote"] not in sections[section]: return "that line is not in " + section.lower()
    if fact["quote"].split(":")[0] != row: return "that is the row for " + fact["quote"].split(":")[0].lower()
    right = numbers(fact["quote"]).get(which)
    if right != (fact["value"], fact["unit"]): return f"the {which} in that line is {right[0]:g} {right[1]}" if right else f"can't read the {which} in that line, look yourself"

for f in answer: print(f"{f['name']:15}", f"{f['value']} {f['unit']}".ljust(10), problem(f) or "ok")
missing = set(want) - {f["name"] for f in answer}
print("facts that the AI left out:", missing or "none")
```
```out
vin_max         20 V       that line is not in recommended operating conditions
iout_max        3 A        ok
tj_max          17 V       that is the row for input voltage vin
vfb_typ         0.8 V      ok
iq_typ          280 uA     the typ in that line is 190 uA
iq_max          280 mA     the max in that line is 280 uA
fsw_typ         500 kHz    ok
soft_start_typ  None None  the AI says that the page doesn't give it
facts that the AI left out: none
```
## Try the lines that real datasheets have
`numbers` gives up, and returns nothing, when a line has more numbers than labels, a comma inside a number or a value still to come. Refusing is safe, and a wrong guess is not. Test that before you rely on it.
```python
for line in ["VIN: −0.3 V to 20 V", "IQ: typ 190 uA at 25 C, max 280 uA", "IQ: max 1,500 uA", "IQ: typ TBD, max 280 uA", "VREF: typ 1.2 V ±2 %"]:
    print(f"{line:38}", numbers(line) or "refused")
```
```out
VIN: −0.3 V to 20 V                    {'min': (-0.3, 'V'), 'max': (20.0, 'V')}
IQ: typ 190 uA at 25 C, max 280 uA     refused
IQ: max 1,500 uA                       refused
IQ: typ TBD, max 280 uA                refused
VREF: typ 1.2 V ±2 %                   refused
```
## Use the numbers only after they pass
Now a design rule can use the facts. The board has a 12 V supply that can rise by 10%, and needs 3.3 V at 2.4 A. The rule refuses to guess about a fact that failed. The last line uses the usual formula for two feedback resistors: output = feedback voltage × (1 + upper / lower).
```python
def trusted(): return {f["name"]: f["value"] for f in answer if not problem(f)}

def rule(text, name, test):
    facts = trusted()
    print(f"{text:36}", ("pass" if test(facts[name]) else "FAIL") if name in facts else f"can't say, no trusted value for {name}")

rule("13.2 V is within the operating limit", "vin_max", lambda v: 13.2 <= v)
rule("2.4 A leaves 20% of current spare", "iout_max", lambda i: 2.4 <= 0.8 * i)
lower = 10.0
print(f"resistors for 3.3 V: {lower * (3.3 / trusted()['vfb_typ'] - 1):.2f}k above {lower:.0f}k")
```
```out
13.2 V is within the operating limit can't say, no trusted value for vin_max
2.4 A leaves 20% of current spare    pass
resistors for 3.3 V: 31.25k above 10k
```
## Repair one fact and run it again
Send only the failed facts back, with the reason. That is cheaper than asking for everything again, and leaves the good answers alone. Here is a corrected first fact.
```python
answer[0] = {"name": "vin_max", "value": 17, "unit": "V", "quote": "Input voltage VIN: 4.5 V to 17 V"}
rule("13.2 V is within the operating limit", "vin_max", lambda v: 13.2 <= v)
print("still to settle:", [f["name"] for f in answer if problem(f)])
```
```out
13.2 V is within the operating limit pass
still to settle: ['tj_max', 'iq_typ', 'iq_max', 'soft_start_typ']
```
The check has limits too. It trusts your list, so a wrong row in `want` gives a wrong fact that passes. It doesn't read footnotes or test conditions, and it can't tell that the page belongs to another version of the part. Read those yourself.
next: Paste one page of a real datasheet that you are allowed to share. Put a colon after each heading, write your own `want` list, and run the check on an AI's answer. Real tables are messier than this page, so expect refusals, and read those lines yourself.
src: DS2Agent, agents built from device datasheets | https://arxiv.org/abs/2611.25774
src: Extraction in stages against one pass, a study of 20 datasheets | https://arxiv.org/abs/2610.12762
