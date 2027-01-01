import { useEffect, useRef } from "react";
import "../OutpostTank/OutpostTank/src/game/ui.css";
import { startGame } from "../OutpostTank/OutpostTank/src/game/main.js";

export default function App() {
  const host = useRef<HTMLDivElement>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current || !host.current) return;
    started.current = true; // the game owns its loop; never start it twice
    startGame(host.current);
  }, []);
  return <div ref={host} className="fixed inset-0 overflow-hidden" />;
}
