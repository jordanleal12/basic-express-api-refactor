import dotenv from "dotenv";
import helmet from "helmet";
import express from "express";
import cors from "cors";
import { databaseConnector } from "./database.js";
import mongoose from "mongoose";
import {
  // Import routes to be used
  rolesController,
  usersController,
  postsController,
} from "./controllers/index.js";

dotenv.config(); // Make .env data available for use
const app = express(); // Create the Express app object

// Configure middleware

// Configure some API-friendly request data formatting
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Configure Helmet settings
app.use(helmet());
// app.use(helmet.permittedCrossDomainPolicies());
// No parameters sets it to none, and helmet() already defaults it to that

// app.use(helmet.referrerPolicy());
// No parameters sets it to no-referrer, and helmet() already defaults it to that

// The below is redundant with app.use(helmet()) unless we want to add to directives like defaultSrc
app.use(
  helmet.contentSecurityPolicy({
    directives: { defaultSrc: ["'self'"] },
  })
);

// Configure CORS settings (allows cross-origin requests from frontend)
app.use(
  cors({
    origin: ["http://localhost:5000", "https://deployedApp.com"],
    optionsSuccessStatus: 200,
  })
);

// Assign default port value if .env doesn't work
const HOST = process.env.HOST || "localhost";
const PORT = process.env.PORT || 3000;

// Attach routes to the app
app.use("/roles", rolesController);
app.use("/users", usersController);
app.use("/posts", postsController);

// Connect to database, using different DBs depending on environment
// (test, development, production)
const URLmap = {
  test: "mongodb://localhost:27017/ExpressBuildAnAPI-test",
  development: "mongodb://localhost:27017/ExpressBuildAnAPI-dev",
  production: process.env.DATABASE_URL,
};
const databaseURL = URLmap[process.env.NODE_ENV];
// Putting connection in function allows use of async/await, reusability and easy testing
async function connectToDatabase(url) {
  if (!url) {
    console.error(
      "Incorrect JS environment specified, database will not be connected."
    );
    return;
  }

  try {
    await databaseConnector(url);
    console.log("Database connected successfully!");
  } catch (err) {
    console.log(`Some database connection error occurred: ${err}`);
  }
}
await connectToDatabase(databaseURL);

// Return useful details from the database connection, properties here:
// https://mongoosejs.com/docs/api/connection.html
app.get("/databaseHealth", (req, res) => {
  // Return object with details about current database connection
  res.json({
    // Shows current connection status to MongoDB
    // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    readyState: mongoose.connection.readyState,
    // Name of the current database being used
    dbName: mongoose.connection.name,
    // Array of all model names registered with current connection
    dbModels: mongoose.connection.modelNames(),
    // Database connection string host (IP address or domain name)
    dbHost: mongoose.connection.host,
    // The port MongoDB is running on
    dbPort: mongoose.connection.port,
    // The username used to connect to the database (null if none)
    dbUser: mongoose.connection.user,
  });
});

// Add basic test route
app.get("/", (req, res) => {
  res.json({ message: "Hello World!" });
});

// Route to dump all database data (for testing purposes only)
app.get("/databaseDump", async (req, res) => {
  // Get names of all collections in DB
  let collections = await mongoose.connection.db.listCollections().toArray();
  // For each collection, get all their data and add to dumpContainer
  const dumpContainer = {};
  // Promise.all runs all async tasks concurrently instead of sequentially, MongoDB is concurrent so this is faster
  await Promise.all(
    collections.map(async (collection) => {
      const collectionData = await mongoose.connection.db
        .collection(collection.name)
        .find({})
        .toArray();
      dumpContainer[collection.name] = collectionData;
    })
  );
  // Confirm in terminal that server returns correct data
  console.log(
    "Dumping all of this data to the client: \n",
    JSON.stringify(dumpContainer, null, 4)
  );
  // Return the data object
  res.json({ data: dumpContainer });
});

// Error-handling middleware (should be last)
// Logs full error on server, sends generic message to client for security
// Implement specific error handling above this later for better client messages
app.use((err, req, res, next) => {
  console.error(err);
  res
    .status(500)
    .json({ error: "An unexpected error occurred. Please try again later." });
});

// Keep 404 route at the bottom, should only trigger if no proceeding route was matched
app.all(/.*/, (req, res) => {
  res.status(404).json({
    message: "No route with that path found!",
    attemptedPath: req.path,
  });
});

// Export everything needed to run server
export { HOST, PORT, app };
