import { Router } from "express";
const router = Router();
import validator from "validator";
const { isStrongPassword } = validator;
import { Role, User } from "../models/index.js";
import {
  hashString,
  generateUserJWT,
  getUserData,
  verifyUserJWT,
  getAllUsers,
  getSpecificUser,
  createUser,
  updateUser,
  deleteUser,
  validateLogin,
} from "./UserFunctions.js";

// ------------------------ MIDDLEWARE FUNCTIONS ------------------------

// Make sure JWT in headers is valid, and refresh if needed - Middleware
const verifyJwtHeader = async (req, res, next) => {
  // Verify and refresh JWT
  req.headers.jwt = await verifyUserJWT(req.headers.jwt);
  next();
};

const verifyJwtRole = async (req, res, next) => {
  // Get user data and role from DB
  const { userDoc } = await getUserData(req.headers.jwt);
  let userRoleName = await Role.findById(userDoc.role).exec();

  // Attach role to req for backend to use, role never available on front end so cant manipulate jwt to access admin routes
  console.log(`User role is: ${userRoleName.name}`);
  req.user = req.user || {};
  req.user.role = userRoleName.name;

  next();
};

const onlyAllowUserOrAdmin = (req, res, next) => {
  if (req.user.role === "admin" || req.user.id === req.params.userID) {
    return next();
  }
  return res.status(403).json({ error: "Not authorized" });
};

// Validate email uniqueness - Middleware
const uniqueEmailCheck = async (req, res, next) => {
  let isEmailInUse = await User.exists({ email: req.body.email }).exec();
  if (isEmailInUse) {
    next(new Error("An account with this email already exists"));
  } else {
    next();
  }
};

const updatedEmailIsUnique = async (req, res, next) => {
  // Optional chaining returns undefined if newUserData or email doesn't exist
  const newEmail = req.body.newUserData?.email;
  if (!newEmail) return next(); // No email update, skip check
  // Check if new email is already in use by another user
  const existingUser = await User.findOne({ email: newEmail }).exec();
  if (existingUser && existingUser.id !== req.params.userID) {
    return res.status(400).json({ error: "Updated email already in use" });
  }
  next();
};

// Return status 400 and error message if sign up fields invalid - Middleware
const validateSignUpFields = (req, res, next) => {
  const fields = ({ email, password, username, country, roleID } = req.body);

  for (const [key, value] of Object.entries(fields)) {
    if (!value) {
      return res.status(400).json({ error: `${key} is required` });
    }
  }

  next();
};

// ------------------------ ROUTE HANDLERS ------------------------

// Sign up a new user
router.post(
  "/sign-up",
  uniqueEmailCheck,
  validateSignUpFields,
  async (req, res) => {
    let userDetails = {
      email: req.body.email,
      password: req.body.password,
      username: req.body.username,
      country: req.body.country,
      roleID: req.body.roleID,
    };
    // Enforce password strength
    if (!isStrongPassword(userDetails.password)) {
      return res.status(400).json({
        error: "Password does not meet strength requirements",
      });
    }
    let newUserDoc = await createUser(userDetails);
    const userJWT = await generateUserJWT(newUserDoc);
    res.json({ user: newUserDoc, token: userJWT });
  }
);

// Sign in existing user
router.post("/sign-in", async (req, res) => {
  // Return user data if login valid, relevant error message if not
  const user = await validateLogin(req.body.email, req.body.password);
  // Return error if login invalid
  if (user.error) {
    return res.status(400).json({ message: user.error });
  }
  // Generate JWT for valid user
  const userJWT = await generateUserJWT(user);
  res.json({ token: userJWT });
});

// Extend users JWT validity
router.post("/token-refresh", async (req, res) => {
  let oldToken = req.body.jwt;
  let refreshResult = await verifyUserJWT(oldToken).catch((err) => {
    return { error: err.message };
  });
  res.json(refreshResult);
});

// Update a user
router.put(
  "/:userID",
  verifyJwtHeader,
  verifyJwtRole,
  onlyAllowUserOrAdmin,
  updatedEmailIsUnique,
  async (req, res) => {
    // Prevent password updates here (will not raise error if no password)
    delete req.body.newUserData.password;
    const updatedUser = await updateUser({
      userID: req.params.userID,
      updatedData: req.body.newUserData,
    });
    // Break and return error if user not found
    if (!updatedUser) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(updatedUser);
  }
);

router.put(
  "/:userID/password",
  verifyJwtHeader,
  verifyJwtRole,
  onlyAllowUserOrAdmin,
  async (req, res) => {
    // Return user if current login valid, error message if not
    const user = await validateLogin(req.body.email, req.body.currentPassword);
    // Return error if login invalid
    if (user.error) return res.status(400).json({ error: user.error });
    // Return error if no new password provided
    if (!req.body.newPassword) {
      return res.status(400).json({ error: "New password is required" });
    }
    // Enforce password strength on new password, return error if not strong enough
    if (!isStrongPassword(req.body.newPassword)) {
      return res.status(400).json({
        error: "Password does not meet strength requirements",
      });
    }
    // Hash new password and update user
    user.password = await hashString(req.body.newPassword);
    await user.save();
    // Issue updated JWT so user doesn't need to log in again
    const newUserJWT = await generateUserJWT(user);
    // Return updated user data
    res.json({ message: "Password updated successfully", token: newUserJWT });
  }
);

// Delete a user
router.delete(
  "/:userID",
  verifyJwtHeader,
  verifyJwtRole,
  onlyAllowUserOrAdmin,
  async (req, res) => {
    const deletedUser = await deleteUser(req.params.userID);
    if (!deletedUser) {
      return res.status(404).json({ error: "User not found" });
    }
    res.json(deletedUser);
  }
);

// List all users
router.get("/", async (req, res) => {
  let allUsers = await getAllUsers();
  res.json({
    userCount: allUsers.length,
    usersArray: allUsers,
  });
});

// Show a specific user
router.get("/:userID", async (req, res) => {
  res.json(await getSpecificUser(req.params.userID));
});

// Export
export default router;
