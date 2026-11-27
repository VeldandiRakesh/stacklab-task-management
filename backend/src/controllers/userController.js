const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const userService = require('../services/userService');

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'User created successfully',
    data: user,
  });
});

const listUsers = asyncHandler(async (req, res) => {
  const result = await userService.listUsers(req.query);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Users fetched successfully',
    data: result.items,
    meta: result.meta,
  });
});

const getDirectory = asyncHandler(async (req, res) => {
  const result = await userService.listUsers({
    ...req.query,
    isActive: 'true',
    limit: req.query.limit || 100,
  });
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Active user directory fetched',
    data: result.items,
    meta: result.meta,
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User fetched successfully',
    data: user,
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User updated successfully',
    data: user,
  });
});

const deactivateUser = asyncHandler(async (req, res) => {
  const user = await userService.deactivateUser(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User deactivated successfully',
    data: user,
  });
});

module.exports = {
  createUser,
  listUsers,
  getDirectory,
  getUserById,
  updateUser,
  deactivateUser,
};
