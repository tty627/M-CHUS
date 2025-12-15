import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usersAPI } from '../utils/api';

const gradeMap = {
  'Freshman': '大一',
  'Sophomore': '大二',
  'Junior': '大三',
  'Senior': '大四',
  'Graduate': '研究生'
};

const genderMap = {
  Male: '男',
  Female: '女',
  Other: '其他',
  'Prefer not to say': '不透露',
  male: '男',
  female: '女'
};

const UserProfile = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user: currentUser } = useAuth();
  const [user, setUser] = useState(null);
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('posts');

  useEffect(() => {
    loadUserData();
  }, [id]);

  const loadUserData = async () => {
    try {
      setLoading(true);
      const [profileRes, postsRes] = await Promise.all([
        usersAPI.getProfile(id),
        usersAPI.getPosts(id)
      ]);
      setUser(profileRes.data.user);
      setPosts(postsRes.data.posts);
    } catch (error) {
      console.error('加载用户资料失败:', error);
    } finally {
      setLoading(false);
    }
  };


  if (loading) {
    return <div className="container" style={{ textAlign: 'center', padding: '60px' }}>加载中...</div>;
  }

  if (!user) {
    return <div className="container" style={{ textAlign: 'center', padding: '60px' }}>用户不存在</div>;
  }

  const isOwnProfile = currentUser?.id === parseInt(id);

  return (
    <div className="feed-page">
      <nav className="feed-nav">
        <div className="nav-content">
          <h2 className="nav-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/feed')}>M@CHUS</h2>
          <button className="btn btn-outline" onClick={() => navigate(-1)}>返回</button>
        </div>
      </nav>

      <div className="feed-container">
        {/* 用户信息卡片 */}
        <div className="user-profile-card">
          <div className="profile-header-large">
            <div className="profile-avatar-xl">
              {user.avatarUrl ? (
                <img src={user.avatarUrl} alt="avatar" />
              ) : (
                <span>{user.nickname?.charAt(0) || 'U'}</span>
              )}
            </div>
            <div className="profile-info-main">
              <h1 className="profile-nickname">{user.nickname}</h1>
              <div className="profile-meta">
                {user.grade && <span className="meta-item">🎓 {gradeMap[user.grade] || user.grade}</span>}
                {user.gender && <span className="meta-item">👤 {genderMap[user.gender] || user.gender}</span>} 
              </div>
              {user.bio && <p className="profile-bio">{user.bio}</p>}
              {user.tags && user.tags.length > 0 && (
                <div className="profile-tags">
                  {user.tags.map((tag, i) => (
                    <span key={i} className="tag">{tag}</span>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="profile-stats">
            <div className="stat-item">
              <span className="stat-value">{user.postsCount}</span>
              <span className="stat-label">发布</span>
            </div>
            <div className="stat-item">
              <span className="stat-value">{user.participationsCount}</span>
              <span className="stat-label">参与</span>
            </div>
          </div>

        </div>

        {/* 帖子列表 */}
        <div className="posts-header">
          <h2>📝 Ta 的动态</h2>
          <span className="posts-count">共 {posts.length} 条</span>
        </div>

        {posts.length === 0 ? (
          <div className="empty-state">
            <p>暂无动态</p>
          </div>
        ) : (
          posts.map(post => (
            <div key={post.id} className="post-card">
              <p className="post-content">{post.content}</p>
              <div className="post-details">
                {post.eventTime && (
                  <div className="detail-item">
                    <span className="detail-icon">📅</span>
                    <span>{new Date(post.eventTime).toLocaleString()}</span>
                  </div>
                )}
                {post.location && (
                  <div className="detail-item">
                    <span className="detail-icon">📍</span>
                    <span>{post.location}</span>
                  </div>
                )}
              </div>
              {post.tags && post.tags.length > 0 && (
                <div className="post-tags">
                  {post.tags.map((tag, index) => (
                    <span key={index} className="tag">{tag}</span>
                  ))}
                </div>
              )}
              <div className="post-meta">
                <span>{new Date(post.createdAt).toLocaleString()}</span>
                <span>👥 {post.participantsCount} 人参与</span>
              </div>
            </div>
          ))
        )}
      </div>

    </div>
  );
};

export default UserProfile;
