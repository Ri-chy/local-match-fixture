const express = require('express');
const crypto = require('crypto');
const { db } = require('./db');

const app = express();
const PORT = process.env.PORT || 3000;

// Basic CORS middleware
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});
app.use(express.json());
// Recompute standings from results and fixtures
function recomputeStandings(callback) {
  // Load all teams first
  db.all(`SELECT id, name FROM teams`, [], (tErr, teams) => {
    if (tErr) return callback(tErr);
    const teamIds = new Set((teams || []).map(t => t.id));

    // Initialize accumulator per team
    const acc = new Map();
    teamIds.forEach((id) => {
      acc.set(id, {
        team_id: id,
        played: 0,
        won: 0,
        drawn: 0,
        lost: 0,
        goals_for: 0,
        goals_against: 0,
        goal_difference: 0,
        points: 0,
      });
    });

    // Join results with fixtures to know home/away mapping
    db.all(
      `SELECT r.fixture_id, r.home_score, r.away_score,
              f.home_team_id, f.away_team_id
         FROM results r
         JOIN fixtures f ON f.id = r.fixture_id`,
      [],
      (rErr, rows) => {
        if (rErr) return callback(rErr);

        (rows || []).forEach((row) => {
          const homeId = row.home_team_id;
          const awayId = row.away_team_id;
          const home = acc.get(homeId);
          const away = acc.get(awayId);
          if (!home || !away) return; // skip if teams missing

          // Played
          home.played += 1;
          away.played += 1;

          // Goals
          home.goals_for += row.home_score;
          home.goals_against += row.away_score;
          away.goals_for += row.away_score;
          away.goals_against += row.home_score;

          // W/D/L and points
          if (row.home_score > row.away_score) {
            home.won += 1; away.lost += 1; home.points += 3;
          } else if (row.home_score < row.away_score) {
            away.won += 1; home.lost += 1; away.points += 3;
          } else {
            home.drawn += 1; away.drawn += 1; home.points += 1; away.points += 1;
          }
        });

        // Compute goal differences
        acc.forEach((v) => {
          v.goal_difference = v.goals_for - v.goals_against;
        });

        // Replace standings table content
        db.serialize(() => {
          db.run('BEGIN TRANSACTION');
          db.run('DELETE FROM standings');

          const stmt = db.prepare(
            `INSERT INTO standings (team_id, played, won, drawn, lost, goals_for, goals_against, goal_difference, points, last_updated)
             VALUES (?,?,?,?,?,?,?,?,?, datetime('now'))`
          );
          acc.forEach((v) => {
            stmt.run([
              v.team_id, v.played, v.won, v.drawn, v.lost,
              v.goals_for, v.goals_against, v.goal_difference, v.points,
            ]);
          });
          stmt.finalize((finErr) => {
            if (finErr) {
              db.run('ROLLBACK');
              return callback(finErr);
            }
            db.run('COMMIT', (cErr) => callback(cErr));
          });
        });
      }
    );
  });
}


// Password hashing utilities (Node's scrypt)
function hashPasswordWithScrypt(plainPassword) {
  return new Promise((resolve, reject) => {
    const salt = crypto.randomBytes(16);
    crypto.scrypt(plainPassword, salt, 64, (err, derivedKey) => {
      if (err) return reject(err);
      const encoded = `scrypt$${salt.toString('hex')}$${derivedKey.toString('hex')}`;
      resolve(encoded);
    });
  });
}

function verifyPasswordWithScrypt(plainPassword, stored) {
  return new Promise((resolve, reject) => {
    try {
      const [method, saltHex, keyHex] = stored.split('$');
      if (method !== 'scrypt' || !saltHex || !keyHex) return resolve(false);
      const salt = Buffer.from(saltHex, 'hex');
      const storedKey = Buffer.from(keyHex, 'hex');
      crypto.scrypt(plainPassword, salt, storedKey.length, (err, derivedKey) => {
        if (err) return reject(err);
        // constant time compare
        const isMatch = crypto.timingSafeEqual(storedKey, derivedKey);
        resolve(isMatch);
      });
    } catch (e) {
      resolve(false);
    }
  });
}

// Seed default admin if not present
async function seedAdminIfMissing() {
  return new Promise((resolve, reject) => {
    db.get('SELECT id FROM users WHERE email = ?', ['admin@fixture.com'], async (err, row) => {
      if (err) return reject(err);
      if (row) return resolve();
      try {
        const passwordHash = await hashPasswordWithScrypt('admin123');
        db.run(
          'INSERT INTO users (full_name, email, password_hash, role) VALUES (?,?,?,?)',
          ['Tournament Admin', 'admin@fixture.com', passwordHash, 'admin'],
          (insertErr) => {
            if (insertErr) return reject(insertErr);
            resolve();
          }
        );
      } catch (e) {
        reject(e);
      }
    });
  });
}

// Auth routes
app.post('/api/auth/login', async (req, res) => {
  const { email, password, role } = req.body || {};
  if (!email || !password || !role) {
    return res.status(400).json({ error: 'Email, password, and role are required' });
  }

  db.get('SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?', [email], async (err, user) => {
    if (err) {
      return res.status(500).json({ error: 'Database error' });
    }
    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }
    if (user.role !== role) {
      return res.status(401).json({ error: 'Selected role does not match your account' });
    }

    try {
      const ok = await verifyPasswordWithScrypt(password, user.password_hash);
      if (!ok) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      const token = crypto.randomBytes(32).toString('hex');
      const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
      db.run(
        'INSERT INTO sessions (user_id, token, expires_at) VALUES (?,?,?)',
        [user.id, token, expiresAt],
        (sessErr) => {
          if (sessErr) {
            return res.status(500).json({ error: 'Failed to create session' });
          }
          res.json({ token, role: user.role, fullName: user.full_name });
        }
      );
    } catch (e) {
      res.status(500).json({ error: 'Authentication failed' });
    }
  });
});

// Registration (team_manager or referee). If team_manager, also create a team shell.
app.post('/api/auth/register', async (req, res) => {
  const { fullName, email, password, role, teamName, licenseNumber } = req.body || {};
  if (!fullName || !email || !password || !role) {
    return res.status(400).json({ error: 'fullName, email, password, and role are required' });
  }
  if (!['team_manager', 'referee'].includes(role)) {
    return res.status(400).json({ error: 'Role must be team_manager or referee' });
  }

  // Ensure unique email
  db.get('SELECT id FROM users WHERE email = ?', [email], async (err, existing) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (existing) return res.status(409).json({ error: 'Email already registered' });

    try {
      const passwordHash = await hashPasswordWithScrypt(password);
      db.run(
        'INSERT INTO users (full_name, email, password_hash, role) VALUES (?,?,?,?)',
        [fullName, email, passwordHash, role],
        function (insertErr) {
          if (insertErr) return res.status(500).json({ error: 'Failed to create user' });
          const userId = this.lastID;

          const afterUserCreated = () => {
            const token = crypto.randomBytes(32).toString('hex');
            const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
            db.run(
              'INSERT INTO sessions (user_id, token, expires_at) VALUES (?,?,?)',
              [userId, token, expiresAt],
              (sessErr) => {
                if (sessErr) return res.status(500).json({ error: 'Failed to create session' });
                res.status(201).json({ token, role, fullName });
              }
            );
          };

          if (role === 'team_manager') {
            if (!teamName) {
              return res.status(400).json({ error: 'teamName is required for team_manager' });
            }
            db.run(
              'INSERT INTO teams (name, manager_user_id) VALUES (?, ?)',
              [teamName, userId],
              (teamErr) => {
                if (teamErr) {
                  return res.status(400).json({ error: 'Team name already exists or invalid', details: teamErr.message });
                }
                afterUserCreated();
              }
            );
          } else if (role === 'referee') {
            const fields = ['user_id'];
            const values = [userId];
            if (licenseNumber) {
              fields.push('license_number');
              values.push(licenseNumber);
            }
            const placeholders = fields.map(() => '?').join(',');
            db.run(
              `INSERT INTO referees (${fields.join(',')}) VALUES (${placeholders})`,
              values,
              (refErr) => {
                if (refErr) return res.status(500).json({ error: 'Failed to create referee profile' });
                afterUserCreated();
              }
            );
          }
        }
      );
    } catch (e) {
      res.status(500).json({ error: 'Registration failed' });
    }
  });
});

app.post('/api/auth/logout', (req, res) => {
  const { token } = req.body || {};
  if (!token) return res.status(400).json({ error: 'Token is required' });
  db.run('DELETE FROM sessions WHERE token = ?', [token], (err) => {
    if (err) return res.status(500).json({ error: 'Failed to logout' });
    res.json({ ok: true });
  });
});

app.get('/api/auth/me', (req, res) => {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return res.status(401).json({ error: 'Unauthorized' });
  db.get(
    `SELECT users.id, users.full_name, users.email, users.role, sessions.expires_at
     FROM sessions JOIN users ON users.id = sessions.user_id
     WHERE sessions.token = ?`,
    [token],
    (err, row) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (!row) return res.status(401).json({ error: 'Unauthorized' });
      if (new Date(row.expires_at).getTime() < Date.now()) {
        // Expired; cleanup
        db.run('DELETE FROM sessions WHERE token = ?', [token], () => {});
        return res.status(401).json({ error: 'Session expired' });
      }
      res.json({ id: row.id, fullName: row.full_name, email: row.email, role: row.role });
    }
  );
});

// Dashboard endpoints
app.get('/api/dashboard/metrics', (req, res) => {
  const queries = {
    teams: 'SELECT COUNT(*) AS c FROM teams',
    fixtures: "SELECT COUNT(*) AS c FROM fixtures WHERE status IN ('scheduled','in_progress','completed','postponed','cancelled')",
    fixturesPending: "SELECT COUNT(*) AS c FROM fixtures WHERE status = 'scheduled'",
    completedMatches: "SELECT COUNT(*) AS c FROM fixtures WHERE status = 'completed'",
    activeReferees: 'SELECT COUNT(*) AS c FROM referees',
    activeVenues: 'SELECT COUNT(*) AS c FROM venues WHERE is_active = 1',
  };

  const results = {};
  db.get(queries.teams, [], (e1, r1) => {
    if (e1) return res.status(500).json({ error: 'Database error' });
    results.totalTeams = r1?.c || 0;
    db.get(queries.fixtures, [], (e2, r2) => {
      if (e2) return res.status(500).json({ error: 'Database error' });
      results.totalFixtures = r2?.c || 0;
      db.get(queries.fixturesPending, [], (e3, r3) => {
        if (e3) return res.status(500).json({ error: 'Database error' });
        results.pendingFixtures = r3?.c || 0;
        db.get(queries.completedMatches, [], (e4, r4) => {
          if (e4) return res.status(500).json({ error: 'Database error' });
          results.completedMatches = r4?.c || 0;
          db.get(queries.activeReferees, [], (e5, r5) => {
            if (e5) return res.status(500).json({ error: 'Database error' });
            results.activeReferees = r5?.c || 0;
            db.get(queries.activeVenues, [], (e6, r6) => {
              if (e6) return res.status(500).json({ error: 'Database error' });
              results.activeVenues = r6?.c || 0;
              res.json(results);
            });
          });
        });
      });
    });
  });
});

app.get('/api/dashboard/recent-activities', (req, res) => {
  // Build activities from audit_logs and recent inserts across entities
  db.all(
    `SELECT id, user_id, action, entity, entity_id, details, created_at
     FROM audit_logs
     ORDER BY created_at DESC
     LIMIT 10`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json(rows || []);
    }
  );
});

app.get('/api/dashboard/upcoming-fixtures', (req, res) => {
  db.all(
    `SELECT f.id, f.scheduled_at, f.venue, f.round, f.status,
            ht.name AS home_team, at.name AS away_team,
            (SELECT u.full_name
               FROM referee_assignments ra
               JOIN referees rf ON rf.id = ra.referee_id
               JOIN users u ON u.id = rf.user_id
              WHERE ra.fixture_id = f.id AND ra.role = 'referee'
              LIMIT 1) AS referee_name
       FROM fixtures f
       JOIN teams ht ON ht.id = f.home_team_id
       JOIN teams at ON at.id = f.away_team_id
      WHERE datetime(f.scheduled_at) >= datetime('now') AND f.status IN ('scheduled','in_progress')
      ORDER BY datetime(f.scheduled_at) ASC
      LIMIT 10`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json(rows || []);
    }
  );
});

app.get('/api/dashboard/standings', (req, res) => {
  // Prefer computed standings, but if empty, return all teams with zeros
  db.all(
    `SELECT s.team_id, t.name AS team_name, s.played, s.won, s.drawn, s.lost,
            s.goals_for, s.goals_against, s.goal_difference, s.points
       FROM standings s
       JOIN teams t ON t.id = s.team_id
      ORDER BY s.points DESC, s.goal_difference DESC, s.goals_for DESC, t.name ASC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      if (rows && rows.length > 0) {
        return res.json(rows);
      }
      // Fallback: show all registered teams with zero stats so UI isn't empty
      db.all(
        `SELECT 
            t.id AS team_id,
            t.name AS team_name,
            0 AS played,
            0 AS won,
            0 AS drawn,
            0 AS lost,
            0 AS goals_for,
            0 AS goals_against,
            0 AS goal_difference,
            0 AS points
         FROM teams t
         ORDER BY t.name ASC`,
        [],
        (e2, zeroRows) => {
          if (e2) return res.status(500).json({ error: 'Database error' });
          res.json(zeroRows || []);
        }
      );
    }
  );
});

// Admin lists: teams and referees
app.get('/api/admin/teams', (req, res) => {
  db.all(
    `SELECT id, name, founded_year, home_ground, created_at
       FROM teams
      ORDER BY name ASC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json(rows || []);
    }
  );
});

app.get('/api/admin/referees', (req, res) => {
  db.all(
    `SELECT r.id, u.full_name, u.email, r.license_number
       FROM referees r
       JOIN users u ON u.id = r.user_id
      ORDER BY u.full_name ASC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json(rows || []);
    }
  );
});

// Helper to get current user from Bearer token
function getUserFromToken(req, callback) {
  const token = req.header('Authorization')?.replace('Bearer ', '');
  if (!token) return callback({ status: 401, error: 'Unauthorized' });
  db.get(
    `SELECT u.id, u.full_name, u.email, u.role
       FROM sessions s JOIN users u ON u.id = s.user_id
      WHERE s.token = ? AND datetime(s.expires_at) > datetime('now')`,
    [token],
    (err, row) => {
      if (err) return callback({ status: 500, error: 'Database error' });
      if (!row) return callback({ status: 401, error: 'Unauthorized' });
      callback(null, row);
    }
  );
}

// Referee: my assignments
app.get('/api/referee/my-assignments', (req, res) => {
  getUserFromToken(req, (authErr, user) => {
    if (authErr) return res.status(authErr.status).json({ error: authErr.error });
    if (user.role !== 'referee') return res.status(403).json({ error: 'Forbidden' });

    db.get(
      `SELECT id FROM referees WHERE user_id = ?`,
      [user.id],
      (rErr, rRow) => {
        if (rErr) return res.status(500).json({ error: 'Database error' });
        if (!rRow) return res.status(404).json({ error: 'Referee profile not found' });
        const refereeId = rRow.id;

        db.all(
          `SELECT f.id, f.scheduled_at, f.venue, f.round, f.status,
                  ht.name AS home_team, at.name AS away_team,
                  r.home_score, r.away_score
             FROM referee_assignments ra
             JOIN fixtures f ON f.id = ra.fixture_id
             JOIN teams ht ON ht.id = f.home_team_id
             JOIN teams at ON at.id = f.away_team_id
        LEFT JOIN results r ON r.fixture_id = f.id
            WHERE ra.referee_id = ? AND ra.role = 'referee'
         ORDER BY datetime(f.scheduled_at) DESC`,
          [refereeId],
          (err, rows) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            res.json(rows || []);
          }
        );
      }
    );
  });
});

// Referee: submit results for a fixture they're assigned to
app.post('/api/referee/fixtures/:id/results', (req, res) => {
  getUserFromToken(req, (authErr, user) => {
    if (authErr) return res.status(authErr.status).json({ error: authErr.error });
    if (user.role !== 'referee') return res.status(403).json({ error: 'Forbidden' });

    const fixtureId = parseInt(req.params.id, 10);
    const { homeScore, awayScore, notes } = req.body || {};
    if (!Number.isFinite(homeScore) || !Number.isFinite(awayScore)) {
      return res.status(400).json({ error: 'homeScore and awayScore are required numbers' });
    }

    db.get(`SELECT id FROM referees WHERE user_id = ?`, [user.id], (rErr, rf) => {
      if (rErr) return res.status(500).json({ error: 'Database error' });
      if (!rf) return res.status(404).json({ error: 'Referee profile not found' });

      db.get(
        `SELECT 1 FROM referee_assignments WHERE referee_id = ? AND fixture_id = ? AND role = 'referee'`,
        [rf.id, fixtureId],
        (aErr, assigned) => {
          if (aErr) return res.status(500).json({ error: 'Database error' });
          if (!assigned) return res.status(403).json({ error: 'Not assigned to this fixture' });

          // Determine winner team id
          db.get(
            `SELECT home_team_id, away_team_id FROM fixtures WHERE id = ?`,
            [fixtureId],
            (fErr, fix) => {
              if (fErr) return res.status(500).json({ error: 'Database error' });
              if (!fix) return res.status(404).json({ error: 'Fixture not found' });
              let winnerTeamId = null;
              if (homeScore > awayScore) winnerTeamId = fix.home_team_id;
              else if (awayScore > homeScore) winnerTeamId = fix.away_team_id;

              // Upsert results
              db.run(
                `INSERT INTO results (fixture_id, home_score, away_score, winner_team_id, notes, recorded_by_user_id)
                 VALUES (?,?,?,?,?,?)
                 ON CONFLICT(fixture_id) DO UPDATE SET home_score = excluded.home_score, away_score = excluded.away_score, winner_team_id = excluded.winner_team_id, notes = excluded.notes, recorded_by_user_id = excluded.recorded_by_user_id, recorded_at = datetime('now')`,
                [fixtureId, homeScore, awayScore, winnerTeamId, notes || null, user.id],
                (insErr) => {
                  if (insErr) return res.status(500).json({ error: 'Failed to record results' });

                  // Mark fixture completed
                  db.run(
                    `UPDATE fixtures SET status = 'completed' WHERE id = ?`,
                    [fixtureId],
                    (upErr) => {
                      if (upErr) return res.status(500).json({ error: 'Failed to update fixture status' });
                      // Log action (best-effort)
                      db.run(
                        `INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (?,?,?,?,?)`,
                        [user.id, 'submit_results', 'fixture', fixtureId, `home=${homeScore}, away=${awayScore}`],
                        () => {}
                      );
                      // Recompute standings on successful result submission
                      recomputeStandings((reErr) => {
                        if (reErr) {
                          // Best-effort: log but still return ok
                          console.error('Failed to recompute standings:', reErr);
                        }
                        res.json({ ok: true });
                      });
                    }
                  );
                }
              );
            }
          );
        }
      );
    });
  });
});

// Referee: availability update (simple log)
app.post('/api/referee/availability', (req, res) => {
  getUserFromToken(req, (authErr, user) => {
    if (authErr) return res.status(authErr.status).json({ error: authErr.error });
    if (user.role !== 'referee') return res.status(403).json({ error: 'Forbidden' });

    const { availableFrom, availableUntil } = req.body || {};
    if (!availableFrom || !availableUntil) {
      return res.status(400).json({ error: 'availableFrom and availableUntil are required' });
    }
    db.run(
      `INSERT INTO audit_logs (user_id, action, entity, details) VALUES (?,?,?,?)`,
      [user.id, 'update_availability', 'referee', JSON.stringify({ availableFrom, availableUntil })],
      (err) => {
        if (err) return res.status(500).json({ error: 'Failed to save availability' });
        res.json({ ok: true });
      }
    );
  });
});

// Team manager: my team info + standings snapshot
app.get('/api/team/my-team', (req, res) => {
  getUserFromToken(req, (authErr, user) => {
    if (authErr) return res.status(authErr.status).json({ error: authErr.error });
    if (user.role !== 'team_manager') return res.status(403).json({ error: 'Forbidden' });

    db.get(
      `SELECT t.id, t.name, t.founded_year, t.home_ground
         FROM teams t
        WHERE t.manager_user_id = ?`,
      [user.id],
      (err, team) => {
        if (err) return res.status(500).json({ error: 'Database error' });
        if (!team) return res.status(404).json({ error: 'Team not found' });

        // Join standings if exists and compute position
        db.all(
          `SELECT s.team_id, t.name AS team_name, s.played, s.won, s.drawn, s.lost,
                  s.goals_for, s.goals_against, s.goal_difference, s.points
             FROM standings s JOIN teams t ON t.id = s.team_id
            ORDER BY s.points DESC, s.goal_difference DESC, s.goals_for DESC, t.name ASC`,
          [],
          (sErr, rows) => {
            if (sErr) return res.status(500).json({ error: 'Database error' });
            const standings = rows || [];
            let snapshot = null;
            let position = null;
            if (standings.length) {
              position = standings.findIndex((r) => r.team_id === team.id);
              if (position !== -1) position = position + 1;
              const me = standings.find((r) => r.team_id === team.id) || null;
              if (me) snapshot = me;
            }
            res.json({
              team,
              standings: snapshot,
              leaguePosition: position,
            });
          }
        );
      }
    );
  });
});

// Team manager: fixtures for my team (with referee and result)
app.get('/api/team/my-fixtures', (req, res) => {
  getUserFromToken(req, (authErr, user) => {
    if (authErr) return res.status(authErr.status).json({ error: authErr.error });
    if (user.role !== 'team_manager') return res.status(403).json({ error: 'Forbidden' });

    db.get(
      `SELECT id FROM teams WHERE manager_user_id = ?`,
      [user.id],
      (tErr, tRow) => {
        if (tErr) return res.status(500).json({ error: 'Database error' });
        if (!tRow) return res.status(404).json({ error: 'Team not found' });
        const teamId = tRow.id;

        db.all(
          `SELECT f.id, f.scheduled_at, f.venue, f.round, f.status,
                  ht.name AS home_team, at.name AS away_team,
                  CASE WHEN f.home_team_id = ? THEN 'home' ELSE 'away' END AS my_venue,
                  (SELECT u.full_name
                     FROM referee_assignments ra
                     JOIN referees rf ON rf.id = ra.referee_id
                     JOIN users u ON u.id = rf.user_id
                    WHERE ra.fixture_id = f.id AND ra.role = 'referee'
                    LIMIT 1) AS referee_name,
                  r.home_score, r.away_score
             FROM fixtures f
             JOIN teams ht ON ht.id = f.home_team_id
             JOIN teams at ON at.id = f.away_team_id
        LEFT JOIN results r ON r.fixture_id = f.id
            WHERE f.home_team_id = ? OR f.away_team_id = ?
         ORDER BY datetime(f.scheduled_at) DESC`,
          [teamId, teamId, teamId],
          (err, rows) => {
            if (err) return res.status(500).json({ error: 'Database error' });
            res.json(rows || []);
          }
        );
      }
    );
  });
});

// Get all fixtures with filtering and pagination
app.get('/api/fixtures', (req, res) => {
  const { 
    page = 1, 
    limit = 25, 
    search = '', 
    status = '', 
    startDate = '', 
    endDate = '',
    sortBy = 'scheduled_at',
    sortOrder = 'ASC'
  } = req.query;

  const offset = (parseInt(page) - 1) * parseInt(limit);
  let whereConditions = [];
  let queryParams = [];

  // Build WHERE conditions
  if (search) {
    whereConditions.push(`(ht.name LIKE ? OR at.name LIKE ? OR f.venue LIKE ? OR u.full_name LIKE ?)`);
    queryParams.push(`%${search}%`, `%${search}%`, `%${search}%`, `%${search}%`);
  }
  
  if (status) {
    whereConditions.push(`f.status = ?`);
    queryParams.push(status);
  }
  
  if (startDate) {
    whereConditions.push(`date(f.scheduled_at) >= ?`);
    queryParams.push(startDate);
  }
  
  if (endDate) {
    whereConditions.push(`date(f.scheduled_at) <= ?`);
    queryParams.push(endDate);
  }

  const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

  // Count total records
  const countQuery = `
    SELECT COUNT(*) as total
    FROM fixtures f
    JOIN teams ht ON ht.id = f.home_team_id
    JOIN teams at ON at.id = f.away_team_id
    LEFT JOIN referee_assignments ra ON ra.fixture_id = f.id AND ra.role = 'referee'
    LEFT JOIN referees r ON r.id = ra.referee_id
    LEFT JOIN users u ON u.id = r.user_id
    ${whereClause}
  `;

  db.get(countQuery, queryParams, (err, countResult) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    
    const total = countResult.total;
    
    // Get fixtures with pagination
    const fixturesQuery = `
      SELECT f.id, f.scheduled_at, f.venue, f.round, f.status,
             ht.name AS home_team, at.name AS away_team,
             u.full_name AS referee_name
      FROM fixtures f
      JOIN teams ht ON ht.id = f.home_team_id
      JOIN teams at ON at.id = f.away_team_id
      LEFT JOIN referee_assignments ra ON ra.fixture_id = f.id AND ra.role = 'referee'
      LEFT JOIN referees r ON r.id = ra.referee_id
      LEFT JOIN users u ON u.id = r.user_id
      ${whereClause}
      ORDER BY f.${sortBy} ${sortOrder}
      LIMIT ? OFFSET ?
    `;

    db.all(fixturesQuery, [...queryParams, parseInt(limit), offset], (err, fixtures) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      
      res.json({
        fixtures: fixtures || [],
        pagination: {
          page: parseInt(page),
          limit: parseInt(limit),
          total: total,
          totalPages: Math.ceil(total / parseInt(limit))
        }
      });
    });
  });
});

// Get fixture statistics
app.get('/api/fixtures/statistics', (req, res) => {
  const queries = {
    total: "SELECT COUNT(*) AS c FROM fixtures",
    completed: "SELECT COUNT(*) AS c FROM fixtures WHERE status = 'completed'",
    scheduled: "SELECT COUNT(*) AS c FROM fixtures WHERE status = 'scheduled'",
    cancelled: "SELECT COUNT(*) AS c FROM fixtures WHERE status = 'cancelled'",
    venues: "SELECT COUNT(DISTINCT venue) AS c FROM fixtures WHERE venue IS NOT NULL"
  };

  const results = {};
  let completed = 0;

  db.get(queries.total, [], (e1, r1) => {
    if (e1) return res.status(500).json({ error: 'Database error' });
    results.total = r1?.c || 0;
    
    db.get(queries.completed, [], (e2, r2) => {
      if (e2) return res.status(500).json({ error: 'Database error' });
      results.completed = r2?.c || 0;
      
      db.get(queries.scheduled, [], (e3, r3) => {
        if (e3) return res.status(500).json({ error: 'Database error' });
        results.scheduled = r3?.c || 0;
        
        db.get(queries.cancelled, [], (e4, r4) => {
          if (e4) return res.status(500).json({ error: 'Database error' });
          results.cancelled = r4?.c || 0;
          
          db.get(queries.venues, [], (e5, r5) => {
            if (e5) return res.status(500).json({ error: 'Database error' });
            results.venues = r5?.c || 0;
            
            res.json(results);
          });
        });
      });
    });
  });
});

// Get single fixture
app.get('/api/fixtures/:id', (req, res) => {
  const fixtureId = parseInt(req.params.id);
  
  db.get(`
    SELECT f.id, f.scheduled_at, f.venue, f.round, f.status,
           ht.name AS home_team, ht.id AS home_team_id,
           at.name AS away_team, at.id AS away_team_id,
           u.full_name AS referee_name
    FROM fixtures f
    JOIN teams ht ON ht.id = f.home_team_id
    JOIN teams at ON at.id = f.away_team_id
    LEFT JOIN referee_assignments ra ON ra.fixture_id = f.id AND ra.role = 'referee'
    LEFT JOIN referees r ON r.id = ra.referee_id
    LEFT JOIN users u ON u.id = r.user_id
    WHERE f.id = ?
  `, [fixtureId], (err, fixture) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    if (!fixture) return res.status(404).json({ error: 'Fixture not found' });
    
    res.json(fixture);
  });
});

// Update fixture
app.put('/api/fixtures/:id', (req, res) => {
  const fixtureId = parseInt(req.params.id);
  const { scheduled_at, venue, status, referee_id } = req.body;
  
  if (!scheduled_at) {
    return res.status(400).json({ error: 'scheduled_at is required' });
  }

  // Start transaction
  db.serialize(() => {
    db.run('BEGIN TRANSACTION');
    
    const proceedUpdate = () => {
      // Update fixture
      db.run(
        'UPDATE fixtures SET scheduled_at = ?, venue = ?, status = ? WHERE id = ?',
        [scheduled_at, venue || null, status || 'scheduled', fixtureId],
        function(err) {
          if (err) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: 'Failed to update fixture' });
          }
          
          // Update referee assignment if provided
          if (referee_id) {
            // Remove existing referee assignment
            db.run(
              'DELETE FROM referee_assignments WHERE fixture_id = ? AND role = ?',
              [fixtureId, 'referee'],
              (err) => {
                if (err) {
                  db.run('ROLLBACK');
                  return res.status(500).json({ error: 'Failed to update referee assignment' });
                }
                
                // Add new referee assignment
                db.run(
                  'INSERT INTO referee_assignments (fixture_id, referee_id, role) VALUES (?, ?, ?)',
                  [fixtureId, referee_id, 'referee'],
                  (err) => {
                    if (err) {
                      db.run('ROLLBACK');
                      return res.status(500).json({ error: 'Failed to assign referee' });
                    }
                    
                    db.run('COMMIT', (err) => {
                      if (err) return res.status(500).json({ error: 'Failed to commit changes' });
                      res.json({ ok: true });
                    });
                  }
                );
              }
            );
          } else {
            db.run('COMMIT', (err) => {
              if (err) return res.status(500).json({ error: 'Failed to commit changes' });
              res.json({ ok: true });
            });
          }
        }
      );
    };
    
    // If a venue is provided, ensure it's a registered active venue
    if (venue) {
      db.get(
        `SELECT id FROM venues WHERE name = ? AND is_active = 1`,
        [venue],
        (vErr, vRow) => {
          if (vErr) {
            db.run('ROLLBACK');
            return res.status(500).json({ error: 'Failed to validate venue' });
          }
          if (!vRow) {
            db.run('ROLLBACK');
            return res.status(400).json({ error: 'Venue must be an active registered venue' });
          }
          proceedUpdate();
        }
      );
    } else {
      proceedUpdate();
    }
    
  });
});

// Delete fixture
app.delete('/api/fixtures/:id', (req, res) => {
  const fixtureId = parseInt(req.params.id);
  
  db.run('DELETE FROM fixtures WHERE id = ?', [fixtureId], function(err) {
    if (err) return res.status(500).json({ error: 'Failed to delete fixture' });
    if (this.changes === 0) return res.status(404).json({ error: 'Fixture not found' });
    
    res.json({ ok: true });
  });
});

// Get teams for dropdown
app.get('/api/teams', (req, res) => {
  db.all('SELECT id, name FROM teams ORDER BY name ASC', [], (err, teams) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(teams || []);
  });
});

// Get referees for dropdown
app.get('/api/referees', (req, res) => {
  db.all(`
    SELECT r.id, u.full_name as name
    FROM referees r
    JOIN users u ON u.id = r.user_id
    ORDER BY u.full_name ASC
  `, [], (err, referees) => {
    if (err) return res.status(500).json({ error: 'Database error' });
    res.json(referees || []);
  });
});

// Admin: bulk assign referees to fixtures lacking an assignment
app.post('/api/admin/assign-referees', (req, res) => {
  // Load all scheduled fixtures without a primary referee assigned
  db.all(
    `SELECT f.id, f.scheduled_at
       FROM fixtures f
  LEFT JOIN referee_assignments ra
         ON ra.fixture_id = f.id AND ra.role = 'referee'
      WHERE f.status = 'scheduled' AND ra.id IS NULL
      ORDER BY datetime(f.scheduled_at) ASC`,
    [],
    (fixErr, fixtures) => {
      if (fixErr) return res.status(500).json({ error: 'Database error loading fixtures' });
      if (!fixtures || fixtures.length === 0) return res.json({ assigned: 0, totalUnassigned: 0 });

      // Load all referees
      db.all(
        `SELECT r.id AS referee_id, u.full_name AS name
           FROM referees r
           JOIN users u ON u.id = r.user_id
          ORDER BY u.full_name ASC`,
        [],
        (refErr, referees) => {
          if (refErr) return res.status(500).json({ error: 'Database error loading referees' });
          if (!referees || referees.length === 0) return res.status(400).json({ error: 'No referees available' });

          // Build a map of referee -> set of scheduled_at they are already assigned to
          db.all(
            `SELECT ra.referee_id, f.scheduled_at
               FROM referee_assignments ra
               JOIN fixtures f ON f.id = ra.fixture_id
              WHERE ra.role = 'referee'`,
            [],
            (asErr, assignments) => {
              if (asErr) return res.status(500).json({ error: 'Database error loading assignments' });
              const busyMap = new Map();
              (assignments || []).forEach((a) => {
                if (!busyMap.has(a.referee_id)) busyMap.set(a.referee_id, new Set());
                busyMap.get(a.referee_id).add(a.scheduled_at);
              });

              let assignedCount = 0;
              const refereeIds = referees.map(r => r.referee_id);
              let rotateIndex = 0;

              db.serialize(() => {
                const insertStmt = db.prepare(
                  `INSERT INTO referee_assignments (fixture_id, referee_id, role) VALUES (?,?, 'referee')`
                );

                fixtures.forEach((f) => {
                  // Try to find an available referee in round-robin order
                  let chosen = null;
                  for (let i = 0; i < refereeIds.length; i++) {
                    const idx = (rotateIndex + i) % refereeIds.length;
                    const candidate = refereeIds[idx];
                    const busySlots = busyMap.get(candidate) || new Set();
                    if (!busySlots.has(f.scheduled_at)) {
                      chosen = candidate;
                      rotateIndex = (idx + 1) % refereeIds.length;
                      break;
                    }
                  }

                  if (chosen) {
                    insertStmt.run([f.id, chosen], (insErr) => {
                      if (!insErr) {
                        assignedCount += 1;
                        if (!busyMap.has(chosen)) busyMap.set(chosen, new Set());
                        busyMap.get(chosen).add(f.scheduled_at);
                        // Fire-and-forget audit log
                        db.run(
                          `INSERT INTO audit_logs (user_id, action, entity, entity_id, details) VALUES (?,?,?,?,?)`,
                          [null, 'assign_referee', 'fixture', f.id, `referee_id=${chosen}`],
                          () => {}
                        );
                      }
                    });
                  }
                });

                insertStmt.finalize((finalizeErr) => {
                  if (finalizeErr) return res.status(500).json({ error: 'Failed to finalize referee assignments' });
                  res.json({ assigned: assignedCount, totalUnassigned: fixtures.length });
                });
              });
            }
          );
        }
      );
    }
  );
});

// Venues CRUD (admin)
app.get('/api/venues', (req, res) => {
  db.all(
    `SELECT id, name, location, capacity, surface, is_active, created_at
       FROM venues
      ORDER BY name ASC`,
    [],
    (err, rows) => {
      if (err) return res.status(500).json({ error: 'Database error' });
      res.json(rows || []);
    }
  );
});

app.post('/api/venues', (req, res) => {
  const { name, location, capacity, surface, is_active } = req.body || {};
  if (!name) return res.status(400).json({ error: 'name is required' });
  const cap = Number.isFinite(capacity) ? capacity : null;
  const active = is_active === 0 || is_active === 1 ? is_active : 1;
  db.run(
    `INSERT INTO venues (name, location, capacity, surface, is_active)
     VALUES (?,?,?,?,?)`,
    [name, location || null, cap, surface || null, active],
    function (err) {
      if (err) return res.status(400).json({ error: 'Failed to create venue', details: err.message });
      res.status(201).json({ id: this.lastID });
    }
  );
});

app.put('/api/venues/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const { name, location, capacity, surface, is_active } = req.body || {};
  const cap = Number.isFinite(capacity) ? capacity : null;
  const active = is_active === 0 || is_active === 1 ? is_active : 1;
  db.run(
    `UPDATE venues SET name = ?, location = ?, capacity = ?, surface = ?, is_active = ? WHERE id = ?`,
    [name, location || null, cap, surface || null, active, id],
    function (err) {
      if (err) return res.status(400).json({ error: 'Failed to update venue', details: err.message });
      if (this.changes === 0) return res.status(404).json({ error: 'Venue not found' });
      res.json({ ok: true });
    }
  );
});

app.delete('/api/venues/:id', (req, res) => {
  const id = parseInt(req.params.id, 10);
  db.run(`DELETE FROM venues WHERE id = ?`, [id], function (err) {
    if (err) return res.status(500).json({ error: 'Failed to delete venue' });
    if (this.changes === 0) return res.status(404).json({ error: 'Venue not found' });
    res.json({ ok: true });
  });
});

// Simple round-robin fixture generator
// Creates home/away fixtures across all teams without existing scheduled matches for the same pair
app.post('/api/fixtures/generate', (req, res) => {
  // Optional: date start and interval days
  const { startDate, intervalDays } = req.body || {};
  const start = startDate ? new Date(startDate) : new Date(Date.now() + 24 * 60 * 60 * 1000);
  const gapDays = Number.isFinite(intervalDays) ? Number(intervalDays) : 2;

  // Load active venues first
  db.all('SELECT name FROM venues WHERE is_active = 1 ORDER BY name ASC', [], (vErr, venueRows) => {
    if (vErr) return res.status(500).json({ error: 'Database error loading venues' });
    const activeVenueNames = (venueRows || []).map(v => v.name);
    if (activeVenueNames.length === 0) {
      return res.status(400).json({ error: 'No active venues available. Please register venues first.' });
    }

    db.all('SELECT id, name FROM teams ORDER BY name ASC', [], (err, teams) => {
    if (err) return res.status(500).json({ error: 'Database error loading teams' });
    if (!teams || teams.length < 2) return res.status(400).json({ error: 'At least two teams required' });

    // Round-robin using circle method
    const teamIds = teams.map(t => t.id);
    const isOdd = teamIds.length % 2 === 1;
    if (isOdd) teamIds.push(null); // bye

    const n = teamIds.length;
    const rounds = n - 1;
    const half = n / 2;
    const schedule = [];
    let currentDate = new Date(start.getTime());

    let arr = teamIds.slice();
    for (let round = 0; round < rounds; round++) {
      for (let i = 0; i < half; i++) {
        const home = arr[i];
        const away = arr[n - 1 - i];
        if (home && away) {
          schedule.push({ home, away, date: new Date(currentDate.getTime()) });
        }
      }
      // rotate (keep first fixed)
      const fixed = arr[0];
      const rest = arr.slice(1);
      rest.unshift(rest.pop());
      arr = [fixed, ...rest];
      // bump day for next round
      currentDate = new Date(currentDate.getTime() + gapDays * 24 * 60 * 60 * 1000);
    }

    // Also create reverse fixtures for home/away
    const reverse = schedule.map(m => ({ home: m.away, away: m.home, date: new Date(m.date.getTime() + rounds * gapDays * 24 * 60 * 60 * 1000) }));
    const allFixtures = [...schedule, ...reverse];

    // Insert while skipping duplicates (same pair and same date already scheduled)
    let inserted = 0;
    let pending = allFixtures.length;

    if (pending === 0) {
      return res.json({ ok: true, inserted: 0 });
    }

    allFixtures.forEach((m, idx) => {
      const scheduledAt = new Date(m.date.getTime());
      scheduledAt.setHours(15, 0, 0, 0); // default 3 PM
      const roundLabel = `Round ${((idx % rounds) + 1)}`;
      // Assign venue by round-robin from active venues
      const venue = activeVenueNames[idx % activeVenueNames.length];

      // Check for existing same-day pair
      db.get(
        `SELECT id FROM fixtures WHERE ((home_team_id = ? AND away_team_id = ?) OR (home_team_id = ? AND away_team_id = ?)) AND date(scheduled_at) = date(?)`,
        [m.home, m.away, m.away, m.home, scheduledAt.toISOString()],
        (existsErr, row) => {
          if (existsErr) {
            // On error checking existence, skip insert
            pending -= 1;
            if (pending === 0) {
              return res.json({ ok: true, inserted });
            }
            return;
          }

          if (row) {
            // already exists for that date
            pending -= 1;
            if (pending === 0) {
              return res.json({ ok: true, inserted });
            }
            return;
          }

          // Not exists, insert
          db.run(
            'INSERT INTO fixtures (home_team_id, away_team_id, venue, scheduled_at, round, status, created_by_user_id) VALUES (?,?,?,?,?,?,?)',
            [m.home, m.away, venue, scheduledAt.toISOString(), roundLabel, 'scheduled', null],
            (insErr) => {
              if (!insErr) inserted += 1;
              pending -= 1;
              if (pending === 0) {
                return res.json({ ok: true, inserted });
              }
            }
          );
        }
      );
    });
    });
  });
});

seedAdminIfMissing()
  .catch((e) => console.error('Failed to seed admin:', e))
  .finally(() => {
    app.listen(PORT, () => {
      console.log(`Backend listening on http://localhost:${PORT}`);
    });
  });


