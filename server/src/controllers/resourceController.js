import Resource from "../models/Resource.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const listResources = asyncHandler(async (req, res) => {
  const {
    search,
    category,
    location,
    minCapacity,
    isActive,
    page,
    limit,
  } = req.validated.query;

  const filter = {};

  // Non-admins only ever see active resources
  if (req.user?.role === "admin") {
    if (isActive !== undefined) filter.isActive = isActive;
  } else {
    filter.isActive = true;
  }

  if (category) filter.category = category;
  if (minCapacity) filter.capacity = { $gte: minCapacity };
  if (location) filter.location = new RegExp(escapeRegex(location), "i");

  if (search) {
    const pattern = new RegExp(escapeRegex(search), "i");
    filter.$or = [
      { name: pattern },
      { description: pattern },
      { location: pattern },
    ];
  }

  const [resources, total] = await Promise.all([
    Resource.find(filter)
      .sort({ name: 1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Resource.countDocuments(filter),
  ]);

  res.json({
    success: true,
    resources,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit) || 1,
    },
  });
});

export const getResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.validated.params.id);

  if (!resource || (!resource.isActive && req.user?.role !== "admin")) {
    throw new AppError("Resource not found", 404);
  }

  res.json({ success: true, resource });
});

export const createResource = asyncHandler(async (req, res) => {
  const resource = await Resource.create({
    ...req.body,
    createdBy: req.user._id,
  });

  res.status(201).json({ success: true, resource });
});

export const updateResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.validated.params.id);
  if (!resource) {
    throw new AppError("Resource not found", 404);
  }

  resource.set(req.body);
  await resource.save(); // runs schema validators on modified paths

  res.json({ success: true, resource });
});

export const deactivateResource = asyncHandler(async (req, res) => {
  const resource = await Resource.findById(req.validated.params.id);
  if (!resource) {
    throw new AppError("Resource not found", 404);
  }

  resource.isActive = false;
  await resource.save();

  res.json({
    success: true,
    message: "Resource deactivated",
    resource,
  });
});