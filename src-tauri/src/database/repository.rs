use super::schema::{pages, plugin_registry};
use diesel::{connection::SimpleConnection, prelude::*, upsert::excluded};
use std::{
    path::Path,
    sync::{Mutex, MutexGuard},
};

#[derive(Insertable)]
#[diesel(table_name = pages)]
pub(super) struct PageRecord<'a> {
    pub id: &'a str,
    pub document: String,
}

pub(super) struct Repository(Mutex<SqliteConnection>);

impl Repository {
    pub fn open(path: &Path) -> Result<Self, Box<dyn std::error::Error>> {
        let mut conn = SqliteConnection::establish(path.to_str().ok_or("Invalid database path")?)?;
        conn.batch_execute(include_str!("init.sql"))?;
        Ok(Self(Mutex::new(conn)))
    }

    fn connection(&self) -> QueryResult<MutexGuard<'_, SqliteConnection>> {
        self.0
            .lock()
            .map_err(|_| diesel::result::Error::BrokenTransactionManager)
    }

    pub fn documents(&self) -> QueryResult<Vec<String>> {
        pages::table
            .order(pages::position.asc())
            .select(pages::document)
            .load(&mut *self.connection()?)
    }

    pub fn update(&self, records: &[PageRecord<'_>], removed: &[String]) -> QueryResult<()> {
        use diesel::query_dsl::methods::FilterDsl;
        self.connection()?.transaction(|conn| {
            for id in removed {
                diesel::delete(pages::table)
                    .filter(pages::id.eq(id))
                    .execute(conn)?;
            }
            for record in records {
                // Keep the original position when a note is edited.
                diesel::insert_into(pages::table)
                    .values(record)
                    .on_conflict(pages::id)
                    .do_update()
                    .set(pages::document.eq(excluded(pages::document)))
                    .filter(pages::document.ne(excluded(pages::document)))
                    .execute(conn)?;
            }
            Ok(())
        })
    }

    pub fn manifests(&self) -> QueryResult<String> {
        plugin_registry::table
            .find(1)
            .select(plugin_registry::manifests)
            .first(&mut *self.connection()?)
    }

    pub fn save_manifests(&self, json: &str) -> QueryResult<()> {
        diesel::update(plugin_registry::table.find(1))
            .set(plugin_registry::manifests.eq(json))
            .execute(&mut *self.connection()?)?;
        Ok(())
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_existing_sqlite_database() {
        let path = std::env::temp_dir().join(format!("ax-legacy-{}.sqlite", uuid::Uuid::new_v4()));
        {
            let mut conn = SqliteConnection::establish(path.to_str().unwrap()).unwrap();
            conn.batch_execute(
                r#"
                CREATE TABLE pages (position INTEGER PRIMARY KEY, id TEXT NOT NULL UNIQUE,
                    document TEXT NOT NULL CHECK(json_valid(document)));
                CREATE TABLE plugin_registry (id INTEGER PRIMARY KEY CHECK(id=1),
                    manifests TEXT NOT NULL CHECK(json_valid(manifests)));
                INSERT INTO pages VALUES(7,'p','{"id":"p","title":"Old","rows":[]}');
                INSERT INTO plugin_registry VALUES(1,'[{"native":"git","enabled":true}]');
            "#,
            )
            .unwrap();
        }
        {
            let service = crate::database::NotesService::open(&path).unwrap();
            assert!(service.plugin_enabled("git").unwrap());
            let mut pages = service.load().unwrap();
            assert_eq!(pages[0]["title"], "Old");
            pages[0]["fullWidth"] = true.into();
            service.save(&pages).unwrap();
            assert_eq!(service.load().unwrap(), pages);
        }
        std::fs::remove_file(path).unwrap();
    }

    #[test]
    fn failed_insert_rolls_back_deletion() {
        let repo = Repository::open(Path::new(":memory:")).unwrap();
        let record = PageRecord {
            id: "original",
            document: r#"{"id":"original"}"#.into(),
        };
        repo.update(std::slice::from_ref(&record), &[]).unwrap();
        let invalid = PageRecord {
            id: "bad",
            document: "invalid JSON".into(),
        };
        assert!(repo.update(&[invalid], &["original".into()]).is_err());
        assert_eq!(repo.documents().unwrap(), vec![record.document]);
    }
}
