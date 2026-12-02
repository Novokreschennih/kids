'use strict';

const { handle } = require('./handler');
const { ensureSchema } = require('./db');
const { pollMonecleOrders } = require('./monecle');

exports.handler = async (event, context) => {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }

  // Yandex Cloud Timer Trigger invokes the function with a messages payload.
  if (event && Array.isArray(event.messages)) {
    await ensureSchema();
    const summary = await pollMonecleOrders();
    console.log('Monecle poll:', JSON.stringify(summary));
    return { statusCode: 200, body: JSON.stringify({ ok: true, ...summary }) };
  }

  return handle(event || {});
};
