export type CourseCategory = '+2' | 'bachelor' | 'master' | 'loksewa';

export type UniversityBoard =
  | 'Tribhuvan University (TU)'
  | 'Pokhara University (PU)'
  | 'National Examinations Board (NEB)'
  | 'Public Service Commission (Loksewa Aayog)'
  | 'Teachers Service Commission (TSC)';

export type ClassMode = 'Online' | 'Offline' | 'Hybrid';

export type InquiryStatus = 'New' | 'Contacted' | 'Follow-up Required' | 'Admission Confirmed' | 'Verified & Enrolled' | 'Closed';

export type CourseType = 'New Course' | 'Old Course';

export interface CourseSubject {
  name: string;
  code?: string;
  description: string;
  semesterOrYear?: string;
  courseType?: 'New Course' | 'Old Course' | 'Both';
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  devanagariTitle?: string;
  courseType?: CourseType;
  syllabusVersion?: string;
  hasOldCourseOption?: boolean;
  newCourseNotes?: string;
  oldCourseNotes?: string;
  shortDescription: string;
  longDescription: string;
  category: CourseCategory;
  board: UniversityBoard;
  duration: string;
  level: string;
  eligibleStudents: string[];
  subjectsOffered: CourseSubject[];
  classModes: ClassMode[];
  schedule: string;
  feeInfo: string;
  featured: boolean;
  published: boolean;
  assignedTeacherIds: string[];
  features: string[];
  metaDescription: string;
}

export interface Teacher {
  id: string;
  name: string;
  devanagariName?: string;
  designation: string;
  qualification: string;
  experience: string;
  specialization: string[];
  assignedCourseSlugs: string[];
  bio: string;
  email?: string;
  phone?: string;
  avatarUrl: string;
  published: boolean;
}

export interface AdmissionInquiry {
  id: string;
  referenceNumber: string;
  fullName: string;
  email: string;
  phone: string;
  address?: string;
  courseSlug: string;
  courseName: string;
  courseType?: CourseType;
  syllabusVersion?: string;
  board?: string;
  academicLevel?: string;
  subjectsOfInterest?: string;
  enrolledSubjects?: string[];
  preferredMode: ClassMode;
  preferredShift: 'Morning' | 'Day' | 'Evening' | 'Flexible';
  message?: string;
  hasPaymentProof?: boolean;
  paymentProofUrl?: string;
  paymentProofName?: string;
  paymentProofSize?: string;
  paymentMethod?: 'eSewa' | 'Khalti' | 'Bank Transfer / ConnectIPS' | 'Cash / Campus Desk' | 'Other';
  paymentAmount?: string;
  transactionReference?: string;
  paymentRemarks?: string;
  paymentVerified?: boolean;
  verifiedBy?: string;
  verifiedAt?: string;
  assignedStudentId?: string;
  batchId?: string;
  batchName?: string;
  status: InquiryStatus;
  adminNotes: {
    date: string;
    text: string;
    by: string;
  }[];
  createdAt: string;
  updatedAt: string;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: 'Unread' | 'Replied' | 'Archived';
  createdAt: string;
}

export interface Notice {
  id: string;
  title: string;
  devanagariTitle?: string;
  category: 'Admission' | 'New Courses' | 'Class Schedules' | 'Exam Prep' | 'Holidays' | 'Academic Events' | 'General';
  content: string;
  publishDate: string;
  expiryDate?: string;
  important: boolean;
  published: boolean;
  attachmentName?: string;
  targetCourses?: string[];
  targetBatchId?: string;
  targetBatchName?: string;
}

export interface StudyMaterial {
  id: string;
  title: string;
  courseSlug: string;
  courseName: string;
  courseType?: CourseType;
  board: string;
  subject: string;
  semesterOrYear: string;
  resourceType:
    | 'PDF Notes'
    | 'Word Document / Notes'
    | 'Image / Handwritten Solutions'
    | 'Lecture Slides'
    | 'Practice Questions'
    | 'Model Question Papers'
    | 'Past Papers'
    | 'Assignments'
    | 'Revision Materials'
    | 'Recorded Videos';
  accessLevel: 'Public' | 'Enrolled Students' | 'Restricted';
  fileSize: string;
  uploadDate: string;
  downloadUrl?: string;
  fileName?: string;
  attachmentName?: string;
  fileType?: string;
  batchId?: string;
  batchName?: string;
  teacherId?: string;
  teacherName?: string;
  description: string;
  published: boolean;
}

export interface GalleryItem {
  id: string;
  title: string;
  category: 'Classes' | 'Teachers' | 'Events' | 'Seminars' | 'Workshops' | 'Student Activities';
  imageUrl: string;
  caption: string;
  date: string;
}

export interface MockExamShiftConfig {
  id: string;
  shiftName: string;
  timeSlot: string;
  reportingTime?: string;
  days?: string;
  mode?: string;
  isActive: boolean;
  notes?: string;
}

export interface SiteSettings {
  instituteName: string;
  instituteDevanagariName: string;
  tagline: string;
  altTagline: string;
  logoUrl?: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  contactNumber: string;
  contactNumberAlt?: string;
  emailAddress: string;
  physicalAddress: string;
  locationArea: string;
  city: string;
  country: string;
  officeHours: string;
  whatsappNumber: string;
  facebookUrl: string;
  instagramUrl: string;
  youtubeUrl: string;
  noticeMarqueeText: string;
  isNoticeMarqueeActive: boolean;
  onlineClassesEnabled: boolean;
  registrationOpen: boolean;
  mockExamShifts?: MockExamShiftConfig[];
}

export interface UserProfile {
  id: string;
  email: string;
  name: string;
  phone?: string;
  role: 'admin' | 'student' | 'teacher';
  isRootAdmin?: boolean;
  permissions?: AdminPermissions;
  studentId?: string;
  enrolledCourseSlugs?: string[];
  enrolledSubjects?: string[];
  batchId?: string;
  batchName?: string;
  batchIds?: string[];
  batchNames?: string[];
}

export interface BatchTeacherAssignment {
  subject: string;
  teacherId?: string;
  teacherName: string;
}

export interface StudentGroupMember {
  id: string;
  studentId?: string;
  rollNumber?: string;
  fullName: string;
  phone: string;
  email?: string;
  referenceNumber?: string;
  enrolledCourseSlug?: string;
  enrolledSubjects?: string[];
  semesterOrYear?: string;
  academicLevel?: string;
  batchId?: string;
  batchName?: string;
  source?: string;
  addedAt: string;
  notes?: string;
}

export interface StudentNoticeBroadcast {
  id: string;
  groupId?: string;
  groupTitle?: string;
  title: string;
  message: string;
  urgency: 'Normal' | 'Urgent' | 'Emergency Alert' | 'Important' | 'Urgent / Exam Alert';
  channels?: ('In-App Notice' | 'WhatsApp' | 'SMS')[];
  sentAt: string;
  sentBy: string;
}

export interface StudentGroup {
  id: string;
  title: string;
  name?: string; // alias for title
  code?: string;
  courseSlug: string;
  courseName: string;
  courseType?: CourseType;
  syllabusVersion?: string;
  academicLevel: string;
  shift: 'Morning' | 'Day' | 'Evening' | 'All Shifts' | 'Flexible' | 'Online';
  batchYear: string;
  batchNumber?: string; // Custom batch number defined by admin (e.g. "31st Batch", "5th Batch", "31")
  academicYearOrBatch?: string; // alias for batchYear
  teacherId?: string; // Lead / default batch teacher
  teacherName?: string;
  subjectTeachers?: BatchTeacherAssignment[]; // Subject-specific teachers for this batch
  description?: string;
  whatsappGroupUrl?: string;
  whatsappGroupLink?: string; // alias for whatsappGroupUrl
  telegramGroupUrl?: string;
  coordinatorName: string;
  coordinatorPhone: string;
  members: StudentGroupMember[];
  broadcasts: StudentNoticeBroadcast[];
  createdAt: string;
  updatedAt: string;
}

export interface MockTest {
  id: string;
  title: string;
  courseSlug: string;
  courseName: string;
  courseType: CourseType;
  semesterOrYear?: string;
  subject: string;
  subjectCode?: string;
  batchId?: string;
  batchName?: string;
  examDate?: string;
  startTime?: string;
  durationMinutes: number;
  fullMarks: number;
  passMarks: number;
  instructions: string[] | string;
  questionPaperUrl?: string;
  questionPaperName?: string;
  questionFileName?: string;
  questionPaperSize?: string;
  questionFileType?: string;
  questionText?: string;
  modelAnswerUrl?: string;
  status?: 'Upcoming' | 'Live / In-Progress' | 'Evaluation Closed' | 'Archived';
  published: boolean;

  // Real-time Administrator Exam Timer Controls:
  scheduledStartTime?: string;      // ISO string or YYYY-MM-DDTHH:mm for scheduled start
  liveExamStartedAt?: string;       // ISO string when admin starts exam writing timer
  uploadGraceMinutes?: number;      // Extra minutes allocated specifically for students to scan & upload answer sheets
  extendedMinutes?: number;         // Cumulative extension minutes granted by admin (+10, +15, +30)
  extensionReason?: string;         // e.g. "Admin extended upload time by 15 mins for all candidates"
  concludedAt?: string;             // ISO string when exam was officially ended by admin
  timerStatus?: 'scheduled' | 'live' | 'upload_grace' | 'concluded' | 'idle';

  createdAt?: string;
  updatedAt?: string;
}

export interface MockTestSubmission {
  id: string;
  mockTestId: string;
  testId?: string;
  mockTestTitle?: string;
  testTitle?: string;
  courseSlug: string;
  courseType?: CourseType;
  subject?: string;
  batchId?: string;
  batchName?: string;
  studentId: string;
  studentName: string;
  studentEmail?: string;
  studentPhone?: string;
  rollNumber?: string;
  submittedAt: string;
  timeTakenSeconds: number;
  isLateSubmission: boolean;
  answerFileUrl?: string;
  answerFileName?: string;
  answerFileSize?: string;
  typedAnswers?: string;
  marksObtained?: number;
  evaluationStatus: 'Submitted' | 'Under Review' | 'Evaluated';
  evaluatedBy?: string;
  evaluatedAt?: string;
  feedbackRemarks?: string;
  evaluatedPaperUrl?: string;
  evaluatedPaperName?: string;
}

export interface MockTestRegistration {
  id: string;
  referenceNumber: string;
  fullName: string;
  email: string;
  phone: string;
  courseSlug: string;
  courseName: string;
  courseType?: CourseType;
  semesterOrYear?: string;
  enrolledSubjects: string[];
  preferredMode?: string;
  shift?: string;
  batchId?: string;
  batchName?: string;
  studentRollNo?: string;
  notes?: string;
  status: 'Registered' | 'Confirmed' | 'Attended' | 'Completed' | 'Cancelled';
  createdAt: string;
  updatedAt?: string;
}

export type AdminPermissionKey =
  | 'manageInquiries'
  | 'manageRegisteredStudents'
  | 'manageBatches'
  | 'manageMaterials'
  | 'manageMockTests'
  | 'manageNotices'
  | 'manageCourses'
  | 'manageTeachers'
  | 'manageSettings'
  | 'manageDatabase'
  | 'manageAdmins'
  | 'canCreateAndEdit'
  | 'canDelete'
  | 'canExportData';

export type AdminPermissions = Record<AdminPermissionKey, boolean>;

export interface AdminAccount {
  id: string;
  name: string;
  username: string;
  email: string;
  phone?: string;
  designation?: string;
  role: 'admin';
  active: boolean;
  permissions?: Partial<AdminPermissions>;
  passwordSalt: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  createdBy?: string;
}

