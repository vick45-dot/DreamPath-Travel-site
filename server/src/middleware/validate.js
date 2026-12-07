const { HttpError } = require('../lib/errors');

/** Validate req[source] with a zod schema and replace it with the parsed value. */
const validate = (schema, source = 'body') => (req, _res, next) => {
  const result = schema.safeParse(req[source]);
  if (!result.success) {
    const issue = result.error.issues[0];
    const field = issue.path.join('.');
    return next(new HttpError(400, field ? `${field}: ${issue.message}` : issue.message, result.error.issues));
  }
  req[source] = result.data;
  next();
};

module.exports = { validate };
