const mongoose = require("mongoose");

/**
 * Connects Mongoose to MongoDB using the supplied URI (or MONGODB_URI from
 * the environment). Fails fast with a clear message when no URI is present.
 */
async function connectDB(uri = process.env.MONGODB_URI) {
  if (!uri) {
    throw new Error("MONGODB_URI is not defined. Copy server/.env.example to server/.env first.");
  }

  const connection = await mongoose.connect(uri);
  return connection;
}

module.exports = { connectDB };
