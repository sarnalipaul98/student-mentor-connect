
"use client";

import { useState } from "react";
import { createSupabaseClient } from "@/lib/supabase/client";

export default function TestTokenPage() {
  const [message, setMessage] = useState("");

  async function copyToken() {
    const supabase = createSupabaseClient();

    const { data, error } = await supabase.auth.getSession();

    if (error || !data.session) {
      setMessage("Please log in first.");
      return;
    }

    await navigator.clipboard.writeText(data.session.access_token);
    setMessage("Access token copied successfully!");
  }

  return (
    <main className="flex min-h-screen items-center justify-center">
      <div className="rounded-xl border p-8 shadow">
        <h1 className="mb-4 text-xl font-bold">
          MentorConnect Token
        </h1>

        <button
          onClick={copyToken}
          className="rounded-lg bg-blue-600 px-5 py-3 text-white"
        >
          Copy Access Token
        </button>

        <p className="mt-4">{message}</p>
      </div>
    </main>
  );
}
