const AppError = require('./AppError');

// Turns a URL id into a safe positive integer, or throws a 400
function parseId(value, label = 'id') {
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw new AppError(`Invalid ${label}.`, 400);
  return n;
}

// Returns the value only if it is in the allowed list (else undefined)
const oneOf = (value, list) => (list.includes(value) ? value : undefined);

// Trimmed string or undefined (ignores arrays/objects sent in the query string)
const str = (value, max = 100) =>
  typeof value === 'string' && value.trim() ? value.trim().slice(0, max) : undefined;

const toNumber = (value) => {
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const n = Number(value);
  return Number.isFinite(n) ? n : undefined;
};

const isDate = (value) => typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value);

function paging(query, maxLimit = 100) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limit = Math.min(maxLimit, Math.max(1, parseInt(query.limit, 10) || 10));
  return { page, limit, offset: (page - 1) * limit };
}

const pageInfo = ({ page, limit }, total) => ({
  page,
  limit,
  total,
  pages: Math.ceil(total / limit),
});

module.exports = { parseId, oneOf, str, toNumber, isDate, paging, pageInfo };
