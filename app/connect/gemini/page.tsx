import type { Metadata } from "next";
import Link from "next/link";
import { GeminiConnectionForm } from "./connection-form";
import "./connection.css";

export const metadata: Metadata = { title: "Connect Gemini · Cloud Nexus Scholar" };

export default function ConnectGemini() {
  return <main id="lesson-content" className="scholar-connect">
    <Link href="/create" className="sc-back">Back to my classroom</Link>
    <h1>Connect Gemini</h1>
    <p>Use Gemini as a second coach for your study documents. You choose which coach receives each question and its conversation history.</p>
    <ol className="sc-instructions">
      <li>Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener noreferrer">Google AI Studio</a> with your Google account. Choose a project for this classroom, then create and copy an API key.</li>
      <li>Paste the key below. The classroom will check model access with Google and remember the connection in this browser for up to 30 days.</li>
    </ol>
    <GeminiConnectionForm/>
    <p className="sc-info">Google sets the API quota and billing for your project. You can check your available credits in <a href="https://aistudio.google.com/" target="_blank" rel="noopener noreferrer">AI Studio</a>.</p>
  </main>;
}
