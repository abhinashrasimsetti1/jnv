const { z } = require('zod');

const assetOrHttpUrl = z
  .string()
  .trim()
  .refine(
    (val) => !val || /^https?:\/\/.+/i.test(val) || val.startsWith('/assets/'),
    'Must be a valid http(s) URL or /assets/ path'
  );

const noticeCreateSchema = z.object({
  title: z.string().trim().min(3, 'Title must be at least 3 characters').max(200),
  content: z.string().trim().min(5, 'Content must be at least 5 characters').max(3000),
  category: z.enum(['Academic', 'Admissions', 'Exam', 'Events', 'General']).default('General'),
  audience: z.enum(['public', 'students', 'all']).default('all'),
  attachmentUrl: assetOrHttpUrl.optional().or(z.literal('')),
  isPinned: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true)
});

const resultCreateSchema = z.object({
  studentId: z.string().uuid('Valid studentId is required'),
  academicYear: z.string().trim().min(4).max(20),
  examName: z.string().trim().min(2).max(80),
  subject: z.string().trim().min(2).max(80),
  marksObtained: z.coerce.number().min(0),
  maxMarks: z.coerce.number().positive(),
  grade: z.string().trim().min(1).max(10),
  remarks: z.string().trim().max(200).optional(),
  reportPdfUrl: assetOrHttpUrl.optional().or(z.literal(''))
}).refine((d) => d.marksObtained <= d.maxMarks, {
  message: 'Marks obtained cannot exceed maximum marks',
  path: ['marksObtained']
});

const attendanceUpsertSchema = z.object({
  studentId: z.string().uuid('Valid studentId is required'),
  monthLabel: z.string().trim().min(3).max(40),
  totalDays: z.coerce.number().int().positive().max(31),
  presentDays: z.coerce.number().int().min(0).max(31)
}).refine((d) => d.presentDays <= d.totalDays, {
  message: 'Present days cannot exceed total working days',
  path: ['presentDays']
});

const siteStatsSchema = z.object({
  studentsCount: z.coerce.number().int().min(1).max(100000),
  teachersCount: z.coerce.number().int().min(1).max(10000),
  passRate: z.coerce.number().min(0).max(100),
  campusAcres: z.coerce.number().int().min(1).max(10000),
  legacyYears: z.coerce.number().int().min(1).max(200),
  heroBadge: z.string().trim().min(3).max(120)
});

const siteContentSchema = z.object({
  schoolName: z.string().trim().min(2).max(120),
  schoolSub: z.string().trim().min(2).max(140),
  heroTitle: z.string().trim().min(2).max(120),
  heroHighlight: z.string().trim().min(1).max(80),
  heroSubtitle: z.string().trim().min(5).max(300),
  heroBgUrl: assetOrHttpUrl.optional().or(z.literal('')),
  aboutHeading: z.string().trim().min(3).max(140),
  aboutLead1: z.string().trim().min(10).max(1000),
  aboutLead2: z.string().trim().min(10).max(1000),
  aboutHistory: z.string().trim().min(10).max(2000),
  aboutVision: z.string().trim().min(10).max(2000),
  footerDesc: z.string().trim().min(5).max(300),
  footerCredit: z.string().trim().min(2).max(120)
});

const contactInfoSchema = z.object({
  address: z.string().trim().min(5).max(300),
  phone: z.string().trim().min(4).max(60),
  email: z.string().trim().email('Valid contact email is required'),
  officeHours: z.string().trim().min(3).max(120),
  facebookUrl: assetOrHttpUrl.optional().or(z.literal('')),
  twitterUrl: assetOrHttpUrl.optional().or(z.literal('')),
  instagramUrl: assetOrHttpUrl.optional().or(z.literal('')),
  youtubeUrl: assetOrHttpUrl.optional().or(z.literal(''))
});

const galleryCreateSchema = z.object({
  title: z.string().trim().min(2, 'Photo title is required').max(140),
  category: z.enum(['Campus', 'Events', 'Labs', 'Sports', 'Academics']).default('Campus'),
  caption: z.string().trim().max(400).optional().or(z.literal('')),
  imageUrl: assetOrHttpUrl.refine((v) => Boolean(v), 'Valid image URL is required')
});

const resourceCreateSchema = z.object({
  title: z.string().trim().min(2, 'Title is required').max(160),
  classGrade: z.enum(['All Classes', 'Class VI', 'Class VII', 'Class VIII', 'Class IX', 'Class X', 'Class XI', 'Class XII']).default('All Classes'),
  resourceType: z.enum(['Timetable', 'Syllabus', 'Study Material', 'Academic Calendar']),
  subject: z.string().trim().max(80).optional().or(z.literal('')),
  fileUrl: assetOrHttpUrl.refine((v) => Boolean(v), 'Valid file URL is required')
});

const testimonialSchema = z.object({
  name: z.string().trim().min(2).max(100),
  roleLabel: z.string().trim().min(2).max(100),
  quote: z.string().trim().min(10).max(600),
  isPublished: z.boolean().optional().default(true)
});

module.exports = {
  noticeCreateSchema,
  resultCreateSchema,
  attendanceUpsertSchema,
  siteStatsSchema,
  siteContentSchema,
  contactInfoSchema,
  galleryCreateSchema,
  resourceCreateSchema,
  testimonialSchema
};
