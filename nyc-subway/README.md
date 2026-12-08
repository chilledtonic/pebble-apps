# NYC Subway

Live departures from the subway stations near you, on the watch and as a plugin source
(`transit/departures`).

The plugin finds the stations with an entrance within 800 m of the phone (or just the nearest one), at most 5, and
reads the MTA GTFS-realtime feeds of every line the timetable ever stops there (nights and weekends
included; unplanned reroutes onto other lines are missed). It lists departures up to 30 minutes
ahead. Walking time is the straight-line distance to the nearest entrance × 1.3 at 80 m/min, plus a
minute to the platform, and none within 150 m of a platform (that's inside the station). Both are settings, as are
the refresh period and bracketing, and the watchapp's text size (the watch's by default, or small or large); distances follow the app's units.

The watchapp shows one station at a time (select its header for the next one), filtered by lines
and directions (ticked on a filters screen; none ticked is all): `F  (1), 16, 25 min / Manhattan`, bracketing trains sooner than the walk
(or showing or hiding them: a setting). Selecting a row opens its line: a row per alert (select one
for the text), then the next train's later stops. The last row says how old the times are. Icons by the station name show when the times aren't the
latest (a clock: saved ones on opening, or none new for 2 minutes) and when the location is old
(a pin: found a minute or more before the times): the app opens with times for the last known location, then redoes them
when the phone finds a new one, and keeps the last location if it can't.

Stations joined by passageways (a complex, like Times Sq-42 St) are one station, with their other
names under its name, or separate stations, named by their lines where names clash (a setting).

Alerts come from the MTA's GTFS-realtime alerts feed (fetched at most every 5 minutes, alongside
the departures): those in effect now, and those starting within 2 hours (a setting), on the lines
and stops of the nearby stations. An alert is about a station if it names one of its stops, or names none and is on one
of its lines; the feed gives no direction, so an alert shows for both. On the watch an affected line
has a "!" on its bullet (a red circle for a live problem, a yellow square for planned work in
effect, an outlined square for anything starting later).

The watch saves the rows on exit and shows them straight away if it reopens within 5 minutes, with
the clock icon until the phone's first update.

The station table in `src/plugin/index.js` comes from the MTA's
[station list](https://data.ny.gov/Transportation/MTA-Subway-Stations/39hk-dx4f),
[entrances](https://data.ny.gov/d/i9wp-a4ja) and
[timetable](https://rrgtfsfeeds.s3.amazonaws.com/gtfs_subway.zip); refresh it with
`python3 scripts/stations.py`.

## Later: following a chosen train

Picking a train and having it count down outside the app (over the watchface, buzzing when it's
time to leave, and moving if the train is delayed) needs APIs that don't exist yet: background
scheduling, so the plugin keeps fetching after the app closes, and live notifications, so the
watch shows a countdown that updates. Build it on those when they're available, rather than on
timeline pins or the app glance, which can't follow a delayed train.
