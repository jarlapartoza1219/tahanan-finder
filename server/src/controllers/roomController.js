const fs = require('fs');
const path = require('path');
const { pool } = require('../config/db');
const AppError = require('../utils/AppError');
const { parseId, oneOf, str, toNumber, paging, pageInfo } = require('../utils/query');
const { ROOM_SIZES, roomTypeName } = require('../utils/roomSizes');
const { logActivity } = require('../utils/activityLog');
const { peso } = require('../utils/money');
const { UPLOAD_DIR } = require('../middleware/upload');

const PRIMARY_IMAGE = `(SELECT image_path FROM room_images ri
  WHERE ri.room_id = r.id ORDER BY ri.is_primary DESC, ri.id LIMIT 1)`;
// How many people currently live in the room (one active tenant = one bed)
const OCCUPANTS = `(SELECT COUNT(*) FROM tenants t WHERE t.room_id = r.id AND t.status = 'active')`;
const SORTS = { newest: 'r.id DESC', price_asc: 'r.price ASC', price_desc: 'r.price DESC' };
const MAX_IMAGES = 8;

const deleteFile = (imagePath) =>
  fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(imagePath))).catch(() => {});

async function findRoom(id) {
  const [rows] = await pool.query(`SELECT r.*, ${OCCUPANTS} AS occupants FROM rooms r WHERE r.id = ?`, [id]);
  if (!rows[0]) throw new AppError('Room not found.', 404);
  return rows[0];
}

// PUBLIC: search + filters (q, location, capacity, status, min_price, max_price, sort, page, limit)
// "status": vacant = has a free bed, occupied = full, maintenance
async function listRooms(req, res) {
  const p = paging(req.query);
  const where = [];
  const params = [];

  const q = str(req.query.q);
  if (q) { where.push('(r.title LIKE ? OR r.location LIKE ?)'); params.push(`%${q}%`, `%${q}%`); }

  const location = str(req.query.location, 150);
  if (location) { where.push('r.location = ?'); params.push(location); }

  const capacity = toNumber(req.query.capacity);
  if (ROOM_SIZES.includes(capacity)) { where.push('r.capacity = ?'); params.push(capacity); }

  const status = oneOf(req.query.status, ['vacant', 'occupied', 'maintenance']);
  if (status) { where.push('r.status = ?'); params.push(status); }

  const min = toNumber(req.query.min_price);
  if (min !== undefined) { where.push('r.price >= ?'); params.push(min); }

  const max = toNumber(req.query.max_price);
  if (max !== undefined) { where.push('r.price <= ?'); params.push(max); }

  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const orderBy = SORTS[oneOf(req.query.sort, Object.keys(SORTS)) || 'newest'];

  const [[{ total }]] = await pool.query(`SELECT COUNT(*) AS total FROM rooms r ${clause}`, params);
  const [rows] = await pool.query(
    `SELECT r.*, ${PRIMARY_IMAGE} AS image, ${OCCUPANTS} AS occupants FROM rooms r ${clause}
     ORDER BY ${orderBy} LIMIT ? OFFSET ?`,
    [...params, p.limit, p.offset]
  );

  res.json({ success: true, data: rows, pagination: pageInfo(p, total) });
}

async function listLocations(req, res) {
  const [rows] = await pool.query('SELECT DISTINCT location FROM rooms ORDER BY location');
  res.json({ success: true, data: rows.map((r) => r.location) });
}

// PUBLIC: one row per room type, with the cheapest per-person price and free beds
async function listRoomTypes(req, res) {
  const [rows] = await pool.query(`
    SELECT r.capacity,
           COUNT(*) AS rooms,
           MIN(r.price) AS from_price,
           COALESCE(SUM(CASE WHEN r.status = 'vacant' THEN r.capacity - COALESCE(occ.n, 0) ELSE 0 END), 0) AS beds_available
    FROM rooms r
    LEFT JOIN (SELECT room_id, COUNT(*) AS n FROM tenants WHERE status = 'active' GROUP BY room_id) occ
           ON occ.room_id = r.id
    WHERE r.status <> 'maintenance'
    GROUP BY r.capacity
    ORDER BY r.capacity`);
  res.json({ success: true, data: rows });
}

async function getRoom(req, res) {
  const room = await findRoom(parseId(req.params.id));
  const [images] = await pool.query(
    'SELECT id, image_path, is_primary FROM room_images WHERE room_id = ? ORDER BY is_primary DESC, id',
    [room.id]
  );
  res.json({ success: true, data: { ...room, images } });
}

async function createRoom(req, res) {
  const { title, description, location, price, capacity, status } = req.body;
  const [result] = await pool.query(
    `INSERT INTO rooms (title, description, location, price, capacity, status)
     VALUES (?, ?, ?, ?, ?, ?)`,
    // A brand-new room has no tenants, so it is either available or under maintenance
    [title, description || null, location, price, capacity, status === 'maintenance' ? 'maintenance' : 'vacant']
  );
  const room = await findRoom(result.insertId);
  await logActivity(req, {
    action: 'create', entity: 'room', entityId: room.id,
    description: `Created room "${room.title}" (${roomTypeName(room.capacity)}, ${peso(room.price)} per person)`,
  });
  res.status(201).json({ success: true, data: room });
}

async function updateRoom(req, res) {
  const id = parseId(req.params.id);
  const room = await findRoom(id);
  const { title, description, location, price, capacity, status } = req.body;

  if (capacity < room.occupants) {
    throw new AppError(
      `${room.occupants} tenant${room.occupants === 1 ? ' lives' : 's live'} in this room, so it cannot be smaller than that. Move tenants out first.`,
      409
    );
  }
  if (status === 'maintenance' && room.occupants > 0) {
    throw new AppError('This room has active tenants. Move them out before putting it under maintenance.', 409);
  }

  // "occupied" (full) is automatic: every bed is taken
  const nextStatus = status === 'maintenance' ? 'maintenance' : room.occupants >= capacity ? 'occupied' : 'vacant';

  await pool.query(
    `UPDATE rooms SET title=?, description=?, location=?, price=?, capacity=?, status=? WHERE id=?`,
    [title, description || null, location, price, capacity, nextStatus, id]
  );
  // Say exactly what changed, e.g. "price ₱3,800 -> ₱4,000"
  const changes = [];
  if (title !== room.title) changes.push(`name "${room.title}" -> "${title}"`);
  if (location !== room.location) changes.push(`location ${room.location} -> ${location}`);
  if (Number(price) !== Number(room.price)) changes.push(`price ${peso(room.price)} -> ${peso(price)}`);
  if (capacity !== room.capacity) changes.push(`type ${roomTypeName(room.capacity)} -> ${roomTypeName(capacity)}`);
  if (nextStatus !== room.status) changes.push(`status ${room.status} -> ${nextStatus}`);
  if ((description || null) !== (room.description || null)) changes.push('description');
  await logActivity(req, {
    action: 'update', entity: 'room', entityId: id,
    description: `Updated room "${title}"${changes.length ? `: ${changes.join(', ')}` : ' (no changes)'}`,
  });
  res.json({ success: true, data: await findRoom(id) });
}

async function deleteRoom(req, res) {
  const id = parseId(req.params.id);
  const room = await findRoom(id);
  const [images] = await pool.query('SELECT image_path FROM room_images WHERE room_id = ?', [id]);

  // Fails with 409 if a tenant record still references this room
  await pool.query('DELETE FROM rooms WHERE id = ?', [id]);
  await Promise.all(images.map((i) => deleteFile(i.image_path)));
  await logActivity(req, {
    action: 'delete', entity: 'room', entityId: id, description: `Deleted room "${room.title}"`,
  });
  res.json({ success: true, message: 'Room deleted.' });
}

async function addImages(req, res) {
  const id = parseId(req.params.id);
  const files = req.files;
  let room;
  try {
    room = await findRoom(id);
    const [[{ count }]] = await pool.query(
      'SELECT COUNT(*) AS count FROM room_images WHERE room_id = ?', [id]
    );
    if (count + files.length > MAX_IMAGES) {
      throw new AppError(`A room can have at most ${MAX_IMAGES} images.`, 400);
    }
    for (const [i, file] of files.entries()) {
      await pool.query(
        'INSERT INTO room_images (room_id, image_path, is_primary) VALUES (?, ?, ?)',
        [id, `/uploads/${file.filename}`, count === 0 && i === 0 ? 1 : 0]
      );
    }
  } catch (err) {
    await Promise.all(files.map((f) => fs.promises.unlink(f.path).catch(() => {})));
    throw err;
  }
  await logActivity(req, {
    action: 'update', entity: 'room', entityId: id,
    description: `Uploaded ${files.length} photo${files.length === 1 ? '' : 's'} to room "${room.title}"`,
  });
  res.status(201).json({ success: true, message: 'Images uploaded.' });
}

async function deleteImage(req, res) {
  const roomId = parseId(req.params.id);
  const imageId = parseId(req.params.imageId, 'image id');
  const [rows] = await pool.query(
    'SELECT * FROM room_images WHERE id = ? AND room_id = ?', [imageId, roomId]
  );
  const image = rows[0];
  if (!image) throw new AppError('Image not found.', 404);

  await pool.query('DELETE FROM room_images WHERE id = ?', [imageId]);
  await deleteFile(image.image_path);

  if (image.is_primary) {
    await pool.query(
      'UPDATE room_images SET is_primary = 1 WHERE room_id = ? ORDER BY id LIMIT 1', [roomId]
    );
  }
  await logActivity(req, {
    action: 'update', entity: 'room', entityId: roomId, description: `Deleted a photo of room #${roomId}`,
  });
  res.json({ success: true, message: 'Image deleted.' });
}

async function setPrimaryImage(req, res) {
  const roomId = parseId(req.params.id);
  const imageId = parseId(req.params.imageId, 'image id');
  const [[image]] = await pool.query(
    'SELECT id FROM room_images WHERE id = ? AND room_id = ?', [imageId, roomId]
  );
  if (!image) throw new AppError('Image not found.', 404);

  await pool.query('UPDATE room_images SET is_primary = (id = ?) WHERE room_id = ?', [imageId, roomId]);
  await logActivity(req, {
    action: 'update', entity: 'room', entityId: roomId, description: `Changed the main photo of room #${roomId}`,
  });
  res.json({ success: true, message: 'Primary image updated.' });
}

module.exports = {
  listRooms, listLocations, listRoomTypes, getRoom, createRoom, updateRoom, deleteRoom,
  addImages, deleteImage, setPrimaryImage,
};
