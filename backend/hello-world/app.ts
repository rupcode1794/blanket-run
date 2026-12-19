import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, ScanCommand, TransactWriteCommand } from '@aws-sdk/lib-dynamodb';
import { randomUUID } from 'crypto';
/**
 *
 * Event doc: https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-lambda-proxy-integrations.html#api-gateway-simple-proxy-for-lambda-input-format
 * @param {Object} event - API Gateway Lambda Proxy Input Format
 *
 * Return doc: https://docs.aws.amazon.com/apigateway/latest/developerguide/set-up-lambda-proxy-integrations.html
 * @returns {Object} object - API Gateway Lambda Proxy Output Format
 *
 */

const client = new DynamoDBClient({});
const docClient = DynamoDBDocumentClient.from(client);

const responseHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
};
const reply = (statusCode: number, payload: unknown): APIGatewayProxyResult => ({
    statusCode,
    headers: responseHeaders,
    body: JSON.stringify(payload),
});

export const createBundle = async (
    event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
    try {
        const bundlesTable = process.env.TABLE_NAME;
        if (!bundlesTable) throw new Error('TABLE_NAME is not set');
        if (!event.body) {
            return reply(400, { message: 'BODY is required' });
        }
        let data;
        try {
            data = JSON.parse(event.body);
        } catch {
            return reply(400, { message: 'BODY must be valid JSON' });
        }
        if (typeof data !== 'object' || data === null || Array.isArray(data)) {
            return reply(400, { message: 'BODY must be a JSON object' });
        }
        const { collectionPoint, itemType, count } = data;
        if (typeof collectionPoint !== 'string' || collectionPoint.trim() === '') {
            return reply(400, { message: 'collectionPoint must be a non-empty string' });
        }
        if (typeof itemType !== 'string' || itemType.trim() === '') {
            return reply(400, { message: 'itemType must be a non-empty string' });
        }
        if (typeof count !== 'number' || !Number.isInteger(count) || count <= 0) {
            return reply(400, { message: 'count must be a whole number greater than 0' });
        }

        const bundle = {
            id: randomUUID(),
            collectionPoint: collectionPoint.trim(),
            itemType: itemType.trim(),
            count,
            status: "available",
            createdAt: new Date().toISOString(),
        };

        await docClient.send(new PutCommand({ TableName: bundlesTable, Item: bundle }));

        return reply(201, bundle);
    } catch (err) {
        console.error(err);
        return reply(500, { message: 'Something went wrong' });
    }
};

export const listBundles = async (): Promise<APIGatewayProxyResult> => {
    try {
        const bundlesTable = process.env.TABLE_NAME;
        if (!bundlesTable) throw new Error('TABLE_NAME is not set');

        const result = await docClient.send(new ScanCommand({ TableName: bundlesTable }));

        return reply(200, { items: result.Items ?? [] });
    } catch (err) {
        console.error(err);
        return reply(500, { message: 'Something went wrong' });
    }
};

export const createRequest = async (
    event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
    try {
        const requestsTable = process.env.REQUEST_TABLE;
        if (!requestsTable) throw new Error('REQUEST_TABLE is not set');
        if (!event.body) {
            return reply(400, { message: 'BODY is required' });
        }
        let data;
        try {
            data = JSON.parse(event.body);
        } catch {
            return reply(400, { message: 'BODY must be valid JSON' });
        }
        if (typeof data !== 'object' || data === null || Array.isArray(data)) {
            return reply(400, { message: 'BODY must be a JSON object' });
        }
        const { shelterName, countNeeded } = data;
        if (typeof shelterName !== 'string' || shelterName.trim() === '') {
            return reply(400, { message: 'shelterName must be a non-empty string' });
        }
        if (typeof countNeeded !== 'number' || !Number.isInteger(countNeeded) || countNeeded <= 0) {
            return reply(400, { message: 'countNeeded must be a whole number greater than 0' });
        }

        const request = {
            id: randomUUID(),
            shelterName: shelterName.trim(),
            countNeeded,
            status: "open",
            createdAt: new Date().toISOString(),
        };

        await docClient.send(new PutCommand({ TableName: requestsTable, Item: request }));

        return reply(201, request);
    } catch (err) {
        console.error(err);
        return reply(500, { message: 'Something went wrong' });
    }
};

export const listRequests = async (): Promise<APIGatewayProxyResult> => {
    try {
        const requestsTable = process.env.REQUEST_TABLE;
        if (!requestsTable) throw new Error('REQUEST_TABLE is not set');

        const result = await docClient.send(new ScanCommand({ TableName: requestsTable }));

        return reply(200, { items: result.Items ?? [] });
    } catch (err) {
        console.error(err);
        return reply(500, { message: 'Something went wrong' });
    }
};


export const claimBundle = async (
    event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
    try {
        const bundlesTable = process.env.TABLE_NAME;
        const requestsTable = process.env.REQUEST_TABLE;
        if (!bundlesTable || !requestsTable) throw new Error('Table env vars are not set');

        const bundleId = event.pathParameters?.bundleId;
        if (!bundleId) return reply(400, { message: 'bundleId is required in the path' });

        if (!event.body) return reply(400, { message: 'BODY is required' });

        let data;
        try {
            data = JSON.parse(event.body);
        } catch {
            return reply(400, { message: 'Body must be valid JSON' });
        }
        if (typeof data !== 'object' || data === null || Array.isArray(data)) {
            return reply(400, { message: 'BODY must be a valid JSON object' });
        }
        const { requestId, volunteerName } = data;
        if (typeof requestId !== 'string' || requestId.trim() === '') {
            return reply(400, { message: 'requestId must be a non-empty string' });
        }
        if (typeof volunteerName !== 'string' || volunteerName.trim() === '') {
            return reply(400, { message: 'volunteerName must be a non-empty string' });
        }

        await docClient.send(new TransactWriteCommand({
            TransactItems: [
                {
                    Update: {
                        TableName: bundlesTable,
                        Key: { id: bundleId },
                        UpdateExpression: 'SET #s = :claimed, claimedBy = :who',
                        ConditionExpression: '#s = :available',
                        ExpressionAttributeNames: { '#s': 'status' },
                        ExpressionAttributeValues: {
                            ':claimed': 'claimed',
                            ':available': 'available',
                            ':who': volunteerName.trim(),
                        },
                    },
                },
                {
                    Update: {
                        TableName: requestsTable,
                        Key: { id: requestId.trim() },
                        UpdateExpression: 'SET #s = :fulfilled, bundleId = :bundleId',
                        ConditionExpression: '#s = :open',
                        ExpressionAttributeNames: { '#s': 'status' },
                        ExpressionAttributeValues: {
                            ':fulfilled': 'fulfilled',
                            ':open': 'open',
                            ':bundleId': bundleId,
                        },
                    },
                },
            ],
        }));

        return reply(200, {message: 'Bundle Reserved', bundleId, requestId: requestId.trim()});


    } catch(err:any){
        if(err.name === 'TransactionCanceledException'){
            return reply (409, {message: 'Bundle already taken, or the request is not open'});
        }
        console.error(err);
        return reply (500, {message: 'Something went wrong'});
    }
};