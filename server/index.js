
require("dotenv").config();

const supabase = require("./supabaseClient");
const express = require("express");
const sessionTimeouts = new Map();
const SESSION_TIMEOUT = 30 * 60 * 1000; // 30 minutes
function clearSessionTimeout(sessionId) {
  const timer = sessionTimeouts.get(sessionId);

  if (timer) {
    clearTimeout(timer);
    sessionTimeouts.delete(sessionId);
  }
}
const cors = require("cors");
const http = require("http");
const { Server } = require("socket.io");
const authMiddleware = require("./middleware/authMiddleware");
const sessionRoutes = require("./routes/sessionRoutes");
const { createClient } = require("@supabase/supabase-js");

const app = express();
const server = http.createServer(app);

// Middleware
const allowedOrigins = [
  "http://localhost:3000",
  "https://student-mentor-connect-m43cvxsq0-sarnali.vercel.app",
  "https://student-mentor-connect-kappa.vercel.app",
  "https://student-mentor-connect-rn7emm06v-sarnali.vercel.app",
  process.env.FRONTEND_URL
].filter(Boolean);

app.use(
  cors({
    origin: allowedOrigins
  })
);

app.use(express.json());

// Session routes
app.use("/api/sessions", sessionRoutes);

// Socket.IO setup
const io = new Server(server, {
  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"]
  }
});

// Health check
app.get("/api/health", (req, res) => {
  res.json({
    message: "MentorConnect backend is running!",
    status: "success"
  });
});

// Protected API
app.get("/api/protected", authMiddleware, (req, res) => {
  res.json({
    success: true,
    message: "You have accessed a protected API!",
    user: {
      id: req.user.id,
      email: req.user.email
    }
  });
});

// Socket authentication
io.use(async (socket, next) => {
  try {
    const token = socket.handshake.auth?.accessToken;

    if (!token) {
      return next(new Error("Authentication token required"));
    }

    const { data, error } = await supabase.auth.getUser(token);

    if (error || !data.user) {
      return next(new Error("Invalid or expired access token"));
    }

    socket.user = data.user;

    socket.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_PUBLISHABLE_KEY,
      {
        global: {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      }
    );

    next();

  } catch (error) {
    console.error("Socket authentication error:", error.message);
    next(new Error("Socket authentication failed"));
  }
});

// Authenticated socket connection
io.on("connection", (socket) => {
  console.log("Authenticated user connected:", socket.user.id);

  // Join an authorized session
  socket.on("join-session", async (payload = {}, acknowledge) => {
    const reply =
      typeof acknowledge === "function" ? acknowledge : () => {};

    try {
      const { sessionId } = payload;

      if (!sessionId || typeof sessionId !== "string") {
        return reply({
          success: false,
          message: "Valid session ID is required"
        });
      }

      const { data: session, error } = await socket.supabase
        .from("sessions")
        .select("id, mentor_id, student_id, status")
        .eq("id", sessionId)
        .maybeSingle();

      if (error || !session) {
        return reply({
          success: false,
          message: "Session not found or access denied"
        });
      }

      const isParticipant =
        session.mentor_id === socket.user.id ||
        session.student_id === socket.user.id;

      if (!isParticipant) {
        return reply({
          success: false,
          message: "You are not authorized to join this session"
        });
      }

      if (session.status !== "active") {
        return reply({
          success: false,
          message: "This session is not active"
        });
      }
clearSessionTimeout(session.id);
      await socket.join(`session:${session.id}`);

      return reply({
        success: true,
        message: "Successfully joined session room",
        sessionId: session.id
      });

    } catch (error) {
      console.error("Join session room error:", error.message);

      return reply({
        success: false,
        message: "Unable to join session room"
      });
    }
  });

  // Notify both participants when the mentor ends a session
  socket.on("session-ended", async (payload = {}) => {
    try {
      const { sessionId } = payload;

      if (typeof sessionId !== "string") return;

      const { data: session, error } = await socket.supabase
        .from("sessions")
        .select("id, mentor_id, status")
        .eq("id", sessionId)
        .maybeSingle();

      if (
        error ||
        !session ||
        session.mentor_id !== socket.user.id ||
        session.status !== "ended" ||
        !socket.rooms.has(`session:${sessionId}`)
      ) {
        return;
      }

      io.to(`session:${sessionId}`).emit("session-ended", {
        message: "Session ended successfully!"
      });

    } catch (error) {
      console.error("Session ended notification error:", error.message);
    }
  });

  // Save code and synchronize with the other participant
  socket.on("code-change", async (payload = {}) => {
    try {
      const { sessionId, code, language } = payload;

      if (
        typeof sessionId !== "string" ||
        typeof code !== "string" ||
        code.length > 100000 ||
        typeof language !== "string" ||
        language.length > 30
      ) {
        return;
      }

      const roomName = `session:${sessionId}`;

      if (!socket.rooms.has(roomName)) {
        return;
      }

      const { error } = await socket.supabase
        .from("session_code")
        .upsert(
          {
            session_id: sessionId,
            code,
            language,
            updated_at: new Date().toISOString()
          },
          { onConflict: "session_id" }
        );

      if (error) {
        console.error("Code save error:", error.message);
        return;
      }

      socket.to(roomName).emit("code-change", {
        code,
        language
      });

    } catch (error) {
      console.error("Code synchronization error:", error.message);
    }
  });

  // Send chat message
  socket.on("send-message", async (payload = {}, acknowledge) => {
    const reply =
      typeof acknowledge === "function" ? acknowledge : () => {};

    try {
      const { sessionId, content } = payload;

      if (
        typeof sessionId !== "string" ||
        typeof content !== "string" ||
        !content.trim() ||
        content.trim().length > 2000
      ) {
        return reply({
          success: false,
          message: "Please enter a valid message (maximum 2000 characters)."
        });
      }

      const roomName = `session:${sessionId}`;

      if (!socket.rooms.has(roomName)) {
        return reply({
          success: false,
          message: "Join the session before sending messages."
        });
      }

      const { data: session, error: sessionError } =
        await socket.supabase
          .from("sessions")
          .select("id, status")
          .eq("id", sessionId)
          .maybeSingle();

      if (sessionError || !session || session.status !== "active") {
        return reply({
          success: false,
          message: "This session is not active."
        });
      }

      const { data: message, error } = await socket.supabase
        .from("messages")
        .insert({
          session_id: sessionId,
          sender_id: socket.user.id,
          content: content.trim(),
          message_type: "chat"
        })
        .select(
          "id, session_id, sender_id, content, message_type, created_at"
        )
        .single();

      if (error) {
        console.error("Message save error:", error.message);

        return reply({
          success: false,
          message: "Unable to save message."
        });
      }

      io.to(roomName).emit("new-message", message);

      return reply({
        success: true,
        message: "Message sent successfully."
      });

    } catch (error) {
      console.error("Send message error:", error.message);

      return reply({
        success: false,
        message: "Unable to send message."
      });
    }
  });

  // Retrieve previous chat messages
  socket.on("get-messages", async (payload = {}, acknowledge) => {
    const reply =
      typeof acknowledge === "function" ? acknowledge : () => {};

    try {
      const { sessionId } = payload;

      if (
        typeof sessionId !== "string" ||
        !socket.rooms.has(`session:${sessionId}`)
      ) {
        return reply({
          success: false,
          message: "Join the session before loading messages."
        });
      }

      const { data: messages, error } = await socket.supabase
        .from("messages")
        .select(
          "id, session_id, sender_id, content, message_type, created_at"
        )
        .eq("session_id", sessionId)
        .order("created_at", { ascending: true });

      if (error) {
        console.error("Message fetch error:", error.message);

        return reply({
          success: false,
          message: "Unable to load messages."
        });
      }

      return reply({
        success: true,
        messages: messages || []
      });

    } catch (error) {
      console.error("Get messages error:", error.message);

      return reply({
        success: false,
        message: "Unable to load messages."
      });
    }
  });

  // Disconnect
  const disconnectedSessionRooms = [];
  // Handle participant disconnection
// Handle participant disconnection
socket.on("disconnecting", () => {
  console.log("User disconnecting:", socket.id);

  for (const roomName of socket.rooms) {
    if (roomName.startsWith("session:")) {
      disconnectedSessionRooms.push(roomName);
      socket.to(roomName).emit("participant-disconnected", {
        userId: socket.user?.id,
        message: "The other participant disconnected."
      });
    }
  }
});


// Check whether both participants have disconnected
socket.on("disconnect", async () => {
  console.log("User disconnected:", socket.id);

  for (const roomName of disconnectedSessionRooms) {
    const sessionId = roomName.replace("session:", "");

    try {
      // Check whether anyone is still in the session room
      const remainingSockets = await io.in(roomName).fetchSockets();

      // Start timeout only when both participants are disconnected
      if (remainingSockets.length === 0 && !sessionTimeouts.has(sessionId)) {
        console.log("Starting 30-minute timeout for session:", sessionId);

        const timer = setTimeout(async () => {
          try {
            const { data: session, error } = await socket.supabase
              .from("sessions")
              .select("id, status")
              .eq("id", sessionId)
              .maybeSingle();

            if (error) {
              console.error("Session timeout fetch error:", error.message);
              return;
            }

            if (session && session.status === "active") {
              const { error: updateError } = await socket.supabase
                .from("sessions")
                .update({ status: "ended" })
                .eq("id", sessionId)
                .eq("status", "active");

              if (updateError) {
                console.error("Session timeout update error:", updateError.message);
              } else {
                console.log("Session automatically ended:", sessionId);
              }
            }
          } catch (error) {
            console.error("Session timeout error:", error.message);
          } finally {
            sessionTimeouts.delete(sessionId);
          }
        }, SESSION_TIMEOUT);

        sessionTimeouts.set(sessionId, timer);
      }
    } catch (error) {
      console.error("Disconnect timeout check error:", error.message);
    }
  }
});
  // =====================================
  // WEBRTC SIGNALING EVENTS
  // =====================================

  // Relay SDP offer to the other participant
  socket.on("webrtc-offer", (payload = {}) => {
    try {
      const { sessionId, offer } = payload;
      const roomName = `session:${sessionId}`;

      if (
        typeof sessionId !== "string" ||
        !socket.rooms.has(roomName) ||
        !offer ||
        offer.type !== "offer" ||
        typeof offer.sdp !== "string"
      ) {
        return;
      }

      socket.to(roomName).emit("webrtc-offer", {
        offer,
        senderId: socket.user.id
      });

      console.log("WebRTC offer sent for session:", sessionId);

    } catch (error) {
      console.error("WebRTC offer error:", error.message);
    }
  });

  // Relay SDP answer to the other participant
  socket.on("webrtc-answer", (payload = {}) => {
    try {
      const { sessionId, answer } = payload;
      const roomName = `session:${sessionId}`;

      if (
        typeof sessionId !== "string" ||
        !socket.rooms.has(roomName) ||
        !answer ||
        answer.type !== "answer" ||
        typeof answer.sdp !== "string"
      ) {
        return;
      }

      socket.to(roomName).emit("webrtc-answer", {
        answer,
        senderId: socket.user.id
      });

      console.log("WebRTC answer sent for session:", sessionId);

    } catch (error) {
      console.error("WebRTC answer error:", error.message);
    }
  });

  // Relay ICE candidates to the other participant
  socket.on("webrtc-ice-candidate", (payload = {}) => {
    try {
      const { sessionId, candidate } = payload;
      const roomName = `session:${sessionId}`;

      if (
        typeof sessionId !== "string" ||
        !socket.rooms.has(roomName) ||
        !candidate ||
        typeof candidate.candidate !== "string"
      ) {
        return;
      }

      socket.to(roomName).emit("webrtc-ice-candidate", {
        candidate,
        senderId: socket.user.id
      });

    } catch (error) {
      console.error("ICE candidate error:", error.message);
    }
  });


// Share microphone and camera status with the other participant
socket.on("webrtc-media-state", (payload = {}) => {
  try {
    const { sessionId, micOn, cameraOn } = payload;
    const roomName = `session:${sessionId}`;

    if (
      typeof sessionId !== "string" ||
      !socket.rooms.has(roomName) ||
      typeof micOn !== "boolean" ||
      typeof cameraOn !== "boolean"
    ) {
      return;
    }

    socket.to(roomName).emit("webrtc-media-state", {
      micOn,
      cameraOn,
      senderId: socket.user.id
    });

  } catch (error) {
    console.error("Media state error:", error.message);
  }
});

  // Notify the other participant when a video call ends
  socket.on("webrtc-call-ended", (payload = {}) => {
    const { sessionId } = payload;
    const roomName = `session:${sessionId}`;

    if (
      typeof sessionId !== "string" ||
      !socket.rooms.has(roomName)
    ) {
      return;
    }

    socket.to(roomName).emit("webrtc-call-ended", {
      senderId: socket.user.id
    });
  });
});
// Start backend server
const PORT = process.env.PORT || 5000;

server.listen(PORT, () => {
  console.log(`MentorConnect backend running on port ${PORT}`);
});
