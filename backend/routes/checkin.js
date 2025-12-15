const express = require('express');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Generate a 6-digit verification code for a post (owner only)
router.post('/:postId/generate', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { postId } = req.params;

  try {
    // Check if user is the post owner
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    if (postResult.rows[0].user_id !== req.user.userId) {
      return res.status(403).json({ error: '只有活动发布者可以生成签到码' });
    }

    // Generate 6-digit code
    const code = String(Math.floor(100000 + Math.random() * 900000));
    const expiresAt = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

    // Delete old codes for this post
    await pool.query('DELETE FROM checkins WHERE post_id = $1', [postId]);

    // Insert new code
    await pool.query(
      'INSERT INTO checkins (post_id, verification_code, expires_at) VALUES ($1, $2, $3)',
      [postId, code, expiresAt]
    );

    res.json({
      code,
      expiresAt,
      message: '签到码已生成，有效期30分钟'
    });
  } catch (error) {
    console.error('Generate checkin code error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Verify checkin code (participant only)
router.post('/:postId/verify', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { postId } = req.params;
  const { code } = req.body;

  if (!code) {
    return res.status(400).json({ error: '请输入签到码' });
  }

  try {
    // Check if user has participated
    const participationResult = await pool.query(
      'SELECT id, checked_in FROM participations WHERE post_id = $1 AND user_id = $2',
      [postId, req.user.userId]
    );

    if (participationResult.rows.length === 0) {
      return res.status(403).json({ error: '你还没有参与此活动' });
    }

    if (participationResult.rows[0].checked_in) {
      return res.status(400).json({ error: '你已经签到过了' });
    }

    // Check verification code
    const checkinResult = await pool.query(
      `SELECT * FROM checkins 
       WHERE post_id = $1 AND verification_code = $2 AND expires_at > NOW()`,
      [postId, code]
    );

    if (checkinResult.rows.length === 0) {
      return res.status(400).json({ error: '签到码无效或已过期' });
    }

    // Update participation record
    await pool.query(
      'UPDATE participations SET checked_in = TRUE, checked_in_at = NOW() WHERE post_id = $1 AND user_id = $2',
      [postId, req.user.userId]
    );

    res.json({ message: '签到成功！' });
  } catch (error) {
    console.error('Verify checkin error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get checkin status for a post
router.get('/:postId/status', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { postId } = req.params;

  try {
    // Get post owner info
    const postResult = await pool.query('SELECT user_id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    const isOwner = postResult.rows[0].user_id === req.user.userId;

    // Get current user's participation and checkin status
    const participationResult = await pool.query(
      'SELECT checked_in, checked_in_at FROM participations WHERE post_id = $1 AND user_id = $2',
      [postId, req.user.userId]
    );

    const hasParticipated = participationResult.rows.length > 0;
    const checkedIn = participationResult.rows[0]?.checked_in || false;
    const checkedInAt = participationResult.rows[0]?.checked_in_at || null;

    // Get active checkin code info (for owner)
    let activeCode = null;
    if (isOwner) {
      const codeResult = await pool.query(
        'SELECT verification_code, expires_at FROM checkins WHERE post_id = $1 AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1',
        [postId]
      );
      if (codeResult.rows.length > 0) {
        activeCode = {
          code: codeResult.rows[0].verification_code,
          expiresAt: codeResult.rows[0].expires_at
        };
      }
    }

    // Get checkin statistics (for owner)
    let stats = null;
    if (isOwner) {
      const statsResult = await pool.query(
        `SELECT 
          COUNT(*) as total_participants,
          COUNT(*) FILTER (WHERE checked_in = TRUE) as checked_in_count
         FROM participations WHERE post_id = $1`,
        [postId]
      );
      stats = {
        totalParticipants: parseInt(statsResult.rows[0].total_participants),
        checkedInCount: parseInt(statsResult.rows[0].checked_in_count)
      };
    }

    res.json({
      isOwner,
      hasParticipated,
      checkedIn,
      checkedInAt,
      activeCode,
      stats
    });
  } catch (error) {
    console.error('Get checkin status error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
