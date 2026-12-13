const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').replace(/\/+$/, '');
const SUPABASE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

function isConfigured() {
  return Boolean(SUPABASE_URL && SUPABASE_KEY && !SUPABASE_KEY.includes('உங்கள்_'));
}

async function upsertRows(table, rows) {
  if (!isConfigured() || !Array.isArray(rows) || rows.length === 0) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?on_conflict=id`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${SUPABASE_KEY}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify(rows)
    });
    if (!res.ok) {
      const text = await res.text();
      console.error(`[Supabase] Sync failed for ${table}: ${res.status} ${text}`);
    }
  } catch (err) {
    console.error(`[Supabase] Network error syncing ${table}:`, err.message);
  }
}

const SYNC_TABLES = [
  'roles',
  'users',
  'companies',
  'projects',
  'tasks',
  'leads',
  'notifications',
  'activity_log'
];

let syncTimer = null;
let syncing = false;

async function syncAllFromSqlite(db) {
  if (!isConfigured() || syncing) return;
  syncing = true;
  try {
    for (const table of SYNC_TABLES) {
      try {
        const rows = db.prepare(`SELECT * FROM ${table}`).all();
        if (rows.length > 0) {
          await upsertRows(table, rows);
        }
      } catch (err) {
        console.error(`[Supabase] Failed reading ${table}:`, err.message);
      }
    }
  } finally {
    syncing = false;
  }
}

function scheduleSync(db) {
  if (!isConfigured()) return;
  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncAllFromSqlite(db);
  }, 1500);
}

module.exports = {
  isConfigured,
  upsertRows,
  syncAllFromSqlite,
  scheduleSync
};
