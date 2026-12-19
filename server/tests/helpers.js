const fs = require("fs");
const path = require("path");
const { execFileSync } = require("child_process");
const mongoose = require("mongoose");
const { MongoMemoryServer } = require("mongodb-memory-server");

// Optional local settings for the test run (e.g. MONGOMS_SYSTEM_BINARY).
require("dotenv").config({ path: path.join(__dirname, "..", ".env") });

/**
 * Returns a local mongod binary if one is available, so tests can run
 * offline. If none is found, mongodb-memory-server downloads a binary.
 */
function findSystemMongoBinary() {
  const candidates = [
    process.env.MONGOMS_SYSTEM_BINARY,
    "C:\\Program Files\\MongoDB\\Server\\8.0\\bin\\mongod.exe",
    "C:\\Program Files\\MongoDB\\Server\\8.2\\bin\\mongod.exe",
    "C:\\Program Files\\MongoDB\\Server\\7.0\\bin\\mongod.exe",
    "/usr/bin/mongod",
    "/usr/local/bin/mongod",
    "/opt/homebrew/bin/mongod",
  ].filter(Boolean);

  return candidates.find((candidate) => fs.existsSync(candidate)) || null;
}

/** Reads `mongod --version` so mongodb-memory-server doesn't warn about a version mismatch. */
function detectMongoVersion(binaryPath) {
  try {
    const output = execFileSync(binaryPath, ["--version"], { encoding: "utf8" });
    const match = output.match(/db version v?([\d.]+)/);
    return match ? match[1] : undefined;
  } catch {
    return undefined;
  }
}

async function startTestDatabase() {
  const systemBinary = findSystemMongoBinary();
  let options = {};

  if (systemBinary) {
    const version = detectMongoVersion(systemBinary);
    options = { binary: { systemBinary, ...(version ? { version } : {}) } };
  }

  const mongod = await MongoMemoryServer.create(options);
  await mongoose.connect(mongod.getUri());
  return mongod;
}

async function stopTestDatabase(mongod) {
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
}

module.exports = { startTestDatabase, stopTestDatabase };
