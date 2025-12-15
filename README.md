# M@CHUS - 校园社交网络

一个面向上海科技大学学生的校园社交网络应用。平台支持学生发布活动、寻找搭子/小圈子，并通过独特的「实名延迟揭示机制」，在保证安全的前提下建立真实可信的连接。

## 产品使命与愿景

- **使命**：让每一个需求可以被即时满足
- **愿景**：通过构建即时交流平台，在任何时间、任何地点，快速组建「小圈子」「搭子」等临时团队
- **应用场景**：
  - 技能/技术类指导（求助学习、课程、科研相关问题）
  - 陪伴/社交类需求（一起自习、运动、拼饭、看展等）

## 核心功能

### 用户系统
- 仅支持 `@shanghaitech.edu.cn` 学校邮箱注册
- **邮箱验证**：注册后需点击邮件链接激活账户
- **忘记密码**：支持通过邮箱重置密码
- **注册限流**：防止恶意注册和邮件轰炸
- 使用 bcrypt 密码哈希 + JWT 身份认证

### 个人资料
- 必填：真实姓名（私密）、昵称（公开）、年级、性别、简介、标签
- 真实姓名仅在对方参与你的帖子后才会显示
- 支持头像上传

### 帖子信息流
- 发布活动/需求，包含时间、地点、人数、标签等信息
- **搜索与筛选**：按关键词、标签筛选帖子
- **评论功能**：对帖子发表评论
- 管理员和作者可编辑/删除帖子

### 参与机制
- 点击「参与」加入活动
- 参与后可查看发起者真实姓名和其他参与者信息
- 支持取消参与

### 通知中心
- 实时通知：有人参与你的活动、评论你的帖子、论坛帖子有新回复
- 支持一键全部已读

### 活动工具
- **签到验证**：发布者生成 6 位签到码（有效期 30 分钟），参与者输入签到码完成到场验证
- **活动评价**：已签到用户可进行 1-5 星评分与文字评价
- **活动群聊**：活动参与者可在群聊中讨论，后来者可查看历史消息

### 论坛
- 板块：💬 综合讨论
- 发帖、回复、浏览量统计；回复会通知作者

### 举报与管理员面板
- 用户可举报违规内容
- 管理员可在 `/admin` 审核举报（通过后删除帖子）

### 用户主页
- 查看其他用户的公开资料
- 查看用户发布的所有帖子

## 技术栈

### 后端
- **Node.js + Express.js** - RESTful API
- **PostgreSQL** - 关系型数据库
- **bcrypt** - 密码哈希
- **jsonwebtoken** - JWT 认证
- **nodemailer** - 邮件发送
- **express-rate-limit** - 接口限流
- **multer** - 文件上传

### 前端
- **React 18** - 前端框架
- **React Router v6** - 路由
- **Vite** - 构建工具
- **Axios** - HTTP 客户端

## 项目结构

```
machus-campus-social/
├── backend/
│   ├── config/
│   │   └── database.js          # 数据库连接
│   ├── middleware/
│   │   ├── auth.js              # JWT 鉴权中间件
│   │   └── logger.js            # 访问日志
│   ├── routes/
│   │   ├── auth.js              # 认证（注册/登录/重置密码）
│   │   ├── profile.js           # 个人资料
│   │   ├── posts.js             # 帖子 / 活动
│   │   ├── comments.js          # 评论
│   │   ├── notifications.js     # 通知
│   │   ├── users.js             # 用户主页
│   │   ├── checkin.js           # 签到码
│   │   ├── feedback.js          # 活动评价/平台反馈
│   │   ├── reports.js           # 举报
│   │   ├── activityChat.js      # 活动群聊
│   │   └── forum.js             # 论坛
│   ├── scripts/
│   │   └── migrate.js           # 数据库迁移
│   ├── uploads/                 # 上传文件目录
│   ├── .env.example
│   ├── package.json
│   └── server.js
│
├── frontend/
│   ├── src/
│   │   ├── context/
│   │   │   └── AuthContext.jsx
│   │   ├── pages/
│   │   │   ├── Register.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── EmailSent.jsx
│   │   │   ├── VerifyEmail.jsx
│   │   │   ├── ForgotPassword.jsx
│   │   │   ├── ResetPassword.jsx
│   │   │   ├── ProfileSetup.jsx
│   │   │   ├── Feed.jsx
│   │   │   ├── CreatePost.jsx
│   │   │   ├── UserProfile.jsx
│   │   │   ├── AdminPanel.jsx
│   │   │   ├── Forum.jsx
│   │   │   └── ForumTopic.jsx
│   │   ├── utils/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
│
├── CHANGELOG.md
└── README.md
```

## 数据库设计

### users
用户表，存储账户和个人资料信息

### posts
帖子表，存储活动/需求发布内容

### participations
参与记录表，记录用户参与的帖子

### comments
评论表，存储帖子评论

### notifications
通知表，存储系统通知

### checkins
签到码表

### feedbacks
活动评价与平台反馈表

### reports
举报记录表

### activity_messages
活动群聊消息表

### forum_topics
论坛帖子表

### forum_replies
论坛回复表

### email_verification_tokens
邮箱验证令牌表

### password_reset_tokens
密码重置令牌表

## 本地运行

### 环境要求
- Node.js v16+
- PostgreSQL v12+
- npm 或 yarn

### 1. 数据库初始化

```bash
psql -U postgres
CREATE DATABASE machus_db;
\q
```

### 2. 后端启动

```bash
cd backend
npm install

# 配置环境变量
cp .env.example .env
# 编辑 .env 填写数据库密码、JWT 密钥、邮箱配置等

# 运行迁移
npm run migrate

# 启动开发服务器
npm run dev
```

后端默认运行在 `http://localhost:4040`

### 3. 前端启动

```bash
cd frontend
npm install
npm run dev
```

前端默认运行在 `http://localhost:3000`

## 环境变量配置

```env
# 服务器
PORT=4040

# 数据库
DB_HOST=localhost
DB_PORT=5432
DB_NAME=machus_db
DB_USER=postgres
DB_PASSWORD=your_password

# JWT
JWT_SECRET=your_jwt_secret

# 邮件（示例为 126 邮箱）
MAIL_HOST=smtp.126.com
MAIL_PORT=465
MAIL_USER=your_email@126.com
MAIL_PASS=your_smtp_password

# 前端地址（用于邮件中的链接）
FRONTEND_URL=http://localhost:3000
```

## API 概览

### 认证
- `POST /api/auth/register` - 注册
- `POST /api/auth/login` - 登录
- `GET /api/auth/verify-email` - 验证邮箱
- `POST /api/auth/forgot-password` - 请求重置密码
- `POST /api/auth/reset-password` - 重置密码

### 个人资料
- `GET /api/profile/me` - 获取当前用户资料
- `PUT /api/profile/complete` - 完善资料
- `POST /api/profile/avatar` - 上传头像

### 帖子
- `GET /api/posts` - 获取帖子列表（支持搜索筛选）
- `POST /api/posts` - 发布帖子
- `POST /api/posts/upload-images` - 上传活动图片
- `PUT /api/posts/:id` - 编辑帖子
- `DELETE /api/posts/:id` - 删除帖子
- `POST /api/posts/:id/participate` - 参与帖子
- `DELETE /api/posts/:id/participate` - 取消参与
- `GET /api/posts/:id/participants` - 获取参与者列表
- `PUT /api/posts/:id/lock` - 锁定/解锁活动（发布者/管理员）

### 评论
- `GET /api/posts/:postId/comments` - 获取评论
- `POST /api/posts/:postId/comments` - 发表评论
- `DELETE /api/comments/:id` - 删除评论

### 通知
- `GET /api/notifications` - 获取通知列表
- `PUT /api/notifications/:id/read` - 标记已读
- `PUT /api/notifications/read-all` - 全部已读

### 活动工具（签到 / 评价 / 举报）
- `POST /api/checkin/:postId/generate` - 生成签到码（发布者）
- `POST /api/checkin/:postId/verify` - 验证签到码（参与者）
- `GET /api/checkin/:postId/status` - 获取签到状态
- `POST /api/feedback/:postId` - 提交活动评价（需签到）
- `GET /api/feedback/:postId` - 获取活动评价列表
- `POST /api/reports/:postId` - 举报帖子
- `GET /api/reports/reasons` - 获取举报原因列表
- `GET /api/reports/admin/all` - 管理员查看举报列表
- `PUT /api/reports/admin/:reportId` - 管理员处理举报

### 活动群聊
- `GET /api/activity-chat/:postId` - 获取群聊消息
- `POST /api/activity-chat/:postId` - 发送群聊消息

### 论坛
- `GET /api/forum/categories` - 获取板块分类
- `GET /api/forum/topics` - 获取帖子列表
- `GET /api/forum/topics/:id` - 获取帖子详情及回复
- `POST /api/forum/topics` - 发布新帖子
- `DELETE /api/forum/topics/:id` - 删除帖子
- `POST /api/forum/topics/:id/replies` - 发布回复
- `DELETE /api/forum/replies/:id` - 删除回复

### 用户
- `GET /api/users/:id/profile` - 获取用户公开资料
- `GET /api/users/:id/posts` - 获取用户帖子

## 安全特性

- 密码 bcrypt 哈希存储
- JWT Token 认证
- 邮箱验证防止虚假注册
- 注册接口限流（每 IP 每 15 分钟最多 5 次）
- 同一邮箱 2 分钟内不能重复发送验证邮件
- 真实姓名延迟揭示机制保护隐私

## License

MIT

## 作者与背景

本项目为上海科技大学校园社交网络 MVP，用于验证校园即时社交与搭子匹配场景的可行性。
