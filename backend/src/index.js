'use strict';

const { handle } = require('./handler');

exports.handler = async (event, context) => {
  if (context) {
    context.callbackWaitsForEmptyEventLoop = false;
  }
  return handle(event || {});
};
