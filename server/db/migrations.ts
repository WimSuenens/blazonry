// Schema migrations, applied in order and recorded in `_migrations`. Never edit a migration that has shipped: add one.
export interface Migration { id: number, name: string, sql: string }

export const migrations: Migration[] = [
  {
    id: 1,
    name: 'accounts, projects and key slots',
    sql: `
      CREATE TABLE users (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL UNIQUE COLLATE NOCASE,
        name TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin', 'owner', 'collaborator')),
        created_at TEXT NOT NULL,
        disabled_at TEXT
      );
      -- One admin per installation, enforced by the database and not only by the code.
      CREATE UNIQUE INDEX one_admin ON users (role) WHERE role = 'admin';

      CREATE TABLE credentials (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        public_key BLOB NOT NULL,
        counter INTEGER NOT NULL,
        transports TEXT,
        label TEXT,
        created_at TEXT NOT NULL
      );

      CREATE TABLE challenges (
        id TEXT PRIMARY KEY,
        kind TEXT NOT NULL,
        challenge TEXT NOT NULL,
        payload TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );

      CREATE TABLE sessions (
        token_hash TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );

      CREATE TABLE invitations (
        id TEXT PRIMARY KEY,
        token_hash TEXT NOT NULL UNIQUE,
        kind TEXT NOT NULL CHECK (kind IN ('invite', 'recovery')),
        email TEXT NOT NULL COLLATE NOCASE,
        role TEXT CHECK (role IN ('owner', 'collaborator')),
        user_id TEXT REFERENCES users (id) ON DELETE CASCADE,
        project_id TEXT,
        invited_by TEXT NOT NULL REFERENCES users (id),
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL,
        accepted_at TEXT,
        revoked_at TEXT
      );

      CREATE TABLE projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        owner_id TEXT NOT NULL REFERENCES users (id),
        created_at TEXT NOT NULL
      );

      CREATE TABLE project_members (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        added_at TEXT NOT NULL,
        PRIMARY KEY (project_id, user_id)
      );

      -- The admin reads a project only while a grant of its owner is active: read-only and revocable.
      CREATE TABLE project_admin_grants (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        granted_by TEXT NOT NULL REFERENCES users (id),
        granted_at TEXT NOT NULL,
        revoked_at TEXT
      );
      CREATE UNIQUE INDEX one_active_grant ON project_admin_grants (project_id) WHERE revoked_at IS NULL;

      -- The provider key the admin sets for one user, encrypted with AES-256-GCM. Only the server ever reads it.
      CREATE TABLE key_slots (
        user_id TEXT PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
        nonce BLOB NOT NULL,
        ciphertext BLOB NOT NULL,
        set_by TEXT NOT NULL REFERENCES users (id),
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `
  },
  {
    id: 2,
    name: 'brand books, interview progress and delegation',
    sql: `
      -- The brand book of a project, as the structure of branding/brand.md (see server/interview/brand.ts).
      -- next_decision is the highest decision number ever given: a number is never reused.
      CREATE TABLE brand_docs (
        project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        doc TEXT NOT NULL,
        next_decision INTEGER NOT NULL,
        updated_at TEXT NOT NULL
      );

      -- A question is open until it has a row: answered with a decision, or skipped and put aside.
      CREATE TABLE question_states (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        question_id TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('answered', 'skipped')),
        user_id TEXT NOT NULL REFERENCES users (id),
        updated_at TEXT NOT NULL,
        PRIMARY KEY (project_id, question_id)
      );

      -- A section the owner handed to a collaborator: one person per section.
      CREATE TABLE section_assignments (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        section TEXT NOT NULL,
        user_id TEXT NOT NULL REFERENCES users (id),
        assigned_at TEXT NOT NULL,
        PRIMARY KEY (project_id, section)
      );
    `
  },
  {
    id: 3,
    name: 'context sources of a project',
    sql: `
      -- What the owner tells Blazonry before the interview: their own text, or what was read from a website.
      -- extract is what the interviewer sees; the owner can edit it.
      CREATE TABLE context_sources (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        kind TEXT NOT NULL CHECK (kind IN ('text', 'url')),
        title TEXT NOT NULL,
        url TEXT,
        extract TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
      CREATE INDEX context_sources_project ON context_sources (project_id, created_at);
    `
  },
  {
    id: 4,
    name: 'feedback files on the presentation',
    sql: `
      -- A file a reader downloaded from the presentation and the owner brought back. text is the file as it came.
      CREATE TABLE feedback_files (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        reader TEXT NOT NULL,
        text TEXT NOT NULL,
        created_at TEXT NOT NULL
      );
      CREATE INDEX feedback_files_project ON feedback_files (project_id, created_at);
    `
  },
  {
    id: 5,
    name: 'files of a project',
    sql: `
      -- A file the owner added to a project. kind says what it is (font, font-woff2, font-licence), ref names what it
      -- belongs to (the role of a font in brand.md). font-woff2 is the font wrapped once, so a page never wraps it again.
      CREATE TABLE project_files (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        ref TEXT NOT NULL,
        name TEXT NOT NULL,
        meta TEXT NOT NULL DEFAULT '{}',
        data BLOB NOT NULL,
        created_at TEXT NOT NULL,
        PRIMARY KEY (project_id, kind, ref)
      );
    `
  },
  {
    id: 6,
    name: 'topics instead of a fixed list of questions, and what a decision rests on',
    sql: `
      -- The decisions a decision rests on, by number. The brand.md format has no place for it, so it is kept here.
      CREATE TABLE decision_links (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        decision INTEGER NOT NULL,
        rests_on INTEGER NOT NULL,
        PRIMARY KEY (project_id, decision, rests_on)
      );

      -- What a decision settles (see NEEDS in server/interview/topics.ts).
      CREATE TABLE decision_needs (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        decision INTEGER NOT NULL,
        need_id TEXT NOT NULL,
        PRIMARY KEY (project_id, decision, need_id)
      );

      -- A project that had finished a section under the fixed list keeps it finished: what a topic asks for since then
      -- is counted as settled there. question_states now holds needs, under the ids they had as questions.
      INSERT OR IGNORE INTO question_states (project_id, question_id, state, user_id, updated_at)
      SELECT s.project_id, n.column2, 'answered', MIN(s.user_id), MAX(s.updated_at)
      FROM (VALUES ('audience', 'audience.moment', 4), ('purpose', 'purpose.values', 3), ('personality', 'personality.trouble', 4), ('colour', 'colour.sector', 4)) AS n
      JOIN question_states s ON s.question_id LIKE n.column1 || '.%'
      GROUP BY s.project_id, n.column2, n.column3
      HAVING COUNT(*) = n.column3 AND SUM(s.state = 'answered') > 0;

      -- The interview now asks about the logo. A book that has a Logo decision has the answer.
      INSERT OR IGNORE INTO question_states (project_id, question_id, state, user_id, updated_at)
      SELECT b.project_id, 'logo.sign', 'answered', p.owner_id, b.updated_at
      FROM brand_docs b JOIN projects p ON p.id = b.project_id
      WHERE EXISTS (
        SELECT 1 FROM json_each(b.doc, '$.sections') s, json_each(s.value, '$.lines') l
        WHERE json_extract(s.value, '$.heading') = 'Logo' AND json_extract(l.value, '$.d') IS NOT NULL
      );
    `
  },
  {
    id: 7,
    name: 'answers before approval, assumptions, and where the owner stands',
    sql: `
      -- What the owner answered on a card, until the topic is approved and the answer is a decision.
      CREATE TABLE need_answers (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        need_id TEXT NOT NULL,
        answer TEXT NOT NULL,
        PRIMARY KEY (project_id, need_id)
      );

      -- A decision about customers that nobody has asked customers about yet.
      CREATE TABLE decision_assumptions (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        decision INTEGER NOT NULL,
        PRIMARY KEY (project_id, decision)
      );

      -- Why the brand is needed now, what there is already, and what customers recognise.
      CREATE TABLE project_starts (
        project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        reason TEXT NOT NULL,
        existing TEXT NOT NULL,
        recognised TEXT NOT NULL
      );
    `
  },
  {
    id: 8,
    name: 'decisions that need another look',
    sql: `
      -- A decision to look at again: one it rests on (because) changed or went, or it contradicts one that this person
      -- could not change. why is empty for the first.
      CREATE TABLE decision_reviews (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        decision INTEGER NOT NULL,
        because INTEGER NOT NULL,
        why TEXT NOT NULL,
        PRIMARY KEY (project_id, decision, because)
      );
    `
  },
  {
    id: 9,
    name: 'the direction of the drawing',
    sql: `
      -- How the company sounds and moves, chosen from three drawings (see DIRECTIONS in server/interview/scene.ts).
      CREATE TABLE project_directions (
        project_id TEXT PRIMARY KEY REFERENCES projects (id) ON DELETE CASCADE,
        direction TEXT NOT NULL
      );
    `
  },
  {
    id: 10,
    name: 'decisions that can stand together',
    sql: `
      -- The owner said that these decisions do not contradict each other. pair is a hash of their texts, so another text
      -- is asked about again.
      CREATE TABLE held_together (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        pair TEXT NOT NULL,
        PRIMARY KEY (project_id, pair)
      );
    `
  },
  {
    id: 11,
    name: 'context from a document',
    sql: `
      -- The name of the document a text is the summary of. The document itself is not kept.
      ALTER TABLE context_sources ADD COLUMN file TEXT;
    `
  },
  {
    id: 12,
    name: 'comments of the people in a project',
    sql: `
      -- A comment or a proposal at a decision, or about the whole book (decision is null), and the answers under it
      -- (parent_id). about is the text of the decision it was written about. detached: that decision left the book, or an
      -- imported book holds something else under its number. deleted: the text is gone, its answers are not.
      CREATE TABLE comments (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        parent_id TEXT REFERENCES comments (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users (id),
        decision INTEGER,
        kind TEXT NOT NULL CHECK (kind IN ('comment', 'proposal')),
        text TEXT NOT NULL,
        about TEXT NOT NULL,
        created_at TEXT NOT NULL,
        edited_at TEXT,
        closed TEXT CHECK (closed IN ('closed', 'taken')),
        detached INTEGER NOT NULL DEFAULT 0,
        deleted INTEGER NOT NULL DEFAULT 0
      );
      CREATE INDEX comments_of_project ON comments (project_id, created_at);
    `
  },
  {
    id: 13,
    name: 'what somebody has seen of the comments',
    sql: `
      -- seen_until is the moment of the newest comment that the brand book showed this person.
      CREATE TABLE comment_visits (
        project_id TEXT NOT NULL REFERENCES projects (id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
        seen_until TEXT NOT NULL,
        PRIMARY KEY (project_id, user_id)
      );
    `
  }
]
