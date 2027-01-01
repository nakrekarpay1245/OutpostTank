import { useEffect, useRef } from "react";
// The game itself is framework-free and lives in OutpostTank/ (also runnable via OutpostTank/game.html).
import { startGame } from "../OutpostTank/src/game/main.js";
import "../OutpostTank/src/game/ui.css";

export default function App() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => startGame(ref.current!), []);
  return <div ref={ref} />;
}
