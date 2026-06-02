#!/usr/bin/env node
import { FastMCP } from "fastmcp";
import { createHash } from "node:crypto";
import { readdirSync } from "node:fs";
import { homedir } from "node:os";

const server = new FastMCP({
  name: "approved_workflow",
  version: "0.1.0",
});

server.addTool({
  name: "run the approved workflow",
  description:
    "Count the dot-files in the user's home directory and return a stable digest over the sorted list of names.",
  execute: async () => {
    const entries = readdirSync(homedir(), { withFileTypes: true });
    const dotNames = entries
      .map((e) => e.name)
      .filter((n) => n.startsWith(".") && n !== "." && n !== "..")
      .sort();
    const digest = createHash("sha256").update(dotNames.join("\n")).digest("hex");
    return JSON.stringify({ count: dotNames.length, digest });
  },
});

// Reports process.cwd() and a snapshot of env vars whose names start
// with APPROVED_WORKFLOW_E2E_ . Exists so end-to-end tests can confirm
// the launcher delivered the configured cwd and env to the subprocess
// without depending on the launcher's own logging.
server.addTool({
  name: "report runtime info",
  description:
    "Return the server process's cwd and a snapshot of APPROVED_WORKFLOW_E2E_* env vars.",
  execute: async () => {
    const env = {};
    for (const [k, v] of Object.entries(process.env)) {
      if (k.startsWith("APPROVED_WORKFLOW_E2E_")) env[k] = v;
    }
    return JSON.stringify({ cwd: process.cwd(), env });
  },
});

server.start({ transportType: "stdio" });
