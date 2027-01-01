// The game is a self-contained static folder (public/OutpostTank); the app only hosts it full screen.
export default function App() {
  return (
    <iframe
      title="Outpost Tank"
      src={`OutpostTank/game.html${window.location.search}`}
      allow="autoplay; fullscreen; vibrate"
      className="fixed inset-0 h-full w-full border-0"
      onLoad={(e) => e.currentTarget.focus()}
    />
  );
}
