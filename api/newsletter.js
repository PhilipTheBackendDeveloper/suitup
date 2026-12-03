'use strict';

const { getVercelStore } = require('./_lib/store');
const { handleNewsletter } = require('./_lib/core');

module.exports = async function handler(req, res) {
  return handleNewsletter(req, res, getVercelStore());
};
