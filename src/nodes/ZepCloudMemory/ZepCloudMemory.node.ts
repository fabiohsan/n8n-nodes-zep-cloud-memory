import {
  IDataObject,
  IHttpRequestMethods,
  IHttpRequestOptions,
  INodeType,
  INodeTypeDescription,
  ISupplyDataFunctions,
  NodeConnectionTypes,
  NodeOperationError,
  SupplyData,
} from 'n8n-workflow';

interface ZepCloudMemoryConfig {
  sessionId: string;
  userId?: string;
  apiKey: string;
  httpRequest: ISupplyDataFunctions['helpers']['httpRequest'];
}

export class ZepCloudMemory implements INodeType {
  description: INodeTypeDescription = {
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
    outputs: [NodeConnectionTypes.AiMemory],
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

  async supplyData(this: ISupplyDataFunctions, itemIndex: number): Promise<SupplyData> {
    const credentials = await this.getCredentials('zepCloudApi');

    if (!credentials) {
      throw new NodeOperationError(this.getNode(), 'No credentials returned');
    }

    const sessionId = this.getNodeParameter('sessionId', itemIndex) as string;
    const userId = this.getNodeParameter('userId', itemIndex, '') as string;
    const additionalOptions = this.getNodeParameter('additionalOptions', itemIndex, {}) as IDataObject;

    const memory = new ZepCloudMemoryBridge({
      sessionId,
      userId,
      apiKey: credentials.apiKey as string,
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

class ZepCloudMemoryBridge {
  private readonly baseUrl = 'https://api.getzep.com';
  private readonly sessionId: string;
  private readonly userId?: string;
  private readonly apiKey: string;
  private readonly httpRequest: ISupplyDataFunctions['helpers']['httpRequest'];

  public memoryKey = 'chat_history';
  public returnMessages = true;

  constructor(config: ZepCloudMemoryConfig) {
    this.sessionId = config.sessionId;
    this.userId = config.userId;
    this.apiKey = config.apiKey;
    this.httpRequest = config.httpRequest;
  }

  async loadMemoryVariables(): Promise<Record<string, unknown>> {
    try {
      const messages = await this.getMessages();
      return { [this.memoryKey]: messages };
    } catch (error) {
      return { [this.memoryKey]: [] };
    }
  }

  async saveContext(inputValues: IDataObject, outputValues: IDataObject): Promise<void> {
    const payload: Array<{ role: string; content: string }> = [];

    const input = inputValues.input as string | undefined;
    if (input) {
      payload.push({ role: 'user', content: input });
    }

    const output = outputValues.output as string | undefined;
    if (output) {
      payload.push({ role: 'assistant', content: output });
    }

    if (payload.length === 0) {
      return;
    }

    await this.addMessages(payload);
  }

  async clear(): Promise<void> {
    try {
      await this.makeRequest('DELETE', `/api/v2/threads/${this.encode(this.sessionId)}`);
    } catch (error: any) {
      if (!this.isNotFound(error)) {
        throw error;
      }
    }
  }

  private async getMessages(): Promise<Array<{ role: string; content: string }>> {
    await this.ensureThreadExists();

    try {
      const response = await this.makeRequest('GET', `/api/v2/threads/${this.encode(this.sessionId)}/messages`);
      const messages = (response.messages ?? []) as Array<{ role: string; content: string }>;
      return messages.filter((message) => message?.content?.toString().trim());
    } catch (error: any) {
      if (this.isNotFound(error)) {
        return [];
      }
      throw error;
    }
  }

  private async addMessages(messages: Array<{ role: string; content: string }>): Promise<void> {
    await this.ensureThreadExists();
    await this.makeRequest('POST', `/api/v2/threads/${this.encode(this.sessionId)}/messages`, { messages });
  }

  private async ensureThreadExists(): Promise<void> {
    try {
      await this.makeRequest('GET', `/api/v2/threads/${this.encode(this.sessionId)}`);
    } catch (error: any) {
      if (this.isNotFound(error)) {
        await this.makeRequest('POST', '/api/v2/threads', {
          thread_id: this.sessionId,
          user_id: this.userId || 'default-user',
        });
      } else {
        throw error;
      }
    }
  }

  private async makeRequest(method: IHttpRequestMethods, path: string, body?: IDataObject): Promise<any> {
    const options: IHttpRequestOptions = {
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
    } catch (error: any) {
      if (method === 'DELETE' && error.statusCode === 204) {
        return {};
      }
      throw error;
    }
  }

  private isNotFound(error: any): boolean {
    const code = error?.statusCode ?? error?.httpCode ?? error?.code;
    if (code) {
      return String(code) === '404';
    }

    const message = typeof error?.message === 'string' ? error.message : '';
    return message.includes('404');
  }

  private encode(value: string): string {
    return encodeURIComponent(value);
  }
}
