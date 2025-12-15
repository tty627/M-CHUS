const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Submit feedback for a post (only checked-in users can rate)
router.post('/:postId', authenticateToken, requireProfileCompletion, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('content').optional().trim()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { postId } = req.params;
  const { rating, content } = req.body;

  try {
    // Check if post exists
    const postResult = await pool.query('SELECT id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if user has participated and checked in
    const participationResult = await pool.query(
      'SELECT checked_in FROM participations WHERE post_id = $1 AND user_id = $2',
      [postId, req.user.userId]
    );

    if (participationResult.rows.length === 0) {
      return res.status(403).json({ error: '你还没有参与此活动' });
    }

    if (!participationResult.rows[0].checked_in) {
      return res.status(403).json({ error: '请先完成签到后再评价' });
    }

    // Check if already submitted feedback
    const existingFeedback = await pool.query(
      'SELECT id FROM feedbacks WHERE post_id = $1 AND user_id = $2 AND feedback_type = $3',
      [postId, req.user.userId, 'activity']
    );

    if (existingFeedback.rows.length > 0) {
      // Update existing feedback
      await pool.query(
        'UPDATE feedbacks SET rating = $1, content = $2 WHERE post_id = $3 AND user_id = $4 AND feedback_type = $5',
        [rating, content || null, postId, req.user.userId, 'activity']
      );
      return res.json({ message: '评价已更新' });
    }

    // Insert new feedback
    const result = await pool.query(
      `INSERT INTO feedbacks (post_id, user_id, rating, content, feedback_type)
       VALUES ($1, $2, $3, $4, 'activity')
       RETURNING id, rating, content, created_at`,
      [postId, req.user.userId, rating, content || null]
    );

    res.status(201).json({
      message: '评价提交成功',
      feedback: result.rows[0]
    });
  } catch (error) {
    console.error('Submit feedback error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get feedbacks for a post
router.get('/:postId', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { postId } = req.params;

  try {
    // Get feedbacks with user info
    const result = await pool.query(
      `SELECT 
        f.id, f.rating, f.content, f.created_at,
        u.id as user_id, u.nickname, u.avatar_url
       FROM feedbacks f
       JOIN users u ON f.user_id = u.id
       WHERE f.post_id = $1 AND f.feedback_type = 'activity'
       ORDER BY f.created_at DESC`,
      [postId]
    );

    // Calculate average rating
    const avgResult = await pool.query(
      `SELECT AVG(rating) as avg_rating, COUNT(*) as count
       FROM feedbacks WHERE post_id = $1 AND feedback_type = 'activity'`,
      [postId]
    );

    const feedbacks = result.rows.map(f => ({
      id: f.id,
      rating: f.rating,
      content: f.content,
      createdAt: f.created_at,
      user: {
        id: f.user_id,
        nickname: f.nickname,
        avatarUrl: f.avatar_url
      }
    }));

    // Check if current user has submitted feedback
    const userFeedback = await pool.query(
      'SELECT id, rating, content FROM feedbacks WHERE post_id = $1 AND user_id = $2 AND feedback_type = $3',
      [postId, req.user.userId, 'activity']
    );

    res.json({
      feedbacks,
      avgRating: avgResult.rows[0].avg_rating ? parseFloat(avgResult.rows[0].avg_rating).toFixed(1) : null,
      totalCount: parseInt(avgResult.rows[0].count),
      userFeedback: userFeedback.rows[0] || null
    });
  } catch (error) {
    console.error('Get feedbacks error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Submit platform feedback
router.post('/platform', authenticateToken, requireProfileCompletion, [
  body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
  body('content').trim().notEmpty().withMessage('Content is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { rating, content } = req.body;

  try {
    const result = await pool.query(
      `INSERT INTO feedbacks (user_id, rating, content, feedback_type)
       VALUES ($1, $2, $3, 'platform')
       RETURNING id, rating, content, created_at`,
      [req.user.userId, rating, content]
    );

    res.status(201).json({
      message: '感谢你的反馈！',
      feedback: result.rows[0]
    });
  } catch (error) {
    console.error('Submit platform feedback error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get platform feedbacks (admin only)
router.get('/platform/all', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    if (!userResult.rows[0]?.is_admin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const result = await pool.query(
      `SELECT 
        f.id, f.rating, f.content, f.created_at,
        u.id as user_id, u.nickname, u.email
       FROM feedbacks f
       JOIN users u ON f.user_id = u.id
       WHERE f.feedback_type = 'platform'
       ORDER BY f.created_at DESC`
    );

    const feedbacks = result.rows.map(f => ({
      id: f.id,
      rating: f.rating,
      content: f.content,
      createdAt: f.created_at,
      user: {
        id: f.user_id,
        nickname: f.nickname,
        email: f.email
      }
    }));

    res.json({ feedbacks });
  } catch (error) {
    console.error('Get platform feedbacks error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
