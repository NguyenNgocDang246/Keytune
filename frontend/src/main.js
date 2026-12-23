import { CONFIG } from './config/index.js';
import { createModes } from './modes/index.js';
import { createEngine } from './engine/engine.js';
import { createKeyStream } from './input/key-stream.js';
import { createKeySources } from './input/sources.js';
import { startUI } from './ui/ui.js';
import { startDebug } from './debug/index.js';

const engine = createEngine(CONFIG, createModes(CONFIG));
const keys = createKeyStream(CONFIG.echoMs);
keys.onKey((ev) => engine.handleKey(ev));
keys.onKeyUp(() => engine.handleKeyUp());

const sources = createKeySources(keys);
startUI(engine, CONFIG, keys, sources);

// Desktop keys come without a gesture in the page, so audio starts right away (if startUI restored it as on).
if (sources.desktop) engine.ensureAudio();

startDebug(engine, CONFIG);
