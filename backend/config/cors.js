const { env } = require('./env');

const allowedOrigins = new Set(
  env.CLIENT_URL.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

[
  process.env.VERCEL_URL,
  process.env.VERCEL_BRANCH_URL,
  process.env.VERCEL_PROJECT_PRODUCTION_URL,
].forEach((host) => {
  if (host) {
    allowedOrigins.add(`https://${host.trim()}`);
  }
});

const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(origin)) {
      return callback(null, true);
    }
    return callback(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

module.exports = { corsOptions };
