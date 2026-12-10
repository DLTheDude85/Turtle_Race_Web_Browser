## Turtle Race

A classroom "background game" I built to keep students engaged while I help them with classwork. Turtles race across the screen again and again, a scoreboard counts the wins, and each student guesses which turtle will have the most wins by the end of the session. The student whose turtle is ahead wins a small prize.

**Live browser version:** add the link to your site's Turtle Race page here.

![Turtle Race mid-race](screenshots/turtle-race-card.webp)

### What I did and accomplished
- **Started from a beginner exercise** (a Python `turtle` race) and turned it into a tool I actually use in tutoring sessions.
- **Fixed real problems found in use:** results had to be typed in at the console before every race, the ninth color never raced, there was no scoreboard, and the program failed if launched from another folder.
- **Made it hands-off:** races repeat automatically with a 3-2-1 countdown, so it can run in the background without attention.
- **Designed an on-screen scoreboard** with per-turtle bars, a star on the leader, and a prize screen at the end of the session.
- **Added fair, watchable races:** each turtle's speed drifts and gets occasional bursts, so no color is favored and the lead can change.
- **Added one-key controls:** pause, next race, end session, reset scores (confirmed with a second press), quit.
- **Built a browser version** in plain HTML, CSS and JavaScript (no libraries) that draws the race on a canvas and lets people enter nicknames to see who picked which turtle.
- **Designed for student privacy:** the browser version stores nothing (no cookies, no browser storage, no server), and the Python picks file is excluded from Git.

### Run the Python version
```
python main.py                 # keep last session's scores
python main.py --new           # start every score at zero
python main.py --seconds 30    # slower races (default 20)
python main.py --turtles 9     # 2-9 turtles (default 8)
```
Keys: **P**/**Space** pause, **N** next race, **E** end session, **Z** reset scores (press twice), **Q**/**Esc** quit.

To show student picks, copy `guesses.example.txt` to `guesses.txt` and add one `Name color` line per student. Use first names or nicknames only.

### Tech
Python 3 (`turtle`, `argparse`) | HTML5 canvas | vanilla JavaScript | CSS

### Skills shown
State machines | animation loops | time-based movement | file handling and error handling | UI design | privacy-first design
