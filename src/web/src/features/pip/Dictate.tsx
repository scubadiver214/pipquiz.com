import { useEffect, useRef, useState } from "react";
import { pipConfig } from "./pipConfig";

type Recognizer = {
  lang: string;
  processLocally?: boolean;
  start: () => void;
  abort: () => void;
  onresult?: (event: { results: { transcript: string }[][] }) => void;
  onerror?: () => void;
  onend?: () => void;
};
type Constructor = new () => Recognizer;

// Only start on a deliberate tap, on browsers that can require on-device recognition.
// The result is an editable draft, never submitted automatically.
export default function Dictate({ draft }: { draft: (text: string) => void }) {
  const current = useRef<Recognizer | null>(null);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    function abort() {
      const recognizer = current.current;
      current.current = null;
      recognizer?.abort();
    }
    function hide() {
      if (document.hidden) {
        abort();
        setListening(false);
      }
    }
    document.addEventListener("visibilitychange", hide);
    return () => {
      document.removeEventListener("visibilitychange", hide);
      abort();
    };
  }, []);

  function listen() {
    if (current.current) {
      current.current.abort();
      current.current = null;
      setListening(false);
      return;
    }
    const browser = window as Window & {
      SpeechRecognition?: Constructor;
      webkitSpeechRecognition?: Constructor;
    };
    const Recognition = browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
    try {
      if (!Recognition) return setError(true);
      const recognizer = new Recognition();
      if (!("processLocally" in recognizer)) return setError(true);
      recognizer.processLocally = true;
      if (!recognizer.processLocally) return setError(true);
      recognizer.lang = "en-US";
      recognizer.onresult = (event) => {
        if (current.current === recognizer)
          draft(event.results[0][0].transcript.slice(0, pipConfig.messageLength));
      };
      recognizer.onerror = () => {
        if (current.current === recognizer) setError(true);
      };
      recognizer.onend = () => {
        if (current.current !== recognizer) return;
        current.current = null;
        setListening(false);
      };
      current.current = recognizer;
      setError(false);
      setListening(true);
      recognizer.start();
    } catch {
      current.current = null;
      setError(true);
      setListening(false);
    }
  }

  return (
    <>
      <button type="button" onClick={listen}>
        {listening ? "Stop listening" : "Speak a message"}
      </button>
      {error && <p role="status">On-device speech is unavailable. You can type instead.</p>}
    </>
  );
}
