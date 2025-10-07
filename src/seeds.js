import mongoose from "mongoose";
import { databaseConnector } from "./database.js";
import { Role, User, Post } from "./models/index.js";
import { hashString } from "./controllers/UserFunctions.js";

// Let the file read environment variables
import dotenv from "dotenv";
dotenv.config();

// Create data for Roles collection, meeting schema requirements
const roles = [
  {
    name: "regular",
    description:
      "A regular user can veiw, create and read data. They can edit and delete only their own data.",
  },
  {
    name: "admin",
    description:
      "An admin user has full access and permissions to do anything and everything within this API.",
  },
  {
    name: "banned",
    description: "A banned user can read data, but cannot do anything else.",
  },
];

// Fill in after creating user data encryption functionality
const users = [
  {
    username: "seedUser1",
    email: "seed1@email.com",
    password: null,
    country: "Australia",
    role: null,
  },
  {
    username: "seedUser2",
    email: "seed2@email.com",
    password: null,
    country: "TheBestOne",
    role: null,
  },
];

// Fill in after creating users successfully
const posts = [
  {
    title: "Some seeded post",
    description: "Very cool. Best post. Huge post. No other posts like it!",
    author: null,
  },
  {
    title: "Some other seeded post",
    description: "Very cool. Best post. Huge post. One other post like it!",
    author: null,
  },
  {
    title: "Another seeded post",
    description: "Very cool. Best post. Huge post. Two other posts like it!",
    author: null,
  },
];

// Connect to database
let databaseURL = "";
switch (process.env.NODE_ENV.toLowerCase()) {
  case "test":
    databaseURL = "mongodb://localhost:27017/ExpressBuildAnAPI-test";
    break;
  case "development":
    databaseURL = "mongodb://localhost:27017/ExpressBuildAnAPI-dev";
    break;
  case "production":
    databaseURL = process.env.DATABASE_URL;
    break;
  default:
    console.error(
      "Incorrect JS environment specified, database will not be connected."
    );
    break;
}

databaseConnector(databaseURL)
  .then(() => {
    console.log("Database connected successfully!");
  })
  .catch((err) => {
    console.log(
      `Some error occurred connecting to the database! It was: ${err}`
    );
  })
  .then(async () => {
    if (process.env.WIPE == "true") {
      // Get names of all collections in DB
      const collections = await mongoose.connection.db
        .listCollections()
        .toArray();
      // Empty data and collections from DB so they no longer exist
      collections
        .map((collection) => collection.name)
        .forEach(async (collectionName) => {
          mongoose.connection.db.dropCollection(collectionName);
        });
      console.log("Old DB data deleted");
    }
  })
  .then(async () => {
    // Add new data to DB
    // Store new documents as a variable for later use
    let rolesCreated = await Role.insertMany(roles);

    // Iterate through users array, using for-of to enable async/await
    for (const user of users) {
      // Hash password
      user.password = await hashString("SomeRandomPassword1!");
      // Assign role randomly
      user.role =
        rolesCreated[Math.floor(Math.random() * rolesCreated.length)].id;
    }
    // Save users to DB
    let usersCreated = await User.insertMany(users);

    // Pick random user as author for each post
    for (const post of posts) {
      post.author =
        usersCreated[Math.floor(Math.random() * usersCreated.length)].id;
    }
    // Save posts to DB
    let postsCreated = await Post.insertMany(posts);

    // Log modified data to console to list all created data
    console.log(
      "New DB data created. \n" +
        JSON.stringify(
          {
            roles: rolesCreated,
            users: usersCreated,
            posts: postsCreated,
          },
          null,
          4
        )
    );
  })
  .then(() => {
    // Disconnect from DB
    mongoose.connection.close();
    console.log("Database connection closed.");
  });
