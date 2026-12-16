
const Redis = require('ioredis');

const redis = new Redis(process.env.REDIS_URL || 'redis://localhost:6379',
    {
        enableOfflineQueue: false, // Disable offline queue to prevent memory issues
        maxRetriesPerRequest: 1, // Limit retries to avoid long delays
    }
);

redis.on('connect', () => {
  console.log('Redis connected successfully');
});

redis.on('error', (err) => {
  console.error('Redis connection error:', err);
});

module.exports = redis;
