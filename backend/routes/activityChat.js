const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Get messages for an activity (participants / owner / admin)
router.get('/:postId', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { postId } = req.params;

  try {
    // Check permissions: participant, post owner, or admin
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;
    const isOwner = postOwnerId === req.user.userId;

    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;

    const participationCheck = await pool.query(
      'SELECT 1 FROM participations WHERE post_id = $1 AND user_id = $2',
      [postId, req.user.userId]
    );
    const hasParticipated = participationCheck.rows.length > 0;

    if (!isOwner && !isAdmin && !hasParticipated) {
      return res.status(403).json({ error: '只有参与者可以查看群聊' });
    }

    // Get messages with user info
    const result = await pool.query(
      `SELECT 
        m.id, m.content, m.created_at,
        u.id as user_id, u.nickname, u.avatar_url
       FROM activity_messages m
       JOIN users u ON m.user_id = u.id
       WHERE m.post_id = $1
       ORDER BY m.created_at ASC`,
      [postId]
    );

    const messages = result.rows.map(m => ({
      id: m.id,
      content: m.content,
      createdAt: m.created_at,
      userId: m.user_id,
      user: {
        id: m.user_id,
        nickname: m.nickname,
        avatarUrl: m.avatar_url
      }
    }));

    res.json({ messages });
  } catch (error) {
    console.error('Get activity messages error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Send a message to activity chat (participants / owner / admin)
router.post('/:postId', authenticateToken, requireProfileCompletion, [
  body('content').trim().notEmpty().withMessage('Message content is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { postId } = req.params;
  const { content } = req.body;

  try {
    // Check permissions: participant, post owner, or admin
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;
    const isOwner = postOwnerId === req.user.userId;

    const adminResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = adminResult.rows[0]?.is_admin || false;

    const participationCheck = await pool.query(
      'SELECT 1 FROM participations WHERE post_id = $1 AND user_id = $2',
      [postId, req.user.userId]
    );
    const hasParticipated = participationCheck.rows.length > 0;

    if (!isOwner && !isAdmin && !hasParticipated) {
      return res.status(403).json({ error: '只有参与者可以发送消息' });
    }

    // Insert message
    const result = await pool.query(
      `INSERT INTO activity_messages (post_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, content, created_at`,
      [postId, req.user.userId, content]
    );

    // Get user info
    const userResult = await pool.query(
      'SELECT id, nickname, avatar_url FROM users WHERE id = $1',
      [req.user.userId]
    );

    const message = {
      id: result.rows[0].id,
      content: result.rows[0].content,
      createdAt: result.rows[0].created_at,
      userId: req.user.userId,
      user: {
        id: userResult.rows[0].id,
        nickname: userResult.rows[0].nickname,
        avatarUrl: userResult.rows[0].avatar_url
      }
    };

    res.status(201).json({ message });
  } catch (error) {
    console.error('Send activity message error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
