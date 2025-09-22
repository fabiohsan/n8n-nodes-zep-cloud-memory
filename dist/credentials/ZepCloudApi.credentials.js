"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZepCloudApi = void 0;
class ZepCloudApi {
    name = 'zepCloudApi';
    displayName = 'Zep Cloud API';
    documentationUrl = 'https://help.getzep.com/';
    properties = [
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
    authenticate = {
        type: 'generic',
        properties: {
            headers: {
                Authorization: '={{"Api-Key " + $credentials.apiKey}}',
            },
        },
    };
    test = {
        request: {
            baseURL: 'https://api.getzep.com',
            url: '/api/v2/threads',
            method: 'GET',
        },
    };
}
exports.ZepCloudApi = ZepCloudApi;
