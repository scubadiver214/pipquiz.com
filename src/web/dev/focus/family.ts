import { analyze, nextDate, seriesFor, type Run } from "../../src/features/star-watch/history";
import type { Game } from "../../src/features/star-watch/catalog";
import { score, type Form } from "../../src/features/star-watch/scoring";
import { passed, type Input, type Outcome } from "../../src/features/star-watch/runner";
import { eligible, setup, timeline, type Id } from "./fixtures";

type ParentPage = "account" | "focus" | "add" | "example";
type Screen =
  | { page: "signup" | ParentPage }
  | { page: "invite" | "authorize" | "preview" | "report"; id: Id }
  | { page: "child"; id: Id; step: "ready" | "intro" | "practice" | "practiceRest" | "prepared" | "round" | "rest" | "freePractice" | "thanks" | "games" | "gate"; game?: Game; retry?: boolean; input?: Input; form?: Form };

type Permission = "pending" | "allowed" | "off";
type Preferences = { sound: boolean; pip: boolean; device: string };
export const defaults: Preferences = { sound: false, pip: true, device: "Computer" };
export type Family = {
  preferences: Partial<Record<Id, Preferences>>;
  screen: Screen;
  day: string;
  children: Partial<Record<Id, Permission>>;
  runs: Run[];
  practice: { child: Id; title: string; day: string }[];
};
export const initial: Family = {
  screen: { page: "signup" }, day: timeline[0][0], children: {}, preferences: {}, runs: [], practice: [],
};

export function status(state: Family, id: Id) {
  const series = seriesFor(state.runs, id).at(-1) ?? [];
  const results = analyze(series, state.day);
  const permission = state.children[id];
  const due = nextDate(state.runs, id, series.at(-1)?.setup ?? setup, state.day);
  const available = !!permission && eligible(id) && permission !== "off";
  return { series, ...results, permission, available, due, ready: available && state.day >= due };
}

export type Action =
  | { type: "signup" | "reset" | "gate" | "cancelGate" }
  | { type: "parent"; page: ParentPage }
  | { type: "save" | "report" | "start" | "preview" | "handoff" | "play" | "advance"; id: Id }
  | { type: "reminders"; id: Id; enabled: boolean }
  | { type: "ready" | "practice" | "begin" | "later"; id: Id }
  | { type: "finish"; id: Id; outcome: Outcome }
  | { type: "options"; id: Id; preferences: Preferences }
  | { type: "freePractice"; id: Id }
  | { type: "game"; id: Id }
  | { type: "choose"; id: Id; game: Game }
  | { type: "unlock"; code: string };

export function family(state: Family, action: Action): Family {
  const { screen, children } = state;
  if (screen.page === "signup")
    return action.type === "signup" ? { ...state, screen: { page: "account" } } : state;

  if (screen.page === "child") {
    const { id, step } = screen;
    const go = (step: typeof screen.step): Family => ({ ...state, screen: { page: "child", id, step } });
    if (step === "gate") {
      if (action.type === "unlock" && action.code === "2468") return { ...state, screen: { page: "focus" } };
      return action.type === "cancelGate" ? go("games") : state;
    }
    if (step === "round" || step === "practice" || step === "freePractice") {
      if (action.type !== "finish" || action.id !== id || children[id] !== "allowed") return state;
      const { outcome } = action;
      if (step === "freePractice") return go("rest");
      if (step === "practice") {
        if ("reason" in outcome) return { ...state, screen: { ...screen, step: "practiceRest" } };
        if (passed(outcome.presses) && outcome.input)
          return { ...state, screen: { ...screen, step: "prepared", input: outcome.input } };
        return screen.retry ? go("games") : { ...state, screen: { ...screen, step: "intro", retry: true } };
      }
      if (!screen.input || !screen.form || !status(state, id).ready) return state;
      const result = "reason" in outcome ? score([], outcome.reason)
        : outcome.input !== screen.input ? score([], "input")
        : score(outcome.presses, undefined, screen.form);
      const prefs = state.preferences[id] ?? defaults;
      const run: Run = {
        id: id + "/" + state.day, child: id, day: state.day, form: screen.form,
        setup: { ...setup, input: screen.input, device: prefs.device }, ...result,
      };
      return { ...go("counts" in result ? "thanks" : "rest"), runs: [...state.runs, run] };
    }
    if (action.type === "gate") return go("gate");
    if (!("id" in action) || action.id !== id) return state;
    switch (action.type) {
      case "ready": return step === "ready" ? go("intro") : state;
      case "freePractice": return step === "rest" ? go("freePractice") : state;
      case "practice": return step === "intro" || step === "practiceRest" ? { ...state, screen: { ...screen, step: "practice" } } : state;
      case "begin":
        if (step !== "prepared" || !screen.input || children[id] !== "allowed" || !status(state, id).ready) return state;
        return { ...state, screen: { ...screen, step: "round",
          form: state.runs.filter(run => run.child === id).length % 2 ? "B" : "A" } };
      case "later": return go("games");
      case "choose":
        if (step !== "games" && step !== "thanks") return state;
        return { ...state, screen: { ...screen, step: "games", game: action.game } };
      case "game":
        if (step !== "games" || !screen.game) return state;
        return { ...go("games"), practice: [...state.practice, { child: id, title: screen.game.title, day: state.day }] };
      default: return state;
    }
  }

  if (action.type === "reset") return initial;
  if (action.type === "parent") return { ...state, screen: { page: action.page } };
  if (!("id" in action)) return state;
  const { id } = action;
  if (action.type === "save" && screen.page === "add" && !children[id]) {
    return { ...state, children: { ...children, [id]: "pending" }, screen: { page: "invite", id } };
  }
  if (!children[id]) return state;
  const { ready, permission, due, available, baseline } = status(state, id);
  switch (action.type) {
    case "report": return { ...state, screen: { page: "report", id } };
    case "reminders":
      return { ...state, children: { ...children, [id]: action.enabled ? "pending" : "off" } };
    case "start": return ready ? { ...state, screen: { page: "authorize", id } } : state;
    case "preview":
      return screen.page === "authorize" && screen.id === id ? { ...state, screen: { page: "preview", id } } : state;
    case "handoff":
      if (screen.page !== "authorize" || screen.id !== id || !ready) return state;
      return { ...state, children: { ...children, [id]: "allowed" }, screen: { page: "child", id, step: "ready" } };
    case "play":
      return { ...state, screen: { page: "child", id,
        step: ready && !baseline && permission === "allowed" ? "ready" : "games" } };
    case "choose":
      return { ...state, screen: { page: "child", id, step: "games", game: action.game } };
    case "advance": return available && due > state.day ? { ...state, day: due } : state;
    case "options":
      if (screen.page !== "authorize" || screen.id !== id) return state;
      return { ...state, preferences: { ...state.preferences, [id]: action.preferences } };
    default: return state;
  }
}

export function resume(state: Family): Family {
  const { screen } = state;
  if (screen.page !== "child") return state;
  if (screen.step === "prepared") return { ...state, screen: { page: "child", id: screen.id, step: "intro" } };
  return family(state, { type: "finish", id: screen.id, outcome: { reason: "interrupted" } });
}
