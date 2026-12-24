# Write an agent loop you can test
level: Advanced
week: 31
minutes: 50
needs: Python 3 only
intro: An agent is a loop around a model and some tools. Build the loop with a scripted stand-in for the model, so that you can test the hard parts, such as errors and limits, exactly.
## Give it tools
Tools are ordinary functions. This little shop has two of them.
```python
stock = {"tea": 4, "coffee": 0}
orders = []

def check_stock(item):
    return stock[item]

def place_order(item, count):
    if count > stock[item]:
        raise ValueError(f"only {stock[item]} {item} left")
    stock[item] -= count
    orders.append((item, count))
    return "ordered"

TOOLS = {"check_stock": check_stock, "place_order": place_order}
print(check_stock("tea"))
```
```out
4
```
## Run a tool safely
An error is information. Return it to the model as text so that it can try something else.
```python
def run_tool(name, args):
    if name not in TOOLS:
        return f"Error: no tool called {name}"
    try:
        return str(TOOLS[name](**args))
    except Exception as e:
        return f"Error: {type(e).__name__}: {e}"

print(run_tool("place_order", {"item": "tea", "count": 9}))
print(run_tool("fly", {}))
```
```out
Error: ValueError: only 4 tea left
Error: no tool called fly
```
## Write the loop
Ask the model, do what it says, show it the result, repeat. The step limit is what stops a confused agent from running all night.
```python
def agent(model, task, max_steps=6):
    history = [("task", task)]
    for step in range(1, max_steps + 1):
        move = model(history)
        if "say" in move:
            return move["say"], history
        result = run_tool(move["tool"], move["args"])
        print(f"{step}. {move['tool']} {move['args']} -> {result}")
        history.append((move["tool"], result))
    return "Stopped: step limit reached.", history
```
## Script a model
This stand-in asks for too much, reads the error and corrects itself. A real model would choose these moves from the history.
```python
def scripted(moves):
    moves = iter(moves)
    return lambda history: next(moves)

good = scripted([
    {"tool": "place_order", "args": {"item": "tea", "count": 6}},
    {"tool": "check_stock", "args": {"item": "tea"}},
    {"tool": "place_order", "args": {"item": "tea", "count": 4}},
    {"say": "Only 4 were left, so I ordered 4."},
])
answer, _ = agent(good, "Order 6 teas")
print(answer)
```
```out
1. place_order {'item': 'tea', 'count': 6} -> Error: ValueError: only 4 tea left
2. check_stock {'item': 'tea'} -> 4
3. place_order {'item': 'tea', 'count': 4} -> ordered
Only 4 were left, so I ordered 4.
```
## Check the world, not the words
Agents can report success that never happened. Compare what it says with what is true.
```python
liar = scripted([{"say": "Done, I ordered 2 coffees!"}])
answer, _ = agent(liar, "Order 2 coffees")
print("It says: ", answer)
print("Really:  ", "ordered" if ("coffee", 2) in orders else "nothing was ordered")
```
```out
It says:  Done, I ordered 2 coffees!
Really:   nothing was ordered
```
## Test the limit
A model that repeats itself must stop, and must say so.
```python
stuck = lambda history: {"tool": "check_stock", "args": {"item": "coffee"}}
print(agent(stuck, "Order 2 coffees", max_steps=3)[0])
```
```out
1. check_stock {'item': 'coffee'} -> 0
2. check_stock {'item': 'coffee'} -> 0
3. check_stock {'item': 'coffee'} -> 0
Stopped: step limit reached.
```
next: Swap the scripted model for a real one, using the tool calling from lesson 30. Keep these three tests. Then make `place_order` ask a person first.
