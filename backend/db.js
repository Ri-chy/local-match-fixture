// SQLite database initialization and schema definition

const path = require('path');
const sqlite3 = require('sqlite3').verbose();

// Database file path (stored alongside backend files)
const databaseFilePath = path.join(__dirname, 'database.sqlite');

// Open connection (will create the file if it doesn't exist)
const db = new sqlite3.Database(databaseFilePath);

function initDatabase() {
  db.serialize(() => {
    // Enforce foreign key constraints
    db.run('PRAGMA foreign_keys = ON');

    // Users: Admins, Referees, Team Managers
    db.run(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        full_name TEXT NOT NULL,
        email TEXT NOT NULL UNIQUE,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('admin','referee','team_manager')),
        created_at DATETIME NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // Teams
    db.run(`
      CREATE TABLE IF NOT EXISTS teams (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        manager_user_id INTEGER NOT NULL,
        founded_year INTEGER,
        home_ground TEXT,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (manager_user_id) REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE
      )
    `);

    // Players
    db.run(`
      CREATE TABLE IF NOT EXISTS players (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        team_id INTEGER NOT NULL,
        first_name TEXT NOT NULL,
        last_name TEXT NOT NULL,
        jersey_number INTEGER,
        position TEXT,
        date_of_birth DATE,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    // Referees (linked to users with role 'referee')
    db.run(`
      CREATE TABLE IF NOT EXISTS referees (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL UNIQUE,
        license_number TEXT UNIQUE,
        experience_years INTEGER DEFAULT 0,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    // Fixtures (matches)
    db.run(`
      CREATE TABLE IF NOT EXISTS fixtures (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        home_team_id INTEGER NOT NULL,
        away_team_id INTEGER NOT NULL,
        venue TEXT,
        scheduled_at DATETIME NOT NULL,
        round TEXT,
        status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','in_progress','completed','postponed','cancelled')),
        created_by_user_id INTEGER,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (home_team_id) REFERENCES teams(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        FOREIGN KEY (away_team_id) REFERENCES teams(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
        CHECK (home_team_id <> away_team_id)
      )
    `);

    // Venues (managed by admin)
    db.run(`
      CREATE TABLE IF NOT EXISTS venues (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL UNIQUE,
        location TEXT,
        capacity INTEGER,
        surface TEXT,
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at DATETIME NOT NULL DEFAULT (datetime('now'))
      )
    `);

    // Referee assignments per fixture
    db.run(`
      CREATE TABLE IF NOT EXISTS referee_assignments (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fixture_id INTEGER NOT NULL,
        referee_id INTEGER NOT NULL,
        role TEXT NOT NULL CHECK (role IN ('referee','assistant','fourth')),
        assigned_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (fixture_id) REFERENCES fixtures(id) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (referee_id) REFERENCES referees(id) ON DELETE RESTRICT ON UPDATE CASCADE,
        UNIQUE (fixture_id, role)
      )
    `);

    // Match events (goals, cards, substitutions, etc.)
    db.run(`
      CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fixture_id INTEGER NOT NULL,
        minute INTEGER,
        period TEXT CHECK (period IN ('1H','2H','ET1','ET2','PEN')),
        type TEXT NOT NULL CHECK (type IN ('goal','own_goal','yellow_card','red_card','substitution','penalty_scored','penalty_missed','injury','var')),
        player_id INTEGER,
        team_id INTEGER,
        description TEXT,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (fixture_id) REFERENCES fixtures(id) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE SET NULL ON UPDATE CASCADE
      )
    `);

    // Results (summary per fixture)
    db.run(`
      CREATE TABLE IF NOT EXISTS results (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        fixture_id INTEGER NOT NULL UNIQUE,
        home_score INTEGER NOT NULL DEFAULT 0,
        away_score INTEGER NOT NULL DEFAULT 0,
        winner_team_id INTEGER,
        notes TEXT,
        recorded_by_user_id INTEGER,
        recorded_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (fixture_id) REFERENCES fixtures(id) ON DELETE CASCADE ON UPDATE CASCADE,
        FOREIGN KEY (winner_team_id) REFERENCES teams(id) ON DELETE SET NULL ON UPDATE CASCADE,
        FOREIGN KEY (recorded_by_user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
      )
    `);

    // Standings (materialized table; can be recomputed)
    db.run(`
      CREATE TABLE IF NOT EXISTS standings (
        team_id INTEGER PRIMARY KEY,
        played INTEGER NOT NULL DEFAULT 0,
        won INTEGER NOT NULL DEFAULT 0,
        drawn INTEGER NOT NULL DEFAULT 0,
        lost INTEGER NOT NULL DEFAULT 0,
        goals_for INTEGER NOT NULL DEFAULT 0,
        goals_against INTEGER NOT NULL DEFAULT 0,
        goal_difference INTEGER NOT NULL DEFAULT 0,
        points INTEGER NOT NULL DEFAULT 0,
        last_updated DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (team_id) REFERENCES teams(id) ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    // Sessions for login (simple token storage)
    db.run(`
      CREATE TABLE IF NOT EXISTS sessions (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        token TEXT NOT NULL UNIQUE,
        expires_at DATETIME NOT NULL,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
      )
    `);

    // Simple audit log for admin visibility
    db.run(`
      CREATE TABLE IF NOT EXISTS audit_logs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER,
        action TEXT NOT NULL,
        entity TEXT,
        entity_id INTEGER,
        details TEXT,
        created_at DATETIME NOT NULL DEFAULT (datetime('now')),
        FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE
      )
    `);

    // Indexes to speed up common lookups
    db.run(`CREATE INDEX IF NOT EXISTS idx_users_role ON users(role)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_players_team ON players(team_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_fixtures_schedule ON fixtures(scheduled_at)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_fixtures_status ON fixtures(status)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_events_fixture ON events(fixture_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_results_winner ON results(winner_team_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id)`);
    db.run(`CREATE INDEX IF NOT EXISTS idx_venues_active ON venues(is_active)`);
  });
}

// Initialize schema immediately on module load
initDatabase();

module.exports = { db, initDatabase, databaseFilePath };

