import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { reportsAPI } from '../utils/api';

const AdminPanel = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('pending');
  const [processing, setProcessing] = useState(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!user?.is_admin) {
      navigate('/feed');
      return;
    }
    loadReports();
  }, [user, filter]);

  const loadReports = async () => {
    try {
      setLoading(true);
      const res = await reportsAPI.getReports(filter || undefined);
      setReports(res.data.reports);
    } catch (error) {
      console.error('加载举报列表失败:', error);
      if (error.response?.status === 403) {
        navigate('/feed');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReview = async (reportId, status) => {
    if (!window.confirm(status === 'approved' ? '确定通过举报并删除该帖子吗？' : '确定驳回此举报吗？')) {
      return;
    }
    setProcessing(reportId);
    try {
      await reportsAPI.reviewReport(reportId, status);
      loadReports();
    } catch (error) {
      alert(error.response?.data?.error || '处理失败');
    } finally {
      setProcessing(null);
    }
  };

  const statusMap = {
    pending: { label: '待处理', color: '#f59e0b' },
    approved: { label: '已通过', color: '#10b981' },
    rejected: { label: '已驳回', color: '#6b7280' }
  };

  if (!user?.is_admin) {
    return null;
  }

  return (
    <div className="feed-page">
      <nav className="feed-nav">
        <div className="nav-content">
          <h2 className="nav-logo" style={{ cursor: 'pointer' }} onClick={() => navigate('/feed')}>M@CHUS</h2>
          <div className="nav-actions">
            <span style={{ color: '#666' }}>管理员面板</span>
            <button className="btn btn-outline" onClick={() => navigate('/feed')}>返回</button>
          </div>
        </div>
      </nav>

      <div className="feed-container">
        <div className="admin-header" style={{ marginBottom: '20px' }}>
          <h2>🛡️ 举报审核</h2>
          <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
            <button 
              className={`btn ${filter === 'pending' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setFilter('pending')}
            >
              待处理
            </button>
            <button 
              className={`btn ${filter === 'approved' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setFilter('approved')}
            >
              已通过
            </button>
            <button 
              className={`btn ${filter === 'rejected' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setFilter('rejected')}
            >
              已驳回
            </button>
            <button 
              className={`btn ${filter === '' ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => setFilter('')}
            >
              全部
            </button>
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>加载中...</div>
        ) : reports.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '40px', color: '#666' }}>暂无举报</div>
        ) : (
          <div className="reports-list">
            {reports.map(report => (
              <div key={report.id} className="post-card" style={{ marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                  <div>
                    <span 
                      style={{ 
                        display: 'inline-block',
                        padding: '4px 8px', 
                        borderRadius: '4px', 
                        fontSize: '12px',
                        background: statusMap[report.status].color + '20',
                        color: statusMap[report.status].color
                      }}
                    >
                      {statusMap[report.status].label}
                    </span>
                    <span style={{ marginLeft: '8px', color: '#888', fontSize: '12px' }}>
                      {new Date(report.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <span style={{ color: '#dc3545', fontWeight: '500' }}>{report.reason}</span>
                </div>

                <div style={{ background: '#f9fafb', padding: '12px', borderRadius: '8px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                    <span style={{ fontSize: '12px', color: '#888' }}>
                      被举报内容 (发布者: {report.post.author.nickname})
                    </span>
                    <button
                      className="btn btn-outline"
                      style={{ padding: '4px 8px', fontSize: '12px' }}
                      onClick={() => navigate(`/feed?postId=${report.post.id}`)}
                    >
                      查看帖子 →
                    </button>
                  </div>
                  <div style={{ color: '#374151', marginBottom: '8px' }}>{report.post.content}</div>
                  {report.post.images && report.post.images.length > 0 && (
                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '8px' }}>
                      {report.post.images.map((img, idx) => (
                        <img
                          key={idx}
                          src={img}
                          alt="帖子图片"
                          style={{ width: '80px', height: '80px', objectFit: 'cover', borderRadius: '4px', cursor: 'pointer' }}
                          onClick={() => window.open(img, '_blank')}
                        />
                      ))}
                    </div>
                  )}
                  {report.post.budget && (
                    <div style={{ fontSize: '12px', color: '#10b981' }}>💰 预算: ¥{report.post.budget}</div>
                  )}
                </div>

                {report.description && (
                  <div style={{ marginBottom: '12px' }}>
                    <div style={{ fontSize: '12px', color: '#888', marginBottom: '4px' }}>举报说明</div>
                    <div style={{ color: '#6b7280' }}>{report.description}</div>
                  </div>
                )}

                <div style={{ fontSize: '12px', color: '#888', marginBottom: '12px' }}>
                  举报人: {report.reporter.nickname}
                  {report.reviewerNickname && (
                    <span style={{ marginLeft: '16px' }}>
                      处理人: {report.reviewerNickname} ({new Date(report.reviewedAt).toLocaleString()})
                    </span>
                  )}
                </div>

                {report.status === 'pending' && (
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button 
                      className="btn btn-primary"
                      onClick={() => handleReview(report.id, 'approved')}
                      disabled={processing === report.id}
                    >
                      {processing === report.id ? '处理中...' : '通过（删除帖子）'}
                    </button>
                    <button 
                      className="btn btn-outline"
                      onClick={() => handleReview(report.id, 'rejected')}
                      disabled={processing === report.id}
                    >
                      驳回
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;
