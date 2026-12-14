
"use client";

import { useState } from "react";
import Editor from "@monaco-editor/react";

export default function EditorPage() {
  const [language, setLanguage] = useState("javascript");

  const [code, setCode] = useState(
    'function greet() {\n  console.log("Hello Student-Mentor Connect!");\n}\n\ngreet();'
  );

  return (
    <main className="min-h-screen bg-gray-950 p-6 text-white">
      <div className="mx-auto max-w-7xl">
        <h1 className="mb-2 text-3xl font-bold">
          Shared Code Editor
        </h1>

        <p className="mb-6 text-gray-400">
          Collaborate and write code with your mentor or student.
        </p>

        <div className="mb-4 flex items-center justify-between rounded-lg bg-gray-800 p-4">
          <label htmlFor="language" className="font-medium">
            Select Language:
          </label>

          <select
            id="language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-md bg-gray-700 px-4 py-2 text-white"
          >
            <option value="javascript">JavaScript</option>
            <option value="typescript">TypeScript</option>
            <option value="python">Python</option>
            <option value="java">Java</option>
            <option value="c">C</option>
            <option value="cpp">C++</option>
            <option value="html">HTML</option>
            <option value="css">CSS</option>
            <option value="json">JSON</option>
          </select>
        </div>

        <div className="overflow-hidden rounded-lg border border-gray-700">
          <Editor
            height="550px"
            language={language}
            theme="vs-dark"
            value={code}
            onChange={(value) => setCode(value || "")}
            options={{
              fontSize: 15,
              minimap: { enabled: false },
              automaticLayout: true,
              scrollBeyondLastLine: false,
            }}
          />
        </div>

        <p className="mt-4 text-sm text-green-400">
          Editor loaded successfully!
        </p>
      </div>
    </main>
  );
}
