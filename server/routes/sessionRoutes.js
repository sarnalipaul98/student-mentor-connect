
const express = require("express");
const crypto = require("crypto");
const authMiddleware = require("../middleware/authMiddleware");

const router = express.Router();

// =====================================
// CREATE SESSION (MENTOR ONLY)
// =====================================

router.post("/create", authMiddleware, async (req, res) => {
  try {
    const { title, description } = req.body || {};

    if (!title || !title.trim()) {
      return res.status(400).json({
        success: false,
        message: "Session title is required",
      });
    }

    // Verify mentor role
    const { data: profile, error: profileError } = await req.supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (profileError || !profile || profile.role !== "mentor") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can create sessions",
      });
    }

    // Generate unique session code
    const sessionCode = crypto.randomBytes(8).toString("hex");

    // Save session
    const { data: session, error } = await req.supabase
      .from("sessions")
      .insert({
        mentor_id: req.user.id,
        session_code: sessionCode,
        title: title.trim(),
        description: description || null,
        status: "created",
      })
      .select()
      .single();

    if (error) {
      console.error("Create session error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to create session",
      });
    }

    return res.status(201).json({
      success: true,
      message: "Session created successfully",
      session,
      joinLink: `${process.env.FRONTEND_URL || "http://localhost:3000"}/join-session/${sessionCode}`,
    });

  } catch (error) {
    console.error("Session creation error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});


// =====================================
// JOIN SESSION (STUDENT ONLY)
// =====================================

router.post("/join", authMiddleware, async (req, res) => {
  try {
    const { sessionCode } = req.body || {};

    if (!sessionCode || !sessionCode.trim()) {
      return res.status(400).json({
        success: false,
        message: "Session code is required",
      });
    }

    // Verify student role
    const { data: profile, error: profileError } = await req.supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (profileError || !profile || profile.role !== "student") {
      return res.status(403).json({
        success: false,
        message: "Only students can join sessions",
      });
    }

    // Join through the secure Supabase database function
    const { data, error } = await req.supabase.rpc("join_session", {
      p_session_code: sessionCode.trim(),
    });

    if (error) {
      console.error("Join session error:", error.message);

      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    if (!data || data.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Session could not be found or joined",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Session joined successfully",
      session: data[0],
    });

  } catch (error) {
    console.error("Join session error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});

// =====================================
// START SESSION (MENTOR ONLY)
// =====================================

router.post("/start", authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.body || {};

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: "Session ID is required",
      });
    }

    // Verify mentor role
    const { data: profile, error: profileError } = await req.supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (profileError || !profile || profile.role !== "mentor") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can start sessions",
      });
    }

    // Start the session using the database function
    const { data, error } = await req.supabase.rpc("start_session", {
      p_session_id: sessionId,
    });

    if (error) {
      console.error("Start session error:", error.message);

      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Session started successfully",
      session: data[0],
    });

  } catch (error) {
    console.error("Start session error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});
// =====================================
// END SESSION (MENTOR ONLY)
// =====================================

router.post("/end", authMiddleware, async (req, res) => {
  try {
    const { sessionId } = req.body || {};

    if (!sessionId) {
      return res.status(400).json({
        success: false,
        message: "Session ID is required",
      });
    }

    // Verify mentor role
    const { data: profile, error: profileError } = await req.supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (profileError || !profile || profile.role !== "mentor") {
      return res.status(403).json({
        success: false,
        message: "Only mentors can end sessions",
      });
    }

    // End session using database function
    const { data, error } = await req.supabase.rpc("end_session", {
      p_session_id: sessionId,
    });

    if (error) {
      console.error("End session error:", error.message);

      return res.status(400).json({
        success: false,
        message: error.message,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Session ended successfully",
      session: data[0],
    });

  } catch (error) {
    console.error("End session error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});
// =====================================
// GET MY SESSIONS
// =====================================

router.get("/my-sessions", authMiddleware, async (req, res) => {
  try {
    // Get logged-in user's role
    const { data: profile, error: profileError } = await req.supabase
      .from("profiles")
      .select("role")
      .eq("id", req.user.id)
      .single();

    if (profileError || !profile) {
      return res.status(404).json({
        success: false,
        message: "User profile not found",
      });
    }

    // Fetch sessions based on role
    const column = profile.role === "mentor" ? "mentor_id" : "student_id";

    const { data: sessions, error } = await req.supabase
      .from("sessions")
      .select("*")
      .eq(column, req.user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("Fetch sessions error:", error.message);

      return res.status(500).json({
        success: false,
        message: "Unable to fetch sessions",
      });
    }

    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions,
    });

  } catch (error) {
    console.error("Get sessions error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Server error",
    });
  }
});
module.exports = router;
