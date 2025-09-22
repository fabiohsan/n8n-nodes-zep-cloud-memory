import {
  IAuthenticateGeneric,
  ICredentialTestRequest,
  ICredentialType,
  INodeProperties,
} from 'n8n-workflow';

export class ZepCloudApi implements ICredentialType {
  name = 'zepCloudApi';
  displayName = 'Zep Cloud API';
  documentationUrl = 'https://help.getzep.com/';

  properties: INodeProperties[] = [
    {
      displayName: 'API Key',
      name: 'apiKey',
      type: 'string',
      typeOptions: {
        password: true,
      },
      default: '',
      required: true,
      description: 'Your Zep Cloud API key (starts with z_)',
    },
  ];

  authenticate: IAuthenticateGeneric = {
    type: 'generic',
    properties: {
      headers: {
        Authorization: '={{"Api-Key " + $credentials.apiKey}}',
      },
    },
  };

  test: ICredentialTestRequest = {
    request: {
      baseURL: 'https://api.getzep.com',
      url: '/api/v2/threads',
      method: 'GET',
    },
  };
}
