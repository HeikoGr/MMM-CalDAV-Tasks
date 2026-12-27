const test = require("node:test");
const assert = require("node:assert/strict");

const { installFakeDocument } = require("./helpers/fake-dom");
const TaskRenderer = require("../lib/task-renderer");
const { bindLongPress } = require("../lib/long-press");

const config = {
  colorize: false,
  displayStartDate: true,
  displayDueDate: true,
  highlightStartedTasks: true,
  highlightOverdueTasks: true,
  hideDateSectionOnCompletion: true,
  showCompletionPercent: false,
  headings: [],
  toggleTime: 1000,
  dateFormat: "dddd, D. MMMM HH:mm",
};

/** Stands in for the moment.js that MagicMirror loads; shows what it was asked for. */
function installFakeMoment(t) {
  globalThis.moment = (date) => ({
    locale: (language) => ({ format: (format) => `${date.toISOString()}|${language}|${format}` }),
  });
  t.after(() => {
    delete globalThis.moment;
  });
}

function task(overrides = {}) {
  return {
    uid: "u1",
    filename: "https://dav.example/tasks/u1.ics",
    summary: "Trash",
    status: "NEEDS-ACTION",
    priority: "5",
    priorityUnset: true,
    dueISO: null,
    startISO: null,
    ...overrides,
  };
}

test("renders calendars, counts open tasks without a progress bar", (t) => {
  t.after(installFakeDocument());
  const dom = TaskRenderer.renderModule({
    toDoList: [
      {
        summary: "Home",
        calendarColor: "#f00",
        tasks: [task(), task({ uid: "u2", summary: "Dishes", status: "COMPLETED" })],
      },
    ],
    error: null,
    config,
    identifier: "module_1",
    now: new Date("2026-09-23T12:00:00Z"),
  });

  assert.equal(dom.dataset.identifier, "module_1");
  const [calendar] = dom.byClass("MMM-CalDAV-Tasks-Calendar-wrapper");
  assert.equal(calendar.style["--calendar-color"], "#f00");
  assert.equal(dom.byClass("MMM-CalDAV-Tasks-Count")[0].textContent, "1");
  assert.equal(dom.byClass("MMM-CalDAV-Tasks-Progress-Bar").length, 0);
  assert.deepEqual(
    dom.byClass("MMM-CalDAV-Tasks-Summary").map((el) => el.textContent),
    ["Trash", "Dishes"],
  );
  assert.equal(dom.byClass("MMM-CalDAV-Tasks-List-Item")[0].dataset.vtodoFilename, task().filename);
});

test("an error is shown above the previous data, loading only without both", (t) => {
  t.after(installFakeDocument());
  const withData = TaskRenderer.renderModule({
    toDoList: [{ summary: "Home", tasks: [] }],
    error: { title: "Update failed", lines: ["503"], hint: "Showing previous data" },
    config,
  });
  assert.equal(withData.children[0].className, "MMM-CalDAV-Tasks-error");
  assert.equal(withData.byClass("MMM-CalDAV-Tasks-Empty")[0].textContent, "All done");

  const empty = TaskRenderer.renderModule({ toDoList: null, error: null, config });
  assert.equal(empty.textContent, "Loading...");
});

test("an overdue task gets its badge, a completed one hides its dates", (t) => {
  t.after(installFakeDocument());
  const dom = TaskRenderer.renderModule({
    toDoList: [
      {
        summary: "Home",
        tasks: [
          task({ dueISO: "2026-09-20T10:00:00Z" }),
          task({ uid: "u2", status: "COMPLETED", dueISO: "2026-09-20T10:00:00Z" }),
        ],
      },
    ],
    config,
    language: "en",
    now: new Date("2026-09-23T12:00:00Z"),
  });

  const [open, done] = dom.byClass("MMM-CalDAV-Tasks-Date-Section");
  assert.equal(open.byClass("MMM-CalDAV-Tasks-Overdue").length, 1);
  assert.equal(done.style.display, "none");
});

test("dates further out are formatted in the mirror's language, near ones are relative", (t) => {
  installFakeMoment(t);
  const now = new Date("2026-09-23T12:00:00Z");
  const label = (iso, dateOnly = false, overrides = {}) =>
    TaskRenderer.formatDateLabel(new Date(iso), dateOnly, { config, now, language: "de", ...overrides });

  assert.equal(label("2026-12-25T10:00:00.000Z"), "2026-12-25T10:00:00.000Z|de|dddd, D. MMMM HH:mm");
  assert.equal(label("2026-12-25T10:00:00.000Z", true), "2026-12-25T10:00:00.000Z|de|dddd, D. MMMM");
  assert.equal(label("2026-09-25T12:00:00.000Z"), "übermorgen");
  assert.equal(label("2026-09-23T13:00:00.000Z"), "2026-09-23T13:00:00.000Z|de|dddd, D. MMMM HH:mm", "due today");
  assert.equal(label("2026-09-23T12:00:00.000Z", true), "heute", "all day today");
  assert.equal(label("2026-10-03T12:00:00.000Z", false, { config: { ...config, dateFormat: "" } }), "in 10 Tagen");
});

test("without moment.js a date is still shown", () => {
  const now = new Date("2026-09-23T12:00:00Z");
  assert.equal(
    TaskRenderer.formatDateLabel(new Date("2026-10-03T12:00:00Z"), false, { config, now, language: "en" }),
    "in 10 days",
  );
});

test("a long press flips the item and reports the state it now shows", (t) => {
  t.after(installFakeDocument());
  const reported = [];
  const originalSetTimeout = globalThis.setTimeout;
  const pending = [];
  globalThis.setTimeout = (fn) => pending.push(fn);
  t.after(() => {
    globalThis.setTimeout = originalSetTimeout;
  });

  const dom = TaskRenderer.renderModule({
    toDoList: [{ summary: "Home", tasks: [task()] }],
    config,
    bindItem: (item) =>
      bindLongPress(item, {
        toggleTime: 1000,
        hideDateSectionOnCompletion: true,
        onToggle: (event) => reported.push(event),
      }),
  });
  const [item] = dom.byClass("MMM-CalDAV-Tasks-List-Item");

  item.dispatch("mousedown");
  pending.shift()();

  assert.deepEqual(reported, [{ filename: task().filename, status: "checked" }]);
  assert.ok(item.classList.contains("MMM-CalDAV-Tasks-Completed"));
  assert.ok(item.querySelector(".fa").classList.contains("fa-check-square"));
});

test("releasing early cancels the toggle", (t) => {
  t.after(installFakeDocument());
  const reported = [];
  const dom = TaskRenderer.renderModule({
    toDoList: [{ summary: "Home", tasks: [task()] }],
    config,
    bindItem: (item) =>
      bindLongPress(item, {
        toggleTime: 60 * 1000,
        hideDateSectionOnCompletion: true,
        onToggle: (event) => reported.push(event),
      }),
  });
  const [item] = dom.byClass("MMM-CalDAV-Tasks-List-Item");
  item.dispatch("mousedown");
  item.dispatch("mouseup");
  assert.deepEqual(reported, []);
});

test("a task in its grace period shows a countdown and is dropped once it ran out", (t) => {
  t.after(installFakeDocument());
  const now = new Date("2026-09-23T12:00:00Z");
  const done = task({ status: "COMPLETED", hideAt: now.getTime() + 30000 });
  const toDoList = [{ summary: "Home", tasks: [done, task({ uid: "u2" })] }];
  const graced = { ...config, completedTaskGracePeriod: 60 };

  const dom = TaskRenderer.renderModule({ toDoList, config: graced, now });
  const countdown = dom.byClass("MMM-CalDAV-Tasks-Hide-Countdown");
  assert.equal(countdown.length, 1);
  assert.equal(countdown[0].style.animationDuration, "30000ms");
  assert.equal(TaskRenderer.nextHideAt(toDoList, now.getTime()), now.getTime() + 30000);
  // Once the grace period is over the task stays in the data until the next fetch; it must not
  // be scheduled again (that redrew the module every 50 ms).
  assert.equal(TaskRenderer.nextHideAt(toDoList, now.getTime() + 31000), null);

  const later = TaskRenderer.renderModule({ toDoList, config: graced, now: new Date(now.getTime() + 31000) });
  assert.equal(later.byClass("MMM-CalDAV-Tasks-List-Item").length, 1);
});

test("a priority set on the task shows the iOS-style mark", (t) => {
  t.after(installFakeDocument());
  const tasks = [
    task({ uid: "a", priority: "1", priorityUnset: undefined }),
    task({ uid: "b", priority: "5", priorityUnset: undefined }),
    task({ uid: "c", priority: "9", priorityUnset: undefined }),
    task({ uid: "d" }),
  ];
  const dom = TaskRenderer.renderModule({ toDoList: [{ summary: "Home", tasks }], config });
  assert.deepEqual(
    dom.byClass("MMM-CalDAV-Tasks-Priority-Mark").map((el) => el.textContent),
    ["!!!", "!!", "!"],
  );
  assert.equal(dom.byClass("MMM-CalDAV-Tasks-Summary")[3].textContent, "Trash");
});

test("config.headings puts one heading over each calendar's list, before its first task", (t) => {
  t.after(installFakeDocument());
  const dom = TaskRenderer.renderModule({
    toDoList: [
      { summary: "Home", tasks: [task({ children: [task({ uid: "c1" })] }), task({ uid: "u2" })] },
      { summary: "Work", tasks: [task({ uid: "w1" })] },
      { summary: "Shop", tasks: [task({ uid: "s1" })] },
    ],
    error: null,
    config: { ...config, headings: ["Private", "null", "Errands"] },
    now: new Date("2026-09-23T12:00:00Z"),
  });

  const headings = dom.byClass("MMM-CalDAV-Tasks-Heading-Item");
  assert.deepEqual(
    headings.map((item) => [item.children[0].className, item.textContent]),
    [
      ["MMM-CalDAV-Tasks-Heading-0", "Private"],
      ["MMM-CalDAV-Tasks-Heading-2", "Errands"],
    ],
  );
  const [firstList] = dom.byClass("MMM-CalDAV-Tasks-Calendar-wrapper")[0].children.filter((c) => c.tagName === "ul");
  assert.equal(firstList.children[0], headings[0]);
});

test("a notice is shown above the task list, which stays", (t) => {
  t.after(installFakeDocument());
  const dom = TaskRenderer.renderModule({
    toDoList: [{ summary: "Home", tasks: [task()] }],
    error: null,
    notice: { title: "Switch to main", lines: ["See README"] },
    config,
  });

  assert.equal(dom.children[0].className, "MMM-CalDAV-Tasks-error MMM-CalDAV-Tasks-notice", "amber, not red");
  assert.equal(dom.byClass("MMM-CalDAV-Tasks-error-title")[0].textContent, "Switch to main");
  assert.equal(dom.byClass("MMM-CalDAV-Tasks-Summary")[0].textContent, "Trash");
});
