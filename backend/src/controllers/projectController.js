const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const projectService = require('../services/projectService');

const createProject = asyncHandler(async (req, res) => {
  const project = await projectService.createProject(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project created successfully',
    data: project,
  });
});

const listProjects = asyncHandler(async (req, res) => {
  const result = await projectService.listProjects(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Projects fetched successfully',
    data: result.items,
    meta: result.meta,
  });
});

const getProjectById = asyncHandler(async (req, res) => {
  const project = await projectService.getProjectById(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project details fetched successfully',
    data: project,
  });
});

const updateProject = asyncHandler(async (req, res) => {
  const project = await projectService.updateProject(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project updated successfully',
    data: project,
  });
});

const archiveProject = asyncHandler(async (req, res) => {
  const project = await projectService.archiveProject(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project archived successfully',
    data: project,
  });
});

const addMember = asyncHandler(async (req, res) => {
  const membership = await projectService.addProjectMember(
    req.params.id,
    req.body.userId,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Project member added successfully',
    data: membership,
  });
});

const removeMember = asyncHandler(async (req, res) => {
  const result = await projectService.removeProjectMember(
    req.params.id,
    req.params.userId,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Project member removed successfully',
    data: result,
  });
});

module.exports = {
  createProject,
  listProjects,
  getProjectById,
  updateProject,
  archiveProject,
  addMember,
  removeMember,
};
