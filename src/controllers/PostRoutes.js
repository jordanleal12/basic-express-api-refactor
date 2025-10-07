import { Router } from "express";
import { Post, Role, User } from "../models/index.js";
import { verifyUserJWT, decryptString, getUserData } from "./UserFunctions.js";
import {
  getAllPosts,
  getPostById,
  getPostsByAuthor,
  createPost,
  updatePost,
  deletePost,
} from "./PostFunctions.js";

const router = Router();

// Make sure JWT in headers is valid, and refresh if needed - Middleware
const verifyJwtHeader = async (req, res, next) => {
  try {
    // VerifyUserJWT will throw error on invalid token
    req.headers.jwt = await verifyUserJWT(req.headers.jwt);
    next();
  } catch (err) {
    next(err); // Pass error to Express error handler
  }
};

const verifyJwtRole = async (req, res, next) => {
  try {
    const { userDoc, userData } = await getUserData(req.headers.jwt);
    const userRoleName = await Role.findById(userDoc.role).exec();
    // Attach role to req for backend to use, role never available on front end so
    // can't manipulate jwt to access admin routes
    console.log(`User role is: ${userRoleName.name}`);
    // Initialize req.user if doesn't exist
    req.user = {};
    req.user.userRole = userRoleName.name;
    req.user.userID = userData.id.toString();
    next();
  } catch (err) {
    next(err); // Pass error to Express error handler
  }
};

const rejectBannedUser = (req, res, next) => {
  if (req.user.userRole === "banned") {
    return next(new Error("User is banned and cannot perform this action."));
  }
  next();
};

const onlyAllowAdminOrAuthor = async (req, res, next) => {
  try {
    const post = await Post.findById(req.params.postID).exec();
    if (!post) return next(new Error("Post not found."));
    const postAuthor = post.author;

    if (req.user.userRole == "admin" || postAuthor == req.user.userID)
      return next();
    // Don't need else, next() exits early
    next(new Error("User not authorized."));
  } catch (err) {
    next(err);
  }
};

// Show all posts
router.get("/", async (req, res) => {
  let allPosts = await getAllPosts();
  res.json({ postsCount: allPosts.length, postsArray: allPosts });
});

// Show posts by user
router.get("/author/:authorID", async (req, res) => {
  let postsByAuthor = await getPostsByAuthor(req.params.authorID);
  res.json({ postsCount: postsByAuthor.length, postsArray: postsByAuthor });
});

// Show post by ID
router.get("/:postID", async (req, res) => {
  res.json(await getPostById(req.params.postID));
});

// Create new post
router.post(
  "/",
  verifyJwtHeader,
  verifyJwtRole,
  rejectBannedUser,
  async (req, res) => {
    res.json(await createPost(req.body.postDetails));
  }
);

// Update post by ID
router.put(
  "/:postID",
  verifyJwtHeader,
  verifyJwtRole,
  rejectBannedUser,
  onlyAllowAdminOrAuthor,
  async (req, res) => {
    let postDetails = {
      postID: req.params.postID,
      updatedData: req.body.newPostData,
    };
    res.json(await updatePost(postDetails));
  }
);

// Delete post by ID
router.delete(
  "/:postID",
  verifyJwtHeader,
  verifyJwtRole,
  rejectBannedUser,
  onlyAllowAdminOrAuthor,
  async (req, res) => {
    res.json(await deletePost(req.params.postID));
  }
);

export default router;
