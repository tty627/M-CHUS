import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { forumAPI } from '../utils/api';

const CATEGORIES = [
  { id: 'general', name: '💬 综合讨论', description: '日常交流' }
];

const Forum = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  
  const [topics, setTopics] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState(null);
  const [pagination, setPagination] = useState({ page: 1, totalPages: 1 });
  
  // 发帖弹窗
  const [createModal, setCreateModal] = useState(false);
  const [newTopic, setNewTopic] = useState({ category: 'general', title: '', content: '' });
  const [createLoading, setCreateLoading] = useState(false);

  useEffect(() => {
    loadTopics();
  }, [selectedCategory]);

  const loadTopics = async (page = 1) => {
    try {
      setLoading(true);
      const params = { page, limit: 20 };
      if (selectedCategory) params.category = selectedCategory;
      
      const res = await forumAPI.getTopics(params);
      setTopics(res.data.topics);
      setPagination(res.data.pagination);
    } catch (error) {
      console.error('加载帖子失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateTopic = async () => {
    if (!newTopic.category || !newTopic.title.trim() || !newTopic.content.trim()) {
      alert('请填写完整信息');
      return;
    }
    
    setCreateLoading(true);
    try {
      const res = await forumAPI.createTopic(newTopic);
      setTopics(prev => [res.data.topic, ...prev]);
      setCreateModal(false);
      setNewTopic({ category: 'general', title: '', content: '' });
    } catch (error) {
      alert(error.response?.data?.error || error.response?.data?.errors?.[0]?.msg || '发帖失败');
    } finally {
      setCreateLoading(false);
    }
  };

  const getCategoryName = (categoryId) => {
    const cat = CATEGORIES.find(c => c.id === categoryId);
    return cat ? cat.name : categoryId;
  };

  const formatTime = (dateStr) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now - date;
    
    if (diff < 60000) return '刚刚';
    if (diff < 3600000) return `${Math.floor(diff / 60000)} 分钟前`;
    if (diff < 86400000) return `${Math.floor(diff / 3600000)} 小时前`;
    if (diff < 604800000) return `${Math.floor(diff / 86400000)} 天前`;
    return date.toLocaleDateString();
  };


  return (
    <div className="feed-page">
      {/* 导航栏 */}
      <nav className="feed-nav">
        <div className="nav-content">
          <h2 className="nav-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/feed')}>M@CHUS</h2>
          <div className="nav-actions">
            <button className="btn btn-outline" onClick={() => navigate('/feed')}>返回首页</button>
            <div className="user-info" onClick={() => navigate('/profile-setup')}>
              <div className="user-avatar-small">
                {user?.avatar_url ? (
                  <img src={user.avatar_url} alt="avatar" />
                ) : (
                  <span>{user?.nickname?.charAt(0) || 'U'}</span>
                )}
              </div>
              <span className="user-name">{user?.nickname || user?.email}</span>
            </div>
            <button onClick={logout} className="btn btn-outline">退出</button>
          </div>
        </div>
      </nav>

      <div className="forum-container">
        {/* 左侧板块分类 */}
        <div className="forum-sidebar">
          <div className="forum-sidebar-header">
            <h3>📋 论坛板块</h3>
            <button className="btn btn-primary btn-sm" onClick={() => setCreateModal(true)}>
              + 发帖
            </button>
          </div>
          <div className="forum-categories">
            <div 
              className={`forum-category-item ${selectedCategory === null ? 'active' : ''}`}
              onClick={() => setSelectedCategory(null)}
            >
              <span className="category-icon">🏠</span>
              <span className="category-name">全部帖子</span>
            </div>
            {CATEGORIES.map(cat => (
              <div 
                key={cat.id}
                className={`forum-category-item ${selectedCategory === cat.id ? 'active' : ''}`}
                onClick={() => setSelectedCategory(cat.id)}
              >
                <span className="category-name">{cat.name}</span>
                <span className="category-desc">{cat.description}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧帖子列表 */}
        <div className="forum-main">
          <div className="forum-header">
            <h2>{selectedCategory ? getCategoryName(selectedCategory) : '📋 全部帖子'}</h2>
            <span className="forum-count">共 {pagination.total || topics.length} 个帖子</span>
          </div>

          {loading ? (
            <div className="forum-loading">加载中...</div>
          ) : topics.length === 0 ? (
            <div className="forum-empty">
              <p>暂无帖子</p>
              <button className="btn btn-primary" onClick={() => setCreateModal(true)}>发布第一个帖子</button>
            </div>
          ) : (
            <div className="forum-topics-list">
              {topics.map(topic => (
                <div key={topic.id} className="forum-topic-item" onClick={() => navigate(`/forum/${topic.id}`)}>
                  {topic.isPinned && <span className="topic-pin">📌 置顶</span>}
                  <div className="topic-main">
                    <div className="topic-title">{topic.title}</div>
                    <div className="topic-meta">
                      <span className="topic-category">{getCategoryName(topic.category)}</span>
                      <span className="topic-author" onClick={e => { e.stopPropagation(); navigate(`/user/${topic.author.id}`); }}>
                        {topic.author.nickname}
                      </span>
                    </div>
                  </div>
                  <div className="topic-stats">
                    <div className="topic-stat">
                      <span className="stat-icon">💬</span>
                      <span>{topic.replyCount}</span>
                    </div>
                    <div className="topic-stat">
                      <span className="stat-icon">👁️</span>
                      <span>{topic.views}</span>
                    </div>
                    <div className="topic-time">{formatTime(topic.updatedAt)}</div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* 分页 */}
          {pagination.totalPages > 1 && (
            <div className="forum-pagination">
              <button 
                className="btn btn-outline btn-sm" 
                disabled={pagination.page <= 1}
                onClick={() => loadTopics(pagination.page - 1)}
              >
                上一页
              </button>
              <span className="pagination-info">{pagination.page} / {pagination.totalPages}</span>
              <button 
                className="btn btn-outline btn-sm" 
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadTopics(pagination.page + 1)}
              >
                下一页
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 发帖弹窗 */}
      {createModal && (
        <div className="modal-overlay" onClick={() => setCreateModal(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '600px' }}>
            <div className="modal-header">
              <h3>📝 发布新帖子</h3>
              <button className="modal-close" onClick={() => setCreateModal(false)}>×</button>
            </div>
            <div className="modal-body">
              <div className="form-group">
                <label>选择板块 *</label>
                <select 
                  value={newTopic.category}
                  onChange={e => setNewTopic(prev => ({ ...prev, category: e.target.value }))}
                >
                  <option value="">请选择板块</option>
                  {CATEGORIES.map(cat => (
                    <option key={cat.id} value={cat.id}>{cat.name}</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>标题 *</label>
                <input
                  type="text"
                  placeholder="请输入标题（最多200字）"
                  maxLength={200}
                  value={newTopic.title}
                  onChange={e => setNewTopic(prev => ({ ...prev, title: e.target.value }))}
                />
              </div>
              <div className="form-group">
                <label>内容 *</label>
                <textarea
                  placeholder="请输入帖子内容..."
                  rows={8}
                  value={newTopic.content}
                  onChange={e => setNewTopic(prev => ({ ...prev, content: e.target.value }))}
                />
              </div>
              <button 
                className="btn btn-primary btn-full"
                onClick={handleCreateTopic}
                disabled={createLoading}
              >
                {createLoading ? '发布中...' : '发布帖子'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Forum;
