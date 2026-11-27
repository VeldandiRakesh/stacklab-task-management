const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const taskService = require('../services/taskService');

const createTask = asyncHandler(async (req, res) => {
  const task = await taskService.createTask(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Task created successfully',
    data: task,
  });
});

const listTasks = asyncHandler(async (req, res) => {
  const result = await taskService.listTasks(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Tasks fetched successfully',
    data: result.items,
    meta: result.meta,
  });
});

const getTaskById = asyncHandler(async (req, res) => {
  const task = await taskService.getTaskById(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task fetched successfully',
    data: task,
  });
});

const updateTask = asyncHandler(async (req, res) => {
  const task = await taskService.updateTask(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task updated successfully',
    data: task,
  });
});

const updateTaskStatus = asyncHandler(async (req, res) => {
  const task = await taskService.updateTaskStatus(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task status updated successfully',
    data: task,
  });
});

const deleteTask = asyncHandler(async (req, res) => {
  const result = await taskService.deleteTask(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Task deleted successfully',
    data: result,
  });
});

module.exports = {
  createTask,
  listTasks,
  getTaskById,
  updateTask,
  updateTaskStatus,
  deleteTask,
};
