import mongoose from "mongoose";

mongoose.set("bufferCommands", false);

const CONNECTION_STATES = {
  0: "disconnected",
  1: "connected",
  2: "connecting",
  3: "disconnecting",
};

export async function connectToDatabase(uri) {
  mongoose.connection.on("error", (error) => {
    console.error(`[database] Connection error: ${error.message}`);
  });

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  return mongoose.connection;
}

export async function disconnectFromDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

export function getDatabaseStatus() {
  return CONNECTION_STATES[mongoose.connection.readyState] ?? "unknown";
}
