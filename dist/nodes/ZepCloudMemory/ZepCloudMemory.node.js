"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZepCloudMemory = void 0;
const n8n_workflow_1 = require("n8n-workflow");
class ZepCloudMemory {
    description = {
        displayName: 'Zep Cloud Memory',
        name: 'zepCloudMemory',
        icon: 'file:zep.png',
        group: ['transform'],
        version: 1,
        description: 'Use Zep Cloud persistent memory with AI Agents',
        defaults: {
            name: 'Zep Cloud Memory',
        },
        codex: {
            categories: ['AI'],
            subcategories: {
                AI: ['Memory'],
                Memory: ['Other memories'],
            },
            resources: {
                primaryDocumentation: [
                    {
                        url: 'https://help.getzep.com/sdk-reference/thread/list-all',
                    },
                ],
            },
        },
        inputs: [],
        outputs: [n8n_workflow_1.NodeConnectionTypes.AiMemory],
        outputNames: ['Memory'],
        credentials: [
            {
                name: 'zepCloudApi',
                required: true,
            },
        ],
        properties: [
            {
                displayName: 'Session ID',
                name: 'sessionId',
                type: 'string',
                default: '={{ $json.sessionId || $executionId }}',
                description: 'Identifier for the conversation thread in Zep',
                required: true,
            },
            {
                displayName: 'User ID',
                name: 'userId',
                type: 'string',
                default: '',
                description: 'Optional user identifier associated with the thread',
            },
            {
                displayName: 'Additional Options',
                name: 'additionalOptions',
                type: 'collection',
                default: {},
                options: [
                    {
                        displayName: 'Clear on Start',
                        name: 'clearOnStart',
                        type: 'boolean',
                        default: false,
                        description: 'Remove any existing thread data before the workflow begins',
                    },
                ],
            },
        ],
    };
    async supplyData(itemIndex) {
        const credentials = await this.getCredentials('zepCloudApi');
        if (!credentials) {
            throw new n8n_workflow_1.NodeOperationError(this.getNode(), 'No credentials returned');
        }
        const sessionId = this.getNodeParameter('sessionId', itemIndex);
        const userId = this.getNodeParameter('userId', itemIndex, '');
        const additionalOptions = this.getNodeParameter('additionalOptions', itemIndex, {});
        const memory = new ZepCloudMemoryBridge({
            sessionId,
            userId,
            apiKey: credentials.apiKey,
            httpRequest: this.helpers.httpRequest,
        });
        if (additionalOptions.clearOnStart) {
            await memory.clear();
        }
        return {
            response: memory,
        };
    }
}
exports.ZepCloudMemory = ZepCloudMemory;
class ZepCloudMemoryBridge {
    baseUrl = 'https://api.getzep.com';
    sessionId;
    userId;
    apiKey;
    httpRequest;
    memoryKey = 'chat_history';
    returnMessages = true;
    constructor(config) {
        this.sessionId = config.sessionId;
        this.userId = config.userId;
        this.apiKey = config.apiKey;
        this.httpRequest = config.httpRequest;
    }
    async loadMemoryVariables() {
        try {
            const messages = await this.getMessages();
            return { [this.memoryKey]: messages };
        }
        catch (error) {
            return { [this.memoryKey]: [] };
        }
    }
    async saveContext(inputValues, outputValues) {
        const payload = [];
        const input = inputValues.input;
        if (input) {
            payload.push({ role: 'user', content: input });
        }
        const output = outputValues.output;
        if (output) {
            payload.push({ role: 'assistant', content: output });
        }
        if (payload.length === 0) {
            return;
        }
        await this.addMessages(payload);
    }
    async clear() {
        try {
            await this.makeRequest('DELETE', `/api/v2/threads/${this.encode(this.sessionId)}`);
        }
        catch (error) {
            if (!this.isNotFound(error)) {
                throw error;
            }
        }
    }
    async getMessages() {
        await this.ensureThreadExists();
        try {
            const response = await this.makeRequest('GET', `/api/v2/threads/${this.encode(this.sessionId)}/messages`);
            const messages = (response.messages ?? []);
            return messages.filter((message) => message?.content?.toString().trim());
        }
        catch (error) {
            if (this.isNotFound(error)) {
                return [];
            }
            throw error;
        }
    }
    async addMessages(messages) {
        await this.ensureThreadExists();
        await this.makeRequest('POST', `/api/v2/threads/${this.encode(this.sessionId)}/messages`, { messages });
    }
    async ensureThreadExists() {
        try {
            await this.makeRequest('GET', `/api/v2/threads/${this.encode(this.sessionId)}`);
        }
        catch (error) {
            if (this.isNotFound(error)) {
                await this.makeRequest('POST', '/api/v2/threads', {
                    thread_id: this.sessionId,
                    user_id: this.userId || 'default-user',
                });
            }
            else {
                throw error;
            }
        }
    }
    async makeRequest(method, path, body) {
        const options = {
            method,
            url: `${this.baseUrl}${path}`,
            headers: {
                Authorization: `Api-Key ${this.apiKey}`,
                'Content-Type': 'application/json',
            },
            json: true,
        };
        if (body) {
            options.body = body;
        }
        try {
            return await this.httpRequest(options);
        }
        catch (error) {
            if (method === 'DELETE' && error.statusCode === 204) {
                return {};
            }
            throw error;
        }
    }
    isNotFound(error) {
        const code = error?.statusCode ?? error?.httpCode ?? error?.code;
        if (code) {
            return String(code) === '404';
        }
        const message = typeof error?.message === 'string' ? error.message : '';
        return message.includes('404');
    }
    encode(value) {
        return encodeURIComponent(value);
    }
}
