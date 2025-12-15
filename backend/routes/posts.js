const express = require('express');
const { body, validationResult } = require('express-validator');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Image upload config
const POST_IMAGE_DIR = path.join(__dirname, '..', 'uploads', 'posts');
fs.mkdirSync(POST_IMAGE_DIR, { recursive: true });

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, POST_IMAGE_DIR);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.png';
    cb(null, `${req.user.userId}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new Error('Only image files are allowed'));
    }
    cb(null, true);
  }
});

// Helper function to check if post is expired and should be locked
const checkAndLockExpiredPost = async (postId) => {
  const result = await pool.query(
    `UPDATE posts 
     SET is_locked = TRUE 
     WHERE id = $1 
       AND is_locked = FALSE 
       AND event_time IS NOT NULL 
       AND duration IS NOT NULL 
       AND (event_time + (duration || ' minutes')::interval) < NOW()
     RETURNING id`,
    [postId]
  );
  return result.rowCount > 0;
};

// Create a new post
router.post('/', authenticateToken, requireProfileCompletion, [
  body('content').trim().notEmpty().withMessage('Content is required'),
  body('eventTime').optional().isISO8601().withMessage('Invalid date format'),
  body('duration').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer (minutes)'),
  body('location').optional().trim(),
  body('targetPeople').optional().isInt({ min: 1 }).withMessage('Target people must be a positive integer'),
  body('budget').optional().isInt({ min: 0 }).withMessage('Budget must be a non-negative integer'),
  body('tags').optional().isArray(),
  body('images').optional().isArray()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { content, eventTime, duration, location, targetPeople, budget, tags, images } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO posts (user_id, content, event_time, duration, location, target_people, budget, tags, images)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       RETURNING id, user_id, content, event_time, duration, location, target_people, budget, tags, images, is_locked, created_at`,
      [req.user.userId, content, eventTime || null, duration || null, location || null, targetPeople || null, budget || null, tags || [], images || []]
    );

    res.status(201).json({
      message: 'Post created successfully',
      post: result.rows[0]
    });
  } catch (error) {
    console.error('Create post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Upload images for a post
router.post('/upload-images', authenticateToken, requireProfileCompletion, upload.array('images', 9), async (req, res) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No files uploaded' });
    }

    const imageUrls = req.files.map(file => `/uploads/posts/${file.filename}`);
    res.json({ imageUrls });
  } catch (error) {
    console.error('Upload images error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all posts (feed) with search and filter
router.get('/', authenticateToken, requireProfileCompletion, async (req, res) => {
  try {
    const { keyword, tags, location, dateFrom, dateTo } = req.query;
    
    // Build dynamic query
    let whereConditions = [];
    let params = [req.user.userId];
    let paramIndex = 2;

    if (keyword) {
      whereConditions.push(`(p.content ILIKE $${paramIndex} OR p.location ILIKE $${paramIndex})`);
      params.push(`%${keyword}%`);
      paramIndex++;
    }

    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : tags.split(',');
      whereConditions.push(`p.tags && $${paramIndex}::text[]`);
      params.push(tagArray);
      paramIndex++;
    }

    if (location) {
      whereConditions.push(`p.location ILIKE $${paramIndex}`);
      params.push(`%${location}%`);
      paramIndex++;
    }

    if (dateFrom) {
      whereConditions.push(`p.event_time >= $${paramIndex}`);
      params.push(dateFrom);
      paramIndex++;
    }

    if (dateTo) {
      whereConditions.push(`p.event_time <= $${paramIndex}`);
      params.push(dateTo);
      paramIndex++;
    }

    const whereClause = whereConditions.length > 0 ? `WHERE ${whereConditions.join(' AND ')}` : '';

    const result = await pool.query(
      `SELECT 
        p.id, p.content, p.event_time, p.duration, p.location, p.target_people, p.budget, p.tags, p.images, p.is_locked, p.created_at,
        u.id as author_id,
        u.nickname,
        u.avatar_url,
        u.grade,
        u.bio,
        u.tags as author_tags,
        EXISTS(
          SELECT 1 FROM participations 
          WHERE post_id = p.id AND user_id = $1
        ) as has_participated,
        (
          SELECT COUNT(*) FROM participations pa
          WHERE pa.post_id = p.id
        ) as participants_count,
        CASE 
          WHEN p.event_time IS NOT NULL AND p.duration IS NOT NULL 
          THEN (p.event_time + (p.duration || ' minutes')::interval) < NOW()
          ELSE FALSE
        END as is_expired
       FROM posts p
       JOIN users u ON p.user_id = u.id
       ${whereClause}
       ORDER BY p.created_at DESC`,
      params
    );

    // Transform data
    const posts = result.rows.map(post => ({
      id: post.id,
      content: post.content,
      eventTime: post.event_time,
      duration: post.duration,
      location: post.location,
      targetPeople: post.target_people,
      budget: post.budget,
      tags: post.tags,
      images: post.images || [],
      isLocked: post.is_locked || post.is_expired,
      createdAt: post.created_at,
      author: {
        id: post.author_id,
        nickname: post.nickname,
        avatarUrl: post.avatar_url,
        grade: post.grade,
        bio: post.bio,
        tags: post.author_tags
      },
      hasParticipated: post.has_participated,
      participantsCount: post.participants_count
    }));

    res.json({ posts });
  } catch (error) {
    console.error('Get posts error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get a single post by ID
router.get('/:id', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;

  try {
    const result = await pool.query(
      `SELECT 
        p.id, p.content, p.event_time, p.duration, p.location, p.target_people, p.tags, p.created_at,
        u.nickname,
        u.real_name,
        u.avatar_url,
        EXISTS(
          SELECT 1 FROM participations 
          WHERE post_id = p.id AND user_id = $1
        ) as has_participated,
        (
          SELECT COUNT(*) FROM participations pa
          WHERE pa.post_id = p.id
        ) as participants_count
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = $2`,
      [req.user.userId, postId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const post = result.rows[0];
    res.json({
      post: {
        id: post.id,
        content: post.content,
        eventTime: post.event_time,
        duration: post.duration,
        location: post.location,
        targetPeople: post.target_people,
        tags: post.tags,
        createdAt: post.created_at,
        author: {
          nickname: post.nickname,
          realName: post.has_participated ? post.real_name : null,
          avatarUrl: post.avatar_url
        },
        hasParticipated: post.has_participated,
        participantsCount: post.participants_count
      }
    });
  } catch (error) {
    console.error('Get post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Participate in a post
router.post('/:id/participate', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;

  try {
    // Check if post exists and get owner
    const postCheck = await pool.query(
      `SELECT id, user_id, is_locked, event_time, duration,
        CASE 
          WHEN event_time IS NOT NULL AND duration IS NOT NULL 
          THEN (event_time + (duration || ' minutes')::interval) < NOW()
          ELSE FALSE
        END as is_expired
       FROM posts WHERE id = $1`,
      [postId]
    );
    if (postCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const initialPostData = postCheck.rows[0];
    
    // Check if post is locked or expired
    if (initialPostData.is_locked || initialPostData.is_expired) {
      return res.status(400).json({ error: '活动已结束，无法参与' });
    }

    const postOwnerId = initialPostData.user_id;

    // Insert participation (will fail if already participated due to UNIQUE constraint)
    try {
      await pool.query(
        'INSERT INTO participations (post_id, user_id) VALUES ($1, $2)',
        [postId, req.user.userId]
      );
    } catch (error) {
      if (error.code === '23505') { // Unique violation
        return res.status(400).json({ error: 'Already participated in this post' });
      }
      throw error;
    }

    // Create notification for post owner (if not participating in own post)
    if (postOwnerId !== req.user.userId) {
      const userResult = await pool.query('SELECT nickname FROM users WHERE id = $1', [req.user.userId]);
      await pool.query(
        `INSERT INTO notifications (user_id, type, content, related_post_id, related_user_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [postOwnerId, 'participate', `${userResult.rows[0].nickname} 参与了你的活动`, postId, req.user.userId]
      );
    }

    // Get updated post with real name revealed
    const result = await pool.query(
      `SELECT 
        p.id, p.content, p.event_time, p.duration, p.location, p.target_people, p.tags, p.created_at,
        u.nickname,
        u.real_name,
        u.avatar_url,
        (
          SELECT COUNT(*) FROM participations pa
          WHERE pa.post_id = p.id
        ) as participants_count
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = $1`,
      [postId]
    );

    const post = result.rows[0];
    res.json({
      message: 'Successfully participated',
      post: {
        id: post.id,
        content: post.content,
        eventTime: post.event_time,
        duration: post.duration,
        location: post.location,
        targetPeople: post.target_people,
        tags: post.tags,
        createdAt: post.created_at,
        author: {
          nickname: post.nickname,
          realName: post.real_name, // Now revealed
          avatarUrl: post.avatar_url
        },
        hasParticipated: true,
        participantsCount: post.participants_count
      }
    });
  } catch (error) {
    console.error('Participate error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get participants of a post (participants / owner / admin)
router.get('/:id/participants', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;

  try {
    // Check permissions: participant, post owner, or admin
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;

    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;
    const isOwner = postOwnerId === req.user.userId;

    if (!isOwner && !isAdmin) {
      const participationCheck = await pool.query(
        'SELECT 1 FROM participations WHERE post_id = $1 AND user_id = $2',
        [postId, req.user.userId]
      );

      if (participationCheck.rows.length === 0) {
        return res.status(403).json({ error: '你必须先参与活动才能查看参与者列表' });
      }
    }

    // Get all participants
    const result = await pool.query(
      `SELECT u.id, u.nickname, u.avatar_url, u.grade, u.bio, u.tags
       FROM participations pa
       JOIN users u ON pa.user_id = u.id
       WHERE pa.post_id = $1
       ORDER BY pa.participated_at ASC`,
      [postId]
    );

    const participants = result.rows.map(p => ({
      id: p.id,
      nickname: p.nickname,
      avatarUrl: p.avatar_url,
      grade: p.grade,
      bio: p.bio,
      tags: p.tags
    }));

    res.json({ participants });
  } catch (error) {
    console.error('Get participants error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Cancel participation in a post
router.delete('/:id/participate', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;

  try {
    // Remove participation record
    const deleteResult = await pool.query(
      'DELETE FROM participations WHERE post_id = $1 AND user_id = $2 RETURNING id',
      [postId, req.user.userId]
    );

    if (deleteResult.rowCount === 0) {
      return res.status(400).json({ error: 'Not participating in this post' });
    }

    // Get updated post after cancellation
    const result = await pool.query(
      `SELECT 
        p.id, p.content, p.event_time, p.duration, p.location, p.target_people, p.tags, p.created_at,
        u.nickname,
        u.avatar_url,
        (
          SELECT COUNT(*) FROM participations pa
          WHERE pa.post_id = p.id
        ) as participants_count
       FROM posts p
       JOIN users u ON p.user_id = u.id
       WHERE p.id = $1`,
      [postId]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const post = result.rows[0];
    res.json({
      message: 'Participation cancelled',
      post: {
        id: post.id,
        content: post.content,
        eventTime: post.event_time,
        duration: post.duration,
        location: post.location,
        targetPeople: post.target_people,
        tags: post.tags,
        createdAt: post.created_at,
        author: {
          nickname: post.nickname,
          realName: null,
          avatarUrl: post.avatar_url
        },
        hasParticipated: false,
        participantsCount: post.participants_count
      }
    });
  } catch (error) {
    console.error('Cancel participation error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete a post (owner or admin only)
router.delete('/:id', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;

  try {
    // Get post and check permissions
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;

    // Check if user is owner or admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;
    const isOwner = postOwnerId === req.user.userId;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to delete this post' });
    }

    await pool.query('DELETE FROM posts WHERE id = $1', [postId]);
    res.json({ message: 'Post deleted successfully' });
  } catch (error) {
    console.error('Delete post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Update a post (owner or admin only)
router.put('/:id', authenticateToken, requireProfileCompletion, [
  body('content').optional().trim().notEmpty().withMessage('Content cannot be empty'),
  body('eventTime').optional().isISO8601().withMessage('Invalid date format'),
  body('duration').optional().isInt({ min: 1 }).withMessage('Duration must be a positive integer (minutes)'),
  body('location').optional().trim(),
  body('targetPeople').optional().isInt({ min: 1 }).withMessage('Target people must be a positive integer'),
  body('tags').optional().isArray()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const postId = req.params.id;
  const { content, eventTime, duration, location, targetPeople, tags } = req.body;

  try {
    // Get post and check permissions
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;

    // Check if user is owner or admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;
    const isOwner = postOwnerId === req.user.userId;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to edit this post' });
    }

    // Build update query dynamically
    const updates = [];
    const values = [];
    let paramCount = 1;

    if (content !== undefined) {
      updates.push(`content = $${paramCount++}`);
      values.push(content);
    }
    if (eventTime !== undefined) {
      updates.push(`event_time = $${paramCount++}`);
      values.push(eventTime || null);
    }
    if (duration !== undefined) {
      updates.push(`duration = $${paramCount++}`);
      values.push(duration || null);
    }
    if (location !== undefined) {
      updates.push(`location = $${paramCount++}`);
      values.push(location || null);
    }
    if (targetPeople !== undefined) {
      updates.push(`target_people = $${paramCount++}`);
      values.push(targetPeople || null);
    }
    if (tags !== undefined) {
      updates.push(`tags = $${paramCount++}`);
      values.push(tags);
    }
    if (req.body.budget !== undefined) {
      updates.push(`budget = $${paramCount++}`);
      values.push(req.body.budget || null);
    }
    if (req.body.images !== undefined) {
      updates.push(`images = $${paramCount++}`);
      values.push(req.body.images || []);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    values.push(postId);
    const result = await pool.query(
      `UPDATE posts SET ${updates.join(', ')} WHERE id = $${paramCount} RETURNING *`,
      values
    );

    res.json({ message: 'Post updated successfully', post: result.rows[0] });
  } catch (error) {
    console.error('Update post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Lock/Unlock a post (owner or admin only)
router.put('/:id/lock', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;
  const { locked } = req.body;

  try {
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;
    const isOwner = postOwnerId === req.user.userId;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to lock/unlock this post' });
    }

    await pool.query('UPDATE posts SET is_locked = $1 WHERE id = $2', [locked, postId]);
    res.json({ message: locked ? 'Post locked' : 'Post unlocked' });
  } catch (error) {
    console.error('Lock post error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Kick a participant (owner or admin only)
router.delete('/:id/participants/:userId', authenticateToken, requireProfileCompletion, async (req, res) => {
  const postId = req.params.id;
  const targetUserId = parseInt(req.params.userId);

  try {
    // Get post and check permissions
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;

    // Check if user is owner or admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;
    const isOwner = postOwnerId === req.user.userId;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to kick participants' });
    }

    // Remove participation
    const deleteResult = await pool.query(
      'DELETE FROM participations WHERE post_id = $1 AND user_id = $2 RETURNING id',
      [postId, targetUserId]
    );

    if (deleteResult.rowCount === 0) {
      return res.status(404).json({ error: 'Participant not found' });
    }

    res.json({ message: 'Participant removed successfully' });
  } catch (error) {
    console.error('Kick participant error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
