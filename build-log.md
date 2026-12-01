# Build log (decision Q5)

How the hi-fi was built with AI: what was asked, what came out, what we changed and why. Add an entry each time the app is prompted again.

## 1 Dec 2026, evening: first build

**Asked for.** A working laptop web app for Concept 1, built from the 15 decisions of the 1 Dec call ([decision-record.md](decision-record.md)). Four screens (Q2): Board, Record transcript, Your cards, Card with Edit and its history. Laptop only (Q3). Real screens, scripted meeting and cards, one planted mis-hearing (Q4). Runs with one command, no accounts, no internet. Invented team ("Library study-space survey"), people named Member A to Member E. Every element traced to a requirement, a feedback line or a decision ([trace.md](trace.md)). Colours from our deck.

**What came out.** Plain HTML, CSS and JavaScript with no build step, so anyone in the group can open and read it. One script file, `data.js`, holds the meeting and the drafted cards; `app.js` holds the screens. State is kept in the browser, with a Reset in the "Viewing as" menu.

Design choices made while building, each tied to a decision:
- Member A gets four drafts, one for each thing a tester should try: a plain Yes, a mis-heard date to fix (Q4), a card that is not theirs to Follow up (Q11), and a joke to Delete inside Edit (Q11).
- Labels say "Draft" and "Drafted from Meeting 3", without the word AI (Q7 team note).
- The confirm question is "Assigned to you from this meeting. Will you do it?" with Yes / Edit / Follow up (Q10).
- Restore never deletes: it adds a new version, so nothing is lost and the history shows it (Q8).
- Edit is hidden, not greyed out, for anyone but the owner, even if they type the edit address (Q13).

**What we changed after checking it in a browser, and why.**
- Leaving the Upload screen kept an emptied text box, so the second try failed. Now the box resets when you leave.
- Two cards showed a due date while their reason said "no date given". They now have no due date.
- The top bar did not line up with the page content on a wide screen. Aligned.
- On "Your cards", stretching cards to equal heights left a large blank space next to a card being edited. Cards in a row now share a height so the buttons line up, except in a row with an open editor.
- The past versions list wrapped badly in a narrow column. Each version now has a header row with its Restore button.
- After Stop, the panel still said "being drafted" and the transcript sat in a scroll box that cut off the last line. The title changes to "Cards drafted from this meeting" and the full transcript shows.

**What we changed after an independent review, and why.** A reviewer who did not build it checked the app against this record and the trace table. No must-fix issues. We changed:
- Typing on another screen was wiped while a recording played, because every new transcript line redrew the page. Now only the recording screen redraws.
- A double-click on Yes or Follow up recorded the action twice. Now it counts once.
- Keyboard focus was lost after redraws, menus and dialogs. Focus now stays put or returns to the button that opened the menu or dialog, Tab stays inside a dialog, and Escape also cancels an open edit. "Choose a file" can now be reached by keyboard.
- The planted mis-hearing was the same as the lo-fi's ("fourth" for "fourteenth"). Phase 5 uses the same testers (Q15), so it is now new: "next Tuesday" heard for "next Thursday".
- The owner's name on board cards was the same size as the title. It is now larger (Q10).
- The new-card highlight faded before you reached the board. It now shows when the board opens.
- The line under the board's title looked like the rejected Q6 option b. Removed.
- The recording clock ran ahead of the transcript's times. It now follows them.
- After uploading, Back showed the wrong screen; a description could not be cleared; the Record screen did not say how to record again. All fixed.
- The decision record gained two open points (same testers meet the same tasks; how one laptop microphone names speakers) and corrected open points 1 and 4. The trace table gained rows for messages, dialogs, counts and indicators, and five rows were made accurate.
