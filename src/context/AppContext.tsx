import React, { createContext, useContext, useState, useEffect } from 'react';
import {
  Course,
  Teacher,
  Notice,
  StudyMaterial,
  GalleryItem,
  SiteSettings,
  AdmissionInquiry,
  ContactMessage,
  UserProfile,
  InquiryStatus,
  StudentGroup,
  StudentGroupMember,
  StudentNoticeBroadcast,
  MockTest,
  MockTestSubmission,
  MockTestRegistration,
  AdminAccount,
  AdminPermissionKey,
  AdminPermissions,
} from '../types';
import {
  FULL_ADMIN_PERMISSIONS,
  DEFAULT_NEW_ADMIN_PERMISSIONS,
  resolveAdminAccountPermissions,
  resolveUserAdminPermissions,
} from '../utils/adminPermissions';
import {
  INITIAL_SETTINGS,
  INITIAL_COURSES,
  INITIAL_TEACHERS,
  INITIAL_NOTICES,
  INITIAL_GALLERY,
  INITIAL_INQUIRIES,
  INITIAL_STUDENT_GROUPS,
  INITIAL_MOCK_TESTS,
  INITIAL_MOCK_TEST_SUBMISSIONS,
  INITIAL_MOCK_TEST_REGISTRATIONS,
} from '../data/initialData';
import { checkSupabaseConnection, SupabaseConnectionStatus } from '../lib/supabase';
import {
  putStoredFile,
  getStoredFile,
  deleteStoredFile,
  getTransientBlob,
  createTransientBlobUrl,
  isVideoMaterial,
  isCloudPlayableUrl,
  isUsableMaterialUrl,
  CHUNKED_PREFIX,
  DBCHUNKS_PREFIX,
  IDB_MARKER,
} from '../utils/fileStorage';
import { normalizeMobileNumber, mobileMatches } from '../utils/phone';
import { hashPassword, verifyPassword } from '../utils/authCrypto';
import {
  saveInquiryToSupabase,
  saveMockSubmissionToSupabase,
  saveMockRegistrationToSupabase,
  deleteMockRegistrationFromSupabase,
  fetchMockRegistrationsFromSupabase,
  saveContactMessageToSupabase,
  saveStudentGroupToSupabase,
  fetchStudentGroupsFromSupabase,
  saveSettingsToSupabase,
  syncAllDataToSupabase,
  fetchInquiriesFromSupabase,
  fetchInquiriesFromSupabaseWithMeta,
  fetchSubmissionsFromSupabase,
  deleteInquiryFromSupabase,
  deleteMultipleInquiriesFromSupabase,
  clearAllInquiriesFromSupabase,
  deleteMockSubmissionFromSupabase,
  clearAllMockSubmissionsFromSupabase,
  clearAllMockRegistrationsFromSupabase,
  deleteStudentGroupFromSupabase,
  clearAllStudentGroupsFromSupabase,
  deleteMockTestFromSupabase,
  clearAllMockTestsFromSupabase,
  deleteNoticeFromSupabase,
  clearAllNoticesFromSupabase,
  saveStudyMaterialToSupabase,
  uploadMaterialFileToSupabaseStorage,
  resolveChunkedMaterialDetailed,
  deleteStudyMaterialFromSupabase,
  clearAllStudyMaterialsFromSupabase,
  fetchStudyMaterialsFromSupabase,
  isLegacySeededMaterialId,
  saveAdminAccountsToSupabase,
  fetchAdminAccountsFromSupabase,
} from '../services/supabaseService';

export interface MaterialResolutionResult {
  url?: string;
  errorReason?: 'no_cloud_source' | 'chunk_fetch_failed';
  errorDetail?: string;
  updatedMaterial?: StudyMaterial;
}

interface AppContextType {
  settings: SiteSettings;
  updateSettings: (newSettings: Partial<SiteSettings>) => void;
  resetSettings: () => void;
  
  courses: Course[];
  addCourse: (course: Omit<Course, 'id'>) => void;
  updateCourse: (id: string, updates: Partial<Course>) => void;
  togglePublishCourse: (id: string) => void;
  deleteCourse: (id: string) => void;
  clearAllCourses: () => void;
  restoreDefaultCourses: () => number;

  teachers: Teacher[];
  addTeacher: (teacher: Omit<Teacher, 'id'>) => void;
  updateTeacher: (id: string, updates: Partial<Teacher>) => void;
  deleteTeacher: (id: string) => void;
  clearAllTeachers: () => void;

  notices: Notice[];
  addNotice: (notice: Omit<Notice, 'id'>) => void;
  updateNotice: (id: string, updates: Partial<Notice>) => void;
  deleteNotice: (id: string) => void;
  clearAllNotices: () => void;

  studyMaterials: StudyMaterial[];
  addStudyMaterial: (mat: Omit<StudyMaterial, 'id'>) => void;
  updateStudyMaterial: (id: string, updates: Partial<StudyMaterial>) => void;
  deleteStudyMaterial: (id: string) => void;
  clearAllStudyMaterials: () => void;
  resolveMaterialUrl: (mat: StudyMaterial) => Promise<string | undefined>;
  resolveMaterialUrlDetailed: (
    mat: StudyMaterial,
    onProgress?: (percent: number) => void
  ) => Promise<MaterialResolutionResult>;
  refreshStudyMaterialsFromCloud: () => Promise<StudyMaterial[]>;

  gallery: GalleryItem[];
  addGalleryItem: (item: Omit<GalleryItem, 'id'>) => void;
  deleteGalleryItem: (id: string) => void;

  inquiries: AdmissionInquiry[];
  submitAdmissionInquiry: (inquiryData: Omit<AdmissionInquiry, 'id' | 'referenceNumber' | 'status' | 'adminNotes' | 'createdAt' | 'updatedAt'>) => Promise<string>;
  updateInquiryStatus: (id: string, status: InquiryStatus, note?: string) => void;
  verifyAndEnrollApplicant: (inquiryId: string, customStudentId?: string, note?: string, batchId?: string) => void;
  attachPaymentProofToInquiry: (
    referenceOrPhone: string,
    paymentData: {
      paymentProofUrl: string;
      paymentProofName: string;
      paymentProofSize: string;
      paymentMethod: 'eSewa' | 'Khalti' | 'Bank Transfer / ConnectIPS' | 'Cash / Campus Desk' | 'Other';
      paymentAmount: string;
      transactionReference: string;
      paymentRemarks?: string;
    }
  ) => { success: boolean; message: string; inquiry?: AdmissionInquiry };
  addInquiryNote: (id: string, noteText: string) => void;
  assignInquiryBatch: (inquiryId: string, batchId: string, options?: { replaceOtherCourseBatches?: boolean }) => void;
  deleteInquiry: (id: string) => Promise<void>;
  deleteMultipleInquiries: (ids: string[]) => Promise<void>;
  clearAllInquiries: () => Promise<void>;
  refreshInquiries: () => Promise<{ count: number; added: number; error?: string }>;
  resolveInquiryProofUrl: (inq: AdmissionInquiry) => Promise<string | undefined>;
  exportInquiriesCSV: () => void;

  contactMessages: ContactMessage[];
  submitContactMessage: (msg: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => Promise<void>;

  studentGroups: StudentGroup[];
  addStudentGroup: (group: Partial<StudentGroup>) => StudentGroup;
  updateStudentGroup: (id: string, updates: Partial<StudentGroup>) => void;
  deleteStudentGroup: (id: string) => void;
  clearAllStudentGroups: () => void;
  addMemberToGroup: (groupId: string, member: Omit<StudentGroupMember, 'id' | 'addedAt'>) => void;
  bulkAddMembersToGroup: (
    groupId: string,
    data: string | Array<Omit<StudentGroupMember, 'id' | 'addedAt'>>
  ) => number;
  importVerifiedInquiriesToGroup: (groupId: string, inquiryIds?: string[]) => number;
  removeMemberFromGroup: (groupId: string, memberId: string) => void;
  moveMemberToBatch: (fromGroupId: string, memberId: string, toGroupId: string) => void;
  sendGroupBroadcast: (
    groupId: string,
    broadcast: {
      title: string;
      message: string;
      urgency?: 'Normal' | 'Urgent' | 'Emergency Alert' | 'Important' | 'Urgent / Exam Alert';
      channels?: ('In-App Notice' | 'WhatsApp' | 'SMS')[];
      sentBy?: string;
      groupId?: string;
      groupTitle?: string;
    }
  ) => void;
  deleteGroupBroadcast: (groupId: string, broadcastId: string) => void;

  // Mock Tests & Timed Examinations
  mockTests: MockTest[];
  addMockTest: (testData: Partial<MockTest>) => MockTest;
  updateMockTest: (id: string, updates: Partial<MockTest>) => void;
  deleteMockTest: (id: string) => void;
  clearAllMockTests: () => void;
  togglePublishMockTest: (id: string) => void;
  startMockExamTimer: (id: string, options?: { scheduledStartTime?: string; durationMinutes?: number; uploadGraceMinutes?: number }) => void;
  extendMockExamTimer: (id: string, extraMinutes: number, reason?: string) => void;
  concludeMockExamTimer: (id: string) => void;
  resetMockExamTimer: (id: string) => void;

  // Student Submissions & Examiner Feedback
  mockTestSubmissions: MockTestSubmission[];
  deleteMockTestSubmission: (id: string) => void;
  clearAllMockTestSubmissions: () => void;
  submitMockTestAnswer: (submission: Omit<MockTestSubmission, 'id' | 'submittedAt'>) => { success: boolean; submissionId: string; message: string };
  gradeMockTestSubmission: (
    submissionId: string,
    gradeData: {
      marksObtained: number;
      evaluationStatus: 'Submitted' | 'Under Review' | 'Evaluated';
      feedbackRemarks?: string;
      evaluatedBy?: string;
      evaluatedPaperUrl?: string;
      evaluatedPaperName?: string;
    }
  ) => void;
  uploadMockTestResult: (resultData: {
    mockTestId: string;
    studentId: string;
    studentName: string;
    rollNumber?: string;
    studentEmail?: string;
    studentPhone?: string;
    marksObtained: number;
    feedbackRemarks: string;
    evaluatedBy: string;
    answerFileName?: string;
    isLateSubmission?: boolean;
    evaluatedPaperUrl?: string;
    evaluatedPaperName?: string;
  }) => { success: boolean; message: string };

  // Mock Test Registrations (For students interested only in mock tests)
  mockTestRegistrations: MockTestRegistration[];
  registerForMockTest: (data: Omit<MockTestRegistration, 'id' | 'referenceNumber' | 'status' | 'createdAt'>) => MockTestRegistration;
  updateMockTestRegistrationStatus: (id: string, status: MockTestRegistration['status']) => void;
  assignMockRegistrationBatch: (regId: string, batchId: string) => void;
  deleteMockTestRegistration: (id: string) => void;
  clearAllMockTestRegistrations: () => void;
  refreshMockRegistrations: () => Promise<void>;

  currentUser: UserProfile | null;
  adminAccounts: AdminAccount[];
  hasAdminPermission: (permission: AdminPermissionKey) => boolean;
  isAdminAccountIdentifier: (identifier: string) => boolean;
  loginAsAdmin: (password?: string, identifier?: string) => Promise<boolean>;
  addAdminAccount: (data: {
    name: string;
    username: string;
    email: string;
    phone?: string;
    designation?: string;
    password: string;
    active?: boolean;
    permissions?: Partial<AdminPermissions>;
  }) => Promise<{ success: boolean; error?: string; account?: AdminAccount }>;
  updateAdminAccount: (
    id: string,
    updates: {
      name?: string;
      username?: string;
      email?: string;
      phone?: string;
      designation?: string;
      active?: boolean;
      newPassword?: string;
      permissions?: Partial<AdminPermissions>;
    }
  ) => Promise<{ success: boolean; error?: string }>;
  deleteAdminAccount: (id: string) => Promise<{ success: boolean; error?: string }>;
  refreshAdminAccounts: () => Promise<{ count: number; error?: string }>;
  loginAsStudent: (
    studentId: string,
    email: string,
    courseSlugs?: string[],
    studentName?: string,
    enrolledSubjects?: string[]
  ) => boolean;
  updateStudentEnrollment: (courseSlugs: string[]) => void;
  updateStudentEnrolledSubjects: (subjects: string[]) => void;
  isStudentEnrolledInCourse: (courseSlug: string) => boolean;
  isStudentEnrolledInSubject: (courseSlug: string, subjectName: string) => boolean;
  getStudentLiveBatches: () => StudentGroup[];
  getStudentLiveBatchIds: () => string[];
  isStudentAllowedMaterial: (material: StudyMaterial) => boolean;
  isStudentAllowedMockTest: (test: MockTest) => boolean;
  isStudentBatchRestricted: (material: StudyMaterial) => boolean;
  subjectsMatch: (a: string, b: string) => boolean;
  logout: () => void;

  language: 'en' | 'ne';
  toggleLanguage: () => void;

  // Supabase Database Connection & Storage
  supabaseStatus: SupabaseConnectionStatus | null;
  checkSupabaseStatus: () => Promise<SupabaseConnectionStatus>;
  syncAllToSupabase: () => Promise<{ success: boolean; syncedCounts: Record<string, number>; errors: string[] }>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const STORAGE_KEYS = {
  SETTINGS: 'sss_site_settings',
  COURSES: 'sss_courses',
  TEACHERS: 'sss_teachers',
  NOTICES: 'sss_notices',
  MATERIALS: 'sss_materials',
  GALLERY: 'sss_gallery',
  INQUIRIES: 'sss_inquiries',
  CONTACT: 'sss_contact_messages',
  AUTH: 'sss_auth_user',
  LANG: 'sss_lang',
  GROUPS: 'sss_student_groups',
  MOCK_TESTS: 'sss_mock_tests',
  MOCK_SUBMISSIONS: 'sss_mock_submissions',
  MOCK_REGISTRATIONS: 'sss_mock_registrations',
  DELETED_RECORDS: 'sss_deleted_records',
  ADMINS: 'sss_admin_accounts',
};

type DeletedRecordCategory =
  | 'inquiries'
  | 'mockSubmissions'
  | 'mockRegistrations'
  | 'studyMaterials'
  | 'studentGroups'
  | 'mockTests'
  | 'notices'
  | 'teachers'
  | 'courses'
  | 'admins';

function readDeletedRecordsMap(): Partial<Record<DeletedRecordCategory, string[]>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.DELETED_RECORDS);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function getDeletedIdsSet(category: DeletedRecordCategory): Set<string> {
  const map = readDeletedRecordsMap();
  return new Set(Array.isArray(map[category]) ? map[category] : []);
}

function recordDeletedIds(category: DeletedRecordCategory, ids: string[]): void {
  if (!ids.length) return;
  try {
    const map = readDeletedRecordsMap();
    const existing = new Set(Array.isArray(map[category]) ? map[category] : []);
    ids.forEach((id) => {
      if (id) existing.add(id);
    });
    map[category] = Array.from(existing);
    localStorage.setItem(STORAGE_KEYS.DELETED_RECORDS, JSON.stringify(map));
  } catch (err) {
    console.warn('Error persisting deleted record tombstones:', err);
  }
}

function clearDeletedCategory(category: DeletedRecordCategory): void {
  try {
    const map = readDeletedRecordsMap();
    if (map[category]) {
      delete map[category];
      localStorage.setItem(STORAGE_KEYS.DELETED_RECORDS, JSON.stringify(map));
    }
  } catch (err) {
    console.warn('Error clearing deleted record category:', err);
  }
}

const COURSES_RESTORE_KEY = 'sss_courses_restored_all_v4';
const OLD_COURSE_REMOVAL_KEY = 'sss_old_course_removed_v1';
const OBSOLETE_COURSE_SLUGS = new Set([
  'bba-bbm-tu',
  '3-year-bbs-tu',
  'mbs-tu-old',
  'plus-two-old',
  'bbs-tu-old',
]);

function isObsoleteOldCourse(c: Course): boolean {
  return OBSOLETE_COURSE_SLUGS.has(c.slug) || c.courseType === 'Old Course';
}

function mergeCoursesWithDefaults(existingCourses: Course[], forcePublishRestored = false): Course[] {
  const cleaned = existingCourses.filter((c) => !isObsoleteOldCourse(c));
  const initialOrder = INITIAL_COURSES.map((ic) => ic.slug);

  const syncedExisting = cleaned.map((c) => {
    const initial = INITIAL_COURSES.find((ic) => ic.slug === c.slug || ic.id === c.id);
    if (initial) {
      return {
        ...c,
        id: initial.id,
        slug: initial.slug,
        title: initial.title,
        devanagariTitle: initial.devanagariTitle,
        duration: initial.duration,
        level: initial.level,
        shortDescription: initial.shortDescription,
        longDescription: initial.longDescription,
        metaDescription: initial.metaDescription,
        subjectsOffered: initial.subjectsOffered,
        eligibleStudents: initial.eligibleStudents,
        schedule: initial.schedule,
        assignedTeacherIds: initial.assignedTeacherIds,
        courseType: initial.courseType || 'New Course',
        syllabusVersion: initial.syllabusVersion || c.syllabusVersion,
        hasOldCourseOption: initial.hasOldCourseOption ?? false,
        newCourseNotes: initial.newCourseNotes || c.newCourseNotes,
        oldCourseNotes: undefined,
        published: forcePublishRestored ? true : c.published,
      };
    }
    return c;
  });

  const existingSlugs = new Set(syncedExisting.map((c) => c.slug));
  const existingIds = new Set(syncedExisting.map((c) => c.id));
  const missingDefaults = INITIAL_COURSES.filter(
    (ic) => !existingSlugs.has(ic.slug) && !existingIds.has(ic.id)
  ).map((ic) => ({ ...ic, published: true }));

  const combined = [...syncedExisting, ...missingDefaults];
  return combined.sort((a, b) => {
    const idxA = initialOrder.indexOf(a.slug);
    const idxB = initialOrder.indexOf(b.slug);
    return (idxA !== -1 ? idxA : 999) - (idxB !== -1 ? idxB : 999);
  });
}

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Settings
  const [settings, setSettings] = useState<SiteSettings>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!saved) return INITIAL_SETTINGS;
    const parsed = JSON.parse(saved);
    // Guarantee correct contact number, slogan, office hours and updated notice & social links
    parsed.instituteName = INITIAL_SETTINGS.instituteName;
    parsed.tagline = INITIAL_SETTINGS.tagline;
    parsed.altTagline = INITIAL_SETTINGS.altTagline;
    parsed.officeHours = INITIAL_SETTINGS.officeHours;
    parsed.contactNumber = '+977 9767648342';
    parsed.contactNumberAlt = '+977 9767648342';
    parsed.whatsappNumber = '+9779767648342';
    parsed.facebookUrl = INITIAL_SETTINGS.facebookUrl;
    parsed.youtubeUrl = INITIAL_SETTINGS.youtubeUrl;
    parsed.noticeMarqueeText = INITIAL_SETTINGS.noticeMarqueeText;
    parsed.physicalAddress = INITIAL_SETTINGS.physicalAddress;
    if (!parsed.mockExamShifts || !Array.isArray(parsed.mockExamShifts) || parsed.mockExamShifts.length === 0) {
      parsed.mockExamShifts = INITIAL_SETTINGS.mockExamShifts;
    }
    return { ...INITIAL_SETTINGS, ...parsed };
  });

  // Courses
  const [courses, setCourses] = useState<Course[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.COURSES);
    const needsRestoreAll = localStorage.getItem(COURSES_RESTORE_KEY) !== 'true';
    if (saved === null) {
      if (needsRestoreAll) {
        clearDeletedCategory('courses');
        localStorage.setItem(COURSES_RESTORE_KEY, 'true');
      }
      return INITIAL_COURSES;
    }
    try {
      let parsed: Course[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) {
        clearDeletedCategory('courses');
        localStorage.setItem(COURSES_RESTORE_KEY, 'true');
        return INITIAL_COURSES;
      }

      if (needsRestoreAll) {
        clearDeletedCategory('courses');
        const restored = mergeCoursesWithDefaults(parsed, true);
        try {
          localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(restored));
          localStorage.setItem(COURSES_RESTORE_KEY, 'true');
        } catch {}
        return restored;
      }

      // Remove obsolete Old Course slugs without resurrecting intentionally deleted courses
      parsed = parsed.filter((c) => !isObsoleteOldCourse(c));
      const initialOrder = INITIAL_COURSES.map((ic) => ic.slug);
      const updated = parsed.map((c) => {
        const initial = INITIAL_COURSES.find((ic) => ic.slug === c.slug);
        if (initial) {
          return {
            ...c,
            title: initial.title,
            devanagariTitle: initial.devanagariTitle,
            duration: initial.duration,
            level: initial.level,
            shortDescription: initial.shortDescription,
            longDescription: initial.longDescription,
            metaDescription: initial.metaDescription,
            subjectsOffered: initial.subjectsOffered,
            eligibleStudents: initial.eligibleStudents,
            schedule: initial.schedule,
            assignedTeacherIds: initial.assignedTeacherIds,
            courseType: initial.courseType || 'New Course',
            syllabusVersion: initial.syllabusVersion || c.syllabusVersion,
            hasOldCourseOption: initial.hasOldCourseOption ?? false,
            newCourseNotes: initial.newCourseNotes || c.newCourseNotes,
            oldCourseNotes: undefined,
          };
        }
        return c;
      });

      return updated.sort((a, b) => {
        const idxA = initialOrder.indexOf(a.slug);
        const idxB = initialOrder.indexOf(b.slug);
        return (idxA !== -1 ? idxA : 999) - (idxB !== -1 ? idxB : 999);
      });
    } catch {
      return INITIAL_COURSES;
    }
  });

  // Teachers
  const [teachers, setTeachers] = useState<Teacher[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.TEACHERS);
      if (saved === null) return INITIAL_TEACHERS;
      let parsed: Teacher[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_TEACHERS;
      // Filter out old placeholder/sample teachers without resurrecting deleted teachers
      parsed = parsed.filter((t) => t.id !== 'teacher-3' && t.id !== 'teacher-4' && t.id !== 'teacher-5');
      return parsed.map((t) => {
        let updated = { ...t };
        if (updated.assignedCourseSlugs?.includes('bba-bbm-tu')) {
          const migrated = updated.assignedCourseSlugs.filter((s) => s !== 'bba-bbm-tu');
          if (!migrated.includes('bba-tu')) migrated.push('bba-tu');
          if (!migrated.includes('bbm-tu')) migrated.push('bbm-tu');
          updated.assignedCourseSlugs = migrated;
        }
        const initial = INITIAL_TEACHERS.find((it) => it.id === updated.id);
        if (initial) {
          if (
            updated.id === 'teacher-1' &&
            (updated.name === 'Biswonath Karn' || updated.name === 'Bishwonath Karn' || updated.name === 'Bishwonath karn')
          ) {
            updated.name = initial.name;
          }
          if (updated.id === 'teacher-1' && updated.avatarUrl === '/biswonath_karn.jpg') {
            updated.avatarUrl = initial.avatarUrl;
          }
          if (updated.id === 'teacher-2' && updated.avatarUrl === '/ganesh_das.jpg') {
            updated.avatarUrl = initial.avatarUrl;
          }
          if (updated.id === 'teacher-6') {
            if (updated.name === 'Anish Karn') {
              updated.name = initial.name;
            }
            if (updated.qualification === 'Engineering') {
              updated.qualification = initial.qualification;
            }
            if (updated.experience === 'Experienced Faculty in Mathematics & Statistical Analysis') {
              updated.experience = initial.experience;
            }
            if (
              updated.avatarUrl ===
              'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
            ) {
              updated.avatarUrl = initial.avatarUrl;
            }
          }
          if (updated.id === 'teacher-7') {
            if (
              updated.avatarUrl ===
              'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=400&q=80'
            ) {
              updated.avatarUrl = initial.avatarUrl;
            }
            if (updated.experience === 'Experienced Faculty in Economics & Business Law') {
              updated.experience = initial.experience;
            }
          }
          // Keep all admin-saved changes (including uploaded avatarUrl, qualification, experience, etc.)
          return {
            ...initial,
            ...updated,
            avatarUrl: updated.avatarUrl || initial.avatarUrl,
            specialization:
              updated.specialization && updated.specialization.length > 0
                ? updated.specialization
                : initial.specialization,
            assignedCourseSlugs:
              updated.assignedCourseSlugs && updated.assignedCourseSlugs.length > 0
                ? updated.assignedCourseSlugs
                : initial.assignedCourseSlugs,
          };
        }
        return updated;
      });
    } catch {
      return INITIAL_TEACHERS;
    }
  });

  // Notices
  const [notices, setNotices] = useState<Notice[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.NOTICES);
    if (saved === null) return INITIAL_NOTICES;
    try {
      const parsed: Notice[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_NOTICES;
      return parsed.map((n) => {
        if (n.targetCourses?.includes('bba-bbm-tu')) {
          n.targetCourses = n.targetCourses.filter((s) => s !== 'bba-bbm-tu');
          if (!n.targetCourses.includes('bba-tu')) n.targetCourses.push('bba-tu');
          if (!n.targetCourses.includes('bbm-tu')) n.targetCourses.push('bbm-tu');
        }
        return n;
      });
    } catch {
      return INITIAL_NOTICES;
    }
  });

  // Study Materials (Only admin-uploaded resources; zero pre-seeded samples)
  const [studyMaterials, setStudyMaterials] = useState<StudyMaterial[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.MATERIALS);
      if (saved === null) return [];
      const parsed: StudyMaterial[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      const deletedSet = getDeletedIdsSet('studyMaterials');
      return parsed.filter((m) => m && !isLegacySeededMaterialId(m.id) && !deletedSet.has(m.id));
    } catch {
      return [];
    }
  });

  // Gallery
  const [gallery, setGallery] = useState<GalleryItem[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.GALLERY);
    if (saved === null) return INITIAL_GALLERY;
    try {
      const parsed = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : INITIAL_GALLERY;
    } catch {
      return INITIAL_GALLERY;
    }
  });

  // Admission Inquiries
  const [inquiries, setInquiries] = useState<AdmissionInquiry[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.INQUIRIES);
    if (saved === null) return INITIAL_INQUIRIES;
    try {
      const parsed: AdmissionInquiry[] = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : INITIAL_INQUIRIES;
    } catch {
      return INITIAL_INQUIRIES;
    }
  });

  // Contact Messages
  const [contactMessages, setContactMessages] = useState<ContactMessage[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.CONTACT);
    return saved ? JSON.parse(saved) : [];
  });

  // Student Communication Groups
  const [studentGroups, setStudentGroups] = useState<StudentGroup[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.GROUPS);
    if (saved === null) return INITIAL_STUDENT_GROUPS;
    try {
      const parsed: StudentGroup[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_STUDENT_GROUPS;
      return parsed.filter((g) => !OBSOLETE_COURSE_SLUGS.has(g.courseSlug) && g.courseType !== 'Old Course');
    } catch {
      return INITIAL_STUDENT_GROUPS;
    }
  });

  // Mock Tests State
  const [mockTests, setMockTests] = useState<MockTest[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MOCK_TESTS);
    if (saved === null) return INITIAL_MOCK_TESTS;
    try {
      const parsed: MockTest[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return INITIAL_MOCK_TESTS;
      const filtered = parsed.filter((t) => !OBSOLETE_COURSE_SLUGS.has(t.courseSlug) && t.courseType !== 'Old Course');
      if (localStorage.getItem(OLD_COURSE_REMOVAL_KEY) !== 'true') {
        try {
          localStorage.setItem(OLD_COURSE_REMOVAL_KEY, 'true');
        } catch {}
      }
      return filtered;
    } catch {
      return INITIAL_MOCK_TESTS;
    }
  });

  // Mock Test Submissions State
  const [mockTestSubmissions, setMockTestSubmissions] = useState<MockTestSubmission[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MOCK_SUBMISSIONS);
    if (saved === null) return INITIAL_MOCK_TEST_SUBMISSIONS;
    try {
      const parsed: MockTestSubmission[] = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : INITIAL_MOCK_TEST_SUBMISSIONS;
    } catch {
      return INITIAL_MOCK_TEST_SUBMISSIONS;
    }
  });

  // Mock Test Registrations (Students interested only in mock tests)
  const [mockTestRegistrations, setMockTestRegistrations] = useState<MockTestRegistration[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.MOCK_REGISTRATIONS);
    if (saved === null) return INITIAL_MOCK_TEST_REGISTRATIONS;
    try {
      const parsed: MockTestRegistration[] = JSON.parse(saved);
      return Array.isArray(parsed) ? parsed : INITIAL_MOCK_TEST_REGISTRATIONS;
    } catch {
      return INITIAL_MOCK_TEST_REGISTRATIONS;
    }
  });

  // Multi-Admin Accounts State
  const [adminAccounts, setAdminAccounts] = useState<AdminAccount[]>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.ADMINS);
    if (!saved) return [];
    try {
      const parsed: AdminAccount[] = JSON.parse(saved);
      if (!Array.isArray(parsed)) return [];
      const deletedSet = getDeletedIdsSet('admins');
      return parsed.filter((a) => a && a.id && !deletedSet.has(a.id));
    } catch {
      return [];
    }
  });

  // Auth
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.AUTH);
    return saved ? JSON.parse(saved) : null;
  });

  // Language
  const [language, setLanguage] = useState<'en' | 'ne'>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.LANG);
    return saved === 'ne' ? 'ne' : 'en';
  });

  // Persistence side effects
  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
  }, [settings]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(courses));
  }, [courses]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify(teachers));
    } catch (err) {
      console.warn('Error saving teachers to localStorage:', err);
    }
  }, [teachers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(notices));
  }, [notices]);

  // Hydrate large uploaded study material files from IndexedDB on initial mount
  useEffect(() => {
    let active = true;
    const hydrateMaterialsFromIdb = async () => {
      const markers = studyMaterials.filter((m) => m.downloadUrl === IDB_MARKER);
      if (markers.length === 0) return;
      const entries = await Promise.all(
        markers.map(async (m) => ({
          id: m.id,
          url: await getStoredFile(`material:${m.id}`, isVideoMaterial(m)),
        }))
      );
      if (!active) return;
      const resolvedMap = new Map<string, string>();
      entries.forEach((entry) => {
        if (entry.url) resolvedMap.set(entry.id, entry.url);
      });
      if (resolvedMap.size > 0) {
        setStudyMaterials((prev) =>
          prev.map((m) => (resolvedMap.has(m.id) ? { ...m, downloadUrl: resolvedMap.get(m.id)! } : m))
        );
      }
    };
    hydrateMaterialsFromIdb();
    return () => {
      active = false;
    };
  }, []);

  const persistMaterialsSafely = (mats: StudyMaterial[]) => {
    const compactForLocalStorage = mats.map((m) => {
      if (m.downloadUrl && m.downloadUrl.startsWith('blob:')) {
        const transientBlob = getTransientBlob(m.downloadUrl);
        if (transientBlob) {
          putStoredFile(`material:${m.id}`, transientBlob, m.downloadUrl).catch(console.warn);
        }
        return { ...m, downloadUrl: IDB_MARKER };
      }
      if (m.downloadUrl && m.downloadUrl.startsWith('data:')) {
        putStoredFile(`material:${m.id}`, m.downloadUrl).catch(console.warn);
        if (m.downloadUrl.length > 50_000) {
          return { ...m, downloadUrl: IDB_MARKER };
        }
      }
      return m;
    });
    try {
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(compactForLocalStorage));
    } catch {
      // Fallback: strip all inline data:/blob: URLs to guarantee localStorage save succeeds
      const minimal = compactForLocalStorage.map((m) =>
        m.downloadUrl && (m.downloadUrl.startsWith('data:') || m.downloadUrl.startsWith('blob:'))
          ? { ...m, downloadUrl: IDB_MARKER }
          : m
      );
      try {
        localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify(minimal));
      } catch (err) {
        console.warn('Error saving studyMaterials to localStorage:', err);
      }
    }
  };

  const studyMaterialsRef = React.useRef<StudyMaterial[]>(studyMaterials);
  useEffect(() => {
    studyMaterialsRef.current = studyMaterials;
    persistMaterialsSafely(studyMaterials);
  }, [studyMaterials]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GALLERY, JSON.stringify(gallery));
  }, [gallery]);

  const persistInquiriesSafely = (list: AdmissionInquiry[]) => {
    const compactForLocalStorage = list.map((inq) => {
      if (inq.paymentProofUrl && inq.paymentProofUrl.startsWith('data:')) {
        putStoredFile(`inquiry_proof:${inq.id}`, inq.paymentProofUrl).catch(console.warn);
        if (inq.paymentProofUrl.length > 40_000) {
          return { ...inq, paymentProofUrl: IDB_MARKER };
        }
      }
      return inq;
    });
    try {
      localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(compactForLocalStorage));
    } catch {
      const minimal = compactForLocalStorage.map((inq) =>
        inq.paymentProofUrl && inq.paymentProofUrl.startsWith('data:')
          ? { ...inq, paymentProofUrl: IDB_MARKER }
          : inq
      );
      try {
        localStorage.setItem(STORAGE_KEYS.INQUIRIES, JSON.stringify(minimal));
      } catch (err) {
        console.warn('Error saving inquiries to localStorage:', err);
      }
    }
  };

  // Hydrate large inquiry payment proofs from IndexedDB on initial mount
  useEffect(() => {
    let active = true;
    const hydrateProofsFromIdb = async () => {
      const markers = inquiries.filter((i) => i.paymentProofUrl === IDB_MARKER);
      if (markers.length === 0) return;
      const entries = await Promise.all(
        markers.map(async (i) => ({
          id: i.id,
          url: await getStoredFile(`inquiry_proof:${i.id}`),
        }))
      );
      if (!active) return;
      const resolvedMap = new Map<string, string>();
      entries.forEach((entry) => {
        if (entry.url) resolvedMap.set(entry.id, entry.url);
      });
      if (resolvedMap.size > 0) {
        setInquiries((prev) =>
          prev.map((i) => (resolvedMap.has(i.id) ? { ...i, paymentProofUrl: resolvedMap.get(i.id)! } : i))
        );
      }
    };
    hydrateProofsFromIdb();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    persistInquiriesSafely(inquiries);
  }, [inquiries]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.CONTACT, JSON.stringify(contactMessages));
  }, [contactMessages]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(adminAccounts));
    } catch (err) {
      console.warn('Error saving adminAccounts to localStorage:', err);
    }
  }, [adminAccounts]);

  useEffect(() => {
    if (currentUser) {
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(currentUser));
    } else {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
    }
  }, [currentUser]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.LANG, language);
  }, [language]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(studentGroups));
  }, [studentGroups]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(mockTests));
  }, [mockTests]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MOCK_SUBMISSIONS, JSON.stringify(mockTestSubmissions));
  }, [mockTestSubmissions]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(mockTestRegistrations));
  }, [mockTestRegistrations]);

  // Supabase Connection & Cloud Synchronization
  const [supabaseStatus, setSupabaseStatus] = useState<SupabaseConnectionStatus | null>(null);

  const checkSupabaseStatus = async (): Promise<SupabaseConnectionStatus> => {
    const status = await checkSupabaseConnection();
    setSupabaseStatus(status);
    return status;
  };

  const mergeInquiryLists = (
    localInqs: AdmissionInquiry[],
    remoteInqs: AdmissionInquiry[]
  ): AdmissionInquiry[] => {
    const deletedSet = getDeletedIdsSet('inquiries');
    const map = new Map<string, AdmissionInquiry>();
    localInqs.forEach((i) => {
      if (i?.id && !deletedSet.has(i.id)) map.set(i.id, i);
    });
    remoteInqs.forEach((remote) => {
      if (!remote?.id || deletedSet.has(remote.id)) return;
      const existing = map.get(remote.id);
      if (!existing) {
        map.set(remote.id, remote);
        return;
      }
      const existingTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
      const remoteTime = Date.parse(remote.updatedAt || remote.createdAt || '') || 0;
      const newer = remoteTime >= existingTime ? remote : existing;
      const older = remoteTime >= existingTime ? existing : remote;
      const resolvedProofUrl =
        newer.paymentProofUrl && newer.paymentProofUrl !== IDB_MARKER
          ? newer.paymentProofUrl
          : older.paymentProofUrl || newer.paymentProofUrl;
      map.set(remote.id, {
        ...older,
        ...newer,
        batchId: newer.batchId || older.batchId,
        batchName: newer.batchName || older.batchName,
        paymentProofUrl: resolvedProofUrl,
      });
    });
    return Array.from(map.values());
  };

  const mergeAdminLists = (
    localAdmins: AdminAccount[],
    remoteAdmins: AdminAccount[]
  ): AdminAccount[] => {
    const deletedSet = getDeletedIdsSet('admins');
    const map = new Map<string, AdminAccount>();
    localAdmins.forEach((a) => {
      if (a?.id && !deletedSet.has(a.id)) map.set(a.id, a);
    });
    remoteAdmins.forEach((remote) => {
      if (!remote?.id || deletedSet.has(remote.id)) return;
      const existing = map.get(remote.id);
      if (!existing) {
        map.set(remote.id, remote);
        return;
      }
      const existingTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
      const remoteTime = Date.parse(remote.updatedAt || remote.createdAt || '') || 0;
      map.set(remote.id, remoteTime >= existingTime ? remote : existing);
    });
    return Array.from(map.values());
  };

  const mergeStudentGroupLists = (
    localGroups: StudentGroup[],
    remoteGroups: StudentGroup[]
  ): StudentGroup[] => {
    const deletedSet = getDeletedIdsSet('studentGroups');
    const map = new Map<string, StudentGroup>();
    localGroups.forEach((g) => {
      if (g?.id && !deletedSet.has(g.id)) map.set(g.id, g);
    });
    remoteGroups.forEach((remote) => {
      if (!remote?.id || deletedSet.has(remote.id)) return;
      const existing = map.get(remote.id);
      if (!existing) {
        map.set(remote.id, remote);
        return;
      }
      const existingTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
      const remoteTime = Date.parse(remote.updatedAt || remote.createdAt || '') || 0;
      const newer = remoteTime > existingTime ? remote : existing;
      const older = remoteTime > existingTime ? existing : remote;
      const chosenName = newer.name || newer.title || older.name || older.title;
      map.set(remote.id, {
        ...older,
        ...newer,
        title: chosenName,
        name: chosenName,
        members: Array.isArray(newer.members) ? newer.members : older.members || [],
        broadcasts: Array.isArray(newer.broadcasts) ? newer.broadcasts : older.broadcasts || [],
      });
    });
    return Array.from(map.values());
  };

  const mergeRegistrationLists = (
    localRegs: MockTestRegistration[],
    remoteRegs: MockTestRegistration[]
  ): MockTestRegistration[] => {
    const deletedSet = getDeletedIdsSet('mockRegistrations');
    const map = new Map<string, MockTestRegistration>();
    localRegs.forEach((r) => {
      if (r?.id && !deletedSet.has(r.id)) map.set(r.id, r);
    });
    remoteRegs.forEach((remote) => {
      if (!remote?.id || deletedSet.has(remote.id)) return;
      const existing = map.get(remote.id);
      if (!existing) {
        map.set(remote.id, remote);
        return;
      }
      const existingTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
      const remoteTime = Date.parse(remote.updatedAt || remote.createdAt || '') || 0;
      if (remoteTime > existingTime) {
        map.set(remote.id, {
          ...existing,
          ...remote,
        });
      } else if (existingTime > remoteTime) {
        map.set(remote.id, {
          ...remote,
          ...existing,
        });
      } else {
        // Same timestamp (e.g. neither has updatedAt): preserve whichever already carries batch info
        map.set(remote.id, {
          ...remote,
          ...existing,
          batchId: existing.batchId || remote.batchId,
          batchName: existing.batchName || remote.batchName,
        });
      }
    });
    return Array.from(map.values());
  };

  const syncAllToSupabase = async () => {
    const resolvedMaterials = await Promise.all(
      studyMaterials
        .filter((m) => !isLegacySeededMaterialId(m.id))
        .map(async (m) => {
          if (m.downloadUrl === IDB_MARKER) {
            const actualUrl = await getStoredFile(`material:${m.id}`);
            return { ...m, downloadUrl: actualUrl || undefined };
          }
          return m;
        })
    );
    const resolvedInquiries = await Promise.all(
      inquiries.map(async (inq) => {
        if (inq.paymentProofUrl === IDB_MARKER) {
          const actualProof = await getStoredFile(`inquiry_proof:${inq.id}`);
          return { ...inq, paymentProofUrl: actualProof || undefined };
        }
        return inq;
      })
    );
    const res = await syncAllDataToSupabase({
      inquiries: resolvedInquiries,
      mockSubmissions: mockTestSubmissions,
      mockRegistrations: mockTestRegistrations,
      contactMessages,
      studentGroups,
      mockTests,
      notices,
      studyMaterials: resolvedMaterials,
      settings,
    });
    // Re-verify status
    await checkSupabaseStatus();
    return res;
  };

  // Test Supabase connection and pull cloud updates on mount
  useEffect(() => {
    checkSupabaseConnection().then((status) => {
      setSupabaseStatus(status);
    });

    // Check if remote inquiries exist to merge (excluding deleted tombstones)
    fetchInquiriesFromSupabase().then((remoteInqs) => {
      if (remoteInqs && remoteInqs.length > 0) {
        setInquiries((localInqs) => mergeInquiryLists(localInqs, remoteInqs));
      }
    });

    // Check if remote mock submissions exist to merge (excluding deleted tombstones)
    fetchSubmissionsFromSupabase().then((remoteSubs) => {
      if (remoteSubs && remoteSubs.length > 0) {
        const deletedSet = getDeletedIdsSet('mockSubmissions');
        setMockTestSubmissions((localSubs) => {
          const map = new Map<string, MockTestSubmission>();
          localSubs.forEach((s) => {
            if (!deletedSet.has(s.id)) map.set(s.id, s);
          });
          remoteSubs.forEach((s) => {
            if (!deletedSet.has(s.id)) map.set(s.id, s);
          });
          return Array.from(map.values());
        });
      }
    });

    // Pull student batches/groups from Supabase so admin-created batches reflect for all students/devices
    fetchStudentGroupsFromSupabase().then((remoteGroups) => {
      if (remoteGroups && remoteGroups.length > 0) {
        setStudentGroups((localGroups) => {
          const merged = mergeStudentGroupLists(localGroups, remoteGroups);
          try {
            localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    // Check if remote mock candidate registrations exist to merge (excluding deleted tombstones)
    fetchMockRegistrationsFromSupabase().then((remoteRegs) => {
      if (remoteRegs && remoteRegs.length > 0) {
        setMockTestRegistrations((localRegs) => {
          const merged = mergeRegistrationLists(localRegs, remoteRegs);
          try {
            localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    // Check if remote admin-uploaded study materials exist to merge (excluding deleted tombstones)
    fetchStudyMaterialsFromSupabase().then((remoteMats) => {
      if (remoteMats && remoteMats.length > 0) {
        setStudyMaterials((localMats) => mergeStudyMaterialLists(localMats, remoteMats));
      }
    });

    // Pull multi-admin accounts from cloud so admins created on other devices can sign in
    fetchAdminAccountsFromSupabase().then((remoteAdmins) => {
      if (remoteAdmins && remoteAdmins.length > 0) {
        setAdminAccounts((localAdmins) => mergeAdminLists(localAdmins, remoteAdmins));
      }
    });

    // Instant cross-tab synchronization listener
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === STORAGE_KEYS.ADMINS && e.newValue) {
        try {
          const deletedSet = getDeletedIdsSet('admins');
          const parsed: AdminAccount[] = JSON.parse(e.newValue);
          if (Array.isArray(parsed)) {
            setAdminAccounts(parsed.filter((a) => a && a.id && !deletedSet.has(a.id)));
          }
        } catch {}
      }
      if (e.key === STORAGE_KEYS.MOCK_REGISTRATIONS && e.newValue) {
        try {
          const parsed: MockTestRegistration[] = JSON.parse(e.newValue);
          setMockTestRegistrations(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.INQUIRIES && e.newValue) {
        try {
          const parsed: AdmissionInquiry[] = JSON.parse(e.newValue);
          setInquiries(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.MOCK_TESTS && e.newValue) {
        try {
          const parsed: MockTest[] = JSON.parse(e.newValue);
          setMockTests(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.MOCK_SUBMISSIONS && e.newValue) {
        try {
          const parsed: MockTestSubmission[] = JSON.parse(e.newValue);
          setMockTestSubmissions(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.GROUPS && e.newValue) {
        try {
          const parsed: StudentGroup[] = JSON.parse(e.newValue);
          setStudentGroups(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.COURSES && e.newValue) {
        try {
          const parsed: Course[] = JSON.parse(e.newValue);
          setCourses(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.TEACHERS && e.newValue) {
        try {
          const parsed: Teacher[] = JSON.parse(e.newValue);
          setTeachers(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.NOTICES && e.newValue) {
        try {
          const parsed: Notice[] = JSON.parse(e.newValue);
          setNotices(parsed);
        } catch {}
      }
      if (e.key === STORAGE_KEYS.MATERIALS && e.newValue) {
        try {
          const deletedSet = getDeletedIdsSet('studyMaterials');
          const parsed: StudyMaterial[] = JSON.parse(e.newValue);
          setStudyMaterials(
            parsed.filter((m) => m && !isLegacySeededMaterialId(m.id) && !deletedSet.has(m.id))
          );
        } catch {}
      }
    };

    const handleCustomMockReg = (e: Event) => {
      const customEvent = e as CustomEvent<MockTestRegistration>;
      if (customEvent.detail) {
        setMockTestRegistrations((prev) => {
          if (prev.some((r) => r.id === customEvent.detail.id || r.referenceNumber === customEvent.detail.referenceNumber)) {
            return prev;
          }
          return [customEvent.detail, ...prev];
        });
      }
    };

    const handleCustomTimerChanged = (e: Event) => {
      const customEvent = e as CustomEvent<{ testId: string; updates: Partial<MockTest> }>;
      if (customEvent.detail) {
        setMockTests((prev) =>
          prev.map((t) => (t.id === customEvent.detail.testId ? { ...t, ...customEvent.detail.updates } : t))
        );
      }
    };

    let lastFocusSyncAt = 0;
    const handleTabFocusOrVisible = () => {
      if (document.visibilityState === 'hidden') return;
      const nowMs = Date.now();
      if (nowMs - lastFocusSyncAt < 3000) return;
      lastFocusSyncAt = nowMs;

      fetchStudentGroupsFromSupabase().then((remoteGroups) => {
        if (remoteGroups && remoteGroups.length > 0) {
          setStudentGroups((localGroups) => {
            const merged = mergeStudentGroupLists(localGroups, remoteGroups);
            try {
              localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(merged));
            } catch {}
            return merged;
          });
        }
      });

      fetchStudyMaterialsFromSupabase().then((remoteMats) => {
        if (remoteMats && remoteMats.length > 0) {
          setStudyMaterials((localMats) => mergeStudyMaterialLists(localMats, remoteMats));
        }
      });
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('mock_test_registered', handleCustomMockReg);
    window.addEventListener('mock_test_timer_changed', handleCustomTimerChanged);
    window.addEventListener('focus', handleTabFocusOrVisible);
    document.addEventListener('visibilitychange', handleTabFocusOrVisible);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('mock_test_registered', handleCustomMockReg);
      window.removeEventListener('mock_test_timer_changed', handleCustomTimerChanged);
      window.removeEventListener('focus', handleTabFocusOrVisible);
      document.removeEventListener('visibilitychange', handleTabFocusOrVisible);
    };
  }, []);

  const hasAdminPermission = (permission: AdminPermissionKey): boolean => {
    if (!currentUser || currentUser.role !== 'admin') return false;
    if (currentUser.id === 'admin-1' || currentUser.isRootAdmin) return true;
    const resolved = resolveUserAdminPermissions(currentUser);
    return resolved[permission] === true;
  };

  // Actions
  const updateSettings = (newSettings: Partial<SiteSettings>) => {
    const keys = Object.keys(newSettings);
    const isShiftOnlyUpdate = keys.length === 1 && keys[0] === 'mockExamShifts';
    const hasSectionPerm = isShiftOnlyUpdate
      ? hasAdminPermission('manageSettings') ||
        hasAdminPermission('manageMockTests') ||
        hasAdminPermission('manageRegisteredStudents')
      : hasAdminPermission('manageSettings');
    if (!hasSectionPerm) return;
    const isShrinkingShifts =
      isShiftOnlyUpdate &&
      Array.isArray(newSettings.mockExamShifts) &&
      newSettings.mockExamShifts.length < (settings.mockExamShifts?.length || 0);
    const hasActionPerm =
      hasAdminPermission('canCreateAndEdit') ||
      (isShrinkingShifts && hasAdminPermission('canDelete'));
    if (!hasActionPerm) return;
    setSettings((prev) => {
      const next = { ...prev, ...newSettings };
      saveSettingsToSupabase(next).catch(console.warn);
      return next;
    });
  };

  const resetSettings = () => {
    if (!hasAdminPermission('manageSettings') || !hasAdminPermission('canCreateAndEdit')) return;
    setSettings(INITIAL_SETTINGS);
  };

  const addCourse = (courseData: Omit<Course, 'id'>) => {
    if (!hasAdminPermission('manageCourses') || !hasAdminPermission('canCreateAndEdit')) return;
    const newCourse: Course = {
      ...courseData,
      id: `course-${Date.now()}`,
    };
    setCourses((prev) => [newCourse, ...prev]);
  };

  const updateCourse = (id: string, updates: Partial<Course>) => {
    if (!hasAdminPermission('manageCourses') || !hasAdminPermission('canCreateAndEdit')) return;
    setCourses((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
  };

  const togglePublishCourse = (id: string) => {
    if (!hasAdminPermission('manageCourses') || !hasAdminPermission('canCreateAndEdit')) return;
    setCourses((prev) =>
      prev.map((c) => (c.id === id ? { ...c, published: !c.published } : c))
    );
  };

  const deleteCourse = (id: string) => {
    if (!hasAdminPermission('manageCourses') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('courses', [id]);
    setCourses((prev) => {
      const next = prev.filter((c) => c.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllCourses = () => {
    if (!hasAdminPermission('manageCourses') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('courses', courses.map((c) => c.id));
    setCourses([]);
    try {
      localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify([]));
    } catch {}
  };

  const restoreDefaultCourses = () => {
    if (!hasAdminPermission('manageCourses') || !hasAdminPermission('canCreateAndEdit')) return 0;
    clearDeletedCategory('courses');
    let addedOrRepublished = 0;
    setCourses((prev) => {
      const prevSlugs = new Set(prev.map((c) => c.slug));
      const prevUnpublished = new Set(prev.filter((c) => !c.published).map((c) => c.slug));
      const next = mergeCoursesWithDefaults(prev, true);
      addedOrRepublished = next.filter(
        (c) => !prevSlugs.has(c.slug) || prevUnpublished.has(c.slug)
      ).length;
      try {
        localStorage.setItem(STORAGE_KEYS.COURSES, JSON.stringify(next));
        localStorage.setItem(COURSES_RESTORE_KEY, 'true');
      } catch {}
      return next;
    });
    return addedOrRepublished;
  };

  const addTeacher = (teacherData: Omit<Teacher, 'id'>) => {
    if (!hasAdminPermission('manageTeachers') || !hasAdminPermission('canCreateAndEdit')) return;
    const newTeacher: Teacher = {
      ...teacherData,
      id: `teacher-${Date.now()}`,
    };
    setTeachers((prev) => {
      const next = [...prev, newTeacher];
      try {
        localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify(next));
      } catch (err) {
        console.warn('Error saving new teacher to localStorage:', err);
      }
      return next;
    });
  };

  const updateTeacher = (id: string, updates: Partial<Teacher>) => {
    if (!hasAdminPermission('manageTeachers') || !hasAdminPermission('canCreateAndEdit')) return;
    setTeachers((prev) => {
      const next = prev.map((t) => (t.id === id ? { ...t, ...updates } : t));
      try {
        localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify(next));
      } catch (err) {
        console.warn('Error updating teacher in localStorage:', err);
      }
      return next;
    });
  };

  const deleteTeacher = (id: string) => {
    if (!hasAdminPermission('manageTeachers') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('teachers', [id]);
    setTeachers((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify(next));
      } catch (err) {
        console.warn('Error deleting teacher from localStorage:', err);
      }
      return next;
    });
  };

  const clearAllTeachers = () => {
    if (!hasAdminPermission('manageTeachers') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('teachers', teachers.map((t) => t.id));
    setTeachers([]);
    try {
      localStorage.setItem(STORAGE_KEYS.TEACHERS, JSON.stringify([]));
    } catch {}
  };

  const addNotice = (noticeData: Omit<Notice, 'id'>) => {
    if (
      (!hasAdminPermission('manageNotices') && !hasAdminPermission('manageBatches')) ||
      !hasAdminPermission('canCreateAndEdit')
    ) {
      return;
    }
    const newNotice: Notice = {
      ...noticeData,
      id: `notice-${Date.now()}`,
    };
    setNotices((prev) => [newNotice, ...prev]);
  };

  const updateNotice = (id: string, updates: Partial<Notice>) => {
    if (!hasAdminPermission('manageNotices') || !hasAdminPermission('canCreateAndEdit')) return;
    setNotices((prev) =>
      prev.map((n) => (n.id === id ? { ...n, ...updates } : n))
    );
  };

  const deleteNotice = (id: string) => {
    if (!hasAdminPermission('manageNotices') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('notices', [id]);
    deleteNoticeFromSupabase(id).catch(console.warn);
    setNotices((prev) => {
      const next = prev.filter((n) => n.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllNotices = () => {
    if (!hasAdminPermission('manageNotices') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('notices', notices.map((n) => n.id));
    clearAllNoticesFromSupabase().catch(console.warn);
    setNotices([]);
    try {
      localStorage.setItem(STORAGE_KEYS.NOTICES, JSON.stringify([]));
    } catch {}
  };

  const mergeStudyMaterialLists = (
    localMats: StudyMaterial[],
    remoteMats: StudyMaterial[]
  ): StudyMaterial[] => {
    const deletedSet = getDeletedIdsSet('studyMaterials');
    const map = new Map<string, StudyMaterial>();
    localMats
      .filter((m) => m && !isLegacySeededMaterialId(m.id) && !deletedSet.has(m.id))
      .forEach((m) => map.set(m.id, m));
    remoteMats
      .filter((m) => m && !isLegacySeededMaterialId(m.id) && !deletedSet.has(m.id))
      .forEach((remote) => {
        const existing = map.get(remote.id);
        if (!existing) {
          map.set(remote.id, remote);
          return;
        }
        const remoteIsCloud = isCloudPlayableUrl(remote.downloadUrl);
        const existingIsCloud = isCloudPlayableUrl(existing.downloadUrl);
        const existingIsUsable = isUsableMaterialUrl(existing.downloadUrl);

        let mergedUrl = remote.downloadUrl || existing.downloadUrl;
        if (remoteIsCloud && !existingIsCloud) {
          // Always prefer valid remote cloud URL over local blob:/IDB_MARKER/undefined
          mergedUrl = remote.downloadUrl;
        } else if (existingIsUsable) {
          mergedUrl = existing.downloadUrl;
        } else if (remote.downloadUrl) {
          mergedUrl = remote.downloadUrl;
        }

        map.set(remote.id, {
          ...existing,
          ...remote,
          downloadUrl: mergedUrl,
        });
      });
    return Array.from(map.values());
  };

  const refreshStudyMaterialsFromCloud = async (): Promise<StudyMaterial[]> => {
    const remoteMats = await fetchStudyMaterialsFromSupabase();
    if (!remoteMats || remoteMats.length === 0) {
      return studyMaterialsRef.current;
    }
    const merged = mergeStudyMaterialLists(studyMaterialsRef.current, remoteMats);
    studyMaterialsRef.current = merged;
    setStudyMaterials(merged);
    persistMaterialsSafely(merged);
    return merged;
  };

  const syncMaterialBlobToCloudInBackground = (mat: StudyMaterial) => {
    const url = mat.downloadUrl;
    if (!url || isCloudPlayableUrl(url) || url === IDB_MARKER) return;
    if (url.startsWith('blob:')) {
      const transientBlob = getTransientBlob(url);
      if (!transientBlob) return;
      const targetName = mat.fileName || mat.attachmentName || `${mat.title || 'material'}.mp4`;
      uploadMaterialFileToSupabaseStorage(mat.id, transientBlob, targetName, transientBlob.type)
        .then((res) => {
          if (res.success && res.publicUrl) {
            const updatedMat: StudyMaterial = { ...mat, downloadUrl: res.publicUrl };
            setStudyMaterials((prev) =>
              prev.map((m) => (m.id === mat.id ? { ...m, downloadUrl: res.publicUrl } : m))
            );
            saveStudyMaterialToSupabase(updatedMat).catch(console.warn);
          }
        })
        .catch(console.warn);
    }
  };

  const addStudyMaterial = (matData: Omit<StudyMaterial, 'id'>) => {
    if (!hasAdminPermission('manageMaterials') || !hasAdminPermission('canCreateAndEdit')) return;
    const newMat: StudyMaterial = {
      ...matData,
      published: matData.published !== undefined ? matData.published : true,
      id: `mat-${Date.now()}`,
    };

    if (newMat.downloadUrl?.startsWith('blob:')) {
      const transientBlob = getTransientBlob(newMat.downloadUrl);
      if (transientBlob) {
        putStoredFile(`material:${newMat.id}`, transientBlob, newMat.downloadUrl).catch(console.warn);
      }
    } else if (newMat.downloadUrl?.startsWith('data:')) {
      putStoredFile(`material:${newMat.id}`, newMat.downloadUrl).catch(console.warn);
    }

    const next = [newMat, ...studyMaterialsRef.current];
    studyMaterialsRef.current = next;
    persistMaterialsSafely(next);
    setStudyMaterials(next);
    saveStudyMaterialToSupabase(newMat).catch(console.warn);
    syncMaterialBlobToCloudInBackground(newMat);
  };

  const updateStudyMaterial = (id: string, updates: Partial<StudyMaterial>) => {
    if (!hasAdminPermission('manageMaterials') || !hasAdminPermission('canCreateAndEdit')) return;
    const prevList = studyMaterialsRef.current;
    const next = prevList.map((m) => (m.id === id ? { ...m, ...updates } : m));
    const resolvedUpdatedItem = next.find((m) => m.id === id);

    if (resolvedUpdatedItem?.downloadUrl?.startsWith('blob:')) {
      const transientBlob = getTransientBlob(resolvedUpdatedItem.downloadUrl);
      if (transientBlob) {
        putStoredFile(`material:${id}`, transientBlob, resolvedUpdatedItem.downloadUrl).catch(
          console.warn
        );
      }
    } else if (resolvedUpdatedItem?.downloadUrl?.startsWith('data:')) {
      putStoredFile(`material:${id}`, resolvedUpdatedItem.downloadUrl).catch(console.warn);
    }

    studyMaterialsRef.current = next;
    persistMaterialsSafely(next);
    setStudyMaterials(next);

    if (resolvedUpdatedItem) {
      if (resolvedUpdatedItem.downloadUrl === IDB_MARKER) {
        getStoredFile(`material:${resolvedUpdatedItem.id}`, isVideoMaterial(resolvedUpdatedItem))
          .then((url) =>
            saveStudyMaterialToSupabase({ ...resolvedUpdatedItem, downloadUrl: url || undefined })
          )
          .catch(console.warn);
      } else {
        saveStudyMaterialToSupabase(resolvedUpdatedItem).catch(console.warn);
        syncMaterialBlobToCloudInBackground(resolvedUpdatedItem);
      }
    }
  };

  const deleteStudyMaterial = (id: string) => {
    if (!hasAdminPermission('manageMaterials') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('studyMaterials', [id]);
    deleteStoredFile(`material:${id}`).catch(console.warn);
    deleteStudyMaterialFromSupabase(id).catch(console.warn);
    setStudyMaterials((prev) => {
      const next = prev.filter((m) => m.id !== id);
      studyMaterialsRef.current = next;
      persistMaterialsSafely(next);
      return next;
    });
  };

  const clearAllStudyMaterials = () => {
    if (!hasAdminPermission('manageMaterials') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('studyMaterials', studyMaterials.map((m) => m.id));
    studyMaterials.forEach((m) => {
      deleteStoredFile(`material:${m.id}`).catch(console.warn);
    });
    clearAllStudyMaterialsFromSupabase().catch(console.warn);
    studyMaterialsRef.current = [];
    setStudyMaterials([]);
    try {
      localStorage.setItem(STORAGE_KEYS.MATERIALS, JSON.stringify([]));
    } catch {}
  };

  const pendingChunkResolves = React.useRef<
    Map<string, Promise<{ url?: string; errorDetail?: string }>>
  >(new Map());

  const resolveChunkedUrl = async (
    mat: StudyMaterial,
    manifestUrl: string,
    onProgress?: (percent: number) => void
  ): Promise<{ url?: string; errorDetail?: string }> => {
    const cachedStored = await getStoredFile(`material:${mat.id}`, isVideoMaterial(mat));
    if (cachedStored) return { url: cachedStored };

    const existingPromise = pendingChunkResolves.current.get(mat.id);
    if (existingPromise) return existingPromise;

    const promise = (async () => {
      try {
        const { blob: assembledBlob, error } = await resolveChunkedMaterialDetailed(
          manifestUrl,
          onProgress
        );
        if (!assembledBlob) {
          return { url: undefined, errorDetail: error || 'Failed to download video stream parts.' };
        }
        const blobUrl = createTransientBlobUrl(assembledBlob, isVideoMaterial(mat));
        putStoredFile(`material:${mat.id}`, assembledBlob, blobUrl).catch(console.warn);
        return { url: blobUrl };
      } finally {
        pendingChunkResolves.current.delete(mat.id);
      }
    })();

    pendingChunkResolves.current.set(mat.id, promise);
    return promise;
  };

  const resolveMaterialUrlDetailed = async (
    mat: StudyMaterial,
    onProgress?: (percent: number) => void
  ): Promise<MaterialResolutionResult> => {
    if (mat.downloadUrl && mat.downloadUrl !== IDB_MARKER) {
      if (
        mat.downloadUrl.startsWith(CHUNKED_PREFIX) ||
        mat.downloadUrl.startsWith(DBCHUNKS_PREFIX)
      ) {
        const res = await resolveChunkedUrl(mat, mat.downloadUrl, onProgress);
        if (res.url) {
          return { url: res.url, updatedMaterial: mat };
        }
        return {
          errorReason: 'chunk_fetch_failed',
          errorDetail: res.errorDetail,
          updatedMaterial: mat,
        };
      }
      if (mat.downloadUrl.startsWith('blob:')) {
        if (getTransientBlob(mat.downloadUrl)) {
          return { url: mat.downloadUrl, updatedMaterial: mat };
        }
        // Fallback to IndexedDB if a stale blob: URL lingered from a prior session
      } else {
        return { url: mat.downloadUrl, updatedMaterial: mat };
      }
    }

    const stored = await getStoredFile(`material:${mat.id}`, isVideoMaterial(mat));
    if (stored) {
      return { url: stored, updatedMaterial: mat };
    }

    // Re-check Supabase in case an admin uploaded a cloud URL from another browser/device
    const remoteMats = await fetchStudyMaterialsFromSupabase();
    if (remoteMats && remoteMats.length > 0) {
      const merged = mergeStudyMaterialLists(studyMaterialsRef.current, remoteMats);
      studyMaterialsRef.current = merged;
      setStudyMaterials(merged);
      const match = merged.find((r) => r.id === mat.id) || remoteMats.find((r) => r.id === mat.id);
      if (match?.downloadUrl && isCloudPlayableUrl(match.downloadUrl)) {
        if (
          match.downloadUrl.startsWith(CHUNKED_PREFIX) ||
          match.downloadUrl.startsWith(DBCHUNKS_PREFIX)
        ) {
          const res = await resolveChunkedUrl(match, match.downloadUrl, onProgress);
          if (res.url) {
            return { url: res.url, updatedMaterial: match };
          }
          return {
            errorReason: 'chunk_fetch_failed',
            errorDetail: res.errorDetail,
            updatedMaterial: match,
          };
        }
        return { url: match.downloadUrl, updatedMaterial: match };
      }
      if (match) {
        return { errorReason: 'no_cloud_source', updatedMaterial: match };
      }
    }
    return { errorReason: 'no_cloud_source', updatedMaterial: mat };
  };

  const resolveMaterialUrl = async (mat: StudyMaterial): Promise<string | undefined> => {
    const res = await resolveMaterialUrlDetailed(mat);
    return res.url;
  };

  const addGalleryItem = (itemData: Omit<GalleryItem, 'id'>) => {
    const newItem: GalleryItem = {
      ...itemData,
      id: `gal-${Date.now()}`,
    };
    setGallery((prev) => [newItem, ...prev]);
  };

  const deleteGalleryItem = (id: string) => {
    setGallery((prev) => prev.filter((g) => g.id !== id));
  };

  // Submit Admission Inquiry
  const submitAdmissionInquiry = async (
    inquiryData: Omit<AdmissionInquiry, 'id' | 'referenceNumber' | 'status' | 'adminNotes' | 'createdAt' | 'updatedAt'>
  ): Promise<string> => {
    const refNum = `SSS-ADM-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
    const now = new Date().toISOString();
    const initialNotes = [
      {
        date: new Date().toLocaleDateString(),
        text: `Inquiry submitted online by student for ${inquiryData.courseName}.`,
        by: 'System',
      },
    ];

    if (inquiryData.hasPaymentProof) {
      initialNotes.push({
        date: new Date().toLocaleDateString(),
        text: `Payment proof attached via ${inquiryData.paymentMethod || 'Online Transfer'} (Amount: NPR ${inquiryData.paymentAmount || 'N/A'}, Ref: ${inquiryData.transactionReference || 'N/A'}). Awaiting administrative verification.`,
        by: 'System (Payment Verification)',
      });
    }

    const newInquiry: AdmissionInquiry = {
      ...inquiryData,
      id: `inq-${Date.now()}`,
      referenceNumber: refNum,
      status: 'New',
      paymentVerified: false,
      adminNotes: initialNotes,
      createdAt: now,
      updatedAt: now,
    };

    setInquiries((prev) => {
      const next = [newInquiry, ...prev];
      persistInquiriesSafely(next);
      return next;
    });
    await saveInquiryToSupabase(newInquiry).catch(console.warn);
    return refNum;
  };

  const updateInquiryStatus = (id: string, status: InquiryStatus, note?: string) => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    setInquiries((prev) =>
      prev.map((inq) => {
        if (inq.id === id) {
          const notes = inq.adminNotes ? [...inq.adminNotes] : [];
          if (note) {
            notes.push({
              date: new Date().toLocaleDateString(),
              text: `Status changed to ${status}: ${note}`,
              by: currentUser?.name || 'Administrator',
            });
          }
          const updated = {
            ...inq,
            status,
            adminNotes: notes,
            updatedAt: now,
          };
          saveInquiryToSupabase(updated).catch(console.warn);
          return updated;
        }
        return inq;
      })
    );
  };

  const verifyAndEnrollApplicant = (id: string, customStudentId?: string, note?: string, batchId?: string) => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    let verifiedInquiry: AdmissionInquiry | null = null;
    let issuedId = '';
    const explicitBatch =
      batchId && batchId !== 'NONE' && batchId !== 'ALL'
        ? studentGroups.find((g) => g.id === batchId)
        : undefined;

    setInquiries((prev) =>
      prev.map((inq) => {
        if (inq.id === id) {
          const notes = inq.adminNotes ? [...inq.adminNotes] : [];
          const courseCode = inq.courseSlug.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4) || 'SCH';
          const mobileLoginId = normalizeMobileNumber(inq.phone) || inq.phone?.trim() || '';
          const autoId =
            customStudentId?.trim() ||
            mobileLoginId ||
            inq.assignedStudentId ||
            `SSS-STU-${courseCode}-${Math.floor(1000 + Math.random() * 9000)}`;
          issuedId = autoId;
          const resolvedBatch =
            explicitBatch ||
            (inq.batchId ? studentGroups.find((g) => g.id === inq.batchId) : undefined);
          const resolvedBatchId = resolvedBatch?.id || inq.batchId;
          const resolvedBatchName = resolvedBatch
            ? resolvedBatch.name || resolvedBatch.title
            : inq.batchName;
          const amountDisplay = inq.paymentAmount ? ` (Payment: NPR ${inq.paymentAmount})` : '';
          const batchSuffix = resolvedBatchName ? ` Batch: ${resolvedBatchName}.` : '';
          notes.push({
            date: new Date().toLocaleDateString(),
            text:
              note ||
              `Payment verified${amountDisplay} & student officially enrolled in ${inq.courseName}. Login ID (Mobile): ${autoId}.${batchSuffix}`,
            by: currentUser?.name || 'Administrator',
          });
          const updated: AdmissionInquiry = {
            ...inq,
            status: 'Verified & Enrolled' as InquiryStatus,
            paymentVerified: true,
            verifiedBy: currentUser?.name || 'Administrator',
            verifiedAt: now,
            assignedStudentId: autoId,
            batchId: resolvedBatchId,
            batchName: resolvedBatchName,
            adminNotes: notes,
            updatedAt: now,
          };
          verifiedInquiry = updated;
          saveInquiryToSupabase(updated).catch(console.warn);
          return updated;
        }
        return inq;
      })
    );

    // Auto-sync into the assigned batch (or matching course group if none explicitly chosen)
    if (verifiedInquiry) {
      const v = verifiedInquiry as AdmissionInquiry;
      setStudentGroups((prev) =>
        prev.map((g) => {
          const isTargetGroup = v.batchId ? g.id === v.batchId : g.courseSlug === v.courseSlug;
          if (isTargetGroup) {
            const exists = g.members.some(
              (m) =>
                m.referenceNumber === v.referenceNumber ||
                (v.phone && m.phone.replace(/[^0-9]/g, '') === v.phone.replace(/[^0-9]/g, ''))
            );
            if (exists) return g;
            const parsedSubjects =
              v.enrolledSubjects && v.enrolledSubjects.length > 0
                ? v.enrolledSubjects
                : v.subjectsOfInterest &&
                  !/^(all subjects under|general mock series|all offered subjects)/i.test(v.subjectsOfInterest.trim())
                ? v.subjectsOfInterest
                    .split(/[,|]+/)
                    .map((s) => s.replace(/^additional:\s*/i, '').trim())
                    .filter(Boolean)
                : undefined;
            const newMem: StudentGroupMember = {
              id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              fullName: v.fullName,
              phone: v.phone,
              email: v.email,
              studentId: issuedId,
              referenceNumber: v.referenceNumber,
              enrolledCourseSlug: v.courseSlug,
              enrolledSubjects: parsedSubjects,
              semesterOrYear: v.academicLevel,
              batchId: g.id,
              batchName: g.name || g.title,
              addedAt: now,
              notes: 'Auto-added upon verified enrollment',
            };
            const updatedGroup = {
              ...g,
              members: [newMem, ...g.members],
              updatedAt: now,
            };
            saveStudentGroupToSupabase(updatedGroup).catch(console.warn);
            return updatedGroup;
          }
          return g;
        })
      );
    }
  };

  const attachPaymentProofToInquiry = (
    referenceOrPhone: string,
    paymentData: {
      paymentProofUrl: string;
      paymentProofName: string;
      paymentProofSize: string;
      paymentMethod: 'eSewa' | 'Khalti' | 'Bank Transfer / ConnectIPS' | 'Cash / Campus Desk' | 'Other';
      paymentAmount: string;
      transactionReference: string;
      paymentRemarks?: string;
    }
  ): { success: boolean; message: string; inquiry?: AdmissionInquiry } => {
    const query = referenceOrPhone.trim().toLowerCase();
    const queryDigits = referenceOrPhone.replace(/[^0-9]/g, '');
    const target = inquiries.find(
      (i) =>
        i.referenceNumber.toLowerCase() === query ||
        (queryDigits.length >= 7 && i.phone.replace(/[^0-9]/g, '') === queryDigits) ||
        i.email.toLowerCase() === query
    );
    if (!target) {
      return {
        success: false,
        message: 'No admission application found matching the provided Reference ID, Phone, or Email.',
      };
    }
    const now = new Date().toISOString();
    const notes = target.adminNotes ? [...target.adminNotes] : [];
    notes.push({
      date: new Date().toLocaleDateString(),
      text: `Payment proof uploaded via ${paymentData.paymentMethod} (Amount: NPR ${paymentData.paymentAmount}, Ref: ${paymentData.transactionReference}). Awaiting administrative verification.`,
      by: 'Student (Self-Upload)',
    });
    const updated: AdmissionInquiry = {
      ...target,
      hasPaymentProof: true,
      paymentProofUrl: paymentData.paymentProofUrl,
      paymentProofName: paymentData.paymentProofName,
      paymentProofSize: paymentData.paymentProofSize,
      paymentMethod: paymentData.paymentMethod,
      paymentAmount: paymentData.paymentAmount,
      transactionReference: paymentData.transactionReference,
      paymentRemarks: paymentData.paymentRemarks,
      adminNotes: notes,
      updatedAt: now,
    };
    setInquiries((prev) => prev.map((i) => (i.id === target.id ? updated : i)));
    saveInquiryToSupabase(updated).catch(console.warn);
    return {
      success: true,
      message: 'Payment voucher uploaded successfully! Pending administrative verification.',
      inquiry: updated,
    };
  };

  const addInquiryNote = (id: string, noteText: string) => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canCreateAndEdit')) return;
    setInquiries((prev) =>
      prev.map((inq) => {
        if (inq.id === id) {
          const updated = {
            ...inq,
            adminNotes: [
              ...(inq.adminNotes || []),
              {
                date: new Date().toLocaleDateString(),
                text: noteText,
                by: currentUser?.name || 'Administrator',
              },
            ],
            updatedAt: new Date().toISOString(),
          };
          saveInquiryToSupabase(updated).catch(console.warn);
          return updated;
        }
        return inq;
      })
    );
  };

  const deleteInquiry = async (id: string) => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('inquiries', [id]);
    deleteStoredFile(`inquiry_proof:${id}`).catch(console.warn);
    setInquiries((prev) => {
      const updated = prev.filter((inq) => inq.id !== id);
      persistInquiriesSafely(updated);
      return updated;
    });
    await deleteInquiryFromSupabase(id).catch(console.warn);
  };

  const deleteMultipleInquiries = async (ids: string[]) => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('inquiries', ids);
    ids.forEach((id) => deleteStoredFile(`inquiry_proof:${id}`).catch(console.warn));
    const idSet = new Set(ids);
    setInquiries((prev) => {
      const updated = prev.filter((inq) => !idSet.has(inq.id));
      persistInquiriesSafely(updated);
      return updated;
    });
    await deleteMultipleInquiriesFromSupabase(ids).catch(console.warn);
  };

  const clearAllInquiries = async () => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('inquiries', inquiries.map((i) => i.id));
    inquiries.forEach((i) => deleteStoredFile(`inquiry_proof:${i.id}`).catch(console.warn));
    setInquiries([]);
    persistInquiriesSafely([]);
    await clearAllInquiriesFromSupabase().catch(console.warn);
  };

  const resolveInquiryProofUrl = async (inq: AdmissionInquiry): Promise<string | undefined> => {
    if (inq.paymentProofUrl && inq.paymentProofUrl !== IDB_MARKER) {
      return inq.paymentProofUrl;
    }
    const stored = await getStoredFile(`inquiry_proof:${inq.id}`);
    return stored || undefined;
  };

  const refreshInquiries = async (): Promise<{ count: number; added: number; error?: string }> => {
    try {
      const res = await fetchInquiriesFromSupabaseWithMeta(false);
      if (res.inquiries && res.inquiries.length > 0) {
        let added = 0;
        setInquiries((localInqs) => {
          const existingIds = new Set(localInqs.map((i) => i.id));
          const deletedSet = getDeletedIdsSet('inquiries');
          added = res.inquiries!.filter((i) => !existingIds.has(i.id) && !deletedSet.has(i.id)).length;
          const merged = mergeInquiryLists(localInqs, res.inquiries!);
          persistInquiriesSafely(merged);
          return merged;
        });
        return { count: res.inquiries.length, added, error: res.error };
      }
      return { count: 0, added: 0, error: res.error };
    } catch (e: any) {
      console.warn('Failed to refresh inquiries from cloud:', e);
      return { count: 0, added: 0, error: e?.message || 'Cloud refresh failed' };
    }
  };

  const exportInquiriesCSV = () => {
    if (!hasAdminPermission('manageInquiries') || !hasAdminPermission('canExportData')) return;
    const headers = [
      'Reference Number',
      'Full Name',
      'Email',
      'Phone',
      'Course',
      'Board',
      'Academic Level',
      'Subjects of Interest',
      'Class Mode',
      'Shift',
      'Payment Attached',
      'Payment Method',
      'Amount (NPR)',
      'Transaction Ref',
      'Payment Verified',
      'Status',
      'Submission Date',
    ];

    const rows = inquiries.map((inq) => [
      `"${inq.referenceNumber}"`,
      `"${inq.fullName.replace(/"/g, '""')}"`,
      `"${inq.email}"`,
      `"${inq.phone}"`,
      `"${inq.courseName}"`,
      `"${inq.board || ''}"`,
      `"${inq.academicLevel || ''}"`,
      `"${(inq.subjectsOfInterest || '').replace(/"/g, '""')}"`,
      `"${inq.preferredMode}"`,
      `"${inq.preferredShift}"`,
      `"${inq.hasPaymentProof ? 'Yes' : 'No'}"`,
      `"${inq.paymentMethod || ''}"`,
      `"${inq.paymentAmount || ''}"`,
      `"${inq.transactionReference || ''}"`,
      `"${inq.paymentVerified ? 'Verified' : 'Pending'}"`,
      `"${inq.status}"`,
      `"${new Date(inq.createdAt).toLocaleDateString()}"`,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map((e) => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `SSS_Admission_Inquiries_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const submitContactMessage = async (msg: Omit<ContactMessage, 'id' | 'status' | 'createdAt'>) => {
    const newMsg: ContactMessage = {
      ...msg,
      id: `msg-${Date.now()}`,
      status: 'Unread',
      createdAt: new Date().toISOString(),
    };
    setContactMessages((prev) => [newMsg, ...prev]);
    saveContactMessageToSupabase(newMsg).catch(console.warn);
  };

  // Student Group Management
  const addStudentGroup = (groupData: Partial<StudentGroup>): StudentGroup => {
    const now = new Date().toISOString();
    const groupTitle = (groupData.title || groupData.name || 'New Student Cohort').trim();
    const customCode = groupData.code?.trim();
    const customBatchNumber = groupData.batchNumber?.trim() || undefined;
    const newGroup: StudentGroup = {
      courseSlug: groupData.courseSlug || 'bbs-tu',
      courseName: groupData.courseName || 'Academic Course',
      courseType: groupData.courseType || 'New Course',
      syllabusVersion: groupData.syllabusVersion,
      academicLevel: groupData.academicLevel || '1st Year',
      shift: groupData.shift || 'Morning',
      batchYear: groupData.batchYear || groupData.academicYearOrBatch || '2081/82',
      academicYearOrBatch: groupData.academicYearOrBatch || groupData.batchYear || '2081/82',
      description: groupData.description || '',
      whatsappGroupUrl: groupData.whatsappGroupUrl || groupData.whatsappGroupLink,
      whatsappGroupLink: groupData.whatsappGroupLink || groupData.whatsappGroupUrl,
      coordinatorName: groupData.coordinatorName || 'Prof. Narayan Kafle',
      coordinatorPhone: groupData.coordinatorPhone || '9767648342',
      members: groupData.members || [],
      ...groupData,
      title: groupTitle,
      name: groupTitle,
      batchNumber: customBatchNumber,
      code: customCode || `GRP-${Date.now().toString().slice(-4)}`,
      id: `grp-${Date.now()}`,
      broadcasts: [],
      createdAt: now,
      updatedAt: now,
    };
    const canQuickCreateBatch =
      hasAdminPermission('canCreateAndEdit') &&
      (hasAdminPermission('manageBatches') ||
        hasAdminPermission('manageInquiries') ||
        hasAdminPermission('manageRegisteredStudents') ||
        hasAdminPermission('manageMaterials') ||
        hasAdminPermission('manageNotices') ||
        hasAdminPermission('manageMockTests'));
    if (!canQuickCreateBatch) {
      return newGroup;
    }
    setStudentGroups((prev) => {
      const next = [newGroup, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });
    saveStudentGroupToSupabase(newGroup).catch(console.warn);
    return newGroup;
  };

  const updateStudentGroup = (id: string, updates: Partial<StudentGroup>) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    let updatedTitle: string | undefined;

    setStudentGroups((prev) => {
      const next = prev.map((g) => {
        if (g.id === id) {
          const nextTitle =
            updates.title !== undefined || updates.name !== undefined
              ? (updates.name ?? updates.title ?? g.name ?? g.title).trim()
              : g.name || g.title;
          if (nextTitle && nextTitle !== (g.name || g.title)) {
            updatedTitle = nextTitle;
          }
          const nextBatchNumber =
            updates.batchNumber !== undefined
              ? updates.batchNumber.trim() || undefined
              : g.batchNumber;
          const nextCode =
            updates.code !== undefined
              ? updates.code.trim() || g.code
              : g.code;

          const updated: StudentGroup = {
            ...g,
            ...updates,
            title: nextTitle,
            name: nextTitle,
            batchNumber: nextBatchNumber,
            code: nextCode,
            updatedAt: now,
          };
          saveStudentGroupToSupabase(updated).catch(console.warn);
          return updated;
        }
        return g;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });

    if (updatedTitle) {
      const newBatchName = updatedTitle;
      setStudyMaterials((prev) =>
        prev.map((m) => {
          if (m.batchId === id) {
            const nextMat = { ...m, batchName: newBatchName };
            saveStudyMaterialToSupabase(nextMat).catch(console.warn);
            return nextMat;
          }
          return m;
        })
      );
      setInquiries((prev) =>
        prev.map((inq) => {
          if (inq.batchId === id) {
            const nextInq = { ...inq, batchName: newBatchName, updatedAt: now };
            saveInquiryToSupabase(nextInq).catch(console.warn);
            return nextInq;
          }
          return inq;
        })
      );
      setMockTests((prev) =>
        prev.map((t) => (t.batchId === id ? { ...t, batchName: newBatchName, updatedAt: now } : t))
      );
      setMockTestSubmissions((prev) =>
        prev.map((s) => {
          if (s.batchId === id) {
            const nextSub = { ...s, batchName: newBatchName };
            saveMockSubmissionToSupabase(nextSub).catch(console.warn);
            return nextSub;
          }
          return s;
        })
      );
      setMockTestRegistrations((prev) =>
        prev.map((r) => {
          if (r.batchId === id) {
            const nextReg = { ...r, batchName: newBatchName };
            saveMockRegistrationToSupabase(nextReg).catch(console.warn);
            return nextReg;
          }
          return r;
        })
      );
      setNotices((prev) =>
        prev.map((n) => (n.targetBatchId === id ? { ...n, targetBatchName: newBatchName } : n))
      );
    }
  };

  const deleteStudentGroup = (id: string) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('studentGroups', [id]);
    deleteStudentGroupFromSupabase(id).catch(console.warn);
    setStudentGroups((prev) => {
      const next = prev.filter((g) => g.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllStudentGroups = () => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('studentGroups', studentGroups.map((g) => g.id));
    clearAllStudentGroupsFromSupabase().catch(console.warn);
    setStudentGroups([]);
    try {
      localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify([]));
    } catch {}
  };

  const addMemberToGroup = (groupId: string, memberData: Omit<StudentGroupMember, 'id' | 'addedAt'>) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    const normalizedMobile = normalizeMobileNumber(memberData.phone);
    const targetGroupMeta = studentGroups.find((g) => g.id === groupId);
    const resolvedBatchName = memberData.batchName || targetGroupMeta?.name || targetGroupMeta?.title;
    const newMember: StudentGroupMember = {
      ...memberData,
      id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      studentId: memberData.studentId || normalizedMobile || undefined,
      batchId: memberData.batchId || groupId,
      batchName: resolvedBatchName,
      addedAt: now,
    };
    setStudentGroups((prev) => {
      const next = prev.map((g) => {
        if (g.id === groupId) {
          const exists = g.members.some(
            (m) =>
              (m.phone && memberData.phone && mobileMatches(m.phone, memberData.phone)) ||
              (m.studentId && memberData.studentId && m.studentId.toLowerCase() === memberData.studentId.toLowerCase())
          );
          if (exists) return g;
          const updatedGroup = {
            ...g,
            members: [...g.members, newMember],
            updatedAt: now,
          };
          saveStudentGroupToSupabase(updatedGroup).catch(console.warn);
          return updatedGroup;
        }
        return g;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });

    // Two-way sync matching Inquiries & Mock Registrations
    if (targetGroupMeta) {
      setInquiries((prev) => {
        let changed = false;
        const next = prev.map((inq) => {
          const matchesPhone = Boolean(memberData.phone && inq.phone && mobileMatches(inq.phone, memberData.phone));
          const matchesRef = Boolean(memberData.referenceNumber && inq.referenceNumber === memberData.referenceNumber);
          if ((matchesRef || (matchesPhone && inq.courseSlug === targetGroupMeta.courseSlug)) && inq.batchId !== groupId) {
            changed = true;
            const updatedInq = { ...inq, batchId: groupId, batchName: resolvedBatchName, updatedAt: now };
            saveInquiryToSupabase(updatedInq).catch(console.warn);
            return updatedInq;
          }
          return inq;
        });
        if (changed) persistInquiriesSafely(next);
        return next;
      });
      setMockTestRegistrations((prev) => {
        let changed = false;
        const next = prev.map((reg) => {
          const matchesPhone = Boolean(memberData.phone && reg.phone && mobileMatches(reg.phone, memberData.phone));
          const matchesRef = Boolean(memberData.referenceNumber && reg.referenceNumber === memberData.referenceNumber);
          if ((matchesRef || (matchesPhone && reg.courseSlug === targetGroupMeta.courseSlug)) && reg.batchId !== groupId) {
            changed = true;
            const updatedReg = { ...reg, batchId: groupId, batchName: resolvedBatchName, updatedAt: now };
            saveMockRegistrationToSupabase(updatedReg).catch(console.warn);
            return updatedReg;
          }
          return reg;
        });
        if (changed) {
          try {
            localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }
  };

  const bulkAddMembersToGroup = (
    groupId: string,
    data: string | Array<Omit<StudentGroupMember, 'id' | 'addedAt'>>
  ): number => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return 0;
    const now = new Date().toISOString();
    const targetGroup = studentGroups.find((g) => g.id === groupId);
    if (!targetGroup) return 0;

    const existingPhones = new Set(
      targetGroup.members.map((m) => m.phone.replace(/[^0-9]/g, ''))
    );
    const addedList: StudentGroupMember[] = [];

    if (Array.isArray(data)) {
      for (const item of data) {
        const cleanPhone = item.phone.replace(/[^0-9]/g, '');
        if (cleanPhone.length >= 7 && !existingPhones.has(cleanPhone)) {
          existingPhones.add(cleanPhone);
          addedList.push({
            ...item,
            id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            studentId: item.studentId || normalizeMobileNumber(item.phone) || undefined,
            enrolledCourseSlug: item.enrolledCourseSlug || targetGroup.courseSlug,
            semesterOrYear: item.semesterOrYear || targetGroup.academicLevel,
            batchId: targetGroup.id,
            batchName: targetGroup.name || targetGroup.title,
            addedAt: now,
          });
        }
      }
    } else {
      const lines = data.split('\n').map((l) => l.trim()).filter(Boolean);
      for (const line of lines) {
        const parts = line.split(/[,;\t|\-]/).map((p) => p.trim()).filter(Boolean);
        let name = 'Enrolled Student';
        let phone = '';
        let email = '';

        if (parts.length >= 2) {
          const p1Digits = parts[0].replace(/[^0-9]/g, '');
          const p2Digits = parts[1].replace(/[^0-9]/g, '');
          if (p2Digits.length >= 7) {
            name = parts[0];
            phone = parts[1];
            if (parts[2] && parts[2].includes('@')) email = parts[2];
          } else if (p1Digits.length >= 7) {
            phone = parts[0];
            name = parts[1];
          }
        } else if (parts.length === 1) {
          const digits = parts[0].replace(/[^0-9]/g, '');
          if (digits.length >= 7) {
            phone = parts[0];
          } else {
            name = parts[0];
          }
        }

        const cleanPhone = phone.replace(/[^0-9]/g, '');
        if (cleanPhone.length >= 7 && !existingPhones.has(cleanPhone)) {
          existingPhones.add(cleanPhone);
          addedList.push({
            id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            fullName: name,
            phone: phone || cleanPhone,
            studentId: normalizeMobileNumber(phone || cleanPhone) || undefined,
            email: email || undefined,
            enrolledCourseSlug: targetGroup.courseSlug,
            semesterOrYear: targetGroup.academicLevel,
            batchId: targetGroup.id,
            batchName: targetGroup.name || targetGroup.title,
            addedAt: now,
          });
        }
      }
    }

    if (addedList.length > 0) {
      setStudentGroups((prev) => {
        const next = prev.map((g) => {
          if (g.id === groupId) {
            const updatedGroup = { ...g, members: [...g.members, ...addedList], updatedAt: now };
            saveStudentGroupToSupabase(updatedGroup).catch(console.warn);
            return updatedGroup;
          }
          return g;
        });
        try {
          localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
        } catch {}
        return next;
      });
    }

    return addedList.length;
  };

  const importVerifiedInquiriesToGroup = (groupId: string, inquiryIds?: string[]): number => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return 0;
    const now = new Date().toISOString();
    const targetGroup = studentGroups.find((g) => g.id === groupId);
    if (!targetGroup) return 0;

    const existingPhones = new Set(
      targetGroup.members.map((m) => m.phone.replace(/[^0-9]/g, ''))
    );
    const existingRef = new Set(
      targetGroup.members.map((m) => m.referenceNumber).filter(Boolean)
    );

    const candidates = inquiries.filter((inq) => {
      if (inquiryIds && inquiryIds.length > 0) {
        if (!inquiryIds.includes(inq.id)) return false;
      } else {
        if (inq.courseSlug !== targetGroup.courseSlug && inq.status !== 'Verified & Enrolled') {
          return false;
        }
      }
      return (
        !existingPhones.has(inq.phone.replace(/[^0-9]/g, '')) &&
        !existingRef.has(inq.referenceNumber)
      );
    });

    const newMembers: StudentGroupMember[] = candidates.map((inq) => {
      const parsedSubjects =
        inq.enrolledSubjects && inq.enrolledSubjects.length > 0
          ? inq.enrolledSubjects
          : inq.subjectsOfInterest &&
            !/^(all subjects under|general mock series|all offered subjects)/i.test(inq.subjectsOfInterest.trim())
          ? inq.subjectsOfInterest
              .split(/[,|]+/)
              .map((s) => s.replace(/^additional:\s*/i, '').trim())
              .filter(Boolean)
          : undefined;
      return {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fullName: inq.fullName,
        phone: inq.phone,
        email: inq.email,
        studentId: inq.assignedStudentId || normalizeMobileNumber(inq.phone) || undefined,
        referenceNumber: inq.referenceNumber,
        enrolledCourseSlug: inq.courseSlug,
        enrolledSubjects: parsedSubjects,
        semesterOrYear: inq.academicLevel,
        batchId: targetGroup.id,
        batchName: targetGroup.name || targetGroup.title,
        addedAt: now,
        notes: inq.paymentVerified ? 'Payment Verified & Enrolled' : undefined,
      };
    });

    if (newMembers.length > 0) {
      setStudentGroups((prev) => {
        const next = prev.map((g) => {
          if (g.id === groupId) {
            const updatedGroup = { ...g, members: [...g.members, ...newMembers], updatedAt: now };
            saveStudentGroupToSupabase(updatedGroup).catch(console.warn);
            return updatedGroup;
          }
          return g;
        });
        try {
          localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
        } catch {}
        return next;
      });
      const candIds = new Set(candidates.map((c) => c.id));
      const candPhones = candidates.map((c) => c.phone).filter(Boolean);
      setInquiries((prev) => {
        const next = prev.map((inq) => {
          if (candIds.has(inq.id)) {
            const nextInq = {
              ...inq,
              batchId: targetGroup.id,
              batchName: targetGroup.name || targetGroup.title,
              updatedAt: now,
            };
            saveInquiryToSupabase(nextInq).catch(console.warn);
            return nextInq;
          }
          return inq;
        });
        persistInquiriesSafely(next);
        return next;
      });
      setMockTestRegistrations((prev) => {
        let changed = false;
        const next = prev.map((reg) => {
          const matchesCand =
            candidates.some((c) => c.referenceNumber && reg.referenceNumber === c.referenceNumber) ||
            (reg.courseSlug === targetGroup.courseSlug && candPhones.some((p) => mobileMatches(p, reg.phone)));
          if (matchesCand) {
            changed = true;
            const nextReg = {
              ...reg,
              batchId: targetGroup.id,
              batchName: targetGroup.name || targetGroup.title,
              updatedAt: now,
            };
            saveMockRegistrationToSupabase(nextReg).catch(console.warn);
            return nextReg;
          }
          return reg;
        });
        if (changed) {
          try {
            localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }

    return newMembers.length;
  };

  const removeMemberFromGroup = (groupId: string, memberId: string) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    const sourceGroup = studentGroups.find((g) => g.id === groupId);
    const removedMember = sourceGroup?.members.find((m) => m.id === memberId);

    setStudentGroups((prev) => {
      const next = prev.map((g) => {
        if (g.id === groupId) {
          const updatedGroup = {
            ...g,
            members: g.members.filter((m) => m.id !== memberId),
            updatedAt: now,
          };
          saveStudentGroupToSupabase(updatedGroup).catch(console.warn);
          return updatedGroup;
        }
        return g;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });

    if (removedMember) {
      setInquiries((prev) => {
        let changed = false;
        const next = prev.map((inq) => {
          const matches =
            (removedMember.referenceNumber && inq.referenceNumber === removedMember.referenceNumber) ||
            (removedMember.phone && inq.phone && mobileMatches(inq.phone, removedMember.phone));
          if (matches && inq.batchId === groupId) {
            changed = true;
            const nextInq = { ...inq, batchId: undefined, batchName: undefined, updatedAt: now };
            saveInquiryToSupabase(nextInq).catch(console.warn);
            return nextInq;
          }
          return inq;
        });
        if (changed) persistInquiriesSafely(next);
        return next;
      });
      setMockTestRegistrations((prev) => {
        let changed = false;
        const next = prev.map((reg) => {
          const matches =
            (removedMember.referenceNumber && reg.referenceNumber === removedMember.referenceNumber) ||
            (removedMember.phone && reg.phone && mobileMatches(reg.phone, removedMember.phone));
          if (matches && reg.batchId === groupId) {
            changed = true;
            const nextReg = { ...reg, batchId: undefined, batchName: undefined, updatedAt: now };
            saveMockRegistrationToSupabase(nextReg).catch(console.warn);
            return nextReg;
          }
          return reg;
        });
        if (changed) {
          try {
            localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
          } catch {}
        }
        return next;
      });
    }
  };

  const assignInquiryBatch = (
    inquiryId: string,
    batchId: string,
    options?: { replaceOtherCourseBatches?: boolean }
  ) => {
    if (
      (!hasAdminPermission('manageInquiries') && !hasAdminPermission('manageBatches')) ||
      !hasAdminPermission('canCreateAndEdit')
    ) {
      return;
    }
    const now = new Date().toISOString();
    const targetInquiry = inquiries.find((i) => i.id === inquiryId);
    if (!targetInquiry) return;

    const prevBatchId = targetInquiry.batchId;
    const cleanBatchId = batchId && batchId !== 'NONE' && batchId !== 'ALL' ? batchId : '';
    const targetGroup = cleanBatchId ? studentGroups.find((g) => g.id === cleanBatchId) : undefined;
    const targetBatchName = targetGroup ? targetGroup.name || targetGroup.title : undefined;

    setInquiries((prev) => {
      const next = prev.map((inq) => {
        const isTarget = inq.id === inquiryId;
        const isSamePhoneAndCourse =
          Boolean(targetInquiry.phone && inq.phone && mobileMatches(inq.phone, targetInquiry.phone)) &&
          inq.courseSlug === targetInquiry.courseSlug;
        if (!isTarget && !isSamePhoneAndCourse) return inq;
        const notes = inq.adminNotes ? [...inq.adminNotes] : [];
        if (isTarget) {
          notes.push({
            date: new Date().toLocaleDateString(),
            text: targetGroup
              ? `Assigned to batch "${targetBatchName}".`
              : 'Batch assignment cleared (Unassigned).',
            by: currentUser?.name || 'Administrator',
          });
        }
        const updated: AdmissionInquiry = {
          ...inq,
          batchId: targetGroup?.id,
          batchName: targetBatchName,
          adminNotes: notes,
          updatedAt: now,
        };
        saveInquiryToSupabase(updated).catch(console.warn);
        return updated;
      });
      persistInquiriesSafely(next);
      return next;
    });

    // Also update mirrored or same-student MockTestRegistration(s)
    setMockTestRegistrations((prev) => {
      let changed = false;
      const next = prev.map((reg) => {
        const isMirror =
          targetInquiry.id === `inq-${reg.id}` ||
          (targetInquiry.referenceNumber && reg.referenceNumber === targetInquiry.referenceNumber) ||
          (Boolean(targetInquiry.phone && reg.phone && mobileMatches(reg.phone, targetInquiry.phone)) &&
            reg.courseSlug === targetInquiry.courseSlug);
        if (!isMirror) return reg;
        changed = true;
        const nextReg: MockTestRegistration = {
          ...reg,
          batchId: targetGroup?.id,
          batchName: targetBatchName,
          updatedAt: now,
        };
        saveMockRegistrationToSupabase(nextReg).catch(console.warn);
        return nextReg;
      });
      if (changed) {
        try {
          localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
        } catch {}
      }
      return next;
    });

    const parsedSubjects =
      targetInquiry.enrolledSubjects && targetInquiry.enrolledSubjects.length > 0
        ? targetInquiry.enrolledSubjects
        : targetInquiry.subjectsOfInterest &&
          !/^(all subjects under|general mock series|all offered subjects)/i.test(
            targetInquiry.subjectsOfInterest.trim()
          )
        ? targetInquiry.subjectsOfInterest
            .split(/[,|]+/)
            .map((s) => s.replace(/^additional:\s*/i, '').trim())
            .filter(Boolean)
        : undefined;

    const studentMatches = (m: StudentGroupMember) =>
      (targetInquiry.referenceNumber && m.referenceNumber === targetInquiry.referenceNumber) ||
      (targetInquiry.phone && mobileMatches(m.phone, targetInquiry.phone)) ||
      (targetInquiry.assignedStudentId &&
        m.studentId &&
        m.studentId.toLowerCase() === targetInquiry.assignedStudentId.toLowerCase());

    setStudentGroups((prev) => {
      const next = prev.map((g) => {
        const hasMember = g.members.some(studentMatches);
        if (!targetGroup) {
          if (hasMember && (g.id === prevBatchId || g.courseSlug === targetInquiry.courseSlug)) {
            const nextGroup = {
              ...g,
              members: g.members.filter((m) => !studentMatches(m)),
              updatedAt: now,
            };
            saveStudentGroupToSupabase(nextGroup).catch(console.warn);
            return nextGroup;
          }
          return g;
        }

        if (g.id === targetGroup.id) {
          if (hasMember) {
            const nextGroup = {
              ...g,
              members: g.members.map((m) =>
                studentMatches(m) ? { ...m, batchId: g.id, batchName: targetBatchName } : m
              ),
              updatedAt: now,
            };
            saveStudentGroupToSupabase(nextGroup).catch(console.warn);
            return nextGroup;
          }
          const newMember: StudentGroupMember = {
            id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            fullName: targetInquiry.fullName,
            phone: targetInquiry.phone,
            email: targetInquiry.email,
            studentId:
              targetInquiry.assignedStudentId || normalizeMobileNumber(targetInquiry.phone) || undefined,
            referenceNumber: targetInquiry.referenceNumber,
            enrolledCourseSlug: targetInquiry.courseSlug,
            enrolledSubjects: parsedSubjects,
            semesterOrYear: targetInquiry.academicLevel,
            batchId: g.id,
            batchName: targetBatchName,
            addedAt: now,
            notes: targetInquiry.paymentVerified ? 'Payment Verified & Enrolled' : 'Assigned by Admin',
          };
          const nextGroup = {
            ...g,
            members: [newMember, ...g.members],
            updatedAt: now,
          };
          saveStudentGroupToSupabase(nextGroup).catch(console.warn);
          return nextGroup;
        }

        if (
          options?.replaceOtherCourseBatches !== false &&
          hasMember &&
          (g.id === prevBatchId || g.courseSlug === targetInquiry.courseSlug || g.courseSlug === targetGroup.courseSlug)
        ) {
          const nextGroup = {
            ...g,
            members: g.members.filter((m) => !studentMatches(m)),
            updatedAt: now,
          };
          saveStudentGroupToSupabase(nextGroup).catch(console.warn);
          return nextGroup;
        }

        return g;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const assignMockRegistrationBatch = (regId: string, batchId: string) => {
    if (
      (!hasAdminPermission('manageRegisteredStudents') &&
        !hasAdminPermission('manageBatches') &&
        !hasAdminPermission('manageMockTests')) ||
      !hasAdminPermission('canCreateAndEdit')
    ) {
      return;
    }
    const now = new Date().toISOString();
    const targetReg = mockTestRegistrations.find((r) => r.id === regId);
    if (!targetReg) return;

    const prevBatchId = targetReg.batchId;
    const cleanBatchId = batchId && batchId !== 'NONE' && batchId !== 'ALL' ? batchId : '';
    const targetGroup = cleanBatchId ? studentGroups.find((g) => g.id === cleanBatchId) : undefined;
    const targetBatchName = targetGroup ? targetGroup.name || targetGroup.title : undefined;

    setMockTestRegistrations((prev) => {
      const next = prev.map((r) => {
        const isTarget = r.id === regId;
        const isSameStudentCourse =
          Boolean(targetReg.phone && r.phone && mobileMatches(r.phone, targetReg.phone)) &&
          r.courseSlug === targetReg.courseSlug;
        if (!isTarget && !isSameStudentCourse) return r;
        const updated: MockTestRegistration = {
          ...r,
          batchId: targetGroup?.id,
          batchName: targetBatchName,
          updatedAt: now,
        };
        saveMockRegistrationToSupabase(updated).catch(console.warn);
        return updated;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
      } catch {}
      return next;
    });

    // Also update mirrored or same-student AdmissionInquiry (matching phone + courseSlug too, e.g. SSS-ADM-* + MOCK-REG-*)
    setInquiries((prev) => {
      let changed = false;
      const next = prev.map((inq) => {
        const isMirror =
          inq.id === `inq-${regId}` ||
          (targetReg.referenceNumber && inq.referenceNumber === targetReg.referenceNumber) ||
          (Boolean(targetReg.phone && inq.phone && mobileMatches(inq.phone, targetReg.phone)) &&
            inq.courseSlug === targetReg.courseSlug);
        if (!isMirror) return inq;
        changed = true;
        const nextInq: AdmissionInquiry = {
          ...inq,
          batchId: targetGroup?.id,
          batchName: targetBatchName,
          updatedAt: now,
        };
        saveInquiryToSupabase(nextInq).catch(console.warn);
        return nextInq;
      });
      if (changed) persistInquiriesSafely(next);
      return next;
    });

    const regMatches = (m: StudentGroupMember) =>
      (targetReg.referenceNumber && m.referenceNumber === targetReg.referenceNumber) ||
      (targetReg.phone && mobileMatches(m.phone, targetReg.phone)) ||
      (targetReg.studentRollNo &&
        m.studentId &&
        m.studentId.toLowerCase() === targetReg.studentRollNo.toLowerCase());

    setStudentGroups((prev) => {
      const next = prev.map((g) => {
        const hasMember = g.members.some(regMatches);
        if (!targetGroup) {
          if (hasMember && (g.id === prevBatchId || g.courseSlug === targetReg.courseSlug)) {
            const nextGroup = {
              ...g,
              members: g.members.filter((m) => !regMatches(m)),
              updatedAt: now,
            };
            saveStudentGroupToSupabase(nextGroup).catch(console.warn);
            return nextGroup;
          }
          return g;
        }

        if (g.id === targetGroup.id) {
          if (hasMember) {
            const nextGroup = {
              ...g,
              members: g.members.map((m) =>
                regMatches(m) ? { ...m, batchId: g.id, batchName: targetBatchName } : m
              ),
              updatedAt: now,
            };
            saveStudentGroupToSupabase(nextGroup).catch(console.warn);
            return nextGroup;
          }
          const newMember: StudentGroupMember = {
            id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            fullName: targetReg.fullName,
            phone: targetReg.phone,
            email: targetReg.email,
            studentId:
              normalizeMobileNumber(targetReg.phone) || targetReg.studentRollNo || targetReg.referenceNumber,
            referenceNumber: targetReg.referenceNumber,
            enrolledCourseSlug: targetReg.courseSlug,
            enrolledSubjects: targetReg.enrolledSubjects,
            semesterOrYear: targetReg.semesterOrYear,
            batchId: g.id,
            batchName: targetBatchName,
            source: 'Mock Test Registration',
            addedAt: now,
            notes: 'Assigned by Admin',
          };
          const nextGroup = {
            ...g,
            members: [newMember, ...g.members],
            updatedAt: now,
          };
          saveStudentGroupToSupabase(nextGroup).catch(console.warn);
          return nextGroup;
        }

        if (
          hasMember &&
          (g.id === prevBatchId || g.courseSlug === targetReg.courseSlug || g.courseSlug === targetGroup.courseSlug)
        ) {
          const nextGroup = {
            ...g,
            members: g.members.filter((m) => !regMatches(m)),
            updatedAt: now,
          };
          saveStudentGroupToSupabase(nextGroup).catch(console.warn);
          return nextGroup;
        }

        return g;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const moveMemberToBatch = (fromGroupId: string, memberId: string, toGroupId: string) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return;
    if (!toGroupId || fromGroupId === toGroupId) return;
    const now = new Date().toISOString();
    const sourceGroup = studentGroups.find((g) => g.id === fromGroupId);
    const targetGroup = studentGroups.find((g) => g.id === toGroupId);
    if (!sourceGroup || !targetGroup) return;

    const sourceMember = sourceGroup.members.find((m) => m.id === memberId);
    if (!sourceMember) return;

    const targetBatchName = targetGroup.name || targetGroup.title;

    setStudentGroups((prev) => {
      const next = prev.map((g) => {
        if (g.id === fromGroupId) {
          const updatedFrom = {
            ...g,
            members: g.members.filter((m) => m.id !== memberId),
            updatedAt: now,
          };
          saveStudentGroupToSupabase(updatedFrom).catch(console.warn);
          return updatedFrom;
        }
        if (g.id === toGroupId) {
          const alreadyInTarget = g.members.some(
            (m) =>
              (sourceMember.phone && m.phone && mobileMatches(m.phone, sourceMember.phone)) ||
              (sourceMember.studentId &&
                m.studentId &&
                m.studentId.toLowerCase() === sourceMember.studentId.toLowerCase())
          );
          if (alreadyInTarget) return g;
          const movedMember: StudentGroupMember = {
            ...sourceMember,
            batchId: targetGroup.id,
            batchName: targetBatchName,
            enrolledCourseSlug: sourceMember.enrolledCourseSlug || targetGroup.courseSlug,
            addedAt: now,
          };
          const updatedTo = {
            ...g,
            members: [movedMember, ...g.members],
            updatedAt: now,
          };
          saveStudentGroupToSupabase(updatedTo).catch(console.warn);
          return updatedTo;
        }
        return g;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(next));
      } catch {}
      return next;
    });

    // Sync matching inquiries & mock registrations
    setInquiries((prev) => {
      let changed = false;
      const next = prev.map((inq) => {
        const matches =
          (sourceMember.referenceNumber && inq.referenceNumber === sourceMember.referenceNumber) ||
          (sourceMember.phone && inq.phone && mobileMatches(inq.phone, sourceMember.phone));
        if (matches && (inq.batchId === fromGroupId || !inq.batchId || inq.courseSlug === targetGroup.courseSlug)) {
          changed = true;
          const nextInq = {
            ...inq,
            batchId: targetGroup.id,
            batchName: targetBatchName,
            updatedAt: now,
          };
          saveInquiryToSupabase(nextInq).catch(console.warn);
          return nextInq;
        }
        return inq;
      });
      if (changed) persistInquiriesSafely(next);
      return next;
    });

    setMockTestRegistrations((prev) => {
      let changed = false;
      const next = prev.map((reg) => {
        const matches =
          (sourceMember.referenceNumber && reg.referenceNumber === sourceMember.referenceNumber) ||
          (sourceMember.phone && reg.phone && mobileMatches(reg.phone, sourceMember.phone));
        if (matches && (reg.batchId === fromGroupId || !reg.batchId || reg.courseSlug === targetGroup.courseSlug)) {
          changed = true;
          const nextReg = { ...reg, batchId: targetGroup.id, batchName: targetBatchName };
          saveMockRegistrationToSupabase(nextReg).catch(console.warn);
          return nextReg;
        }
        return reg;
      });
      if (changed) {
        try {
          localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
        } catch {}
      }
      return next;
    });
  };

  const sendGroupBroadcast = (
    groupId: string,
    broadcast: {
      title: string;
      message: string;
      urgency?: 'Normal' | 'Urgent' | 'Emergency Alert' | 'Important' | 'Urgent / Exam Alert';
      channels?: ('In-App Notice' | 'WhatsApp' | 'SMS')[];
      sentBy?: string;
      groupId?: string;
      groupTitle?: string;
    }
  ) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    const targetGroup = studentGroups.find((x) => x.id === groupId);
    const newBroadcast: StudentNoticeBroadcast = {
      id: `bc-${Date.now()}`,
      groupId,
      groupTitle: broadcast.groupTitle || targetGroup?.title || targetGroup?.name || 'Academic Batch',
      title: broadcast.title,
      message: broadcast.message,
      urgency: broadcast.urgency || 'Normal',
      channels: broadcast.channels || ['In-App Notice', 'WhatsApp', 'SMS'],
      sentAt: now,
      sentBy: broadcast.sentBy || currentUser?.name || 'Academic Administration',
    };

    setStudentGroups((prev) =>
      prev.map((g) => {
        if (g.id === groupId) {
          return {
            ...g,
            broadcasts: [newBroadcast, ...g.broadcasts],
            updatedAt: now,
          };
        }
        return g;
      })
    );

    if (broadcast.urgency !== 'Normal') {
      const g = studentGroups.find((x) => x.id === groupId);
      addNotice({
        title: `[${g?.title || g?.name || 'Batch Notice'}] ${broadcast.title}`,
        category: 'Class Schedules',
        content: broadcast.message,
        publishDate: new Date().toISOString().split('T')[0],
        important: true,
        published: true,
        targetCourses: g?.courseSlug ? [g.courseSlug] : undefined,
      });
    }
  };

  const deleteGroupBroadcast = (groupId: string, broadcastId: string) => {
    if (!hasAdminPermission('manageBatches') || !hasAdminPermission('canDelete')) return;
    setStudentGroups((prev) =>
      prev.map((g) =>
        g.id === groupId
          ? {
              ...g,
              broadcasts: g.broadcasts.filter((b) => b.id !== broadcastId),
            }
          : g
      )
    );
  };

  const ROOT_ADMIN_IDENTIFIERS = [
    'admin',
    'administrator',
    'sss-admin',
    'admin@shikshyalaya.edu.np',
  ];

  const findMatchingAdminAccount = (
    list: AdminAccount[],
    identifier: string
  ): AdminAccount | undefined => {
    const raw = (identifier || '').trim();
    const clean = raw.toLowerCase();
    if (!clean) return undefined;
    return list.find(
      (acc) =>
        acc.active &&
        (acc.username.trim().toLowerCase() === clean ||
          acc.email.trim().toLowerCase() === clean ||
          (Boolean(acc.phone) && mobileMatches(raw, acc.phone!)))
    );
  };

  const isAdminAccountIdentifier = (identifier: string): boolean => {
    const raw = (identifier || '').trim();
    const clean = raw.toLowerCase();
    if (!clean) return false;
    if (ROOT_ADMIN_IDENTIFIERS.includes(clean)) return true;
    return Boolean(findMatchingAdminAccount(adminAccounts, raw));
  };

  const pullLatestAdminData = () => {
    fetchInquiriesFromSupabase(false).then((remoteInqs) => {
      if (remoteInqs && remoteInqs.length > 0) {
        setInquiries((localInqs) => {
          const merged = mergeInquiryLists(localInqs, remoteInqs);
          persistInquiriesSafely(merged);
          return merged;
        });
      }
    });

    fetchSubmissionsFromSupabase(false).then((remoteSubs) => {
      if (remoteSubs && remoteSubs.length > 0) {
        const deletedSet = getDeletedIdsSet('mockSubmissions');
        setMockTestSubmissions((localSubs) => {
          const map = new Map<string, MockTestSubmission>();
          localSubs.forEach((s) => {
            if (!deletedSet.has(s.id)) map.set(s.id, s);
          });
          remoteSubs.forEach((s) => {
            if (!deletedSet.has(s.id)) map.set(s.id, s);
          });
          return Array.from(map.values());
        });
      }
    });

    fetchMockRegistrationsFromSupabase(false).then((remoteRegs) => {
      if (remoteRegs && remoteRegs.length > 0) {
        setMockTestRegistrations((localRegs) => {
          const merged = mergeRegistrationLists(localRegs, remoteRegs);
          try {
            localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    fetchStudentGroupsFromSupabase().then((remoteGroups) => {
      if (remoteGroups && remoteGroups.length > 0) {
        setStudentGroups((localGroups) => {
          const merged = mergeStudentGroupLists(localGroups, remoteGroups);
          try {
            localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }
    });

    fetchAdminAccountsFromSupabase().then((remoteAdmins) => {
      if (remoteAdmins && remoteAdmins.length > 0) {
        setAdminAccounts((localAdmins) => mergeAdminLists(localAdmins, remoteAdmins));
      }
    });
  };

  // Sync active co-admin permissions live when adminAccounts refreshes from cloud or is edited
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin' || currentUser.id === 'admin-1' || currentUser.isRootAdmin) {
      return;
    }
    const matched = adminAccounts.find((a) => a.id === currentUser.id);
    if (!matched) {
      if (adminAccounts.length > 0 && getDeletedIdsSet('admins').has(currentUser.id)) {
        setCurrentUser(null);
        try {
          localStorage.removeItem(STORAGE_KEYS.AUTH);
        } catch {}
      }
      return;
    }
    if (!matched.active) {
      setCurrentUser(null);
      try {
        localStorage.removeItem(STORAGE_KEYS.AUTH);
      } catch {}
      return;
    }
    const nextPerms = resolveAdminAccountPermissions(matched);
    if (
      JSON.stringify(currentUser.permissions || {}) !== JSON.stringify(nextPerms) ||
      currentUser.name !== matched.name ||
      currentUser.email !== matched.email
    ) {
      const refreshedProfile: UserProfile = {
        ...currentUser,
        name: matched.name,
        email: matched.email,
        phone: matched.phone,
        isRootAdmin: false,
        permissions: nextPerms,
      };
      setCurrentUser(refreshedProfile);
      try {
        localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(refreshedProfile));
      } catch {}
    }
  }, [adminAccounts, currentUser]);

  const loginAsAdmin = async (password?: string, identifier?: string): Promise<boolean> => {
    const cleanPass = (password || '').trim();
    if (!cleanPass) {
      return false;
    }

    const rawId = (identifier || '').trim();
    const cleanId = rawId.toLowerCase();
    const isRootAlias = !cleanId || ROOT_ADMIN_IDENTIFIERS.includes(cleanId);

    const envPass = import.meta.env.VITE_ADMIN_PASSCODE;
    const isRootPassValid =
      cleanPass === 'SSS#Admin2026!' ||
      cleanPass === 'admin123' ||
      (Boolean(envPass) && cleanPass === envPass);

    if (isRootAlias && isRootPassValid) {
      const adminUser: UserProfile = {
        id: 'admin-1',
        email: 'admin@shikshyalaya.edu.np',
        name: 'Primary Super Admin',
        role: 'admin',
        isRootAdmin: true,
        permissions: { ...FULL_ADMIN_PERMISSIONS },
      };
      setCurrentUser(adminUser);
      try {
        localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(adminUser));
      } catch {}
      pullLatestAdminData();
      return true;
    }

    if (!rawId) {
      return false;
    }

    // Match active additional admin locally, falling back to a fresh cloud fetch for cross-device login
    let candidateList = adminAccounts;
    let matchedAdmin = findMatchingAdminAccount(candidateList, rawId);
    if (!matchedAdmin) {
      const remoteAdmins = await fetchAdminAccountsFromSupabase();
      if (remoteAdmins && remoteAdmins.length > 0) {
        candidateList = mergeAdminLists(adminAccounts, remoteAdmins);
        setAdminAccounts(candidateList);
        matchedAdmin = findMatchingAdminAccount(candidateList, rawId);
      }
    }

    if (!matchedAdmin || !matchedAdmin.active) {
      return false;
    }

    const verified = await verifyPassword(
      cleanPass,
      matchedAdmin.passwordSalt,
      matchedAdmin.passwordHash
    );
    if (!verified) {
      return false;
    }

    // Sanitize profile stored in session (never store salt/hash in currentUser or AUTH storage)
    const adminUser: UserProfile = {
      id: matchedAdmin.id,
      email: matchedAdmin.email,
      name: matchedAdmin.name,
      phone: matchedAdmin.phone,
      role: 'admin',
      isRootAdmin: false,
      permissions: resolveAdminAccountPermissions(matchedAdmin),
    };
    setCurrentUser(adminUser);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(adminUser));
    } catch {}
    pullLatestAdminData();
    return true;
  };

  const addAdminAccount = async (data: {
    name: string;
    username: string;
    email: string;
    phone?: string;
    designation?: string;
    password: string;
    active?: boolean;
    permissions?: Partial<AdminPermissions>;
  }): Promise<{ success: boolean; error?: string; account?: AdminAccount }> => {
    if (!hasAdminPermission('manageAdmins')) {
      return {
        success: false,
        error: 'Permission denied: You do not have permission to create administrator accounts.',
      };
    }

    const cleanName = data.name.trim();
    const cleanUsername = data.username.trim().toLowerCase().replace(/\s+/g, '');
    const cleanEmail = data.email.trim().toLowerCase();
    const cleanPhone = (data.phone || '').trim();
    const cleanDesignation = (data.designation || '').trim();
    const cleanPass = data.password.trim();

    if (!cleanName || cleanName.length < 2) {
      return { success: false, error: 'Please enter the administrator full name.' };
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      return { success: false, error: 'Username must be at least 3 characters (no spaces).' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid administrator email address.' };
    }
    if (!cleanPass || cleanPass.length < 6) {
      return { success: false, error: 'Password must be at least 6 characters long.' };
    }
    if (
      ROOT_ADMIN_IDENTIFIERS.includes(cleanUsername) ||
      ROOT_ADMIN_IDENTIFIERS.includes(cleanEmail)
    ) {
      return {
        success: false,
        error: 'That username or email is reserved for the Primary Super Admin.',
      };
    }

    const duplicate = adminAccounts.find(
      (a) =>
        a.username.toLowerCase() === cleanUsername ||
        a.email.toLowerCase() === cleanEmail ||
        (cleanPhone && a.phone && mobileMatches(cleanPhone, a.phone))
    );
    if (duplicate) {
      return {
        success: false,
        error: `An admin with that username, email, or mobile already exists (${duplicate.name}).`,
      };
    }

    const resolvedPermissions = resolveAdminAccountPermissions({
      permissions: data.permissions ?? DEFAULT_NEW_ADMIN_PERMISSIONS,
    });

    const { salt, hash } = await hashPassword(cleanPass);
    const now = new Date().toISOString();
    const newAccount: AdminAccount = {
      id: `admin-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      phone: cleanPhone || undefined,
      designation: cleanDesignation || 'Co-Administrator',
      role: 'admin',
      active: data.active !== undefined ? data.active : true,
      permissions: resolvedPermissions,
      passwordSalt: salt,
      passwordHash: hash,
      createdAt: now,
      updatedAt: now,
      createdBy: currentUser?.name || 'Primary Super Admin',
    };

    const nextList = [newAccount, ...adminAccounts];
    setAdminAccounts(nextList);
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(nextList));
    } catch {}
    await saveAdminAccountsToSupabase(nextList);
    return { success: true, account: newAccount };
  };

  const updateAdminAccount = async (
    id: string,
    updates: {
      name?: string;
      username?: string;
      email?: string;
      phone?: string;
      designation?: string;
      active?: boolean;
      newPassword?: string;
      permissions?: Partial<AdminPermissions>;
    }
  ): Promise<{ success: boolean; error?: string }> => {
    if (!hasAdminPermission('manageAdmins')) {
      return {
        success: false,
        error: 'Permission denied: You do not have permission to modify administrator accounts.',
      };
    }

    const target = adminAccounts.find((a) => a.id === id);
    if (!target) {
      return { success: false, error: 'Administrator account not found.' };
    }

    if (currentUser?.id === id && updates.active === false) {
      return {
        success: false,
        error: 'You cannot suspend your own currently signed-in admin account.',
      };
    }

    const cleanName = updates.name !== undefined ? updates.name.trim() : target.name;
    const cleanUsername =
      updates.username !== undefined
        ? updates.username.trim().toLowerCase().replace(/\s+/g, '')
        : target.username;
    const cleanEmail =
      updates.email !== undefined ? updates.email.trim().toLowerCase() : target.email;
    const cleanPhone =
      updates.phone !== undefined ? updates.phone.trim() : target.phone || '';
    const cleanDesignation =
      updates.designation !== undefined ? updates.designation.trim() : target.designation || '';
    const cleanNewPass = (updates.newPassword || '').trim();

    if (!cleanName || cleanName.length < 2) {
      return { success: false, error: 'Administrator name cannot be empty.' };
    }
    if (!cleanUsername || cleanUsername.length < 3) {
      return { success: false, error: 'Username must be at least 3 characters (no spaces).' };
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return { success: false, error: 'Please enter a valid administrator email address.' };
    }
    if (cleanNewPass && cleanNewPass.length < 6) {
      return { success: false, error: 'New password must be at least 6 characters long.' };
    }
    if (
      ROOT_ADMIN_IDENTIFIERS.includes(cleanUsername) ||
      ROOT_ADMIN_IDENTIFIERS.includes(cleanEmail)
    ) {
      return {
        success: false,
        error: 'That username or email is reserved for the Primary Super Admin.',
      };
    }

    const duplicate = adminAccounts.find(
      (a) =>
        a.id !== id &&
        (a.username.toLowerCase() === cleanUsername ||
          a.email.toLowerCase() === cleanEmail ||
          (cleanPhone && a.phone && mobileMatches(cleanPhone, a.phone)))
    );
    if (duplicate) {
      return {
        success: false,
        error: `Another admin already uses that username, email, or mobile (${duplicate.name}).`,
      };
    }

    let passwordSalt = target.passwordSalt;
    let passwordHash = target.passwordHash;
    if (cleanNewPass) {
      const hashed = await hashPassword(cleanNewPass);
      passwordSalt = hashed.salt;
      passwordHash = hashed.hash;
    }

    const updatedPermissions =
      updates.permissions !== undefined
        ? resolveAdminAccountPermissions({ permissions: updates.permissions })
        : resolveAdminAccountPermissions(target);

    const updatedAccount: AdminAccount = {
      ...target,
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      phone: cleanPhone || undefined,
      designation: cleanDesignation || undefined,
      active: updates.active !== undefined ? updates.active : target.active,
      permissions: updatedPermissions,
      passwordSalt,
      passwordHash,
      updatedAt: new Date().toISOString(),
    };

    const nextList = adminAccounts.map((a) => (a.id === id ? updatedAccount : a));
    setAdminAccounts(nextList);
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(nextList));
    } catch {}
    await saveAdminAccountsToSupabase(nextList);

    if (currentUser?.id === id) {
      const refreshedProfile: UserProfile = {
        id: updatedAccount.id,
        email: updatedAccount.email,
        name: updatedAccount.name,
        phone: updatedAccount.phone,
        role: 'admin',
        isRootAdmin: false,
        permissions: updatedPermissions,
      };
      setCurrentUser(refreshedProfile);
      try {
        localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(refreshedProfile));
      } catch {}
    }

    return { success: true };
  };

  const deleteAdminAccount = async (
    id: string
  ): Promise<{ success: boolean; error?: string }> => {
    if (!hasAdminPermission('manageAdmins')) {
      return {
        success: false,
        error: 'Permission denied: You do not have permission to delete administrator accounts.',
      };
    }
    if (currentUser?.id === id) {
      return {
        success: false,
        error: 'You cannot delete the admin account you are currently signed in with.',
      };
    }
    recordDeletedIds('admins', [id]);
    const nextList = adminAccounts.filter((a) => a.id !== id);
    setAdminAccounts(nextList);
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(nextList));
    } catch {}
    await saveAdminAccountsToSupabase(nextList);
    return { success: true };
  };

  const refreshAdminAccounts = async (): Promise<{ count: number; error?: string }> => {
    const remoteAdmins = await fetchAdminAccountsFromSupabase();
    if (!remoteAdmins) {
      return { count: adminAccounts.length, error: 'No cloud admin team list found yet.' };
    }
    const merged = mergeAdminLists(adminAccounts, remoteAdmins);
    setAdminAccounts(merged);
    try {
      localStorage.setItem(STORAGE_KEYS.ADMINS, JSON.stringify(merged));
    } catch {}
    return { count: merged.length };
  };

  const parseInquirySubjects = (inq?: AdmissionInquiry): string[] | undefined => {
    if (!inq) return undefined;
    if (inq.enrolledSubjects && inq.enrolledSubjects.length > 0) {
      return inq.enrolledSubjects;
    }
    const raw = (inq.subjectsOfInterest || '').trim();
    if (!raw || /^(all subjects under|general mock series|all offered subjects)/i.test(raw)) {
      return undefined;
    }
    const parsed = raw
      .split(/[,|]+/)
      .map((s) => s.replace(/^additional:\s*/i, '').trim())
      .filter(Boolean);
    return parsed.length > 0 ? parsed : undefined;
  };

  const loginAsStudent = (
    studentId: string,
    email: string,
    courseSlugs?: string[],
    studentName?: string,
    enrolledSubjects?: string[]
  ): boolean => {
    const inputClean = (studentId || email || '').trim().toLowerCase();
    const phoneClean = normalizeMobileNumber(studentId || email || '');

    if (!inputClean && phoneClean.length < 7) {
      return false;
    }

    // 1. Check strictly VERIFIED admission inquiries
    const matchedInquiry = inquiries.find(
      (inq) =>
        (inq.status === 'Verified & Enrolled' || Boolean(inq.paymentVerified)) &&
        (mobileMatches(studentId || email, inq.phone) ||
          (inq.assignedStudentId && inq.assignedStudentId.toLowerCase() === inputClean) ||
          (inq.referenceNumber && inq.referenceNumber.toLowerCase() === inputClean) ||
          (inq.email && inq.email.toLowerCase() === inputClean))
    );

    // 2. Check registered mock test candidates
    const matchedMockReg = mockTestRegistrations.find(
      (reg) =>
        mobileMatches(studentId || email, reg.phone) ||
        (reg.referenceNumber && reg.referenceNumber.toLowerCase() === inputClean) ||
        (reg.studentRollNo && reg.studentRollNo.toLowerCase() === inputClean) ||
        (reg.email && reg.email.toLowerCase() === inputClean)
    );

    // 3. Check student group cohort members
    let matchedGroupMember: StudentGroupMember | null = null;
    let matchedGroupCourse = '';
    for (const group of studentGroups) {
      const found = group.members.find(
        (m) =>
          mobileMatches(studentId || email, m.phone) ||
          (m.studentId && m.studentId.toLowerCase() === inputClean) ||
          (m.rollNumber && m.rollNumber.toLowerCase() === inputClean) ||
          (m.referenceNumber && m.referenceNumber.toLowerCase() === inputClean) ||
          (m.email && m.email.toLowerCase() === inputClean)
      );
      if (found) {
        matchedGroupMember = found;
        matchedGroupCourse = group.courseSlug;
        break;
      }
    }

    // 4. Authorized demo explorer accounts
    const isDemoId = [
      'sss-demo-bbm',
      'sss-demo-bbs',
      'sss-demo-mbs',
      'sss-demo-bba',
      'sss-demo-sci',
      'sss-demo-mgmt',
      'sss-demo-pubba',
    ].includes(inputClean);

    // If no real student record matches and not an authorized demo ID, REJECT!
    if (!matchedInquiry && !matchedMockReg && !matchedGroupMember && !isDemoId && (!courseSlugs || courseSlugs.length === 0 || !studentName)) {
      return false;
    }

    // Resolve enrollment
    let enrolled = courseSlugs && courseSlugs.length > 0 ? courseSlugs : undefined;
    let resolvedName = studentName;
    let resolvedId = studentId;

    if (matchedInquiry) {
      if (!enrolled) {
        enrolled = [matchedInquiry.courseSlug];
      }
      if (!resolvedName) {
        resolvedName = matchedInquiry.fullName;
      }
      const inqMobile = normalizeMobileNumber(matchedInquiry.phone);
      resolvedId =
        inqMobile ||
        (!resolvedId || resolvedId.includes('@')
          ? matchedInquiry.assignedStudentId || matchedInquiry.referenceNumber
          : resolvedId);
    } else if (matchedMockReg) {
      if (!enrolled) {
        enrolled = [matchedMockReg.courseSlug];
      }
      if (!resolvedName) {
        resolvedName = matchedMockReg.fullName;
      }
      const regMobile = normalizeMobileNumber(matchedMockReg.phone);
      resolvedId =
        regMobile ||
        (!resolvedId || resolvedId.includes('@')
          ? matchedMockReg.studentRollNo || matchedMockReg.referenceNumber
          : resolvedId);
    } else if (matchedGroupMember) {
      if (!enrolled) {
        enrolled = [matchedGroupMember.enrolledCourseSlug || matchedGroupCourse || 'bbm-tu'];
      }
      if (!resolvedName) {
        resolvedName = matchedGroupMember.fullName;
      }
      const memMobile = normalizeMobileNumber(matchedGroupMember.phone);
      resolvedId =
        memMobile ||
        (!resolvedId || resolvedId.includes('@')
          ? matchedGroupMember.studentId ||
            matchedGroupMember.rollNumber ||
            matchedGroupMember.referenceNumber ||
            matchedGroupMember.id ||
            studentId
          : resolvedId);
    } else if (isDemoId) {
      const demoSlugMap: Record<string, string> = {
        'sss-demo-bbm': 'bbm-tu',
        'sss-demo-bbs': 'bbs-tu',
        'sss-demo-mbs': 'mbs-tu',
        'sss-demo-bba': 'bba-tu',
        'sss-demo-sci': 'plus-two-science',
        'sss-demo-mgmt': 'plus-two-management',
        'sss-demo-pubba': 'bba-pokhara-university',
      };
      const slug = demoSlugMap[inputClean] || 'bbm-tu';
      enrolled = [slug];
      resolvedName = resolvedName || 'Authorized Demo Scholar';
      resolvedId = resolvedId || inputClean.toUpperCase();
    }

    if (!enrolled || enrolled.length === 0) {
      return false;
    }

    const firstSlug = enrolled[0];
    const resolvedEnrolledSubjects =
      enrolledSubjects && enrolledSubjects.length > 0
        ? enrolledSubjects
        : matchedMockReg?.enrolledSubjects && matchedMockReg.enrolledSubjects.length > 0
        ? matchedMockReg.enrolledSubjects
        : parseInquirySubjects(matchedInquiry) ||
          (matchedGroupMember?.enrolledSubjects && matchedGroupMember.enrolledSubjects.length > 0
            ? matchedGroupMember.enrolledSubjects
            : undefined);

    const resolvedPhone =
      matchedInquiry?.phone ||
      matchedMockReg?.phone ||
      matchedGroupMember?.phone ||
      (phoneClean.length >= 7 ? phoneClean : undefined);

    const matchedBatches = studentGroups.filter((g) => {
      if (matchedInquiry?.batchId && g.id === matchedInquiry.batchId) return true;
      if (matchedMockReg?.batchId && g.id === matchedMockReg.batchId) return true;
      return g.members.some(
        (m) =>
          (resolvedPhone && mobileMatches(m.phone, resolvedPhone)) ||
          (matchedInquiry?.referenceNumber && m.referenceNumber === matchedInquiry.referenceNumber) ||
          (matchedMockReg?.referenceNumber && m.referenceNumber === matchedMockReg.referenceNumber) ||
          (resolvedId && m.studentId && m.studentId.toLowerCase() === resolvedId.toLowerCase())
      );
    });

    const resolvedBatchIds = Array.from(
      new Set([
        ...(matchedInquiry?.batchId ? [matchedInquiry.batchId] : []),
        ...(matchedMockReg?.batchId ? [matchedMockReg.batchId] : []),
        ...matchedBatches.map((g) => g.id),
      ])
    );
    const resolvedBatchNames = Array.from(
      new Set([
        ...(matchedInquiry?.batchName ? [matchedInquiry.batchName] : []),
        ...(matchedMockReg?.batchName ? [matchedMockReg.batchName] : []),
        ...matchedBatches.map((g) => g.name || g.title),
      ])
    );

    const user: UserProfile = {
      id: `student-${Date.now()}`,
      email: email || matchedInquiry?.email || matchedMockReg?.email || matchedGroupMember?.email || `${(resolvedId || 'student').toLowerCase()}@shikshyalaya.edu.np`,
      name: resolvedName || 'Enrolled Scholar',
      phone: resolvedPhone,
      role: 'student',
      studentId: normalizeMobileNumber(resolvedPhone) || resolvedId || `SSS-STU-${firstSlug.toUpperCase().slice(0, 3)}-2026`,
      enrolledCourseSlugs: enrolled,
      enrolledSubjects: resolvedEnrolledSubjects,
      batchId: resolvedBatchIds[0],
      batchName: resolvedBatchNames[0],
      batchIds: resolvedBatchIds,
      batchNames: resolvedBatchNames,
    };
    setCurrentUser(user);
    try {
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(user));
    } catch {}
    return true;
  };

  const updateStudentEnrollment = (courseSlugs: string[]) => {
    if (currentUser && currentUser.role === 'student') {
      const updated: UserProfile = {
        ...currentUser,
        enrolledCourseSlugs: courseSlugs,
      };
      setCurrentUser(updated);
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(updated));
    }
  };

  const updateStudentEnrolledSubjects = (subjects: string[]) => {
    if (currentUser && currentUser.role === 'student') {
      const updated: UserProfile = {
        ...currentUser,
        enrolledSubjects: subjects,
      };
      setCurrentUser(updated);
      localStorage.setItem(STORAGE_KEYS.AUTH, JSON.stringify(updated));
    }
  };

  const isStudentEnrolledInCourse = (courseSlug: string): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    return currentUser.enrolledCourseSlugs?.includes(courseSlug) ?? false;
  };

  const normalizeSubjectParts = (raw: string) => {
    const cleaned = (raw || '')
      .replace(/^[A-Z]{2,5}\s*\d{2,4}\s*[:\-–]\s*/i, '')
      .replace(/&/g, ' and ')
      .replace(/\s+/g, ' ')
      .trim()
      .toLowerCase();
    const parenMatches = Array.from(cleaned.matchAll(/\(([^)]+)\)/g)).map((m) => m[1].trim());
    const base = cleaned.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
    const partNums = cleaned.match(/\b(i|ii|iii|iv|1|2|3|4|11|12)\b/g) || [];
    return { full: cleaned, base, parenMatches, partNums };
  };

  const subjectsMatch = (enrolled: string, target: string): boolean => {
    const e = normalizeSubjectParts(enrolled);
    const t = normalizeSubjectParts(target);
    if (!e.full || !t.full) return false;

    if (e.full === t.full || e.base === t.base) return true;
    if (t.parenMatches.some((p) => p === e.full || p === e.base)) return true;
    if (e.parenMatches.some((p) => p === t.full || p === t.base)) return true;

    // Prevent Grade 11 vs Grade 12 or Part I vs Part II cross-leakage
    if (e.partNums.length > 0 && t.partNums.length > 0 && e.partNums.join(',') !== t.partNums.join(',')) {
      return false;
    }

    // Allow suffix qualifier match (e.g. "Business Statistics" -> "Business Statistics & Data Analysis (PU)")
    // only when the enrolled subject starts the target base at a word boundary
    if (
      e.base.length >= 6 &&
      (t.base.startsWith(`${e.base} `) || t.base.startsWith(`${e.base}:`))
    ) {
      return true;
    }
    if (
      t.base.length >= 6 &&
      (e.base.startsWith(`${t.base} `) || e.base.startsWith(`${t.base}:`))
    ) {
      return true;
    }
    return false;
  };

  const isStudentEnrolledInSubject = (courseSlug: string, subjectName: string): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (!currentUser.enrolledCourseSlugs?.includes(courseSlug)) return false;
    // If student has specific enrolledSubjects restriction:
    if (currentUser.enrolledSubjects && currentUser.enrolledSubjects.length > 0) {
      if (!subjectName || !subjectName.trim()) return false;
      return currentUser.enrolledSubjects.some((s) => subjectsMatch(s, subjectName));
    }
    // If no specific subject restriction list was attached, user can view the enrolled course's subjects
    return true;
  };

  const normalizeBatchLabel = (value?: string): string =>
    (value || '').trim().toLowerCase().replace(/\s+/g, ' ');

  const resolveStudentBatchContext = (user: UserProfile | null) => {
    if (!user || user.role !== 'student') {
      return {
        groups: [] as StudentGroup[],
        batchIds: [] as string[],
        batchNames: [] as string[],
        normalizedBatchNames: new Set<string>(),
        resolvedPhone: undefined as string | undefined,
      };
    }

    const phones = new Set<string>();
    const ids = new Set<string>();
    const emails = new Set<string>();

    const addPhone = (p?: string) => {
      const clean = normalizeMobileNumber(p);
      if (clean.length >= 7) phones.add(clean);
    };
    const addId = (id?: string) => {
      const clean = (id || '').trim().toLowerCase();
      if (clean && !clean.includes('@')) ids.add(clean);
    };
    const addEmail = (em?: string) => {
      const clean = (em || '').trim().toLowerCase();
      if (clean && clean.includes('@') && !clean.endsWith('@student.shikshyalaya.edu.np')) {
        emails.add(clean);
      }
    };

    addPhone(user.phone);
    addPhone(user.studentId);
    addId(user.studentId);
    addEmail(user.email);

    const recordMatches = (rec: {
      phone?: string;
      studentId?: string;
      assignedStudentId?: string;
      referenceNumber?: string;
      rollNumber?: string;
      studentRollNo?: string;
      email?: string;
    }) => {
      if (rec.phone) {
        for (const p of phones) {
          if (mobileMatches(rec.phone, p)) return true;
        }
      }
      const candidates = [
        rec.studentId,
        rec.assignedStudentId,
        rec.referenceNumber,
        rec.rollNumber,
        rec.studentRollNo,
      ];
      for (const c of candidates) {
        const clean = (c || '').trim().toLowerCase();
        if (clean && ids.has(clean)) return true;
      }
      if (rec.email) {
        const em = rec.email.trim().toLowerCase();
        if (em && emails.has(em)) return true;
      }
      return false;
    };

    // Two-pass expansion so SSS-ADM-* <-> mobile <-> MOCK-REG-* <-> group member all cross-link
    for (let pass = 0; pass < 2; pass++) {
      inquiries.forEach((inq) => {
        if (!recordMatches(inq)) return;
        addPhone(inq.phone);
        addId(inq.assignedStudentId);
        addId(inq.referenceNumber);
        addEmail(inq.email);
      });
      mockTestRegistrations.forEach((reg) => {
        if (!recordMatches(reg)) return;
        addPhone(reg.phone);
        addId(reg.referenceNumber);
        addId(reg.studentRollNo);
        addEmail(reg.email);
      });
      studentGroups.forEach((g) => {
        g.members.forEach((m) => {
          if (!recordMatches(m)) return;
          addPhone(m.phone);
          addId(m.studentId);
          addId(m.rollNumber);
          addId(m.referenceNumber);
          addEmail(m.email);
        });
      });
    }

    const matchedGroupIds = new Set<string>();
    const directBatchIds = new Set<string>();
    const directBatchNames = new Set<string>();
    const normalizedBatchNames = new Set<string>();

    const recordBatch = (bId?: string, bName?: string) => {
      if (bId && bId !== 'ALL' && bId !== 'NONE') {
        matchedGroupIds.add(bId);
        directBatchIds.add(bId);
      }
      if (bName && bName.trim()) {
        const trimmed = bName.trim();
        directBatchNames.add(trimmed);
        normalizedBatchNames.add(normalizeBatchLabel(trimmed));
      }
    };

    let hasLiveStudentRecord = false;

    studentGroups.forEach((g) => {
      const matchedMembers = g.members.filter((m) => recordMatches(m));
      if (matchedMembers.length > 0) {
        hasLiveStudentRecord = true;
        recordBatch(g.id, g.name || g.title);
        matchedMembers.forEach((m) => recordBatch(m.batchId, m.batchName));
      }
    });

    inquiries.forEach((inq) => {
      if (!recordMatches(inq)) return;
      hasLiveStudentRecord = true;
      recordBatch(inq.batchId, inq.batchName);
    });

    mockTestRegistrations.forEach((reg) => {
      if (!recordMatches(reg)) return;
      hasLiveStudentRecord = true;
      recordBatch(reg.batchId, reg.batchName);
    });

    if (matchedGroupIds.size === 0 && !hasLiveStudentRecord) {
      const fromIds = user.batchIds || (user.batchId ? [user.batchId] : []);
      const fromNames = user.batchNames || (user.batchName ? [user.batchName] : []);
      fromIds.forEach((id) => recordBatch(id, undefined));
      fromNames.forEach((n) => recordBatch(undefined, n));
    }

    const groups = studentGroups.filter((g) => {
      if (matchedGroupIds.has(g.id)) return true;
      const gNameNorm = normalizeBatchLabel(g.name || g.title);
      const gTitleNorm = normalizeBatchLabel(g.title);
      return (
        (Boolean(gNameNorm) && normalizedBatchNames.has(gNameNorm)) ||
        (Boolean(gTitleNorm) && normalizedBatchNames.has(gTitleNorm))
      );
    });

    groups.forEach((g) => recordBatch(g.id, g.name || g.title));

    const firstResolvedPhone = user.phone || Array.from(phones)[0];

    return {
      groups,
      batchIds: Array.from(directBatchIds),
      batchNames: Array.from(directBatchNames),
      normalizedBatchNames,
      resolvedPhone: firstResolvedPhone,
    };
  };

  // Automatically keep active student session enriched with resolved mobile & live batch assignments
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'student') return;
    const ctx = resolveStudentBatchContext(currentUser);
    const nextPhone = currentUser.phone || ctx.resolvedPhone;
    const nextBatchIds = ctx.batchIds;
    const nextBatchNames = ctx.batchNames;

    const prevIdsKey = (currentUser.batchIds || (currentUser.batchId ? [currentUser.batchId] : [])).join('|');
    const nextIdsKey = nextBatchIds.join('|');
    const prevNamesKey = (currentUser.batchNames || (currentUser.batchName ? [currentUser.batchName] : [])).join('|');
    const nextNamesKey = nextBatchNames.join('|');

    if (
      nextPhone !== currentUser.phone ||
      nextIdsKey !== prevIdsKey ||
      nextNamesKey !== prevNamesKey
    ) {
      setCurrentUser((prev) => {
        if (!prev || prev.role !== 'student') return prev;
        return {
          ...prev,
          phone: nextPhone || prev.phone,
          batchId: nextBatchIds[0],
          batchName: nextBatchNames[0],
          batchIds: nextBatchIds,
          batchNames: nextBatchNames,
        };
      });
    }
  }, [currentUser, inquiries, mockTestRegistrations, studentGroups]);

  const getStudentLiveBatches = (): StudentGroup[] => {
    return resolveStudentBatchContext(currentUser).groups;
  };

  const getStudentLiveBatchIds = (): string[] => {
    return resolveStudentBatchContext(currentUser).batchIds;
  };

  const isStudentAllowedMaterial = (material: StudyMaterial): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (!isStudentEnrolledInSubject(material.courseSlug, material.subject)) return false;
    // Common material (no specific batch set or explicitly All Batches)
    if (!material.batchId || material.batchId === 'ALL') return true;

    const ctx = resolveStudentBatchContext(currentUser);
    if (ctx.batchIds.includes(material.batchId)) return true;
    if (material.batchName) {
      const targetName = normalizeBatchLabel(material.batchName);
      if (targetName && ctx.normalizedBatchNames.has(targetName)) {
        return true;
      }
    }
    return false;
  };

  const isStudentAllowedMockTest = (test: MockTest): boolean => {
    if (!currentUser) return false;
    if (currentUser.role === 'admin') return true;
    if (!isStudentEnrolledInSubject(test.courseSlug, test.subject)) return false;
    if (!test.batchId || test.batchId === 'ALL') return true;

    const ctx = resolveStudentBatchContext(currentUser);
    if (ctx.batchIds.includes(test.batchId)) return true;
    if (test.batchName) {
      const targetName = normalizeBatchLabel(test.batchName);
      if (targetName && ctx.normalizedBatchNames.has(targetName)) {
        return true;
      }
    }
    return false;
  };

  const isStudentBatchRestricted = (material: StudyMaterial): boolean => {
    if (!currentUser || currentUser.role !== 'student') return false;
    if (!isStudentEnrolledInSubject(material.courseSlug, material.subject)) return false;
    if (!material.batchId || material.batchId === 'ALL') return false;
    return !isStudentAllowedMaterial(material);
  };

  const registerForMockTest = (
    data: Omit<MockTestRegistration, 'id' | 'referenceNumber' | 'status' | 'createdAt'>
  ): MockTestRegistration => {
    const id = `mockreg-${Date.now()}`;
    const rand = Math.floor(1000 + Math.random() * 9000);
    const referenceNumber = `MOCK-REG-2026-${rand}`;
    const cleanBatchId =
      data.batchId && data.batchId !== 'NONE' && data.batchId !== 'ALL' ? data.batchId : undefined;
    const matchedBatch = cleanBatchId ? studentGroups.find((g) => g.id === cleanBatchId) : undefined;
    const resolvedBatchName = matchedBatch
      ? matchedBatch.name || matchedBatch.title
      : cleanBatchId
      ? data.batchName
      : undefined;

    const newReg: MockTestRegistration = {
      ...data,
      batchId: cleanBatchId,
      batchName: resolvedBatchName,
      id,
      referenceNumber,
      status: 'Registered',
      createdAt: new Date().toISOString(),
    };

    setMockTestRegistrations((prev) => {
      const next = [newReg, ...prev];
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
      } catch {}
      return next;
    });

    // Save to Supabase cloud table
    saveMockRegistrationToSupabase(newReg).catch(console.warn);

    // If a batch was selected, also enroll into that batch group
    if (matchedBatch) {
      const now = newReg.createdAt;
      const newMember: StudentGroupMember = {
        id: `mem-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        fullName: newReg.fullName,
        phone: newReg.phone,
        email: newReg.email,
        studentId: normalizeMobileNumber(newReg.phone) || newReg.studentRollNo || newReg.referenceNumber,
        referenceNumber: newReg.referenceNumber,
        enrolledCourseSlug: newReg.courseSlug,
        enrolledSubjects: newReg.enrolledSubjects,
        semesterOrYear: newReg.semesterOrYear,
        batchId: matchedBatch.id,
        batchName: resolvedBatchName,
        source: 'Mock Test Registration',
        addedAt: now,
      };
      setStudentGroups((prev) =>
        prev.map((g) => {
          if (g.id !== matchedBatch.id) return g;
          const exists = g.members.some(
            (m) =>
              (m.phone && mobileMatches(m.phone, newReg.phone)) ||
              m.referenceNumber === newReg.referenceNumber
          );
          if (exists) return g;
          const updatedGroup = { ...g, members: [newMember, ...g.members], updatedAt: now };
          saveStudentGroupToSupabase(updatedGroup).catch(console.warn);
          return updatedGroup;
        })
      );
    }

    // Broadcast across windows / tabs
    try {
      window.dispatchEvent(new CustomEvent('mock_test_registered', { detail: newReg }));
    } catch {}

    // Mirror to inquiries stream so admin gets instant visibility in all tabs/views
    const mirroredInquiry: AdmissionInquiry = {
      id: `inq-${newReg.id}`,
      referenceNumber: newReg.referenceNumber,
      fullName: newReg.fullName,
      email: newReg.email || `${newReg.phone}@student.shikshyalaya.edu.np`,
      phone: newReg.phone,
      courseSlug: newReg.courseSlug,
      courseName: newReg.courseName,
      courseType: newReg.courseType || 'New Course',
      academicLevel: newReg.semesterOrYear || '1st Year',
      subjectsOfInterest: (newReg.enrolledSubjects && newReg.enrolledSubjects.length > 0)
        ? newReg.enrolledSubjects.join(', ')
        : 'General Mock Series',
      preferredMode: (newReg.preferredMode?.includes('Offline') ? 'Offline' : newReg.preferredMode?.includes('Hybrid') ? 'Hybrid' : 'Online') as any,
      preferredShift: ((newReg.shift || '').toLowerCase().includes('evening') ? 'Evening' : (newReg.shift || '').toLowerCase().includes('day') ? 'Day' : 'Morning') as any,
      batchId: cleanBatchId,
      batchName: resolvedBatchName,
      message: `Candidate registered for Mock Examination Series (${newReg.shift || 'General Shift'}) with subjects: ${(newReg.enrolledSubjects || []).join(', ')}.`,
      status: 'New',
      adminNotes: [
        {
          date: new Date().toLocaleDateString(),
          text: `Candidate registered for Mock Examination Series (${newReg.shift || 'General Shift'})${resolvedBatchName ? ` • Batch: ${resolvedBatchName}` : ''} with subjects: ${(newReg.enrolledSubjects || []).join(', ')}.`,
          by: 'Mock Test Registration Portal',
        },
      ],
      createdAt: newReg.createdAt,
      updatedAt: newReg.createdAt,
    };

    setInquiries((prev) => {
      const nextInqs = [mirroredInquiry, ...prev];
      persistInquiriesSafely(nextInqs);
      return nextInqs;
    });
    saveInquiryToSupabase(mirroredInquiry).catch(console.warn);

    return newReg;
  };

  const updateMockTestRegistrationStatus = (id: string, status: MockTestRegistration['status']) => {
    if (
      (!hasAdminPermission('manageRegisteredStudents') && !hasAdminPermission('manageMockTests')) ||
      !hasAdminPermission('canCreateAndEdit')
    ) {
      return;
    }
    setMockTestRegistrations((prev) => {
      const next = prev.map((r) => (r.id === id ? { ...r, status } : r));
      const target = next.find((r) => r.id === id);
      if (target) {
        saveMockRegistrationToSupabase(target).catch(console.warn);
      }
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const deleteMockTestRegistration = (id: string) => {
    if (
      (!hasAdminPermission('manageRegisteredStudents') && !hasAdminPermission('manageMockTests')) ||
      !hasAdminPermission('canDelete')
    ) {
      return;
    }
    recordDeletedIds('mockRegistrations', [id]);
    setMockTestRegistrations((prev) => {
      const next = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
    deleteMockRegistrationFromSupabase(id).catch(console.warn);
  };

  const clearAllMockTestRegistrations = () => {
    if (
      (!hasAdminPermission('manageRegisteredStudents') && !hasAdminPermission('manageMockTests')) ||
      !hasAdminPermission('canDelete')
    ) {
      return;
    }
    recordDeletedIds('mockRegistrations', mockTestRegistrations.map((r) => r.id));
    setMockTestRegistrations([]);
    try {
      localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify([]));
    } catch {}
    clearAllMockRegistrationsFromSupabase().catch(console.warn);
  };

  const refreshMockRegistrations = async () => {
    try {
      const remote = await fetchMockRegistrationsFromSupabase();
      if (remote && remote.length > 0) {
        setMockTestRegistrations((localRegs) => {
          const merged = mergeRegistrationLists(localRegs, remote);
          try {
            localStorage.setItem(STORAGE_KEYS.MOCK_REGISTRATIONS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }

      const remoteGroups = await fetchStudentGroupsFromSupabase();
      if (remoteGroups && remoteGroups.length > 0) {
        setStudentGroups((localGroups) => {
          const merged = mergeStudentGroupLists(localGroups, remoteGroups);
          try {
            localStorage.setItem(STORAGE_KEYS.GROUPS, JSON.stringify(merged));
          } catch {}
          return merged;
        });
      }

      const remoteInqs = await fetchInquiriesFromSupabase(false);
      if (remoteInqs && remoteInqs.length > 0) {
        setInquiries((localInqs) => {
          const merged = mergeInquiryLists(localInqs, remoteInqs);
          persistInquiriesSafely(merged);
          return merged;
        });
      }
    } catch (e) {
      console.warn('Failed to refresh registrations from cloud:', e);
    }
  };

  const logout = () => {
    setCurrentUser(null);
    try {
      localStorage.removeItem(STORAGE_KEYS.AUTH);
      sessionStorage.clear();
      // Remove any temporary student search queries or cached session tokens
      localStorage.removeItem('shikshyalaya_student_session');
      localStorage.removeItem('shikshyalaya_last_lookup_roll');
      localStorage.removeItem('shikshyalaya_recent_submission_ref');
    } catch (e) {
      console.warn('Error clearing session storage on logout:', e);
    }
  };

  const addMockTest = (testData: Partial<MockTest>): MockTest => {
    const newTest: MockTest = {
      id: `mock-${Date.now()}`,
      title: testData.title || 'Untitled Mock Test',
      courseSlug: testData.courseSlug || 'bbs-tu',
      courseName: testData.courseName || 'BBS – TU',
      courseType: testData.courseType || 'New Course',
      semesterOrYear: testData.semesterOrYear || '1st Year',
      subject: testData.subject || 'General Subject',
      subjectCode: testData.subjectCode || '',
      batchId: testData.batchId || 'ALL',
      batchName:
        testData.batchId && testData.batchId !== 'ALL'
          ? testData.batchName
          : undefined,
      examDate: testData.examDate || new Date().toISOString().split('T')[0],
      startTime: testData.startTime || '07:00 AM',
      durationMinutes: Number(testData.durationMinutes) || 180,
      fullMarks: Number(testData.fullMarks) || 100,
      passMarks: Number(testData.passMarks) || 35,
      instructions:
        testData.instructions && testData.instructions.length > 0
          ? testData.instructions
          : [
              'All answers must be handwritten on clear blank sheets.',
              'All working notes and rough calculations must be clearly shown.',
              'Scan pages systematically and upload before the countdown timer hits 00:00:00.',
              'Late uploads will be flagged automatically for examiner review.',
            ],
      questionPaperUrl: testData.questionPaperUrl,
      questionPaperName: testData.questionPaperName || 'Question_Paper.pdf',
      questionPaperSize: testData.questionPaperSize || '1.2 MB',
      questionText: testData.questionText || '',
      modelAnswerUrl: testData.modelAnswerUrl,
      status: testData.status || 'Live / In-Progress',
      published: testData.published !== undefined ? testData.published : true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) {
      return newTest;
    }
    setMockTests((prev) => [newTest, ...prev]);
    return newTest;
  };

  const updateMockTest = (id: string, updates: Partial<MockTest>) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    setMockTests((prev) =>
      prev.map((t) =>
        t.id === id
          ? {
              ...t,
              ...updates,
              batchId: updates.batchId !== undefined ? updates.batchId || 'ALL' : t.batchId,
              batchName:
                updates.batchId !== undefined
                  ? updates.batchId && updates.batchId !== 'ALL'
                    ? updates.batchName
                    : undefined
                  : t.batchName,
              updatedAt: new Date().toISOString(),
            }
          : t
      )
    );
  };

  const deleteMockTest = (id: string) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('mockTests', [id]);
    const removedSubs = mockTestSubmissions.filter((s) => s.mockTestId === id).map((s) => s.id);
    recordDeletedIds('mockSubmissions', removedSubs);
    deleteMockTestFromSupabase(id).catch(console.warn);
    setMockTests((prev) => {
      const next = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(next));
      } catch {}
      return next;
    });
    setMockTestSubmissions((prev) => {
      const next = prev.filter((s) => s.mockTestId !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_SUBMISSIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllMockTests = () => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('mockTests', mockTests.map((t) => t.id));
    clearAllMockTestsFromSupabase().catch(console.warn);
    setMockTests([]);
    try {
      localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify([]));
    } catch {}
  };

  const deleteMockTestSubmission = (id: string) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('mockSubmissions', [id]);
    deleteMockSubmissionFromSupabase(id).catch(console.warn);
    setMockTestSubmissions((prev) => {
      const next = prev.filter((s) => s.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_SUBMISSIONS, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const clearAllMockTestSubmissions = () => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canDelete')) return;
    recordDeletedIds('mockSubmissions', mockTestSubmissions.map((s) => s.id));
    clearAllMockSubmissionsFromSupabase().catch(console.warn);
    setMockTestSubmissions([]);
    try {
      localStorage.setItem(STORAGE_KEYS.MOCK_SUBMISSIONS, JSON.stringify([]));
    } catch {}
  };

  const togglePublishMockTest = (id: string) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    setMockTests((prev) =>
      prev.map((t) => (t.id === id ? { ...t, published: !t.published, updatedAt: new Date().toISOString() } : t))
    );
  };

  const startMockExamTimer = (
    id: string,
    options?: { scheduledStartTime?: string; durationMinutes?: number; uploadGraceMinutes?: number }
  ) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    const isScheduledFuture = Boolean(
      options?.scheduledStartTime && new Date(options.scheduledStartTime).getTime() > Date.now()
    );
    const timerStatus = isScheduledFuture ? 'scheduled' : 'live';

    setMockTests((prev) => {
      const next = prev.map((t) => {
        if (t.id === id) {
          const updated: MockTest = {
            ...t,
            durationMinutes: options?.durationMinutes || t.durationMinutes || 180,
            uploadGraceMinutes:
              options?.uploadGraceMinutes !== undefined ? options.uploadGraceMinutes : (t.uploadGraceMinutes ?? 15),
            scheduledStartTime: options?.scheduledStartTime || t.scheduledStartTime,
            liveExamStartedAt: isScheduledFuture ? undefined : now,
            extendedMinutes: 0,
            extensionReason: undefined,
            concludedAt: undefined,
            timerStatus,
            status: isScheduledFuture ? 'Upcoming' : 'Live / In-Progress',
            updatedAt: now,
          };
          return updated;
        }
        return t;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      window.dispatchEvent(
        new CustomEvent('mock_test_timer_changed', {
          detail: {
            testId: id,
            updates: {
              liveExamStartedAt: isScheduledFuture ? undefined : now,
              scheduledStartTime: options?.scheduledStartTime,
              timerStatus,
              status: isScheduledFuture ? 'Upcoming' : 'Live / In-Progress',
              concludedAt: undefined,
            },
          },
        })
      );
    } catch {}
  };

  const extendMockExamTimer = (id: string, extraMinutes: number, reason?: string) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    setMockTests((prev) => {
      const next = prev.map((t) => {
        if (t.id === id) {
          const currentExt = t.extendedMinutes || 0;
          const nextExt = currentExt + extraMinutes;
          const extensionReason =
            reason || `Admin extended upload window by +${extraMinutes} mins for students.`;
          const updated: MockTest = {
            ...t,
            extendedMinutes: nextExt,
            extensionReason,
            concludedAt: undefined,
            timerStatus: 'upload_grace',
            status: 'Live / In-Progress',
            updatedAt: now,
          };
          return updated;
        }
        return t;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      window.dispatchEvent(
        new CustomEvent('mock_test_timer_changed', {
          detail: {
            testId: id,
            updates: {
              extendedMinutes: extraMinutes,
              extensionReason: reason || `Admin extended upload window by +${extraMinutes} mins.`,
              timerStatus: 'upload_grace',
              concludedAt: undefined,
            },
          },
        })
      );
    } catch {}
  };

  const concludeMockExamTimer = (id: string) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    setMockTests((prev) => {
      const next = prev.map((t) => {
        if (t.id === id) {
          const updated: MockTest = {
            ...t,
            concludedAt: now,
            timerStatus: 'concluded',
            status: 'Evaluation Closed',
            updatedAt: now,
          };
          return updated;
        }
        return t;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      window.dispatchEvent(
        new CustomEvent('mock_test_timer_changed', {
          detail: {
            testId: id,
            updates: {
              concludedAt: now,
              timerStatus: 'concluded',
              status: 'Evaluation Closed',
            },
          },
        })
      );
    } catch {}
  };

  const resetMockExamTimer = (id: string) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    const now = new Date().toISOString();
    setMockTests((prev) => {
      const next = prev.map((t) => {
        if (t.id === id) {
          const updated: MockTest = {
            ...t,
            scheduledStartTime: undefined,
            liveExamStartedAt: undefined,
            extendedMinutes: 0,
            extensionReason: undefined,
            concludedAt: undefined,
            timerStatus: 'idle',
            status: 'Upcoming',
            updatedAt: now,
          };
          return updated;
        }
        return t;
      });
      try {
        localStorage.setItem(STORAGE_KEYS.MOCK_TESTS, JSON.stringify(next));
      } catch {}
      return next;
    });

    try {
      window.dispatchEvent(
        new CustomEvent('mock_test_timer_changed', {
          detail: {
            testId: id,
            updates: {
              timerStatus: 'idle',
              status: 'Upcoming',
            },
          },
        })
      );
    } catch {}
  };

  const submitMockTestAnswer = (
    submission: Omit<MockTestSubmission, 'id' | 'submittedAt'>
  ): { success: boolean; submissionId: string; message: string } => {
    const id = `sub-${Date.now()}`;
    const newSubmission: MockTestSubmission = {
      ...submission,
      id,
      submittedAt: new Date().toISOString(),
      evaluationStatus: 'Submitted',
    };
    setMockTestSubmissions((prev) => [newSubmission, ...prev]);
    saveMockSubmissionToSupabase(newSubmission).catch(console.warn);
    return {
      success: true,
      submissionId: id,
      message: 'Your answer sheet has been successfully uploaded and queued for examiner review.',
    };
  };

  const gradeMockTestSubmission = (
    submissionId: string,
    gradeData: {
      marksObtained: number;
      evaluationStatus: 'Submitted' | 'Under Review' | 'Evaluated';
      feedbackRemarks?: string;
      evaluatedBy?: string;
      evaluatedPaperUrl?: string;
      evaluatedPaperName?: string;
    }
  ) => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) return;
    setMockTestSubmissions((prev) =>
      prev.map((s) => {
        if (s.id === submissionId) {
          const updated = {
            ...s,
            marksObtained: gradeData.marksObtained,
            evaluationStatus: gradeData.evaluationStatus,
            feedbackRemarks: gradeData.feedbackRemarks,
            evaluatedBy: gradeData.evaluatedBy || 'Teacher / Examiner',
            evaluatedAt: new Date().toISOString(),
            evaluatedPaperUrl: gradeData.evaluatedPaperUrl || s.evaluatedPaperUrl,
            evaluatedPaperName: gradeData.evaluatedPaperName || s.evaluatedPaperName,
          };
          saveMockSubmissionToSupabase(updated).catch(console.warn);
          return updated;
        }
        return s;
      })
    );
  };

  const uploadMockTestResult = (resultData: {
    mockTestId: string;
    studentId: string;
    studentName: string;
    rollNumber?: string;
    studentEmail?: string;
    studentPhone?: string;
    marksObtained: number;
    feedbackRemarks: string;
    evaluatedBy: string;
    answerFileName?: string;
    isLateSubmission?: boolean;
    evaluatedPaperUrl?: string;
    evaluatedPaperName?: string;
  }): { success: boolean; message: string } => {
    if (!hasAdminPermission('manageMockTests') || !hasAdminPermission('canCreateAndEdit')) {
      return { success: false, message: 'Permission denied: Mock Test editing access is required.' };
    }
    const targetTest = mockTests.find((t) => t.id === resultData.mockTestId);
    const existingIndex = mockTestSubmissions.findIndex(
      (s) =>
        s.mockTestId === resultData.mockTestId &&
        (s.studentId.trim().toLowerCase() === resultData.studentId.trim().toLowerCase() ||
          (resultData.rollNumber && s.rollNumber?.trim().toLowerCase() === resultData.rollNumber.trim().toLowerCase()))
    );

    if (existingIndex >= 0) {
      let updatedItem: MockTestSubmission | null = null;
      setMockTestSubmissions((prev) => {
        const copy = [...prev];
        const updated = {
          ...copy[existingIndex],
          marksObtained: resultData.marksObtained,
          feedbackRemarks: resultData.feedbackRemarks,
          evaluatedBy: resultData.evaluatedBy,
          evaluationStatus: 'Evaluated' as const,
          evaluatedAt: new Date().toISOString(),
          evaluatedPaperUrl: resultData.evaluatedPaperUrl || copy[existingIndex].evaluatedPaperUrl,
          evaluatedPaperName: resultData.evaluatedPaperName || copy[existingIndex].evaluatedPaperName,
        };
        copy[existingIndex] = updated;
        updatedItem = updated;
        return copy;
      });
      if (updatedItem) {
        saveMockSubmissionToSupabase(updatedItem).catch(console.warn);
      }
      return { success: true, message: `Marks and examiner feedback updated for ${resultData.studentName}.` };
    }

    const newSub: MockTestSubmission = {
      id: `res-${Date.now()}`,
      mockTestId: resultData.mockTestId,
      mockTestTitle: targetTest?.title || 'Mock Examination',
      courseSlug: targetTest?.courseSlug || 'bbs-tu',
      studentId: resultData.studentId,
      studentName: resultData.studentName,
      studentEmail: resultData.studentEmail || `${resultData.studentId.toLowerCase()}@shikshyalaya.edu.np`,
      studentPhone: resultData.studentPhone || '98XXXXXXXX',
      rollNumber: resultData.rollNumber || resultData.studentId,
      submittedAt: new Date().toISOString(),
      timeTakenSeconds: (targetTest?.durationMinutes || 180) * 60,
      isLateSubmission: resultData.isLateSubmission || false,
      answerFileName: resultData.answerFileName || 'Student_Answer_Sheet.pdf',
      answerFileSize: '2.4 MB',
      marksObtained: resultData.marksObtained,
      evaluationStatus: 'Evaluated',
      evaluatedBy: resultData.evaluatedBy,
      evaluatedAt: new Date().toISOString(),
      feedbackRemarks: resultData.feedbackRemarks,
      evaluatedPaperUrl: resultData.evaluatedPaperUrl,
      evaluatedPaperName: resultData.evaluatedPaperName,
    };

    setMockTestSubmissions((prev) => [newSub, ...prev]);
    saveMockSubmissionToSupabase(newSub).catch(console.warn);
    return { success: true, message: `Official evaluation result published for ${resultData.studentName}.` };
  };

  const toggleLanguage = () => {
    setLanguage((prev) => (prev === 'en' ? 'ne' : 'en'));
  };

  return (
    <AppContext.Provider
      value={{
        settings,
        updateSettings,
        resetSettings,
        courses,
        addCourse,
        updateCourse,
        togglePublishCourse,
        deleteCourse,
        clearAllCourses,
        restoreDefaultCourses,
        teachers,
        addTeacher,
        updateTeacher,
        deleteTeacher,
        clearAllTeachers,
        notices,
        addNotice,
        updateNotice,
        deleteNotice,
        clearAllNotices,
        studyMaterials,
        addStudyMaterial,
        updateStudyMaterial,
        deleteStudyMaterial,
        clearAllStudyMaterials,
        resolveMaterialUrl,
        resolveMaterialUrlDetailed,
        refreshStudyMaterialsFromCloud,
        gallery,
        addGalleryItem,
        deleteGalleryItem,
        inquiries,
        submitAdmissionInquiry,
        updateInquiryStatus,
        verifyAndEnrollApplicant,
        attachPaymentProofToInquiry,
        addInquiryNote,
        assignInquiryBatch,
        deleteInquiry,
        deleteMultipleInquiries,
        clearAllInquiries,
        refreshInquiries,
        resolveInquiryProofUrl,
        exportInquiriesCSV,
        contactMessages,
        submitContactMessage,
        studentGroups,
        addStudentGroup,
        updateStudentGroup,
        deleteStudentGroup,
        clearAllStudentGroups,
        addMemberToGroup,
        bulkAddMembersToGroup,
        importVerifiedInquiriesToGroup,
        removeMemberFromGroup,
        moveMemberToBatch,
        sendGroupBroadcast,
        deleteGroupBroadcast,
        mockTests,
        addMockTest,
        updateMockTest,
        deleteMockTest,
        clearAllMockTests,
        togglePublishMockTest,
        startMockExamTimer,
        extendMockExamTimer,
        concludeMockExamTimer,
        resetMockExamTimer,
        mockTestSubmissions,
        deleteMockTestSubmission,
        clearAllMockTestSubmissions,
        submitMockTestAnswer,
        gradeMockTestSubmission,
        uploadMockTestResult,
        mockTestRegistrations,
        registerForMockTest,
        updateMockTestRegistrationStatus,
        assignMockRegistrationBatch,
        deleteMockTestRegistration,
        clearAllMockTestRegistrations,
        refreshMockRegistrations,
        currentUser,
        adminAccounts,
        hasAdminPermission,
        isAdminAccountIdentifier,
        loginAsAdmin,
        addAdminAccount,
        updateAdminAccount,
        deleteAdminAccount,
        refreshAdminAccounts,
        loginAsStudent,
        updateStudentEnrollment,
        updateStudentEnrolledSubjects,
        isStudentEnrolledInCourse,
        isStudentEnrolledInSubject,
        getStudentLiveBatches,
        getStudentLiveBatchIds,
        isStudentAllowedMaterial,
        isStudentAllowedMockTest,
        isStudentBatchRestricted,
        subjectsMatch,
        logout,
        language,
        toggleLanguage,
        supabaseStatus,
        checkSupabaseStatus,
        syncAllToSupabase,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};
