import { useState } from "react";
import { request, type Summary } from "./model";
import styles from "./reports.module.css";

const pad = (number: number) => String(number).padStart(2, "0");

export default function Settings({
  access,
  data,
  lock,
  onSave,
}: {
  access: string;
  data: Summary;
  lock: () => void;
  onSave: () => void;
}) {
  const [prefs, setPrefs] = useState(data.settings);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const normalized = (value: typeof prefs) =>
    JSON.stringify({ ...value, children: [...value.children].sort() });
  const dirty = !data.saved || normalized(prefs) !== normalized(data.settings);
  const zones = [...new Set([prefs.zone, "UTC", ...Intl.supportedValuesOf("timeZone")])];
  const none = prefs.children.length === 0;
  async function run(action: "settings" | "preview" | "test") {
    setBusy(true);
    setMessage("");
    setPreview([]);
    try {
      const response = await request(action, access, action === "settings" ? prefs : {});
      if (action === "settings") {
        setMessage(prefs.enabled ? "Weekly reports are on." : "Weekly reports are off.");
        onSave();
      } else if (action === "preview") {
        setPreview(await response.json());
      } else {
        setMessage("Test delivery queued for your verified address.");
      }
    } catch (e) {
      if (e instanceof Error && e.message === "locked") lock();
      else setMessage(e instanceof Error ? e.message : "Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section id="preferences" className={styles.panel}>
      <h2>Notifications &amp; Progress Reports</h2>
      <p>
        Weekly emails go to your verified address. Each report covers the seven full days before delivery.
      </p>
      <fieldset
        disabled={busy}
        onChange={() => {
          setMessage("");
          setPreview([]);
        }}
      >
        <legend>Delivery</legend>
        <label className={styles.check}>
          <input
            type="checkbox"
            checked={prefs.enabled}
            onChange={(e) => setPrefs({ ...prefs, enabled: e.target.checked })}
          />
          Email me weekly progress reports
        </label>
        <div className={styles.filters}>
          <label>
            Day
            <select
              value={prefs.weekday}
              onChange={(e) => setPrefs({ ...prefs, weekday: Number(e.target.value) })}
            >
              {["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"].map(
                (day, i) => (
                  <option value={i} key={day}>
                    {day}
                  </option>
                ),
              )}
            </select>
          </label>
          <label>
            Time
            <input
              type="time"
              required
              value={pad(Math.floor(prefs.minute / 60)) + ":" + pad(prefs.minute % 60)}
              onChange={(e) => {
                if (e.target.value) setPrefs({ ...prefs, minute: e.target.valueAsNumber / 60000 });
              }}
            />
          </label>
          <label>
            Time zone
            <select value={prefs.zone} onChange={(e) => setPrefs({ ...prefs, zone: e.target.value })}>
              {zones.map((zone) => (
                <option key={zone}>{zone}</option>
              ))}
            </select>
          </label>
          <label>
            Format
            <select
              value={prefs.separate ? "each" : "one"}
              onChange={(e) => setPrefs({ ...prefs, separate: e.target.value === "each" })}
            >
              <option value="one">One household email</option>
              <option value="each">One email per child</option>
            </select>
          </label>
        </div>
      </fieldset>
      <fieldset
        disabled={busy}
        onChange={() => {
          setPreview([]);
          setMessage("");
        }}
      >
        <legend>Include in reports</legend>
        <div className={styles.actions}>
          {data.children.map((child) => (
            <label key={child.id} className={styles.check}>
              <input
                type="checkbox"
                checked={prefs.children.includes(child.id)}
                onChange={(e) =>
                  setPrefs({
                    ...prefs,
                    children: e.target.checked
                      ? [...prefs.children, child.id]
                      : prefs.children.filter((id) => id !== child.id),
                  })
                }
              />
              {child.name}
            </label>
          ))}
        </div>
      </fieldset>
      <p>
        {none
          ? "Select at least one profile for delivery."
          : dirty
            ? "Save changes before previewing or sending a test."
            : "Previews and tests use the last seven full days and leave your schedule unchanged."}
      </p>
      <div className={styles.actions}>
        <button disabled={busy || (none && prefs.enabled)} onClick={() => run("settings")}>
          Save preferences
        </button>
        <button className={styles.soft} disabled={busy || none || dirty} onClick={() => run("preview")}>
          Preview report
        </button>
        <button className={styles.soft} disabled={busy || none || dirty} onClick={() => run("test")}>
          Send test email
        </button>
      </div>
      <div role="status">{busy ? "Working…" : message}</div>
      {preview.map((text, i) => (
        <div className={styles.preview} key={i}>
          {text}
        </div>
      ))}
    </section>
  );
}
