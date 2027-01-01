// Renders buffers off the main thread, so synthesis never costs the game a frame.
import { render } from './synth-jobs.js';

self.onmessage = ({ data: jobs }) => {
  for (const [kind, name, i] of jobs) {
    const data = render(kind, name, i);
    self.postMessage({ kind, name, i, data }, [data.buffer]);
  }
};
