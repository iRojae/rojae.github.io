CREATE TABLE IF NOT EXISTS requests (
 id INTEGER PRIMARY KEY, created TEXT DEFAULT CURRENT_TIMESTAMP,
 day TEXT NOT NULL, start INTEGER NOT NULL, minutes INTEGER NOT NULL,
 kind TEXT NOT NULL, subject TEXT NOT NULL, goal TEXT NOT NULL,
 place TEXT, town TEXT, contact TEXT NOT NULL, email TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','declined'))
);
CREATE INDEX IF NOT EXISTS schedule_idx ON requests(day,status);
CREATE TABLE IF NOT EXISTS blocks (
 day TEXT NOT NULL, start INTEGER NOT NULL, finish INTEGER NOT NULL,
 PRIMARY KEY(day,start), CHECK(start>=0 AND finish>start AND finish<=1440)
);
CREATE TRIGGER IF NOT EXISTS travel_overlap BEFORE UPDATE OF status ON requests
WHEN NEW.status='approved' BEGIN
 SELECT RAISE(ABORT,'Travel conflict') WHERE EXISTS(
 SELECT 1 FROM (
  SELECT start, start+minutes AS finish,
    CASE WHEN place LIKE 'NYC%' THEN 90 WHEN place LIKE 'Long Island%' THEN 30 ELSE 0 END +
    CASE WHEN NEW.place LIKE 'NYC%' THEN 90 WHEN NEW.place LIKE 'Long Island%' THEN 30 ELSE 0 END AS gap
  FROM requests WHERE day=NEW.day AND id<>NEW.id AND status='approved'
  UNION ALL SELECT start,finish,CASE WHEN NEW.place LIKE 'NYC%' THEN 90 WHEN NEW.place LIKE 'Long Island%' THEN 30 ELSE 0 END FROM blocks WHERE day=NEW.day
 ) WHERE start-gap < NEW.start+NEW.minutes AND finish+gap>NEW.start);
END;
CREATE TRIGGER IF NOT EXISTS no_overlap BEFORE UPDATE OF status ON requests
WHEN NEW.status='approved' BEGIN
 SELECT RAISE(ABORT,'Time conflict') WHERE EXISTS(
 SELECT 1 FROM requests WHERE day=NEW.day AND status='approved' AND id<>NEW.id
 AND start < NEW.start+NEW.minutes AND start+minutes>NEW.start
 UNION ALL SELECT 1 FROM blocks WHERE day=NEW.day AND start<NEW.start+NEW.minutes AND finish>NEW.start);
END;

-- Only the live delivery adapter writes status. Never store message bodies or credentials.
CREATE TABLE IF NOT EXISTS mail_status (
 booking_id INTEGER NOT NULL REFERENCES requests(id) ON DELETE CASCADE,
 event TEXT NOT NULL CHECK(event IN ('notification','receipt','approved','declined')),
 outcome TEXT NOT NULL CHECK(outcome IN ('accepted','failed')),
 PRIMARY KEY(booking_id,event)
);

-- Access only from the authenticated review handler. No student notes or tokens.
CREATE TABLE IF NOT EXISTS meet_events (
 booking_id INTEGER PRIMARY KEY REFERENCES requests(id) ON DELETE CASCADE,
 event_id TEXT NOT NULL, join_url TEXT NOT NULL
);
