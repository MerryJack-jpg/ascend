# Playtest report

500 games, up to 250 questions each, seed 1. F is 0 and S is 6.

| Player | Games | Average rank reached | Reached S |
|---|---|---|---|
| New to it | 100 | 2.27 (about D) | 0% |
| Casual | 150 | 3.84 (about B) | 0% |
| Keen | 150 | 5.03 (about A) | 3% |
| Expert | 100 | 6.00 (about S) | 100% |
| **Everyone** | 500 | 4.31 (about B) | 21% |

- Questions answered: 118,501, 60% right
- Ran out of time: 0.0%
- Times the snake was down to its head: 10.9 per game
- Different questions asked: 1116 of 1305
- A player who knows nothing but spots patterns: 27% on multiple choice (25% is pure luck)

## Too easy: 5
The right answer gives itself away (over 50% without knowing it).

- `py-s-031` 73% What does this print? x = 5 def f(): print(x) x = 6 try: f() except UnboundLocal
- `py-c-056` 65% What does this print? print(max("apple", "fig", key=len))
- `py-s-050` 61% What does this print? a = [1, 2, 3] b = a a += [4] print(b)
- `py-c-040` 60% What does this print? a = [1, 2] b = a b.append(3) print(a)
- `gen-e-037` 50% How many players from one team are on a soccer field?

## Too hard: 0
Just reading it takes over 60% of the timer.

None.
