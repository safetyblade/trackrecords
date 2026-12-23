/*
 * Arcade Scores — timing instruments.
 *
 * A stopwatch and a countdown timer, with no display code in them: the
 * interface in app.js renders what these report. Both instruments are
 * computed from timestamps, never by counting interval ticks — an
 * elapsed time is always "now minus the start stamp, plus what was
 * banked", so a busy or backgrounded tab cannot make them drift. The
 * interface may poll them as often as it likes; polling changes
 * nothing.
 *
 * Both factories accept a clock function (returning milliseconds) so
 * the tests can drive time by hand; in the browser they use Date.now.
 *
 * Environment agnostic like store.js: window.ArcadeTiming in the
 * browser, a module under Node for the tests.
 */
(function (global) {
  "use strict";

  function defaultNow() {
    return Date.now();
  }

  function pickClock(nowFn) {
    return typeof nowFn === "function" ? nowFn : defaultNow;
  }

  /* ---------------------------- stopwatch --------------------------- */
  /*
   * State: banked milliseconds from finished run segments, the start
   * stamp of the current segment (null while stopped), and the total
   * elapsed time at each lap. Start while stopped resumes from the
   * bank; reset returns everything to zero.
   */
  function createStopwatch(nowFn) {
    var now = pickClock(nowFn);
    var banked = 0;
    var startedAt = null;
    var lapTotals = [];

    function elapsed() {
      return banked + (startedAt === null ? 0 : now() - startedAt);
    }

    function isRunning() {
      return startedAt !== null;
    }

    function start() {
      if (startedAt === null) startedAt = now();
    }

    function stop() {
      if (startedAt !== null) {
        banked += now() - startedAt;
        startedAt = null;
      }
      return elapsed();
    }

    function lap() {
      if (startedAt === null) return null;
      var total = elapsed();
      var previous = lapTotals.length ? lapTotals[lapTotals.length - 1] : 0;
      lapTotals.push(total);
      return {
        number: lapTotals.length,
        lapTime: total - previous,
        total: total,
      };
    }

    function laps() {
      return lapTotals.map(function (total, i) {
        var previous = i ? lapTotals[i - 1] : 0;
        return { number: i + 1, lapTime: total - previous, total: total };
      });
    }

    function reset() {
      banked = 0;
      startedAt = null;
      lapTotals = [];
    }

    return {
      snapshot: () => ({ banked, startedAt, lapTotals }),
      restore: (v) => {
        if (v) ({ banked, startedAt, lapTotals } = v);
      },
      start: start,
      resume: start,
      stop: stop,
      lap: lap,
      laps: laps,
      reset: reset,
      elapsed: elapsed,
      isRunning: isRunning,
    };
  }

  /* ---------------------------- countdown --------------------------- */
  /*
   * State: the configured duration, the remaining time banked while
   * paused, the start stamp of the current run segment, and a finish
   * latch. When a running countdown's remaining time reaches zero it
   * latches into the finished state and stays there until it is reset
   * or given a new duration.
   */
  function createCountdown(nowFn) {
    var now = pickClock(nowFn);
    var duration = 0;
    var bank = 0;
    var startedAt = null;
    var finished = false;

    function setDuration(ms) {
      var value = Math.round(Number(ms) || 0);
      duration = value > 0 ? value : 0;
      bank = duration;
      startedAt = null;
      finished = false;
    }

    function remaining() {
      if (startedAt === null) return bank;
      var left = bank - (now() - startedAt);
      if (left <= 0) {
        bank = 0;
        startedAt = null;
        finished = true;
        return 0;
      }
      return left;
    }

    function isRunning() {
      return startedAt !== null;
    }

    function isFinished() {
      remaining(); // querying settles a finish that has already happened
      return finished;
    }

    function status() {
      if (isFinished()) return "finished";
      if (startedAt !== null) return "running";
      if (duration > 0 && bank < duration) return "paused";
      return "idle";
    }

    function start() {
      if (finished || bank <= 0 || startedAt !== null) return;
      startedAt = now();
    }

    function pause() {
      if (startedAt === null) return;
      var left = remaining();
      if (!finished) {
        bank = left;
        startedAt = null;
      }
    }

    function reset() {
      bank = duration;
      startedAt = null;
      finished = false;
    }

    function durationMs() {
      return duration;
    }

    return {
      snapshot: () => ({ duration, bank, startedAt, finished }),
      restore: (v) => {
        if (v) ({ duration, bank, startedAt, finished } = v);
      },
      setDuration: setDuration,
      start: start,
      resume: start,
      pause: pause,
      reset: reset,
      remaining: remaining,
      isRunning: isRunning,
      isFinished: isFinished,
      status: status,
      durationMs: durationMs,
    };
  }

  /* ---------------------------- formatting -------------------------- */
  /*
   * Milliseconds to a stopwatch display: MM:SS.hh, with hours in front
   * once the time reaches an hour (H:MM:SS.hh). Hundredths are floored,
   * never rounded up — a stopwatch must not claim time that has not
   * passed.
   */
  function pad2(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function format(ms) {
    var value = Math.floor(Number(ms) || 0);
    if (value < 0) value = 0;
    var totalSeconds = Math.floor(value / 1000);
    var hundredths = Math.floor((value % 1000) / 10);
    var hours = Math.floor(totalSeconds / 3600);
    var minutes = Math.floor((totalSeconds % 3600) / 60);
    var seconds = totalSeconds % 60;
    var tail = pad2(seconds) + "." + pad2(hundredths);
    if (hours > 0) return hours + ":" + pad2(minutes) + ":" + tail;
    return pad2(minutes) + ":" + tail;
  }

  /*
   * A stopwatch time expressed as a score value in a game's own unit:
   * seconds for a seconds game, minutes for a minutes game, hours for
   * an hours game, and seconds for anything else a game counts down
   * by. Rounded to hundredths of the unit, which is the precision the
   * score form's number entry works at anyway.
   */
  function toScoreValue(ms, scoreUnit) {
    var unit = String(scoreUnit || "").toLowerCase();
    var value;
    if (unit.indexOf("hour") !== -1) value = ms / 3600000;
    else if (unit.indexOf("min") !== -1) value = ms / 60000;
    else value = ms / 1000;
    return Math.round(value * 100) / 100;
  }

  var api = {
    createStopwatch: createStopwatch,
    createCountdown: createCountdown,
    format: format,
    toScoreValue: toScoreValue,
  };

  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  } else {
    global.ArcadeTiming = api;
  }
})(typeof window !== "undefined" ? window : this);
