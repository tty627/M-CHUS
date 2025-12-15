const express = require('express');
const { body, validationResult } = require('express-validator');
const pool = require('../config/database');
const { authenticateToken, requireProfileCompletion } = require('../middleware/auth');

const router = express.Router();

// 板块分类
const CATEGORIES = [
  { id: 'general', name: '💬 综合讨论', description: '日常交流' }
];

// 获取板块分类列表
router.get('/categories', (req, res) => {
  res.json({ categories: CATEGORIES });
});

// 获取帖子列表
router.get('/topics', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { category, page = 1, limit = 20 } = req.query;
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(50, Math.max(1, parseInt(limit, 10) || 20));
  const offset = (pageNum - 1) * limitNum;

  try {
    let query = `
      SELECT 
        t.id, t.category, t.title, t.content, t.views, t.is_pinned,
        t.created_at, t.updated_at, t.user_id,
        u.nickname, u.avatar_url,
        (SELECT COUNT(*) FROM forum_replies r WHERE r.topic_id = t.id) as reply_count
      FROM forum_topics t
      JOIN users u ON u.id = t.user_id
    `;
    const params = [];
    
    if (category) {
      query += ` WHERE t.category = $1`;
      params.push(category);
    }
    
    query += ` ORDER BY t.is_pinned DESC, t.updated_at DESC`;
    query += ` LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
    params.push(limitNum, offset);

    const result = await pool.query(query, params);

    // 获取总数
    let countQuery = 'SELECT COUNT(*) FROM forum_topics';
    const countParams = [];
    if (category) {
      countQuery += ' WHERE category = $1';
      countParams.push(category);
    }
    const countResult = await pool.query(countQuery, countParams);
    const total = parseInt(countResult.rows[0].count);

    const topics = result.rows.map(t => ({
      id: t.id,
      category: t.category,
      title: t.title,
      content: t.content.length > 100 ? t.content.substring(0, 100) + '...' : t.content,
      views: t.views,
      isPinned: t.is_pinned,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      replyCount: parseInt(t.reply_count),
      author: {
        id: t.user_id,
        nickname: t.nickname,
        avatarUrl: t.avatar_url
      }
    }));

    res.json({ 
      topics, 
      pagination: {
        page: pageNum,
        limit: limitNum,
        total,
        totalPages: Math.ceil(total / limitNum)
      }
    });
  } catch (error) {
    console.error('Get topics error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// 获取帖子详情及回复
router.get('/topics/:id', authenticateToken, requireProfileCompletion, async (req, res) => {
  const { id } = req.params;

  try {
    // 增加浏览量
    await pool.query('UPDATE forum_topics SET views = views + 1 WHERE id = $1', [id]);

    // 获取帖子详情
    const topicResult = await pool.query(`
      SELECT 
        t.id, t.category, t.title, t.content, t.views, t.is_pinned,
        t.created_at, t.updated_at, t.user_id,
        u.nickname, u.avatar_url
      FROM forum_topics t
      JOIN users u ON u.id = t.user_id
      WHERE t.id = $1
    `, [id]);

    if (topicResult.rows.length === 0) {
      return res.status(404).json({ error: '帖子不存在' });
    }

    const t = topicResult.rows[0];

    // 获取回复列表
    const repliesResult = await pool.query(`
      SELECT 
        r.id, r.content, r.created_at, r.user_id,
        u.nickname, u.avatar_url
      FROM forum_replies r
      JOIN users u ON u.id = r.user_id
      WHERE r.topic_id = $1
      ORDER BY r.created_at ASC
    `, [id]);

    const topic = {
      id: t.id,
      category: t.category,
      title: t.title,
      content: t.content,
      views: t.views,
      isPinned: t.is_pinned,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      author: {
        id: t.user_id,
        nickname: t.nickname,
        avatarUrl: t.avatar_url
      }
    };

    const replies = repliesResult.rows.map(r => ({
      id: r.id,
      content: r.content,
      createdAt: r.created_at,
      author: {
        id: r.user_id,
        nickname: r.nickname,
        avatarUrl: r.avatar_url
      }
    }));

    res.json({ topic, replies });
  } catch (error) {
    console.error('Get topic detail error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// 发布新帖子
router.post('/topics', authenticateToken, requireProfileCompletion, [
  body('category').notEmpty().withMessage('请选择板块'),
  body('title').trim().notEmpty().withMessage('标题不能为空').isLength({ max: 200 }).withMessage('标题最多200字'),
  body('content').trim().notEmpty().withMessage('内容不能为空')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { category, title, content } = req.body;

  // 验证板块是否存在
  if (!CATEGORIES.find(c => c.id === category)) {
    return res.status(400).json({ error: '无效的板块' });
  }

  try {
    const result = await pool.query(`
      INSERT INTO forum_topics (user_id, category, title, content)
      VALUES ($1, $2, $3, $4)
      RETURNING id, category, title, content, views, is_pinned, created_at, updated_at
    `, [req.user.userId, category, title, content]);

    const t = result.rows[0];

    // 获取作者信息
    const userResult = await pool.query('SELECT nickname, avatar_url FROM users WHERE id = $1', [req.user.userId]);
    const user = userResult.rows[0];

    const topic = {
      id: t.id,
      category: t.category,
      title: t.title,
      content: t.content,
      views: t.views,
      isPinned: t.is_pinned,
      createdAt: t.created_at,
      updatedAt: t.updated_at,
      replyCount: 0,
      author: {
        id: req.user.userId,
        nickname: user.nickname,
        avatarUrl: user.avatar_url
      }
    };

    res.status(201).json({ topic });
  } catch (error) {
    console.error('Create topic error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// 删除帖子
router.delete('/topics/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // 检查权限（作者或管理员）
    const checkResult = await pool.query('SELECT user_id FROM forum_topics WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: '帖子不存在' });
    }

    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin;
    const isAuthor = checkResult.rows[0].user_id === req.user.userId;

    if (!isAdmin && !isAuthor) {
      return res.status(403).json({ error: '无权删除此帖子' });
    }

    await pool.query('DELETE FROM forum_topics WHERE id = $1', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete topic error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// 发布回复
router.post('/topics/:id/replies', authenticateToken, requireProfileCompletion, [
  body('content').trim().notEmpty().withMessage('回复内容不能为空')
], async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }

  const { id } = req.params;
  const { content } = req.body;

  try {
    // 检查帖子是否存在
    const topicCheck = await pool.query('SELECT id, user_id FROM forum_topics WHERE id = $1', [id]);
    if (topicCheck.rows.length === 0) {
      return res.status(404).json({ error: '帖子不存在' });
    }

    // 插入回复
    const result = await pool.query(`
      INSERT INTO forum_replies (topic_id, user_id, content)
      VALUES ($1, $2, $3)
      RETURNING id, content, created_at
    `, [id, req.user.userId, content]);

    // 更新帖子的 updated_at
    await pool.query('UPDATE forum_topics SET updated_at = CURRENT_TIMESTAMP WHERE id = $1', [id]);

    // 获取作者信息
    const userResult = await pool.query('SELECT nickname, avatar_url FROM users WHERE id = $1', [req.user.userId]);
    const user = userResult.rows[0];

    const reply = {
      id: result.rows[0].id,
      content: result.rows[0].content,
      createdAt: result.rows[0].created_at,
      author: {
        id: req.user.userId,
        nickname: user.nickname,
        avatarUrl: user.avatar_url
      }
    };

    // 如果回复的不是自己的帖子，创建通知
    const topicOwnerId = topicCheck.rows[0].user_id;
    if (topicOwnerId !== req.user.userId) {
      await pool.query(`
        INSERT INTO notifications (user_id, type, content, related_user_id)
        VALUES ($1, $2, $3, $4)
      `, [topicOwnerId, 'forum_reply', `${user.nickname} 回复了你的帖子`, req.user.userId]);
    }

    res.status(201).json({ reply });
  } catch (error) {
    console.error('Create reply error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

// 删除回复
router.delete('/replies/:id', authenticateToken, async (req, res) => {
  const { id } = req.params;

  try {
    // 检查权限
    const checkResult = await pool.query('SELECT user_id FROM forum_replies WHERE id = $1', [id]);
    if (checkResult.rows.length === 0) {
      return res.status(404).json({ error: '回复不存在' });
    }

    const userResult = await pool.query('SELECT is_admin FROM users WHERE id = $1', [req.user.userId]);
    const isAdmin = userResult.rows[0]?.is_admin;
    const isAuthor = checkResult.rows[0].user_id === req.user.userId;

    if (!isAdmin && !isAuthor) {
      return res.status(403).json({ error: '无权删除此回复' });
    }

    await pool.query('DELETE FROM forum_replies WHERE id = $1', [id]);
    res.json({ message: '删除成功' });
  } catch (error) {
    console.error('Delete reply error:', error);
    res.status(500).json({ error: 'Server error' });
  }
});

module.exports = router;
