import { User } from "../models/index.js";
import dotenv from "dotenv";
import crypto from "crypto";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

dotenv.config();

// ----------------------------------------------------------------------------
// Encryption and decryption functionality

// Specify encryption algorithm (AES with 256-bit key in CBC mode)
const encAlgorithm = "aes-256-cbc";
// Create encryption key using scrypt to convert .env ENC_KEY from raw string to 32 byte key
const encPrivateKey = crypto.scryptSync(process.env.ENC_KEY, "SpecialSalt", 32);
// Use scrypt to create an Initialization Vector with salt from ENC_IV. IV is used to randomize encryption
const encIV = crypto.scryptSync(process.env.ENC_IV, "SpecialSalt", 16);

// Functions to create cipher and decipher using the above algorithm, key and IV
const createCipher = () =>
  crypto.createCipheriv(encAlgorithm, encPrivateKey, encIV);
const createDecipher = () =>
  crypto.createDecipheriv(encAlgorithm, encPrivateKey, encIV);

// Convert a given string to an encrypted string
function encryptString(data) {
  try {
    const cipher = createCipher();
    // Update cipher with data, specifying input encoding (hex) and output encoding (utf8)
    // Final completes encryption and handles padding if needed, then we add to updated data
    return cipher.update(data, "utf8", "hex") + cipher.final("hex");
  } catch (err) {
    console.error(err);
    throw new Error("Encryption error. Please try again later.");
  }
}

// Turn the encrypted string back to plain text
function decryptString(data) {
  try {
    const decipher = createDecipher();
    // Update decipher with data, specifying input encoding (utf8) and output encoding (hex)
    // Final completes decryption and handles padding if needed, then we add to updated data
    return decipher.update(data, "hex", "utf8") + decipher.final("utf8");
  } catch (err) {
    console.error(err);
    throw new Error("Decryption error. Please try again later.");
  }
}

//----------------------------------------------------------------------------
// Hashing and Salting functionality
async function hashString(stringToHash) {
  const saltToAdd = await bcrypt.genSalt(10);
  return await bcrypt.hash(stringToHash, saltToAdd);
}

async function validateHashedPassword(unhashedData, storedHashedData) {
  // Returns true if match, false if not
  return await bcrypt.compare(unhashedData, storedHashedData);
}

//----------------------------------------------------------------------------
// JWT functionality

function generateJWT(payloadObj) {
  return jwt.sign(payloadObj, process.env.JWT_SECRET, { expiresIn: "1d" });
}

async function generateUserJWT(user) {
  // Encrypt payload so that its not plaintext when viewed outside app
  const encryptedUserData = encryptString(
    JSON.stringify({ userID: user.id, email: user.email })
  );
  // ExpiresIn option only works for objects, not strings
  return generateJWT({ data: encryptedUserData });
}

async function getUserData(userJWT) {
  try {
    const userJwtVerified = jwt.verify(userJWT, process.env.JWT_SECRET);
    // Decrypt encrypted payload
    const decryptedJwtPayload = decryptString(userJwtVerified.data);
    // Parse decrypted data into object
    const userData = JSON.parse(decryptedJwtPayload);
    // Fetch instance of user from DB to ensure they still exist
    const userDoc = await User.findById(userData.userID).exec();
    // Throw error and break if user not found
    if (!userDoc) {
      throw new Error("Invalid user credentials");
    }
    return { userData, userDoc };
  } catch (err) {
    throw new Error("Invalid user token");
  }
}

async function verifyUserJWT(userJWT) {
  // Verify JWT is still valid
  try {
    const { userData } = await getUserData(userJWT); // Will throw error if invalid
    return generateJWT({ data: userData });
  } catch (err) {
    throw new Error(err.message);
  }
}

//----------------------------------------------------------------------------
// MongoDB/MongooseJS functionality
async function getAllUsers() {
  // Returns array of raw MongoDB documents
  return await User.find({});
}

async function getSpecificUser(userID) {
  // Returns the row MongoDB document
  return await User.findById(userID);
}

async function createUser(userDetails) {
  // Hash password
  userDetails.hashedPassword = await hashString(userDetails.password);
  // Create new user based on userDetails object
  const newUser = new User({
    email: userDetails.email,
    password: userDetails.hashedPassword,
    username: userDetails.username,
    country: userDetails.country,
    role: userDetails.roleID,
  });
  // Save to DB
  return await newUser.save();
}

async function updateUser(userDetails) {
  // Find user, update it, return updated data
  return await User.findByIdAndUpdate(
    userDetails.userID,
    userDetails.updatedData,
    { new: true } // More compatible alternative to 'returnDocument: "after"'
  ).exec();
}

async function deleteUser(userID) {
  return await User.findByIdAndDelete(userID).exec();
}

//----------------------------------------------------------
// Login functionality

async function validateLogin(email, password) {
  // Find user by email
  const user = await User.findOne({ email: email }).exec();
  if (!user) return { error: "User with this email does not exist" };
  // Validate password (returns true if match, false if not)
  if (!(await validateHashedPassword(password, user.password))) {
    return { error: "Password does not match" };
  }
  return user;
}

// ----------------------------------------------------------
// Exports
export {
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
  decryptString,
};
