
"use client";

import { useState } from "react";
import { io, Socket } from "socket.io-client";
import { createSupabaseClient } from "@/lib/supabase/client";

export default function TestSocketPage() {
  const [result, setResult] = useState("Not tested yet");
  const [loading, setLoading] = useState(false);

  async function testSocket() {
    setLoading(true);
    setResult("Connecting...");

    let socket: Socket | null = null;

    try {
      const supabase = createSupabaseClient();
      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        setResult("Please login first.");
        setLoading(false);
        return;
      }

      socket = io(
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000",
  {
    auth: {
      accessToken: data.session.access_token,
    },
  }
);

      socket.on("connect", () => {
        setResult("Success! Authenticated Socket.IO connection established.");
        socket?.disconnect();
        setLoading(false);
      });

      socket.on("connect_error", (error) => {
        setResult("Socket connection failed: " + error.message);
        socket?.disconnect();
        setLoading(false);
      });
    } catch (error) {
      setResult(
        "Error: " +
          (error instanceof Error ? error.message : "Unknown error")
      );
      socket?.disconnect();
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-lg rounded-xl bg-white p-8 shadow">
        <h1 className="mb-4 text-2xl font-bold text-blue-700">
          MentorConnect Socket.IO Test
        </h1>

        <button
          onClick={testSocket}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Connecting..." : "Test Socket Connection"}
        </button>

        <pre className="mt-5 whitespace-pre-wrap rounded-lg bg-gray-100 p-4 text-sm text-gray-800">
          {result}
        </pre>
      </div>
    </main>
  );
}
