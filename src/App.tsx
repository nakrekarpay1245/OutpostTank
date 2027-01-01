import { useEffect, useRef } from "react";

// The game is a self-contained static folder (public/OutpostTank); this shell only frames it.
const GAME_URL = "./OutpostTank/game.html";

export default function App() {
  const frame = useRef<HTMLIFrameElement>(null);
  const focus = () => frame.current?.contentWindow?.focus();
  useEffect(focus, []);
  return (
    <iframe
      ref={frame}
      src={GAME_URL + window.location.search}
      title="Outpost Tank"
      onLoad={focus}
      allow="fullscreen; autoplay"
      className="fixed inset-0 h-full w-full border-0"
    />
  );
}
