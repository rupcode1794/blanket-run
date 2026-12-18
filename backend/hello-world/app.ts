import { APIGatewayProxyEvent, APIGatewayProxyResult } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand } from '@aws-sdk/lib-dynamodb';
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

const bundleHeaders = {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': '*',
};
const reply = (statusCode: number, payload: unknown): APIGatewayProxyResult => ({
    statusCode,
    headers: bundleHeaders,
    body: JSON.stringify(payload),
});

export const createBundle = async (
    event: APIGatewayProxyEvent
): Promise<APIGatewayProxyResult> => {
    try {
        const tableName = process.env.TABLE_NAME;
        if (!tableName) throw new Error('TABLE_NAME is not set');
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

        const item = {
            id: randomUUID(),
            collectionPoint: collectionPoint.trim(),
            itemType: itemType.trim(),
            count,
            status: "available",
            createdAt: new Date().toISOString(),
        };

        await docClient.send(new PutCommand({ TableName: tableName, Item: item }));

        return reply(201, item);
    } catch (err) {
        console.error(err);
        return reply(500, { message: 'Something went wrong' });
    }
};
