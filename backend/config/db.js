const mongoose = require('mongoose');

let cachedConnectionPromise = null;

async function connectDB(uri) {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!cachedConnectionPromise) {
    mongoose.set('strictQuery', true);
    cachedConnectionPromise = mongoose
      .connect(uri, {
        maxPoolSize: 10,
        serverSelectionTimeoutMS: 10000,
      })
      .catch((err) => {
        cachedConnectionPromise = null;
        throw err;
      });
  }

  await cachedConnectionPromise;
  return mongoose.connection;
}

async function disconnectDB() {
  cachedConnectionPromise = null;
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

module.exports = { connectDB, disconnectDB };
