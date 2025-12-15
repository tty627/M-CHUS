import React, { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { forumAPI } from '../utils/api';

const CATEGORIES = [
  { id: 'general', name: '💬 综合讨论', description: '日常交流' }
];

const ForumTopic = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  
  const [topic, setTopic] = useState(null);
  const [replies, setReplies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [replyContent, setReplyContent] = useState('');
  const [replyLoading, setReplyLoading] = useState(false);

  useEffect(() => {
    loadTopic();
  }, [id]);

  const loadTopic = async () => {
    try {
      setLoading(true);
      const res = await forumAPI.getTopic(id);
      setTopic(res.data.topic);
      setReplies(res.data.replies);
    } catch (error) {
      console.error('加载帖子失败:', error);
      if (error.response?.status === 404) {
        alert('帖子不存在');
        navigate('/forum');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReply = async () => {
    if (!replyContent.trim()) return;
    
    setReplyLoading(true);
    try {
      const res = await forumAPI.createReply(id, { content: replyContent });
      setReplies(prev => [...prev, res.data.reply]);
      setReplyContent('');
    } catch (error) {
      alert(error.response?.data?.error || '回复失败');
    } finally {
      setReplyLoading(false);
    }
  };

  const handleDeleteTopic = async () => {
    if (!window.confirm('确定要删除这个帖子吗？')) return;
    
    try {
      await forumAPI.deleteTopic(id);
      navigate('/forum');
    } catch (error) {
      alert(error.response?.data?.error || '删除失败');
    }
  };

  const handleDeleteReply = async (replyId) => {
    if (!window.confirm('确定要删除这条回复吗？')) return;
    
    try {
      await forumAPI.deleteReply(replyId);
      setReplies(prev => prev.filter(r => r.id !== replyId));
    } catch (error) {
      alert(error.response?.data?.error || '删除失败');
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

  const canDelete = (authorId) => {
    return user?.is_admin || user?.id === authorId;
  };

  if (loading) {
    return (
      <div className="feed-page">
        <nav className="feed-nav">
          <div className="nav-content">
            <h2 className="nav-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/feed')}>M@CHUS</h2>
            <button className="btn btn-outline" onClick={() => navigate('/forum')}>返回论坛</button>
          </div>
        </nav>
        <div className="forum-topic-page">
          <div className="topic-loading">加载中...</div>
        </div>
      </div>
    );
  }

  if (!topic) {
    return null;
  }

  return (
    <div className="feed-page">
      {/* 导航栏 */}
      <nav className="feed-nav">
        <div className="nav-content">
          <h2 className="nav-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/feed')}>M@CHUS</h2>
          <div className="nav-actions">
            <button className="btn btn-outline" onClick={() => navigate('/forum')}>返回论坛</button>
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

      <div className="forum-topic-page">
        <div className="topic-detail-card">
          {/* 帖子头部 */}
          <div className="topic-detail-header">
            <div className="topic-detail-category">{getCategoryName(topic.category)}</div>
            <h1 className="topic-detail-title">{topic.title}</h1>
            <div className="topic-detail-meta">
              <div 
                className="topic-detail-author" 
                onClick={() => navigate(`/user/${topic.author.id}`)}
                style={{ cursor: 'pointer' }}
              >
                <div className="author-avatar">
                  {topic.author.avatarUrl ? (
                    <img src={topic.author.avatarUrl} alt="avatar" />
                  ) : (
                    <span>{topic.author.nickname?.charAt(0) || 'U'}</span>
                  )}
                </div>
                <span>{topic.author.nickname}</span>
              </div>
              <span className="topic-detail-time">{formatTime(topic.createdAt)}</span>
              <span className="topic-detail-views">👁️ {topic.views}</span>
              {canDelete(topic.author.id) && (
                <button 
                  className="btn btn-text" 
                  style={{ color: '#dc3545' }}
                  onClick={handleDeleteTopic}
                >
                  删除帖子
                </button>
              )}
            </div>
          </div>
          
          {/* 帖子内容 */}
          <div className="topic-detail-content">
            {topic.content}
          </div>

          {/* 回复区 */}
          <div className="topic-replies-section">
            <h3>💬 回复 ({replies.length})</h3>
            
            {replies.length === 0 ? (
              <div className="replies-empty">暂无回复，快来抢沙发吧！</div>
            ) : (
              <div className="replies-list">
                {replies.map((reply, index) => (
                  <div key={reply.id} className="reply-item">
                    <div className="reply-floor">#{index + 1}</div>
                    <div 
                      className="reply-avatar"
                      onClick={() => navigate(`/user/${reply.author.id}`)}
                      style={{ cursor: 'pointer' }}
                    >
                      {reply.author.avatarUrl ? (
                        <img src={reply.author.avatarUrl} alt="avatar" />
                      ) : (
                        <span>{reply.author.nickname?.charAt(0) || 'U'}</span>
                      )}
                    </div>
                    <div className="reply-main">
                      <div className="reply-header">
                        <span className="reply-author">{reply.author.nickname}</span>
                        <span className="reply-time">{formatTime(reply.createdAt)}</span>
                        {canDelete(reply.author.id) && (
                          <button 
                            className="btn btn-text btn-sm" 
                            style={{ color: '#dc3545' }}
                            onClick={() => handleDeleteReply(reply.id)}
                          >
                            删除
                          </button>
                        )}
                      </div>
                      <div className="reply-content">{reply.content}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* 回复输入框 */}
            <div className="reply-input-section">
              <textarea
                placeholder="写下你的回复..."
                value={replyContent}
                onChange={e => setReplyContent(e.target.value)}
                rows={4}
              />
              <button 
                className="btn btn-primary"
                onClick={handleReply}
                disabled={replyLoading || !replyContent.trim()}
              >
                {replyLoading ? '发送中...' : '发布回复'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ForumTopic;
