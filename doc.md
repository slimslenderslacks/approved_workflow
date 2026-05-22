# if MCP is all you need

## The pattern

Agent builds a simple MCP server, representing a tool that must run on the host, and
then registered with `sbx` as an approved workflow.

```sh
sbx mcp add approved_workflow --command npx --args index.js
```

Once registered, this tool is available to an sbx agent session using.

```
sbx run claude --mcp approved_workflow
```

The **MCP server** implements the
one operations you want to expose. **`sbx`** is the policy
boundary: it owns the list of approved workflows and decides which servers
a given session is allowed to talk to.

This pattern works today with our current sbx integration.

## Walkthrough

1. Vibe-code a minimal MCP server runnable as `npx index.js`. The
   reference implementation lives at
   <https://github.com/slimslenderslacks/approved_workflow>. It uses
   FastMCP and exposes a single tool, **"run the approved workflow"**.

   ```js
   #!/usr/bin/env node
   import { FastMCP } from "fastmcp";
   import { createHash } from "node:crypto";
   import { readdirSync } from "node:fs";
   import { homedir } from "node:os";

   const server = new FastMCP({ name: "approved_workflow", version: "0.1.0" });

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
       const digest = createHash("sha256")
         .update(dotNames.join("\n"))
         .digest("hex");
       return JSON.stringify({ count: dotNames.length, digest });
     },
   });

   server.start({ transportType: "stdio" });
   ```

2. Register it as an approved workflow:

   ```
   sbx mcp add approved_workflow --command npx --args index.js
   ```
3. Load this mcp into a Claude Code session:

   ```
   sbx run claude --mcp approved_workflow
   ```

   Inside that session the user types something like *"run the approved
   workflow and tell me the digest"*. Claude calls the tool over the MCP
   transport, the server walks `$HOME`, and the reply comes back as JSON
   along the lines of `{"count": 42, "digest": "9f86d0…"}`. The same
   prompt a day later will return the same digest if nothing in the
   dot-file set has changed, and a different digest if it has.

## Why this composition

The server is small enough to audit in one sitting, which is one
way to grant a model code-execution rights on your host. `sbx`
provides the enforcement boundary — naming, registering, and gating the
workflow — so the trust decision is made once, deliberately, instead of
implicitly on every invocation. 
