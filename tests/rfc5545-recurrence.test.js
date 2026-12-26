/*
 * RFC 5545, recurrence of tasks: the examples of section 3.8.5.3 with the dates printed there.
 *
 * Each series is completed occurrence by occurrence, as with long presses on the mirror. That
 * checks more than the rule itself: the series is written back with a new DTSTART every time,
 * and none of these moves may change the dates that follow.
 */
const test = require("node:test");
const assert = require("node:assert/strict");
const VTodoCompleter = require("../lib/vtodo-completer");

const silent = { debug() {}, info() {}, warn() {}, error() {} };
const URL = "/tasks/series.ics";
const ZONE = ";TZID=America/New_York";

/** Dates of one year in short form: dates("1997", "0902 0903", "T090000"). */
function dates(year, days, time = "T090000") {
  return days.split(" ").map((day) => `${year}${day}${time}`);
}

function range(year, month, from, to) {
  const days = Array.from({ length: to - from + 1 }, (_, i) => String(from + i).padStart(2, "0"));
  return days.map((day) => `${year}${month}${day}T090000`);
}

/**
 * Complete a series until it ends or `limit` occurrences are done.
 * @returns {Promise<{done: string[], ended: boolean}>} The DTSTART of every completed occurrence.
 */
async function complete(lines, limit) {
  const store = new Map([
    [
      URL,
      ["BEGIN:VCALENDAR", "VERSION:2.0", "BEGIN:VTODO", "UID:series", ...lines, "END:VTODO", "END:VCALENDAR", ""].join(
        "\r\n",
      ),
    ],
  ]);
  const completer = new VTodoCompleter({
    logger: silent,
    getFileContents: async (_config, url) => ({ data: store.get(url), etag: "e" }),
    putFileContents: async (_config, url, data) => store.set(url, data),
  });
  const start = (ics) => /^DTSTART[^:]*:(\S+)/m.exec(ics)[1];
  const isOpen = ([, ics]) => !/^STATUS:COMPLETED/m.test(ics);
  const done = [];
  while (done.length < limit) {
    const [next] = [...store].filter(isOpen).sort((a, b) => (start(a[1]) < start(b[1]) ? -1 : 1));
    if (!next) {
      return { done, ended: true };
    }
    const before = new Set(store.keys());
    await completer.completeVTodo({}, next[0]);
    const copy = [...store.keys()].find((url) => !before.has(url) && !isOpen([url, store.get(url)]));
    done.push(start(store.get(copy ?? next[0])));
  }
  return { done, ended: ![...store].some(isOpen) };
}

// [description in the RFC, DTSTART, rule, expected dates, does the series end there?]
const EXAMPLES = [
  ["daily for 10 occurrences", "19970902T090000", "FREQ=DAILY;COUNT=10", range("1997", "09", 2, 11), true],
  [
    "daily until December 24, 1997",
    "19970902T090000",
    "FREQ=DAILY;UNTIL=19971224T000000Z",
    [
      ...range("1997", "09", 2, 30),
      ...range("1997", "10", 1, 31),
      ...range("1997", "11", 1, 30),
      ...range("1997", "12", 1, 23),
    ],
    true,
  ],
  ["every other day", "19970902T090000", "FREQ=DAILY;INTERVAL=2", dates("1997", "0902 0904 0906 0908 0910")],
  [
    "every 10 days, 5 occurrences",
    "19970902T090000",
    "FREQ=DAILY;INTERVAL=10;COUNT=5",
    dates("1997", "0902 0912 0922 1002 1012"),
    true,
  ],
  ...[
    "FREQ=YEARLY;UNTIL=20000131T140000Z;BYMONTH=1;BYDAY=SU,MO,TU,WE,TH,FR,SA",
    "FREQ=DAILY;UNTIL=20000131T140000Z;BYMONTH=1",
  ].map((rule) => [
    "every day in January, for 3 years",
    "19980101T090000",
    rule,
    [...range("1998", "01", 1, 31), ...range("1999", "01", 1, 31), ...range("2000", "01", 1, 31)],
    true,
  ]),
  [
    "weekly for 10 occurrences",
    "19970902T090000",
    "FREQ=WEEKLY;COUNT=10",
    dates("1997", "0902 0909 0916 0923 0930 1007 1014 1021 1028 1104"),
    true,
  ],
  [
    "weekly until December 24, 1997",
    "19970902T090000",
    "FREQ=WEEKLY;UNTIL=19971224T000000Z",
    dates("1997", "0902 0909 0916 0923 0930 1007 1014 1021 1028 1104 1111 1118 1125 1202 1209 1216 1223"),
    true,
  ],
  [
    "every other week",
    "19970902T090000",
    "FREQ=WEEKLY;INTERVAL=2;WKST=SU",
    [...dates("1997", "0902 0916 0930 1014 1028 1111 1125 1209 1223"), ...dates("1998", "0106 0120 0203 0217")],
  ],
  ...["FREQ=WEEKLY;UNTIL=19971007T000000Z;WKST=SU;BYDAY=TU,TH", "FREQ=WEEKLY;COUNT=10;WKST=SU;BYDAY=TU,TH"].map(
    (rule) => [
      "weekly on Tuesday and Thursday for five weeks",
      "19970902T090000",
      rule,
      dates("1997", "0902 0904 0909 0911 0916 0918 0923 0925 0930 1002"),
      true,
    ],
  ),
  [
    "every other week on Monday, Wednesday and Friday until December 24, 1997",
    "19970901T090000",
    "FREQ=WEEKLY;INTERVAL=2;UNTIL=19971224T000000Z;WKST=SU;BYDAY=MO,WE,FR",
    dates(
      "1997",
      "0901 0903 0905 0915 0917 0919 0929 1001 1003 1013 1015 1017 1027 1029 1031 1110 1112 1114 1124 1126 1128 1208 1210 1212 1222",
    ),
    true,
  ],
  [
    "every other week on Tuesday and Thursday, for 8 occurrences",
    "19970902T090000",
    "FREQ=WEEKLY;INTERVAL=2;COUNT=8;WKST=SU;BYDAY=TU,TH",
    dates("1997", "0902 0904 0916 0918 0930 1002 1014 1016"),
    true,
  ],
  [
    "monthly on the first Friday for 10 occurrences",
    "19970905T090000",
    "FREQ=MONTHLY;COUNT=10;BYDAY=1FR",
    [...dates("1997", "0905 1003 1107 1205"), ...dates("1998", "0102 0206 0306 0403 0501 0605")],
    true,
  ],
  [
    "monthly on the first Friday until December 24, 1997",
    "19970905T090000",
    "FREQ=MONTHLY;UNTIL=19971224T000000Z;BYDAY=1FR",
    dates("1997", "0905 1003 1107 1205"),
    true,
  ],
  [
    "every other month on the first and last Sunday for 10 occurrences",
    "19970907T090000",
    "FREQ=MONTHLY;INTERVAL=2;COUNT=10;BYDAY=1SU,-1SU",
    [...dates("1997", "0907 0928 1102 1130"), ...dates("1998", "0104 0125 0301 0329 0503 0531")],
    true,
  ],
  [
    "monthly on the second-to-last Monday for 6 months",
    "19970922T090000",
    "FREQ=MONTHLY;COUNT=6;BYDAY=-2MO",
    [...dates("1997", "0922 1020 1117 1222"), ...dates("1998", "0119 0216")],
    true,
  ],
  [
    "monthly on the third-to-the-last day",
    "19970928T090000",
    "FREQ=MONTHLY;BYMONTHDAY=-3",
    [...dates("1997", "0928 1029 1128 1229"), ...dates("1998", "0129 0226")],
  ],
  [
    "monthly on the 2nd and 15th for 10 occurrences",
    "19970902T090000",
    "FREQ=MONTHLY;COUNT=10;BYMONTHDAY=2,15",
    [...dates("1997", "0902 0915 1002 1015 1102 1115 1202 1215"), ...dates("1998", "0102 0115")],
    true,
  ],
  [
    "monthly on the first and last day for 10 occurrences",
    "19970930T090000",
    "FREQ=MONTHLY;COUNT=10;BYMONTHDAY=1,-1",
    [...dates("1997", "0930 1001 1031 1101 1130 1201 1231"), ...dates("1998", "0101 0131 0201")],
    true,
  ],
  [
    "every 18 months on the 10th thru 15th for 10 occurrences",
    "19970910T090000",
    "FREQ=MONTHLY;INTERVAL=18;COUNT=10;BYMONTHDAY=10,11,12,13,14,15",
    [...range("1997", "09", 10, 15), ...range("1999", "03", 10, 13)],
    true,
  ],
  [
    "every Tuesday, every other month",
    "19970902T090000",
    "FREQ=MONTHLY;INTERVAL=2;BYDAY=TU",
    [
      ...dates("1997", "0902 0909 0916 0923 0930 1104 1111 1118 1125"),
      ...dates("1998", "0106 0113 0120 0127 0303 0310 0317 0324 0331"),
    ],
  ],
  [
    "yearly in June and July for 10 occurrences",
    "19970610T090000",
    "FREQ=YEARLY;COUNT=10;BYMONTH=6,7",
    ["1997", "1998", "1999", "2000", "2001"].flatMap((year) => dates(year, "0610 0710")),
    true,
  ],
  [
    "every other year in January, February and March for 10 occurrences",
    "19970310T090000",
    "FREQ=YEARLY;INTERVAL=2;COUNT=10;BYMONTH=1,2,3",
    [...dates("1997", "0310"), ...["1999", "2001", "2003"].flatMap((year) => dates(year, "0110 0210 0310"))],
    true,
  ],
  [
    "every third year on the 1st, 100th and 200th day for 10 occurrences",
    "19970101T090000",
    "FREQ=YEARLY;INTERVAL=3;COUNT=10;BYYEARDAY=1,100,200",
    [
      ...dates("1997", "0101 0410 0719"),
      ...dates("2000", "0101 0409 0718"),
      ...dates("2003", "0101 0410 0719"),
      ...dates("2006", "0101"),
    ],
    true,
  ],
  [
    "every 20th Monday of the year",
    "19970519T090000",
    "FREQ=YEARLY;BYDAY=20MO",
    [...dates("1997", "0519"), ...dates("1998", "0518"), ...dates("1999", "0517")],
  ],
  [
    "Monday of week number 20",
    "19970512T090000",
    "FREQ=YEARLY;BYWEEKNO=20;BYDAY=MO",
    [...dates("1997", "0512"), ...dates("1998", "0511"), ...dates("1999", "0517")],
  ],
  [
    "every Thursday in March",
    "19970313T090000",
    "FREQ=YEARLY;BYMONTH=3;BYDAY=TH",
    [
      ...dates("1997", "0313 0320 0327"),
      ...dates("1998", "0305 0312 0319 0326"),
      ...dates("1999", "0304 0311 0318 0325"),
    ],
  ],
  [
    "every Thursday, but only during June, July and August",
    "19970605T090000",
    "FREQ=YEARLY;BYDAY=TH;BYMONTH=6,7,8",
    [
      ...dates("1997", "0605 0612 0619 0626 0703 0710 0717 0724 0731 0807 0814 0821 0828"),
      ...dates("1998", "0604 0611 0618 0625 0702 0709 0716 0723 0730 0806 0813 0820 0827"),
    ],
  ],
  [
    "the first Saturday that follows the first Sunday of the month",
    "19970913T090000",
    "FREQ=MONTHLY;BYDAY=SA;BYMONTHDAY=7,8,9,10,11,12,13",
    [...dates("1997", "0913 1011 1108 1213"), ...dates("1998", "0110 0207 0307 0411 0509 0613")],
  ],
  [
    "U.S. Presidential Election day",
    "19961105T090000",
    "FREQ=YEARLY;INTERVAL=4;BYMONTH=11;BYDAY=TU;BYMONTHDAY=2,3,4,5,6,7,8",
    [...dates("1996", "1105"), ...dates("2000", "1107"), ...dates("2004", "1102")],
  ],
  [
    "the third instance of Tuesday, Wednesday or Thursday, for 3 months",
    "19970904T090000",
    "FREQ=MONTHLY;COUNT=3;BYDAY=TU,WE,TH;BYSETPOS=3",
    dates("1997", "0904 1007 1106"),
    true,
  ],
  [
    "the second-to-last weekday of the month",
    "19970929T090000",
    "FREQ=MONTHLY;BYDAY=MO,TU,WE,TH,FR;BYSETPOS=-2",
    [...dates("1997", "0929 1030 1127 1230"), ...dates("1998", "0129 0226 0330")],
  ],
  [
    // 5:00 PM is 21:00 UTC. The RFC prints 17:00 UTC, which is before the 3:00 PM it lists.
    "every 3 hours from 9:00 AM to 5:00 PM on a specific day",
    "19970902T090000",
    "FREQ=HOURLY;INTERVAL=3;UNTIL=19970902T210000Z",
    ["19970902T090000", "19970902T120000", "19970902T150000"],
    true,
  ],
  [
    "every 15 minutes for 6 occurrences",
    "19970902T090000",
    "FREQ=MINUTELY;INTERVAL=15;COUNT=6",
    ["0900", "0915", "0930", "0945", "1000", "1015"].map((time) => `19970902T${time}00`),
    true,
  ],
  [
    "every hour and a half for 4 occurrences",
    "19970902T090000",
    "FREQ=MINUTELY;INTERVAL=90;COUNT=4",
    ["0900", "1030", "1200", "1330"].map((time) => `19970902T${time}00`),
    true,
  ],
  ...[
    "FREQ=DAILY;BYHOUR=9,10,11,12,13,14,15,16;BYMINUTE=0,20,40",
    "FREQ=MINUTELY;INTERVAL=20;BYHOUR=9,10,11,12,13,14,15,16",
  ].map((rule) => [
    "every 20 minutes from 9:00 AM to 4:40 PM every day",
    "19970902T090000",
    rule,
    ["19970902", "19970903"].flatMap((day) =>
      ["09", "10", "11", "12", "13", "14", "15", "16"].flatMap((hour) =>
        ["00", "20", "40"].map((min) => `${day}T${hour}${min}00`),
      ),
    ),
  ]),
  [
    "WKST makes a difference: Monday",
    "19970805T090000",
    "FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=MO",
    dates("1997", "0805 0810 0819 0824"),
    true,
  ],
  [
    "WKST makes a difference: Sunday",
    "19970805T090000",
    "FREQ=WEEKLY;INTERVAL=2;COUNT=4;BYDAY=TU,SU;WKST=SU",
    dates("1997", "0805 0817 0819 0831"),
    true,
  ],
  [
    "an invalid date (February 30) is ignored",
    "20070115T090000",
    "FREQ=MONTHLY;BYMONTHDAY=15,30;COUNT=5",
    dates("2007", "0115 0130 0215 0315 0330"),
    true,
  ],
];

/** The module never hands out a date before today, so "today" has to be before the examples. */
function travelTo(t, date) {
  t.mock.timers.enable({ apis: ["Date"], now: new Date(date) });
}

for (const [description, start, rule, expected, ends = false] of EXAMPLES) {
  test(`RFC 5545 3.8.5.3: ${description} (${rule})`, async (t) => {
    travelTo(t, "1996-01-01T12:00:00Z");
    const lines = [`DTSTART${ZONE}:${start}`, `DUE${ZONE}:${start}`, `RRULE:${rule}`];
    const { done, ended } = await complete(lines, ends ? expected.length + 1 : expected.length);
    assert.deepEqual(done, expected);
    assert.equal(ended, ends);
  });
}

test("RFC 5545 3.8.5.3: every Friday the 13th, DTSTART itself excluded", async (t) => {
  travelTo(t, "1996-01-01T12:00:00Z");
  const { done } = await complete(
    [`DTSTART${ZONE}:19970902T090000`, `EXDATE${ZONE}:19970902T090000`, "RRULE:FREQ=MONTHLY;BYDAY=FR;BYMONTHDAY=13"],
    5,
  );
  assert.deepEqual(done, [...dates("1998", "0213 0313 1113"), ...dates("1999", "0813"), ...dates("2000", "1013")]);
});

test("RFC 5545 3.3.10: UNTIL is in UTC for a series with a time zone, and inclusive", async (t) => {
  travelTo(t, "1996-01-01T12:00:00Z");
  for (const [zone, until] of [
    ["Europe/Berlin", "19970904T070000Z"],
    ["America/New_York", "19970904T130000Z"],
    ["Asia/Tokyo", "19970904T000000Z"],
  ]) {
    const { done } = await complete([`DTSTART;TZID=${zone}:19970902T090000`, `RRULE:FREQ=DAILY;UNTIL=${until}`], 5);
    assert.deepEqual(done, dates("1997", "0902 0903 0904"), zone);
  }
});

test("RFC 5545 3.3.10: a time that does not exist or exists twice (DST) keeps the local time", async (t) => {
  travelTo(t, "1996-01-01T12:00:00Z");
  const { done } = await complete(["DTSTART;TZID=Europe/Berlin:19970329T023000", "RRULE:FREQ=DAILY;COUNT=3"], 5);
  assert.deepEqual(done, dates("1997", "0329 0330 0331", "T023000"));
});

test("RFC 5545 3.8.5: the set is DTSTART, RRULE and RDATE without EXDATE, duplicates once", async (t) => {
  travelTo(t, "1996-01-01T12:00:00Z");
  const { done, ended } = await complete(
    [
      "DTSTART;VALUE=DATE:19970902",
      "RRULE:FREQ=WEEKLY;COUNT=4",
      "RDATE;VALUE=DATE:19970905,19970909,19970912,19971001",
      "EXDATE;VALUE=DATE:19970912,19970916",
    ],
    10,
  );
  assert.deepEqual(done, dates("1997", "0902 0905 0909 0923 1001", ""));
  assert.ok(ended);
});

test("RFC 5545 3.8.2.4: a floating time stays floating", async (t) => {
  travelTo(t, "1996-01-01T12:00:00Z");
  const { done } = await complete(["DTSTART:19970902T090000", "RRULE:FREQ=DAILY;UNTIL=19970904T090000"], 5);
  assert.deepEqual(done, dates("1997", "0902 0903 0904"));
});

test("RFC 5545 3.8.5.3: an occurrence may start on the day the one before is due", async (t) => {
  travelTo(t, "1996-01-01T12:00:00Z");
  const { done } = await complete(
    ["DTSTART;VALUE=DATE:19970902", "DUE;VALUE=DATE:19970909", "RRULE:FREQ=WEEKLY;COUNT=3"],
    5,
  );
  assert.deepEqual(done, dates("1997", "0902 0909 0916", ""));
});
