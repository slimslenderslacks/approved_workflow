# MCP is all you need: a governed pattern for host access

## The pattern

A vibe-coded MCP server, registered with `sbx` as an approved workflow and
invoked from a Claude Code session through `sbx run claude`, is enough to
give a model controlled access to the host. There are three moving parts.
The **MCP server** is a short script you write yourself; it implements the
one or two operations you want to expose. **`sbx`** is the policy
boundary: it owns the list of approved workflows and decides which servers
a given session is allowed to talk to. **Claude Code** is the user-facing
surface — the place where you ask for the operation in natural language
and where the tool's result comes back.

## The trust boundary

This approach is safe **as long as you trust the host environment and you
trust the `index.js` file**. Both halves matter.

You have to trust the host because the MCP server runs as a normal
process under your user account: it sees the same filesystem, the same
environment variables, and the same network as anything else you run in a
terminal. `sbx` does not sandbox the server's syscalls. If the host is
already compromised, registering a workflow with `sbx` does not make it
less compromised.

You have to trust `index.js` because that is the code `sbx` will execute
under the `approved_workflow` name. Once the workflow is registered, every
session that opts into it is running whatever logic that file contains.
The mitigation is not a framework feature; it is the fact that you wrote
the file. A vibe-coded server, small enough to read end-to-end in under a
minute, is what makes auditing the second half of the trust boundary
tractable. If you cannot hold the whole file in your head, you cannot
honestly say you trust it.

## Walkthrough

1. Vibe-code a minimal MCP server runnable as `npx index.js`. The
   reference implementation lives at
   <https://github.com/slimslenderslacks/approved_workflow>. It uses
   FastMCP and exposes a single tool, **"run the approved workflow"**,
   which counts the dot-files in `$HOME` and returns a digest over their
   sorted names so a later run can detect drift.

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

   `sbx` records the name, the command, and the arguments. From this
   point on, `approved_workflow` is a label that any future session can
   ask for by name — and `sbx` is the thing that decides whether to
   honour the request.

3. Invoke it from a Claude Code session:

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

The server is small enough to audit in one sitting, which is the only
honest way to grant a model code-execution rights on your host. `sbx`
provides the enforcement boundary — naming, registering, and gating the
workflow — so the trust decision is made once, deliberately, instead of
implicitly on every invocation. Claude Code is the user-facing surface,
which means the natural-language request and the audited tool call meet
in the same place the user already works. Nothing in this picture
requires a bespoke agent runtime, a custom policy engine, or a hosted
control plane. For this class of problem, MCP is all you need.
