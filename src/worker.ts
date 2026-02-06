import {WorkerMessage, WorkerResult} from './index';

/**
 * Process a single item. Customize this function for your use case.
 *
 * Examples:
 *  - Transform data
 *  - Make HTTP requests
 *  - Run computations
 *  - Read/write files
 */
function processItem(item: unknown): unknown {
  // --- CUSTOMIZE HERE ---
  // Default: identity pass-through as a template placeholder
  return item;
}

process.on('message', async (msg: WorkerMessage) => {
  if (msg.type !== 'chunk') return;

  const results: unknown[] = [];

  for (const item of msg.data) {
    const result = await processItem(item);
    results.push(result);
  }

  const response: WorkerResult = {
    type: 'result',
    data: results,
    workerIndex: msg.workerIndex,
  };

  process.send!(response);
  process.exit(0);
});
