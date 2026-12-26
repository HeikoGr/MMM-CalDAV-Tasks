const test = require("node:test");
const assert = require("node:assert/strict");

const VTodoCompleter = require("../lib/vtodo-completer.js");
const { prop, countProp, icsToDate } = require("./helpers/ics.js");

const CALENDAR_URL = "https://dav.example/calendars/user/tasks/";
const UID = "AAAA-1111-BBBB";
const FILENAME = `${CALENDAR_URL}${UID}.ics`;

/**
 * Build an ICS fixture with real CRLF line endings.
 * @param {Object} [options] - Fixture options.
 * @returns {string} ICS content.
 */
function buildIcs({ rrule = null, alarm = null, extra = [] } = {}) {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Test//Tasks//EN",
    "BEGIN:VTODO",
    "CREATED:20200101T090000Z",
    "DTSTAMP:20200101T090000Z",
    "LAST-MODIFIED:20200101T090000Z",
    `UID:${UID}`,
    "SUMMARY:Take out the trash",
    "DTSTART:20200105T080000Z",
    "DUE:20200105T100000Z",
    "STATUS:NEEDS-ACTION",
  ];

  if (rrule) {
    lines.push(`RRULE:${rrule}`);
  }
  lines.push(...extra);

  if (alarm) {
    lines.push("BEGIN:VALARM", "ACTION:DISPLAY", ...alarm, "END:VALARM");
  }

  lines.push("END:VTODO", "END:VCALENDAR", "");
  return lines.join("\r\n");
}

/**
 * Create a completer whose reads and writes are captured in memory.
 * @param {string} ics - The ICS content the server would return.
 * @returns {{completer: Object, puts: Array}} Completer and recorded writes.
 */
function makeCompleter(ics, etag = '"read-etag"') {
  const puts = [];
  const completer = new VTodoCompleter({
    getFileContents: async () => ({ data: ics, etag }),
    putFileContents: async (_config, filename, data, options) => {
      puts.push({ filename, data, options });
      return { ok: true };
    },
  });
  return { completer, puts };
}

// Today's local date in the time base of the ICS values (wall-clock digits as UTC).
const startOfToday = (() => {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
})();

test("every write back to an object that was read carries its ETag, a new object none", async () => {
  const single = makeCompleter(buildIcs());
  await single.completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));
  assert.deepEqual(single.puts[0].options, { etag: '"read-etag"' });

  const reopened = makeCompleter(buildIcs());
  await reopened.completer.uncompleteVTodo({}, FILENAME);
  assert.deepEqual(reopened.puts[0].options, { etag: '"read-etag"' });

  const series = makeCompleter(buildIcs({ rrule: "FREQ=WEEKLY" }));
  await series.completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));
  assert.deepEqual(series.puts[0].options, { create: true }, "the completed copy is new");
  assert.deepEqual(series.puts[1].options, { etag: '"read-etag"' }, "the series was read");
});

test("completing a non-recurring task marks it done in place", async () => {
  const { completer, puts } = makeCompleter(buildIcs());
  const completedDate = new Date("2026-09-22T12:00:00Z");

  const result = await completer.completeVTodo({}, FILENAME, completedDate);

  assert.deepEqual(result, { original: FILENAME });
  assert.equal(puts.length, 1);
  assert.equal(puts[0].filename, FILENAME);
  assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "COMPLETED");
  assert.equal(prop(puts[0].data, "VTODO", "COMPLETED"), "20260922T120000Z");
  assert.equal(prop(puts[0].data, "VTODO", "PERCENT-COMPLETE"), "100");
  // The due date of a one-off task stays where it was.
  assert.equal(prop(puts[0].data, "VTODO", "DUE"), "20200105T100000Z");
});

test("completing a recurring task records the occurrence and moves the series", async () => {
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=DAILY" }));
  const completedDate = new Date("2026-09-22T12:00:00Z");

  const result = await completer.completeVTodo({}, FILENAME, completedDate);

  assert.equal(puts.length, 2, "one write for the occurrence, one for the series");

  const [occurrence, series] = puts;

  // The completed occurrence is a new object and must not overwrite the series.
  assert.notEqual(occurrence.filename, FILENAME);
  assert.equal(occurrence.filename, result.new);
  assert.equal(occurrence.options?.create, true);
  assert.equal(prop(occurrence.data, "VTODO", "STATUS"), "COMPLETED");
  assert.equal(prop(occurrence.data, "VTODO", "COMPLETED"), "20260922T120000Z");
  assert.equal(prop(occurrence.data, "VTODO", "PERCENT-COMPLETE"), "100");
  // It carries the dates of the occurrence that was just done ...
  assert.equal(prop(occurrence.data, "VTODO", "DUE"), "20200105T100000Z");
  // ... and does not recur again.
  assert.equal(prop(occurrence.data, "VTODO", "RRULE"), null);
  assert.notEqual(prop(occurrence.data, "VTODO", "UID"), UID);

  // The series keeps its identity and its rule, and is open again.
  assert.equal(series.filename, FILENAME);
  assert.equal(prop(series.data, "VTODO", "UID"), UID);
  assert.equal(prop(series.data, "VTODO", "RRULE"), "FREQ=DAILY");
  assert.equal(prop(series.data, "VTODO", "STATUS"), "NEEDS-ACTION");
  assert.equal(prop(series.data, "VTODO", "COMPLETED"), null);
  assert.equal(prop(series.data, "VTODO", "PERCENT-COMPLETE"), null);

  const newDue = icsToDate(prop(series.data, "VTODO", "DUE"));
  assert.ok(newDue >= startOfToday, `next due ${newDue.toISOString()} must not be in the past`);
  // The fixture runs from 08:00 to 10:00; that window has to survive the move.
  const newStart = icsToDate(prop(series.data, "VTODO", "DTSTART"));
  assert.equal(newDue.getTime() - newStart.getTime(), 2 * 60 * 60 * 1000);
});

test("a series without DTSTART does not get one invented", async () => {
  const withoutStart = buildIcs({ rrule: "FREQ=DAILY" }).replace("DTSTART:20200105T080000Z\r\n", "");
  const { completer, puts } = makeCompleter(withoutStart);

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  const series = puts[1];
  assert.equal(prop(series.data, "VTODO", "DTSTART"), null);
  assert.ok(icsToDate(prop(series.data, "VTODO", "DUE")) >= startOfToday);
});

test("an exhausted RRULE completes the last occurrence instead of jumping to 1970", async () => {
  // Three daily occurrences from 2020 - all of them are long past.
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=DAILY;COUNT=3" }));
  const completedDate = new Date("2026-09-22T12:00:00Z");

  const result = await completer.completeVTodo({}, FILENAME, completedDate);

  assert.equal(puts.length, 1, "the series ends here, no new occurrence");
  assert.equal(puts[0].filename, FILENAME);
  assert.equal(result.new, null);
  assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "COMPLETED");
  assert.equal(prop(puts[0].data, "VTODO", "DUE"), "20200105T100000Z");
  assert.ok(!puts[0].data.includes("19700101"), "must not write the epoch as a due date");
});

test("an UNTIL rule that has run out also completes in place", async () => {
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=WEEKLY;UNTIL=20200201T100000Z" }));

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  assert.equal(puts.length, 1);
  assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "COMPLETED");
  assert.ok(!puts[0].data.includes("19700101"));
});

test("a relative VALARM trigger survives completion untouched", async () => {
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=DAILY", alarm: ["TRIGGER:-PT15M"] }));

  // A relative trigger ("-PT15M") is no date; parsing it as one would abort the completion.
  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  const series = puts[1];
  assert.equal(prop(series.data, "VALARM", "TRIGGER"), "-PT15M");
});

test("an absolute VALARM trigger keeps its distance to the due date", async () => {
  const { completer, puts } = makeCompleter(
    buildIcs({
      rrule: "FREQ=DAILY",
      // 30 minutes before the 10:00 due date.
      alarm: ["TRIGGER;VALUE=DATE-TIME:20200105T093000Z"],
    }),
  );

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  const series = puts[1];
  const due = icsToDate(prop(series.data, "VTODO", "DUE"));
  const trigger = icsToDate(prop(series.data, "VALARM", "TRIGGER"));

  assert.equal(due.getTime() - trigger.getTime(), 30 * 60 * 1000);
});

test("a VALARM without UID does not add a second UID to the task", async () => {
  const { completer, puts } = makeCompleter(
    buildIcs({
      rrule: "FREQ=DAILY",
      alarm: ["TRIGGER;VALUE=DATE-TIME:20200105T093000Z"],
    }),
  );

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  const series = puts[1];
  assert.equal(countProp(series.data, "VTODO", "UID"), 1);
  assert.equal(prop(series.data, "VTODO", "UID"), UID);
  assert.equal(countProp(series.data, "VALARM", "UID"), 1);
});

test("the completed occurrence drops the alarm of the series", async () => {
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=DAILY", alarm: ["TRIGGER:-PT15M"] }));

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  assert.ok(!puts[0].data.includes("VALARM"));
  assert.ok(puts[1].data.includes("BEGIN:VALARM"));
});

test("an object URL that does not contain the UID gets a sibling URL", async () => {
  const opaqueName = `${CALENDAR_URL}object-42.ics`;
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=DAILY" }));

  await completer.completeVTodo({}, opaqueName, new Date("2026-09-22T12:00:00Z"));

  assert.notEqual(puts[0].filename, opaqueName, "must not overwrite the series");
  assert.ok(puts[0].filename.startsWith(CALENDAR_URL));
  assert.ok(puts[0].filename.endsWith(".ics"));
  assert.equal(puts[1].filename, opaqueName);
});

test("uncompleteVTodo reopens a completed task", async () => {
  const { completer, puts } = makeCompleter(
    buildIcs({
      extra: ["COMPLETED:20260920T080000Z", "PERCENT-COMPLETE:100"],
    }),
  );

  const result = await completer.uncompleteVTodo({}, FILENAME);

  assert.deepEqual(result, { original: FILENAME });
  assert.equal(puts.length, 1);
  assert.equal(puts[0].filename, FILENAME);
  assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "NEEDS-ACTION");
  assert.equal(prop(puts[0].data, "VTODO", "COMPLETED"), null);
  assert.equal(prop(puts[0].data, "VTODO", "PERCENT-COMPLETE"), null);
});

test("uncompleting a task that never had COMPLETED still opens it", async () => {
  const { completer, puts } = makeCompleter(buildIcs({ extra: ["STATUS:COMPLETED"] }));

  await completer.uncompleteVTodo({}, FILENAME);

  assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "NEEDS-ACTION");
});

test("parse and generate round-trip leaves untouched content byte-identical", () => {
  const ics = buildIcs({ rrule: "FREQ=DAILY", alarm: ["TRIGGER:-PT15M"] });
  const completer = new VTodoCompleter({});

  assert.equal(completer.generateICS(completer.parseICS(ics)), ics);
});

test("an all-day task keeps its date-only due value", async () => {
  const ics = buildIcs()
    .replace("DUE:20200105T100000Z", "DUE;VALUE=DATE:20200105")
    .replace("DTSTART:20200105T080000Z", "DTSTART;VALUE=DATE:20200105");
  const { completer, puts } = makeCompleter(ics);

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  assert.equal(prop(puts[0].data, "VTODO", "DUE"), "20200105");
});

test("a failing write propagates instead of reporting success", async () => {
  const completer = new VTodoCompleter({
    getFileContents: async () => ({ data: buildIcs() }),
    putFileContents: async () => {
      throw new Error("CalDAV write failed with 403 Forbidden");
    },
  });

  await assert.rejects(() => completer.completeVTodo({}, FILENAME), /403/);
});

test("CRLF content is recognised as recurring just like LF content", async () => {
  /*
   * Every RFC 5545 server returns CRLF. A CR left on the component name
   * ("VTODO\r") matches no "VTODO": no property would be found, completion
   * would append its properties after END:VCALENDAR and never take the
   * recurring path.
   */
  const crlf = buildIcs({ rrule: "FREQ=DAILY" });
  const lf = crlf.replace(/\r\n/g, "\n");

  for (const [label, ics] of [
    ["CRLF", crlf],
    ["LF", lf],
  ]) {
    const { completer, puts } = makeCompleter(ics);
    await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

    assert.equal(puts.length, 2, `${label}: recurring path must run`);
    for (const put of puts) {
      const body = put.data;
      assert.ok(!/END:VCALENDAR\r\n./.test(body), `${label}: nothing may be appended after END:VCALENDAR`);
      assert.ok(!body.includes("\r\r"), `${label}: no doubled carriage return`);
    }
    assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "COMPLETED");
  }
});

test("completing an occurrence uses up one step of a COUNT rule", async () => {
  // Far enough in the future that the "never hand out a past date" clamp does
  // not skip any occurrence.
  const { completer, puts } = makeCompleter(
    buildIcs({ rrule: "FREQ=WEEKLY;COUNT=3" })
      .replace("DTSTART:20200105T080000Z", "DTSTART:20990105T080000Z")
      .replace("DUE:20200105T100000Z", "DUE:20990105T100000Z"),
  );

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  const series = puts[1];
  assert.equal(prop(series.data, "VTODO", "RRULE"), "FREQ=WEEKLY;COUNT=2");
  assert.equal(prop(series.data, "VTODO", "DTSTART"), "20990112T080000Z");
});

test("a COUNT rule that fell behind only keeps the occurrences still ahead", async () => {
  /*
   * Five daily occurrences from 2020: all are in the past, so the series jumps
   * straight to today and the skipped ones must be counted as used up rather
   * than deducting a single step.
   */
  // The local date two days ago: the module compares against the local calendar day.
  const start = new Date();
  start.setDate(start.getDate() - 2);
  const ymd = [start.getFullYear(), start.getMonth() + 1, start.getDate()]
    .map((part) => String(part).padStart(2, "0"))
    .join("");
  const { completer, puts } = makeCompleter(
    buildIcs({ rrule: "FREQ=DAILY;COUNT=5" }).replace("DTSTART:20200105T080000Z", `DTSTART:${ymd}T080000Z`),
  );

  await completer.completeVTodo({}, FILENAME, new Date());

  const series = puts[1];
  // Two of the five are behind us, so three remain from today onwards.
  assert.equal(prop(series.data, "VTODO", "RRULE"), "FREQ=DAILY;COUNT=3");
});

test("an UNTIL rule is left alone when the series moves", async () => {
  const { completer, puts } = makeCompleter(buildIcs({ rrule: "FREQ=WEEKLY;UNTIL=20991231T100000Z" }));

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  assert.equal(prop(puts[1].data, "VTODO", "RRULE"), "FREQ=WEEKLY;UNTIL=20991231T100000Z");
});

test("a COUNT series runs out instead of recurring forever", async () => {
  let ics = buildIcs({ rrule: "FREQ=WEEKLY;COUNT=3" })
    .replace("DTSTART:20200105T080000Z", "DTSTART:20990105T080000Z")
    .replace("DUE:20200105T100000Z", "DUE:20990105T100000Z");
  const written = [];

  // Feed each completion's result back in, the way the server would.
  for (let i = 0; i < 3; i++) {
    const { completer, puts } = makeCompleter(ics);
    await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));
    const series = puts.find((put) => put.filename === FILENAME);
    written.push(puts.length);
    ics = series.data;
  }

  // Third completion closes the series in place: no new occurrence is written.
  assert.deepEqual(written, [2, 2, 1]);
  assert.equal(prop(ics, "VTODO", "STATUS"), "COMPLETED");
  assert.equal(prop(ics, "VTODO", "DUE"), "20990119T100000Z");
});

test("a folded RRULE is unfolded before the series is moved", async () => {
  // RFC 5545 folds long lines; the rule only reads "FREQ=DAILY" once unfolded.
  const ics = buildIcs({ rrule: "FREQ=DA\r\n ILY" });
  const { completer, puts } = makeCompleter(ics);

  await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));

  assert.equal(puts.length, 2, "recognised as recurring: occurrence plus series");
  const [occurrence, series] = puts;
  // The finished occurrence loses the whole folded property, continuation included.
  assert.ok(!occurrence.data.includes("RRULE"));
  assert.ok(!occurrence.data.includes(" ILY"));
  // The untouched rule goes back to the server exactly as it was folded.
  assert.ok(series.data.includes("RRULE:FREQ=DA\r\n ILY\r\n"));
  assert.equal(prop(series.data, "VTODO", "STATUS"), "NEEDS-ACTION");
});

test("folded lines survive a parse and generate round-trip byte-identically", () => {
  const ics = buildIcs({
    extra: ["DESCRIPTION:A long description that a client folded at seventy-fi", " ve octets"],
  });
  const completer = new VTodoCompleter({});

  const parsed = completer.parseICS(ics);
  assert.equal(completer.generateICS(parsed), ics);
  assert.equal(
    completer.getElementValue(parsed, "VTODO", "DESCRIPTION"),
    "A long description that a client folded at seventy-five octets",
  );
});

/** A series whose dates lie far ahead, so that today's date plays no part. */
function buildFutureIcs(rrule) {
  return buildIcs({ rrule })
    .replace("DTSTART:20200105T080000Z", "DTSTART:20990105T080000Z")
    .replace("DUE:20200105T100000Z", "DUE:20990105T100000Z");
}

test("an UNTIL without time zone neither fails nor outlives its end", async () => {
  const running = makeCompleter(buildFutureIcs("FREQ=DAILY;UNTIL=20990106T080000"));
  await running.completer.completeVTodo({}, FILENAME);
  assert.equal(prop(running.puts[1].data, "VTODO", "DTSTART"), "20990106T080000Z");
  assert.equal(
    prop(running.puts[1].data, "VTODO", "RRULE"),
    "FREQ=DAILY;UNTIL=20990106T080000",
    "written back as read",
  );

  const ended = makeCompleter(buildFutureIcs("FREQ=DAILY;UNTIL=20990106T075959"));
  const result = await ended.completer.completeVTodo({}, FILENAME);
  assert.equal(result.new, null);
  assert.equal(ended.puts.length, 1);
});

test("an UNTIL date includes its own day", async () => {
  const { completer, puts } = makeCompleter(buildFutureIcs("FREQ=DAILY;UNTIL=20990106"));
  await completer.completeVTodo({}, FILENAME);
  assert.equal(prop(puts[1].data, "VTODO", "DTSTART"), "20990106T080000Z");
});

test("a rule that never matches completes in place", async () => {
  for (const rrule of ["FREQ=MONTHLY;BYMONTH=2;BYMONTHDAY=30", "FREQ=YEARLY;INTERVAL=2;BYMONTH=2;BYMONTHDAY=29"]) {
    const { completer, puts } = makeCompleter(buildFutureIcs(rrule));
    const result = await completer.completeVTodo({}, FILENAME);
    assert.equal(result.new, null, rrule);
    assert.equal(prop(puts[0].data, "VTODO", "STATUS"), "COMPLETED", rrule);
  }
});

test("a long COUNT series is moved on, not ended", async () => {
  // More steps than rrule-temporal searches by default (10,000).
  const { completer, puts } = makeCompleter(buildFutureIcs("FREQ=DAILY;COUNT=15000"));
  await completer.completeVTodo({}, FILENAME);
  assert.equal(prop(puts[1].data, "VTODO", "RRULE"), "FREQ=DAILY;COUNT=14999");
});

test("an invalid rule fails without writing anything", async () => {
  const { completer, puts } = makeCompleter(buildFutureIcs("FREQ=SOMETIMES"));
  await assert.rejects(completer.completeVTodo({}, FILENAME));
  assert.equal(puts.length, 0);
});

/** The series after completing its occurrence of 2099-01-05, or null if it ended. */
async function moveSeries(rrule, lines, { start = "DTSTART:20990105T080000Z", due = "DUE:20990105T100000Z" } = {}) {
  const ics = buildIcs({ rrule, extra: lines })
    .replace("DTSTART:20200105T080000Z", start)
    .replace("DUE:20200105T100000Z", due);
  const { completer, puts } = makeCompleter(ics);
  await completer.completeVTodo({}, FILENAME);
  return { copy: puts[0].data, series: puts[1]?.data ?? null };
}

test("excluded dates (EXDATE) are skipped", async () => {
  // Several values in one line and several lines are both allowed.
  const { copy, series } = await moveSeries("FREQ=DAILY", [
    "EXDATE:20990106T080000Z,20990107T080000Z",
    "EXDATE:20990108T080000Z",
  ]);
  assert.equal(prop(series, "VTODO", "DTSTART"), "20990109T080000Z");
  assert.ok(series.includes("EXDATE:20990106T080000Z,20990107T080000Z\r\n"), "the series keeps its exclusions");
  assert.ok(!copy.includes("EXDATE"), "the finished occurrence does not recur, so it has none");
});

test("an excluded date matches in the form the series uses", async () => {
  const berlin = {
    start: "DTSTART;TZID=Europe/Berlin:20990105T080000",
    due: "DUE;TZID=Europe/Berlin:20990105T100000",
  };
  const allDay = { start: "DTSTART;VALUE=DATE:20990105", due: "DUE;VALUE=DATE:20990105" };
  for (const [label, line, form] of [
    ["same time zone", "EXDATE;TZID=Europe/Berlin:20990106T080000", berlin],
    ["UTC for a series with a time zone", "EXDATE:20990106T070000Z", berlin],
    ["all-day series", "EXDATE;VALUE=DATE:20990106", allDay],
    ["a date for a series with a time", "EXDATE;VALUE=DATE:20990106", undefined],
  ]) {
    const { series } = await moveSeries("FREQ=DAILY", [line], form);
    assert.match(prop(series, "VTODO", "DTSTART"), /^20990107/, label);
  }
});

test("an exclusion at another time of day leaves the occurrence alone", async () => {
  const { series } = await moveSeries("FREQ=DAILY", ["EXDATE:20990106T090000Z"]);
  assert.equal(prop(series, "VTODO", "DTSTART"), "20990106T080000Z");
});

test("excluded dates still use up COUNT, and the series ends when only they are left", async () => {
  const moved = await moveSeries("FREQ=DAILY;COUNT=4", ["EXDATE:20990106T080000Z"]);
  assert.equal(prop(moved.series, "VTODO", "DTSTART"), "20990107T080000Z");
  assert.equal(prop(moved.series, "VTODO", "RRULE"), "FREQ=DAILY;COUNT=2");

  const ended = await moveSeries("FREQ=DAILY;COUNT=2", ["EXDATE:20990106T080000Z"]);
  assert.equal(ended.series, null);
  assert.equal(prop(ended.copy, "VTODO", "STATUS"), "COMPLETED");
});

test("an unreadable exclusion does not block completing the task", async () => {
  const { series } = await moveSeries("FREQ=DAILY", ["EXDATE:", "EXDATE:soon,20990106T080000Z"]);
  assert.equal(prop(series, "VTODO", "DTSTART"), "20990107T080000Z");
});

// An occurrence that was changed on its own is a second VTODO in the same object: same UID,
// no RRULE, and a RECURRENCE-ID with the date it originally had.
const MASTER = [
  "BEGIN:VTODO",
  `UID:${UID}`,
  "SUMMARY:Series",
  "DTSTART;TZID=Europe/Berlin:20990105T080000",
  "DUE;TZID=Europe/Berlin:20990105T100000",
  "RRULE:FREQ=DAILY",
  "STATUS:NEEDS-ACTION",
  "END:VTODO",
];

function override(day, { id = `RECURRENCE-ID;TZID=Europe/Berlin:209901${day}T080000`, status = "NEEDS-ACTION" } = {}) {
  return [
    "BEGIN:VTODO",
    `UID:${UID}`,
    `SUMMARY:Moved ${day}`,
    id,
    `DTSTART;TZID=Europe/Berlin:209901${day}T150000`,
    `DUE;TZID=Europe/Berlin:209901${day}T160000`,
    `STATUS:${status}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    "TRIGGER:-PT5M",
    "END:VALARM",
    "END:VTODO",
  ];
}

const calendar = (...blocks) => ["BEGIN:VCALENDAR", "VERSION:2.0", ...blocks.flat(), "END:VCALENDAR", ""].join("\r\n");
const blocksOf = (ics) => ics.match(/BEGIN:VTODO[\s\S]*?END:VTODO/g);
const blockWith = (ics, text) => blocksOf(ics).find((block) => block.includes(text));

test("a series with a moved occurrence moves on, whatever the order in the file", async () => {
  const moved = override("08");
  for (const [label, ics] of [
    ["series first", calendar(MASTER, moved)],
    ["moved occurrence first", calendar(moved, MASTER)],
  ]) {
    const { completer, puts } = makeCompleter(ics);
    await completer.completeVTodo({}, FILENAME);

    const [copy, series] = puts.map((put) => put.data);
    assert.equal(blocksOf(copy).length, 1, `${label}: the copy holds the finished occurrence only`);
    assert.match(copy, /SUMMARY:Series\r\n/, label);
    assert.match(copy, /STATUS:COMPLETED\r\n/, label);
    assert.doesNotMatch(copy, /RRULE|RECURRENCE-ID/, label);

    const master = blockWith(series, "RRULE");
    assert.match(master, /DTSTART;TZID=Europe\/Berlin:20990106T080000\r\n/, label);
    assert.match(master, /SUMMARY:Series\r\n/, label);
    assert.equal(blockWith(series, "RECURRENCE-ID"), moved.join("\r\n"), `${label}: the moved one is untouched`);
    assert.ok(series.endsWith("END:VTODO\r\nEND:VCALENDAR\r\n"), label);
  }
});

test("completing an occurrence that was moved records it as it was moved", async () => {
  for (const id of ["RECURRENCE-ID;TZID=Europe/Berlin:20990105T080000", "RECURRENCE-ID:20990105T070000Z"]) {
    const later = override("08");
    const { completer, puts } = makeCompleter(calendar(MASTER, override("05", { id }), later));
    await completer.completeVTodo({}, FILENAME);

    const [copy, series] = puts.map((put) => put.data);
    assert.equal(blocksOf(copy).length, 1, id);
    assert.match(copy, /SUMMARY:Moved 05\r\n/, id);
    assert.match(copy, /DTSTART;TZID=Europe\/Berlin:20990105T150000\r\n/, id);
    assert.match(copy, /STATUS:COMPLETED\r\n/, id);
    assert.doesNotMatch(copy, /RECURRENCE-ID|RRULE|VALARM/, id);
    assert.ok(!copy.includes(UID), "a UID of its own");

    assert.ok(!series.includes("Moved 05"), "the finished occurrence leaves the series");
    assert.equal(blockWith(series, "Moved 08"), later.join("\r\n"));
    assert.match(blockWith(series, "RRULE"), /DTSTART;TZID=Europe\/Berlin:20990106T080000\r\n/);
  }
});

test("occurrences that were finished or cancelled on their own are skipped", async () => {
  const { completer, puts } = makeCompleter(
    calendar(override("06", { status: "COMPLETED" }), MASTER, override("07", { status: "CANCELLED" }), override("08")),
  );
  await completer.completeVTodo({}, FILENAME);
  const series = puts[1].data;
  assert.match(blockWith(series, "RRULE"), /DTSTART;TZID=Europe\/Berlin:20990108T080000\r\n/);
  assert.equal(blocksOf(series).length, 4, "their records stay in the object");
});

test("the last occurrence of a series completes the series and its moved form", async () => {
  const single = MASTER.map((line) => line.replace("FREQ=DAILY", "FREQ=DAILY;COUNT=1"));
  const { completer, puts } = makeCompleter(calendar(override("05"), single));
  const result = await completer.completeVTodo({}, FILENAME);
  assert.equal(result.new, null);
  assert.equal(puts.length, 1);
  assert.deepEqual(
    blocksOf(puts[0].data).map((block) => /STATUS:(\S+)/.exec(block)[1]),
    ["COMPLETED", "COMPLETED"],
  );
});

test("reopening a series leaves its moved occurrences alone", async () => {
  const done = override("04", { status: "COMPLETED" });
  const { completer, puts } = makeCompleter(
    calendar(
      done,
      MASTER.map((line) => line.replace("NEEDS-ACTION", "COMPLETED")),
    ),
  );
  await completer.uncompleteVTodo({}, FILENAME);
  assert.match(blockWith(puts[0].data, "RRULE"), /STATUS:NEEDS-ACTION\r\n/);
  assert.equal(blockWith(puts[0].data, "RECURRENCE-ID"), done.join("\r\n"));
});

test("a recurring task without any date completes in place", async () => {
  const undated = MASTER.filter((line) => !/^(DTSTART|DUE)/.test(line));
  const { completer, puts } = makeCompleter(calendar(undated));
  const result = await completer.completeVTodo({}, FILENAME);
  assert.equal(result.new, null);
  assert.match(puts[0].data, /STATUS:COMPLETED\r\n/);
});

test("a task without CREATED gets COMPLETED inside the task, not after the end of the file", async () => {
  for (const [label, rrule] of [
    ["single task", null],
    ["recurring task", "FREQ=DAILY"],
  ]) {
    // CREATED is optional (RFC 5545).
    const { completer, puts } = makeCompleter(buildIcs({ rrule }).replace(/CREATED:.*\r\n/, ""));
    await completer.completeVTodo({}, FILENAME, new Date("2026-09-22T12:00:00Z"));
    assert.match(blocksOf(puts[0].data)[0], /\r\nCOMPLETED:20260922T120000Z\r\n/, label);
    assert.ok(puts[0].data.endsWith("END:VTODO\r\nEND:VCALENDAR\r\n"), label);
  }
});
