import { Router } from "express";
import {
  listResources,
  getResource,
  createResource,
  updateResource,
  deactivateResource,
} from "../controllers/resourceController.js";
import { protect, authorize } from "../middleware/auth.js";
import optionalAuth from "../middleware/optionalAuth.js";
import validate from "../middleware/validate.js";
import {
  createResourceSchema,
  updateResourceSchema,
  listResourcesQuerySchema,
  idParamSchema,
} from "../validators/resourceValidators.js";

const router = Router();

// Public browsing (admins get extra visibility when a valid token is sent)
router.get(
  "/",
  optionalAuth,
  validate(listResourcesQuerySchema, "query"),
  listResources
);
router.get(
  "/:id",
  optionalAuth,
  validate(idParamSchema, "params"),
  getResource
);

// Admin only
router.post(
  "/",
  protect,
  authorize("admin"),
  validate(createResourceSchema),
  createResource
);
router.patch(
  "/:id",
  protect,
  authorize("admin"),
  validate(idParamSchema, "params"),
  validate(updateResourceSchema),
  updateResource
);
router.delete(
  "/:id",
  protect,
  authorize("admin"),
  validate(idParamSchema, "params"),
  deactivateResource
);

export default router;