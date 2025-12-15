import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { postsAPI, commentsAPI, notificationsAPI, checkinAPI, feedbackAPI, reportsAPI, activityChatAPI } from '../utils/api';

// 常用标签选项
const TAG_OPTIONS = ['课程', '运动', '游戏', '摄影', '音乐', '美食', '旅行', '学习', '项目', '其他'];

const Feed = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [participantsModal, setParticipantsModal] = useState({ open: false, postId: null, participants: [], loading: false, isOwnerOrAdmin: false });
  const [selectedUser, setSelectedUser] = useState(null);
  const [editModal, setEditModal] = useState({ open: false, post: null });
  const [editFormData, setEditFormData] = useState({ content: '', eventTime: '', duration: '', durationUnit: 'hours', location: '', targetPeople: '', tags: '' });
  
  // 搜索筛选状态
  const [searchKeyword, setSearchKeyword] = useState('');
  const [selectedTags, setSelectedTags] = useState([]);
  const [showFilters, setShowFilters] = useState(false);
  
  // 评论状态
  const [expandedComments, setExpandedComments] = useState({});
  const [postComments, setPostComments] = useState({});
  const [commentInputs, setCommentInputs] = useState({});
  
  // 通知状态
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [showNotifications, setShowNotifications] = useState(false);
  
  // 签到弹窗状态
  const [checkinModal, setCheckinModal] = useState({ open: false, postId: null, isOwner: false });
  const [checkinCode, setCheckinCode] = useState('');
  const [checkinStatus, setCheckinStatus] = useState(null);
  const [checkinLoading, setCheckinLoading] = useState(false);
  
  // 评价弹窗状态
  const [feedbackModal, setFeedbackModal] = useState({ open: false, postId: null });
  const [feedbackRating, setFeedbackRating] = useState(5);
  const [feedbackContent, setFeedbackContent] = useState('');
  const [feedbackLoading, setFeedbackLoading] = useState(false);
  
  // 举报弹窗状态
  const [reportModal, setReportModal] = useState({ open: false, postId: null });
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportReasons, setReportReasons] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  
  // 图片预览
  const [imagePreview, setImagePreview] = useState({ open: false, images: [], index: 0 });
  
  // 活动群聊状态
  const [chatTab, setChatTab] = useState('participants'); // 'participants' | 'chat'
  const [chatMessages, setChatMessages] = useState([]);
  const [chatInput, setChatInput] = useState('');
  const [chatLoading, setChatLoading] = useState(false);
  
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    loadPosts();
    loadNotifications();
  }, []);

  const loadNotifications = async () => {
    try {
      const res = await notificationsAPI.getNotifications();
      setNotifications(res.data.notifications);
      setUnreadCount(res.data.unreadCount);
    } catch (error) {
      console.error('加载通知失败:', error);
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationsAPI.markAllAsRead();
      setNotifications(notifications.map(n => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch (error) {
      console.error('标记已读失败:', error);
    }
  };

  const loadComments = async (postId) => {
    try {
      const res = await commentsAPI.getComments(postId);
      setPostComments(prev => ({ ...prev, [postId]: res.data.comments }));
    } catch (error) {
      console.error('加载评论失败:', error);
    }
  };

  const toggleComments = (postId) => {
    const isExpanded = expandedComments[postId];
    setExpandedComments(prev => ({ ...prev, [postId]: !isExpanded }));
    if (!isExpanded && !postComments[postId]) {
      loadComments(postId);
    }
  };

  const handleAddComment = async (postId) => {
    const content = commentInputs[postId]?.trim();
    if (!content) return;
    
    try {
      const res = await commentsAPI.addComment(postId, { content });
      setPostComments(prev => ({
        ...prev,
        [postId]: [...(prev[postId] || []), res.data.comment]
      }));
      setCommentInputs(prev => ({ ...prev, [postId]: '' }));
    } catch (error) {
      console.error('发表评论失败:', error);
    }
  };

  const loadPosts = async (filters = {}) => {
    try {
      setLoading(true);
      const params = {};
      if (filters.keyword) params.keyword = filters.keyword;
      if (filters.tags && filters.tags.length > 0) params.tags = filters.tags.join(',');
      
      const response = await postsAPI.getPosts(params);
      setPosts(response.data.posts);
    } catch (error) {
      console.error('加载动态失败:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    loadPosts({ keyword: searchKeyword, tags: selectedTags });
  };

  const handleTagToggle = (tag) => {
    const newTags = selectedTags.includes(tag)
      ? selectedTags.filter(t => t !== tag)
      : [...selectedTags, tag];
    setSelectedTags(newTags);
    loadPosts({ keyword: searchKeyword, tags: newTags });
  };

  const handleClearFilters = () => {
    setSearchKeyword('');
    setSelectedTags([]);
    loadPosts();
  };

  const handleParticipate = async (postId) => {
    try {
      const response = await postsAPI.participate(postId);
      
      // Update the specific post in the list
      setPosts(posts.map(post => 
        post.id === postId ? response.data.post : post
      ));
    } catch (error) {
      console.error('参与失败:', error);
      alert(error.response?.data?.error || '参与失败');
    }
  };

  const handleCancelParticipation = async (postId) => {
    const confirmCancel = window.confirm('确定要取消参与该活动吗？');
    if (!confirmCancel) return;

    try {
      const response = await postsAPI.cancelParticipation(postId);

      // Update the specific post in the list after cancellation
      setPosts(posts.map(post => 
        post.id === postId ? response.data.post : post
      ));
    } catch (error) {
      console.error('取消参与失败:', error);
      alert(error.response?.data?.error || '取消参与失败');
    }
  };

  const handleShowParticipants = async (postId, authorId) => {
    const isOwnerOrAdmin = user?.is_admin || user?.id === authorId;
    setParticipantsModal({ open: true, postId, participants: [], loading: true, isOwnerOrAdmin });
    try {
      const response = await postsAPI.getParticipants(postId);
      setParticipantsModal({ open: true, postId, participants: response.data.participants, loading: false, isOwnerOrAdmin });
    } catch (error) {
      console.error('获取参与者失败:', error);
      setParticipantsModal({ open: false, postId: null, participants: [], loading: false, isOwnerOrAdmin: false });
      alert(error.response?.data?.error || '获取参与者失败');
    }
  };

  const closeParticipantsModal = () => {
    setParticipantsModal({ open: false, postId: null, participants: [], loading: false, isOwnerOrAdmin: false });
    setChatTab('participants');
    setChatMessages([]);
    setChatInput('');
  };

  // 活动群聊功能
  const loadChatMessages = async (postId) => {
    setChatLoading(true);
    try {
      const res = await activityChatAPI.getMessages(postId);
      setChatMessages(res.data.messages);
    } catch (error) {
      console.error('加载群聊消息失败:', error);
    } finally {
      setChatLoading(false);
    }
  };

  const handleSendChatMessage = async () => {
    if (!chatInput.trim() || !participantsModal.postId) return;
    try {
      const res = await activityChatAPI.sendMessage(participantsModal.postId, chatInput);
      setChatMessages(prev => [...prev, res.data.message]);
      setChatInput('');
    } catch (error) {
      alert(error.response?.data?.error || '发送失败');
    }
  };

  const handleChatTabSwitch = (tab) => {
    setChatTab(tab);
    if (tab === 'chat' && chatMessages.length === 0 && participantsModal.postId) {
      loadChatMessages(participantsModal.postId);
    }
  };

  const handleDeletePost = async (postId) => {
    if (!window.confirm('确定要删除这条动态吗？')) return;
    try {
      await postsAPI.deletePost(postId);
      setPosts(posts.filter(p => p.id !== postId));
    } catch (error) {
      console.error('删除失败:', error);
      alert(error.response?.data?.error || '删除失败');
    }
  };

  // 将 duration（分钟）转换为显示格式
  const formatDuration = (minutes) => {
    if (!minutes) return null;
    if (minutes >= 1440) {
      const days = Math.floor(minutes / 1440);
      return `${days} 天`;
    } else if (minutes >= 60) {
      const hours = Math.floor(minutes / 60);
      return `${hours} 小时`;
    } else {
      return `${minutes} 分钟`;
    }
  };

  // 将 duration（分钟）转换为编辑表单的值
  const parseDurationForEdit = (minutes) => {
    if (!minutes) return { duration: '', durationUnit: 'hours' };
    if (minutes >= 1440 && minutes % 1440 === 0) {
      return { duration: String(minutes / 1440), durationUnit: 'days' };
    } else if (minutes >= 60 && minutes % 60 === 0) {
      return { duration: String(minutes / 60), durationUnit: 'hours' };
    } else {
      return { duration: String(minutes), durationUnit: 'minutes' };
    }
  };

  const handleOpenEditModal = (post) => {
    const durationParsed = parseDurationForEdit(post.duration);
    setEditFormData({
      content: post.content || '',
      eventTime: post.eventTime ? new Date(post.eventTime).toISOString().slice(0, 16) : '',
      duration: durationParsed.duration,
      durationUnit: durationParsed.durationUnit,
      location: post.location || '',
      targetPeople: post.targetPeople || '',
      tags: post.tags?.join(', ') || ''
    });
    setEditModal({ open: true, post });
  };

  const handleEditPost = async (e) => {
    e.preventDefault();
    if (!editModal.post) return;
    try {
      const tagsArray = editFormData.tags ? editFormData.tags.split(',').map(t => t.trim()).filter(t => t) : [];
      
      // 计算持续时间（转换为分钟）
      let durationMinutes = null;
      if (editFormData.duration) {
        const durationValue = parseInt(editFormData.duration);
        if (editFormData.durationUnit === 'hours') {
          durationMinutes = durationValue * 60;
        } else if (editFormData.durationUnit === 'days') {
          durationMinutes = durationValue * 60 * 24;
        } else {
          durationMinutes = durationValue;
        }
      }

      await postsAPI.updatePost(editModal.post.id, {
        content: editFormData.content,
        eventTime: editFormData.eventTime || undefined,
        duration: durationMinutes || undefined,
        location: editFormData.location || undefined,
        targetPeople: editFormData.targetPeople ? parseInt(editFormData.targetPeople) : undefined,
        tags: tagsArray
      });
      setEditModal({ open: false, post: null });
      loadPosts();
    } catch (error) {
      console.error('修改失败:', error);
      alert(error.response?.data?.error || '修改失败');
    }
  };

  const handleKickParticipant = async (userId) => {
    if (!window.confirm('确定要移除该参与者吗？')) return;
    try {
      await postsAPI.kickParticipant(participantsModal.postId, userId);
      setParticipantsModal(prev => ({
        ...prev,
        participants: prev.participants.filter(p => p.id !== userId)
      }));
      loadPosts();
    } catch (error) {
      console.error('移除失败:', error);
      alert(error.response?.data?.error || '移除失败');
    }
  };

  const canManagePost = (post) => {
    return user?.is_admin || user?.id === post.author?.id;
  };

  // 签到功能
  const handleOpenCheckin = async (postId, isOwner) => {
    setCheckinModal({ open: true, postId, isOwner });
    setCheckinCode('');
    setCheckinStatus(null);
    try {
      const res = await checkinAPI.getStatus(postId);
      setCheckinStatus(res.data);
    } catch (error) {
      console.error('获取签到状态失败:', error);
    }
  };

  const handleGenerateCode = async () => {
    setCheckinLoading(true);
    try {
      const res = await checkinAPI.generateCode(checkinModal.postId);
      setCheckinStatus(prev => ({ ...prev, activeCode: { code: res.data.code, expiresAt: res.data.expiresAt } }));
      alert('签到码已生成！');
    } catch (error) {
      alert(error.response?.data?.error || '生成签到码失败');
    } finally {
      setCheckinLoading(false);
    }
  };

  const handleVerifyCheckin = async () => {
    if (!checkinCode.trim()) return;
    setCheckinLoading(true);
    try {
      await checkinAPI.verifyCode(checkinModal.postId, checkinCode);
      alert('签到成功！');
      setCheckinModal({ open: false, postId: null, isOwner: false });
    } catch (error) {
      alert(error.response?.data?.error || '签到失败');
    } finally {
      setCheckinLoading(false);
    }
  };

  // 评价功能
  const handleOpenFeedback = (postId) => {
    setFeedbackModal({ open: true, postId });
    setFeedbackRating(5);
    setFeedbackContent('');
  };

  const handleSubmitFeedback = async () => {
    setFeedbackLoading(true);
    try {
      await feedbackAPI.submitFeedback(feedbackModal.postId, { rating: feedbackRating, content: feedbackContent });
      alert('评价提交成功！');
      setFeedbackModal({ open: false, postId: null });
    } catch (error) {
      alert(error.response?.data?.error || '提交评价失败');
    } finally {
      setFeedbackLoading(false);
    }
  };

  // 举报功能
  const handleOpenReport = async (postId) => {
    setReportModal({ open: true, postId });
    setReportReason('');
    setReportDescription('');
    if (reportReasons.length === 0) {
      try {
        const res = await reportsAPI.getReasons();
        setReportReasons(res.data.reasons);
      } catch (error) {
        console.error('获取举报原因失败:', error);
      }
    }
  };

  const handleSubmitReport = async () => {
    if (!reportReason) {
      alert('请选择举报原因');
      return;
    }
    setReportLoading(true);
    try {
      await reportsAPI.submitReport(reportModal.postId, { reason: reportReason, description: reportDescription });
      alert('举报已提交，我们会尽快处理');
      setReportModal({ open: false, postId: null });
    } catch (error) {
      alert(error.response?.data?.error || '提交举报失败');
    } finally {
      setReportLoading(false);
    }
  };

  const gradeMap = {
    'Freshman': '大一',
    'Sophomore': '大二',
    'Junior': '大三',
    'Senior': '大四',
    'Graduate': '研究生'
  };

  if (loading) {
    return <div className="container">加载中...</div>;
  }

  return (
    <div className="feed-page">
      {/* 导航栏 */}
      <nav className="feed-nav">
        <div className="nav-content">
          <h2 className="nav-logo">M@CHUS</h2>
          <div className="nav-actions">
            {/* 通知下拉 */}
            <div className="notifications-dropdown">
              <button className="nav-icon-btn" onClick={() => setShowNotifications(!showNotifications)}>
                🔔
                {unreadCount > 0 && <span className="notification-badge">{unreadCount}</span>}
              </button>
              {showNotifications && (
                <div className="notifications-panel">
                  <div className="notifications-header">
                    <h4>通知</h4>
                    {unreadCount > 0 && (
                      <button className="btn btn-text" onClick={handleMarkAllRead}>全部已读</button>
                    )}
                  </div>
                  <div className="notifications-list">
                    {notifications.length === 0 ? (
                      <div className="notifications-empty">暂无通知</div>
                    ) : (
                      notifications.map(n => (
                        <div key={n.id} className={`notification-item ${!n.isRead ? 'unread' : ''}`}>
                          <div className="notification-content">
                            <div className="notification-text">{n.content}</div>
                            <div className="notification-time">{new Date(n.createdAt).toLocaleString()}</div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>


            {/* 论坛入口 */}
            <button className="nav-icon-btn" onClick={() => navigate('/forum')} title="论坛">
              📝
            </button>

            {/* 管理员入口 */}
            {user?.is_admin && (
              <button className="nav-icon-btn" onClick={() => navigate('/admin')} title="管理员面板">
                🛡️
              </button>
            )}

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
            <button onClick={() => navigate('/create-post')} className="btn btn-primary">
              + 发布
            </button>
            <button onClick={logout} className="btn btn-outline">
              退出
            </button>
          </div>
        </div>
      </nav>

      <div className="feed-container">
        {/* 搜索和筛选 */}
        <div className="search-section">
          <div className="search-bar">
            <input
              type="text"
              placeholder="搜索内容或地点..."
              value={searchKeyword}
              onChange={(e) => setSearchKeyword(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            />
            <button className="btn btn-primary" onClick={handleSearch}>搜索</button>
            <button 
              className={`btn ${showFilters ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setShowFilters(!showFilters)}
            >
              筛选 {selectedTags.length > 0 && `(${selectedTags.length})`}
            </button>
          </div>
          
          {showFilters && (
            <div className="filter-tags">
              <span className="filter-label">标签筛选：</span>
              {TAG_OPTIONS.map(tag => (
                <span
                  key={tag}
                  className={`tag tag-selectable ${selectedTags.includes(tag) ? 'tag-selectable-selected' : ''}`}
                  onClick={() => handleTagToggle(tag)}
                >
                  {tag}
                </span>
              ))}
              {(searchKeyword || selectedTags.length > 0) && (
                <button className="btn btn-text" onClick={handleClearFilters}>清除筛选</button>
              )}
            </div>
          )}
        </div>

        {/* 动态列表 */}
        <div className="posts-header">
          <h2>🎓 校园动态</h2>
          <span className="posts-count">共 {posts.length} 条</span>
        </div>

        {posts.length === 0 ? (
          <div className="empty-state">
            <p>暂无动态，快来发布第一条吧！</p>
          </div>
        ) : (
          posts.map(post => (
            <div key={post.id} className="post-card">
              {/* 作者信息 */}
              <div className="post-header" onClick={() => navigate(`/user/${post.author.id}`)} style={{ cursor: 'pointer' }}>
                <div className="post-avatar">
                  {post.author.avatarUrl ? (
                    <img src={post.author.avatarUrl} alt="avatar" />
                  ) : (
                    <span>{post.author.nickname?.charAt(0) || 'U'}</span>
                  )}
                </div>
                <div className="post-author-info">
                  <span className="post-author-name">{post.author.nickname}</span>
                  <span className="post-time">{new Date(post.createdAt).toLocaleString()}</span>
                </div>
              </div>

              {/* 内容 */}
              <p className="post-content">{post.content}</p>

              {/* 锁定状态提示 */}
              {post.isLocked && (
                <div className="post-locked-badge">🔒 活动已结束</div>
              )}

              {/* 活动图片 */}
              {post.images && post.images.length > 0 && (
                <div className="post-images">
                  {post.images.slice(0, 4).map((img, idx) => (
                    <div key={idx} className="post-image-item" onClick={() => setImagePreview({ open: true, images: post.images, index: idx })}>
                      <img src={img} alt={`图片${idx + 1}`} />
                      {idx === 3 && post.images.length > 4 && (
                        <div className="image-more">+{post.images.length - 4}</div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* 活动信息 */}
              <div className="post-details">
                {post.eventTime && (
                  <div className="detail-item">
                    <span className="detail-icon">📅</span>
                    <span>{new Date(post.eventTime).toLocaleString()}</span>
                  </div>
                )}
                {post.duration && (
                  <div className="detail-item">
                    <span className="detail-icon">⏱️</span>
                    <span>持续 {formatDuration(post.duration)}</span>
                  </div>
                )}
                {post.location && (
                  <div className="detail-item">
                    <span className="detail-icon">📍</span>
                    <span>{post.location}</span>
                  </div>
                )}
                {post.targetPeople && (
                  <div className="detail-item">
                    <span className="detail-icon">👥</span>
                    <span>目标 {post.targetPeople} 人</span>
                  </div>
                )}
                {post.budget && (
                  <div className="detail-item">
                    <span className="detail-icon">💰</span>
                    <span>预算 {post.budget} 元/人</span>
                  </div>
                )}
              </div>

              {/* 标签 */}
              {post.tags && post.tags.length > 0 && (
                <div className="post-tags">
                  {post.tags.map((tag, index) => (
                    <span key={index} className="tag">{tag}</span>
                  ))}
                </div>
              )}

              {/* 参与信息和操作 */}
              <div className="post-footer">
                <div className="participants-info">
                  {(post.hasParticipated || canManagePost(post)) && parseInt(post.participantsCount) > 0 && (
                    <div 
                      className="participants-avatars"
                      onClick={() => handleShowParticipants(post.id, post.author?.id)}
                      title="点击查看参与者"
                    >
                      <span className="participants-count">👥 {post.participantsCount} 人参与</span>
                      <span className="view-participants">查看 →</span>
                    </div>
                  )}
                  {!post.hasParticipated && !canManagePost(post) && parseInt(post.participantsCount) > 0 && (
                    <span className="participants-count-only">👥 {post.participantsCount} 人参与</span>
                  )}
                </div>
                <div className="post-actions">
                  {/* 举报按钮 */}
                  <button className="btn btn-text" style={{ color: '#888' }} onClick={() => handleOpenReport(post.id)}>举报</button>
                  
                  {/* 签到按钮：参与者或发布者可见；评价仅参与者可见 */}
                  {(post.hasParticipated || user?.id === post.author?.id) && (
                    <>
                      <button className="btn btn-text" onClick={() => handleOpenCheckin(post.id, user?.id === post.author?.id)}>签到</button>
                      {post.hasParticipated && (
                        <button className="btn btn-text" onClick={() => handleOpenFeedback(post.id)}>评价</button>
                      )}
                    </>
                  )}
                  
                  {canManagePost(post) && (
                    <>
                      <button className="btn btn-text" onClick={() => handleOpenEditModal(post)}>编辑</button>
                      <button className="btn btn-text" style={{ color: '#dc3545' }} onClick={() => handleDeletePost(post.id)}>删除</button>
                    </>
                  )}
                  {post.hasParticipated ? (
                    <>
                      <span className="participated-badge">✓ 已参与</span>
                      {!post.isLocked && (
                        <button 
                          className="btn btn-text"
                          onClick={() => handleCancelParticipation(post.id)}
                        >
                          取消
                        </button>
                      )}
                    </>
                  ) : (
                    <button 
                      className="btn btn-primary"
                      onClick={() => handleParticipate(post.id)}
                      disabled={post.isLocked}
                    >
                      {post.isLocked ? '已结束' : '参与活动'}
                    </button>
                  )}
                </div>
              </div>

              {/* 评论区 */}
              <div className="comments-section">
                <button className="comments-toggle" onClick={() => toggleComments(post.id)}>
                  💬 {expandedComments[post.id] ? '收起评论' : '查看评论'}
                </button>
                
                {expandedComments[post.id] && (
                  <>
                    <div className="comments-list">
                      {(postComments[post.id] || []).map(comment => (
                        <div key={comment.id} className="comment-item">
                          <div 
                            className="comment-avatar" 
                            onClick={() => navigate(`/user/${comment.author.id}`)}
                            style={{ cursor: 'pointer' }}
                          >
                            {comment.author.avatarUrl ? (
                              <img src={comment.author.avatarUrl} alt="avatar" />
                            ) : (
                              <span>{comment.author.nickname?.charAt(0) || 'U'}</span>
                            )}
                          </div>
                          <div className="comment-content">
                            <div className="comment-header">
                              <span className="comment-author">{comment.author.nickname}</span>
                              <span className="comment-time">{new Date(comment.createdAt).toLocaleString()}</span>
                            </div>
                            <p className="comment-text">{comment.content}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="comment-input-row">
                      <input
                        type="text"
                        placeholder="写评论..."
                        value={commentInputs[post.id] || ''}
                        onChange={e => setCommentInputs(prev => ({ ...prev, [post.id]: e.target.value }))}
                        onKeyDown={e => e.key === 'Enter' && handleAddComment(post.id)}
                      />
                      <button 
                        className="btn btn-primary" 
                        onClick={() => handleAddComment(post.id)}
                        disabled={!commentInputs[post.id]?.trim()}
                      >
                        发送
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </div>

      {/* 参与者弹窗 + 群聊 */}
      {participantsModal.open && (
        <div className="modal-overlay" onClick={closeParticipantsModal}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div className="modal-header">
              <h3>👥 活动详情</h3>
              <button className="modal-close" onClick={closeParticipantsModal}>×</button>
            </div>
            {/* 标签页切换 */}
            <div style={{ display: 'flex', borderBottom: '1px solid #e5e7eb' }}>
              <button
                onClick={() => handleChatTabSwitch('participants')}
                style={{
                  flex: 1, padding: '12px', border: 'none', background: 'none', cursor: 'pointer',
                  borderBottom: chatTab === 'participants' ? '2px solid #4f46e5' : '2px solid transparent',
                  color: chatTab === 'participants' ? '#4f46e5' : '#6b7280', fontWeight: 500
                }}
              >
                参与者 ({participantsModal.participants.length})
              </button>
              <button
                onClick={() => handleChatTabSwitch('chat')}
                style={{
                  flex: 1, padding: '12px', border: 'none', background: 'none', cursor: 'pointer',
                  borderBottom: chatTab === 'chat' ? '2px solid #4f46e5' : '2px solid transparent',
                  color: chatTab === 'chat' ? '#4f46e5' : '#6b7280', fontWeight: 500
                }}
              >
                💬 群聊
              </button>
            </div>
            <div className="modal-body" style={{ minHeight: '300px', maxHeight: '400px', overflowY: 'auto' }}>
              {chatTab === 'participants' ? (
                participantsModal.loading ? (
                  <div className="loading">加载中...</div>
                ) : participantsModal.participants.length === 0 ? (
                  <div className="empty">暂无参与者</div>
                ) : (
                  <div className="participants-list">
                    {participantsModal.participants.map(p => (
                      <div key={p.id} className="participant-item">
                        <div style={{ display: 'flex', alignItems: 'center', flex: 1, cursor: 'pointer' }} onClick={() => setSelectedUser(p)}>
                          <div className="participant-avatar">
                            {p.avatarUrl ? (
                              <img src={p.avatarUrl} alt="avatar" />
                            ) : (
                              <span>{p.nickname?.charAt(0) || 'U'}</span>
                            )}
                          </div>
                          <div className="participant-info">
                            <span className="participant-name">{p.nickname}</span>
                            {p.grade && <span className="participant-grade">{gradeMap[p.grade] || p.grade}</span>}
                          </div>
                        </div>
                        {participantsModal.isOwnerOrAdmin && (
                          <button 
                            className="btn btn-text" 
                            style={{ color: '#dc3545', padding: '4px 8px', fontSize: '12px' }}
                            onClick={() => handleKickParticipant(p.id)}
                          >
                            移除
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                )
              ) : (
                /* 群聊界面 */
                chatLoading ? (
                  <div className="loading">加载中...</div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
                    <div style={{ flex: 1, overflowY: 'auto', marginBottom: '12px' }}>
                      {chatMessages.length === 0 ? (
                        <div style={{ textAlign: 'center', color: '#888', padding: '40px 0' }}>暂无消息，快来开启讨论吧！</div>
                      ) : (
                        chatMessages.map(msg => (
                          <div key={msg.id} style={{ 
                            display: 'flex', 
                            gap: '8px', 
                            marginBottom: '12px',
                            flexDirection: msg.userId === user?.id ? 'row-reverse' : 'row'
                          }}>
                            <div style={{
                              width: '32px', height: '32px', borderRadius: '50%', 
                              background: '#e5e7eb', display: 'flex', alignItems: 'center', 
                              justifyContent: 'center', fontSize: '14px', flexShrink: 0,
                              overflow: 'hidden'
                            }}>
                              {msg.user?.avatarUrl ? (
                                <img src={msg.user.avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                              ) : (
                                msg.user?.nickname?.charAt(0) || 'U'
                              )}
                            </div>
                            <div style={{ maxWidth: '70%' }}>
                              <div style={{ 
                                fontSize: '12px', color: '#888', marginBottom: '4px',
                                textAlign: msg.userId === user?.id ? 'right' : 'left'
                              }}>
                                {msg.user?.nickname}
                              </div>
                              <div style={{
                                padding: '8px 12px', borderRadius: '12px',
                                background: msg.userId === user?.id ? '#4f46e5' : '#f3f4f6',
                                color: msg.userId === user?.id ? '#fff' : '#374151'
                              }}>
                                {msg.content}
                              </div>
                              <div style={{ fontSize: '11px', color: '#aaa', marginTop: '4px', textAlign: msg.userId === user?.id ? 'right' : 'left' }}>
                                {new Date(msg.createdAt).toLocaleTimeString()}
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )
              )}
            </div>
            {/* 群聊输入框 */}
            {chatTab === 'chat' && (
              <div style={{ padding: '12px', borderTop: '1px solid #e5e7eb', display: 'flex', gap: '8px' }}>
                <input
                  type="text"
                  value={chatInput}
                  onChange={e => setChatInput(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSendChatMessage()}
                  placeholder="输入消息..."
                  style={{ flex: 1, padding: '8px 12px', borderRadius: '20px', border: '1px solid #e5e7eb' }}
                />
                <button 
                  className="btn btn-primary" 
                  onClick={handleSendChatMessage}
                  disabled={!chatInput.trim()}
                  style={{ borderRadius: '20px', padding: '8px 16px' }}
                >
                  发送
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 编辑弹窗 */}
      {editModal.open && (
        <div className="modal-overlay" onClick={() => setEditModal({ open: false, post: null })}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
            <div className="modal-header">
              <h3>编辑动态</h3>
              <button className="modal-close" onClick={() => setEditModal({ open: false, post: null })}>×</button>
            </div>
            <div className="modal-body">
              <form onSubmit={handleEditPost}>
                <div className="form-group">
                  <label>内容</label>
                  <textarea
                    value={editFormData.content}
                    onChange={(e) => setEditFormData({ ...editFormData, content: e.target.value })}
                    required
                    rows={3}
                  />
                </div>
                <div className="form-group">
                  <label>活动时间</label>
                  <input
                    type="datetime-local"
                    value={editFormData.eventTime}
                    onChange={(e) => setEditFormData({ ...editFormData, eventTime: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>持续时长</label>
                  <div className="duration-input">
                    <input
                      type="number"
                      min="1"
                      value={editFormData.duration}
                      onChange={(e) => setEditFormData({ ...editFormData, duration: e.target.value })}
                      placeholder="例如: 2"
                    />
                    <select
                      value={editFormData.durationUnit}
                      onChange={(e) => setEditFormData({ ...editFormData, durationUnit: e.target.value })}
                    >
                      <option value="minutes">分钟</option>
                      <option value="hours">小时</option>
                      <option value="days">天</option>
                    </select>
                  </div>
                </div>
                <div className="form-group">
                  <label>地点</label>
                  <input
                    type="text"
                    value={editFormData.location}
                    onChange={(e) => setEditFormData({ ...editFormData, location: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>目标人数</label>
                  <input
                    type="number"
                    min="1"
                    value={editFormData.targetPeople}
                    onChange={(e) => setEditFormData({ ...editFormData, targetPeople: e.target.value })}
                  />
                </div>
                <div className="form-group">
                  <label>标签（用逗号分隔）</label>
                  <input
                    type="text"
                    value={editFormData.tags}
                    onChange={(e) => setEditFormData({ ...editFormData, tags: e.target.value })}
                  />
                </div>
                <button type="submit" className="btn btn-primary btn-full">保存修改</button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* 用户主页弹窗 */}
      {selectedUser && (
        <div className="modal-overlay" onClick={() => setSelectedUser(null)}>
          <div className="modal-content user-profile-modal" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>用户主页</h3>
              <button className="modal-close" onClick={() => setSelectedUser(null)}>×</button>
            </div>
            <div className="modal-body">
              <div className="profile-header">
                <div className="profile-avatar-large">
                  {selectedUser.avatarUrl ? (
                    <img src={selectedUser.avatarUrl} alt="avatar" />
                  ) : (
                    <span>{selectedUser.nickname?.charAt(0) || 'U'}</span>
                  )}
                </div>
                <h2 className="profile-name">{selectedUser.nickname}</h2>
                {selectedUser.grade && (
                  <span className="profile-grade">{gradeMap[selectedUser.grade] || selectedUser.grade}</span>
                )}
              </div>
              {selectedUser.bio && (
                <div className="profile-section">
                  <h4>个人简介</h4>
                  <p>{selectedUser.bio}</p>
                </div>
              )}
              {selectedUser.tags && selectedUser.tags.length > 0 && (
                <div className="profile-section">
                  <h4>标签</h4>
                  <div className="profile-tags">
                    {selectedUser.tags.map((tag, i) => (
                      <span key={i} className="tag">{tag}</span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 签到弹窗 */}
      {checkinModal.open && (
        <div className="modal-overlay" onClick={() => setCheckinModal({ open: false, postId: null, isOwner: false })}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>📋 签到</h3>
              <button className="modal-close" onClick={() => setCheckinModal({ open: false, postId: null, isOwner: false })}>×</button>
            </div>
            <div className="modal-body">
              {checkinStatus?.isOwner ? (
                <>
                  <p style={{ marginBottom: '16px' }}>作为活动发布者，你可以生成签到码让参与者签到</p>
                  {checkinStatus.activeCode ? (
                    <div style={{ textAlign: 'center', padding: '20px', background: '#f5f5f5', borderRadius: '8px', marginBottom: '16px' }}>
                      <div style={{ fontSize: '48px', fontWeight: 'bold', letterSpacing: '8px', color: '#4f46e5' }}>
                        {checkinStatus.activeCode.code}
                      </div>
                      <div style={{ color: '#666', marginTop: '8px' }}>
                        有效期至 {new Date(checkinStatus.activeCode.expiresAt).toLocaleTimeString()}
                      </div>
                    </div>
                  ) : (
                    <p style={{ color: '#888', marginBottom: '16px' }}>暂无有效签到码</p>
                  )}
                  {checkinStatus.stats && (
                    <p style={{ color: '#666', marginBottom: '16px' }}>
                      已签到: {checkinStatus.stats.checkedInCount} / {checkinStatus.stats.totalParticipants} 人
                    </p>
                  )}
                  <button className="btn btn-primary btn-full" onClick={handleGenerateCode} disabled={checkinLoading}>
                    {checkinLoading ? '生成中...' : '生成新签到码'}
                  </button>
                </>
              ) : (
                <>
                  {checkinStatus?.checkedIn ? (
                    <div style={{ textAlign: 'center', padding: '20px' }}>
                      <div style={{ fontSize: '48px', marginBottom: '16px' }}>✅</div>
                      <p>你已完成签到</p>
                      <p style={{ color: '#888', fontSize: '14px' }}>签到时间: {new Date(checkinStatus.checkedInAt).toLocaleString()}</p>
                    </div>
                  ) : (
                    <>
                      <p style={{ marginBottom: '16px' }}>请输入活动发布者提供的6位签到码</p>
                      <input
                        type="text"
                        maxLength={6}
                        value={checkinCode}
                        onChange={e => setCheckinCode(e.target.value.replace(/\D/g, ''))}
                        placeholder="请输入6位签到码"
                        style={{ textAlign: 'center', fontSize: '24px', letterSpacing: '8px', marginBottom: '16px' }}
                      />
                      <button className="btn btn-primary btn-full" onClick={handleVerifyCheckin} disabled={checkinLoading || checkinCode.length !== 6}>
                        {checkinLoading ? '验证中...' : '确认签到'}
                      </button>
                    </>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 评价弹窗 */}
      {feedbackModal.open && (
        <div className="modal-overlay" onClick={() => setFeedbackModal({ open: false, postId: null })}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>⭐ 活动评价</h3>
              <button className="modal-close" onClick={() => setFeedbackModal({ open: false, postId: null })}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '16px' }}>评分</p>
              <div style={{ display: 'flex', gap: '8px', marginBottom: '16px' }}>
                {[1,2,3,4,5].map(star => (
                  <span
                    key={star}
                    onClick={() => setFeedbackRating(star)}
                    style={{ fontSize: '32px', cursor: 'pointer', color: star <= feedbackRating ? '#fbbf24' : '#e5e7eb' }}
                  >
                    ★
                  </span>
                ))}
              </div>
              <textarea
                value={feedbackContent}
                onChange={e => setFeedbackContent(e.target.value)}
                placeholder="分享你的活动体验（可选）"
                rows={3}
                style={{ width: '100%', marginBottom: '16px' }}
              />
              <button className="btn btn-primary btn-full" onClick={handleSubmitFeedback} disabled={feedbackLoading}>
                {feedbackLoading ? '提交中...' : '提交评价'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 举报弹窗 */}
      {reportModal.open && (
        <div className="modal-overlay" onClick={() => setReportModal({ open: false, postId: null })}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-header">
              <h3>🚨 举报内容</h3>
              <button className="modal-close" onClick={() => setReportModal({ open: false, postId: null })}>×</button>
            </div>
            <div className="modal-body">
              <p style={{ marginBottom: '16px' }}>请选择举报原因</p>
              <select
                value={reportReason}
                onChange={e => setReportReason(e.target.value)}
                style={{ width: '100%', marginBottom: '16px', padding: '10px' }}
              >
                <option value="">请选择...</option>
                {reportReasons.map(reason => (
                  <option key={reason} value={reason}>{reason}</option>
                ))}
              </select>
              <textarea
                value={reportDescription}
                onChange={e => setReportDescription(e.target.value)}
                placeholder="补充说明（可选）"
                rows={3}
                style={{ width: '100%', marginBottom: '16px' }}
              />
              <button className="btn btn-primary btn-full" onClick={handleSubmitReport} disabled={reportLoading || !reportReason}>
                {reportLoading ? '提交中...' : '提交举报'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 图片预览弹窗 */}
      {imagePreview.open && (
        <div className="modal-overlay image-preview-modal" onClick={() => setImagePreview({ open: false, images: [], index: 0 })}>
          <div className="image-preview-content" onClick={e => e.stopPropagation()}>
            <button className="modal-close" onClick={() => setImagePreview({ open: false, images: [], index: 0 })}>×</button>
            <img src={imagePreview.images[imagePreview.index]} alt="预览" />
            {imagePreview.images.length > 1 && (
              <div className="image-preview-nav">
                <button 
                  onClick={() => setImagePreview(prev => ({ ...prev, index: Math.max(0, prev.index - 1) }))}
                  disabled={imagePreview.index === 0}
                >←</button>
                <span>{imagePreview.index + 1} / {imagePreview.images.length}</span>
                <button 
                  onClick={() => setImagePreview(prev => ({ ...prev, index: Math.min(prev.images.length - 1, prev.index + 1) }))}
                  disabled={imagePreview.index === imagePreview.images.length - 1}
                >→</button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Feed;
