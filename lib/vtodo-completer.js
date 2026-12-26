const { RRuleTemporal } = require("rrule-temporal");
const webDavHelper = require("./webDavHelper");
const { parseIcsDate, formatIcsDate, utcToZoneTimeBase } = require("./date-utils");
const { log } = require("./logger");

// Periods (days, weeks, ...) searched for an occurrence. The library's default of 10,000 is
// enough to find the next date, but not to count through a long COUNT rule.
const MAX_RULE_ITERATIONS = 100_000;

/**
 * Class representing a VTodoCompleter.
 */
class VTodoCompleter {
  /**
   * Create a VTodoCompleter. Reads and writes go through lib/webDavHelper,
   * which keeps its own logged-in client per account.
   * @param {Object} [options] - Optional overrides.
   * @param {Object} [options.logger] - Logger with debug/info/warn/error.
   * @param {Function} [options.getFileContents] - Reader, injectable for tests.
   * @param {Function} [options.putFileContents] - Writer, injectable for tests.
   * @param {AbortSignal} [options.signal] - Once aborted (the toggle timed out),
   *   no further write starts; a write already sent cannot be taken back.
   */
  constructor(options = {}) {
    this.logger = options.logger || log;
    this.getFileContents = options.getFileContents || webDavHelper.getFileContents;
    this.putFileContents = options.putFileContents || webDavHelper.putFileContents;
    this.signal = options.signal || null;
  }

  /**
   * Complete a VTODO item.
   * @param {Object} config - The module configuration.
   * @param {string} filename - The filename (object URL) of the VTODO item.
   * @param {Date} [completedDate=new Date()] - The completion date.
   * @returns {Object} - The original filename and, for a recurring task, the
   *   filename of the newly written completed occurrence.
   */
  async completeVTodo(config, filename, completedDate = new Date()) {
    this.logger.info("Completing VTODO", { filename });

    const icsContent = await this.getFileContents(config, filename);
    const { task, overrides } = this.splitOccurrences(this.parseICS(icsContent.data));
    // Writing back with the ETag that was read makes the server refuse the write (412) if the task
    // changed in between, e.g. edited in another app, instead of silently overwriting that change.
    const etag = icsContent.etag;

    if (this.isRecurring(task)) {
      this.logger.debug("VTODO is recurring");
      const newFilename = await this.handleRecurrence(config, task, overrides, filename, completedDate, etag);
      return { original: filename, new: newFilename };
    }
    this.logger.debug("VTODO is not recurring");
    await this.updateNonRecurring(config, task, overrides, filename, completedDate, etag);
    return { original: filename };
  }

  /**
   * Reopen a completed VTODO item.
   *
   * The counterpart to completeVTodo: the long press in the frontend toggles
   * in both directions, so "unchecked" has to be able to undo a completion.
   * For an occurrence that completeVTodo split off from a recurring series
   * this reopens that single occurrence - the series itself has already moved
   * on and is a separate object.
   * @param {Object} config - The module configuration.
   * @param {string} filename - The filename (object URL) of the VTODO item.
   * @returns {Object} - An object containing the original filename.
   */
  async uncompleteVTodo(config, filename) {
    this.logger.info("Reopening VTODO", { filename });

    const icsContent = await this.getFileContents(config, filename);
    const { task, overrides } = this.splitOccurrences(this.parseICS(icsContent.data));

    this.setProperty(task, "VTODO", "STATUS", "NEEDS-ACTION");
    this.delProperty(task, "VTODO", "COMPLETED");
    this.delProperty(task, "VTODO", "PERCENT-COMPLETE");
    this.stampModified(task);

    await this.write(config, filename, this.generateICS(this.joinOccurrences(task, overrides)), {
      etag: icsContent.etag,
    });
    return { original: filename };
  }

  /**
   * Separate the task from occurrences that were changed on their own. Those are further VTODOs
   * in the same object, with a RECURRENCE-ID instead of the RRULE and in any order. The property
   * helpers address a VTODO by its component name only, so each one is edited on its own.
   * @param {Array} parsed - The parsed ICS data.
   * @returns {{task: Array, overrides: Array<Array>}} - The object with the task as its only
   *   VTODO, and the lines of every changed occurrence.
   */
  splitOccurrences(parsed) {
    const blocks = [];
    let block = null;
    for (const item of parsed) {
      if (item.key === "BEGIN" && item.value === "VTODO") {
        block = [];
        blocks.push(block);
      }
      block?.push(item);
      if (item.key === "END" && item.value === "VTODO") {
        block = null;
      }
    }

    const main = blocks.find((lines) => !this.getElementLine(lines, "VTODO", "RECURRENCE-ID")) ?? blocks[0];
    const overrides = blocks.filter((lines) => lines !== main);
    const detached = new Set(overrides.flat());
    return { task: parsed.filter((item) => !detached.has(item)), overrides };
  }

  /**
   * The counterpart to splitOccurrences().
   * @param {Array} task - The object with the task.
   * @param {Array<Array>} overrides - The changed occurrences to put back.
   * @returns {Array} - Parsed ICS data for the whole object.
   */
  joinOccurrences(task, overrides) {
    const end = task.findIndex((item) => item.key === "END" && item.value === "VTODO") + 1;
    return [...task.slice(0, end), ...overrides.flat(), ...task.slice(end)];
  }

  /**
   * Check if the VTODO item is recurring.
   * @param {Array} parsed - The parsed ICS data.
   * @returns {boolean} - True if the VTODO item is recurring, false otherwise.
   */
  isRecurring(parsed) {
    return parsed.some((i) => i.key === "RRULE" && i.component === "VTODO");
  }

  /**
   * Complete a VTODO item in place.
   * @param {Object} config - The module configuration.
   * @param {Array} task - The parsed ICS data without changed occurrences.
   * @param {Array<Array>} overrides - The changed occurrences, written back with it.
   * @param {string} filename - The filename of the VTODO item.
   * @param {Date} completedDate - The completion date.
   * @param {string} [etag] - ETag of the object as read; the write fails if it changed since.
   * @returns {string} - The filename that was written.
   */
  async updateNonRecurring(config, task, overrides, filename, completedDate, etag) {
    this.logger.debug("Updating non-recurring VTODO item");

    this.markCompleted(task, completedDate);

    await this.write(config, filename, this.generateICS(this.joinOccurrences(task, overrides)), { etag });
    return filename;
  }

  /**
   * Handle recurrence for a VTODO item.
   *
   * Completing one occurrence of a series means two writes: a standalone
   * record of the occurrence that was just finished, and the series itself
   * moved on to its next due date.
   * @param {Object} config - The module configuration.
   * @param {Array} parsed - The parsed ICS data without changed occurrences.
   * @param {Array<Array>} overrides - The changed occurrences of the series.
   * @param {string} filename - The filename of the VTODO item.
   * @param {Date} completedDate - The completion date.
   * @param {string} [etag] - ETag of the series as read; moving it fails if it changed since.
   * @returns {string|null} - The filename of the completed occurrence, or null
   *   if the series ended with this occurrence.
   */
  async handleRecurrence(config, parsed, overrides, filename, completedDate, etag) {
    this.logger.debug("Handling recurrence for VTODO item");

    const nextDate = this.findNextOccurrence(parsed, overrides);
    // The occurrence being completed may itself have been changed on its own.
    const start =
      this.getElementValue(parsed, "VTODO", "DTSTART", true) || this.getElementValue(parsed, "VTODO", "DUE", true);
    const current = overrides.find(
      (lines) =>
        start &&
        this.buildDateCheck(parsed, [this.getElementValue(lines, "VTODO", "RECURRENCE-ID")])(parseIcsDate(start)),
    );

    if (!nextDate) {
      /*
       * COUNT or UNTIL is exhausted: this was the last occurrence. Completing
       * it in place ends the series.
       */
      this.logger.info("RRULE has no further occurrence, completing in place");
      if (current) {
        this.markCompleted(current, completedDate);
      }
      await this.updateNonRecurring(config, parsed, overrides, filename, completedDate, etag);
      return null;
    }

    const originalUID = this.getElementValue(parsed, "VTODO", "UID", true);
    const newUID = this.generateUID();
    const newFilename = this.buildOccurrenceFilename(filename, originalUID, newUID);

    /*
     * The completed copy has to carry the dates of the occurrence that was
     * just finished, so it is taken before the series is moved forward.
     */
    const finished = current ? this.replaceTask(parsed, current) : parsed;
    const completedOccurrence = this.buildCompletedOccurrence(finished, completedDate, newUID);

    this.logger.debug("Writing completed occurrence", {
      filename: newFilename,
      nextDue: nextDate.toISOString(),
    });

    /*
     * Write the record of the completed occurrence first. If moving the series
     * forward fails afterwards, the completion is not lost and the next long
     * press simply retries; the other order would leave the occurrence
     * silently rescheduled with no trace that it was ever done.
     */
    await this.write(config, newFilename, this.generateICS(completedOccurrence), { create: true });

    this.updateVTodoItem(parsed, nextDate);
    const remaining = overrides.filter((lines) => lines !== current);
    await this.write(config, filename, this.generateICS(this.joinOccurrences(parsed, remaining)), { etag });

    return newFilename;
  }

  /**
   * Put another VTODO in the place of the task.
   * @param {Array} task - The object with the task as its only VTODO.
   * @param {Array} lines - The VTODO to use instead.
   * @returns {Array} - Parsed ICS data with calendar properties, time zones and that VTODO.
   */
  replaceTask(task, lines) {
    const start = task.findIndex((item) => item.key === "BEGIN" && item.value === "VTODO");
    const end = task.findIndex((item) => item.key === "END" && item.value === "VTODO");
    return [...task.slice(0, start), ...lines, ...task.slice(end + 1)];
  }

  /**
   * Find the next due date of a recurring VTODO item.
   *
   * The next occurrence has to lie after the occurrence that was just
   * completed and after today - a series that fell behind must not hand out a
   * date in the past.
   * @param {Array} parsed - The parsed ICS data without changed occurrences.
   * @param {Array<Array>} overrides - The changed occurrences of the series.
   * @returns {Date|null} - The next occurrence, or null if the rule is exhausted.
   */
  findNextOccurrence(parsed, overrides) {
    const rule = this.buildRule(parsed);
    if (!rule) {
      return null;
    }

    const anchorValue =
      this.getElementValue(parsed, "VTODO", "DUE", true) || this.getElementValue(parsed, "VTODO", "DTSTART", true);
    const currentDue = parseIcsDate(anchorValue);
    // Today's local date at 00:00 in the same time base as parseIcsDate(): wall-clock digits read
    // as UTC. Local midnight as a real instant would, west of UTC, already count today's
    // occurrence as past.
    const now = new Date();
    const todayStart = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    const after = currentDue.getTime() > todayStart.getTime() ? currentDue : todayStart;

    // Out of the series: dates removed from it (EXDATE) and occurrences already finished or
    // cancelled on their own. Both stay in the object when the series moves on, and both still
    // count towards COUNT (RFC 5545).
    const excluded = parsed
      .filter((i) => i.key === "EXDATE" && i.component === "VTODO" && !i.delete)
      .flatMap((i) => i.value.split(","));
    const finished = overrides
      .filter((lines) => /^(COMPLETED|CANCELLED)$/i.test(this.getElementValue(lines, "VTODO", "STATUS")))
      .map((lines) => this.getElementValue(lines, "VTODO", "RECURRENCE-ID"));
    const isSkipped = this.buildDateCheck(parsed, [...excluded, ...finished]);

    let next = this.nextOccurrence(rule, after);
    while (next && isSkipped(next)) {
      next = this.nextOccurrence(rule, next);
    }

    this.logger.debug("Next occurrence resolved", {
      rrule: this.getElementLine(parsed, "VTODO", "RRULE"),
      currentDue: currentDue.toISOString(),
      next: next ? next.toISOString() : null,
    });

    return next;
  }

  /**
   * The first occurrence of a rule after a date.
   * @param {RRuleTemporal} rule - The rule.
   * @param {Date} after - Only later occurrences count.
   * @returns {Date|null} - The occurrence, or null once COUNT/UNTIL is reached.
   */
  nextOccurrence(rule, after) {
    try {
      const next = rule.next(after, false);
      return next ? new Date(next.epochMilliseconds) : null;
    } catch (error) {
      // A rule that never matches again (February 30) does not return null, it runs into the
      // limit. Anything else is a real failure and must not end the series.
      if (/^Maximum iterations /.test(error.message)) {
        return null;
      }
      throw error;
    }
  }

  /**
   * Build a check for dates that name occurrences of a series (EXDATE, RECURRENCE-ID).
   * @param {Array} parsed - The parsed ICS data of the series.
   * @param {Array<string>} values - ICS dates; one without a time names the whole day.
   * @returns {function(Date): boolean} - Whether an occurrence is among them.
   */
  buildDateCheck(parsed, values) {
    const property = (key) => parsed.find((i) => i.key === key && i.component === "VTODO" && !i.delete);
    const zone = /(?:^|;)TZID="?([^";]+)/i.exec((property("DTSTART") || property("DUE"))?.params)?.[1];
    const times = new Set();
    const days = new Set();

    for (const value of values.map((v) => (v ?? "").trim())) {
      if (/^\d{8}$/.test(value)) {
        days.add(value);
      } else if (/^\d{8}T\d{6}Z?$/.test(value)) {
        const date = parseIcsDate(value);
        times.add((zone && value.endsWith("Z") ? utcToZoneTimeBase(date, zone) : date).getTime());
      } else {
        this.logger.warn("Ignoring an EXDATE or RECURRENCE-ID value that is no date", { value });
      }
    }

    return (date) => times.has(date.getTime()) || days.has(formatIcsDate(date).slice(0, 8));
  }

  /**
   * Build the standalone record of a finished occurrence.
   * @param {Array} parsed - The parsed ICS data of the series.
   * @param {Date} completedDate - The completion date.
   * @param {string} uid - The UID for the new object.
   * @returns {Array} - Parsed ICS data for the completed occurrence.
   */
  buildCompletedOccurrence(parsed, completedDate, uid) {
    const occurrence = JSON.parse(JSON.stringify(parsed));

    /*
     * A record of one finished occurrence must not recur again, and its alarm
     * has already served its purpose - the series keeps both.
     */
    this.delProperty(occurrence, "VTODO", "RRULE");
    this.delProperty(occurrence, "VTODO", "EXDATE");
    this.delProperty(occurrence, "VTODO", "RECURRENCE-ID");
    this.removeComponent(occurrence, "VALARM");

    this.setProperty(occurrence, "VTODO", "UID", uid);
    this.markCompleted(occurrence, completedDate);

    return occurrence;
  }

  /**
   * Mark a parsed VTODO as completed.
   * @param {Array} parsed - The parsed ICS data.
   * @param {Date} completedDate - The completion date.
   */
  markCompleted(parsed, completedDate) {
    this.setProperty(parsed, "VTODO", "COMPLETED", formatIcsDate(completedDate), "CREATED");
    this.setProperty(parsed, "VTODO", "STATUS", "COMPLETED");
    this.setProperty(parsed, "VTODO", "PERCENT-COMPLETE", "100", "STATUS");
    this.stampModified(parsed);
  }

  /**
   * Refresh DTSTAMP and LAST-MODIFIED.
   * @param {Array} parsed - The parsed ICS data.
   */
  stampModified(parsed) {
    const now = formatIcsDate(new Date());
    this.setProperty(parsed, "VTODO", "DTSTAMP", now);
    this.setProperty(parsed, "VTODO", "LAST-MODIFIED", now);
  }

  /**
   * Derive the object URL for a newly created occurrence.
   * @param {string} filename - The object URL of the series.
   * @param {string|null} originalUID - The UID of the series.
   * @param {string} newUID - The UID of the new object.
   * @returns {string} - The object URL to write the occurrence to.
   */
  buildOccurrenceFilename(filename, originalUID, newUID) {
    if (originalUID && filename.includes(originalUID)) {
      return filename.replace(originalUID, newUID);
    }

    /*
     * Not every server names an object after its UID. Replacing a UID that is
     * not in the URL is a no-op, which would have made the new occurrence
     * overwrite the series; build a sibling URL in the same collection instead.
     */
    const collection = filename.slice(0, filename.lastIndexOf("/") + 1);
    return `${collection}${newUID}.ics`;
  }

  /**
   * Build the recurrence rule for a series from its current DTSTART and rule line.
   * @param {Array} parsed - The parsed ICS data.
   * @returns {RRuleTemporal|null} - The rule, or null if the task does not recur.
   */
  buildRule(parsed) {
    const rruleLine = this.getElementLine(parsed, "VTODO", "RRULE");
    const dtstart = this.getElementValue(parsed, "VTODO", "DTSTART", true);
    const due = this.getElementValue(parsed, "VTODO", "DUE", true);

    if (!rruleLine || !(dtstart || due)) {
      return null;
    }

    const startDate = parseIcsDate(dtstart || due);
    // DTSTART carries wall-clock digits as UTC (see parseIcsDate). A floating UNTIL has to join
    // that time base: the library only accepts UNTIL as a date or in UTC.
    const utcRule = rruleLine.replace(/(UNTIL=\d{8}T\d{6})(?!\d|Z)/i, "$1Z");
    return new RRuleTemporal({
      rruleString: `DTSTART:${formatIcsDate(startDate)}\r\n${utcRule}`,
      maxIterations: MAX_RULE_ITERATIONS,
    });
  }

  /**
   * Write back how many occurrences a COUNT rule has left.
   *
   * COUNT is counted from DTSTART, and DTSTART moves every time the series is
   * advanced. Leaving the number alone therefore hands the rule its full quota
   * back on each completion, so "COUNT=3" would recur forever and
   * handleRecurrence would never reach the in-place close. UNTIL is an
   * absolute date and needs no such bookkeeping.
   * @param {Array} parsed - The parsed ICS data.
   * @param {Date} nextDate - The occurrence the series is being moved to.
   */
  consumeRuleCount(parsed, nextDate) {
    const rule = this.buildRule(parsed);

    if (!rule?.options().count) {
      return;
    }

    // COUNT is finite, so enumerating the rule is bounded by it.
    const remaining = rule.all().filter((date) => date.epochMilliseconds >= nextDate.getTime()).length;
    const value = this.getElementValue(parsed, "VTODO", "RRULE", true);

    if (!value || !remaining) {
      return;
    }

    this.logger.debug("Consuming one occurrence of a COUNT rule", {
      remaining,
    });

    this.setProperty(parsed, "VTODO", "RRULE", value.replace(/COUNT=\d+/i, `COUNT=${remaining}`));
  }

  /**
   * Move a series to its next occurrence and open it again.
   * @param {Array} parsed - The parsed ICS data.
   * @param {Date} nextStart - The next occurrence (the new DTSTART, or DUE without one).
   */
  updateVTodoItem(parsed, nextStart) {
    this.logger.debug("Moving series to next occurrence", {
      due: nextStart.toISOString(),
    });

    // Must run before DTSTART moves - the rule is anchored to the old one.
    this.consumeRuleCount(parsed, nextStart);

    const previousStart = this.getElementValue(parsed, "VTODO", "DTSTART", true);
    const previousDue = this.getElementValue(parsed, "VTODO", "DUE", true);

    /*
     * Occurrences are generated from DTSTART, so that is what nextStart is. A
     * task that ran from 08:00 to 10:00 has to keep that window instead of
     * collapsing to a single instant, so DUE moves by the same distance.
     */
    let newDue = nextStart;
    if (previousStart && previousDue) {
      const span = parseIcsDate(previousDue).getTime() - parseIcsDate(previousStart).getTime();
      newDue = new Date(nextStart.getTime() + span);
    }

    // Only move what the task actually has; adding a DTSTART to a task that
    // never had one would change how it is displayed.
    if (previousStart) {
      this.setProperty(parsed, "VTODO", "DTSTART", formatIcsDate(nextStart));
    }
    if (previousDue || !previousStart) {
      this.setProperty(parsed, "VTODO", "DUE", formatIcsDate(newDue));
    }

    // The series is open again, even if the instance just handled was completed
    // elsewhere before.
    this.setProperty(parsed, "VTODO", "STATUS", "NEEDS-ACTION");
    this.delProperty(parsed, "VTODO", "COMPLETED");
    this.delProperty(parsed, "VTODO", "PERCENT-COMPLETE");
    this.stampModified(parsed);

    this.moveAlarm(parsed, newDue, previousDue || previousStart);
  }

  /**
   * Move an absolute VALARM trigger along with the new due date.
   * @param {Array} parsed - The parsed ICS data.
   * @param {Date} newDue - The new due date.
   * @param {string|null} previousAnchor - The ICS date the alarm was relative to (old DUE, else DTSTART).
   */
  moveAlarm(parsed, newDue, previousAnchor) {
    const trigger = this.getElementValue(parsed, "VALARM", "TRIGGER", true);

    if (!trigger) {
      return;
    }

    /*
     * A relative trigger ("-PT15M") is anchored to DTSTART/DUE and moves on its
     * own. Only an absolute one has to be rewritten - parsing a relative one
     * as a date would throw and abort the whole completion.
     */
    if (!/^\d{8}(T\d{6}Z?)?$/.test(trigger)) {
      this.logger.debug("Leaving relative VALARM trigger untouched", {
        trigger,
      });
      return;
    }

    // Keep the alarm's distance to the due date instead of firing it exactly
    // at the new one.
    let newAlarmDate = newDue;
    if (previousAnchor) {
      const offset = parseIcsDate(trigger).getTime() - parseIcsDate(previousAnchor).getTime();
      newAlarmDate = new Date(newDue.getTime() + offset);
    }

    this.logger.debug("Moving VALARM trigger", {
      from: trigger,
      to: formatIcsDate(newAlarmDate),
    });

    const uid = this.generateUID();
    this.setProperty(parsed, "VALARM", "TRIGGER", formatIcsDate(newAlarmDate));
    this.setProperty(parsed, "VALARM", "UID", uid);
    this.setProperty(parsed, "VALARM", "X-WR-ALARMUID", uid);
    // An acknowledged alarm stays silent; the next occurrence has to ring again.
    this.delProperty(parsed, "VALARM", "ACKNOWLEDGED");
  }

  /**
   * Write one object, unless the operation was aborted in the meantime. A
   * recurring task takes two writes; stopping between them after a timeout
   * keeps a retried toggle from moving the series twice.
   * @returns {Promise<Object>} The writer's result.
   */
  write(config, filename, data, options) {
    this.signal?.throwIfAborted();
    return this.putFileContents(config, filename, data, options);
  }

  /**
   * Parse ICS content.
   * @param {string} icsContent - The ICS content.
   * @returns {Array} - An array containing the parsed lines.
   */
  parseICS(icsContent) {
    const componentStack = [];

    // Strip the CR of CRLF here; generateICS joins with CRLF again, so keeping
    // it would double up and leak into every parsed value.
    const rawLines = icsContent.split("\n").map((line) => line.replace(/\r$/, ""));

    /*
     * RFC 5545 folds long content lines: a line starting with a space or tab
     * continues the previous one. Parse the unfolded line, but keep the raw
     * lines as `original`, so an untouched property is written back exactly as
     * it was read.
     */
    const logicalLines = [];
    for (const raw of rawLines) {
      const previous = logicalLines[logicalLines.length - 1];
      if (previous && /^[ \t]/.test(raw)) {
        previous.raw.push(raw);
        previous.line += raw.slice(1);
      } else {
        logicalLines.push({ raw: [raw], line: raw });
      }
    }

    return logicalLines.map(({ raw, line }) => {
      const [keyPart, ...valueParts] = line.split(":");
      const value = valueParts.join(":");
      const [key, ...params] = keyPart.split(";");
      // BEGIN opens the component it names, END closes it (and belongs to the parent).
      if (key === "BEGIN") {
        componentStack.push(value);
      } else if (key === "END") {
        componentStack.pop();
      }
      return {
        original: raw.join("\r\n"),
        line,
        key,
        params: params.join(";"),
        value,
        component: componentStack[componentStack.length - 1],
        modified: false,
      };
    });
  }

  /**
   * Generate a unique identifier (UID) for ICS entries.
   * @returns {string} RFC4122 version 4 compliant UUID in uppercase
   */
  generateUID() {
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16).toUpperCase();
    });
  }

  /**
   * The full line of a property as read, e.g. "RRULE:FREQ=DAILY".
   * @param {Array} parsed - The parsed ICS data.
   * @param {string} component - The component name (e.g., 'VTODO').
   * @param {string} key - The property name.
   * @returns {string|null} - The line, or null if the property is missing or deleted.
   */
  getElementLine(parsed, component, key) {
    return parsed.find((i) => i.key === key && i.component === component && !i.delete)?.line || null;
  }

  /**
   * The value of a property.
   * @param {Array} parsed - The parsed ICS data.
   * @param {string} component - The component name (e.g., 'VTODO').
   * @param {string} key - The property name.
   * @param {boolean} [original] - The value as read, ignoring a setProperty() in this run.
   * @returns {string|null} - The value, or null if the property is missing or deleted.
   */
  getElementValue(parsed, component, key, original = false) {
    const element = parsed.find((i) => i.key === key && i.component === component && !i.delete);
    if (!element) {
      return null;
    }
    if (original && !element.add) {
      return element.line.split(":")[1] || null;
    }
    return element.value || null;
  }

  /**
   * Set a property in the parsed ICS data.
   * @param {Array} parsed - The parsed ICS data.
   * @param {string} component - The component name (e.g., 'VTODO').
   * @param {string} key - The property name.
   * @param {string} value - The property value.
   * @param {string} [addBefore='END'] - The key before which the new property should be added if it doesn't exist.
   */
  setProperty(parsed, component, key, value, addBefore = "END") {
    const existing = parsed.find((i) => i.key === key && i.component === component);

    if (existing) {
      existing.value = value;
      existing.modified = true;
      // A property that was deleted earlier in the same run is being set again.
      existing.delete = false;
      this.logger.debug(`set property: ${key}`, { component, value });
    } else {
      this.addProperty(parsed, component, key, value, "", addBefore);
    }
  }

  /**
   * Add a new property to the parsed ICS data.
   * @param {Array} parsed - The parsed ICS data.
   * @param {string} component - The component name (e.g., 'VTODO').
   * @param {string} key - The property name (e.g., 'COMPLETED').
   * @param {string} value - The property value.
   * @param {string} [params=''] - The parameters (e.g., 'VALUE=DATE').
   * @param {string} [addBefore='END'] - The key before which the new property should be added.
   */
  addProperty(parsed, component, key, value, params = "", addBefore = "END") {
    const newItem = {
      original: "",
      key,
      params,
      value,
      component,
      modified: true,
      add: true,
    };

    /*
     * An END line belongs to the enclosing component, so it is matched by its
     * value. Anchoring on the component's own END keeps a VALARM property
     * inside the VALARM; anchoring on END:VTODO would add, for example, a
     * second UID to the task itself.
     */
    let endIndex = parsed.findIndex((i) => addBefore !== "END" && i.key === addBefore && i.component === component);
    if (endIndex === -1) {
      // The property to insert before is optional and may be missing.
      endIndex = parsed.findIndex((i) => i.key === "END" && i.value === component);
    }

    this.logger.debug(`add property: ${key}`, {
      component,
      value,
      position: endIndex,
    });

    if (endIndex !== -1) {
      // Insert the new item before the closing element
      parsed.splice(endIndex, 0, newItem);
    } else {
      // If the anchor is not found, push the new item to the end
      parsed.push(newItem);
    }
  }

  /**
   * Delete a property from the parsed ICS data.
   * @param {Array} parsed - The parsed ICS data.
   * @param {string} component - The component name (e.g., 'VTODO').
   * @param {string} key - The property name to delete.
   */
  delProperty(parsed, component, key) {
    for (const entry of parsed.filter((i) => i.key === key && i.component === component)) {
      entry.delete = true;
      this.logger.debug(`del property: ${key}`, { component });
    }
  }

  /**
   * Remove a whole sub-component (e.g. VALARM) from the parsed ICS data.
   * @param {Array} parsed - The parsed ICS data.
   * @param {string} component - The component name to remove.
   */
  removeComponent(parsed, component) {
    for (const item of parsed) {
      // BEGIN and the body carry the component itself, END belongs to the parent.
      if (item.component === component || (item.key === "END" && item.value === component)) {
        item.delete = true;
      }
    }
  }

  /**
   * Generate ICS content from the parsed ICS data.
   * @param {Array} parsed - The parsed ICS data.
   * @returns {string} - The generated ICS content.
   */
  generateICS(parsed) {
    const newLines = parsed
      .filter((item) => !item.delete) // Filter out deleted lines
      .map((item) => {
        if (item.modified) {
          return this.buildLine(item);
        }
        return item.original; // Keep the original line
      });

    return newLines.join("\r\n");
  }

  /**
   * Build a line for the ICS content.
   * @param {Object} item - The item to build the line from.
   * @returns {string} - The built line.
   */
  buildLine(item) {
    const params = item.params ? `;${item.params}` : "";
    const dateTimeFields = ["DTSTART", "DUE", "DTEND", "CREATED", "LAST-MODIFIED"];

    if (dateTimeFields.includes(item.key)) {
      // An all-day property keeps its shorter date-only form.
      const original = (item.line ?? item.original).split(":")[1];
      if (original && item.value.length > original.length) {
        item.value = item.value.slice(0, original.length);
      }
    }

    if (item.params === "VALUE=DATE") {
      item.value = item.value.split("T")[0];
    }

    return `${item.key}${params}:${item.value}`;
  }
}

module.exports = VTodoCompleter;
