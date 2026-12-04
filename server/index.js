#!/usr/bin/env node

// IDE configs point at this path, including ones written by 1.0.x. Do not move it.
import { startServer } from './server.js';

try {
  startServer();
} catch (error) {
  console.error(`IDEConnect: ${error.message}`);
  process.exit(1);
}
