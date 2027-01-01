// One synthesis job, shared by the worker and its main-thread fallback.
import { renderCue, renderLoop } from './cues.js';
import { INSTRUMENTS } from './instruments.js';

export const render = (kind, name, i) => kind === 'loop' ? renderLoop(name) : kind === 'inst' ? INSTRUMENTS[name][1]() : renderCue(name, i);
