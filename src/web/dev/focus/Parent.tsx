import { label } from "../../src/features/reports/model";
import PipAvatar from "../../src/features/pip/PipAvatar";
import Report from "../../src/features/star-watch/Report";
import { eligible, ids, profiles, sample, type Id } from "./fixtures";
import { defaults, status } from "./family";
import { Avatar, Shapes, Suggestions, type Props } from "./Shared";
import styles from "./demo.module.css";

function Card({ id, state, dispatch }: Props & { id: Id }) {
  const { name, age } = profiles[id];
  const { permission, baseline, series, ready, due, available } = status(state, id);
  const off = permission === "off";
  return (
    <article className={styles.card} aria-label={name}>
      <div className={styles.row}>
        <Avatar id={id} />
        <div>
          <h3>{name} · Age {age}</h3>
          {!eligible(id) ? <p>This version is for Sprout profiles, ages 7–9. All ordinary games are still available.</p> :
            <>
              <p>{baseline ? "Starting score saved · " + label(baseline.day) : "No starting score yet"}</p>
              <p>{off ? "Reminders off" : ready ? "Ready for a check-in" :
                (series.at(-1) && "excluded" in series[series.length - 1] ? "Try again on " : "Next check-in · ") + label(due)}</p>
            </>}
        </div>
      </div>
      <div className={styles.actions}>
        {ready && <button className={styles.primary} onClick={() => dispatch({ type: "start", id })}>
          Start {name}’s {baseline ? "next" : "first"} check-in
        </button>}
        {series.length > 0 && <button className={ready ? styles.secondary : styles.primary}
          onClick={() => dispatch({ type: "report", id })}>View progress</button>}
        <button className={styles.secondary} onClick={() => dispatch({ type: "play", id })}>Play as {name}</button>
      </div>
      <Suggestions id={id} state={state} dispatch={dispatch} />
      {eligible(id) && <div className={styles.actions}>
        <button className={styles.link} onClick={() => dispatch({ type: "reminders", id, enabled: off })}>
          {off ? "Re-enable check-ins" : "Turn off check-ins"}
        </button>
        {available && !ready && <button className={styles.link}
          onClick={() => dispatch({ type: "advance", id })}>Move demo to {label(due)}</button>}
      </div>}
    </article>
  );
}

export default function Parent({ state, dispatch }: Props) {
  const { screen, children } = state;
  const add = () => dispatch({ type: "parent", page: "add" });
  const account = () => dispatch({ type: "parent", page: "account" });
  const remaining = ids.filter(id => !children[id]);
  const saved = ids.filter(id => children[id]);

  if (screen.page === "signup") return (
    <section className={styles.welcome}>
      <div>
        <span role="img" aria-label="PipQuiz" className={styles.logo} />
        <h1>Focus &amp; Growth</h1>
        <p>Start a fictional family and meet Pip’s Star Watch. See which shapes Sam catches, from the first round to the latest check-in.</p>
        <button className={styles.primary} onClick={() => dispatch({ type: "signup" })}>Create demo parent account</button>
        <p className={styles.note}>For adult testing only. Play using a fictional profile. Use <strong>2468</strong> to return to parent mode.</p>
      </div>
      <PipAvatar size={175} state="idle" reduced />
    </section>
  );
  if (screen.page === "example") return (
    <section className={styles.card}>
      <button className={styles.link} onClick={account}>← Account · Children</button>
      <h1>Sam’s fictional example</h1>
      <p>Sample data only. These rounds are separate from your playtest.</p>
      <Report child="sam" name="Sam" runs={sample} today="2026-10-26" />
    </section>
  );
  if (screen.page === "add") return (
    <section className={styles.narrow}>
      <span className={styles.kicker}>Account · Children</span>
      <h1>Add a child</h1>
      <p>Choose a fictional profile. Try deferring Ava’s invitation, then start Sam’s check-in.</p>
      {remaining.map(id => (
        <div key={id} className={styles.choice}>
          <Avatar id={id} size={68} />
          <strong>{profiles[id].name} · Age {profiles[id].age}</strong>
          <button className={styles.primary} onClick={() => dispatch({ type: "save", id })}>Save {profiles[id].name}</button>
        </div>
      ))}
      <button className={styles.link} onClick={account}>Back to Account</button>
    </section>
  );
  if (screen.page === "account" || screen.page === "focus") return (
    <>
      <div className={styles.heading}>
        <div>
          <span className={styles.kicker}>{screen.page === "focus" ? "Account · Children" : "Parent account"}</span>
          <h1>{screen.page === "focus" ? "Focus & Growth" : "Children"}</h1>
        </div>
        {remaining.length > 0 && <button className={styles.primary} onClick={add}>
          {saved.length ? "Add another child" : "Add a child"}
        </button>}
      </div>
      {screen.page === "account" && <button className={styles.link}
        onClick={() => dispatch({ type: "parent", page: "focus" })}>Focus &amp; Growth →</button>}
      {screen.page === "focus" && <button className={styles.link}
        onClick={() => dispatch({ type: "parent", page: "example" })}>View fictional example through Oct 26</button>}
      <p>{saved.length ? "Each child has their own optional Star Watch check-ins. Practice stays separate." :
        "Your demo parent account is ready. Add a fictional profile to get started."}</p>
      <div className={styles.cards}>
        {saved.map(id => <Card key={id} id={id} state={state} dispatch={dispatch} />)}
      </div>
    </>
  );
  if (!("id" in screen) || screen.page === "child") return null;
  const { id } = screen;
  const { name } = profiles[id];
  const { baseline, due, available, ready } = status(state, id);
  const preferences = state.preferences[id] ?? defaults;
  const start = () => dispatch({ type: "start", id });

  if (screen.page === "report") {
    const practice = state.practice.filter(item => item.child === id);
    return (
      <>
        <button className={styles.link} onClick={account}>← Account · Children</button>
        <div className={styles.heading}>
          <div className={styles.row}>
            <Avatar id={id} />
            <div>
              <span className={styles.kicker}>Focus &amp; Growth</span>
              <h1>{name}’s Star Watch</h1>
              {available && <p>{ready ? "Ready for a check-in" : "Next check-in · " + label(due)}</p>}
            </div>
          </div>
          {ready && <button className={styles.primary} onClick={start}>Start {baseline ? "next" : "first"} check-in</button>}
        </div>
        <section className={styles.card}>
          <Report child={id} name={name} runs={state.runs} today={state.day} />
          <Suggestions state={state} dispatch={dispatch} id={id} />
          {id === "sam" && <button className={styles.link}
            onClick={() => dispatch({ type: "parent", page: "example" })}>View fictional example through Oct 26</button>}
          <h2>Practice games</h2>
          <p>Game stars, time and hints never change a Star Watch result.</p>
          {practice.length ? <ul>{practice.map((item, index) =>
            <li key={index}>{label(item.day)} · {item.title} · Demo practice</li>)}</ul> : <p>No practice games yet.</p>}
        </section>
      </>
    );
  }
  return (
    <section className={styles.narrow}>
      <Avatar id={id} size={110} />
      {screen.page === "invite" && <>
        <h1>{name}’s profile is ready!</h1>
        {eligible(id) ? <>
          <p>Try the handoff as {name} in this adult-only playtest. The first round gives you a starting point and helps us suggest games to practice.</p>
          <button className={styles.primary} onClick={start}>Start {name}’s first check-in</button>
        </> : <>
          <p>Star Watch is available for Sprout profiles, ages 7–9. {name} can choose any ordinary game.</p>
          <button className={styles.primary} onClick={() => dispatch({ type: "play", id })}>Play as {name}</button>
        </>}
        <div className={styles.actions}>
          <button className={styles.secondary} onClick={account}>{eligible(id) ? "Do this later" : "Back to Account"}</button>
          {remaining.length > 0 && <button className={styles.link} onClick={add}>Add another child</button>}
        </div>
      </>}
      {screen.page === "authorize" && <>
        <h1>Star Watch with {name}</h1>
        <p>Adult playtest only. After practice, the game uses your taps for 90 seconds. Only counts, setup and any interruption stay in this tab under a fictional date. You can turn off future check-ins in Account.</p>
        <p>Please pass the device to the tester playing as {name}. Let {name} choose when to tap. You can help with the controls before the game starts.</p>
        <div className={styles.options}>
          <label>Device <select value={preferences.device} onChange={event => dispatch({ type: "options", id,
            preferences: { ...preferences, device: event.target.value } })}>
            {["Computer", "Tablet", "Phone"].map(device => <option key={device}>{device}</option>)}
          </select></label>
          {(["sound", "pip"] as const).map(key => <label key={key}>
            <input type="checkbox" checked={preferences[key]} onChange={event => dispatch({ type: "options", id,
              preferences: { ...preferences, [key]: event.target.checked } })} />
            {key === "sound" ? "Read aloud" : "Show Pip"}
          </label>)}
        </div>
        <p className={styles.note}>Use the same device and controls for comparable rounds. Demo parent code <strong>2468</strong>.</p>
        <div className={styles.actions}>
          <button className={styles.primary} onClick={() => dispatch({ type: "handoff", id })}>Allow and pass to {name}</button>
          <button className={styles.secondary} onClick={() => dispatch({ type: "preview", id })}>Preview unscored example</button>
          <button className={styles.link} onClick={account}>Do this later</button>
        </div>
      </>}
      {screen.page === "preview" && <>
        <h1>Parent preview</h1>
        <Shapes />
        <p>No check-in starts and no score is saved.</p>
        <button className={styles.primary} onClick={start}>Return to setup</button>
      </>}
    </section>
  );
}
