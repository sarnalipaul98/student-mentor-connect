
"use client";

import { useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";

export default function TestApiPage() {
  const [result, setResult] = useState("Not tested yet");
  const [loading, setLoading] = useState(false);

  async function testApi() {
    setLoading(true);
    setResult("Testing...");

    try {
      const supabase = createSupabaseClient();

      const { data, error } = await supabase.auth.getSession();

      if (error || !data.session) {
        setResult("No active login session. Please login first.");
        return;
      }

      const response = await fetch(
        "http://localhost:5000/api/protected",
        {
          headers: {
            Authorization: `Bearer ${data.session.access_token}`,
          },
        }
      );

      const responseData = await response.json();

      setResult(JSON.stringify(responseData, null, 2));
    } catch (error) {
      setResult(
        "API Error: " +
          (error instanceof Error ? error.message : "Unknown error")
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-100 p-6">
      <div className="w-full max-w-lg rounded-xl bg-white p-8 shadow">
        <h1 className="mb-4 text-2xl font-bold text-blue-700">
          MentorConnect API Test
        </h1>

        <button
          onClick={testApi}
          disabled={loading}
          className="rounded-lg bg-blue-600 px-6 py-3 font-semibold text-white disabled:opacity-50"
        >
          {loading ? "Testing..." : "Test Protected API"}
        </button>

        <pre className="mt-5 overflow-auto rounded-lg bg-gray-100 p-4 text-sm text-gray-800">
          {result}
        </pre>
      </div>
    </main>
  );
}
