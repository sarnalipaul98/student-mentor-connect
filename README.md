# MentorConnect
## Real-Time 1-on-1 Mentor–Student Collaboration Platform

### 1. Introduction

MentorConnect is a web-based platform designed to connect mentors and students through private one-on-one online sessions. It provides an interactive environment where students can receive technical guidance from mentors, discuss problems, and collaborate on coding activities.

The platform combines video and audio communication, real-time messaging, and a shared code editor to make remote learning more effective and convenient.

### 2. Research and Problem Statement

In traditional online learning, students often face difficulties getting individual attention, asking technical questions, and collaborating with mentors in real time.

Existing communication platforms may provide video calls and messaging, but students may still need separate tools for coding collaboration.

Based on this research, MentorConnect aims to bring essential mentorship and coding collaboration features together in one platform.

**Problems Identified:**
- Limited individual interaction between mentors and students.
- Difficulty discussing and solving coding problems remotely.
- Switching between multiple applications for communication and coding.
- Lack of a common collaborative learning environment.

**Proposed Solution:**

MentorConnect provides a single platform with private sessions, video calls, instant messaging, and a shared code editor.

### 3. Objectives

- Connect mentors and students through a single platform.
- Provide secure registration and login.
- Support separate mentor and student roles.
- Enable private one-on-one sessions.
- Provide real-time video and audio communication.
- Support instant messaging.
- Allow mentors and students to write and edit code together.
- Maintain session and communication records.

### 4. Technology Stack and Reasons for Selection

| Technology | Purpose | Reason for Selection |
|---|---|---|
| Next.js | Frontend framework | Provides routing, server-side capabilities and structured application development. |
| React.js | User interface | Supports reusable and interactive components. |
| TypeScript | Programming language | Helps identify errors and improves code reliability. |
| Tailwind CSS | Styling | Makes responsive UI development faster. |
| Node.js | Backend runtime | Allows JavaScript development on the server. |
| Express.js | Backend framework | Simplifies API development and routing. |
| Supabase | Database and authentication platform | Provides PostgreSQL database and authentication services. |
| PostgreSQL | Database | Stores structured user, session and message information. |
| Socket.io | Real-time communication | Supports instant messaging, code synchronization and WebRTC signaling. |
| WebRTC | Video and audio | Enables real-time peer-to-peer audio and video communication. |
| Monaco Editor | Code editor | Provides a powerful coding interface inside the application. |

### 5. Libraries and Their Functionality

**Frontend Libraries**

- `next` – Provides the application framework, routing and frontend development environment.
- `react` – Builds reusable UI components.
- `typescript` – Provides static type checking.
- `tailwindcss` – Helps design responsive and modern user interfaces.
- `@monaco-editor/react` – Integrates the Monaco code editor into React.

**Backend Libraries**

- `express` – Creates backend APIs and handles HTTP requests.
- `cors` – Controls cross-origin requests between frontend and backend.
- `dotenv` – Manages environment variables securely.
- `@supabase/supabase-js` – Connects the application to Supabase services.
- `socket.io` – Enables real-time communication between users.
- `socket.io-client` – Connects the frontend to the Socket.io server.

**Communication Technologies**

- `WebRTC` – Handles real-time audio and video communication.
- `STUN` – Helps peers discover their public network addresses.
- `TURN` – Relays media when direct peer-to-peer communication is not possible.

### 6. Functionalities of the Project

**1. User Registration and Login**
- Students and mentors can create accounts.
- Users can log in securely.
- The system identifies users according to their roles.

**2. Role-Based Dashboards**
- Mentors access the mentor dashboard.
- Students access the student dashboard.
- Users can access features according to their permissions.

**3. Private Mentorship Sessions**
- A mentor and a student can participate in a private session.
- Session information and status are maintained.

**4. Real-Time Chat**
- Mentors and students can exchange instant messages.
- Messages are associated with their respective sessions.

**5. Video and Audio Communication**
- Users can communicate through live video and audio.
- WebRTC supports peer-to-peer communication.

**6. Collaborative Code Editor**
- Mentors and students can write and edit code together.
- Monaco Editor provides the coding interface.
- Socket.io synchronizes code changes in real time.

**7. Session Management**
- Users can access their sessions.
- Session details and related information are stored in the database.

### 7. System Architecture

The project follows a client-server architecture.

- **Frontend:** Next.js, React.js and Tailwind CSS.
- **Backend:** Node.js and Express.js.
- **Authentication:** Supabase Auth.
- **Database:** Supabase PostgreSQL.
- **Real-Time Communication:** Socket.io.
- **Video and Audio:** WebRTC.
- **Code Editing:** Monaco Editor.

### 8. Future Enhancements

- Mentor ratings and reviews.
- Session scheduling and reminders.
- Screen sharing.
- Code execution support.
- Notifications.
- Session history and reports.

### 9. Conclusion

MentorConnect aims to make online technical mentorship more interactive, collaborative and accessible. By integrating authentication, private sessions, real-time communication and collaborative coding into one platform, it provides a convenient environment for students to learn directly from mentors.

The project demonstrates the practical use of modern web technologies to solve real-world problems in online education and technical collaboration.
## System Architecture

The system uses Next.js for the frontend, Express.js for
the backend, Supabase for authentication and database
management, and Socket.IO for real-time communication.

[View Architecture Design](docs/architecture.md)

## Database Design

The database uses PostgreSQL through Supabase.
The profiles table stores user information and roles.

[View ER Diagram](docs/er-diagram.md)


## 🔗 Project Links
### 🌐 Live Deployment
- **Frontend (Vercel):** https://student-mentor-connect-kappa.vercel.app
- **Backend (Render):** https://student-mentor-connect.onrender.com

### 💻 GitHub Repositories
- **Main Repository:** https://github.com/sarnalipaul98/student-mentor-connect
- **Frontend Source Code:** https://github.com/sarnalipaul98/student-mentor-connect/tree/main/client
- **Backend Source Code:** https://github.com/sarnalipaul98/student-mentor-connect/tree/main/server

### 🛠️ Technologies Used

- Frontend: Next.js, React, TypeScript, Tailwind CSS
- Backend: Node.js, Express.js
- Database & Authentication: Supabase
- Real-time Communication: Socket.IO
- Video Calling: WebRTC
- Code Editor: Monaco Editor
- Deployment: Vercel and Render


