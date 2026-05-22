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

server.start({ transportType: "stdio" });
