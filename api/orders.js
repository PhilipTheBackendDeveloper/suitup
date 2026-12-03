'use strict';

const { getVercelStore } = require('./_lib/store');
const { handleOrders } = require('./_lib/core');

module.exports = async function handler(req, res) {
  return handleOrders(req, res, getVercelStore());
};
