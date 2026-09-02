const { createClient } = require('@supabase/supabase-js');
const bcrypt = require('bcryptjs');

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY;

if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) {
  console.warn('[DB] Warning: SUPABASE_URL or SUPABASE_SERVICE_KEY is missing from environment variables.');
}

// Service-role client — full DB access, server-side only
const supabase = createClient(
  SUPABASE_URL || 'https://placeholder.supabase.co',
  SUPABASE_SERVICE_KEY || 'placeholder',
  {
    auth: { persistSession: false },
  }
);

// ---------------------------------------------------------------------------
// Seed default admin user & verify database tables on startup
// ---------------------------------------------------------------------------
async function initDatabase() {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_KEY) return;
  
  // 1. Verify all required database tables exist
  const requiredTables = ['admin_users', 'events', 'event_media', 'contact_messages'];
  for (const table of requiredTables) {
    try {
      const { error } = await supabase.from(table).select('id').limit(1);
      if (error) {
        if (error.code === 'PGRST205' || error.message.includes('schema cache') || error.message.includes('not find the table')) {
          console.error(`[DB ERROR] Table 'public.${table}' does NOT exist in Supabase! Please execute data/schema_contact_messages.sql in Supabase SQL Editor.`);
        } else {
          console.warn(`[DB] Notice checking '${table}':`, error.message);
        }
      }
    } catch (err) {
      console.error(`[DB] Error verifying table '${table}':`, err.message);
    }
  }

  // 2. Seed default admin if empty
  try {
    const { count, error } = await supabase
      .from('admin_users')
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error('[DB] Error checking admin_users count:', error.message);
      return;
    }

    if (count === 0) {
      const defaultUsername = process.env.ADMIN_USERNAME || 'admin';
      const defaultPassword = process.env.ADMIN_PASSWORD || 'AimpsAdmin2026!';
      const salt = bcrypt.genSaltSync(10);
      const hash = bcrypt.hashSync(defaultPassword, salt);
      const id = 'admin-' + Date.now();

      const { error: insertError } = await supabase.from('admin_users').insert({
        id,
        username: defaultUsername,
        password_hash: hash,
      });

      if (insertError) {
        console.error('[DB] Failed to seed admin user:', insertError.message);
      } else {
        console.log(`[DB] Default admin user '${defaultUsername}' initialized.`);
      }
    }
  } catch (err) {
    console.error('[DB] Seed error:', err.message);
  }
}

// Run initialization on startup (non-blocking)
initDatabase().catch(console.error);

// ---------------------------------------------------------------------------
// Database helper functions (all async)
// ---------------------------------------------------------------------------
const dbHelpers = {
  // ── Auth ──────────────────────────────────────────────────────────────────
  async findUserByUsername(username) {
    const { data, error } = await supabase
      .from('admin_users')
      .select('*')
      .eq('username', username)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },

  async findUserById(id) {
    const { data, error } = await supabase
      .from('admin_users')
      .select('id, username, created_at')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },

  async updateUserPassword(id, passwordHash) {
    const { data, error } = await supabase
      .from('admin_users')
      .update({ password_hash: passwordHash })
      .eq('id', id)
      .select('id, username')
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  // ── Stats ─────────────────────────────────────────────────────────────────
  async getStats() {
    const [eventsRes, photosRes, videosRes] = await Promise.all([
      supabase.from('events').select('*', { count: 'exact', head: true }),
      supabase.from('event_media').select('*', { count: 'exact', head: true }).eq('media_type', 'image'),
      supabase.from('event_media').select('*', { count: 'exact', head: true }).eq('media_type', 'video'),
    ]);
    return {
      totalEvents: eventsRes.count ?? 0,
      totalPhotos: photosRes.count ?? 0,
      totalVideos: videosRes.count ?? 0,
    };
  },

  // ── Events ────────────────────────────────────────────────────────────────
  async getAllEvents() {
    const { data: events, error } = await supabase
      .from('events')
      .select(`
        *,
        event_media ( id, media_type, file_url, created_at )
      `)
      .order('event_date', { ascending: false })
      .order('created_at', { ascending: false });

    if (error) throw new Error(error.message);

    return (events || []).map((e) => {
      const media = e.event_media || [];
      const images = media.filter((m) => m.media_type === 'image');
      return {
        ...e,
        photoCount: images.length,
        videoCount: media.filter((m) => m.media_type === 'video').length,
        coverImage: images.length > 0 ? images[0].file_url : '',
        event_media: undefined,
      };
    });
  },

  async getEventById(id) {
    const { data: event, error } = await supabase
      .from('events')
      .select(`
        *,
        event_media ( * )
      `)
      .eq('id', id)
      .maybeSingle();

    if (error) throw new Error(error.message);
    if (!event) return null;

    const media = (event.event_media || []).sort(
      (a, b) => new Date(a.created_at) - new Date(b.created_at)
    );

    const photos = media
      .filter((m) => m.media_type === 'image')
      .map((m) => ({
        id: m.id,
        src: m.file_url,
        alt: event.title + ' photo',
        fileName: m.file_name,
        fileSize: m.file_size,
        storagePath: m.storage_path,
        createdAt: m.created_at,
      }));

    const videos = media
      .filter((m) => m.media_type === 'video')
      .map((m) => ({
        id: m.id,
        fileUrl: m.file_url,
        title: m.file_name || event.title + ' Video',
        fileName: m.file_name,
        fileSize: m.file_size,
        storagePath: m.storage_path,
        createdAt: m.created_at,
      }));

    const images = media.filter((m) => m.media_type === 'image');

    return {
      ...event,
      photoCount: photos.length,
      videoCount: videos.length,
      coverImage: images.length > 0 ? images[0].file_url : '',
      photos,
      videos,
      event_media: undefined,
    };
  },

  async createEvent({ id, title, event_date, description }) {
    const now = new Date().toISOString();
    const { error } = await supabase.from('events').insert({
      id,
      title,
      event_date,
      description: description || '',
      created_at: now,
      updated_at: now,
    });
    if (error) throw new Error(error.message);
    return this.getEventById(id);
  },

  async updateEvent(id, { title, event_date, description }) {
    const { error } = await supabase
      .from('events')
      .update({
        title,
        event_date,
        description: description || '',
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
    if (error) throw new Error(error.message);
    return this.getEventById(id);
  },

  async deleteEvent(id) {
    // Fetch media first (for storage cleanup)
    const { data: media } = await supabase
      .from('event_media')
      .select('*')
      .eq('event_id', id);

    const { error } = await supabase.from('events').delete().eq('id', id);
    if (error) throw new Error(error.message);

    return { success: true, media: media || [] };
  },

  // ── Media ─────────────────────────────────────────────────────────────────
  async addMedia({ id, event_id, media_type, file_url, storage_path, file_name, file_size }) {
    const now = new Date().toISOString();
    const { data, error } = await supabase
      .from('event_media')
      .insert({
        id,
        event_id,
        media_type,
        file_url,
        storage_path,
        file_name: file_name || '',
        file_size: file_size || 0,
        created_at: now,
        updated_at: now,
      })
      .select()
      .single();
    if (error) throw new Error(error.message);
    return data;
  },

  async getMediaById(id) {
    const { data, error } = await supabase
      .from('event_media')
      .select('*')
      .eq('id', id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data;
  },

  async deleteMedia(id) {
    const media = await this.getMediaById(id);
    if (!media) return null;
    const { error } = await supabase.from('event_media').delete().eq('id', id);
    if (error) throw new Error(error.message);
    return media;
  },

  // ── Contact Messages ──────────────────────────────────────────────────────
  async createMessage({ name, email, phone, subject, message }) {
    const now = new Date().toISOString();
    const id = 'msg-' + Date.now().toString(36) + '-' + Math.random().toString(36).substring(2, 7);
    const msgRecord = {
      id,
      name: (name || '').trim(),
      email: (email || '').trim().toLowerCase(),
      phone: (phone || '').trim(),
      subject: (subject || '').trim(),
      message: (message || '').trim(),
      status: 'unread',
      created_at: now,
      updated_at: now,
    };

    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      const { data, error } = await supabase
        .from('contact_messages')
        .insert(msgRecord)
        .select()
        .single();
      if (error) {
        console.error('[DB] Supabase insert contact_messages error:', error.message);
        throw new Error(error.message);
      }
      return data || msgRecord;
    }

    // Local fallback store (only if Supabase credentials are missing)
    const localMsgs = loadLocalMessages();
    localMsgs.unshift(msgRecord);
    saveLocalMessages(localMsgs);
    return msgRecord;
  },

  async getAllMessages({ status, search } = {}) {
    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      let query = supabase.from('contact_messages').select('*').order('created_at', { ascending: false });
      if (status && status !== 'all') {
        query = query.eq('status', status);
      }
      const { data, error } = await query;
      if (error) {
        console.error('[DB] Supabase query contact_messages error:', error.message);
        throw new Error(error.message);
      }

      let list = data || [];
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        list = list.filter(m =>
          (m.name && m.name.toLowerCase().includes(q)) ||
          (m.email && m.email.toLowerCase().includes(q)) ||
          (m.phone && m.phone.toLowerCase().includes(q)) ||
          (m.subject && m.subject.toLowerCase().includes(q)) ||
          (m.message && m.message.toLowerCase().includes(q))
        );
      }
      return list;
    }

    let list = loadLocalMessages();
    if (status && status !== 'all') {
      list = list.filter(m => m.status === status);
    }
    if (search && search.trim()) {
      const q = search.trim().toLowerCase();
      list = list.filter(m =>
        (m.name && m.name.toLowerCase().includes(q)) ||
        (m.email && m.email.toLowerCase().includes(q)) ||
        (m.phone && m.phone.toLowerCase().includes(q)) ||
        (m.subject && m.subject.toLowerCase().includes(q)) ||
        (m.message && m.message.toLowerCase().includes(q))
      );
    }
    return list;
  },

  async getMessageById(id) {
    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      const { data, error } = await supabase
        .from('contact_messages')
        .select('*')
        .eq('id', id)
        .maybeSingle();
      if (error) {
        console.error('[DB] Supabase getMessageById error:', error.message);
        throw new Error(error.message);
      }
      return data;
    }

    const localMsgs = loadLocalMessages();
    return localMsgs.find(m => m.id === id) || null;
  },

  async updateMessageStatus(id, status) {
    const now = new Date().toISOString();
    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      const { data, error } = await supabase
        .from('contact_messages')
        .update({ status, updated_at: now })
        .eq('id', id)
        .select()
        .single();
      if (error) {
        console.error('[DB] Supabase updateMessageStatus error:', error.message);
        throw new Error(error.message);
      }
      return data;
    }

    const local = loadLocalMessages();
    const idx = local.findIndex(m => m.id === id);
    if (idx !== -1) {
      local[idx].status = status;
      local[idx].updated_at = now;
      saveLocalMessages(local);
      return local[idx];
    }
    return null;
  },

  async deleteMessage(id) {
    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      const { error } = await supabase.from('contact_messages').delete().eq('id', id);
      if (error) {
        console.error('[DB] Supabase deleteMessage error:', error.message);
        throw new Error(error.message);
      }
      return { id };
    }

    const local = loadLocalMessages();
    const idx = local.findIndex(m => m.id === id);
    if (idx !== -1) {
      const [removed] = local.splice(idx, 1);
      saveLocalMessages(local);
      return removed;
    }
    return { id };
  },

  async getMessageStats() {
    if (SUPABASE_URL && SUPABASE_SERVICE_KEY) {
      const { data, error } = await supabase.from('contact_messages').select('status');
      if (error) {
        console.error('[DB] Supabase getMessageStats error:', error.message);
        throw new Error(error.message);
      }
      const records = data || [];
      return {
        totalMessages: records.length,
        unreadMessages: records.filter(m => m.status === 'unread').length,
        readMessages: records.filter(m => m.status === 'read').length,
        archivedMessages: records.filter(m => m.status === 'archived').length,
      };
    }

    const local = loadLocalMessages();
    return {
      totalMessages: local.length,
      unreadMessages: local.filter(m => m.status === 'unread').length,
      readMessages: local.filter(m => m.status === 'read').length,
      archivedMessages: local.filter(m => m.status === 'archived').length,
    };
  },
};

// ---------------------------------------------------------------------------
// Local messages storage fallback helpers
// ---------------------------------------------------------------------------
const fs = require('fs');
const path = require('path');
const LOCAL_MSG_FILE = path.join(__dirname, '..', 'data', 'contact_messages.json');

function loadLocalMessages() {
  try {
    if (fs.existsSync(LOCAL_MSG_FILE)) {
      const content = fs.readFileSync(LOCAL_MSG_FILE, 'utf8');
      return JSON.parse(content) || [];
    }
  } catch (err) {
    console.error('[DB] Error reading local messages fallback:', err.message);
  }
  return [];
}

function saveLocalMessages(messages) {
  try {
    const dir = path.dirname(LOCAL_MSG_FILE);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(LOCAL_MSG_FILE, JSON.stringify(messages, null, 2), 'utf8');
  } catch (err) {
    console.error('[DB] Error writing local messages fallback:', err.message);
  }
}

module.exports = { supabase, dbHelpers };
