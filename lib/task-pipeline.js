/*
 * From raw calendar objects to the task lists the frontend renders: parse,
 * fill empty priorities/sort indexes, sort, nest subtasks, drop hidden tasks.
 * The steps that fill and sort change the parsed tasks in place.
 */
const ical = require("node-ical");
const { transformData, sortList } = require("./transformer");
const { filterVisibleTasks } = require("./task-filter");
const { log } = require("./logger");
const VTodoCompleter = require("./vtodo-completer");

/*
 * What the browser reads of a task (lib/task-renderer.js, lib/long-press.js via the
 * item's dataset). Everything else node-ical parsed - description, attendees,
 * location, organizer, raw dates - stays on the server.
 */
const DISPLAY_FIELDS = [
  "uid",
  "filename",
  "summary",
  "status",
  "priority",
  "priorityUnset",
  "completion",
  "dueISO",
  "dueDateOnly",
  "startISO",
  "startDateOnly",
  "hideAt",
];

// node-ical has returned date properties both as bare Dates and as { val } over
// its 0.27.x line, so unwrap defensively rather than pinning a version.
function toDate(value) {
  const raw = value?.val ?? value;
  if (!raw) {
    return null;
  }
  const date = raw instanceof Date ? raw : new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * A date with a time is one instant everywhere. An all-day date is a calendar day: it goes out
 * without a zone, so a browser in another time zone than the server still reads the same day.
 * @param {Date|null} date - Parsed date; node-ical puts all-day dates at local midnight
 * @param {boolean} dateOnly - Whether it is an all-day date
 * @returns {string|null} ISO string, in local time without a zone for an all-day date
 */
function toISO(date, dateOnly) {
  if (!date || !dateOnly) {
    return date ? date.toISOString() : null;
  }
  const pad = (number, length = 2) => String(number).padStart(length, "0");
  const day = [pad(date.getFullYear(), 4), pad(date.getMonth() + 1), pad(date.getDate())].join("-");
  return `${day}T${[date.getHours(), date.getMinutes(), date.getSeconds()].map((part) => pad(part)).join(":")}`;
}

/**
 * A series is shown as its current occurrence. If occurrences were moved, changed or finished on
 * their own (RECURRENCE-ID) or removed (EXDATE), that is not simply the series as read.
 * vtodo-completer.js decides, so the display shows the very occurrence that a long press completes.
 * @param {Object} series - The task as node-ical parsed it
 * @param {string} icsStr - The object it was read from
 * @returns {Object} The task to show
 */
function currentOccurrence(series, icsStr) {
  if (!series.recurrences && !series.exdate) {
    return series;
  }
  try {
    const icsObj = ical.sync.parseICS(new VTodoCompleter().buildCurrentOccurrence(icsStr));
    const occurrence = Object.values(icsObj).find((element) => element.type === "VTODO");
    return { ...occurrence, rrule: series.rrule, rdate: series.rdate };
  } catch (error) {
    log.warn("Cannot determine the current occurrence, showing the series as read", { error: error.message });
    return series;
  }
}

/**
 * @param {Array<{filename: string, icsStr: string}>} icsStrings - Raw calendar objects
 * @returns {Array} The VTODOs as node-ical parsed them, plus filename and normalized dates
 */
function parseList(icsStrings) {
  const elements = [];

  for (const { filename, icsStr } of icsStrings) {
    const icsObj = ical.sync.parseICS(icsStr);
    Object.values(icsObj).forEach((parsed) => {
      if (parsed.type !== "VTODO") {
        return;
      }

      const element = currentOccurrence(parsed, icsStr);
      element.filename = filename;

      // A task has a DUE, or a DURATION from which node-ical works out the end.
      const dueValue = element.due ?? (element.duration ? element.end : undefined);
      const due = toDate(dueValue);
      const start = toDate(element.start);
      const completed = toDate(element.completed);

      /*
       * Normalize every date to ISO here so the frontend can compare real Date
       * objects. It also formats them, in the language of the mirror.
       */
      element.dueDateOnly = Boolean(element.due ? element.due.dateOnly : due && element.start?.dateOnly);
      element.startDateOnly = Boolean(element.start?.dateOnly);
      element.dueISO = toISO(due, element.dueDateOnly);
      element.startISO = toISO(start, element.startDateOnly);
      element.completedISO = toISO(completed, false);

      elements.push(element);
    });
  }

  return elements;
}

/**
 * Give tasks without a priority the configured one, in place.
 * @param {Array} tasks - Parsed tasks
 * @param {number} fallback - config.mapEmptyPriorityTo
 */
function fillEmptyPriority(tasks, fallback) {
  for (const task of tasks) {
    if (!Object.hasOwn(task, "priority") || task.priority === null || task.priority === "0") {
      // Only sorting and colors use the mapped value; the "!" mark must not.
      task.priorityUnset = true;
      task.priority = fallback.toString();
    }
  }
}

/**
 * Give tasks without a manual order (X-APPLE-SORT-ORDER) the configured index, in place.
 * @param {Array} tasks - Parsed tasks
 * @param {number} fallback - config.mapEmptySortIndexTo
 */
function fillEmptySortIndex(tasks, fallback) {
  for (const task of tasks) {
    if (
      !Object.hasOwn(task, "APPLE-SORT-ORDER") ||
      task["APPLE-SORT-ORDER"] === null ||
      task["APPLE-SORT-ORDER"] === "0"
    ) {
      task["APPLE-SORT-ORDER"] = fallback.toString();
    }
  }
}

/**
 * Parse, fill, sort and nest the tasks of one calendar - everything but the visibility filter.
 * @param {Array} icsStrings - Raw calendar objects of the calendar
 * @param {Object} config - Effective module configuration
 * @returns {{tasks: Array, parsedCount: number}} Top-level tasks (subtasks in `children`) and the
 *   number of parsed tasks
 */
function prepareTasks(icsStrings, config) {
  const tasks = parseList(icsStrings);
  fillEmptyPriority(tasks, config.mapEmptyPriorityTo);
  fillEmptySortIndex(tasks, config.mapEmptySortIndexTo);
  // A manual order (X-APPLE-SORT-ORDER, set by Apple Reminders or the Nextcloud Tasks app)
  // wins: sort is stable, so the second pass makes it the primary key and sortMethod only
  // orders tasks without one (fillEmptySortIndex puts those last).
  sortList(tasks, config.sortMethod);
  sortList(tasks, "apple");
  return { tasks: transformData(tasks), parsedCount: tasks.length };
}

/**
 * @param {Object} task - Parsed, nested and filtered task
 * @returns {Object} Only the fields the frontend renders, children likewise
 */
function toDisplayTask(task) {
  const display = {};
  for (const field of DISPLAY_FIELDS) {
    if (task[field] !== undefined) {
      display[field] = task[field];
    }
  }
  // The renderer only shows a repeat icon; the parsed rule object is not needed.
  if (task.rrule || task.rdate) {
    display.rrule = true;
  }
  if (Array.isArray(task.children)) {
    display.children = task.children.map(toDisplayTask);
  }
  return display;
}

/**
 * @param {Array} calendarData - As returned by webDavHelper.fetchCalendarData
 * @param {Object} config - Effective module configuration
 * @param {Date} [now] - Reference time for the visibility filter
 * @returns {{calendars: Array, taskCount: number}} Calendars with their
 *   visible `tasks` (raw ICS removed, display fields only) and the number of parsed tasks
 */
function buildTaskLists(calendarData, config, now = new Date()) {
  let taskCount = 0;

  const calendars = calendarData.map((calendar) => {
    // The raw ICS is only needed for parsing; the frontend never reads it.
    const { icsStrings, ...rest } = calendar;
    const { tasks, parsedCount } = prepareTasks(icsStrings, config);
    taskCount += parsedCount;
    return { ...rest, tasks: filterVisibleTasks(tasks, config, now).map(toDisplayTask) };
  });

  return { calendars, taskCount };
}

module.exports = { buildTaskLists, parseList, prepareTasks };
