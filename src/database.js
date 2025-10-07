import mongoose from "mongoose";

async function databaseConnector(databaseURL) {
  await mongoose.connect(databaseURL);
}

async function databaseDisconnector() {
  await mongoose.disconnect();
}

export { databaseConnector, databaseDisconnector };
