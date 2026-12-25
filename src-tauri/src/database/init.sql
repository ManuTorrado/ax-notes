CREATE TABLE IF NOT EXISTS pages (
    position INTEGER PRIMARY KEY,
    id TEXT NOT NULL UNIQUE,
    document TEXT NOT NULL CHECK(json_valid(document))
);
CREATE TABLE IF NOT EXISTS plugin_registry (
    id INTEGER PRIMARY KEY CHECK(id=1),
    manifests TEXT NOT NULL CHECK(json_valid(manifests))
);
INSERT OR IGNORE INTO plugin_registry VALUES(1,'[]');
