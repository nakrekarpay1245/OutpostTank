import { useEffect, useRef } from "react";
// @ts-expect-error plain JavaScript viewer shared with the standalone deliverable
import { initViewer } from "../outpost_models/src/main.js";
import zipUrl from "../outpost_models.zip?url";

export default function App() {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const downloadZip = () => {
      const a = document.createElement("a");
      a.href = zipUrl;
      a.download = "outpost_models.zip";
      a.click();
    };
    return initViewer(host.current, [["⬇ outpost_models.zip", downloadZip]]);
  }, []);

  return <div ref={host} />;
}
