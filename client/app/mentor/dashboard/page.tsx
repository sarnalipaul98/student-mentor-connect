
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createSupabaseClient } from "@/lib/supabase/client";

type MentorSession = {
  id: string;
  title: string;
  session_code: string;
  status: string;
  created_at: string;
};

export default function MentorDashboard() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseClient(), []);

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<MentorSession[]>([]);
const [sessionsLoading, setSessionsLoading] = useState(true);

  const [sessionTitle, setSessionTitle] = useState("");
  const [sessionDescription, setSessionDescription] = useState("");

  const [editing, setEditing] = useState(false);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");

  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);
  const [createdSessionId, setCreatedSessionId] = useState<string | null>(null);

  async function fetchMySessions() {
  setSessionsLoading(true);

  try {
    const {
      data: { session },
    } = await supabase.auth.getSession();

    if (!session) return;

    const response = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/api/sessions/my-sessions`,
      {
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.message || "Unable to fetch sessions.");
    }

    setSessions(result.sessions || []);
  } catch (error) {
    console.error("Fetch mentor sessions error:", error);
  } finally {
    setSessionsLoading(false);
  }
}

  useEffect(() => {
    async function checkUser() {
      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        router.replace("/login");
        return;
      }

      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("full_name, email, role")
        .eq("id", user.id)
        .single();

      if (profileError || !profile) {
        setLoading(false);
        return;
      }

      if (profile.role !== "mentor") {
        router.replace("/student/dashboard");
        return;
      }

      setName(profile.full_name);
setEmail(profile.email || user.email || "");

await fetchMySessions();

setLoading(false);
    }

    checkUser();
  }, [supabase, router]);

  async function handleLogout() {
    await supabase.auth.signOut();
    router.replace("/login");
  }

  function openEditProfile() {
    setEditName(name);
    setEditEmail(email);
    setEditing(true);
    setMessage("");
  }

  async function handleSaveProfile() {
    const trimmedName = editName.trim();
    const trimmedEmail = editEmail.trim();

    if (!/^[A-Za-z ]+$/.test(trimmedName)) {
      setMessage("Name should contain only letters and spaces.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setMessage("Please enter a valid email address.");
      return;
    }

    setSaving(true);
    setMessage("");

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      setMessage("Please log in again.");
      setSaving(false);
      return;
    }

    const emailChanged = trimmedEmail !== email;

    const authUpdates: {
      data: { full_name: string };
      email?: string;
    } = {
      data: { full_name: trimmedName },
    };

    if (emailChanged) {
      authUpdates.email = trimmedEmail;
    }

    const { error: authError } = await supabase.auth.updateUser(authUpdates);

    if (authError) {
      setMessage(authError.message);
      setSaving(false);
      return;
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        full_name: trimmedName,
        email: trimmedEmail,
      })
      .eq("id", user.id);

    if (profileError) {
      setMessage(profileError.message);
      setSaving(false);
      return;
    }

    setName(trimmedName);
    setEmail(trimmedEmail);
    setEditing(false);
    setSaving(false);

    setMessage(
      emailChanged
        ? "Profile updated. Please confirm your new email using the verification link."
        : "Profile updated successfully."
    );
  }

  async function handleChangePassword() {
    if (newPassword.length < 6) {
      setMessage("Password must contain at least 6 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setMessage("Passwords do not match.");
      return;
    }

    setSaving(true);
    setMessage("");

    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });

    if (error) {
      setMessage(error.message);
    } else {
      setMessage("Password changed successfully.");
      setNewPassword("");
      setConfirmPassword("");
      setShowPasswordForm(false);
    }

    setSaving(false);
  }

  
  async function handleCreateSession() {
    if (!sessionTitle.trim()) {
      setMessage("Please enter a session title.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setMessage("Please log in again.");
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/sessions/create`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            title: sessionTitle.trim(),
            description: sessionDescription.trim(),
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to create session.");
      }

      setMessage(
        `Session created successfully! Session Code: ${result.session.session_code}`
      );

      setCreatedSessionId(result.session.id);
      setSessionTitle("");
      setSessionDescription("");
      await fetchMySessions();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleStartSession() {
    if (!createdSessionId) {
      setMessage("Please create a session first.");
      return;
    }

    setSaving(true);
    setMessage("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        setMessage("Please log in again.");
        return;
      }

      const response = await fetch(
        `${process.env.NEXT_PUBLIC_API_URL}/api/sessions/start`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            sessionId: createdSessionId,
          }),
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.message || "Failed to start session.");
      }

      setMessage("Session started successfully!");
      router.push(`/session/${createdSessionId}`);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "Something went wrong."
      );
    } finally {
      setSaving(false);
    }
  }


  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        Loading...
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-100">

      {/* Header */}
      <header className="flex items-center justify-between bg-white px-8 py-5 shadow-sm">
        <h1 className="text-2xl font-bold text-blue-600">
          MentorConnect
        </h1>

        <button
          onClick={handleLogout}
          className="rounded-lg bg-red-500 px-4 py-2 text-white hover:bg-red-600"
        >
          Logout
        </button>
      </header>

      <div className="mx-auto max-w-6xl px-6 py-10">

        {/* Welcome */}
        <h2 className="text-3xl font-semibold text-gray-800">
          Welcome, {name}!
        </h2>

        <p className="mt-2 text-gray-600">
          Create sessions and help students learn and grow.
        </p>

        {/* Updated Message */}
        {message && (
          <div className="mt-5 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-700">
            {message}
          </div>
        )}

        {/* Create Session and Profile */}
        <div className="mt-8 grid gap-6 lg:grid-cols-3">

          {/* Create Session */}
          <div className="rounded-xl bg-white p-8 shadow-sm lg:col-span-2">
            <h3 className="text-xl font-semibold text-gray-800">
              Create a Session
            </h3>

            <p className="mt-2 text-gray-600">
              Create a new mentoring session and share its code with your student.
            </p>

            <label className="mt-5 block text-sm font-medium text-gray-700">
              Session Title
            </label>

            <input
  type="text"
  autoComplete="off"
  value={sessionTitle}
              onChange={(e) => setSessionTitle(e.target.value)}
              placeholder="Enter session title"
              className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
            />

            <label className="mt-4 block text-sm font-medium text-gray-700">
              Description
            </label>

            <textarea
              value={sessionDescription}
              onChange={(e) => setSessionDescription(e.target.value)}
              placeholder="Enter session description"
              rows={3}
              className="mt-2 w-full rounded-lg border border-gray-300 px-4 py-3 text-gray-800 outline-none focus:border-blue-500"
            />

            <div className="mt-4 flex flex-wrap gap-3">
  <button
    onClick={handleCreateSession}
    disabled={saving}
    className="rounded-lg bg-blue-600 px-6 py-3 text-white hover:bg-blue-700 disabled:opacity-50"
  >
    Create Session
  </button>

  <button
    onClick={handleStartSession}
    disabled={!createdSessionId || saving}
    className="rounded-lg bg-green-600 px-6 py-3 text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
  >
    Start Session
  </button>
</div>
</div>

          {/* My Profile */}
          <div className="rounded-xl bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xl font-semibold text-gray-800">
                My Profile
              </h3>

              {!editing && (
                <button
                  onClick={openEditProfile}
                  className="text-sm font-medium text-blue-600 hover:underline"
                >
                  Edit
                </button>
              )}
            </div>

            {editing ? (
              <div className="mt-5 space-y-4">
                <div>
                  <label className="text-sm text-gray-600">
                    Full Name
                  </label>

                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => {
                      const value = e.target.value;
                      if (/^[A-Za-z ]*$/.test(value)) {
                        setEditName(value);
                      }
                    }}
                    placeholder="Enter name"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800"
                  />
                </div>

                <div>
                  <label className="text-sm text-gray-600">
                    Email
                  </label>

                  <input
                    type="email"
                    value={editEmail}
                    onChange={(e) => setEditEmail(e.target.value)}
                    placeholder="Enter email"
                    className="mt-1 w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800"
                  />
                </div>

                <button
                  onClick={handleSaveProfile}
                  disabled={saving}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {saving ? "Saving..." : "Save"}
                </button>

                <button
                  onClick={() => setEditing(false)}
                  className="ml-2 rounded-lg bg-gray-200 px-4 py-2 text-gray-700"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <div className="mt-5 space-y-4">
                <div>
                  <p className="text-sm text-gray-500">Full Name</p>
                  <p className="mt-1 break-words font-medium text-gray-800">
                    {name}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="mt-1 break-all font-medium text-gray-800">
                    {email}
                  </p>
                </div>

                <div>
                  <p className="text-sm text-gray-500">Role</p>
                  <p className="mt-1 font-medium text-gray-800">
                    Mentor
                  </p>
                </div>
              </div>
            )}

            
{/* Change Password */}
<div className="mt-6 rounded-lg bg-blue-50 p-4">
  <button
    onClick={() => {
      setShowPasswordForm(!showPasswordForm);
      setMessage("");
    }}
    className="w-full rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-700"
  >
    {showPasswordForm ? "Cancel" : "Change Password"}
  </button>

  {showPasswordForm && (
    <div className="mt-4 space-y-3">
      <input
        type="password"
        autoComplete="new-password"
        value={newPassword}
        onChange={(e) => setNewPassword(e.target.value)}
        placeholder="New password"
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800"
      />

      <input
        type="password"
        autoComplete="confirm-password"
        value={confirmPassword}
        onChange={(e) => setConfirmPassword(e.target.value)}
        placeholder="Confirm password"
        className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-800"
      />

      <button
        onClick={handleChangePassword}
        disabled={saving}
        className="w-full rounded-lg bg-blue-600 px-4 py-2 text-white hover:bg-blue-700 disabled:opacity-50"
      >
        {saving ? "Updating..." : "Update Password"}
      </button>
    </div>
  )}
</div>
</div>
</div>

        {/* My Sessions */}
        
        {/* My Sessions */}
        <div className="mt-8 rounded-xl bg-white p-8 shadow-sm">
          <h3 className="text-xl font-semibold text-gray-800">
            My Sessions
          </h3>

          {sessionsLoading ? (
            <p className="mt-4 text-gray-500">Loading sessions...</p>
          ) : sessions.length === 0 ? (
            <p className="mt-4 text-gray-500">
              You have not created any sessions yet.
            </p>
          ) : (
            <div className="mt-5 space-y-4">
              {sessions.map((session) => (
                <div
                  key={session.id}
                  className="rounded-lg border border-gray-200 p-5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h4 className="text-lg font-semibold text-gray-800">
                      {session.title}
                    </h4>

                    <span
                      className={`rounded-full px-3 py-1 text-sm font-medium ${
                        session.status === "active"
                          ? "bg-green-100 text-green-700"
                          : session.status === "ended"
                          ? "bg-red-100 text-red-700"
                          : "bg-yellow-100 text-yellow-700"
                      }`}
                    >
                      {session.status.toUpperCase()}
                    </span>
                  </div>

                  <p className="mt-3 text-sm text-gray-600">
                    Session Code: {session.session_code}
                  </p>

                  <p className="mt-2 text-sm text-gray-600">
                    Date: {new Date(session.created_at).toLocaleDateString()}
                  </p>

                  <p className="mt-1 text-sm text-gray-600">
                    Time: {new Date(session.created_at).toLocaleTimeString()}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>


      </div>
    </main>
  );
}
