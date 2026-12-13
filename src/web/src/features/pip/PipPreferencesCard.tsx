"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { pipApi, preferences, type Preferences } from "./pipApi";
import type { Frequency } from "./pipConfig";
import ChildPanel from "./ChildPanel";
import styles from "../progress/progress.module.css";

import { intensity, modes, settingsFor, type Intensity } from "./interaction";

const switches = {
  enabled: "Enable Pip",
  randomAppearances: "Let Pip appear without being asked",
  educationalHints: "Educational hints",
  instructionalAnimations: "Instructional animations",
  breakReminders: "Break reminders",
  friendlyCheckIns: "Friendly check-ins",
  gameRecommendations: "Game recommendations",
  achievementCelebrations: "Achievement celebrations",
  sound: "Sound",
  narration: "Narration",
  freeText: "Typed messages",
  aiConversations: "AI conversations",
  microphone: "Microphone access",
  persistHistory: "Save conversation and help history",
};
const consent = {
  freeText: "Your child can type messages to Pip. If history is on, approved messages may be saved.",
  aiConversations:
    "When available, an AI service may process screened messages to help Pip reply. AI can make mistakes.",
  microphone:
    "On supported devices, speech is turned into editable text on this device. Your child chooses when to speak and send.",
};
type Permission = keyof typeof consent;

function Settings({ id }: { id: string }) {
  const client = useQueryClient();
  const options = preferences(id);
  const { data, error } = useQuery(options);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [confirm, setConfirm] = useState<Permission | null>(null);

  async function save(patch: Partial<Preferences>, parentPassword?: string) {
    if (!data || saving) return;
    setMessage("");
    setSaving(true);
    try {
      await client.cancelQueries({ queryKey: options.queryKey });
      // Sensitive permissions take effect only after the server verifies the parent.
      const result = await pipApi<Preferences>(id, "preferences", "PUT", {
        ...data,
        ...patch,
        parentPassword,
      });
      client.setQueryData(options.queryKey, result);
      setConfirm(null);
      if (result.retentionDays !== data.retentionDays || result.persistHistory !== data.persistHistory)
        await client.invalidateQueries({ queryKey: ["pip", "history", id] });
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Could not save. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (!data) return <p>{error?.message ?? "Loading…"}</p>;
  if (!Object.hasOwn(modes, data.preset))
    return <p>These controls need the updated Pip service. Please try again later.</p>;
  const disabled = saving || confirm !== null;
  const toggle = (key: keyof typeof switches, unavailable = false) => (
    <label className={styles.row}>
      {switches[key]}
      <input
        type="checkbox"
        role="switch"
        disabled={disabled || unavailable}
        checked={data[key]}
        onChange={(e) => {
          const checked = e.target.checked;
          if (checked && (key === "freeText" || key === "microphone" || key === "aiConversations")) {
            setMessage("");
            setConfirm(key);
          } else if (!checked && key === "freeText") {
            void save({ freeText: false, microphone: false, aiConversations: false });
          } else {
            void save({ [key]: checked });
          }
        }}
      />
    </label>
  );

  return (
    <>
      {toggle("enabled")}
      <label className={styles.row}>
        Interaction style
        <select
          value={intensity(data)}
          disabled={disabled}
          onChange={(e) => void save(settingsFor(e.target.value as Intensity, data))}
        >
          {Object.entries(modes).map(([key, [name]]) => (
            <option key={key} value={key} disabled={key === "custom"}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <p>{modes[intensity(data)][1]}</p>
      <details>
        <summary>Help and appearances</summary>
        {toggle("educationalHints")}
        {toggle("instructionalAnimations", !data.educationalHints)}
        {toggle("randomAppearances")}
        {toggle("friendlyCheckIns", !data.randomAppearances)}
        {toggle("breakReminders", !data.randomAppearances)}
        {toggle("gameRecommendations")}
        {toggle("achievementCelebrations")}
        <label className={styles.row}>
          Frequency
          <select
            value={data.frequency}
            disabled={disabled || !data.randomAppearances}
            onChange={(e) => void save({ frequency: e.target.value as Frequency })}
          >
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </label>
      </details>
      <details>
        <summary>Motion and audio</summary>
        <label className={styles.row}>
          Reduce animations
          <input
            type="checkbox"
            role="switch"
            disabled={disabled}
            checked={data.animations === "reduced"}
            onChange={(e) => void save({ animations: e.target.checked ? "reduced" : "full" })}
          />
        </label>
        <p>Turn on sound in your child’s profile to hear Pip.</p>
        {toggle("sound")}
        {toggle("narration")}
      </details>
      <details
        onToggle={(event) => {
          if (!event.currentTarget.open && confirm && !saving) {
            setConfirm(null);
            setMessage("");
          }
        }}
      >
        <summary>Conversation permissions</summary>
        <p>Turning off typed messages also turns off AI and the microphone.</p>
        {toggle("freeText")}
        {toggle("aiConversations", !data.freeText)}
        {toggle("microphone", !data.freeText)}
        {confirm && (
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              void save({ [confirm]: true }, String(new FormData(form).get("password")));
              form.reset();
            }}
          >
            <strong>Allow {switches[confirm].toLowerCase()}?</strong>
            <p>{consent[confirm]}</p>
            <label className={styles.row}>
              Parent password
              <input
                type="password"
                autoComplete="current-password"
                name="password"
                required
                maxLength={72}
              />
            </label>
            {message && <p role="alert">{message}</p>}
            <div className={styles.parts}>
              <button className={styles.primary} disabled={saving}>
                Confirm permission
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => {
                  setConfirm(null);
                  setMessage("");
                }}
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </details>
      {toggle("persistHistory")}
      {data.persistHistory ? (
        <p>Pip uses saved help to suggest clues or demonstrations that worked before.</p>
      ) : (
        <p>New chats and help will not be saved. You can still read or delete earlier history.</p>
      )}
      <label className={styles.row}>
        Keep saved history for
        <select
          value={data.retentionDays}
          disabled={disabled}
          onChange={(e) => {
            const retentionDays = Number(e.target.value);
            if (
              retentionDays >= data.retentionDays ||
              window.confirm(`Delete chats and help older than ${retentionDays} days? This cannot be undone.`)
            )
              void save({ retentionDays });
          }}
        >
          {[7, 30, 90].map((days) => (
            <option key={days} value={days}>
              {days} days
            </option>
          ))}
        </select>
      </label>
      {!confirm && message && <p role="alert">{message}</p>}
    </>
  );
}

export default function PipPreferencesCard() {
  return <ChildPanel title="Pip settings">{(child) => <Settings id={child.id} />}</ChildPanel>;
}
