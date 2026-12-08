
# MentorConnect - System Architecture

## 1. Overview
MentorConnect is a real-time one-on-one
mentor-student collaboration platform.

## 2. Architecture Layers

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS
- Monaco Editor

### Backend
- Node.js
- Express.js

### Real-time Communication
- Socket.io
- WebRTC
- STUN/TURN servers

### Database and Authentication
- Supabase Auth
- PostgreSQL

## 3. Application Workflow
1. Mentor and student log in.
2. Mentor creates a private session.
3. Student joins the session.
4. Both users communicate through video and chat.
5. Both users collaborate using a shared code editor.
6. Session data is stored in PostgreSQL.

## 4. Deployment
- Frontend: Vercel
- Backend: Render
- Database: Supabase
