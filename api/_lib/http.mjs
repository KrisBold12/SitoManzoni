export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

/**
 * Wraps a handler so it works the same as a Vercel function and as an Express
 * route: checks the method and turns errors into { code, message } JSON.
 */
export function route(method, fn) {
  return async (req, res) => {
    if (req.method !== method) {
      res.setHeader('Allow', method);
      return res.status(405).json({ code: 'METHOD_NOT_ALLOWED', message: `Use ${method}.` });
    }
    try {
      await fn(req, res);
    } catch (err) {
      if (err instanceof HttpError) {
        return res.status(err.status).json({ code: err.code, message: err.message });
      }
      console.error('Server error:', err);
      res.status(500).json({ code: 'SERVER_ERROR', message: 'Something went wrong on our side. Try again in a moment.' });
    }
  };
}
