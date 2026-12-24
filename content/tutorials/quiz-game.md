# Write a quiz game
level: Beginner
week: 4
minutes: 30
needs: Python 3 only
intro: Your first complete program: it asks questions, keeps score and remembers your best result. You will practise lists, functions, loops and files together.
## Store the questions
Make a file called `quiz.py`. Each question is a small dictionary, and the quiz is a list of them. Keeping data apart from code means you can add questions later without touching the logic.
```python
questions = [
    {"ask": "What is 7 * 8?", "answer": "56"},
    {"ask": "Which keyword defines a function?", "answer": "def"},
    {"ask": "What does len([1, 2, 3]) return?", "answer": "3"},
]
print(len(questions), "questions loaded")
```
```out
3 questions loaded
```
## Mark one answer
People type extra spaces and capital letters. Clean both sides before you compare, so that " DEF " still counts.
```python
def is_right(given, correct):
    return given.strip().lower() == correct.lower()

print(is_right(" DEF ", "def"))
print(is_right("fed", "def"))
```
```out
True
False
```
## Ask them all
The function takes `ask` as an argument. When you play, `ask` is Python's own `input`. When you test, you can hand it a stand-in that answers by itself.
```python
def play(questions, ask=input):
    score = 0
    for q in questions:
        if is_right(ask(q["ask"] + " "), q["answer"]):
            score += 1
            print("Correct")
        else:
            print("Not quite. It is", q["answer"])
    return score
```
## Test it without typing
A robot player gives fixed answers. Two are right and one is wrong, so you know what the score must be before you run it.
```python
robot = iter(["56", "DEF", "4"])
score = play(questions, ask=lambda text: next(robot))
print("Score:", score, "of", len(questions))
```
```out
Correct
Correct
Not quite. It is 3
Score: 2 of 3
```
## Remember the best score
Files keep things after the program ends. The first time you play there is no file yet, so catch that one error and start from zero.
```python
from pathlib import Path

def save_best(score, file="best.txt"):
    try:
        best = int(Path(file).read_text())
    except FileNotFoundError:
        best = 0
    if score > best:
        Path(file).write_text(str(score))
        return "New best score!"
    return f"Best so far: {best}"

print(save_best(score))
print(save_best(1))
```
```out
New best score!
Best so far: 2
```
## Play it yourself
Add this at the end, then run `python quiz.py` in your terminal.
```python norun
score = play(questions)
print(f"You got {score} of {len(questions)}.", save_best(score))
```
next: Shuffle the questions with `random.shuffle`, or load them from a CSV file so a friend can write a quiz without knowing Python.
