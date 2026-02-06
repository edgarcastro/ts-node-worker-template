# ts-node-worker-template

Template for parallel processing in Node.js using `child_process.fork()`.

## Architecture

- `src/index.ts` — Master process: reads input, splits work into chunks, forks worker processes, collects results.
- `src/worker.ts` — Worker process: receives a chunk via IPC, processes each item, sends results back.

The number of workers equals `Math.min(os.cpus().length, items.length)`. Work is divided into equal chunks across available CPUs.

## How to adapt

Edit the `processItem` function in `src/worker.ts` to implement your processing logic. The function receives a single item and returns a result. It supports async operations.

## Input methods

```bash
# Inline JSON array
yarn start -- '[1,2,3,4]'

# From a file
yarn start -- path/to/input.json

# From stdin
echo '[1,2,3,4]' | yarn start -- -
```

## Commands

```bash
yarn dev       # Development with hot-reload (nodemon + ts-node)
yarn start     # Compile TypeScript and run (tsc && node dist/index.js)
yarn lint      # Run ESLint on src/
```

## Project setup

- **Runtime**: Node.js 20.11.1 (see .nvmrc)
- **Package manager**: Yarn 4.2.1 with PnP
- **Language**: TypeScript 5.4.5 (strict mode, CommonJS, target ES2016)
- **Logging**: Winston (console + file in `.logs/`)

## Notes

- Yarn PnP is used — run compiled code with `yarn node dist/index.js` or through `yarn start`, not bare `node`.
- Worker path resolution automatically detects `.ts` (dev/ts-node) vs `.js` (compiled) based on the running entry file.
