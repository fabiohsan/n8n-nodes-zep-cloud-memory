# n8n Zep v3 Cloud Memory

Community node that connects n8n AI Agents to [Zep Cloud](https://app.getzep.com/) persistent memory using the Zep v3 REST API.

## Features
- Works as an AI Memory sub-node (output `ai_memory`) for the **AI Agent** node
- Creates and manages Zep v3 threads (formerly sessions)
- Persists user/assistant turns and returns chat history to the agent
- Optional "Clear on Start" flag to wipe a thread when the workflow begins

## Requirements
- Node.js 20+
- n8n 1.95.0 or newer (or any version capable of running community nodes)
- Zep Cloud API key (`z_…`)

## Installation

```bash
npm install
npm run build
```

Publish to npm or link the package into an n8n instance:

```bash
npm link
# inside your n8n user folder (~/.n8n)
npm link n8n-nodes-zep-cloud-memory
```

## Usage
1. Create the **Zep Cloud API** credential in n8n and paste your API key.
2. Add the **Zep Cloud Memory** node and connect it to an **AI Agent** node as memory.
3. Provide a `Session ID` (defaults to `{{$json.sessionId || $executionId}}`) and optionally a `User ID`.
4. Enable `Clear on Start` if you want to delete any existing thread when the workflow runs.
5. Run the workflow; the node will create/update the thread via Zep v3 endpoints (`/api/v2/threads`, `/api/v2/threads/{threadId}/messages`).

## Development
- `npm run build` compiles TypeScript into `dist/`
- `npm run lint` runs the official n8n community node scanner

## License

MIT
