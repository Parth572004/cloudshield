const mongoose = require("mongoose");

let mongoEnabled = false;

async function connectDB() {
  const mongoUri = process.env.MONGO_URI;

  if (!mongoUri) {
    console.info("MongoDB not configured. Using in-memory demo storage.");
    return false;
  }

  try {
    await mongoose.connect(mongoUri, {
      serverSelectionTimeoutMS: 5000
    });
    mongoEnabled = true;
    console.info(`MongoDB connected: ${mongoose.connection.host}`);
    return true;
  } catch (error) {
    mongoEnabled = false;
    console.warn(`MongoDB unavailable. Falling back to in-memory mode. ${error.message}`);
    return false;
  }
}

function isMongoConnected() {
  return mongoEnabled && mongoose.connection.readyState === 1;
}

module.exports = {
  connectDB,
  isMongoConnected
};
