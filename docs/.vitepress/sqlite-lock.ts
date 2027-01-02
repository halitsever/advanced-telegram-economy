/** Settings that stop "database is locked", per client. Waits measured or read on 2 January 2027. */
export interface Client {
  label: string;
  wait: string;
  code: string;
}

export const CLIENTS: Record<string, Client> = {
  python: {
    label: "Python sqlite3",
    wait: "Python waits 5 seconds by default.",
    code: `import sqlite3

con = sqlite3.connect("app.db", timeout=10, isolation_level=None)
con.execute("PRAGMA journal_mode = WAL")

con.execute("BEGIN IMMEDIATE")
try:
    con.execute("UPDATE users SET balance = balance + 10 WHERE id = ?", (1,))
    con.execute("COMMIT")
except Exception:
    con.execute("ROLLBACK")
    raise`,
  },
  django: {
    label: "Django 5.1 or later",
    wait: "Django uses Python's 5 seconds unless you set timeout.",
    code: `DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.sqlite3",
        "NAME": BASE_DIR / "db.sqlite3",
        "OPTIONS": {
            "timeout": 20,
            "transaction_mode": "IMMEDIATE",
        },
    }
}`,
  },
  better: {
    label: "better-sqlite3 (Node.js)",
    wait: "better-sqlite3 waits 5 seconds by default.",
    code: `const Database = require("better-sqlite3");

const db = new Database("app.db", { timeout: 10000 });
db.pragma("journal_mode = WAL");

const pay = db.transaction((id, amount) => {
  db.prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(amount, id);
});

pay.immediate(1, 10);`,
  },
  node: {
    label: "node:sqlite (built into Node.js)",
    wait: "node:sqlite does not wait at all by default, so set timeout.",
    code: `import { DatabaseSync } from "node:sqlite";

const db = new DatabaseSync("app.db", { timeout: 10000 });
db.exec("PRAGMA journal_mode = WAL");

db.exec("BEGIN IMMEDIATE");
try {
  db.prepare("UPDATE users SET balance = balance + ? WHERE id = ?").run(10, 1);
  db.exec("COMMIT");
} catch (error) {
  db.exec("ROLLBACK");
  throw error;
}`,
  },
  php: {
    label: "PHP PDO",
    wait: "PDO waits 60 seconds by default.",
    code: `$db = new PDO("sqlite:app.db", null, null, [PDO::ATTR_TIMEOUT => 10]);
$db->exec("PRAGMA journal_mode = WAL");

$db->exec("BEGIN IMMEDIATE");
try {
    $db->prepare("UPDATE users SET balance = balance + ? WHERE id = ?")->execute([10, 1]);
    $db->exec("COMMIT");
} catch (Throwable $e) {
    $db->exec("ROLLBACK");
    throw $e;
}`,
  },
};

export const CASES: Record<string, { label: string; cause: string }> = {
  always: {
    label: "All the time",
    cause: "Something still holds a write lock. Close database viewers such as DB Browser, or save your changes there. Then stop old copies of your program, and look for a write that was never committed.",
  },
  busy: {
    label: "Only when many things write",
    cause: "Writers are queueing and some give up. Start write transactions with BEGIN IMMEDIATE, keep them short, and give them a few seconds to wait.",
  },
  instant: {
    label: "At once, without any wait",
    cause: "Either the timeout is 0, or a transaction read first and tried to write later. A longer timeout does not help with the second one. BEGIN IMMEDIATE does.",
  },
  network: {
    label: "On a network drive or synced folder",
    cause: "Move the file to a local disk. SQLite locks are unreliable on network drives, and WAL mode does not work there.",
  },
};
