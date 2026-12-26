/*
 * What the standards ask of a program that edits tasks in someone else's calendar:
 * RFC 5545 (iCalendar), RFC 4791 (CalDAV), and the extensions RFC 7529, 7986, 9074 and 9253.
 * The recurrence examples are in rfc5545-recurrence.test.js.
 *
 * Tests marked `todo` describe behaviour the module does not have yet. They run and show up in
 * the report, but do not fail it; docs/README.md lists them for users.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const VTodoCompleter = require("../lib/vtodo-completer");
const { parseList, prepareTasks } = require("../lib/task-pipeline");
const { normalizeConfig } = require("../lib/config-validator");

const silent = { debug() {}, info() {}, warn() {}, error() {} };
const URL = "/tasks/task.ics";
const SINGLE = ["DTSTART:20990105T080000Z", "DUE:20990105T100000Z"];
const SERIES = [...SINGLE, "RRULE:FREQ=DAILY"];

const object = (lines, before = []) =>
  [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Other//App//EN",
    ...before,
    "BEGIN:VTODO",
    "UID:task",
    ...lines,
    "END:VTODO",
    "END:VCALENDAR",
    "",
  ].join("\r\n");

/** Run an action; returns the writes as [{ url, data, options }]. */
async function run(ics, action = "completeVTodo") {
  const puts = [];
  const completer = new VTodoCompleter({
    logger: silent,
    getFileContents: async () => ({ data: ics, etag: '"v1"' }),
    putFileContents: async (_config, url, data, options) => puts.push({ url, data, options }),
  });
  await completer[action]({}, URL);
  return puts;
}

const show = (ics) => parseList([{ filename: URL, icsStr: ics }], "YYYY-MM-DD HH:mm")[0];
const lineOf = (ics, name) => ics.split("\r\n").find((line) => line.startsWith(name));

// --- RFC 5545: content lines ---------------------------------------------------------------

test("RFC 5545 3.1: lines end with CRLF, also when the object was read with LF", async () => {
  for (const put of await run(object(SERIES).replaceAll("\r\n", "\n"))) {
    assert.ok(put.data.endsWith("END:VCALENDAR\r\n"));
    assert.doesNotMatch(put.data, /[^\r]\n/);
  }
});

test("RFC 5545 3.1: folded lines are read, with a space or a tab", async () => {
  const [, series] = await run(object([...SINGLE, "RRULE:FREQ=WEE\r\n KLY;INTER\r\n\tVAL=2"]));
  assert.equal(lineOf(series.data, "DTSTART"), "DTSTART:20990119T080000Z");
});

test("RFC 5545 3.1: what the module does not change is written back byte for byte", async () => {
  const lines = [
    "SUMMARY;LANGUAGE=de:Müll\\, Papier\\; Glas\\nund 🌱",
    `DESCRIPTION:${"lang ".repeat(14)}\r\n  gefaltet`,
    'ATTENDEE;CN="Doe: Jane; Dr.";PARTSTAT=NEEDS-ACTION:mailto:jane@example.org',
    "URL:https://example.org/a?b=c;d:e",
    "X-OTHER-APP;X-P=1:keep:me",
    "GEO:52.5;13.4",
  ];
  const zone = [
    "BEGIN:VTIMEZONE",
    "TZID:Own/Zone",
    "BEGIN:STANDARD",
    "DTSTART:19701025T030000",
    "TZOFFSETFROM:+0200",
    "TZOFFSETTO:+0100",
    "END:STANDARD",
    "END:VTIMEZONE",
  ];
  for (const action of ["completeVTodo", "uncompleteVTodo"]) {
    for (const { data } of await run(object([...SERIES, ...lines], zone), action)) {
      assert.ok(data.includes(lines.join("\r\n")), action);
      assert.ok(data.includes(zone.join("\r\n")), `${action}: time zone, including its own DTSTART`);
    }
  }
});

test("RFC 5545 3.2: a quoted parameter may contain a colon and semicolons", async () => {
  const [, series] = await run(
    object(['DTSTART;TZID="Zone: A;B":20990105T080000', 'DUE;TZID="Zone: A;B":20990105T100000', "RRULE:FREQ=DAILY"]),
  );
  assert.ok(series.data.includes('\r\nDTSTART;TZID="Zone: A;B":20990106T080000\r\n'));
  assert.ok(series.data.includes('\r\nDUE;TZID="Zone: A;B":20990106T100000\r\n'));
});

test("RFC 5545 2: names are case-insensitive", async () => {
  const ics = object(SERIES)
    .replace("DTSTART", "dtstart")
    .replace("RRULE", "Rrule")
    .replace("BEGIN:VTODO", "begin:vtodo")
    .replace("END:VTODO", "End:Vtodo");
  const [copy, series] = await run(ics);
  assert.match(copy.data, /\r\nSTATUS:COMPLETED\r\n/);
  assert.match(series.data, /\r\nDTSTART:20990106T080000Z\r\n/i);
  assert.match(series.data, /\r\nSTATUS:NEEDS-ACTION\r\n[\s\S]*End:Vtodo\r\nEND:VCALENDAR\r\n$/);
});

// --- RFC 5545: the task --------------------------------------------------------------------

test("RFC 5545 3.8.2.1, 3.8.1.8, 3.8.1.11: a completed task has all three properties, once and valid", async () => {
  const [{ data }] = await run(object([...SINGLE, "STATUS:IN-PROCESS", "PERCENT-COMPLETE:40"]));
  assert.match(data, /\r\nCOMPLETED:\d{8}T\d{6}Z\r\n/, "a date-time in UTC");
  assert.match(data, /\r\nPERCENT-COMPLETE:100\r\n/);
  assert.match(data, /\r\nSTATUS:COMPLETED\r\n/);
  for (const name of ["COMPLETED", "PERCENT-COMPLETE", "STATUS", "DTSTAMP", "LAST-MODIFIED", "UID"]) {
    assert.equal(data.match(new RegExp(`^${name}[:;]`, "gm")).length, 1, `${name} must not occur twice`);
  }
});

test("RFC 5545 3.8.7.2, 3.8.7.3: DTSTAMP and LAST-MODIFIED are set in UTC on every change", async () => {
  const lines = [...SERIES, "DTSTAMP:20200101T000000Z", "LAST-MODIFIED:20200101T000000Z"];
  for (const action of ["completeVTodo", "uncompleteVTodo"]) {
    for (const { data } of await run(object(lines), action)) {
      assert.match(data, /\r\nDTSTAMP:20(?!200101)\d{6}T\d{6}Z\r\n/, action);
      assert.match(data, /\r\nLAST-MODIFIED:20(?!200101)\d{6}T\d{6}Z\r\n/, action);
    }
  }
});

test("RFC 5545 3.8.2.3: DTSTART and DUE keep their value type and time zone", async () => {
  for (const [params, start, due, nextStart, nextDue] of [
    ["", "20990105T080000Z", "20990105T100000Z", "20990106T080000Z", "20990106T100000Z"],
    ["", "20990105T080000", "20990105T100000", "20990106T080000", "20990106T100000"],
    [";VALUE=DATE", "20990105", "20990107", "20990106", "20990108"],
    [";TZID=Asia/Kolkata", "20990105T080000", "20990105T100000", "20990106T080000", "20990106T100000"],
  ]) {
    const [, series] = await run(object([`DTSTART${params}:${start}`, `DUE${params}:${due}`, "RRULE:FREQ=DAILY"]));
    assert.equal(lineOf(series.data, "DTSTART"), `DTSTART${params}:${nextStart}`);
    assert.equal(lineOf(series.data, "DUE"), `DUE${params}:${nextDue}`);
  }
});

test("RFC 5545 3.6.2: DURATION and DUE must not both occur, so a series with DURATION gets no DUE", async () => {
  const [, series] = await run(object(["DTSTART:20990105T080000Z", "DURATION:PT2H", "RRULE:FREQ=DAILY"]));
  assert.equal(lineOf(series.data, "DTSTART"), "DTSTART:20990106T080000Z");
  assert.equal(lineOf(series.data, "DURATION"), "DURATION:PT2H");
  assert.equal(lineOf(series.data, "DUE"), undefined);
});

test("RFC 5545 3.6.2: DTSTART plus DURATION is shown as due date", () => {
  for (const [duration, due] of [
    ["PT2H", "2099-01-05T10:00:00.000Z"],
    ["P1DT30M", "2099-01-06T08:30:00.000Z"],
    ["P1W", "2099-01-12T08:00:00.000Z"],
  ]) {
    assert.equal(show(object(["DTSTART:20990105T080000Z", `DURATION:${duration}`])).dueISO, due, duration);
  }
});

test("RFC 5545 3.3.11: escaped text is shown unescaped", () => {
  assert.equal(show(object(["SUMMARY:Milch\\, Brot\\; Eier \\\\ Käse"])).summary, "Milch, Brot; Eier \\ Käse");
});

test("RFC 5545 3.8.1.9: priority 0 means undefined, 1 is the highest", () => {
  const config = normalizeConfig({
    webDavAuth: { url: "https://x.example", username: "u", password: "p" },
    sortMethod: "priority",
  });
  const icsStrings = [0, 9, 1, 5].map((priority) => ({
    filename: `${priority}.ics`,
    icsStr: object([`SUMMARY:${priority}`, `PRIORITY:${priority}`]).replace("UID:task", `UID:${priority}`),
  }));
  const tasks = prepareTasks(icsStrings, config).tasks;
  assert.deepEqual(
    tasks.filter((task) => task.summary !== "0").map((task) => task.summary),
    ["1", "5", "9"],
  );
  assert.ok(tasks.find((task) => task.summary === "0").priorityUnset);
});

// --- RFC 5545: alarms ----------------------------------------------------------------------

const alarm = (trigger, extra = []) => [
  "BEGIN:VALARM",
  "ACTION:DISPLAY",
  "DESCRIPTION:x",
  trigger,
  ...extra,
  "END:VALARM",
];
const triggers = (ics) => ics.match(/^TRIGGER.*$/gm);

test("RFC 5545 3.8.6.3: relative alarms follow on their own and stay as they are", async () => {
  const relative = ["TRIGGER:-PT15M", "TRIGGER;RELATED=END:PT5M", "TRIGGER;VALUE=DURATION:-P1D"];
  const [, series] = await run(object([...SERIES, ...relative.flatMap((trigger) => alarm(trigger))]));
  assert.deepEqual(triggers(series.data), relative);
});

test("RFC 5545 3.8.6.3: every absolute alarm moves along with the series", async () => {
  const alarms = [
    alarm("TRIGGER:-PT15M"),
    alarm("TRIGGER;VALUE=DATE-TIME:20990105T070000Z"),
    alarm("TRIGGER;VALUE=DATE-TIME:20990104T200000Z"),
  ];
  const [, series] = await run(object([...SERIES, ...alarms.flat()]));
  assert.deepEqual(triggers(series.data), [
    "TRIGGER:-PT15M",
    "TRIGGER;VALUE=DATE-TIME:20990106T070000Z",
    "TRIGGER;VALUE=DATE-TIME:20990105T200000Z",
  ]);
});

test("RFC 5545 3.8.6.3: an absolute alarm keeps its local time across a DST change", async () => {
  // Summer time starts on 2099-03-29; the trigger itself is always in UTC.
  const [, series] = await run(
    object([
      "DTSTART;TZID=Europe/Berlin:20990325T080000",
      "RRULE:FREQ=WEEKLY",
      ...alarm("TRIGGER;VALUE=DATE-TIME:20990325T060000Z"),
    ]),
  );
  assert.deepEqual(triggers(series.data), ["TRIGGER;VALUE=DATE-TIME:20990401T050000Z"]);
});

// --- RFC 4791: CalDAV ----------------------------------------------------------------------

test("RFC 4791 4.1: every object holds one UID and no METHOD, and a new object a new UID", async () => {
  const puts = await run(object([...SERIES, "RDATE:20990105T180000Z"]));
  assert.equal(puts.length, 3);
  const uids = puts.map(({ data }) => new Set(data.match(/^UID:.*$/gm)));
  assert.ok(uids.every((set) => set.size === 1));
  assert.equal(new Set(uids.map(([uid]) => uid)).size, 3);
  assert.ok(puts.every(({ data }) => !/^METHOD/m.test(data)));
  assert.ok(puts.every(({ data }) => data.match(/^BEGIN:VCALENDAR/gm).length === 1));
});

test("RFC 4791 5.3.2, 5.3.4: a new object never overwrites one, a changed object only the version read", async () => {
  const puts = await run(object(SERIES));
  assert.equal(new Set(puts.map((put) => put.url)).size, 2);
  assert.deepEqual(
    puts.map(({ url, options }) => [url === URL, options]),
    [
      [false, { create: true }],
      [true, { etag: '"v1"' }],
    ],
  );
  const [reopened] = await run(object(SINGLE), "uncompleteVTodo");
  assert.deepEqual(reopened.options, { etag: '"v1"' });
});

// --- Extensions ----------------------------------------------------------------------------

test("RFC 7986, RFC 9074, RFC 9253: properties of newer standards survive a change", async () => {
  const lines = [
    "COLOR:turquoise",
    "IMAGE;VALUE=URI;DISPLAY=BADGE:https://example.org/i.png",
    "CONFERENCE;VALUE=URI;FEATURE=AUDIO:tel:+49-30-1",
    "CONCEPT:https://example.org/c",
    "LINK;LINKREL=SOURCE;VALUE=URI:https://example.org/s",
    "REFID:project",
    "RELATED-TO;RELTYPE=DEPENDS-ON;GAP=P1D:other",
  ];
  const alarmLines = alarm("TRIGGER:-PT5M", ["UID:alarm-1", "ACKNOWLEDGED:20200101T000000Z", "PROXIMITY:ARRIVE"]);
  const [, series] = await run(object([...SERIES, ...lines, ...alarmLines]));
  assert.ok(series.data.includes([...lines, ...alarmLines].join("\r\n")));
});

test("RFC 5545 3.2.15, RFC 9253 4: only RELTYPE=PARENT makes a subtask", () => {
  const nested = (relation) => {
    const config = normalizeConfig({ webDavAuth: { url: "https://x.example", username: "u", password: "p" } });
    const icsStrings = [
      { filename: "p.ics", icsStr: object(["SUMMARY:p"]) },
      { filename: "c.ics", icsStr: object(["SUMMARY:c", ...relation]).replace("UID:task", "UID:child") },
    ];
    return prepareTasks(icsStrings, config).tasks.length === 1;
  };
  assert.ok(nested(["RELATED-TO:task"]), "PARENT is the default");
  assert.ok(nested(["RELATED-TO;RELTYPE=PARENT:task"]));
  assert.ok(nested(["RELATED-TO;RELTYPE=SIBLING:other", "RELATED-TO;RELTYPE=PARENT:task"]), "one of several");
  for (const type of ["SIBLING", "CHILD", "DEPENDS-ON", "FINISHTOSTART"]) {
    assert.ok(!nested([`RELATED-TO;RELTYPE=${type}:task`]), type);
  }
});

test("RFC 7529 4.1: SKIP moves invalid dates, and the series keeps its day of the month", {
  // The series is written back with DTSTART on February 28, and the 31 is lost.
  todo: "moving DTSTART loses the day of the month",
}, async () => {
  let ics = object(["DTSTART;VALUE=DATE:20990131", "RRULE:RSCALE=GREGORIAN;FREQ=MONTHLY;SKIP=BACKWARD;COUNT=4"]);
  const starts = [];
  for (let i = 0; i < 3; i++) {
    ics = (await run(ics)).at(-1).data;
    starts.push(lineOf(ics, "DTSTART").split(":")[1]);
  }
  assert.deepEqual(starts, ["20990228", "20990331", "20990430"]);
});
