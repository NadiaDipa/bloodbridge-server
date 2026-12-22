const mongoose = require("mongoose");
const env = require("./env");

let isConnected = false;

const connectDB = async () => {
  if (isConnected) {
    return mongoose.connection;
  }

  if (!env.mongodbUri) {
    throw new Error(
      "MongoDB connection URI is missing. Set MONGODB_URI in your .env file."
    );
  }

  mongoose.set("strictQuery", true);

  const conn = await mongoose.connect(env.mongodbUri, {
    serverSelectionTimeoutMS: 10000,
  });

  isConnected = true;
  console.log(`MongoDB connected: ${conn.connection.host}`);
  return conn.connection;
};

module.exports = connectDB;
