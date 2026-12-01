# Meeting Kanban: Concept 1 hi-fi

The hi-fi prototype from a university HCI group design project: a meeting is recorded or a transcript is uploaded, cards are drafted for whoever said they would do something, and each owner confirms their own cards on a shared Kanban board. It was built with AI, following the design decisions the group made.

A working web app for the Concept 1 hi-fi. It runs on a laptop in a browser. No accounts, no internet, no installs beyond Python (or none at all, see below).

## Run it

Easiest: double-click `index.html`. It works straight from the file.

Or, from this folder:

```
python3 -m http.server 8000
```

Then open <http://localhost:8000> in Chrome, Edge or Firefox. On Windows, use `py` instead of `python3` if `python3` is not found.

## What you can do

1. **Board.** Cards from earlier meetings, by stage and priority, with the owner's name large.
2. **Record transcript.** Press it and a scripted meeting plays in (about 30 seconds). The transcript and the cards being drafted appear live. Press "Stop and make cards". The small "Upload a transcript" link is the other way in.
3. **Your cards.** As Member A you get four drafts. Each asks "Assigned to you from this meeting. Will you do it?" with Yes / Edit / Follow up. One has a mis-heard date to fix. One is a joke to delete (inside Edit). One is not yours: Follow up puts it on the board as "Needs an owner".
4. **Card.** Open any card from the board. The owner sees one Edit button. Inside Edit: change the card, see past versions, and Restore one. Other members see no Edit button.

Use the **Viewing as** menu (top right) to switch member. **Reset demo** in the same menu puts everything back for the next tester.

## Real and scripted

| Real (works) | Scripted (the same for every tester) |
|---|---|
| All four screens, buttons, editing, versions and Restore, Follow up, Delete, who may edit | The meeting: who said what (`data.js`) |
| Saving between page reloads (in this browser only). Reloading during a recording starts that meeting again. | The cards drafted from it, their owners, priorities and reasons |
| Switching member with "Viewing as" | Log-in (there is none) |
| Upload: pasting text or choosing a file | Whatever you upload, the cards come from the scripted meeting |
| | Time: the app's clock starts at Tue 1 Dec 14:40 and moves on a minute per action |

Planted mis-hearing: Member A said "next Thursday"; the transcript heard "next Tuesday", so the room booking is due Tue 8 Dec instead of Thu 10 Dec. (It is new, not the lo-fi's, because Phase 5 uses the same testers.)

## Not built yet

Planned for tomorrow morning (decision Q2): the Mark done check for High cards (Q9), the private reminder with "Waiting for (owner)" and a "Next day" button (Q12), and the read-only Change history page (Q8). Left out on purpose: phone layout (Q3), consent and setup screens (Q14).

## Files

| File | What it is |
|---|---|
| `index.html`, `styles.css`, `app.js` | The app |
| `data.js` | The demo script: members, earlier cards, the meeting, the drafted cards. Change this to change the demo. |
| `decision-record.md` | The 15 decisions from the 1 Dec call, with sources and open points |
| `trace.md` | Every screen element and the requirement, feedback line or decision behind it |
| `build-log.md` | How the app was built with AI: prompt, what came out, what changed and why (decision Q5) |

All content is invented. People are Member A to Member E.
