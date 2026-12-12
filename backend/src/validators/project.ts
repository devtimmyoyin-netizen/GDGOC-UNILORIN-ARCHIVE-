import { z } from 'zod';

const phone = z
  .string()
  .trim()
  .regex(/^\+?[\d\s\-()]{7,20}$/, 'Enter a valid phone number');

const githubUrl = z
  .string()
  .trim()
  .regex(/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+\/?$/, 'Enter a valid GitHub repository URL');

const liveUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return url.protocol === 'http:' || url.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Enter a valid URL');

export const memberSchema = z.object({
  fullName: z.string().trim().min(1, 'Full name is required').max(100, 'Max 100 characters'),
  email: z.string().trim().email('Enter a valid email address').max(254),
  phone,
  whatsapp: phone,
  role: z.enum(['designer', 'developer', 'team_lead'], { message: 'Choose a role' }),
});

export const projectSchema = z.object({
  name: z.string().trim().min(1, 'Project name is required').max(100, 'Max 100 characters'),
  teamName: z.string().trim().min(1, 'Team name is required').max(100, 'Max 100 characters'),
  programme: z.string().trim().min(1, 'Programme is required').max(100, 'Max 100 characters'),
  year: z.coerce.number().int().min(2000, 'Select a valid year').max(2100, 'Select a valid year'),
  description: z.string().trim().min(1, 'Description is required').max(500, 'Max 500 characters'),
  githubUrl: githubUrl.optional(),
  liveUrl: liveUrl.optional(),
  members: z
    .array(memberSchema)
    .min(1, 'Add at least one team member')
    .max(20, 'Add 20 team members or fewer'),
});