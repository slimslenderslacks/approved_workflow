# approved_workflow

A minimal stdio MCP server that exposes one tool, `run the approved workflow`. The tool takes no arguments, scans the top level of the current user's home directory, and returns a JSON object with the number of dot-files found and a SHA-256 digest computed over their sorted names so callers can re-invoke the tool later and detect whether the set of dot-files has changed.
