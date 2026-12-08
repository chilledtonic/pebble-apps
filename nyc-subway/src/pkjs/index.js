var REDRAW_MS = 30 * 1000;
var MAX_TIMES = 3;

var MAX_ALERTS_PER_STATION = 3;
var MAX_ROWS_BYTES = 900; // of the watch's 1 KB inbox
var MAX_STOPS_BYTES = 900;
var MAX_ALERT_TEXT_BYTES = 390; // the watch keeps 400

var latest = null;
var latestAlerts = null;
var status = null; // an error to show instead of trains; until then the watch says it's loading
// Rows are resent every redraw; alerts only when they change, being much bigger.
var queues = { stops: [], rows: [], alerts: [] };
var sentAlerts = '';
var sending = false;

/** What to do with trains sooner than the walk: show, bracket or hide. The plugin owns the settings. */
function setting(name, fallback) {
  try {
    var value = JSON.parse(localStorage.getItem('settings'))[name];
    return value === undefined ? fallback : value;
  } catch (e) {
    return fallback;
  }
}

function missedTrains() {
  return setting('missedTrains', 'bracket');
}

function text(property, shape) {
  return property && property[shape] ? property[shape].text : '';
}

/** The next MAX_TIMES departures at least minMins away, in whole minutes from now. */
function minutes(times, minMins) {
  var now = Date.now() / 1000;
  return times.map(function (t) { return t >= now - 30 ? Math.max(0, Math.floor((t - now) / 60)) : -1; })
    .filter(function (mins) { return mins >= minMins; })
    .slice(0, MAX_TIMES);
}

function messages() {
  var rows = [];
  var mode = missedTrains();
  (latest ? latest.instances : []).forEach(function (instance) {
    var p = instance.properties;
    var series = p.departures && p.departures.series;
    var walk = p.walk_time.numericValue.value;
    var mins = minutes(series ? series.timestamp.values : [], mode === 'hide' ? walk : 0);
    if (!mins.length) return;
    rows.push({
      STATION: text(p.station, 'longText'),
      ALSO: text(p.other_names, 'longText'),
      DETAIL: walk ? text(p.walk_time, 'shortText') + ' walk · ' + text(p.distance, 'shortText') : 'In the station',
      WALK: mode === 'bracket' ? walk : 0,
      ROUTE: text(p.route, 'shortText'),
      DIR: text(p.direction, 'longText'),
      MINS: mins,
    });
  });
  var stations = [];
  rows.forEach(function (row) {
    if (stations.indexOf(row.STATION) < 0) stations.push(row.STATION);
  });
  rows.sort(function (a, b) {
    return stations.indexOf(a.STATION) - stations.indexOf(b.STATION) || a.MINS[0] - b.MINS[0];
  });
  if (!rows.length) {
    if (!latest && !status) return [];
    return [{ TOTAL: 0, STATUS: latest ? 'No trains coming soon' : status, LOCATING: 0 }];
  }
  // As many rows per message as fit: a line each, fields separated by tabs.
  var batches = [];
  rows.forEach(function (row, i) {
    var line = [row.STATION, row.ALSO, row.DETAIL, row.WALK, row.ROUTE, row.DIR, row.MINS.join(',')].join('\t') + '\n';
    var last = batches[batches.length - 1];
    if (last && utf8Length(last.ROWS + line) <= MAX_ROWS_BYTES) {
      last.ROWS += line;
    } else {
      batches.push({ INDEX: i, TOTAL: rows.length, ROWS: line });
    }
  });
  // The watchapp's text size.
  batches[batches.length - 1].TEXT_SIZE = ['watch', 'small', 'large'].indexOf(setting('textSize', 'watch'));
  // How old the times are.
  var updated = latest.instances[0].properties.updated;
  if (updated) batches[batches.length - 1].AGE = Math.max(0, Math.round(Date.now() / 1000 - updated.timestamp.value));
  var located = latest.instances[0].properties.located;
  var locating = latest.instances[0].properties.locating;
  batches[batches.length - 1].LOCATING = locating && locating.boolean.value ? 1 : 0;
  if (located) batches[batches.length - 1].LOC_AGE = Math.max(0, Math.round(Date.now() / 1000 - located.timestamp.value));
  return batches;
}

function clock(seconds) {
  return new Date(seconds * 1000).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** When an alert applies, e.g. "Until 5:00 AM" or "From 10:45 PM to 5:00 AM". */
function when(p) {
  var start = p.start ? p.start.timestamp.value : 0;
  var end = p.end ? p.end.timestamp.value : 0;
  if (start > Date.now() / 1000) return 'From ' + clock(start) + (end ? ' to ' + clock(end) : '');
  return end ? 'Until ' + clock(end) : 'Since ' + clock(start);
}

function utf8Length(s) {
  return unescape(encodeURIComponent(s)).length;
}

function fit(s) {
  if (utf8Length(s) <= MAX_ALERT_TEXT_BYTES) return s;
  while (utf8Length(s + '…') > MAX_ALERT_TEXT_BYTES) s = s.slice(0, -1);
  return s + '…';
}

function alertMessages() {
  var perStation = {};
  var alerts = (latestAlerts ? latestAlerts.instances : []).filter(function (instance) {
    var station = text(instance.properties.station, 'longText');
    perStation[station] = (perStation[station] || 0) + 1;
    return perStation[station] <= MAX_ALERTS_PER_STATION;
  });
  if (!alerts.length) return [{ A_TOTAL: 0 }];
  return alerts.map(function (instance, i) {
    var p = instance.properties;
    return {
      A_INDEX: i,
      A_TOTAL: alerts.length,
      A_STATION: text(p.station, 'longText'),
      A_ROUTES: text(p.routes, 'shortText'),
      A_TITLE: text(p.title, 'longText'),
      A_TEXT: fit(when(p) + '. ' + text(p.text, 'longText')),
      // 0: unplanned, 1: planned work in effect, 2: starts later.
      A_KIND: p.start && p.start.timestamp.value > Date.now() / 1000 ? 2 : p.planned.boolean.value ? 1 : 0,
    };
  });
}

/**
 * The stops after the station of the next train on a row (`key` is "station\troute\tdirection"):
 * its minutes there on the first line, then a line per stop, "name\tminutes".
 */
function stopsMessage(key) {
  var now = Date.now() / 1000;
  var instance = (latest ? latest.instances : []).filter(function (instance) {
    var p = instance.properties;
    return [text(p.station, 'longText'), text(p.route, 'shortText'), text(p.direction, 'longText')].join('\t') === key;
  })[0];
  var list = '';
  if (instance) {
    var p = instance.properties;
    var mins = function (t) { return Math.max(0, Math.floor((t - now) / 60)); };
    list = mins(p.next_departure.timestamp.value) + '\n';
    var series = p.next_stops ? p.next_stops.series : null;
    (series ? series.timestamp.values : []).forEach(function (t, i) {
      var line = series.shortText.values[i] + '\t' + mins(t) + '\n';
      if (utf8Length(list + line) <= MAX_STOPS_BYTES) list += line;
    });
  }
  return { STOPS: key, STOP_LIST: list };
}

function sendNext() {
  var queue = queues.stops.length ? queues.stops : queues.rows.length ? queues.rows : queues.alerts;
  if (sending || !queue.length) return;
  sending = true;
  Pebble.sendAppMessage(queue.shift(), function () {
    sending = false;
    sendNext();
  }, function (e) {
    console.log('sendAppMessage failed: ' + JSON.stringify(e));
    sending = false;
    sendNext();
  });
}

function redraw() {
  queues.rows = messages();
  sendNext();
}

function redrawAlerts() {
  var messages = alertMessages();
  var json = JSON.stringify(messages);
  if (json === sentAlerts) return;
  sentAlerts = json;
  queues.alerts = messages;
  sendNext();
}

Pebble.addEventListener('ready', function () {
  Pebble.subscribeToSource({
    category: 'transit',
    item: 'departures',
    plugin: '0b870445-e919-4dad-bcd0-a41d7cbdd614',
    onData: function (envelope) {
      latest = envelope;
      redraw();
    },
    onError: function (err) {
      console.log('subscription error: ' + JSON.stringify(err));
      status = err.code === 'PERMISSION_DENIED' ? 'Allow location in the phone app' : 'Can\'t get trains';
      if (!latest) redraw();
    },
  });
  Pebble.subscribeToSource({
    category: 'transit',
    item: 'alert',
    plugin: '0b870445-e919-4dad-bcd0-a41d7cbdd614',
    onData: function (envelope) {
      latestAlerts = envelope;
      redrawAlerts();
    },
    onError: function (err) {
      console.log('alerts subscription error: ' + JSON.stringify(err));
    },
  });
  redraw();
  setInterval(redraw, REDRAW_MS);
});

Pebble.addEventListener('appmessage', function (e) {
  if (e.payload.STOPS === undefined) return;
  queues.stops = [stopsMessage(e.payload.STOPS)];
  sendNext();
});
