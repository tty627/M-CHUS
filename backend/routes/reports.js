const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// Report reasons
const REPORT_REASONS = [
  '垃圾广告',
  '不实信息',
  '违规内容',
  '骚扰行为',
  '其他'
];

// Submit a report
router.post('/:postId', authenticateToken, requireProfileCompletion, [
  body('reason').isIn(REPORT_REASONS).withMessage('Invalid report reason'),
  body('description').optional().trim()
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { postId } = req.params;
  const { reason, description } = req.body;

  try {
    // Check if post exists
    const postResult = await pool.query('SELECT id FROM posts WHERE id = $1', [postId]);
    if (postResult.rows.length === 0) {
      return res.status(404).json({ error: 'Post not found' });
    }

    // Check if user already reported this post
    const existingReport = await pool.query(
      'SELECT id FROM reports WHERE post_id = $1 AND reporter_id = $2',
      [postId, req.user.userId]
    );

    if (existingReport.rows.length > 0) {
      return res.status(400).json({ error: '你已经举报过该内容' });
    }

    // Insert report
    const result = await pool.query(
      `INSERT INTO reports (reporter_id, post_id, reason, description)
       VALUES ($1, $2, $3, $4)
       RETURNING id, reason, description, status, created_at`,
      [req.user.userId, postId, reason, description || null]
    );

    res.status(201).json({
      message: '举报已提交，我们会尽快处理',
      report: result.rows[0]
    });
  } catch (error) {
    console.error('Submit report error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get all reports (admin only)
router.get('/admin/all', authenticateToken, async (req, res) => {
  try {
    // Check if user is admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    if (!userResult.rows[0]?.is_admin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { status } = req.query;
    let whereClause = '';
    const params = [];

    if (status) {
      whereClause = 'WHERE r.status = $1';
      params.push(status);
    }

    const result = await pool.query(
      `SELECT 
        r.id, r.reason, r.description, r.status, r.created_at, r.reviewed_at,
        r.post_id,
        p.content as post_content,
        p.images as post_images,
        p.budget as post_budget,
        reporter.id as reporter_id, reporter.nickname as reporter_nickname,
        author.id as author_id, author.nickname as author_nickname,
        reviewer.nickname as reviewer_nickname
       FROM reports r
       JOIN posts p ON r.post_id = p.id
       LEFT JOIN users reporter ON r.reporter_id = reporter.id
       LEFT JOIN users author ON p.user_id = author.id
       LEFT JOIN users reviewer ON r.reviewed_by = reviewer.id
       ${whereClause}
       ORDER BY r.created_at DESC`,
      params
    );

    const reports = result.rows.map(r => ({
      id: r.id,
      reason: r.reason,
      description: r.description,
      status: r.status,
      createdAt: r.created_at,
      reviewedAt: r.reviewed_at,
      post: {
        id: r.post_id,
        content: r.post_content,
        images: r.post_images || [],
        budget: r.post_budget,
        author: {
          id: r.author_id,
          nickname: r.author_nickname
        }
      },
      reporter: {
        id: r.reporter_id,
        nickname: r.reporter_nickname
      },
      reviewerNickname: r.reviewer_nickname
    }));

    res.json({ reports, reasons: REPORT_REASONS });
  } catch (error) {
    console.error('Get reports error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Review a report (admin only)
router.put('/admin/:reportId', authenticateToken, [
  body('status').isIn(['approved', 'rejected']).withMessage('Status must be approved or rejected')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  try {
    // Check if user is admin
    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    if (!userResult.rows[0]?.is_admin) {
      return res.status(403).json({ error: 'Admin access required' });
    }

    const { reportId } = req.params;
    const { status } = req.body;

    // Get report info
    const reportResult = await pool.query('SELECT post_id, status FROM reports WHERE id = $1', [reportId]);
    if (reportResult.rows.length === 0) {
      return res.status(404).json({ error: 'Report not found' });
    }

    if (reportResult.rows[0].status !== 'pending') {
      return res.status(400).json({ error: '该举报已被处理' });
    }

    // Update report status
    await pool.query(
      'UPDATE reports SET status = $1, reviewed_by = $2, reviewed_at = NOW() WHERE id = $3',
      [status, req.user.userId, reportId]
    );

    // If approved, delete the post
    if (status === 'approved') {
      await pool.query('DELETE FROM posts WHERE id = $1', [reportResult.rows[0].post_id]);
    }

    res.json({
      message: status === 'approved' ? '举报已通过，帖子已删除' : '举报已驳回'
    });
  } catch (error) {
    console.error('Review report error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// Get report reasons (for frontend dropdown)
router.get('/reasons', authenticateToken, (req, res) => {
  res.json({ reasons: REPORT_REASONS });
});

module.exports = router;
