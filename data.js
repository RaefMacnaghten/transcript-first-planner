/*
  The demo script. Everything a tester sees that would come from a real
  microphone, transcription service or AI model is written here by hand, so
  every tester gets exactly the same meeting and the same draft cards
  (decision Q4). All content is invented: the team, people, tasks and words.

  Change this file to change the demo. app.js only reads it.
*/

/* The product name, in one place. It drives the header, the browser tab and
   every other place the app names itself. Not decided yet: change it here. */
var APP_NAME = "Meeting Kanban";

window.DEMO = {
  APP_NAME: APP_NAME,

  /* ------------------------------------------------------------------
     SWITCHES: decisions the team has not made yet. Each is one line.
     ------------------------------------------------------------------
     checkRule: which cards get the evidence check when marked done.
       "priority" (default, decision Q9 as recorded): High priority cards
                  are checked; Medium and Low get a one-tap Done. The
                  per-card "Check when done" setting stays hidden.
       "flag":    each card has its own "Check when done" setting, shown
                  and changeable on Your cards and in Edit. It starts on
                  for cards marked producesWork below. Priority is then
                  only used for ordering.
     takeNeedsOwner: how someone takes a "Needs an owner" card (Q11 left
       this open).
       false (default): nobody can take it in the demo.
       true:  the card view shows an "I'll take it" button to everyone.  */
  SWITCHES: {
    checkRule: "priority",
    takeNeedsOwner: false
  },

  team: "Library study-space survey",

  // Nobody logs in. The "Viewing as" menu switches between these (Q2, Q13).
  members: [
    { id: "A", name: "Member A", colour: "#2563EB" },
    { id: "B", name: "Member B", colour: "#0E7C66" },
    { id: "C", name: "Member C", colour: "#B54708" },
    { id: "D", name: "Member D", colour: "#7A2E8E" },
    { id: "E", name: "Member E", colour: "#B42318" }
  ],
  startViewer: "A",

  meetings: {
    1: { label: "Meeting 1", date: "2026-11-17" },
    2: { label: "Meeting 2", date: "2026-11-24" },
    3: { label: "Meeting 3", date: "2026-12-01" }
  },

  // Time is faked. The demo clock starts here and moves on one minute per action.
  clockStart: "2026-12-01T14:40",

  // Cards already on the board from Meetings 1 and 2, confirmed by their owners.
  board: [
    {
      id: "c1", producesWork: false, title: "Recruit survey responses (target 50)", owner: "E",
      priority: "High", due: "2026-12-03", stage: "doing", meeting: 2,
      desc: "Share the survey link in course group chats and on the library noticeboard until 50 students have answered.",
      quote: [{ who: "E", time: "15:12", text: "I'll keep pushing the survey until we hit fifty." }],
      confirmedAt: "2026-11-24T16:02"
    },
    {
      id: "c2", producesWork: true, title: "Map study spaces on each library floor", owner: "D",
      priority: "Medium", due: "2026-12-07", stage: "doing", meeting: 2,
      desc: "Walk each floor and list every study space: seats, sockets, noise level and opening hours.",
      quote: [{ who: "D", time: "15:16", text: "I'll walk every floor and map the spaces before Monday week." }],
      confirmedAt: "2026-11-24T17:40"
    },
    {
      id: "c3", producesWork: true, title: "Find two more study-space papers", owner: "B",
      priority: "Low", due: "2026-12-11", stage: "todo", meeting: 2,
      desc: "Two more published studies on how students choose where to study, for the background section.",
      quote: [{ who: "B", time: "15:20", text: "I can find a couple more papers on how students pick study spaces." }],
      confirmedAt: "2026-11-24T18:15"
    },
    {
      id: "c4", producesWork: false, title: "Pilot the survey with three students", owner: "A",
      priority: "High", due: "2026-11-20", stage: "done", meeting: 1,
      desc: "Ask three students outside the team to try the survey and note any question they found unclear.",
      quote: [{ who: "A", time: "11:08", text: "I'll pilot it with three people from my flat this week." }],
      confirmedAt: "2026-11-17T12:30"
    },
    {
      id: "c5", producesWork: true, title: "Write survey questions", owner: "C",
      priority: "Medium", due: "2026-11-19", stage: "done", meeting: 1,
      desc: "Draft the survey questions and check each one against the question design checklist.",
      quote: [{ who: "C", time: "11:03", text: "I'll write the questions and run them past the checklist." }],
      confirmedAt: "2026-11-17T12:05"
    },
    {
      id: "c6", producesWork: false, title: "Set up shared folder", owner: "E",
      priority: "Low", due: "2026-11-18", stage: "done", meeting: 1,
      desc: "One shared folder for the survey export, notes and drafts.",
      quote: [{ who: "E", time: "11:15", text: "I'll make us a shared folder tonight." }],
      confirmedAt: "2026-11-17T12:40"
    },
    {
      // Member A's checked card whose evidence check finds a part missing (see checks below).
      id: "c7", producesWork: true, title: "Write the user test task sheet", owner: "A",
      priority: "High", due: "2026-12-04", stage: "doing", meeting: 2,
      desc: "The sheet testers will use: the five test tasks, then a 1 to 5 ratings page.",
      quote: [{ who: "A", time: "15:24", text: "I'll write the task sheet for the user test, the tasks and a ratings page." }],
      confirmedAt: "2026-11-24T16:20"
    }
  ],

  // Meeting 3, recorded live in the demo. Each line names its speaker
  // (team assumption under Q1). "at" is when the line appears, in seconds
  // from pressing Record transcript; the meeting is played back faster than
  // real time so it takes about half a minute.
  transcript: [
    { id: 1,  at: 1.0,  time: "14:30", who: "B", text: "Okay, let's go through what's left before the survey closes." },
    { id: 2,  at: 3.0,  time: "14:30", who: "C", text: "I'll clean the survey data by Friday, and write a short note on what I removed." },
    { id: 3,  at: 5.2,  time: "14:31", who: "B", text: "Who can email the supervisor about the ethics amendment?" },
    { id: 4,  at: 7.0,  time: "14:31", who: "A", text: "I can do that tomorrow, it's urgent." },
    { id: 5,  at: 9.2,  time: "14:32", who: "E", text: "We're on 41 responses. I'll send a reminder to the course list on Thursday." },
    // Planted mis-hearing (Q4): Member A said "next Thursday". It differs from the
    // lo-fi's mis-hearings because Phase 5 uses the same testers (Q15).
    { id: 6,  at: 11.6, time: "14:33", who: "A", text: "And I'll book the seminar room for the user test, next Tuesday." },
    { id: 7,  at: 14.0, time: "14:34", who: "D", text: "Someone should ask the library if we can put posters up on each floor." },
    { id: 8,  at: 16.0, time: "14:34", who: "B", text: "Member A, you know the front desk, right?" },
    { id: 9,  at: 17.8, time: "14:35", who: "A", text: "Sort of. I'm not sure that one's me." },
    { id: 10, at: 20.0, time: "14:35", who: "D", text: "I'll start the results section once the data is clean. Say Monday." },
    { id: 11, at: 22.4, time: "14:36", who: "B", text: "I'll update the analysis plan with the two new questions by Thursday." },
    { id: 12, at: 24.8, time: "14:37", who: "B", text: "And Member A is bringing cake for the library staff, obviously." },
    { id: 13, at: 26.6, time: "14:37", who: "A", text: "Ha. Obviously." },
    { id: 14, at: 28.6, time: "14:38", who: "B", text: "Great, that's everything. Thanks, all." }
  ],
  meetingStart: "14:30",
  meetingEndAt: 30.0,

  // What the drafting step "produces" from Meeting 3. Each draft appears in
  // the recording panel when the last of its source lines has been heard.
  drafts: [
    {
      id: "m3-1", producesWork: true, title: "Clean survey data", owner: "C", priority: "High",
      reason: "due this week, and the results wait on it", due: "2026-12-04",
      desc: "Remove incomplete responses from the survey export, then write a short note on what was removed and why.",
      lines: [2]
    },
    {
      id: "m3-2", producesWork: false, title: "Email supervisor about the ethics amendment", owner: "A", priority: "High",
      reason: "due tomorrow, and called urgent", due: "2026-12-02",
      desc: "Ask the supervisor to approve the ethics amendment for the user test.",
      lines: [3, 4]
    },
    {
      id: "m3-3", producesWork: false, title: "Send survey reminder to the course list", owner: "E", priority: "Medium",
      reason: "due in two days", due: "2026-12-03",
      desc: "One reminder email to the course mailing list with the survey link. 41 responses so far.",
      lines: [5]
    },
    {
      // The planted mis-hearing: due date should be Thu 10 Dec ("next Thursday").
      id: "m3-4", producesWork: false, title: "Book seminar room for the user test", owner: "A", priority: "Medium",
      reason: "said once, not called urgent", due: "2026-12-08",
      desc: "Book a library seminar room for the user test session.",
      lines: [6], misheard: { field: "due", heard: "2026-12-08", said: "2026-12-10" }
    },
    {
      // Assigned to Member A from someone else's question: the Follow up case (Q11).
      id: "m3-5", producesWork: false, title: "Ask the library about posters on each floor", owner: "A", priority: "Medium",
      reason: "no date given", due: null,
      desc: "Ask the library front desk if the team can put survey posters up on each floor.",
      lines: [7, 8, 9]
    },
    {
      id: "m3-6", producesWork: true, title: "Draft results section", owner: "D", priority: "Medium",
      reason: "starts after the data is clean", due: "2026-12-07",
      desc: "First draft of the results section, from the cleaned survey data.",
      lines: [10]
    },
    {
      id: "m3-7", producesWork: true, title: "Update analysis plan with the two new questions", owner: "B", priority: "Medium",
      reason: "due in two days", due: "2026-12-03",
      desc: "Add the two new survey questions to the analysis plan, with how each will be analysed.",
      lines: [11]
    },
    {
      // A joke drafted as a task: the Delete-inside-Edit case (Q11).
      id: "m3-8", producesWork: false, title: "Bring cake for the library staff", owner: "A", priority: "Low",
      reason: "said in passing, no date given", due: null,
      desc: "Bring a cake for the library staff.",
      lines: [12, 13]
    }
  ],

  /* Scripted results of the evidence check (decision Q9), the same for every
     tester. Whatever link or file is added, the check "says" what is written
     here. "first" is the result of the first check; "after" is the result
     once more evidence is added. A checked card not listed gets "default". */
  checks: {
    c7: {
      first: { result: "missing", text: "the ratings page. The card asks for the five test tasks and a 1 to 5 ratings page. The tasks are there, but there is no ratings page." },
      after: { result: "looks", text: "the five test tasks and the ratings page are both there." }
    },
    c1:     { first: { result: "looks", text: "the survey export shows 50 responses." } },
    c2:     { first: { result: "looks", text: "a list of study spaces for every floor, with seats, sockets and noise level." } },
    c3:     { first: { result: "looks", text: "two published papers on how students choose where to study." } },
    "m3-1": { first: { result: "looks", text: "a cleaned survey file and a short note on what was removed." } },
    "m3-2": { first: { result: "looks", text: "an email to the supervisor about the ethics amendment." } },
    "m3-6": { first: { result: "looks", text: "a first draft of the results section." } },
    "m3-7": { first: { result: "looks", text: "both new questions are in the analysis plan." } },
    default: { first: { result: "looks", text: "the evidence matches the card's description." } }
  }
};
