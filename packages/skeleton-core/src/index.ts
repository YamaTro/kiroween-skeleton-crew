/**
 * @skeleton/core public surface: the contracts module plus the
 * `createSimulator` factory. Nothing else is exported; apps must never
 * deep-import into `engine/`.
 */
export * from './contracts/index.js';
export { createSimulator } from './engine/simulator.js';
