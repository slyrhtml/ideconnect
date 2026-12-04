#!/usr/bin/env node

// Kept for 1.0.x users; same as "ideconnect inject".
import { inject } from '../../scripts/inject.js';

inject(process.cwd()).catch((error) => {
  console.error(`Error: ${error.message}`);
  process.exitCode = 1;
});
