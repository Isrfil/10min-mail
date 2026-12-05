CREATE TABLE IF NOT EXISTS mailboxes (
  token TEXT PRIMARY KEY,
  address TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  mailbox_address TEXT NOT NULL,
  sender TEXT,
  subject TEXT,
  text_body TEXT,
  html_body TEXT,
  received_at INTEGER NOT NULL,
  FOREIGN KEY(mailbox_address) REFERENCES mailboxes(address)
);

CREATE INDEX IF NOT EXISTS idx_messages_mailbox
ON messages(mailbox_address, received_at DESC);