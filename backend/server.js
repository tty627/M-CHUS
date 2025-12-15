const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const logger = require('./middleware/logger');
const authRoutes = require('./routes/auth');
const profileRoutes = require('./routes/profile');
const postsRoutes = require('./routes/posts');
const commentsRoutes = require('./routes/comments');
const notificationsRoutes = require('./routes/notifications');
const usersRoutes = require('./routes/users');
const checkinRoutes = require('./routes/checkin');
const feedbackRoutes = require('./routes/feedback');
const reportsRoutes = require('./routes/reports');
const activityChatRoutes = require('./routes/activityChat');
const forumRoutes = require('./routes/forum');

const app = express();
const PORT = process.env.PORT || 4040;

// Middleware
app.use(logger); // 访问日志
app.use(cors());
app.use(express.json());

// Static files for uploads (e.g., avatars)
const uploadsPath = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsPath));

// Routes
app.use('/api/auth', authRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api/posts', postsRoutes);
app.use('/api', commentsRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/users', usersRoutes);
app.use('/api/checkin', checkinRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/activity-chat', activityChatRoutes);
app.use('/api/forum', forumRoutes);

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', message: 'M@CHUS API is running' });
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: 'Something went wrong!' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`🚀 M@CHUS Backend server running on port ${PORT}`);
});
