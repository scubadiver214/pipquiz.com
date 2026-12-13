import { useEffect, useState, type RefObject } from "react";

function display(track: TextTrack, mode: TextTrackMode) {
  track.mode = mode;
}

/** Keep game buttons unobstructed inline. Hand captions to the OS in fullscreen. */
export function useCaptions(
  video: RefObject<HTMLVideoElement | null>,
  element: RefObject<HTMLTrackElement | null>,
) {
  const [enabled, setEnabled] = useState(true);
  const [line, setLine] = useState("");

  useEffect(() => {
    const player = video.current!;
    const track = element.current!.track;
    function update() {
      const cue = track.activeCues?.[0] as VTTCue | undefined;
      setLine(track.mode === "hidden" && cue ? cue.text : "");
      setEnabled(track.mode !== "disabled");
    }
    function fullscreen(event: Event) {
      if (track.mode === "disabled") return;
      const native = document.fullscreenElement === player || event.type === "webkitbeginfullscreen";
      display(track, native ? "showing" : "hidden");
    }
    display(track, "hidden");
    track.addEventListener("cuechange", update);
    player.textTracks.addEventListener("change", update);
    document.addEventListener("fullscreenchange", fullscreen);
    player.addEventListener("webkitbeginfullscreen", fullscreen);
    player.addEventListener("webkitendfullscreen", fullscreen);
    return () => {
      track.removeEventListener("cuechange", update);
      player.textTracks.removeEventListener("change", update);
      document.removeEventListener("fullscreenchange", fullscreen);
      player.removeEventListener("webkitbeginfullscreen", fullscreen);
      player.removeEventListener("webkitendfullscreen", fullscreen);
    };
  }, [video, element]);

  function toggle() {
    display(element.current!.track, enabled ? "disabled" : "hidden");
  }
  return { enabled, line, toggle };
}
