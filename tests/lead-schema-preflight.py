"""Exercise actual D1-compatible SQLite DDL locally; never access lead records."""
from pathlib import Path
import sqlite3
import unittest

SCHEMA = Path(__file__).resolve().parents[1] / "workers" / "lead-schema.sql"

class LeadSchemaPreflight(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        script = SCHEMA.read_text(encoding="utf-8")
        self.db.executescript(script)
        self.db.executescript(script)

    def test_idempotent_schema_and_queue_defaults(self):
        self.db.execute("""INSERT INTO leads
          (created_at,name,contact,intent,source,outreach_draft)
          VALUES (?,?,?,?,?,?)""", ("fixture", "Synthetic", "fixture@example.invalid",
          "quick-audit-49", "test-fixture", "Review only"))
        self.assertEqual(self.db.execute("SELECT status,outreach_mode FROM leads").fetchone(),
                         ("pending_review", "draft_only"))
        self.assertEqual([row[2] for row in self.db.execute("PRAGMA index_info(leads_status_idx)")],
                         ["status", "created_at"])

    def test_privacy_and_outreach_constraints(self):
        valid = ("fixture", "Synthetic", "fixture@example.invalid",
                 "quick-audit-49", "test-fixture", "Review only")
        query = """INSERT INTO leads
          (created_at,name,contact,intent,source,outreach_draft,status,outreach_mode)
          VALUES (?,?,?,?,?,?,?,?)"""
        for status, mode in (("booked", "draft_only"), ("pending_review", "auto_send")):
            with self.assertRaises(sqlite3.IntegrityError):
                self.db.execute(query, (*valid, status, mode))
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM leads").fetchone()[0], 0)

if __name__ == "__main__":
    unittest.main(verbosity=2)
