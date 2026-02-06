import {fork, ChildProcess} from 'child_process';
import os from 'os';
import path from 'path';
import fs from 'fs';
import winston from 'winston';

const logger = winston.createLogger({
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple(),
      ),
    }),
    new winston.transports.File({filename: `.logs/debug-${Date.now()}.log`}),
  ],
});

export interface WorkerMessage<T = unknown> {
  type: 'chunk';
  data: T[];
  workerIndex: number;
}

export interface WorkerResult<R = unknown> {
  type: 'result';
  data: R[];
  workerIndex: number;
}

function splitIntoChunks<T>(items: T[], numChunks: number): T[][] {
  const chunks: T[][] = [];
  const chunkSize = Math.ceil(items.length / numChunks);
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

function readInput(): unknown[] {
  const arg = process.argv[2];

  if (!arg) {
    logger.error('No input provided. Usage:');
    logger.error("  node dist/index.js '<json-array>'");
    logger.error('  node dist/index.js path/to/input.json');
    logger.error('  echo \'[...]\' | node dist/index.js -');
    process.exit(1);
  }

  // Read from stdin
  if (arg === '-') {
    const raw = fs.readFileSync(0, 'utf-8');
    return JSON.parse(raw);
  }

  // Read from file
  if (fs.existsSync(arg) && fs.statSync(arg).isFile()) {
    const raw = fs.readFileSync(arg, 'utf-8');
    return JSON.parse(raw);
  }

  // Parse as inline JSON
  return JSON.parse(arg);
}

function forkWorker(
  workerPath: string,
  chunk: unknown[],
  workerIndex: number,
): Promise<unknown[]> {
  return new Promise((resolve, reject) => {
    const child: ChildProcess = fork(workerPath);

    const message: WorkerMessage = {
      type: 'chunk',
      data: chunk,
      workerIndex,
    };

    child.on('message', (msg: WorkerResult) => {
      if (msg.type === 'result') {
        resolve(msg.data);
      }
    });

    child.on('error', (err) => {
      reject(new Error(`Worker ${workerIndex} error: ${err.message}`));
    });

    child.on('exit', (code) => {
      if (code !== 0) {
        reject(new Error(`Worker ${workerIndex} exited with code ${code}`));
      }
    });

    child.send(message);
  });
}

(async function () {
  const items = readInput();

  if (!Array.isArray(items)) {
    logger.error('Input must be a JSON array');
    process.exit(1);
  }

  const numCPUs = os.cpus().length;
  const numWorkers = Math.min(numCPUs, items.length);

  logger.info(`Processing ${items.length} items across ${numWorkers} workers (${numCPUs} CPUs available)`);

  const chunks = splitIntoChunks(items, numWorkers);

  // Resolve worker path: use compiled JS in dist/ or TS via ts-node
  const workerPath = path.resolve(
    __dirname,
    __filename.endsWith('.ts') ? 'worker.ts' : 'worker.js',
  );

  const startTime = Date.now();

  const workerPromises = chunks.map((chunk, index) => {
    logger.info(`Worker ${index}: ${chunk.length} items assigned`);
    return forkWorker(workerPath, chunk, index);
  });

  try {
    const results = await Promise.all(workerPromises);
    const flatResults = results.flat();

    const elapsed = Date.now() - startTime;
    logger.info(`All workers completed in ${elapsed}ms`);
    logger.info(`Total results: ${flatResults.length}`);

    // Output results as JSON to stdout for piping
    process.stdout.write(JSON.stringify(flatResults, null, 2) + '\n');
  } catch (err) {
    logger.error(`Processing failed: ${(err as Error).message}`);
    process.exit(1);
  }
})();
