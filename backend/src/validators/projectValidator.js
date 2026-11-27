const { z } = require('zod');

const createProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(150),
  description: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']).default('ACTIVE'),
  startDate: z.string().datetime({ offset: true }).optional().nullable().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable()),
  endDate: z.string().datetime({ offset: true }).optional().nullable().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable()),
  managerId: z.string().uuid('Invalid manager ID').optional(),
  memberIds: z.array(z.string().uuid('Invalid member ID')).optional().default([]),
});

const updateProjectSchema = z.object({
  name: z.string().trim().min(2, 'Project name must be at least 2 characters').max(150).optional(),
  description: z.string().trim().max(2000).optional().nullable(),
  status: z.enum(['PLANNING', 'ACTIVE', 'ON_HOLD', 'COMPLETED']).optional(),
  startDate: z.string().datetime({ offset: true }).optional().nullable().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable()),
  endDate: z.string().datetime({ offset: true }).optional().nullable().or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().nullable()),
  managerId: z.string().uuid('Invalid manager ID').optional(),
  isArchived: z.boolean().optional(),
});

const projectMemberSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
});

module.exports = {
  createProjectSchema,
  updateProjectSchema,
  projectMemberSchema,
};
