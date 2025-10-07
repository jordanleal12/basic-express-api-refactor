// Import specific models so we can use them
import { Role, User } from "../models/index.js";

// Model.find({}) returns all documents in collection
async function getAllRoles() {
  return await Role.find({});
}

// Model.find({field: value}) returns all documents matching criteria
async function getUsersWithRole(roleName) {
  // Validate roleName input
  // Validate roleName input
  if (typeof roleName !== "string") {
    throw new Error("Role name must be a string.");
  }
  roleName = roleName.trim();
  if (!roleName) {
    throw new Error("Role name cannot be empty.");
  }
  // Get all roles from DB (single query)
  const allRoles = await Role.find({});
  for (let role of allRoles) {
    if (role.name === roleName) {
      return User.find({ role: role._id }).exec();
    }
  }
  // Throw error if roleName not found in DB
  throw new Error(`Role '${roleName}' not found.`);
}

export { getAllRoles, getUsersWithRole };
