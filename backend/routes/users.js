const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Get user public profile
router.get('/:id/profile', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT id, nickname, avatar_url, grade, gender, bio, tags, created_at
       FROM users WHERE id = $1 AND profile_completed = TRUE`,
      [id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];

    // Count user's posts and participations
    const statsResult = await pool.query(
      `SELECT 
        (SELECT COUNT(*) FROM posts WHERE user_id = $1) as posts_count,
        (SELECT COUNT(*) FROM participations WHERE user_id = $1) as participations_count`,
      [id]
    );

    res.json({
      user: {
        id: user.id,
        nickname: user.nickname,
        avatarUrl: user.avatar_url,
        grade: user.grade,
        gender: user.gender,
        bio: user.bio,
        tags: user.tags,
        createdAt: user.created_at,
        postsCount: parseInt(statsResult.rows[0].posts_count),
        participationsCount: parseInt(statsResult.rows[0].participations_count)
      }
    });
  } catch (error) {
    console.error('Get user profile error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get user's posts
router.get('/:id/posts', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { id } = req.params;

  try {
    const result = await pool.query(
      `SELECT 
        p.id, p.content, p.event_time, p.duration, p.location, p.target_people, p.tags, p.created_at,
        u.id as author_id, u.nickname, u.avatar_url, u.grade,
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
       WHERE p.user_id = $2
       ORDER BY p.created_at DESC`,
      [req.user.userId, id]
    );

    const posts = result.rows.map(post => ({
      id: post.id,
      content: post.content,
      eventTime: post.event_time,
      duration: post.duration,
      location: post.location,
      targetPeople: post.target_people,
      tags: post.tags,
      createdAt: post.created_at,
      author: {
        id: post.author_id,
        nickname: post.nickname,
        avatarUrl: post.avatar_url,
        grade: post.grade
      },
      hasParticipated: post.has_participated,
      participantsCount: post.participants_count
    }));

    res.json({ posts });
  } catch (error) {
    console.error('Get user posts error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
