const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Get comments for a post
router.get('/posts/:postId/comments', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { postId } = req.params;
  
  try {
    const result = await pool.query(
      `SELECT c.id, c.content, c.created_at,
        u.id as user_id, u.nickname, u.avatar_url
       FROM comments c
       JOIN users u ON c.user_id = u.id
       WHERE c.post_id = $1
       ORDER BY c.created_at ASC`,
      [postId]
    );

    const comments = result.rows.map(c => ({
      id: c.id,
      content: c.content,
      createdAt: c.created_at,
      author: {
        id: c.user_id,
        nickname: c.nickname,
        avatarUrl: c.avatar_url
      }
    }));

    res.json({ comments });
  } catch (error) {
    console.error('Get comments error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Add comment to a post
router.post('/posts/:postId/comments', authenticateToken, requireProfileCompletion, [
  body('content').trim().notEmpty().withMessage('Comment content is required')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { postId } = req.params;
  const { content } = req.body;

  try {
    // Check if post exists and get post owner
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const postOwnerId = postResult.rows[0].user_id;

    // Insert comment
    const result = await pool.query(
      `INSERT INTO comments (post_id, user_id, content)
       VALUES ($1, $2, $3)
       RETURNING id, content, created_at`,
      [postId, req.user.userId, content]
    );

    // Get commenter info
    const userResult = await pool.query(
      'SELECT nickname, avatar_url FROM users WHERE id = $1',
      [req.user.userId]
    );

    const comment = {
      id: result.rows[0].id,
      content: result.rows[0].content,
      createdAt: result.rows[0].created_at,
      author: {
        id: req.user.userId,
        nickname: userResult.rows[0].nickname,
        avatarUrl: userResult.rows[0].avatar_url
      }
    };

    // Create notification for post owner (if not commenting on own post)
    if (postOwnerId !== req.user.userId) {
      await pool.query(
        `INSERT INTO notifications (user_id, type, content, related_post_id, related_user_id)
         VALUES ($1, $2, $3, $4, $5)`,
        [postOwnerId, 'comment', `${userResult.rows[0].nickname} 评论了你的帖子`, postId, req.user.userId]
      );
    }

    res.status(201).json({ message: 'Comment added', comment });
  } catch (error) {
    console.error('Add comment error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Delete comment (owner or admin only)
router.delete('/comments/:id', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { id } = req.params;

  try {
    // Get comment and check permissions
    const commentResult = await pool.query('SELECT user_id FROM comments WHERE id = $1', [id]);
    if (commentResult.rows.length === 0) {
      return res.status(404).json({ error: 'Comment not found' });
    }

    const commentOwnerId = commentResult.rows[0].user_id;

    // Check if user is owner or admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin || false;
    const isOwner = commentOwnerId === req.user.userId;

    if (!isOwner && !isAdmin) {
      return res.status(403).json({ error: 'Not authorized to delete this comment' });
    }

    await pool.query('DELETE FROM comments WHERE id = $1', [id]);
    res.json({ message: 'Comment deleted' });
  } catch (error) {
    console.error('Delete comment error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
