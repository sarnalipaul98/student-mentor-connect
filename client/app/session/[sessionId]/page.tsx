"use client";

import { useEffect, useRef, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Editor from "@monaco-editor/react";
import { io, Socket } from "socket.io-client";
import { createSupabaseClient } from "@/lib/supabase/client";




type CodeUpdate = {
  code: string;
  language: string;
};

type ChatMessage = {
  id: string;
  session_id: string;
  sender_id: string | null;
  content: string;
  message_type: "chat" | "system";
  created_at: string;
};

export default function SessionEditorPage() {
  const params = useParams();
  const router = useRouter();
  const sessionId = params.sessionId as string;

  const [language, setLanguage] = useState("javascript");

  const [code, setCode] = useState(
    'console.log("Welcome to Student-Mentor Connect!");'
  );

  const [status, setStatus] = useState("Connecting...");
  const [isMentor, setIsMentor] = useState(false);
const [ending, setEnding] = useState(false);

const [currentUserId, setCurrentUserId] = useState("");
const [messages, setMessages] = useState<ChatMessage[]>([]);
const [newMessage, setNewMessage] = useState("");
const [chatLoading, setChatLoading] = useState(true);
const [sending, setSending] = useState(false);

  // WebRTC references
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);

  const pendingIceCandidatesRef = useRef<RTCIceCandidateInit[]>([]);

  // WebRTC states
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [callStatus, setCallStatus] = useState("Not connected");
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCameraOn, setIsCameraOn] = useState(true);
  const [isCalling, setIsCalling] = useState(false);

const [remoteMicOn, setRemoteMicOn] = useState(true);
const [remoteCameraOn, setRemoteCameraOn] = useState(true);


const isMentorRef = useRef(false);
const currentUserIdRef = useRef("");


const createPeerConnection = () => {
  if (peerConnectionRef.current) {
    return peerConnectionRef.current;
  }

  const peerConnection = new RTCPeerConnection({
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
    ],
  });

  peerConnection.onicecandidate = (event) => {
    if (event.candidate) {
      socketRef.current?.emit("webrtc-ice-candidate", {
        sessionId,
        candidate: event.candidate.toJSON(),
      });
    }
  };

  peerConnection.ontrack = (event) => {
    if (event.streams[0]) {
      setRemoteStream(event.streams[0]);
    }
  };

  peerConnection.onconnectionstatechange = () => {
    const state = peerConnection.connectionState;

    if (state === "connected") {
      setCallStatus("Connected");
    } else if (state === "connecting") {
      setCallStatus("Connecting...");
    } else if (state === "disconnected") {
      setCallStatus("Disconnected");
    } else if (state === "failed") {
      setCallStatus("Connection failed");
    } else if (state === "closed") {
      setCallStatus("Call ended");
    }
  };

  peerConnectionRef.current = peerConnection;
  return peerConnection;
};

const getLocalMedia = async () => {
  try {
    if (localStreamRef.current) {
      return localStreamRef.current;
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    });

    localStreamRef.current = stream;
    setLocalStream(stream);
    setIsMicOn(true);
setIsCameraOn(true);

socketRef.current?.emit("webrtc-media-state", {
  sessionId,
  micOn: true,
  cameraOn: true,
});

    return stream;
  } catch (error) {
    console.error("Camera or microphone permission error:", error);
    setCallStatus("Camera or microphone permission denied");
    return null;
  }
};

const startVideoCall = async () => {
  if (!isMentor) {
    setCallStatus("Waiting for mentor to start the call");
    return;
  }

  if (!socketRef.current?.connected || !joinedRef.current) {
    setCallStatus("Connection to session unavailable");
    return;
  }

  try {
    setIsCalling(true);
    setCallStatus("Starting video call...");

    const stream = await getLocalMedia();
    if (!stream) {
      setIsCalling(false);
      return;
    }

    const peerConnection = createPeerConnection();

    stream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, stream);
    });

    const offer = await peerConnection.createOffer();
    await peerConnection.setLocalDescription(offer);

    socketRef.current.emit("webrtc-offer", {
      sessionId,
      offer,
    });

    setCallStatus("Calling student...");
  } catch (error) {
    console.error("Unable to start video call:", error);
    setCallStatus("Unable to start call");
    setIsCalling(false);
  }
};

const handleIncomingOffer = async (data: {
  offer: RTCSessionDescriptionInit;
  senderId: string;
}) => {
  
  if (isMentorRef.current || data.senderId === currentUserIdRef.current) return;

  try {
    setCallStatus("Incoming video call...");
    setIsCalling(true);

    const stream = await getLocalMedia();
    if (!stream) {
      setIsCalling(false);
      return;
    }

    const peerConnection = createPeerConnection();

    stream.getTracks().forEach((track) => {
      peerConnection.addTrack(track, stream);
    });

    await peerConnection.setRemoteDescription(
      new RTCSessionDescription(data.offer)
    );

    for (const candidate of pendingIceCandidatesRef.current) {
      await peerConnection.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    }

    pendingIceCandidatesRef.current = [];

    const answer = await peerConnection.createAnswer();
    await peerConnection.setLocalDescription(answer);

    socketRef.current?.emit("webrtc-answer", {
      sessionId,
      answer,
    });

    setCallStatus("Answer sent. Connecting...");
  } catch (error) {
    console.error("Unable to answer video call:", error);
    setCallStatus("Unable to answer call");
    setIsCalling(false);
  }
};

const handleIncomingAnswer = async (data: {
  answer: RTCSessionDescriptionInit;
  senderId: string;
}) => {
  if (!isMentorRef.current || data.senderId === currentUserIdRef.current) return;

  try {
    const peerConnection = peerConnectionRef.current;
    if (!peerConnection) return;

    await peerConnection.setRemoteDescription(
      new RTCSessionDescription(data.answer)
    );

    for (const candidate of pendingIceCandidatesRef.current) {
      await peerConnection.addIceCandidate(
        new RTCIceCandidate(candidate)
      );
    }

    pendingIceCandidatesRef.current = [];
    setCallStatus("Connecting...");
  } catch (error) {
    console.error("Error handling call answer:", error);
  }
};

const handleIncomingIceCandidate = async (data: {
  candidate: RTCIceCandidateInit;
  senderId: string;
}) => {
  if (data.senderId === currentUserIdRef.current) return;

  try {
    const peerConnection = peerConnectionRef.current;

    if (peerConnection?.remoteDescription) {
      await peerConnection.addIceCandidate(
        new RTCIceCandidate(data.candidate)
      );
    } else {
      pendingIceCandidatesRef.current.push(data.candidate);
    }
  } catch (error) {
    console.error("Error adding ICE candidate:", error);
  }
};


// Toggle microphone
const handleToggleMic = async () => {
  let stream = localStreamRef.current;

  // Open camera and microphone if they are not already open
  if (!stream) {
    stream = await getLocalMedia();
    if (!stream) return;
    return;
  }

  const newMicState = !isMicOn;

  stream.getAudioTracks().forEach((track) => {
    track.enabled = newMicState;
  });

  setIsMicOn(newMicState);

  socketRef.current?.emit("webrtc-media-state", {
    sessionId,
    micOn: newMicState,
    cameraOn: isCameraOn,
  });
};

// Toggle camera
const handleToggleCamera = async () => {
  let stream = localStreamRef.current;

  // Open camera and microphone if they are not already open
  if (!stream) {
    stream = await getLocalMedia();
    if (!stream) return;
    return;
  }

  const newCameraState = !isCameraOn;

  stream.getVideoTracks().forEach((track) => {
    track.enabled = newCameraState;
  });

  setIsCameraOn(newCameraState);

  socketRef.current?.emit("webrtc-media-state", {
    sessionId,
    micOn: isMicOn,
    cameraOn: newCameraState,
  });
};



const handleEndCall = () => {
    // Notify the other participant
  socketRef.current?.emit("webrtc-call-ended", {
    sessionId,
  });
  // Close WebRTC connection
  if (peerConnectionRef.current) {
    peerConnectionRef.current.close();
    peerConnectionRef.current = null;
  }

  // Stop camera and microphone
  if (localStreamRef.current) {
    localStreamRef.current.getTracks().forEach((track) => {
      track.stop();
    });

    localStreamRef.current = null;
    setRemoteMicOn(true);
setRemoteCameraOn(true);
setIsMicOn(true);
setIsCameraOn(true);
setIsCalling(false);
setRemoteMicOn(true);
setRemoteCameraOn(true);
  }

  // Reset video streams
  setLocalStream(null);
  setRemoteStream(null);

  // Reset ICE candidates
  pendingIceCandidatesRef.current = [];

  // Reset call controls
  setIsCalling(false);
  setIsMicOn(true);
  setIsCameraOn(true);
  setCallStatus("Call ended");
};


const handleRemoteCallEnded = (data: { senderId: string }) => {
  if (data.senderId === currentUserIdRef.current) return;

  // Close WebRTC connection
  if (peerConnectionRef.current) {
    peerConnectionRef.current.close();
    peerConnectionRef.current = null;
  }

  // Stop local camera and microphone
  if (localStreamRef.current) {
    localStreamRef.current.getTracks().forEach((track) => {
      track.stop();
    });

    localStreamRef.current = null;
  }

  // Reset video streams and call controls
  setLocalStream(null);
  setRemoteStream(null);
  pendingIceCandidatesRef.current = [];
  setIsCalling(false);
  setIsMicOn(true);
  setIsCameraOn(true);
  setCallStatus("Other participant ended the call");
};



  // Display local camera stream
useEffect(() => {
  if (localVideoRef.current && localStream) {
    localVideoRef.current.srcObject = localStream;
  }
}, [localStream]);

// Display remote participant's camera stream
// Display remote participant's camera stream
useEffect(() => {
  if (remoteVideoRef.current && remoteStream) {
    remoteVideoRef.current.srcObject = remoteStream;

    remoteVideoRef.current.play().catch((error) => {
      console.log("Remote video playback:", error);
    });
  }
}, [remoteStream]);

  const socketRef = useRef<Socket | null>(null);
  const joinedRef = useRef(false);

  // Throttling references
  const pendingUpdateRef = useRef<CodeUpdate | null>(null);
  const throttleTimerRef =
    useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSentAtRef = useRef(0);

  

  useEffect(() => {
    let active = true;

    async function connectSocket() {
      const supabase = createSupabaseClient();

      const { data, error } = await supabase.auth.getSession();

      if (!active) return;

      if (error || !data.session) {
        setStatus("Please log in to access the editor.");
        return;
      }
      setCurrentUserId(data.session.user.id);
      currentUserIdRef.current = data.session.user.id;
const { data: profile } = await supabase
  .from("profiles")
  .select("role")
  .eq("id", data.session.user.id)
  .single();

if (!active) return;

const userRole = profile?.role || "student";
setIsMentor(userRole === "mentor");
isMentorRef.current = userRole === "mentor";

      const socket = io(
  `${process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000"}/api/protected`,
  {
    auth: {
      accessToken: data.session.access_token,
    },
  }
);

      socketRef.current = socket;
      // WebRTC event listeners
socket.on("webrtc-offer", handleIncomingOffer);
socket.on("webrtc-answer", handleIncomingAnswer);

socket.on("webrtc-call-ended", handleRemoteCallEnded);
socket.on("webrtc-media-state", (data: {
  micOn: boolean;
  cameraOn: boolean;
  senderId: string;
}) => {
  if (data.senderId === currentUserIdRef.current) return;

  setRemoteMicOn(data.micOn);
  setRemoteCameraOn(data.cameraOn);
});

socket.on(
  "webrtc-ice-candidate",
  handleIncomingIceCandidate
);

      // Receive new chat messages
socket.on("new-message", (message: ChatMessage) => {
  if (!active) return;

  setMessages((previous) => {
    if (previous.some((item) => item.id === message.id)) {
      return previous;
    }

    return [...previous, message];
  });
});

      socket.on("connect", () => {
        socket.emit(
          "join-session",
          { sessionId },
          async (response: {
            success: boolean;
            message: string;
          }) => {
            if (!active) return;

            if (response.success) {
              joinedRef.current = true;
              setStatus("Connected to session");

              // Load previous chat messages
socket.emit(
  "get-messages",
  { sessionId },
  (response: {
    success: boolean;
    messages?: ChatMessage[];
    message?: string;
  }) => {
    if (!active) return;

    if (response.success) {
      setMessages(response.messages || []);
    } else {
      console.error("Chat loading error:", response.message);
    }

    setChatLoading(false);
  }
);

              // Load previously saved code from Supabase
              const { data: savedCode, error: loadError } =
                await supabase
                  .from("session_code")
                  .select("code, language")
                  .eq("session_id", sessionId)
                  .maybeSingle();

              if (!active) return;

              if (loadError) {
                console.error(
                  "Code loading error:",
                  loadError.message
                );
                setStatus("Connected, but unable to load saved code.");
              } else if (savedCode) {
                setCode(savedCode.code);
                setLanguage(savedCode.language);
                setStatus("Connected. Saved code restored!");
              }

            } else {
              joinedRef.current = false;
              setStatus(response.message);
            }
          }
        );
      });

      socket.on("session-ended", (payload: { message: string }) => {
  if (!active) return;

  setStatus(payload.message || "Session ended successfully!");

  setTimeout(() => {
    router.push(
      userRole === "mentor"
        ? "/mentor/dashboard"
        : "/student/dashboard"
    );
  }, 2000);
});

      socket.on("connect_error", (error) => {
        if (active) {
          setStatus("Connection failed: " + error.message);
        }
      });

      // Receive code from the other participant
      socket.on("code-change", (update: CodeUpdate) => {
        if (!active) return;

        setCode(update.code);
        setLanguage(update.language);
      });

      socket.on("disconnect", () => {
  joinedRef.current = false;

  if (active) {
    setStatus("Disconnected. Trying to reconnect...");
  }
});

socket.io.on("reconnect_attempt", () => {
  if (active) {
    setStatus("Reconnecting to session...");
  }
});
    }

    connectSocket();

    
return () => {
  active = false;
  joinedRef.current = false;

  // Clear pending code updates
  if (throttleTimerRef.current) {
    clearTimeout(throttleTimerRef.current);
    throttleTimerRef.current = null;
  }

  pendingUpdateRef.current = null;

  // Close WebRTC connection
  if (peerConnectionRef.current) {
    peerConnectionRef.current.ontrack = null;
    peerConnectionRef.current.onicecandidate = null;
    peerConnectionRef.current.close();
    peerConnectionRef.current = null;
  }

  // Stop camera and microphone
  if (localStreamRef.current) {
    localStreamRef.current.getTracks().forEach((track) => {
      track.stop();
    });

    localStreamRef.current = null;
  }

  // Clear pending ICE candidates
  pendingIceCandidatesRef.current = [];

  // Disconnect Socket.IO
  socketRef.current?.disconnect();
  socketRef.current = null;
};

  }, [sessionId]);

  // Send latest code at most once every 300 ms
  function queueCodeUpdate(update: CodeUpdate) {
    pendingUpdateRef.current = update;

    if (throttleTimerRef.current) return;

    const elapsed = Date.now() - lastSentAtRef.current;
    const delay = Math.max(0, 300 - elapsed);

    throttleTimerRef.current = setTimeout(() => {
      throttleTimerRef.current = null;

      const latest = pendingUpdateRef.current;
      pendingUpdateRef.current = null;

      const socket = socketRef.current;

      if (latest && socket?.connected && joinedRef.current) {
        socket.emit("code-change", {
          sessionId,
          code: latest.code,
          language: latest.language,
        });

        lastSentAtRef.current = Date.now();
      }
    }, delay);
  }

  function handleCodeChange(value: string | undefined) {
    const newCode = value || "";

    setCode(newCode);

    if (joinedRef.current) {
      queueCodeUpdate({
        code: newCode,
        language,
      });
    }
  }

  function handleSendMessage() {
  const content = newMessage.trim();
  const socket = socketRef.current;

  if (!content || !socket?.connected || !joinedRef.current || sending) {
    return;
  }

  setSending(true);

  socket.emit(
    "send-message",
    { sessionId, content },
    (response: { success: boolean; message: string }) => {
      setSending(false);

      if (response.success) {
        setNewMessage("");
      } else {
        setStatus(response.message);
      }
    }
  );
}

  function handleLanguageChange(newLanguage: string) {
    setLanguage(newLanguage);

    if (joinedRef.current) {
      queueCodeUpdate({
        code,
        language: newLanguage,
      });
    }
  }

  async function handleEndSession() {
  if (!window.confirm("Are you sure you want to end this session?")) {
    return;
  }

  setEnding(true);

  try {
    const supabase = createSupabaseClient();

    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) {
      throw new Error("Please log in again.");
    }

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/sessions/end`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ sessionId }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to end session.");
    }

    socketRef.current?.emit("session-ended", { sessionId });

    setStatus("Session ended successfully!");

  } catch (error) {
    setStatus(
      error instanceof Error ? error.message : "Something went wrong."
    );
    setEnding(false);
  }
}

  
  return (
    <main className="min-h-screen bg-gray-950 p-2 text-white lg:h-screen lg:overflow-hidden lg:p-4">
      <div className="flex min-h-screen flex-col lg:h-full">

        {/* Header */}
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3 lg:flex-nowrap">
          <button
            onClick={() => router.back()}
            className="rounded-lg bg-gray-700 px-4 py-2 hover:bg-gray-600"
          >
            ← Back to Dashboard
          </button>

          <div className="text-center">
            <h1 className="text-xl font-bold">
              Student Mentor Connect
            </h1>
            <p className="text-xs text-gray-400">
              Session ID: {sessionId}
            </p>
            <p className="text-xs text-green-400">{status}</p>
          </div>

          {isMentor ? (
            <button
              onClick={handleEndSession}
              disabled={ending}
              className="rounded-lg bg-red-600 px-4 py-2 hover:bg-red-700 disabled:opacity-50"
            >
              {ending ? "Ending..." : "End Session"}
            </button>
          ) : (
            <div className="w-32" />
          )}
        </div>

        {/* Main 65/35 Layout */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 lg:grid-cols-[65fr_35fr] lg:gap-3">

          {/* LEFT: CODE EDITOR - 65% */}
          <div className="flex min-h-[450px] flex-col rounded-xl border border-gray-700 bg-gray-900 p-3 lg:min-h-0">

            <h2 className="mb-3 text-lg font-bold">
              Collaborative Code Editor
            </h2>

            <div className="mb-3 flex shrink-0 items-center justify-between rounded-lg bg-gray-800 p-3">
              <span className="font-medium">
                Programming Language
              </span>

              <select
                value={language}
                onChange={(e) => handleLanguageChange(e.target.value)}
                className="rounded-md bg-gray-700 px-4 py-2"
              >
                <option value="javascript">JavaScript</option>
                <option value="typescript">TypeScript</option>
                <option value="python">Python</option>
                <option value="java">Java</option>
                <option value="c">C</option>
                <option value="cpp">C++</option>
                <option value="html">HTML</option>
                <option value="css">CSS</option>
              </select>
            </div>

            <div className="min-h-0 flex-1 overflow-hidden rounded-lg border border-gray-700">
              <Editor
                height="100%"
                language={language}
                theme="vs-dark"
                value={code}
                onChange={handleCodeChange}
                options={{
                  fontSize: 15,
                  minimap: { enabled: false },
                  automaticLayout: true,
                  scrollBeyondLastLine: false,
                }}
              />
            </div>
          </div>

          {/* RIGHT: CHAT + VIDEO - 35% */}
          <div className="grid min-h-0 grid-rows-none gap-3 lg:grid-rows-2">

            {/* TOP: CHAT */}
            <div className="flex min-h-[350px] flex-col rounded-xl border border-gray-700 bg-gray-900 p-3 lg:min-h-0">

              <h2 className="mb-2 shrink-0 text-lg font-bold">
                Session Chat
              </h2>

              <div className="mb-2 min-h-0 flex-1 space-y-3 overflow-y-auto rounded-lg bg-gray-950 p-3">
                {chatLoading ? (
                  <p className="text-sm text-gray-400">
                    Loading messages...
                  </p>
                ) : messages.length === 0 ? (
                  <p className="text-sm text-gray-400">
                    No messages yet. Start the conversation!
                  </p>
                ) : (
                  messages.map((message) => (
                    <div
                      key={message.id}
                      className={`max-w-[90%] rounded-lg p-3 ${
                        message.message_type === "system"
                          ? "mx-auto bg-gray-800 text-center text-sm text-gray-400"
                          : message.sender_id === currentUserId
                            ? "ml-auto bg-blue-700"
                            : "mr-auto bg-gray-800"
                      }`}
                    >
                      {message.message_type === "chat" && (
                        <p className="mb-1 text-xs font-semibold text-blue-200">
                          {message.sender_id === currentUserId
                            ? "You"
                            : "Other participant"}
                        </p>
                      )}

                      <p className="break-words text-sm">
                        {message.content}
                      </p>

                      <p className="mt-2 text-right text-xs text-gray-300">
                        {new Date(message.created_at).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </div>
                  ))
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="flex shrink-0 gap-2"
              >
                <input
                  type="text"
                  value={newMessage}
                  onChange={(e) => setNewMessage(e.target.value)}
                  placeholder="Type a message..."
                  maxLength={2000}
                  className="min-w-0 flex-1 rounded-lg border border-gray-700 bg-gray-800 px-3 py-2 text-sm text-white outline-none focus:border-blue-500"
                />

                <button
                  type="submit"
                  disabled={!newMessage.trim() || sending || !joinedRef.current}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold hover:bg-blue-700 disabled:opacity-50"
                >
                  {sending ? "..." : "Send"}
                </button>
              </form>
            </div>

            {/* BOTTOM: VIDEO CALL */}
            <div className="flex min-h-[350px] flex-col rounded-xl border border-gray-700 bg-gray-900 p-3 lg:min-h-0">

              <h2 className="mb-2 shrink-0 text-lg font-bold">
                Video Call
              </h2>

<div className="mb-2 flex items-center justify-between">
  <p className="text-xs text-gray-400">
    {callStatus}
  </p>

  {isMentor && !isCalling && (
    <button
      type="button"
      onClick={startVideoCall}
      className="rounded-lg bg-green-600 px-3 py-1 text-xs font-semibold text-white hover:bg-green-700"
    >
      Start Call
    </button>
  )}
</div>

              
{/* Live video windows */}
<div className="grid min-h-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-2">

  {/* Your camera */}
  <div className="relative min-h-[160px] overflow-hidden rounded-lg bg-gray-950 lg:min-h-0">
    {localStream ? (
      <video
        ref={localVideoRef}
        autoPlay
        playsInline
        muted
        className="h-full w-full object-cover"
      />
    ) : (
      <div className="flex h-full flex-col items-center justify-center">
        <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-blue-700 text-xl">
          {isMentor ? "M" : "S"}
        </div>
        <p className="text-sm font-medium">You</p>
        <p className="text-xs text-gray-400">Camera is off</p>
      </div>
    )}
    <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs text-white">
      You
    </span>
  </div>

  {/* Other participant's camera */}
  <div className="relative min-h-0 overflow-hidden rounded-lg bg-gray-950">
    {remoteStream ? (
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className="h-full w-full object-cover"
      />
    ) : (
      <div className="flex h-full flex-col items-center justify-center">
        <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-full bg-purple-700 text-xl">
          {isMentor ? "S" : "M"}
        </div>
        <p className="text-sm font-medium">
          {isMentor ? "Student" : "Mentor"}
        </p>
        <p className="text-xs text-gray-400">
          {!remoteCameraOn
  ? "Camera is off"
  : "Waiting for video..."}
        </p>
      </div>
    )}
    <span className="absolute bottom-2 left-2 rounded bg-black/60 px-2 py-1 text-xs text-white">
      {isMentor ? "Student" : "Mentor"}
    </span>

    {!remoteMicOn && (
  <span className="absolute right-2 top-2 rounded bg-red-600 px-2 py-1 text-xs text-white">
    Mic muted
  </span>
)}

{!remoteCameraOn && (
  <span className="absolute right-2 top-10 rounded bg-gray-700 px-2 py-1 text-xs text-white">
    Camera off
  </span>
)}
  </div>

</div>


              <div className="mt-3 flex shrink-0 justify-center gap-3">
                <button
  type="button"
  onClick={handleToggleMic}
  className={`rounded-full px-4 py-2 ${
    isMicOn ? "bg-gray-700" : "bg-red-600"
  }`}
  title={isMicOn ? "Mute microphone" : "Unmute microphone"}
>
  {isMicOn ? "🎤" : "🔇"}
</button>

                <button
  type="button"
  onClick={handleToggleCamera}
  className={`rounded-full px-4 py-2 ${
    isCameraOn ? "bg-gray-700" : "bg-red-600"
  }`}
  title={isCameraOn ? "Turn camera off" : "Turn camera on"}
>
  {isCameraOn ? "📹" : "🚫"}
</button>

                
<button
  type="button"
  onClick={handleEndCall}
  className="rounded-full bg-red-600 px-4 py-2 hover:bg-red-700"
  title="End call"
>
  📞
</button>

              </div>

            </div>
          </div>
        </div>
      </div>
    </main>
  );
} 