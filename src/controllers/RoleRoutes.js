import { Router } from "express";
// Create instance of express router
const router = Router();

// Import Role functions
import { getUsersWithRole, getAllRoles } from "./RoleFunctions.js";

// Configure routes attached to the router instance

// Show all roles
router.get("/", async (req, res) => {
  res.json({ data: await getAllRoles() });
});

// Show all users with matching role, using route and request params
router.get("/:roleName", async (req, res) => {
  res.json({ data: await getUsersWithRole(req.params.roleName) });
});

export default router;
