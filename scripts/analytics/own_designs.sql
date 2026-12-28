-- Visitors' own designs that were downloaded, counted by where they were made and how many times each was
-- downloaded. Parameters: @start, @end as YYYYMMDD. Only counts come out: no names, no ids.
-- The design page names its hearts user-<uuid>; Tegn and Mal name theirs heart-<time>-<random>.
WITH downloads AS (
  SELECT (SELECT value.string_value FROM UNNEST(event_params) WHERE key = 'heart_id') AS id
  FROM `thomasdybdahlahle.analytics_516612715.events_*`
  WHERE _TABLE_SUFFIX BETWEEN @start AND @end AND event_name = 'download_heart'
),
designs AS (
  SELECT IF(STARTS_WITH(id, 'user-'), 'designer', 'editor') AS tool, id, COUNT(*) AS times
  FROM downloads
  WHERE REGEXP_CONTAINS(id, r'^(heart-[0-9]{10,}|user-[0-9a-f]{8}-)')
  GROUP BY tool, id
)
SELECT tool, times, COUNT(*) AS designs FROM designs GROUP BY tool, times ORDER BY tool, times;
