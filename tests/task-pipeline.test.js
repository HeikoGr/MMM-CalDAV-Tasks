const test = require("node:test");
const assert = require("node:assert/strict");
const { buildTaskLists } = require("../lib/task-pipeline");
const { normalizeConfig } = require("../lib/config-validator");

const auth = { url: "https://cloud.example/remote.php/dav/", username: "u", password: "p" };

function vtodo(uid, lines = []) {
  return {
    filename: `${uid}.ics`,
    icsStr: [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "BEGIN:VTODO",
      `UID:${uid}`,
      `SUMMARY:${uid}`,
      ...lines,
      "END:VTODO",
      "END:VCALENDAR",
    ].join("\n"),
  };
}

function summaries(icsStrings, options) {
  const config = normalizeConfig({ webDavAuth: auth, ...options });
  return buildTaskLists([{ url: "cal", summary: "Cal", icsStrings }], config).calendars[0].tasks.map((t) => t.summary);
}

test("a manual order (X-APPLE-SORT-ORDER) takes precedence, sortMethod orders the rest", () => {
  const order = summaries(
    [
      vtodo("manual-2-prio-1", ["PRIORITY:1", "X-APPLE-SORT-ORDER:2"]),
      vtodo("unordered-prio-9", ["PRIORITY:9"]),
      vtodo("manual-1-prio-9", ["PRIORITY:9", "X-APPLE-SORT-ORDER:1"]),
      vtodo("unordered-prio-1", ["PRIORITY:1"]),
    ],
    { sortMethod: "priority" },
  );

  assert.deepEqual(order, ["manual-1-prio-9", "manual-2-prio-1", "unordered-prio-1", "unordered-prio-9"]);
});

test("created sorting stays ordered when a task has no CREATED", () => {
  const icsStrings = [
    vtodo("late", ["CREATED:20260901T000000Z"]),
    vtodo("none"),
    vtodo("early", ["CREATED:20250101T000000Z"]),
  ];

  assert.deepEqual(summaries(icsStrings, { sortMethod: "created" }), ["early", "late", "none"]);
  assert.deepEqual(summaries(icsStrings, { sortMethod: "created desc" }), ["late", "early", "none"]);
});

/** Plain-object snapshot of a fake DOM tree, for comparing two renderings. */
function snapshot(el) {
  return {
    tag: el.tagName,
    className: el.className,
    dataset: { ...el.dataset },
    style: { ...el.style },
    text: el.ownText,
    drawn: el.drawn,
    children: el.children.map(snapshot),
  };
}

test("only the fields the display renders reach the browser, and it renders the same", (t) => {
  const { installFakeDocument } = require("./helpers/fake-dom");
  const TaskRenderer = require("../lib/task-renderer");
  t.after(installFakeDocument());
  // Record what the completion chart draws, so its input takes part in the comparison.
  const createElement = document.createElement;
  document.createElement = (tag) => {
    const el = createElement(tag);
    if (tag === "canvas") {
      el.drawn = [];
      el.getContext = () =>
        new Proxy(
          {},
          {
            get:
              (_target, key) =>
              (...args) =>
                el.drawn.push([key, ...args]),
            set: () => true,
          },
        );
    }
    return el;
  };

  const now = new Date("2026-11-12T12:00:00Z");
  const config = normalizeConfig({
    webDavAuth: auth,
    colorize: true,
    headings: ["Home"],
    showCompletionPercent: true,
    hideCompletedTasksAfter: 0,
    completedTaskGracePeriod: 120,
  });
  const icsStrings = [
    vtodo("parent", [
      "PRIORITY:1",
      "PERCENT-COMPLETE:40",
      "DTSTART:20261110T080000Z",
      "DUE;VALUE=DATE:20261115",
      "RRULE:FREQ=WEEKLY",
      "DESCRIPTION:door code 4711",
      "LOCATION:Main Street 1",
      "ATTENDEE;CN=Alice:mailto:alice@example.org",
      "ORGANIZER:mailto:bob@example.org",
    ]),
    vtodo("child", ["RELATED-TO:parent", "DESCRIPTION:child note", "DUE:20261111T090000Z"]),
    vtodo("done", ["STATUS:COMPLETED", "COMPLETED:20261112T115900Z", "LOCATION:Office"]),
    vtodo("later", ["DTSTART:20261201T080000Z", "DUE:20261224T100000Z"]),
    vtodo("today", ["DTSTART;VALUE=DATE:20261112"]),
  ];

  // The same pipeline without the last step, as it ran before (CT-PRIV-01).
  const { prepareTasks } = require("../lib/task-pipeline");
  const { filterVisibleTasks } = require("../lib/task-filter");
  const full = filterVisibleTasks(prepareTasks(icsStrings, config).tasks, config, now);

  const [calendar] = buildTaskLists([{ url: "cal", summary: "Cal", icsStrings }], config, now).calendars;
  const payload = JSON.stringify(calendar.tasks);
  for (const secret of ["door code", "child note", "Main Street", "Office", "alice@example.org", "bob@example.org"]) {
    assert.ok(!payload.includes(secret), `"${secret}" must not reach the browser`);
  }
  assert.ok(!payload.includes('"related-to"'));
  assert.equal(calendar.tasks[0].children[0].uid, "child", "nesting survives");
  assert.equal(calendar.tasks[0].rrule, true);

  const render = (tasks) =>
    snapshot(TaskRenderer.renderModule({ toDoList: [{ summary: "Cal", tasks }], config, identifier: "m", now }));
  assert.deepEqual(render(calendar.tasks), render(full));
});

test("a task that repeats on additional dates (RDATE) only is marked as repeating", () => {
  const icsStrings = [vtodo("extra", ["DTSTART:20261110T080000Z", "RDATE:20261120T080000Z"])];
  const config = normalizeConfig({ webDavAuth: auth, showWithoutDue: true });
  const [calendar] = buildTaskLists(
    [{ url: "cal", summary: "Cal", icsStrings }],
    config,
    new Date("2026-11-12T12:00:00Z"),
  ).calendars;
  assert.equal(calendar.tasks[0].rrule, true);
});

/** One object with a daily series and a changed form of one of its occurrences. */
function seriesWithOverride(overrideLines, { seriesFirst = true, start = "DTSTART:20261113T080000Z" } = {}) {
  const block = (lines) => ["BEGIN:VTODO", "UID:series", ...lines, "END:VTODO"];
  const blocks = [
    block(["SUMMARY:Series", start, "DUE:20261113T100000Z", "RRULE:FREQ=DAILY", "LOCATION:Main Street"]),
    block(["SUMMARY:Moved", ...overrideLines]),
  ];
  if (!seriesFirst) {
    blocks.reverse();
  }
  const icsStr = ["BEGIN:VCALENDAR", "VERSION:2.0", ...blocks.flat(), "END:VCALENDAR", ""].join("\r\n");
  return { filename: "series.ics", icsStr };
}

function displayed(icsStrings, options = {}) {
  const config = normalizeConfig({ webDavAuth: auth, showWithoutDue: true, showWithoutStart: true, ...options });
  return buildTaskLists([{ url: "cal", summary: "Cal", icsStrings }], config, new Date("2026-11-12T12:00:00Z"))
    .calendars[0].tasks;
}

test("a moved occurrence is shown with its own data when it is the current one", () => {
  const moved = ["DTSTART:20261113T150000Z", "DUE:20261113T160000Z", "PRIORITY:1", "STATUS:NEEDS-ACTION"];
  for (const [label, id, options] of [
    ["same form", "RECURRENCE-ID:20261113T080000Z", {}],
    ["in the file before the series", "RECURRENCE-ID:20261113T080000Z", { seriesFirst: false }],
    ["another time zone", "RECURRENCE-ID;TZID=Europe/Berlin:20261113T090000", {}],
    ["the whole day", "RECURRENCE-ID;VALUE=DATE:20261113", {}],
  ]) {
    const tasks = displayed([seriesWithOverride([id, ...moved], options)]);
    assert.equal(tasks.length, 1, label);
    const [task] = tasks;
    assert.equal(task.summary, "Moved", label);
    assert.equal(task.startISO, "2026-11-13T15:00:00.000Z", label);
    assert.equal(task.dueISO, "2026-11-13T16:00:00.000Z", label);
    assert.equal(task.priority, "1", label);
    assert.equal(task.rrule, true, `${label}: still marked as repeating`);
    assert.equal(task.filename, "series.ics", label);
    assert.equal(task.uid, "series", label);
  }
});

test("a date the moved occurrence no longer has is not taken from the series", () => {
  const [task] = displayed([seriesWithOverride(["RECURRENCE-ID:20261113T080000Z", "DTSTART:20261113T150000Z"])]);
  assert.equal(task.startISO, "2026-11-13T15:00:00.000Z");
  assert.equal(task.dueISO, null);
});

test("the series is shown as it is while only a later occurrence was moved", () => {
  const tasks = displayed([seriesWithOverride(["RECURRENCE-ID:20261115T080000Z", "DTSTART:20261115T150000Z"])]);
  assert.deepEqual(
    tasks.map((task) => [task.summary, task.startISO]),
    [["Series", "2026-11-13T08:00:00.000Z"]],
  );
});

/** A series in 2099, so that today's date plays no part; `lines` is the changed occurrence. */
function futureSeries(rule, lines, extra = []) {
  const { icsStr, filename } = seriesWithOverride(["RECURRENCE-ID:20990113T080000Z", ...lines], {
    start: "DTSTART:20990113T080000Z",
  });
  const changed = icsStr
    .replace("DUE:20261113T100000Z", "DUE:20990113T100000Z")
    .replace("RRULE:FREQ=DAILY", [`RRULE:${rule}`, ...extra].join("\r\n"));
  return { filename, icsStr: changed };
}

test("an occurrence finished in another app gives way to the next open one", () => {
  const options = { startsInDays: 1e6, dueInDays: 1e6, hideCompletedTasksAfter: 1e6 };
  for (const [label, status, extra, start] of [
    ["completed", "COMPLETED", [], "2099-01-14T08:00:00.000Z"],
    ["cancelled", "CANCELLED", [], "2099-01-14T08:00:00.000Z"],
    ["an additional date comes first", "COMPLETED", ["RDATE:20990113T120000Z"], "2099-01-13T12:00:00.000Z"],
  ]) {
    const [task] = displayed(
      [futureSeries("FREQ=DAILY", ["DTSTART:20990113T090000Z", `STATUS:${status}`], extra)],
      options,
    );
    assert.equal(task.summary, "Series", label);
    assert.equal(task.startISO, start, label);
    assert.equal(new Date(task.dueISO) - new Date(task.startISO), 2 * 60 * 60 * 1000, label);
    assert.notEqual(task.status, "COMPLETED", label);
    assert.equal(task.rrule, true, label);
  }

  const lines = ["DTSTART:20990113T090000Z", "STATUS:COMPLETED", "COMPLETED:20261112T100000Z"];
  const [ended] = displayed([futureSeries("FREQ=DAILY;COUNT=1", lines)], options);
  assert.equal(ended.status, "COMPLETED", "nothing is left: the series is done");
});

test("a series with a rule that cannot be read is still shown", () => {
  const series = futureSeries("FREQ=SOMETIMES", ["DTSTART:20990113T090000Z", "STATUS:COMPLETED"]);
  assert.equal(displayed([series], { startsInDays: 1e6, dueInDays: 1e6 }).length, 1);
});
