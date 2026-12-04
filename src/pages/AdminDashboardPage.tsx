import React, { useState, useMemo, useEffect, useCallback, useRef, useImperativeHandle } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Shield,
  LayoutDashboard,
  Users,
  BookOpen,
  GraduationCap,
  Bell,
  FileText,
  Settings,
  Download,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  Filter,
  Eye,
  RotateCcw,
  MessageSquare,
  Lock,
  LogOut,
  Sparkles,
  Layers,
  ArrowRight,
  ExternalLink,
  Receipt,
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Copy,
  FileCheck,
  QrCode,
  Phone,
  Send,
  UserPlus,
  Share2,
  Radio,
  CheckSquare,
  MessageCircle,
  Clock,
  Award,
  HelpCircle,
  Database,
  RefreshCw,
  Cloud,
  Server,
  Globe,
  Upload,
  Image as ImageIcon,
  Camera,
  UserCheck,
  Play,
  Square,
  ArrowUpDown,
  ShieldCheck,
  Mail,
  KeyRound,
  EyeOff,
  Video,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { INITIAL_COURSES } from '../data/initialData';
import {
  triggerFileDownload,
  IDB_MARKER,
  createTransientBlobUrl,
  dataUrlToBlobUrl,
  getStoredFile,
  getTransientBlob,
  isCloudPlayableUrl,
  isVideoMaterial,
  isVideoFileName,
  isExternalVideoUrl,
  inferVideoMimeFromName,
  getVideoEmbedUrl,
  CHUNKED_PREFIX,
  DBCHUNKS_PREFIX,
} from '../utils/fileStorage';
import { DocumentViewerModal } from '../components/common/DocumentViewerModal';
import { sortByDate, DateSortOrder } from '../utils/dateSort';
import { normalizeMobileNumber, mobileMatches } from '../utils/phone';
import {
  SUPABASE_PROJECT_ID,
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  SUPABASE_SQL_SCHEMA,
  SUPABASE_STORAGE_SQL,
} from '../lib/supabase';
import {
  uploadMaterialFileToSupabaseStorage,
  checkSupabaseStorageStatus,
  saveStudyMaterialToSupabase,
  SupabaseStorageStatus,
  StorageUploadResult,
} from '../services/supabaseService';
import {
  InquiryStatus,
  Course,
  Teacher,
  Notice,
  StudyMaterial,
  StudentGroup,
  StudentGroupMember,
  CourseType,
  MockTest,
  MockTestSubmission,
  MockTestRegistration,
  MockExamShiftConfig,
  BatchTeacherAssignment,
  AdminAccount,
  AdminPermissions,
} from '../types';
import { AdminPermissionsEditor } from '../components/admin/AdminPermissionsEditor';
import {
  ADMIN_PERMISSION_DEFINITIONS,
  DEFAULT_NEW_ADMIN_PERMISSIONS,
  countEnabledPermissions,
  resolveAdminAccountPermissions,
  resolveUserAdminPermissions,
  summarizeAccountPermissions,
} from '../utils/adminPermissions';

export const AdminDashboardPage: React.FC = () => {
  const {
    currentUser,
    loginAsAdmin,
    logout,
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
    refreshStudyMaterialsFromCloud,
    inquiries,
    updateInquiryStatus,
    verifyAndEnrollApplicant,
    addInquiryNote,
    assignInquiryBatch,
    deleteInquiry,
    deleteMultipleInquiries,
    clearAllInquiries,
    refreshInquiries,
    resolveInquiryProofUrl,
    exportInquiriesCSV,
    contactMessages,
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
    gradeMockTestSubmission,
    uploadMockTestResult,
    mockTestRegistrations,
    updateMockTestRegistrationStatus,
    assignMockRegistrationBatch,
    deleteMockTestRegistration,
    clearAllMockTestRegistrations,
    refreshMockRegistrations,
    supabaseStatus,
    checkSupabaseStatus,
    syncAllToSupabase,
    adminAccounts,
    addAdminAccount,
    updateAdminAccount,
    deleteAdminAccount,
    refreshAdminAccounts,
    hasAdminPermission,
  } = useApp();

  const [searchParams] = useSearchParams();

  // Granular admin permissions for current session
  const isRootSuperAdmin = Boolean(
    currentUser && currentUser.role === 'admin' && (currentUser.id === 'admin-1' || currentUser.isRootAdmin)
  );
  const resolvedCurrentPerms = resolveUserAdminPermissions(currentUser);
  const { enabled: activePermCount, total: totalPermCount, isFullAccess: hasFullAccess } =
    countEnabledPermissions(resolvedCurrentPerms);

  const canViewInquiries = hasAdminPermission('manageInquiries');
  const canViewRegisteredStudents = hasAdminPermission('manageRegisteredStudents');
  const canViewBatches = hasAdminPermission('manageBatches');
  const canViewMaterials = hasAdminPermission('manageMaterials');
  const canViewMockTests = hasAdminPermission('manageMockTests');
  const canViewNotices = hasAdminPermission('manageNotices');
  const canViewCourses = hasAdminPermission('manageCourses');
  const canViewTeachers = hasAdminPermission('manageTeachers');
  const canViewSettings = hasAdminPermission('manageSettings');
  const canViewDatabase = hasAdminPermission('manageDatabase');
  const canManageAdmins = hasAdminPermission('manageAdmins');
  const canCreateAndEdit = hasAdminPermission('canCreateAndEdit');
  const canDeleteRecords = hasAdminPermission('canDelete');
  const canExportCsv = hasAdminPermission('canExportData');

  const isTabPermitted = useCallback(
    (tabId: string): boolean => {
      switch (tabId) {
        case 'overview':
          return true;
        case 'admins':
          return canManageAdmins;
        case 'inquiries':
          return canViewInquiries;
        case 'registered-students':
          return canViewRegisteredStudents;
        case 'courses':
          return canViewCourses;
        case 'groups':
          return canViewBatches;
        case 'mock-tests':
          return canViewMockTests;
        case 'teachers':
          return canViewTeachers;
        case 'notices':
          return canViewNotices;
        case 'materials':
          return canViewMaterials;
        case 'settings':
          return canViewSettings;
        case 'database':
          return canViewDatabase;
        default:
          return true;
      }
    },
    [
      canManageAdmins,
      canViewInquiries,
      canViewRegisteredStudents,
      canViewCourses,
      canViewBatches,
      canViewMockTests,
      canViewTeachers,
      canViewNotices,
      canViewMaterials,
      canViewSettings,
      canViewDatabase,
    ]
  );

  // Admin authentication state
  const [adminIdentifier, setAdminIdentifier] = useState('');
  const [adminPass, setAdminPass] = useState('');
  const [showAdminLoginPass, setShowAdminLoginPass] = useState(false);
  const [isAuthenticatingAdmin, setIsAuthenticatingAdmin] = useState(false);
  const [authError, setAuthError] = useState('');
  const [isRefreshingRegistrations, setIsRefreshingRegistrations] = useState(false);
  const [isRefreshingInquiries, setIsRefreshingInquiries] = useState(false);
  const [lastInquiriesSyncAt, setLastInquiriesSyncAt] = useState<string | null>(null);
  const [inquiriesSyncError, setInquiriesSyncError] = useState<string | null>(null);

  // Multi-admin management state
  const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
  const [editingAdmin, setEditingAdmin] = useState<AdminAccount | null>(null);
  const [adminFormName, setAdminFormName] = useState('');
  const [adminFormUsername, setAdminFormUsername] = useState('');
  const [adminFormEmail, setAdminFormEmail] = useState('');
  const [adminFormPhone, setAdminFormPhone] = useState('');
  const [adminFormDesignation, setAdminFormDesignation] = useState('');
  const [adminFormPassword, setAdminFormPassword] = useState('');
  const [adminFormActive, setAdminFormActive] = useState(true);
  const [adminFormPermissions, setAdminFormPermissions] = useState<AdminPermissions>({
    ...DEFAULT_NEW_ADMIN_PERMISSIONS,
  });
  const [showAdminModalPassword, setShowAdminModalPassword] = useState(false);
  const [isSavingAdmin, setIsSavingAdmin] = useState(false);
  const [adminFormError, setAdminFormError] = useState<string | null>(null);
  const [adminTeamToast, setAdminTeamToast] = useState<string | null>(null);
  const [isRefreshingAdmins, setIsRefreshingAdmins] = useState(false);
  const [adminSearchQuery, setAdminSearchQuery] = useState('');

  // Active dashboard tab
  const [activeTab, setActiveTab] = useState<
    'overview' | 'inquiries' | 'registered-students' | 'courses' | 'groups' | 'mock-tests' | 'teachers' | 'notices' | 'materials' | 'admins' | 'settings' | 'database'
  >('overview');

  useEffect(() => {
    if (currentUser?.role === 'admin' && activeTab !== 'overview' && !isTabPermitted(activeTab)) {
      setActiveTab('overview');
    }
  }, [currentUser?.role, activeTab, isTabPermitted]);
  const [dateSortOrder, setDateSortOrder] = useState<DateSortOrder>('desc');

  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    confirmLabel?: string;
    onConfirm: () => Promise<void> | void;
  } | null>(null);

  const [previewMaterial, setPreviewMaterial] = useState<{
    mat: StudyMaterial;
    sourceUrl: string;
  } | null>(null);
  const [unavailablePreviewMat, setUnavailablePreviewMat] = useState<StudyMaterial | null>(null);
  const [storageBucketStatus, setStorageBucketStatus] = useState<SupabaseStorageStatus | null>(null);
  const [isCheckingStorageBucket, setIsCheckingStorageBucket] = useState(false);
  const [copiedMaterialStorageSql, setCopiedMaterialStorageSql] = useState(false);
  const [rowSyncProgress, setRowSyncProgress] = useState<
    Record<string, { percent: number; text: string; error?: string; needsSqlSetup?: boolean }>
  >({});

  const refreshMaterialsStorageStatus = useCallback(async () => {
    setIsCheckingStorageBucket(true);
    try {
      const status = await checkSupabaseStorageStatus();
      setStorageBucketStatus(status);
    } finally {
      setIsCheckingStorageBucket(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === 'materials' || activeTab === 'database') {
      void refreshMaterialsStorageStatus();
    }
  }, [activeTab, refreshMaterialsStorageStatus]);

  const handleSyncMaterialRowToCloud = async (mat: StudyMaterial) => {
    setRowSyncProgress((prev) => ({
      ...prev,
      [mat.id]: { percent: 5, text: 'Preparing file for Cloud Storage...' },
    }));
    let sourceBlob: Blob | string | undefined = mat.downloadUrl?.startsWith('blob:')
      ? getTransientBlob(mat.downloadUrl)
      : undefined;
    if (!sourceBlob) {
      const storedUrl = await getStoredFile(`material:${mat.id}`, isVideoMaterial(mat));
      if (storedUrl) {
        sourceBlob = storedUrl.startsWith('blob:')
          ? getTransientBlob(storedUrl)
          : storedUrl.startsWith('data:')
          ? storedUrl
          : undefined;
      }
    }
    if (!sourceBlob) {
      setRowSyncProgress((prev) => {
        const next = { ...prev };
        delete next[mat.id];
        return next;
      });
      setEditingMaterial(mat);
      setIsMaterialModalOpen(true);
      return;
    }

    const fileName =
      mat.fileName ||
      mat.attachmentName ||
      (isVideoMaterial(mat) ? `${mat.title || 'Lecture_Video'}.mp4` : `${mat.title || 'Resource'}.pdf`);
    const res = await uploadMaterialFileToSupabaseStorage(
      mat.id,
      sourceBlob,
      fileName,
      typeof sourceBlob === 'string' ? undefined : sourceBlob.type,
      (percent, text) => {
        setRowSyncProgress((prev) => ({
          ...prev,
          [mat.id]: { percent, text },
        }));
      }
    );
    if (res.success && res.publicUrl) {
      updateStudyMaterial(mat.id, { downloadUrl: res.publicUrl });
      const dbSave = await saveStudyMaterialToSupabase({ ...mat, downloadUrl: res.publicUrl });
      if (!dbSave.success) {
        setRowSyncProgress((prev) => ({
          ...prev,
          [mat.id]: {
            percent: 0,
            text: '',
            needsSqlSetup: true,
            error: `Uploaded to Cloud Storage, but saving record to Supabase table failed (${dbSave.error || 'RLS policy blocked'}). Run the Complete SQL Schema in Database tab, then click Retry Sync.`,
          },
        }));
        return;
      }
      setRowSyncProgress((prev) => {
        const next = { ...prev };
        delete next[mat.id];
        return next;
      });
      void refreshMaterialsStorageStatus();
    } else {
      const isSqlIssue = res.reason === 'bucket_missing' || res.reason === 'policy_denied';
      if (isSqlIssue) {
        setStorageBucketStatus({
          ready: false,
          reason: res.reason,
          message: res.error || 'Cloud Storage bucket needs 1-time SQL setup in Supabase.',
        });
      }
      setRowSyncProgress((prev) => ({
        ...prev,
        [mat.id]: {
          percent: 0,
          text: '',
          needsSqlSetup: isSqlIssue,
          error: isSqlIssue
            ? `Supabase Storage blocked this upload (${res.error || res.reason}). Run the 1-time Cloud Bucket SQL in Supabase SQL Editor, then click Retry Sync.`
            : res.reason === 'file_too_large'
            ? `Supabase rejected a chunk (${res.error || mat.fileSize || 'size limit'}). Run Cloud Bucket SQL to clear bucket size limits, or paste a Google Drive / Unlisted YouTube link.`
            : `Cloud upload failed: ${res.error || 'Unknown error.'}`,
        },
      }));
    }
  };

  const closePreviewMaterial = () => {
    setPreviewMaterial(null);
  };

  const handleOpenMaterialPreview = async (mat: StudyMaterial) => {
    const resolved = await resolveMaterialUrl(mat);
    if (!resolved) {
      setUnavailablePreviewMat(mat);
      return;
    }
    setPreviewMaterial({ mat, sourceUrl: resolved });
  };

  const handleAdminDownloadMaterial = async (mat: StudyMaterial) => {
    if (isVideoMaterial(mat)) {
      await handleOpenMaterialPreview(mat);
      return;
    }
    const resolved = await resolveMaterialUrl(mat);
    const downloadName =
      mat.fileName ||
      mat.attachmentName ||
      `${mat.subject.replace(/\s+/g, '_')}_${mat.title.replace(/\s+/g, '_')}.pdf`;
    if (resolved) {
      triggerFileDownload(resolved, downloadName);
    }
  };

  // Supabase management states
  const [isTestingSupabase, setIsTestingSupabase] = useState(false);
  const [isSyncingSupabase, setIsSyncingSupabase] = useState(false);
  const [supabaseSyncMessage, setSupabaseSyncMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedSqlSchema, setCopiedSqlSchema] = useState(false);
  const [copiedSupabaseKey, setCopiedSupabaseKey] = useState(false);
  const [copiedNetlifySnippet, setCopiedNetlifySnippet] = useState(false);
  const [supabaseTestFeedback, setSupabaseTestFeedback] = useState<string | null>(null);

  // Inquiries filter state
  const [inquirySearch, setInquirySearch] = useState('');
  const [inquiryStatusFilter, setInquiryStatusFilter] = useState<string>('ALL');
  const [selectedInquiryDetail, setSelectedInquiryDetail] = useState<any | null>(null);
  const [newNoteText, setNewNoteText] = useState('');
  const [inquiryToastMessage, setInquiryToastMessage] = useState<string | null>(null);
  const [selectedInquiryIds, setSelectedInquiryIds] = useState<string[]>([]);

  const handleRefreshInquiries = useCallback(
    async (silent = false) => {
      setIsRefreshingInquiries(true);
      try {
        const res = await refreshInquiries();
        setLastInquiriesSyncAt(new Date().toLocaleTimeString());
        setInquiriesSyncError(res.error || null);
        if (!silent) {
          setInquiryToastMessage(
            res.error
              ? `Cloud check notice: ${res.error}`
              : res.added > 0
              ? `Synced ${res.added} new student application(s) from database (Total in cloud: ${res.count}).`
              : `Up to date — ${res.count} student application(s) checked from cloud database.`
          );
          setTimeout(() => setInquiryToastMessage(null), 4000);
        }
      } finally {
        setIsRefreshingInquiries(false);
      }
    },
    [refreshInquiries]
  );

  // Sync URL ?tab=applications / ?tab=inquiries parameter
  useEffect(() => {
    const tabParam = (searchParams.get('tab') || '').toLowerCase();
    if (!tabParam) return;
    if (tabParam === 'applications' || tabParam === 'inquiries') {
      if (isTabPermitted('inquiries')) {
        setInquiryStatusFilter('ALL');
        setActiveTab('inquiries');
      }
    } else if (
      [
        'overview',
        'registered-students',
        'courses',
        'groups',
        'mock-tests',
        'teachers',
        'notices',
        'materials',
        'admins',
        'settings',
        'database',
      ].includes(tabParam)
    ) {
      if (isTabPermitted(tabParam)) {
        setActiveTab(tabParam as any);
        if (tabParam === 'admins' && searchParams.get('action') === 'add' && canManageAdmins) {
          setEditingAdmin(null);
          setAdminFormName('');
          setAdminFormUsername('');
          setAdminFormEmail('');
          setAdminFormPhone('');
          setAdminFormDesignation('Co-Administrator');
          setAdminFormPassword('');
          setAdminFormActive(true);
          setAdminFormPermissions({ ...DEFAULT_NEW_ADMIN_PERMISSIONS });
          setShowAdminModalPassword(false);
          setAdminFormError(null);
          setIsAdminModalOpen(true);
        }
      }
    }
  }, [searchParams, isTabPermitted, canManageAdmins]);

  // Auto-sync student application forms when Admin opens Overview/Applications or focuses window
  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin') return;
    if (activeTab !== 'overview' && activeTab !== 'inquiries') return;

    handleRefreshInquiries(true);
    const onFocus = () => handleRefreshInquiries(true);
    window.addEventListener('focus', onFocus);
    const timer = window.setInterval(() => handleRefreshInquiries(true), 20000);

    return () => {
      window.removeEventListener('focus', onFocus);
      window.clearInterval(timer);
    };
  }, [currentUser?.role, activeTab, handleRefreshInquiries]);

  // Payment proof verification states
  const [selectedProofModalUrl, setSelectedProofModalUrl] = useState<string | null>(null);
  const [assignedStudentIdInput, setAssignedStudentIdInput] = useState('');
  const [assignedBatchIdInput, setAssignedBatchIdInput] = useState('');
  const [verificationSuccessToast, setVerificationSuccessToast] = useState<string | null>(null);
  const [copiedWelcomeMessage, setCopiedWelcomeMessage] = useState(false);

  // Student Groups states
  const [groupSearch, setGroupSearch] = useState('');
  const [groupCourseFilter, setGroupCourseFilter] = useState('ALL');
  const [editingGroup, setEditingGroup] = useState<StudentGroup | null>(null);
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [quickCreateBatchConfig, setQuickCreateBatchConfig] = useState<{
    defaultCourseSlug?: string;
    onCreated?: (batch: StudentGroup) => void;
  } | null>(null);
  const [selectedGroupForBroadcast, setSelectedGroupForBroadcast] = useState<StudentGroup | null>(null);
  const [selectedGroupForMembers, setSelectedGroupForMembers] = useState<StudentGroup | null>(null);
  const [groupToastMessage, setGroupToastMessage] = useState<string | null>(null);

  // Course modal state
  const [editingCourse, setEditingCourse] = useState<Course | null>(null);
  const [isCourseModalOpen, setIsCourseModalOpen] = useState(false);

  // Teacher modal state
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [isTeacherModalOpen, setIsTeacherModalOpen] = useState(false);

  // Notice modal state
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);

  // Material modal state
  const [editingMaterial, setEditingMaterial] = useState<StudyMaterial | null>(null);
  const [isMaterialModalOpen, setIsMaterialModalOpen] = useState(false);
  const [materialModalDefaultType, setMaterialModalDefaultType] = useState<string>('PDF Notes');
  const [materialBatchFilter, setMaterialBatchFilter] = useState<string>('ALL');

  // Mock Test & Timed Exam states
  const [editingMockTest, setEditingMockTest] = useState<MockTest | null>(null);
  const [isMockTestModalOpen, setIsMockTestModalOpen] = useState(false);
  const [selectedTestForSubmissions, setSelectedTestForSubmissions] = useState<MockTest | null>(null);
  const [gradingSubmission, setGradingSubmission] = useState<MockTestSubmission | null>(null);
  const [isDirectResultModalOpen, setIsDirectResultModalOpen] = useState(false);
  const [mockTestCourseFilter, setMockTestCourseFilter] = useState('ALL');
  const [mockTestYearFilter, setMockTestYearFilter] = useState('ALL');
  const [mockTestSubjectFilter, setMockTestSubjectFilter] = useState('ALL');
  const [mockTestBatchFilter, setMockTestBatchFilter] = useState('ALL');
  const [mockTestEvaluationStatusFilter, setMockTestEvaluationStatusFilter] = useState<'ALL' | 'Submitted' | 'Evaluated'>('ALL');
  const [mockTestSubView, setMockTestSubView] = useState<'tests' | 'answer-sheets' | 'registrations' | 'shifts'>('tests');
  const [mockTestSearch, setMockTestSearch] = useState('');

  // Registered students search & filter state
  const [regStudentSearch, setRegStudentSearch] = useState('');
  const [regStudentCourseFilter, setRegStudentCourseFilter] = useState('ALL');
  const [regStudentStatusFilter, setRegStudentStatusFilter] = useState('ALL');
  const [regStudentShiftFilter, setRegStudentShiftFilter] = useState('ALL');
  const [regStudentBatchFilter, setRegStudentBatchFilter] = useState('ALL');
  const [regStudentToast, setRegStudentToast] = useState<string | null>(null);
  const [savedBatchKey, setSavedBatchKey] = useState<string | null>(null);
  const [floatingBatchToast, setFloatingBatchToast] = useState<string | null>(null);

  const showBatchFeedback = (rowKey: string, message: string, sectionSetter?: (val: string | null) => void) => {
    setSavedBatchKey(rowKey);
    setFloatingBatchToast(message);
    if (sectionSetter) sectionSetter(message);
    window.setTimeout(() => {
      setSavedBatchKey((curr) => (curr === rowKey ? null : curr));
    }, 2200);
    window.setTimeout(() => {
      setFloatingBatchToast((curr) => (curr === message ? null : curr));
    }, 3500);
    if (sectionSetter) {
      window.setTimeout(() => {
        sectionSetter(null);
      }, 3500);
    }
  };

  const resolveAssignedBatchInfo = useCallback(
    (record: {
      batchId?: string;
      batchName?: string;
      courseSlug?: string;
      phone?: string;
      referenceNumber?: string;
      assignedStudentId?: string;
      studentRollNo?: string;
    }) => {
      if (record.batchId) {
        const grp = studentGroups.find((g) => g.id === record.batchId);
        return {
          batchId: record.batchId,
          batchName: grp ? grp.name || grp.title : record.batchName,
        };
      }
      if (record.batchName) {
        const cleanName = record.batchName.trim().toLowerCase();
        const grp = studentGroups.find(
          (g) => (g.name || g.title || '').trim().toLowerCase() === cleanName
        );
        if (grp) {
          return { batchId: grp.id, batchName: grp.name || grp.title };
        }
      }
      const memberGroup = studentGroups.find((g) => {
        if (record.courseSlug && g.courseSlug !== record.courseSlug) return false;
        return g.members.some(
          (m) =>
            (record.referenceNumber && m.referenceNumber === record.referenceNumber) ||
            (record.phone && m.phone && mobileMatches(m.phone, record.phone)) ||
            (record.assignedStudentId &&
              m.studentId &&
              m.studentId.toLowerCase() === record.assignedStudentId.toLowerCase()) ||
            (record.studentRollNo &&
              m.studentId &&
              m.studentId.toLowerCase() === record.studentRollNo.toLowerCase())
        );
      });
      if (memberGroup) {
        return { batchId: memberGroup.id, batchName: memberGroup.name || memberGroup.title };
      }
      return { batchId: '', batchName: record.batchName || '' };
    },
    [studentGroups]
  );

  const renderBatchOptions = (courseSlug: string, currentBatchId?: string, currentBatchName?: string) => {
    const hasCurrentInGroups = Boolean(currentBatchId && studentGroups.some((g) => g.id === currentBatchId));
    const sorted = studentGroups
      .slice()
      .sort((a, b) => {
        const aMatch = a.courseSlug === courseSlug ? 0 : 1;
        const bMatch = b.courseSlug === courseSlug ? 0 : 1;
        if (aMatch !== bMatch) return aMatch - bMatch;
        return (a.name || a.title || '').localeCompare(b.name || b.title || '');
      });

    return (
      <>
        <option value="">-- Unassigned --</option>
        {currentBatchId && !hasCurrentInGroups && (
          <option value={currentBatchId}>{currentBatchName || 'Assigned Batch'}</option>
        )}
        {sorted.map((g) => {
          const baseName = g.name || g.title || 'Academic Batch';
          const numSuffix =
            g.batchNumber && !baseName.toLowerCase().includes(g.batchNumber.toLowerCase())
              ? ` • ${g.batchNumber}`
              : '';
          const courseHint =
            g.courseSlug !== courseSlug && g.courseName ? ` — ${g.courseName}` : '';
          return (
            <option key={g.id} value={g.id}>
              {baseName}
              {numSuffix} ({g.shift}){courseHint}
            </option>
          );
        })}
        {canCreateAndEdit && (
          <option value="__create_new__">+ Create &amp; Assign New Batch...</option>
        )}
      </>
    );
  };

  // Live Exam Timer Control & Monitoring States
  const [extendTimeModalTest, setExtendTimeModalTest] = useState<MockTest | null>(null);
  const [extendMinutesInput, setExtendMinutesInput] = useState<number>(15);
  const [extendReasonInput, setExtendReasonInput] = useState<string>('Answer sheet upload grace extension');
  const [mockTimerToast, setMockTimerToast] = useState<string | null>(null);
  const [, setTimerTicker] = useState<number>(0);

  // Periodic 1-second tick to keep real-time countdown clocks live on Admin Portal
  useEffect(() => {
    const timer = setInterval(() => {
      setTimerTicker((prev) => (prev + 1) % 100000);
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  // Helper to compute live synchronized exam timer state for Admin Portal
  const getExamTimerInfo = (test: MockTest) => {
    const now = Date.now();
    if (test.concludedAt) {
      return {
        status: 'concluded' as const,
        label: 'Exam Concluded',
        badgeClass: 'bg-slate-100 text-slate-700 border-slate-300',
        timeText: `Ended at ${new Date(test.concludedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
        subText: undefined,
        isLive: false,
        totalRemainingSec: 0,
        writingRemainingSec: 0,
      };
    }
    if (test.liveExamStartedAt) {
      const started = new Date(test.liveExamStartedAt).getTime();
      const elapsedSec = Math.max(0, Math.floor((now - started) / 1000));
      const writingSec = (test.durationMinutes || 180) * 60;
      const graceSec = (test.uploadGraceMinutes ?? 15) * 60;
      const extraSec = (test.extendedMinutes ?? 0) * 60;
      const totalSec = writingSec + graceSec + extraSec;
      const remainingTotalSec = Math.max(0, totalSec - elapsedSec);

      if (elapsedSec < writingSec) {
        const remainingWriting = writingSec - elapsedSec;
        const h = Math.floor(remainingWriting / 3600);
        const m = Math.floor((remainingWriting % 3600) / 60);
        const s = remainingWriting % 60;
        const timeStr = h > 0 ? `${h}h ${m.toString().padStart(2, '0')}m ${s.toString().padStart(2, '0')}s` : `${m}m ${s.toString().padStart(2, '0')}s`;
        return {
          status: 'writing' as const,
          label: 'Writing in Progress',
          badgeClass: 'bg-emerald-100 text-emerald-950 border-emerald-300 font-bold',
          timeText: timeStr,
          subText: `+${(test.uploadGraceMinutes ?? 15) + (test.extendedMinutes ?? 0)}m upload window follows`,
          isLive: true,
          totalRemainingSec: remainingTotalSec,
          writingRemainingSec: remainingWriting,
        };
      } else if (remainingTotalSec > 0) {
        const m = Math.floor(remainingTotalSec / 60);
        const s = remainingTotalSec % 60;
        return {
          status: 'upload_grace' as const,
          label: 'Upload Window Active',
          badgeClass: 'bg-amber-100 text-amber-950 border-amber-400 font-extrabold shadow-2xs',
          timeText: `${m}m ${s.toString().padStart(2, '0')}s remaining`,
          subText: test.extendedMinutes ? `Includes +${test.extendedMinutes}m admin extension` : 'Scanning & uploading answer sheets',
          isLive: true,
          totalRemainingSec: remainingTotalSec,
          writingRemainingSec: 0,
        };
      } else {
        return {
          status: 'overdue' as const,
          label: 'Time Limit Expired',
          badgeClass: 'bg-rose-100 text-rose-900 border-rose-300 font-semibold',
          timeText: 'Grace period ended',
          subText: undefined,
          isLive: false,
          totalRemainingSec: 0,
          writingRemainingSec: 0,
        };
      }
    }
    if (test.scheduledStartTime) {
      const scheduled = new Date(test.scheduledStartTime).getTime();
      if (scheduled > now) {
        const diffSec = Math.floor((scheduled - now) / 1000);
        const h = Math.floor(diffSec / 3600);
        const m = Math.floor((diffSec % 3600) / 60);
        const s = diffSec % 60;
        return {
          status: 'scheduled' as const,
          label: 'Scheduled',
          badgeClass: 'bg-blue-100 text-blue-900 border-blue-300 font-bold',
          timeText: `Starts in ${h > 0 ? `${h}h ` : ''}${m}m ${s.toString().padStart(2, '0')}s`,
          subText: new Date(test.scheduledStartTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
          isLive: false,
          totalRemainingSec: diffSec,
          writingRemainingSec: 0,
        };
      } else {
        return {
          status: 'scheduled_due' as const,
          label: 'Scheduled Time Reached',
          badgeClass: 'bg-purple-100 text-purple-900 border-purple-300 font-bold',
          timeText: 'Ready to start live exam',
          subText: undefined,
          isLive: false,
          totalRemainingSec: 0,
          writingRemainingSec: 0,
        };
      }
    }
    return {
      status: 'idle' as const,
      label: 'Self-Paced / Inactive',
      badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
      timeText: `${test.durationMinutes}m writing + ${test.uploadGraceMinutes ?? 15}m upload`,
      subText: undefined,
      isLive: false,
      totalRemainingSec: 0,
      writingRemainingSec: 0,
    };
  };

  // Mock Exam Shift Management state (Admin fixes time and shifts)
  const [isShiftModalOpen, setIsShiftModalOpen] = useState(false);
  const [editingShift, setEditingShift] = useState<MockExamShiftConfig | null>(null);
  const [shiftNameInput, setShiftNameInput] = useState('');
  const [shiftTimeSlotInput, setShiftTimeSlotInput] = useState('');
  const [shiftReportingTimeInput, setShiftReportingTimeInput] = useState('');
  const [shiftDaysInput, setShiftDaysInput] = useState('Sunday – Friday');
  const [shiftModeInput, setShiftModeInput] = useState('Online & Campus Exam Hall');
  const [shiftIsActiveInput, setShiftIsActiveInput] = useState(true);
  const [shiftNotesInput, setShiftNotesInput] = useState('');
  const [shiftToast, setShiftToast] = useState<string | null>(null);

  const canEditShifts =
    canCreateAndEdit && (canViewSettings || canViewMockTests || canViewRegisteredStudents);
  const canDeleteShifts =
    canDeleteRecords && (canViewSettings || canViewMockTests || canViewRegisteredStudents);

  const handleOpenAddShift = () => {
    if (!canEditShifts) return;
    setEditingShift(null);
    setShiftNameInput('');
    setShiftTimeSlotInput('06:30 AM – 09:30 AM');
    setShiftReportingTimeInput('06:15 AM (15 mins prior)');
    setShiftDaysInput('Sunday – Friday');
    setShiftModeInput('Online & Campus Exam Hall');
    setShiftIsActiveInput(true);
    setShiftNotesInput('');
    setIsShiftModalOpen(true);
  };

  const handleOpenEditShift = (shift: MockExamShiftConfig) => {
    if (!canEditShifts) return;
    setEditingShift(shift);
    setShiftNameInput(shift.shiftName);
    setShiftTimeSlotInput(shift.timeSlot);
    setShiftReportingTimeInput(shift.reportingTime || '');
    setShiftDaysInput(shift.days || 'Sunday – Friday');
    setShiftModeInput(shift.mode || 'Online & Campus Exam Hall');
    setShiftIsActiveInput(shift.isActive);
    setShiftNotesInput(shift.notes || '');
    setIsShiftModalOpen(true);
  };

  const handleSaveShift = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canEditShifts) return;
    if (!shiftNameInput.trim() || !shiftTimeSlotInput.trim()) {
      setShiftToast('Please provide both shift name and time slot.');
      setTimeout(() => setShiftToast(null), 3500);
      return;
    }
    const currentShifts = settings.mockExamShifts || [];
    let updated: MockExamShiftConfig[];
    if (editingShift) {
      updated = currentShifts.map((s) =>
        s.id === editingShift.id
          ? {
              ...s,
              shiftName: shiftNameInput.trim(),
              timeSlot: shiftTimeSlotInput.trim(),
              reportingTime: shiftReportingTimeInput.trim() || undefined,
              days: shiftDaysInput.trim() || undefined,
              mode: shiftModeInput.trim() || undefined,
              isActive: shiftIsActiveInput,
              notes: shiftNotesInput.trim() || undefined,
            }
          : s
      );
    } else {
      const newShift: MockExamShiftConfig = {
        id: `shift-${Date.now()}`,
        shiftName: shiftNameInput.trim(),
        timeSlot: shiftTimeSlotInput.trim(),
        reportingTime: shiftReportingTimeInput.trim() || undefined,
        days: shiftDaysInput.trim() || undefined,
        mode: shiftModeInput.trim() || undefined,
        isActive: shiftIsActiveInput,
        notes: shiftNotesInput.trim() || undefined,
      };
      updated = [...currentShifts, newShift];
    }
    updateSettings({ mockExamShifts: updated });
    setIsShiftModalOpen(false);
    setShiftToast(`Exam shift "${shiftNameInput}" successfully saved!`);
    setTimeout(() => setShiftToast(null), 3500);
  };

  const handleDeleteShift = (shiftId: string, shiftName: string) => {
    if (!canDeleteShifts) return;
    setConfirmAction({
      title: 'Delete Exam Shift',
      message: `Delete exam shift "${shiftName}"?`,
      confirmLabel: 'Delete Shift',
      onConfirm: () => {
        const currentShifts = settings.mockExamShifts || [];
        const updated = currentShifts.filter((s) => s.id !== shiftId);
        updateSettings({ mockExamShifts: updated });
        setShiftToast(`Shift "${shiftName}" deleted.`);
        setTimeout(() => setShiftToast(null), 3000);
      },
    });
  };

  const handleToggleShiftStatus = (shiftId: string) => {
    if (!canEditShifts) return;
    const currentShifts = settings.mockExamShifts || [];
    const updated = currentShifts.map((s) => (s.id === shiftId ? { ...s, isActive: !s.isActive } : s));
    updateSettings({ mockExamShifts: updated });
  };

  // Filtered registrations for Registered Students tab (sorted by date)
  const filteredRegistrations = useMemo(() => {
    const filtered = mockTestRegistrations.filter((reg) => {
      if (regStudentCourseFilter !== 'ALL' && reg.courseSlug !== regStudentCourseFilter) {
        return false;
      }
      if (regStudentStatusFilter !== 'ALL' && reg.status !== regStudentStatusFilter) {
        return false;
      }
      if (regStudentShiftFilter !== 'ALL' && reg.shift !== regStudentShiftFilter) {
        return false;
      }
      const resolvedBatch = resolveAssignedBatchInfo(reg);
      if (regStudentBatchFilter === 'UNASSIGNED') {
        if (resolvedBatch.batchId) return false;
      } else if (regStudentBatchFilter !== 'ALL' && resolvedBatch.batchId !== regStudentBatchFilter) {
        return false;
      }
      if (regStudentSearch.trim()) {
        const q = regStudentSearch.toLowerCase();
        const matchesName = reg.fullName.toLowerCase().includes(q);
        const matchesRef = reg.referenceNumber.toLowerCase().includes(q);
        const matchesPhone = reg.phone.includes(q);
        const matchesEmail = reg.email.toLowerCase().includes(q);
        const matchesRoll = reg.studentRollNo?.toLowerCase().includes(q) || false;
        const matchesSubject = reg.enrolledSubjects?.some((s) => s.toLowerCase().includes(q)) || false;
        const matchesCourse = reg.courseName.toLowerCase().includes(q);
        const matchesBatch = resolvedBatch.batchName?.toLowerCase().includes(q) || false;
        return matchesName || matchesRef || matchesPhone || matchesEmail || matchesRoll || matchesSubject || matchesCourse || matchesBatch;
      }
      return true;
    });
    return sortByDate(filtered, (reg) => reg.createdAt, dateSortOrder, { getId: (reg) => reg.id });
  }, [mockTestRegistrations, regStudentSearch, regStudentCourseFilter, regStudentStatusFilter, regStudentShiftFilter, regStudentBatchFilter, dateSortOrder, resolveAssignedBatchInfo]);

  // Derived available Years / Semesters for admin filtering
  const adminMockTestYears = useMemo(() => {
    if (mockTestCourseFilter !== 'ALL') {
      const course = courses.find((c) => c.slug === mockTestCourseFilter);
      const termsFromCourse = (course?.subjectsOffered || [])
        .map((s) => s.semesterOrYear)
        .filter(Boolean) as string[];
      const termsFromTests = mockTests
        .filter((t) => t.courseSlug === mockTestCourseFilter)
        .map((t) => t.semesterOrYear)
        .filter(Boolean) as string[];
      return Array.from(new Set([...termsFromCourse, ...termsFromTests])).sort();
    }
    const set = new Set<string>();
    courses.forEach((c) => {
      c.subjectsOffered?.forEach((s) => {
        if (s.semesterOrYear) set.add(s.semesterOrYear);
      });
    });
    mockTests.forEach((t) => {
      if (t.semesterOrYear) set.add(t.semesterOrYear);
    });
    return Array.from(set).filter(Boolean).sort();
  }, [courses, mockTests, mockTestCourseFilter]);

  // Derived subjects for admin mock test & submission filtering (refined by course and year)
  const adminMockTestSubjects = useMemo(() => {
    if (mockTestCourseFilter !== 'ALL') {
      const course = courses.find((c) => c.slug === mockTestCourseFilter);
      let courseSubs = course?.subjectsOffered || [];
      if (mockTestYearFilter !== 'ALL') {
        courseSubs = courseSubs.filter((s) => s.semesterOrYear === mockTestYearFilter);
      }
      const subsFromCourse = courseSubs.map((s) => s.name);
      let tests = mockTests.filter((t) => t.courseSlug === mockTestCourseFilter);
      if (mockTestYearFilter !== 'ALL') {
        tests = tests.filter((t) => t.semesterOrYear === mockTestYearFilter);
      }
      const subsFromTests = tests.map((t) => t.subject);
      const subsFromSubmissions = mockTestSubmissions
        .filter((s) => s.courseSlug === mockTestCourseFilter)
        .map((s) => s.subject || '')
        .filter(Boolean);
      return Array.from(new Set([...subsFromCourse, ...subsFromTests, ...subsFromSubmissions])).filter(Boolean).sort();
    }
    const set = new Set<string>();
    courses.forEach((c) => {
      c.subjectsOffered?.forEach((s) => {
        if (mockTestYearFilter === 'ALL' || s.semesterOrYear === mockTestYearFilter) {
          set.add(s.name);
        }
      });
    });
    mockTests.forEach((t) => {
      if (t.subject && (mockTestYearFilter === 'ALL' || t.semesterOrYear === mockTestYearFilter)) {
        set.add(t.subject);
      }
    });
    mockTestSubmissions.forEach((s) => {
      if (s.subject) set.add(s.subject);
    });
    return Array.from(set).filter(Boolean).sort();
  }, [courses, mockTests, mockTestSubmissions, mockTestCourseFilter, mockTestYearFilter]);

  // Keep admin year and subject filter in sync with course filter
  useEffect(() => {
    if (mockTestYearFilter !== 'ALL' && adminMockTestYears.length > 0 && !adminMockTestYears.includes(mockTestYearFilter)) {
      setMockTestYearFilter('ALL');
    }
  }, [mockTestCourseFilter, adminMockTestYears, mockTestYearFilter]);

  useEffect(() => {
    if (mockTestSubjectFilter !== 'ALL' && adminMockTestSubjects.length > 0 && !adminMockTestSubjects.includes(mockTestSubjectFilter)) {
      setMockTestSubjectFilter('ALL');
    }
  }, [mockTestCourseFilter, mockTestYearFilter, adminMockTestSubjects, mockTestSubjectFilter]);

  // Settings form local state
  const [tempSettings, setTempSettings] = useState(settings);
  const [settingsSavedMessage, setSettingsSavedMessage] = useState(false);

  // Admin login handling
  if (!currentUser || currentUser.role !== 'admin') {
    const handleAdminLogin = async (e: React.FormEvent) => {
      e.preventDefault();
      setAuthError('');
      if (!adminPass.trim()) {
        setAuthError('Please enter your administrator password or passcode.');
        return;
      }
      setIsAuthenticatingAdmin(true);
      try {
        const ok = await loginAsAdmin(adminPass.trim(), adminIdentifier.trim() || undefined);
        if (!ok) {
          setAuthError(
            adminIdentifier.trim()
              ? 'Access Denied: Invalid admin credentials or suspended account.'
              : 'Access Denied: Incorrect administrator passcode. Co-admins should also enter their Username, Email, or Mobile.'
          );
        } else {
          setAdminPass('');
          setAdminIdentifier('');
        }
      } finally {
        setIsAuthenticatingAdmin(false);
      }
    };

    return (
      <div className="py-20 px-4 sm:px-6">
        <div className="max-w-md mx-auto bg-white rounded-3xl border border-slate-200 shadow-2xl overflow-hidden">
          <div className="bg-[#12315A] text-white p-8 text-center space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center mx-auto shadow-md">
              <Shield className="w-8 h-8" />
            </div>
            <h2 className="text-2xl font-bold">Administrator Portal</h2>
            <p className="text-xs text-blue-200">
              SHIKSHYALAYA SHAIKSHIK SANSTHA Central Administration
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="p-8 space-y-5 text-xs sm:text-sm">
            {authError && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                {authError}
              </div>
            )}

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Admin Username, Email, or Mobile <span className="font-normal text-slate-400">(Optional for Main Admin)</span>
              </label>
              <div className="relative">
                <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="admin, email, or mobile number"
                  value={adminIdentifier}
                  onChange={(e) => setAdminIdentifier(e.target.value)}
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Password / Administrator Passcode *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type={showAdminLoginPass ? 'text' : 'password'}
                  placeholder="Enter password or passcode"
                  value={adminPass}
                  onChange={(e) => setAdminPass(e.target.value)}
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  type="button"
                  onClick={() => setShowAdminLoginPass((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  aria-label={showAdminLoginPass ? 'Hide password' : 'Show password'}
                >
                  {showAdminLoginPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isAuthenticatingAdmin}
              className="w-full py-3 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Shield className="w-4 h-4 text-amber-400" />
              <span>{isAuthenticatingAdmin ? 'Verifying Credentials...' : 'Unlock Admin Dashboard'}</span>
            </button>

            <p className="text-[11px] text-slate-400 text-center">
              Leave username blank (or type "admin") for Primary Super Admin, or sign in with your added Admin Username / Email / Mobile.
            </p>
          </form>
        </div>
      </div>
    );
  }

  // Live Statistics calculation
  const stats = {
    publishedCourses: courses.filter((c) => c.published).length,
    totalTeachers: teachers.filter((t) => t.published).length,
    newInquiries: inquiries.filter((i) => i.status === 'New').length,
    pendingPayments: inquiries.filter((i) => i.hasPaymentProof && !i.paymentVerified).length,
    verifiedStudents: inquiries.filter((i) => i.status === 'Verified & Enrolled').length,
    pendingFollowups: inquiries.filter((i) => i.status === 'Follow-up Required').length,
    publishedNotices: notices.filter((n) => n.published).length,
    studyMaterials: studyMaterials.filter((m) => m.published).length,
    totalMessages: contactMessages.length,
  };

  // Filtered inquiries (sorted by date)
  const filteredInquiries = sortByDate(
    inquiries
      .filter((inq) => {
        if (inquiryStatusFilter === 'ALL') return true;
        if (inquiryStatusFilter === 'Needs Verification') return inq.hasPaymentProof && !inq.paymentVerified;
        if (inquiryStatusFilter === 'Verified & Enrolled') return inq.status === 'Verified & Enrolled';
        return inq.status === inquiryStatusFilter;
      })
      .filter((inq) => {
        if (!inquirySearch.trim()) return true;
        const q = inquirySearch.toLowerCase();
        return (
          inq.fullName.toLowerCase().includes(q) ||
          inq.referenceNumber.toLowerCase().includes(q) ||
          inq.phone.includes(q) ||
          inq.courseName.toLowerCase().includes(q) ||
          (inq.transactionReference && inq.transactionReference.toLowerCase().includes(q)) ||
          (inq.assignedStudentId && inq.assignedStudentId.toLowerCase().includes(q))
        );
      }),
    (inq) => inq.createdAt,
    dateSortOrder,
    { getFallbackDate: (inq) => inq.updatedAt, getId: (inq) => inq.id }
  );

  const handleOpenInquiryDetail = (inq: any) => {
    setSelectedInquiryDetail(inq);
    if (inq?.paymentProofUrl === IDB_MARKER) {
      resolveInquiryProofUrl(inq).then((resolved) => {
        if (resolved) {
          setSelectedInquiryDetail((prev: any) =>
            prev && prev.id === inq.id ? { ...prev, paymentProofUrl: resolved } : prev
          );
        }
      });
    }
    const mobileId = normalizeMobileNumber(inq.phone);
    const suggestedId = mobileId || inq.assignedStudentId || inq.phone || '';
    setAssignedStudentIdInput(suggestedId);
    const matchedBatch =
      (inq.batchId && studentGroups.find((g) => g.id === inq.batchId)?.id) ||
      studentGroups.find(
        (g) => g.courseSlug === inq.courseSlug && g.shift === inq.preferredShift
      )?.id ||
      studentGroups.find((g) => g.courseSlug === inq.courseSlug)?.id ||
      '';
    setAssignedBatchIdInput(matchedBatch);
    setVerificationSuccessToast(null);
    setCopiedWelcomeMessage(false);
  };

  const openAddAdminModalDirect = () => {
    if (!canManageAdmins) return;
    setActiveTab('admins');
    setEditingAdmin(null);
    setAdminFormName('');
    setAdminFormUsername('');
    setAdminFormEmail('');
    setAdminFormPhone('');
    setAdminFormDesignation('Co-Administrator');
    setAdminFormPassword('');
    setAdminFormActive(true);
    setAdminFormPermissions({ ...DEFAULT_NEW_ADMIN_PERMISSIONS });
    setShowAdminModalPassword(false);
    setAdminFormError(null);
    setIsAdminModalOpen(true);
  };

  // Handle Save Settings
  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canViewSettings || !canCreateAndEdit) return;
    updateSettings(tempSettings);
    setSettingsSavedMessage(true);
    setTimeout(() => setSettingsSavedMessage(false), 3000);
  };

  const renderReadOnlyBanner = (sectionLabel: string) =>
    !canCreateAndEdit ? (
      <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 text-xs flex items-center gap-2">
        <Lock className="w-4 h-4 text-amber-700 shrink-0" />
        <span>
          <strong>View-Only Access:</strong> You can view <strong>{sectionLabel}</strong>, while creating, uploading, editing, and deleting are disabled for your admin account.
        </span>
      </div>
    ) : null;

  return (
    <div className="py-8 max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
      {/* Admin Top Header Bar */}
      <div className="bg-[#12315A] text-white p-6 rounded-3xl shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-400 text-slate-950 flex items-center justify-center shadow-md">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-xl font-bold">Admin Management Control Center</h1>
              <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                {isRootSuperAdmin ? 'Root Super Admin' : hasFullAccess ? 'Full Admin Access' : 'Scoped Admin Access'}
              </span>
            </div>
            <p className="text-xs text-blue-200 mt-0.5">
              Institute: <strong>{settings.instituteName}</strong> ({settings.instituteDevanagariName})
            </p>
            <p className="text-[11px] text-amber-200/90 mt-0.5">
              Signed in as: <strong>{currentUser.name}</strong> ({currentUser.email}) •{' '}
              {isRootSuperAdmin
                ? 'Full Upload, Edit & Delete Access'
                : hasFullAccess
                ? `Full Access (${totalPermCount}/${totalPermCount} permissions)`
                : `${activePermCount} of ${totalPermCount} permissions enabled${!canCreateAndEdit ? ' • View-Only' : ''}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          {canManageAdmins && (
            <button
              type="button"
              onClick={openAddAdminModalDirect}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors shadow-sm cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add Admin</span>
            </button>
          )}
          {canViewInquiries && canExportCsv && (
            <button
              onClick={() => exportInquiriesCSV()}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-white bg-blue-700 hover:bg-blue-600 transition-colors shadow-sm cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-amber-300" />
              <span>Export CSV</span>
            </button>
          )}
          <button
            onClick={() => logout()}
            className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-slate-300 hover:text-white bg-white/10 hover:bg-white/20 transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-200">
        {[
          { id: 'overview', label: 'Overview', icon: LayoutDashboard },
          { id: 'admins', label: `Admin Team (${adminAccounts.length + 1})`, icon: ShieldCheck },
          {
            id: 'inquiries',
            label: `Student Applications (${inquiries.length}${stats.newInquiries > 0 ? ` • ${stats.newInquiries} New` : ''})`,
            icon: GraduationCap,
          },
          { id: 'registered-students', label: `Registered Students (${mockTestRegistrations.length})`, icon: UserCheck },
          { id: 'courses', label: `Courses (${courses.length})`, icon: BookOpen },
          { id: 'groups', label: `Batches & Groups (${studentGroups.length})`, icon: MessageSquare },
          { id: 'mock-tests', label: `Mock Tests & Exams (${mockTests.length})`, icon: Clock },
          { id: 'teachers', label: `Teachers (${teachers.length})`, icon: Users },
          { id: 'notices', label: `Notices (${notices.length})`, icon: Bell },
          { id: 'materials', label: `Study Materials (${studyMaterials.length})`, icon: FileText },
          { id: 'settings', label: 'Website Settings', icon: Settings },
          { id: 'database', label: 'Supabase Database', icon: Database },
        ]
          .filter((tab) => isTabPermitted(tab.id))
          .map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                  isActive
                    ? 'bg-[#12315A] text-white shadow-md'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
      </div>

      {/* TAB 1: OVERVIEW & LIVE STATISTICS */}
      {activeTab === 'overview' && (
        <div className="space-y-8 animate-fadeIn">
          {/* Permission Summary Banner for Scoped Co-Admins */}
          {!isRootSuperAdmin && (
            <div className="bg-white p-5 rounded-3xl border border-blue-200 shadow-xs space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-blue-700 shrink-0" />
                  <div>
                    <h3 className="text-sm font-bold text-[#12315A]">
                      Your Admin Access &amp; Permissions ({activePermCount} of {totalPermCount} enabled)
                    </h3>
                    <p className="text-[11px] text-slate-500">
                      Assigned by the Primary Super Admin. Only permitted sections and actions are available.
                    </p>
                  </div>
                </div>
                {!canCreateAndEdit && (
                  <span className="px-2.5 py-1 rounded-lg bg-amber-100 text-amber-900 text-[11px] font-bold self-start sm:self-center">
                    View-Only Mode
                  </span>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ADMIN_PERMISSION_DEFINITIONS.map((def) => {
                  const allowed = Boolean(resolvedCurrentPerms[def.key]);
                  return (
                    <span
                      key={def.key}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
                        allowed
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-slate-50 text-slate-400 border-slate-200 line-through'
                      }`}
                    >
                      {allowed ? <Check className="w-3 h-3 text-emerald-600" /> : <Lock className="w-3 h-3 text-slate-400" />}
                      <span>{def.shortLabel}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Live Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-10 gap-2.5">
            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Courses</span>
              <p className="text-xl font-black text-[#12315A]">{stats.publishedCourses}</p>
              <span className="text-[10px] text-emerald-600 font-semibold">Active</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Faculty</span>
              <p className="text-xl font-black text-[#12315A]">{stats.totalTeachers}</p>
              <span className="text-[10px] text-blue-600 font-semibold">Teachers</span>
            </div>

            {canViewInquiries && (
              <>
                <div
                  onClick={() => {
                    setInquiryStatusFilter('ALL');
                    setInquirySearch('');
                    setActiveTab('inquiries');
                  }}
                  className="bg-white p-3.5 rounded-2xl border-2 border-amber-400 bg-amber-50/40 shadow-sm space-y-1 cursor-pointer hover:bg-amber-50 transition-colors"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">Applications</span>
                  <p className="text-xl font-black text-amber-600">{inquiries.length}</p>
                  <span className="text-[10px] text-amber-800 font-bold underline">
                    {stats.newInquiries} New &rarr;
                  </span>
                </div>

                <div
                  onClick={() => {
                    setInquiryStatusFilter('Needs Verification');
                    setActiveTab('inquiries');
                  }}
                  className="bg-white p-3.5 rounded-2xl border-2 border-amber-500 shadow-sm space-y-1 cursor-pointer hover:bg-amber-50/50 transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-amber-900">Payment Proofs</span>
                    <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                  </div>
                  <p className="text-xl font-black text-amber-700">{stats.pendingPayments}</p>
                  <span className="text-[10px] text-amber-800 font-bold underline">Review & Verify &rarr;</span>
                </div>

                <div
                  onClick={() => {
                    setInquiryStatusFilter('Verified & Enrolled');
                    setActiveTab('inquiries');
                  }}
                  className="bg-white p-3.5 rounded-2xl border-2 border-emerald-500 shadow-sm space-y-1 cursor-pointer hover:bg-emerald-50/50 transition-colors"
                >
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-900">Enrolled</span>
                  <p className="text-xl font-black text-emerald-700">{stats.verifiedStudents}</p>
                  <span className="text-[10px] text-emerald-700 font-bold">Verified & Active</span>
                </div>

                <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Follow-ups</span>
                  <p className="text-xl font-black text-indigo-600">{stats.pendingFollowups}</p>
                  <span className="text-[10px] text-indigo-600 font-semibold">Scheduled</span>
                </div>
              </>
            )}

            {canViewRegisteredStudents && (
              <div
                onClick={() => setActiveTab('registered-students')}
                className="bg-white p-3.5 rounded-2xl border-2 border-blue-600 shadow-sm space-y-1 cursor-pointer hover:bg-blue-50/50 transition-colors"
              >
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900">Mock Students</span>
                  <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                </div>
                <p className="text-xl font-black text-blue-700">{mockTestRegistrations.length}</p>
                <span className="text-[10px] text-blue-800 font-bold underline">Registered List &rarr;</span>
              </div>
            )}

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Notices</span>
              <p className="text-xl font-black text-[#12315A]">{stats.publishedNotices}</p>
              <span className="text-[10px] text-slate-500 font-semibold">Published</span>
            </div>

            <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Resources</span>
              <p className="text-xl font-black text-[#12315A]">{stats.studyMaterials}</p>
              <span className="text-[10px] text-purple-600 font-semibold">Notes & Sets</span>
            </div>

            {canManageAdmins && (
              <div
                onClick={() => setActiveTab('admins')}
                className="bg-white p-3.5 rounded-2xl border-2 border-[#12315A]/25 shadow-2xs space-y-1 cursor-pointer hover:border-[#12315A] transition-colors"
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Admins</span>
                <p className="text-xl font-black text-[#12315A]">{adminAccounts.length + 1}</p>
                <span className="text-[10px] text-blue-700 font-bold underline">Manage Team &rarr;</span>
              </div>
            )}
          </div>

          {/* Quick Action Cards & Recent Inquiries Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Recent Inquiries Quick Table */}
            {canViewInquiries ? (
              <div className="lg:col-span-8 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-bold text-[#12315A]">Recent Student Applications & Admission Forms</h3>
                    <p className="text-xs text-slate-400">
                      Online application forms and payment receipts submitted by students ({inquiries.length} total)
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isRefreshingInquiries}
                      onClick={() => handleRefreshInquiries(false)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                      title="Fetch latest student application forms from database"
                    >
                      <RefreshCw className={`w-3 h-3 ${isRefreshingInquiries ? 'animate-spin' : ''}`} />
                      <span>{isRefreshingInquiries ? 'Syncing...' : 'Refresh'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setInquiryStatusFilter('ALL');
                        setInquirySearch('');
                        setActiveTab('inquiries');
                      }}
                      className="text-xs font-bold text-blue-700 hover:underline cursor-pointer"
                    >
                      View All ({inquiries.length}) &rarr;
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 text-slate-400 text-[10px] uppercase font-bold">
                        <th className="py-2.5 px-3">Ref ID</th>
                        <th className="py-2.5 px-3">Student Name</th>
                        <th className="py-2.5 px-3">Course</th>
                        <th className="py-2.5 px-3">Payment Proof</th>
                        <th className="py-2.5 px-3">Status</th>
                        <th className="py-2.5 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortByDate(inquiries, (i) => i.createdAt, 'desc', {
                        getFallbackDate: (i) => i.updatedAt,
                        getId: (i) => i.id,
                      })
                        .slice(0, 6)
                        .map((inq) => (
                        <tr key={inq.id} className="hover:bg-slate-50">
                          <td className="py-2.5 px-3 font-mono font-bold text-slate-700">{inq.referenceNumber}</td>
                          <td className="py-2.5 px-3 font-semibold text-slate-900">{inq.fullName}</td>
                          <td className="py-2.5 px-3 text-slate-600">{inq.courseName}</td>
                          <td className="py-2.5 px-3">
                            {inq.hasPaymentProof ? (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300">
                                <Receipt className="w-3 h-3 text-amber-600" />
                                <span>{inq.paymentMethod || 'Slip'}</span>
                                {inq.paymentAmount && <span>(Rs.{inq.paymentAmount})</span>}
                              </span>
                            ) : (
                              <span className="text-[11px] text-slate-400">No Slip</span>
                            )}
                          </td>
                          <td className="py-2.5 px-3">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                inq.status === 'Verified & Enrolled'
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : inq.status === 'New'
                                  ? 'bg-amber-100 text-amber-800'
                                  : inq.status === 'Admission Confirmed'
                                  ? 'bg-blue-100 text-blue-800'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              {inq.status}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  handleOpenInquiryDetail(inq);
                                  setActiveTab('inquiries');
                                }}
                                className="px-2 py-1 rounded bg-blue-50 text-blue-700 hover:bg-blue-100 text-[11px] font-bold cursor-pointer"
                              >
                                {canCreateAndEdit && inq.hasPaymentProof && !inq.paymentVerified ? 'Verify Proof' : 'View'}
                              </button>
                              {canDeleteRecords && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmAction({
                                      title: 'Delete Admission Inquiry',
                                      message: `Permanently delete inquiry ${inq.referenceNumber} for ${inq.fullName}?`,
                                      confirmLabel: 'Delete Inquiry',
                                      onConfirm: async () => {
                                        await deleteInquiry(inq.id);
                                        setInquiryToastMessage(
                                          `Inquiry ${inq.referenceNumber} (${inq.fullName}) deleted successfully.`
                                        );
                                        setTimeout(() => setInquiryToastMessage(null), 3500);
                                      },
                                    });
                                  }}
                                  className="px-2 py-1 rounded text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                  title={`Delete ${inq.referenceNumber}`}
                                >
                                  <Trash2 className="w-3 h-3 text-rose-600" />
                                  <span>Delete</span>
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : (
              <div className="lg:col-span-8 bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col justify-center items-center text-center space-y-2 py-12">
                <Lock className="w-8 h-8 text-slate-300" />
                <h3 className="text-sm font-bold text-[#12315A]">Scoped Dashboard Overview</h3>
                <p className="text-xs text-slate-500 max-w-md">
                  Select any permitted tab above (such as Study Materials, Notices, Batches, or Mock Tests) to manage your assigned areas.
                </p>
              </div>
            )}

            {/* Admin Management Shortcuts */}
            <div className="lg:col-span-4 bg-slate-50 p-6 rounded-3xl border border-slate-200 space-y-4 text-xs">
              <h3 className="text-sm font-bold text-[#12315A]">Administrative Controls</h3>
              <p className="text-slate-500">Fast shortcuts to sections enabled for your account.</p>

              <div className="space-y-2 pt-1">
                {canViewInquiries && (
                  <button
                    type="button"
                    onClick={() => {
                      setInquiryStatusFilter('ALL');
                      setInquirySearch('');
                      setActiveTab('inquiries');
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-amber-50 border border-amber-300 text-left font-bold text-[#12315A] hover:border-amber-500 flex items-center justify-between cursor-pointer"
                  >
                    <span>View Student Application Forms ({inquiries.length})</span>
                    <FileText className="w-4 h-4 text-amber-700" />
                  </button>
                )}
                {canViewBatches && canCreateAndEdit && (
                  <button
                    onClick={() => {
                      setQuickCreateBatchConfig(null);
                      setEditingGroup(null);
                      setIsGroupModalOpen(true);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-white border border-indigo-200 text-left font-bold text-[#12315A] hover:border-indigo-500 flex items-center justify-between cursor-pointer"
                  >
                    <span>Create New Academic Batch</span>
                    <Plus className="w-4 h-4 text-indigo-700" />
                  </button>
                )}
                {canViewNotices && canCreateAndEdit && (
                  <button
                    onClick={() => {
                      setEditingNotice(null);
                      setIsNoticeModalOpen(true);
                    }}
                    className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-200 text-left font-bold text-slate-800 hover:border-blue-500 flex items-center justify-between cursor-pointer"
                  >
                    <span>Publish New Notice</span>
                    <Plus className="w-4 h-4 text-blue-700" />
                  </button>
                )}
                {canViewMaterials && canCreateAndEdit && (
                  <>
                    <button
                      onClick={() => {
                        setEditingMaterial(null);
                        setMaterialModalDefaultType('PDF Notes');
                        setIsMaterialModalOpen(true);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-200 text-left font-bold text-slate-800 hover:border-blue-500 flex items-center justify-between cursor-pointer"
                    >
                      <span>Upload Study Material (PDF / Word / Image)</span>
                      <Plus className="w-4 h-4 text-blue-700" />
                    </button>
                    <button
                      onClick={() => {
                        setEditingMaterial(null);
                        setMaterialModalDefaultType('Recorded Videos');
                        setIsMaterialModalOpen(true);
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-rose-50 border border-rose-200 text-left font-bold text-rose-900 hover:border-rose-500 flex items-center justify-between cursor-pointer"
                    >
                      <span>Upload Video Lecture (View-Only)</span>
                      <Video className="w-4 h-4 text-rose-600" />
                    </button>
                  </>
                )}
                {canManageAdmins && (
                  <>
                    <button
                      type="button"
                      onClick={openAddAdminModalDirect}
                      className="w-full py-2.5 px-3 rounded-xl bg-blue-50 border border-blue-300 text-left font-bold text-[#12315A] hover:border-blue-500 flex items-center justify-between cursor-pointer"
                    >
                      <span>+ Add New Admin &amp; Choose Permissions ({adminAccounts.length + 1})</span>
                      <UserPlus className="w-4 h-4 text-blue-700" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('admins')}
                      className="w-full py-2.5 px-3 rounded-xl bg-white border border-blue-200 text-left font-bold text-[#12315A] hover:border-blue-500 flex items-center justify-between cursor-pointer"
                    >
                      <span>Manage Admin Team ({adminAccounts.length + 1})</span>
                      <ShieldCheck className="w-4 h-4 text-blue-700" />
                    </button>
                  </>
                )}
                {canViewSettings && (
                  <button
                    onClick={() => setActiveTab('settings')}
                    className="w-full py-2.5 px-3 rounded-xl bg-white border border-slate-200 text-left font-bold text-slate-800 hover:border-blue-500 flex items-center justify-between cursor-pointer"
                  >
                    <span>{canCreateAndEdit ? 'Update Contact & Branding' : 'View Contact & Branding'}</span>
                    <Settings className="w-4 h-4 text-slate-500" />
                  </button>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 text-[11px] text-slate-500">
                <strong>System Notice:</strong> Actions are guarded by your account permissions and synced across the application.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ADMISSION INQUIRIES MANAGEMENT */}
      {activeTab === 'inquiries' && canViewInquiries && (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Student Applications & Fee Verification')}
          {/* Quick-Switcher between Regular Course Admissions and Mock Exam Registered Students */}
          <div className="bg-slate-100 p-1.5 rounded-2xl flex flex-col sm:flex-row items-center gap-2 border border-slate-200 shadow-2xs">
            <button
              type="button"
              className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-[#12315A] text-white shadow-xs flex items-center justify-center gap-2"
            >
              <GraduationCap className="w-4 h-4 text-amber-400" />
              <span>Admission Applications & Inquiries ({inquiries.length})</span>
            </button>
            {canViewRegisteredStudents && (
              <button
                type="button"
                onClick={() => setActiveTab('registered-students')}
                className="w-full sm:flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-white text-slate-700 hover:bg-slate-50 hover:text-blue-900 border border-slate-200 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <UserCheck className="w-4 h-4 text-blue-700" />
                <span>Mock Exam Registered Students ({mockTestRegistrations.length}) &rarr;</span>
              </button>
            )}
          </div>

          {/* Inquiries Header & Batch Actions */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
                  <GraduationCap className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#12315A]">
                    Student Application Forms & Admission Inquiries
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total Applications: <strong>{inquiries.length}</strong> • New:{' '}
                    <strong>{stats.newInquiries}</strong> • Pending Payment Verifications:{' '}
                    <strong>{stats.pendingPayments}</strong>
                    {lastInquiriesSyncAt && (
                      <span className="ml-2 text-slate-400">• Synced at {lastInquiriesSyncAt}</span>
                    )}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                disabled={isRefreshingInquiries}
                onClick={() => handleRefreshInquiries(false)}
                className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-60"
                title="Pull latest submitted student application forms from Supabase cloud database"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-amber-300 ${isRefreshingInquiries ? 'animate-spin' : ''}`} />
                <span>{isRefreshingInquiries ? 'Refreshing...' : 'Refresh Applications'}</span>
              </button>

              {/* Delete Sample / Demo Data Button */}
              {canDeleteRecords && (() => {
                const demoList = inquiries.filter(
                  (i) =>
                    i.id === 'inq-1' ||
                    i.id === 'inq-2' ||
                    i.id === 'inq-3' ||
                    i.id === 'inq-4' ||
                    i.id === 'inq-5' ||
                    i.referenceNumber.startsWith('SSS-ADM-2026-100')
                );
                if (demoList.length === 0) return null;
                return (
                  <button
                    type="button"
                    onClick={async () => {
                      if (
                        confirm(
                          `Delete all ${demoList.length} sample admission records (Aayush, Pooja, Bibek, Sunil, Prashant)?\n\nThis will permanently remove them from both local storage and your Supabase database.`
                        )
                      ) {
                        const ids = demoList.map((d) => d.id);
                        await deleteMultipleInquiries(ids);
                        setInquiryToastMessage(
                          `Successfully deleted ${ids.length} sample inquiry record(s) from database!`
                        );
                        setTimeout(() => setInquiryToastMessage(null), 3500);
                      }
                    }}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                    title="Remove sample student inquiry records"
                  >
                    <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                    <span>Delete Sample Data ({demoList.length})</span>
                  </button>
                );
              })()}

              {/* Delete All Inquiries Button */}
              {canDeleteRecords && inquiries.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Admission Inquiries',
                      message: `Are you sure you want to permanently delete ALL ${inquiries.length} inquiries? This action cannot be undone.`,
                      confirmLabel: `Delete All (${inquiries.length})`,
                      onConfirm: async () => {
                        await clearAllInquiries();
                        setSelectedInquiryIds([]);
                        setInquiryToastMessage('All admission inquiries permanently deleted.');
                        setTimeout(() => setInquiryToastMessage(null), 3500);
                      },
                    });
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                  title="Delete all inquiries"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({inquiries.length})</span>
                </button>
              )}

              {/* Export CSV Button */}
              {canExportCsv && (
                <button
                  type="button"
                  onClick={exportInquiriesCSV}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-[#12315A] bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer shadow-2xs"
                >
                  <Download className="w-3.5 h-3.5 text-blue-700" />
                  <span>Export CSV</span>
                </button>
              )}
            </div>
          </div>

          {inquiriesSyncError && (
            <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 text-xs font-semibold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                <span>Cloud sync notice: {inquiriesSyncError}</span>
              </div>
              <button
                type="button"
                onClick={() => setInquiriesSyncError(null)}
                className="text-amber-700 hover:text-amber-900 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Toast Notification Alert */}
          {inquiryToastMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center justify-between shadow-xs animate-fadeIn">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{inquiryToastMessage}</span>
              </div>
              <button
                onClick={() => setInquiryToastMessage(null)}
                className="text-emerald-700 hover:text-emerald-900 p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Search & Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="relative w-full md:w-80">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search student, ref ID, phone..."
                value={inquirySearch}
                onChange={(e) => setInquirySearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500 bg-slate-50/50"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto text-xs pb-1 sm:pb-0">
              <span className="font-bold text-slate-400 uppercase text-[10px] shrink-0">Filter:</span>
              {(
                [
                  'ALL',
                  'Needs Verification',
                  'Verified & Enrolled',
                  'New',
                  'Contacted',
                  'Follow-up Required',
                  'Admission Confirmed',
                  'Closed',
                ] as const
              ).map((st) => (
                <button
                  key={st}
                  onClick={() => setInquiryStatusFilter(st)}
                  className={`px-3 py-1.5 rounded-lg font-semibold shrink-0 transition-colors flex items-center gap-1.5 cursor-pointer ${
                    inquiryStatusFilter === st
                      ? 'bg-[#12315A] text-white shadow-sm'
                      : st === 'Needs Verification'
                      ? 'bg-amber-100 text-amber-900 hover:bg-amber-200'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                  }`}
                >
                  <span>{st}</span>
                  {st === 'Needs Verification' && stats.pendingPayments > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-amber-500 text-white">
                      {stats.pendingPayments}
                    </span>
                  )}
                  {st === 'Verified & Enrolled' && stats.verifiedStudents > 0 && (
                    <span className="px-1.5 py-0.2 rounded-full text-[10px] font-bold bg-emerald-600 text-white">
                      {stats.verifiedStudents}
                    </span>
                  )}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="px-3 py-1.5 rounded-lg font-bold shrink-0 bg-white border border-slate-200 text-[#12315A] hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer ml-auto"
                title="Toggle Date Sort Order"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-700" />
                <span>{dateSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
              </button>
            </div>
          </div>

          {/* Multi-Select Batch Actions Bar */}
          {canDeleteRecords && selectedInquiryIds.length > 0 && (
            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-2xl flex items-center justify-between gap-3 text-xs animate-fadeIn shadow-xs">
              <div className="flex items-center gap-2 text-rose-950 font-bold">
                <CheckCircle2 className="w-4 h-4 text-rose-600" />
                <span>{selectedInquiryIds.length} student inquiry record(s) selected</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedInquiryIds([])}
                  className="px-3 py-1.5 rounded-xl text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 font-bold cursor-pointer"
                >
                  Deselect All
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (
                      confirm(
                        `Permanently delete all ${selectedInquiryIds.length} selected admission inquiry records?\n\nThis will remove them from local storage and Supabase database.`
                      )
                    ) {
                      const count = selectedInquiryIds.length;
                      await deleteMultipleInquiries(selectedInquiryIds);
                      setSelectedInquiryIds([]);
                      setInquiryToastMessage(`Successfully deleted ${count} selected inquiry record(s).`);
                      setTimeout(() => setInquiryToastMessage(null), 3500);
                    }
                  }}
                  className="px-4 py-1.5 rounded-xl text-white bg-rose-600 hover:bg-rose-700 font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Delete Selected ({selectedInquiryIds.length})</span>
                </button>
              </div>
            </div>
          )}

          {/* Inquiries Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                    {canDeleteRecords && (
                      <th className="py-3 px-3 w-8 text-center">
                        <input
                          type="checkbox"
                          aria-label="Select all inquiries"
                          checked={
                            filteredInquiries.length > 0 &&
                            filteredInquiries.every((i) => selectedInquiryIds.includes(i.id))
                          }
                          onChange={(e) => {
                            if (e.target.checked) {
                              setSelectedInquiryIds(filteredInquiries.map((i) => i.id));
                            } else {
                              setSelectedInquiryIds([]);
                            }
                          }}
                          className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer w-4 h-4"
                        />
                      </th>
                    )}
                    <th className="py-3 px-3">Ref Number</th>
                    <th className="py-3 px-4">Student Name</th>
                    <th className="py-3 px-4">Program & Level</th>
                    <th className="py-3 px-4">Assigned Batch</th>
                    <th className="py-3 px-4">Payment Proof</th>
                    <th className="py-3 px-4">Contact</th>
                    <th className="py-3 px-4">Mode & Shift</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredInquiries.length === 0 ? (
                    <tr>
                      <td colSpan={canDeleteRecords ? 10 : 9} className="py-12 px-6 text-center space-y-3">
                        <div className="w-12 h-12 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
                          <FileText className="w-6 h-6" />
                        </div>
                        {inquiries.length > 0 ? (
                          <div className="space-y-2">
                            <p className="font-bold text-slate-700 text-sm">
                              No student applications match the active filter ({inquiryStatusFilter})
                              {inquirySearch.trim() ? ` or search "${inquirySearch.trim()}"` : ''}.
                            </p>
                            <p className="text-xs text-slate-500">
                              There are {inquiries.length} total application form(s) recorded.
                            </p>
                            <button
                              type="button"
                              onClick={() => {
                                setInquiryStatusFilter('ALL');
                                setInquirySearch('');
                              }}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#12315A] text-white hover:bg-blue-900 cursor-pointer"
                            >
                              <span>Show All Applications ({inquiries.length})</span>
                            </button>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="font-bold text-slate-700 text-sm">
                              No student application forms loaded yet.
                            </p>
                            <p className="text-xs text-slate-500">
                              Click below to pull any newly submitted applications from Supabase cloud storage.
                            </p>
                            <button
                              type="button"
                              disabled={isRefreshingInquiries}
                              onClick={() => handleRefreshInquiries(false)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-[#12315A] text-white hover:bg-blue-900 cursor-pointer disabled:opacity-60"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingInquiries ? 'animate-spin' : ''}`} />
                              <span>{isRefreshingInquiries ? 'Refreshing...' : 'Refresh from Cloud'}</span>
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                  filteredInquiries.map((inq) => (
                    <tr
                      key={inq.id}
                      className={`hover:bg-slate-50 transition-colors ${
                        selectedInquiryIds.includes(inq.id) ? 'bg-rose-50/40' : ''
                      }`}
                    >
                      {canDeleteRecords && (
                        <td className="py-3 px-3 text-center">
                          <input
                            type="checkbox"
                            aria-label={`Select ${inq.referenceNumber}`}
                            checked={selectedInquiryIds.includes(inq.id)}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setSelectedInquiryIds((prev) => [...prev, inq.id]);
                              } else {
                                setSelectedInquiryIds((prev) => prev.filter((id) => id !== inq.id));
                              }
                            }}
                            className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer w-4 h-4"
                          />
                        </td>
                      )}
                      <td className="py-3 px-3 font-mono">
                        <span className="font-bold text-slate-800 block">{inq.referenceNumber}</span>
                        {inq.createdAt && (
                          <span className="text-[10px] text-slate-400 font-sans">
                            {new Date(inq.createdAt).toLocaleDateString()}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-bold text-slate-900">{inq.fullName}</p>
                        <p className="text-[11px] text-slate-400">{inq.address || 'Address unlisted'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-semibold text-slate-800">{inq.courseName}</p>
                        <p className="text-[11px] text-slate-500">{inq.academicLevel}</p>
                      </td>
                      <td className="py-3 px-4">
                        {(() => {
                          const resolved = resolveAssignedBatchInfo(inq);
                          const rowKey = `inq-${inq.id}`;
                          return (
                            <div className="flex items-center gap-1.5">
                              <select
                                disabled={!canCreateAndEdit}
                                value={resolved.batchId}
                                onChange={(e) => {
                                  if (!canCreateAndEdit) return;
                                  const chosenId = e.target.value;
                                  if (chosenId === '__create_new__') {
                                    setEditingGroup(null);
                                    setQuickCreateBatchConfig({
                                      defaultCourseSlug: inq.courseSlug,
                                      onCreated: (created) => {
                                        assignInquiryBatch(inq.id, created.id);
                                        showBatchFeedback(
                                          rowKey,
                                          `Created batch "${created.name || created.title}" & assigned ${inq.fullName}.`,
                                          setInquiryToastMessage
                                        );
                                      },
                                    });
                                    setIsGroupModalOpen(true);
                                    return;
                                  }
                                  const chosen = studentGroups.find((g) => g.id === chosenId);
                                  assignInquiryBatch(inq.id, chosenId);
                                  showBatchFeedback(
                                    rowKey,
                                    chosen
                                      ? `Assigned ${inq.fullName} to batch "${chosen.name || chosen.title}".`
                                      : `Cleared batch assignment for ${inq.fullName}.`,
                                    setInquiryToastMessage
                                  );
                                }}
                                className={`px-2 py-1 rounded-lg text-[11px] font-bold border max-w-[185px] focus:outline-none disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer ${
                                  resolved.batchId
                                    ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                    : 'bg-slate-50 text-slate-600 border-slate-200'
                                }`}
                              >
                                {renderBatchOptions(inq.courseSlug, resolved.batchId, resolved.batchName)}
                              </select>
                              {savedBatchKey === rowKey && (
                                <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                  ✓ Saved
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      <td className="py-3 px-4">
                        {inq.hasPaymentProof ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={async () => {
                                  if (inq.paymentProofUrl) {
                                    const resolved = await resolveInquiryProofUrl(inq);
                                    if (resolved) {
                                      setSelectedProofModalUrl(resolved);
                                    } else {
                                      handleOpenInquiryDetail(inq);
                                    }
                                  } else {
                                    handleOpenInquiryDetail(inq);
                                  }
                                }}
                                className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 border border-amber-300 text-amber-900 hover:bg-amber-100 transition-colors cursor-pointer"
                                title="Click to view payment slip"
                              >
                                <Receipt className="w-3 h-3 text-amber-600" />
                                <span>{inq.paymentMethod || 'Receipt'}</span>
                                {inq.paymentAmount && (
                                  <span className="font-mono text-slate-800">Rs.{inq.paymentAmount}</span>
                                )}
                              </button>
                            </div>
                            <div>
                              {inq.paymentVerified || inq.status === 'Verified & Enrolled' ? (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                  <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                  <span>Enrolled ({inq.assignedStudentId || 'ID Issued'})</span>
                                </span>
                              ) : canCreateAndEdit ? (
                                <button
                                  type="button"
                                  onClick={() => handleOpenInquiryDetail(inq)}
                                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-500 text-slate-950 text-[10px] font-bold shadow-2xs transition-colors cursor-pointer"
                                >
                                  <AlertCircle className="w-3 h-3 text-slate-950" />
                                  <span>Verify & Enroll</span>
                                </button>
                              ) : (
                                <span className="text-[10px] font-semibold text-amber-700">Pending Verification</span>
                              )}
                            </div>
                          </div>
                        ) : (
                          <div className="space-y-0.5">
                            <span className="text-slate-400 text-[11px] block">No slip attached</span>
                            {inq.status === 'Verified & Enrolled' ? (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                                <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                <span>Manually Enrolled</span>
                              </span>
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <a href={`tel:${inq.phone}`} className="font-semibold text-blue-700 hover:underline block">
                          {inq.phone}
                        </a>
                        <p className="text-[11px] text-slate-400 truncate max-w-[120px]">{inq.email}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-medium text-slate-700">{inq.preferredMode}</span>
                        <p className="text-[11px] text-slate-400">{inq.preferredShift} Batch</p>
                      </td>
                      <td className="py-3 px-4">
                        <select
                          disabled={!canCreateAndEdit}
                          value={inq.status}
                          onChange={(e) => {
                            if (!canCreateAndEdit) return;
                            updateInquiryStatus(inq.id, e.target.value as InquiryStatus, 'Admin updated status');
                          }}
                          className={`px-2 py-1 rounded text-[11px] font-bold border focus:outline-none disabled:opacity-70 disabled:cursor-not-allowed ${
                            inq.status === 'Verified & Enrolled'
                              ? 'bg-emerald-100 text-emerald-900 border-emerald-300'
                              : inq.status === 'New'
                              ? 'bg-amber-100 text-amber-900 border-amber-300'
                              : inq.status === 'Admission Confirmed'
                              ? 'bg-blue-100 text-blue-900 border-blue-300'
                              : inq.status === 'Follow-up Required'
                              ? 'bg-purple-100 text-purple-900 border-purple-300'
                              : 'bg-slate-100 text-slate-800 border-slate-200'
                          }`}
                        >
                          <option value="New">New</option>
                          <option value="Verified & Enrolled">Verified & Enrolled</option>
                          <option value="Admission Confirmed">Admission Confirmed</option>
                          <option value="Contacted">Contacted</option>
                          <option value="Follow-up Required">Follow-up Required</option>
                          <option value="Closed">Closed</option>
                        </select>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            onClick={() => handleOpenInquiryDetail(inq)}
                            className="px-2.5 py-1 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 transition-colors cursor-pointer"
                          >
                            {canCreateAndEdit && inq.hasPaymentProof && !inq.paymentVerified ? 'Verify Proof' : 'Details'}
                          </button>
                          {canDeleteRecords && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmAction({
                                  title: 'Delete Admission Inquiry',
                                  message: `Permanently delete inquiry ${inq.referenceNumber} for ${inq.fullName}?`,
                                  confirmLabel: 'Delete Inquiry',
                                  onConfirm: async () => {
                                    await deleteInquiry(inq.id);
                                    setSelectedInquiryIds((prev) => prev.filter((id) => id !== inq.id));
                                    setInquiryToastMessage(
                                      `Inquiry ${inq.referenceNumber} (${inq.fullName}) deleted successfully.`
                                    );
                                    setTimeout(() => setInquiryToastMessage(null), 3500);
                                  },
                                });
                              }}
                              className="px-2.5 py-1 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                              title={`Delete inquiry ${inq.referenceNumber}`}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                              <span>Delete</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Inquiry Detail & Payment Verification Modal */}
      {selectedInquiryDetail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-6 text-xs sm:text-sm">
            <button
              onClick={() => setSelectedInquiryDetail(null)}
              className="absolute top-5 right-5 p-2 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {verificationSuccessToast && (
              <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                <p className="font-bold text-xs">{verificationSuccessToast}</p>
              </div>
            )}

            <div className="space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded border border-amber-200">
                  Ref: {selectedInquiryDetail.referenceNumber}
                </span>
                <span
                  className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded ${
                    selectedInquiryDetail.status === 'Verified & Enrolled'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  Status: {selectedInquiryDetail.status}
                </span>
                {selectedInquiryDetail.assignedStudentId && (
                  <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-900">
                    ID: {selectedInquiryDetail.assignedStudentId}
                  </span>
                )}
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-slate-900">
                {selectedInquiryDetail.fullName}
              </h2>
              <p className="text-slate-500 text-xs">
                Submitted on {new Date(selectedInquiryDetail.createdAt).toLocaleString()}
              </p>
            </div>

            {/* Applicant Details */}
            <div className="grid grid-cols-2 gap-4 p-4 rounded-2xl bg-slate-50 border border-slate-100">
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Course & Board</p>
                <p className="font-bold text-slate-800">{selectedInquiryDetail.courseName}</p>
                <p className="text-xs text-slate-500">{selectedInquiryDetail.board}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Level & Subjects</p>
                <p className="font-bold text-slate-800">{selectedInquiryDetail.academicLevel || 'N/A'}</p>
                <p className="text-xs text-slate-500">
                  {selectedInquiryDetail.subjectsOfInterest || 'All offered subjects'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Contact Details</p>
                <p className="font-bold text-blue-700">{selectedInquiryDetail.phone}</p>
                <p className="text-xs text-slate-500">{selectedInquiryDetail.email}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase text-slate-400">Mode & Shift</p>
                <p className="font-bold text-slate-800">{selectedInquiryDetail.preferredMode}</p>
                <p className="text-xs text-slate-500">{selectedInquiryDetail.preferredShift} Batch</p>
              </div>
            </div>

            {/* Admin Assigned Academic Batch Control (works before and after enrollment) */}
            <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-900">
                  Assigned Academic Batch (Admin Control)
                </p>
                <p className="text-[11px] text-indigo-800">
                  Decide which batch this student belongs to. Updates student group roster and portal access live.
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {(() => {
                  const resolved = resolveAssignedBatchInfo(selectedInquiryDetail);
                  return (
                    <select
                      disabled={!canCreateAndEdit}
                      value={resolved.batchId}
                      onChange={(e) => {
                        if (!canCreateAndEdit) return;
                        const chosenId = e.target.value;
                        if (chosenId === '__create_new__') {
                          setEditingGroup(null);
                          setQuickCreateBatchConfig({
                            defaultCourseSlug: selectedInquiryDetail.courseSlug,
                            onCreated: (created) => {
                              assignInquiryBatch(selectedInquiryDetail.id, created.id);
                              setAssignedBatchIdInput(created.id);
                              setSelectedInquiryDetail((prev: any) =>
                                prev
                                  ? {
                                      ...prev,
                                      batchId: created.id,
                                      batchName: created.name || created.title,
                                    }
                                  : null
                              );
                              setVerificationSuccessToast(
                                `Created batch "${created.name || created.title}" & assigned ${selectedInquiryDetail.fullName}.`
                              );
                            },
                          });
                          setIsGroupModalOpen(true);
                          return;
                        }
                        const chosen = studentGroups.find((g) => g.id === chosenId);
                        assignInquiryBatch(selectedInquiryDetail.id, chosenId);
                        setAssignedBatchIdInput(chosenId);
                        setSelectedInquiryDetail((prev: any) =>
                          prev
                            ? {
                                ...prev,
                                batchId: chosen?.id,
                                batchName: chosen ? chosen.name || chosen.title : undefined,
                              }
                            : null
                        );
                        setVerificationSuccessToast(
                          chosen
                            ? `${selectedInquiryDetail.fullName} assigned to batch "${chosen.name || chosen.title}".`
                            : `Batch assignment cleared for ${selectedInquiryDetail.fullName}.`
                        );
                      }}
                      className="px-3 py-2 rounded-xl border border-indigo-300 bg-white text-xs font-bold text-slate-900 focus:ring-2 focus:ring-indigo-500 focus:outline-none max-w-[245px] disabled:opacity-65 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {renderBatchOptions(
                        selectedInquiryDetail.courseSlug,
                        resolved.batchId,
                        resolved.batchName
                      )}
                    </select>
                  );
                })()}
              </div>
            </div>

            {selectedInquiryDetail.message && (
              <div className="p-3.5 rounded-xl bg-blue-50/50 border border-blue-100 text-xs space-y-1">
                <p className="font-bold text-blue-900 uppercase text-[10px]">Student Message / Query</p>
                <p className="text-slate-700">{selectedInquiryDetail.message}</p>
              </div>
            )}

            {/* PAYMENT PROOF & ENROLLMENT VERIFICATION SECTION */}
            <div className="p-5 rounded-2xl border-2 border-amber-300 bg-gradient-to-br from-amber-50/50 via-white to-blue-50/30 space-y-4">
              <div className="flex items-center justify-between border-b border-amber-200/60 pb-2">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-amber-600" />
                  <h3 className="font-bold text-sm text-[#12315A]">
                    Tuition Fee Payment Proof & Student Verification
                  </h3>
                </div>
                {selectedInquiryDetail.hasPaymentProof ? (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">
                    Slip Attached
                  </span>
                ) : (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                    No Slip Uploaded
                  </span>
                )}
              </div>

              {selectedInquiryDetail.hasPaymentProof ? (
                <div className="space-y-4">
                  {/* Voucher Preview & Metadata */}
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center">
                    {/* Voucher Image / Slip */}
                    <div className="sm:col-span-5 bg-white p-2 rounded-xl border border-slate-200 shadow-xs text-center space-y-1.5">
                      {selectedInquiryDetail.paymentProofUrl ? (
                        <div>
                          <img
                            src={selectedInquiryDetail.paymentProofUrl}
                            alt="Payment Voucher"
                            onClick={() => setSelectedProofModalUrl(selectedInquiryDetail.paymentProofUrl)}
                            className="w-full h-36 object-contain rounded-lg border border-slate-100 bg-slate-50 hover:opacity-90 transition-opacity cursor-pointer"
                            title="Click to view full voucher preview"
                          />
                          <button
                            type="button"
                            onClick={() => setSelectedProofModalUrl(selectedInquiryDetail.paymentProofUrl)}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-blue-700 hover:underline mt-1 cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>View Full Resolution Slip</span>
                          </button>
                        </div>
                      ) : (
                        <div className="h-32 flex flex-col items-center justify-center bg-slate-50 rounded-lg text-slate-400">
                          <Receipt className="w-8 h-8 mb-1" />
                          <p className="text-[11px]">Voucher file attached</p>
                        </div>
                      )}
                      <p className="text-[10px] text-slate-500 font-medium truncate">
                        {selectedInquiryDetail.paymentProofName || 'Voucher_receipt.png'} •{' '}
                        {selectedInquiryDetail.paymentProofSize || 'Image'}
                      </p>
                    </div>

                    {/* Payment Metadata */}
                    <div className="sm:col-span-7 space-y-2 text-xs">
                      <div className="grid grid-cols-2 gap-2">
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            Payment Method
                          </span>
                          <span className="font-bold text-slate-900">
                            {selectedInquiryDetail.paymentMethod || 'eSewa'}
                          </span>
                        </div>
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            Deposited Amount
                          </span>
                          <span className="font-bold text-emerald-700 font-mono text-sm">
                            NPR {selectedInquiryDetail.paymentAmount || 'N/A'}
                          </span>
                        </div>
                      </div>

                      <div className="p-2 bg-white rounded-lg border border-slate-200">
                        <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                          Transaction ID / Ref
                        </span>
                        <span className="font-mono font-bold text-slate-900">
                          {selectedInquiryDetail.transactionReference || 'Not provided'}
                        </span>
                      </div>

                      {selectedInquiryDetail.paymentRemarks && (
                        <div className="p-2 bg-white rounded-lg border border-slate-200">
                          <span className="text-[10px] text-slate-400 block font-semibold uppercase">
                            Student Payment Remarks
                          </span>
                          <p className="text-slate-700 text-[11px]">
                            {selectedInquiryDetail.paymentRemarks}
                          </p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Verification Actions Box */}
                  {selectedInquiryDetail.paymentVerified ||
                  selectedInquiryDetail.status === 'Verified & Enrolled' ? (
                    <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-300 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2">
                        <div className="flex items-center gap-2 text-emerald-900">
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                          <div>
                            <p className="font-bold text-xs sm:text-sm">
                              Enrolled & Officially Verified Student
                            </p>
                            <p className="text-[11px] text-emerald-800">
                              Verified by {selectedInquiryDetail.verifiedBy || 'Administrator'} • Login ID:{' '}
                              <strong>{selectedInquiryDetail.assignedStudentId}</strong>
                              {selectedInquiryDetail.batchName ? ` • Batch: ${selectedInquiryDetail.batchName}` : ''}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => {
                            const loginId = assignedStudentIdInput || normalizeMobileNumber(selectedInquiryDetail.phone) || selectedInquiryDetail.assignedStudentId;
                            const msg = `Namaste ${selectedInquiryDetail.fullName}! Your admission and payment of NPR ${selectedInquiryDetail.paymentAmount || ''} for ${selectedInquiryDetail.courseName} at Shikshyalaya Shaikshik Sanstha has been verified. Your Student Portal Login ID is your registered mobile number: ${loginId}. Please log in to access enrolled study materials & live classes: https://shikshyalaya.edu.np/student/login`;
                            navigator.clipboard.writeText(msg);
                            setCopiedWelcomeMessage(true);
                            setTimeout(() => setCopiedWelcomeMessage(false), 2500);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer"
                        >
                          {copiedWelcomeMessage ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Copied Welcome Msg!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copy WhatsApp/SMS Notification</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                      <div className="flex items-start gap-2 text-amber-900">
                        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="font-bold text-xs">Awaiting Administrator Verification</p>
                          <p className="text-[11px] text-amber-800">
                            Check the deposited amount and transaction ID against the institute eSewa or bank
                            account. Once verified, approving will activate the student's portal access to
                            study materials.
                          </p>
                        </div>
                      </div>

                      {canCreateAndEdit && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                            <div>
                              <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                                Student Login ID (Mobile Number)
                              </label>
                              <input
                                type="text"
                                value={assignedStudentIdInput}
                                onChange={(e) => setAssignedStudentIdInput(e.target.value)}
                                placeholder="e.g. 98XXXXXXXX"
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              />
                            </div>

                            <div>
                              <label className="block text-[10px] font-bold text-slate-700 uppercase mb-1">
                                Assign Academic Batch
                              </label>
                              <select
                                value={assignedBatchIdInput}
                                onChange={(e) => setAssignedBatchIdInput(e.target.value)}
                                className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                              >
                                <option value="">Auto / Course Default Batch</option>
                                {studentGroups
                                  .slice()
                                  .sort((a, b) =>
                                    a.courseSlug === selectedInquiryDetail.courseSlug ? -1 : b.courseSlug === selectedInquiryDetail.courseSlug ? 1 : 0
                                  )
                                  .map((g) => (
                                    <option key={g.id} value={g.id}>
                                      {g.name || g.title} ({g.shift} • {g.batchYear})
                                    </option>
                                  ))}
                              </select>
                            </div>
                          </div>

                          <div className="flex justify-end pt-1">
                            <button
                              type="button"
                              onClick={() => {
                                const chosenBatch = studentGroups.find((g) => g.id === assignedBatchIdInput);
                                verifyAndEnrollApplicant(
                                  selectedInquiryDetail.id,
                                  assignedStudentIdInput,
                                  undefined,
                                  assignedBatchIdInput || undefined
                                );
                                setSelectedInquiryDetail((prev: any) => ({
                                  ...prev,
                                  status: 'Verified & Enrolled',
                                  paymentVerified: true,
                                  assignedStudentId: assignedStudentIdInput,
                                  batchId: chosenBatch?.id || prev.batchId,
                                  batchName: chosenBatch ? (chosenBatch.name || chosenBatch.title) : prev.batchName,
                                  verifiedBy: currentUser?.name || 'Administrator',
                                  verifiedAt: new Date().toISOString(),
                                }));
                                setVerificationSuccessToast(
                                  `Student ${selectedInquiryDetail.fullName} has been verified and enrolled with ID ${assignedStudentIdInput}${chosenBatch ? ` (${chosenBatch.name || chosenBatch.title})` : ''}!`
                                );
                              }}
                              className="w-full sm:w-auto px-5 py-2.5 rounded-xl font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow-md flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                              <span>Verify Payment & Enroll Student</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                /* No payment proof attached case */
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    Student has not yet attached an electronic payment voucher. If they deposited cash directly
                    at the campus admissions desk, you can manually verify and enroll them below.
                  </p>
                  {selectedInquiryDetail.status !== 'Verified & Enrolled' ? (
                    canCreateAndEdit ? (
                    <div className="space-y-2.5 pt-1">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <input
                          type="text"
                          value={assignedStudentIdInput}
                          onChange={(e) => setAssignedStudentIdInput(e.target.value)}
                          placeholder="Student Login ID / Mobile (e.g. 98XXXXXXXX)"
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-mono font-bold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                        <select
                          value={assignedBatchIdInput}
                          onChange={(e) => setAssignedBatchIdInput(e.target.value)}
                          className="w-full px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs font-semibold focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        >
                          <option value="">Auto / Course Default Batch</option>
                          {studentGroups
                            .slice()
                            .sort((a, b) =>
                              a.courseSlug === selectedInquiryDetail.courseSlug ? -1 : b.courseSlug === selectedInquiryDetail.courseSlug ? 1 : 0
                            )
                            .map((g) => {
                              const bName = g.name || g.title;
                              const numSuffix =
                                g.batchNumber && !bName.toLowerCase().includes(g.batchNumber.toLowerCase())
                                  ? ` • Batch ${g.batchNumber}`
                                  : '';
                              return (
                                <option key={g.id} value={g.id}>
                                  {bName}
                                  {numSuffix} ({g.shift} • {g.batchYear})
                                </option>
                              );
                            })}
                        </select>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const chosenBatch = studentGroups.find((g) => g.id === assignedBatchIdInput);
                          verifyAndEnrollApplicant(
                            selectedInquiryDetail.id,
                            assignedStudentIdInput,
                            'Student enrolled via direct campus desk payment verification.',
                            assignedBatchIdInput || undefined
                          );
                          setSelectedInquiryDetail((prev: any) => ({
                            ...prev,
                            status: 'Verified & Enrolled',
                            paymentVerified: true,
                            assignedStudentId: assignedStudentIdInput,
                            batchId: chosenBatch?.id || prev.batchId,
                            batchName: chosenBatch ? (chosenBatch.name || chosenBatch.title) : prev.batchName,
                            verifiedBy: currentUser?.name || 'Administrator',
                            verifiedAt: new Date().toISOString(),
                          }));
                          setVerificationSuccessToast(
                            `Student ${selectedInquiryDetail.fullName} manually enrolled with ID ${assignedStudentIdInput}!`
                          );
                        }}
                        className="px-4 py-2 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 transition-colors shadow-sm flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Shield className="w-4 h-4 text-amber-400" />
                        <span>Manual Campus Desk Verification & Enroll</span>
                      </button>
                    </div>
                    ) : (
                      <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
                        View-only access: verification &amp; enrollment require edit permissions.
                      </div>
                    )
                  ) : (
                    <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                      <span>
                        Enrolled Student • Login ID: {selectedInquiryDetail.assignedStudentId}
                        {selectedInquiryDetail.batchName ? ` • Batch: ${selectedInquiryDetail.batchName}` : ''}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Internal Admin Notes */}
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                Internal Administrative Follow-up Notes
              </h4>

              <div className="space-y-2 max-h-40 overflow-y-auto">
                {selectedInquiryDetail.adminNotes?.map((note: any, idx: number) => (
                  <div key={idx} className="p-2.5 rounded-lg bg-slate-50 border border-slate-100 text-xs">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-0.5">
                      <span className="font-bold text-slate-600">{note.by}</span>
                      <span>{note.date}</span>
                    </div>
                    <p className="text-slate-700">{note.text}</p>
                  </div>
                ))}
              </div>

              {/* Add Note Form */}
              {canCreateAndEdit && (
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Record follow-up result or phone note..."
                    value={newNoteText}
                    onChange={(e) => setNewNoteText(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (newNoteText.trim()) {
                        addInquiryNote(selectedInquiryDetail.id, newNoteText);
                        setNewNoteText('');
                        // Update active modal view
                        setSelectedInquiryDetail((prev: any) => ({
                          ...prev,
                          adminNotes: [
                            ...(prev.adminNotes || []),
                            { date: new Date().toLocaleDateString(), text: newNoteText, by: 'Administrator' },
                          ],
                        }));
                      }
                    }}
                    className="px-4 py-2 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 text-xs cursor-pointer"
                  >
                    Save Note
                  </button>
                </div>
              )}
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
              {canDeleteRecords ? (
                <button
                  type="button"
                  onClick={() => {
                    const target = selectedInquiryDetail;
                    setConfirmAction({
                      title: 'Delete Admission Inquiry',
                      message: `Permanently delete inquiry ${target.referenceNumber} for ${target.fullName}?`,
                      confirmLabel: 'Delete Inquiry',
                      onConfirm: async () => {
                        await deleteInquiry(target.id);
                        setSelectedInquiryDetail(null);
                        setInquiryToastMessage(
                          `Inquiry ${target.referenceNumber} has been permanently deleted.`
                        );
                        setTimeout(() => setInquiryToastMessage(null), 3500);
                      },
                    });
                  }}
                  className="px-3.5 py-2 rounded-xl font-bold text-rose-600 hover:text-rose-700 hover:bg-rose-50 text-xs flex items-center gap-1.5 cursor-pointer border border-rose-200 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete This Inquiry</span>
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={() => setSelectedInquiryDetail(null)}
                className="px-5 py-2.5 rounded-xl font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 text-xs cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* FULL RESOLUTION PAYMENT PROOF PREVIEW MODAL */}
      {selectedProofModalUrl && (
        <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-3xl w-full p-5 sm:p-6 shadow-2xl border border-slate-200 space-y-4 relative">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <Receipt className="w-5 h-5 text-amber-600" />
                <h3 className="font-bold text-sm text-[#12315A]">Payment Voucher Preview</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProofModalUrl(null)}
                className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="max-h-[70vh] overflow-auto flex items-center justify-center bg-slate-50 p-2 rounded-2xl border border-slate-200">
              <img
                src={selectedProofModalUrl}
                alt="Payment Voucher Full Preview"
                className="max-h-[65vh] w-auto object-contain rounded-lg shadow-sm"
              />
            </div>

            <div className="flex items-center justify-between text-xs pt-1">
              <span className="text-slate-400 text-[11px]">Official Tuition Deposit Receipt</span>
              <button
                type="button"
                onClick={() => setSelectedProofModalUrl(null)}
                className="px-4 py-2 rounded-xl font-bold bg-[#12315A] text-white hover:bg-blue-900 cursor-pointer"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB: REGISTERED STUDENTS (MOCK EXAMINATIONS) */}
      {activeTab === 'registered-students' && canViewRegisteredStudents && (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Registered Students & Exam Shifts')}
          {/* Top Status & Shift Controller Action Header */}
          <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-2.5 rounded-2xl bg-blue-50 text-blue-700">
                  <UserCheck className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#12315A]">
                    Registered Students — Mock Exam Series
                  </h3>
                  <p className="text-xs text-slate-500">
                    Total Registered Candidates: <strong>{mockTestRegistrations.length}</strong> • Filtered Results: <strong>{filteredRegistrations.length}</strong>
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={async () => {
                  setIsRefreshingRegistrations(true);
                  await refreshMockRegistrations();
                  setIsRefreshingRegistrations(false);
                  setRegStudentToast('Mock test candidate registrations synced successfully.');
                  setTimeout(() => setRegStudentToast(null), 3000);
                }}
                disabled={isRefreshingRegistrations}
                className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-blue-900 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-xs"
                title="Sync and pull latest candidate registrations from cloud database"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingRegistrations ? 'animate-spin text-blue-700' : 'text-blue-600'}`} />
                <span>{isRefreshingRegistrations ? 'Syncing...' : 'Sync / Refresh'}</span>
              </button>

              {canCreateAndEdit && (
                <button
                  type="button"
                  onClick={handleOpenAddShift}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-900 bg-amber-400 hover:bg-amber-300 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Clock className="w-3.5 h-3.5 text-slate-950" />
                  <span>+ Fix / Add Exam Shift Time</span>
                </button>
              )}

              {canExportCsv && (
                <button
                  type="button"
                  onClick={() => {
                    const headers = ['Ref Number', 'Name', 'Phone', 'Email', 'Course', 'Semester/Year', 'Assigned Batch', 'Subjects', 'Exam Shift', 'Mode', 'Status', 'Date'];
                    const rows = mockTestRegistrations.map((r) => [
                      r.referenceNumber,
                      r.fullName,
                      r.phone,
                      r.email,
                      r.courseName,
                      r.semesterOrYear || '',
                      r.batchName || 'Unassigned',
                      (r.enrolledSubjects || []).join('; '),
                      r.shift || '',
                      r.preferredMode || '',
                      r.status,
                      r.createdAt,
                    ]);
                    const csvContent =
                      'data:text/csv;charset=utf-8,' +
                      [headers.join(','), ...rows.map((e) => e.map((x) => `"${(x || '').replace(/"/g, '""')}"`).join(','))].join('\n');
                    const encodedUri = encodeURI(csvContent);
                    const link = document.createElement('a');
                    link.setAttribute('href', encodedUri);
                    link.setAttribute('download', `mock_exam_registered_students_${Date.now()}.csv`);
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Export CSV</span>
                </button>
              )}

              {canDeleteRecords && mockTestRegistrations.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Registered Students',
                      message: `Permanently delete ALL ${mockTestRegistrations.length} mock test student registrations? This cannot be undone.`,
                      confirmLabel: `Delete All (${mockTestRegistrations.length})`,
                      onConfirm: () => {
                        clearAllMockTestRegistrations();
                        setRegStudentToast('All registered students deleted permanently.');
                        setTimeout(() => setRegStudentToast(null), 3000);
                      },
                    });
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({mockTestRegistrations.length})</span>
                </button>
              )}
            </div>
          </div>

          {regStudentToast && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>{regStudentToast}</span>
            </div>
          )}

          {shiftToast && (
            <div className="p-3.5 rounded-2xl bg-blue-50 border border-blue-300 text-blue-900 text-xs font-bold flex items-center gap-2 animate-fadeIn">
              <CheckCircle2 className="w-4 h-4 text-blue-600" />
              <span>{shiftToast}</span>
            </div>
          )}

          {/* ADMIN-CONFIGURED FIXED EXAM SHIFTS & TIMINGS BAR */}
          <div className="bg-gradient-to-r from-[#12315A] to-[#1e467b] text-white p-5 sm:p-6 rounded-3xl shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-400 text-slate-950 mb-1">
                  <Clock className="w-3 h-3" />
                  <span>Admin-Fixed Exam Schedules</span>
                </span>
                <h4 className="text-sm sm:text-base font-bold text-white">
                  Available Exam Shifts & Fixed Hours for Candidates
                </h4>
                <p className="text-xs text-blue-200">
                  Students registering for mock tests must choose from these administrator-authorized time slots.
                </p>
              </div>

              {canCreateAndEdit && (
                <button
                  type="button"
                  onClick={handleOpenAddShift}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold bg-white/20 hover:bg-white/30 text-white transition-colors flex items-center gap-1.5 self-start sm:self-auto cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>New Shift Slot</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {(settings.mockExamShifts || []).map((shift) => (
                <div
                  key={shift.id}
                  className={`p-3.5 rounded-2xl border transition-all ${
                    shift.isActive
                      ? 'bg-white/10 border-white/20 text-white'
                      : 'bg-white/5 border-white/10 text-white/60 opacity-70'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-black text-sm text-amber-300">
                          {shift.shiftName}
                        </span>
                        <span
                          className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase ${
                            shift.isActive
                              ? 'bg-emerald-400 text-slate-950'
                              : 'bg-slate-400 text-slate-950'
                          }`}
                        >
                          {shift.isActive ? 'Active Slot' : 'Paused'}
                        </span>
                      </div>
                      <p className="font-mono text-xs font-bold mt-1 text-white">
                        {shift.timeSlot}
                      </p>
                      {shift.reportingTime && (
                        <p className="text-[10px] text-blue-200">
                          Reporting: {shift.reportingTime}
                        </p>
                      )}
                      {shift.days && (
                        <p className="text-[10px] text-blue-200">
                          Days: {shift.days}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {canEditShifts && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleToggleShiftStatus(shift.id)}
                            className="p-1 rounded text-white/70 hover:text-white hover:bg-white/20 text-[10px] font-bold"
                            title={shift.isActive ? 'Pause Shift' : 'Activate Shift'}
                          >
                            {shift.isActive ? 'Disable' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEditShift(shift)}
                            className="p-1 rounded text-white/70 hover:text-white hover:bg-white/20"
                            title="Edit Shift"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                      {canDeleteShifts && (
                        <button
                          type="button"
                          onClick={() => handleDeleteShift(shift.id, shift.shiftName)}
                          className="p-1 rounded text-rose-300 hover:text-rose-100 hover:bg-rose-500/20"
                          title="Delete Shift"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Search & Filter Toolbar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search candidates by name, roll number, phone, email, reference number..."
                value={regStudentSearch}
                onChange={(e) => setRegStudentSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
              {/* Filter Course */}
              <select
                value={regStudentCourseFilter}
                onChange={(e) => setRegStudentCourseFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Programs</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>

              {/* Filter Status */}
              <select
                value={regStudentStatusFilter}
                onChange={(e) => setRegStudentStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Statuses</option>
                <option value="Registered">Registered</option>
                <option value="Confirmed">Confirmed</option>
                <option value="Attended">Attended</option>
                <option value="Completed">Completed</option>
                <option value="Cancelled">Cancelled</option>
              </select>

              {/* Filter Shift */}
              <select
                value={regStudentShiftFilter}
                onChange={(e) => setRegStudentShiftFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Exam Shifts</option>
                {(settings.mockExamShifts || []).map((s) => (
                  <option key={s.id} value={`${s.shiftName} (${s.timeSlot})`}>
                    {s.shiftName} ({s.timeSlot})
                  </option>
                ))}
              </select>

              {/* Filter Batch */}
              <select
                value={regStudentBatchFilter}
                onChange={(e) => setRegStudentBatchFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Batches</option>
                <option value="UNASSIGNED">Unassigned Batch</option>
                {studentGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name || g.title}
                  </option>
                ))}
              </select>

              {(regStudentSearch || regStudentCourseFilter !== 'ALL' || regStudentStatusFilter !== 'ALL' || regStudentShiftFilter !== 'ALL' || regStudentBatchFilter !== 'ALL') && (
                <button
                  type="button"
                  onClick={() => {
                    setRegStudentSearch('');
                    setRegStudentCourseFilter('ALL');
                    setRegStudentStatusFilter('ALL');
                    setRegStudentShiftFilter('ALL');
                    setRegStudentBatchFilter('ALL');
                  }}
                  className="px-2.5 py-2 text-xs text-rose-600 hover:underline font-bold"
                >
                  Reset Filters
                </button>
              )}

              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#12315A] cursor-pointer"
                title="Toggle Date Sort Order"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-700" />
                <span>Date: {dateSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
              </button>
            </div>
          </div>

          {/* Registered Students Table */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600">
                <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Ref Number</th>
                    <th className="py-3 px-4">Candidate Information</th>
                    <th className="py-3 px-4">Program & Level</th>
                    <th className="py-3 px-4">Assigned Batch</th>
                    <th className="py-3 px-4">Registered Subjects</th>
                    <th className="py-3 px-4">Admin-Fixed Shift & Time</th>
                    <th className="py-3 px-4">Mode</th>
                    <th className="py-3 px-4">Registration Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredRegistrations.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-12 text-center text-slate-400">
                        <UserCheck className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                        <p className="font-bold text-slate-700 text-sm">
                          No Registered Candidates Found
                        </p>
                        <p className="text-xs text-slate-400 mt-1">
                          {mockTestRegistrations.length === 0
                            ? 'Students who register for mock tests through the Mock Tests page will automatically show up here.'
                            : 'Try adjusting your search query or filters above.'}
                        </p>
                      </td>
                    </tr>
                  ) : (
                    filteredRegistrations.map((reg) => {
                      const cleanPhone = (reg.phone || '').replace(/[^0-9]/g, '');
                      return (
                        <tr key={reg.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3.5 px-4">
                            <span className="font-mono font-bold text-blue-900 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded text-[11px]">
                              {reg.referenceNumber}
                            </span>
                            <p className="text-[10px] text-slate-400 mt-1">
                              {new Date(reg.createdAt).toLocaleDateString()}
                            </p>
                          </td>

                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-900 text-sm">{reg.fullName}</p>
                            <p className="text-slate-600 font-mono text-[11px] mt-0.5">{reg.phone}</p>
                            {reg.email && (
                              <p className="text-slate-400 text-[10px]">{reg.email}</p>
                            )}
                            {reg.studentRollNo && (
                              <span className="inline-block mt-1 font-mono text-[10px] font-semibold text-purple-700 bg-purple-50 px-1.5 py-0.2 rounded border border-purple-200">
                                Roll: {reg.studentRollNo}
                              </span>
                            )}
                          </td>

                          <td className="py-3.5 px-4">
                            <p className="font-bold text-slate-800">{reg.courseName}</p>
                            <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                              {reg.semesterOrYear && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
                                  {reg.semesterOrYear}
                                </span>
                              )}
                              {reg.courseType && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-50 text-blue-800 border border-blue-200">
                                  {reg.courseType}
                                </span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            {(() => {
                              const resolved = resolveAssignedBatchInfo(reg);
                              const rowKey = `reg-tab-${reg.id}`;
                              return (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={resolved.batchId}
                                    disabled={!canCreateAndEdit}
                                    onChange={(e) => {
                                      if (!canCreateAndEdit) return;
                                      const chosenId = e.target.value;
                                      if (chosenId === '__create_new__') {
                                        setEditingGroup(null);
                                        setQuickCreateBatchConfig({
                                          defaultCourseSlug: reg.courseSlug,
                                          onCreated: (created) => {
                                            assignMockRegistrationBatch(reg.id, created.id);
                                            showBatchFeedback(
                                              rowKey,
                                              `Created batch "${created.name || created.title}" & assigned ${reg.fullName}.`,
                                              setRegStudentToast
                                            );
                                          },
                                        });
                                        setIsGroupModalOpen(true);
                                        return;
                                      }
                                      const chosen = studentGroups.find((g) => g.id === chosenId);
                                      assignMockRegistrationBatch(reg.id, chosenId);
                                      showBatchFeedback(
                                        rowKey,
                                        chosen
                                          ? `Assigned ${reg.fullName} to batch "${chosen.name || chosen.title}".`
                                          : `Cleared batch assignment for ${reg.fullName}.`,
                                        setRegStudentToast
                                      );
                                    }}
                                    className={`text-[11px] font-bold px-2 py-1 rounded-lg border max-w-[190px] focus:outline-none disabled:opacity-65 disabled:cursor-not-allowed ${
                                      canCreateAndEdit ? 'cursor-pointer' : ''
                                    } ${
                                      resolved.batchId
                                        ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                  >
                                    {renderBatchOptions(reg.courseSlug, resolved.batchId, resolved.batchName)}
                                  </select>
                                  {savedBatchKey === rowKey && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                      ✓ Saved
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {reg.enrolledSubjects && reg.enrolledSubjects.length > 0 ? (
                                reg.enrolledSubjects.map((s) => (
                                  <span
                                    key={s}
                                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200"
                                  >
                                    {s}
                                  </span>
                                ))
                              ) : (
                                <span className="text-slate-400 italic text-[11px]">All Course Subjects</span>
                              )}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="inline-flex items-center gap-1.5 bg-blue-50 text-blue-950 font-bold px-2.5 py-1 rounded-lg border border-blue-200">
                              <Clock className="w-3.5 h-3.5 text-blue-700 shrink-0" />
                              <span className="text-xs">{reg.shift || 'Morning Exam Shift (06:30 AM)'}</span>
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <span className="text-[11px] font-medium text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                              {reg.preferredMode || 'Online PDF'}
                            </span>
                          </td>

                          <td className="py-3.5 px-4">
                            <select
                              value={reg.status}
                              disabled={!canCreateAndEdit}
                              onChange={(e) => {
                                if (!canCreateAndEdit) return;
                                updateMockTestRegistrationStatus(
                                  reg.id,
                                  e.target.value as MockTestRegistration['status']
                                );
                                setRegStudentToast(`Updated status for ${reg.fullName} to "${e.target.value}".`);
                                setTimeout(() => setRegStudentToast(null), 3000);
                              }}
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg border focus:outline-none disabled:opacity-65 disabled:cursor-not-allowed ${
                                canCreateAndEdit ? 'cursor-pointer' : ''
                              } ${
                                reg.status === 'Confirmed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : reg.status === 'Attended'
                                  ? 'bg-purple-50 text-purple-800 border-purple-300'
                                  : reg.status === 'Completed'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : reg.status === 'Cancelled'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : 'bg-amber-50 text-amber-900 border-amber-300'
                              }`}
                            >
                              <option value="Registered">Registered</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Attended">Attended</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>

                          <td className="py-3.5 px-4 text-right">
                            <div className="flex items-center justify-end gap-1.5">
                              {cleanPhone && (
                                <a
                                  href={`https://wa.me/977${cleanPhone.replace(/^0+/, '')}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="p-1.5 rounded-lg text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 transition-colors"
                                  title="WhatsApp Chat"
                                >
                                  <MessageCircle className="w-4 h-4" />
                                </a>
                              )}
                              {canDeleteRecords && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setConfirmAction({
                                      title: 'Delete Student Registration',
                                      message: `Permanently delete registration for ${reg.fullName} (${reg.referenceNumber})?`,
                                      confirmLabel: 'Delete',
                                      onConfirm: () => {
                                        deleteMockTestRegistration(reg.id);
                                        setRegStudentToast(`Deleted registration for ${reg.fullName}.`);
                                        setTimeout(() => setRegStudentToast(null), 3000);
                                      },
                                    });
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="Delete Registration"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: COURSE MANAGEMENT */}
      {activeTab === 'courses' && canViewCourses && (() => {
        const missingDefaultsCount = INITIAL_COURSES.filter(
          (ic) => !courses.some((c) => c.slug === ic.slug || c.id === ic.id)
        ).length;
        const unpublishedDefaultsCount = courses.filter(
          (c) => INITIAL_COURSES.some((ic) => ic.slug === c.slug) && !c.published
        ).length;
        const canRestoreDefaults = missingDefaultsCount > 0 || unpublishedDefaultsCount > 0;

        return (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Courses & Syllabus Directory')}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#12315A]">Academic Courses Directory</h3>
              <p className="text-xs text-slate-400">
                Manage academic programs, subjects, and schedules ({courses.length} active)
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {canCreateAndEdit && canRestoreDefaults && (
                <button
                  type="button"
                  onClick={() => {
                    restoreDefaultCourses();
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 shadow-2xs cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-emerald-700" />
                  <span>
                    Restore All Default Courses ({missingDefaultsCount > 0 ? `+${missingDefaultsCount}` : INITIAL_COURSES.length})
                  </span>
                </button>
              )}
              {canDeleteRecords && courses.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Courses',
                      message: `Are you sure you want to permanently delete ALL ${courses.length} courses? This cannot be undone.`,
                      confirmLabel: `Delete All (${courses.length})`,
                      onConfirm: () => clearAllCourses(),
                    });
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({courses.length})</span>
                </button>
              )}
              {canCreateAndEdit && (
                <button
                  onClick={() => {
                    setEditingCourse(null);
                    setIsCourseModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Course</span>
                </button>
              )}
            </div>
          </div>

          {courses.length === 0 ? (
            <div className="bg-white p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-3">
              <BookOpen className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-[#12315A]">No Academic Courses Listed</h4>
              <p className="text-xs text-slate-500">
                {canCreateAndEdit
                  ? `Click "Restore All Default Courses" to bring back all ${INITIAL_COURSES.length} programs, or add a new custom course.`
                  : 'No academic courses are currently listed.'}
              </p>
              {canCreateAndEdit && (
                <div className="pt-1 flex items-center justify-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => restoreDefaultCourses()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restore All {INITIAL_COURSES.length} Default Courses</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {courses.map((c) => (
              <div
                key={c.id}
                className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                        {c.board}
                      </span>
                    </div>
                    {canCreateAndEdit ? (
                      <button
                        onClick={() => togglePublishCourse(c.id)}
                        className={`text-[10px] font-bold px-2 py-0.5 rounded cursor-pointer ${
                          c.published ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {c.published ? 'Published' : 'Draft'}
                      </button>
                    ) : (
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          c.published ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {c.published ? 'Published' : 'Draft'}
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{c.title}</h4>
                  {c.syllabusVersion && (
                    <p className="text-[10px] font-semibold text-slate-500">
                      Syllabus: {c.syllabusVersion}
                    </p>
                  )}
                  <p className="text-xs text-slate-500 line-clamp-2">{c.shortDescription}</p>
                  <p className="text-[11px] text-slate-600 font-medium">
                    Subjects: <strong>{c.subjectsOffered.length}</strong> modules
                  </p>
                </div>

                <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <Link to={`/courses/${c.slug}`} className="text-blue-700 font-bold hover:underline">
                    View Page &rarr;
                  </Link>
                  <div className="flex items-center gap-2">
                    {canCreateAndEdit && (
                      <button
                        onClick={() => {
                          setEditingCourse(c);
                          setIsCourseModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-blue-700 hover:bg-slate-100"
                        title="Edit Course"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDeleteRecords && (
                      <button
                        onClick={() => {
                          setConfirmAction({
                            title: 'Delete Course',
                            message: `Are you sure you want to permanently delete "${c.title}"?`,
                            confirmLabel: 'Delete Course',
                            onConfirm: () => deleteCourse(c.id),
                          });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Delete Course"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
        );
      })()}

      {/* Course Modal */}
      {isCourseModalOpen && canViewCourses && canCreateAndEdit && (
        <CourseEditModal
          course={editingCourse}
          onClose={() => setIsCourseModalOpen(false)}
          onSave={(data) => {
            if (editingCourse) {
              updateCourse(editingCourse.id, data);
            } else {
              addCourse(data as any);
            }
            setIsCourseModalOpen(false);
          }}
        />
      )}

      {/* TAB: STUDENT GROUPS & IMMEDIATE COMMUNICATION */}
      {activeTab === 'groups' && canViewBatches && (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Batches & Student Groups')}
          {groupToastMessage && (
            <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-300 text-emerald-950 text-xs font-bold flex items-center justify-between shadow-xs">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{groupToastMessage}</span>
              </div>
              <button
                onClick={() => setGroupToastMessage(null)}
                className="text-emerald-700 hover:text-emerald-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Group Header & Action */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-[#12315A]">
                  Enrolled Student Groups & Immediate Communication Center
                </h3>
                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                  Notice Broadcast Hub
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Organize enrolled student mobile numbers by academic batch, send instant urgent notice broadcasts, and connect official WhatsApp groups.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              {canDeleteRecords && studentGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Student Groups',
                      message: `Permanently delete ALL ${studentGroups.length} student groups and their rosters? This cannot be undone.`,
                      confirmLabel: `Delete All (${studentGroups.length})`,
                      onConfirm: () => {
                        clearAllStudentGroups();
                        setGroupToastMessage('All student groups permanently deleted.');
                        setTimeout(() => setGroupToastMessage(null), 3000);
                      },
                    });
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({studentGroups.length})</span>
                </button>
              )}
              {canCreateAndEdit && (
                <button
                  onClick={() => {
                    setEditingGroup(null);
                    setIsGroupModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow transition-colors shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Create New Batch / Group</span>
                </button>
              )}
            </div>
          </div>

          {/* Quick Stats Banner */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Groups</span>
              <p className="text-xl font-black text-[#12315A]">{studentGroups.length}</p>
              <span className="text-[10px] text-blue-600 font-semibold">Cohorts / Batches</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Enrolled Students</span>
              <p className="text-xl font-black text-emerald-600">
                {studentGroups.reduce((acc, g) => acc + (g.members?.length || 0), 0)}
              </p>
              <span className="text-[10px] text-emerald-700 font-semibold">Active In Groups</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">WhatsApp Groups</span>
              <p className="text-xl font-black text-emerald-700">
                {studentGroups.filter((g) => g.whatsappGroupLink).length}
              </p>
              <span className="text-[10px] text-emerald-600 font-semibold">Connected Invites</span>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Urgent Broadcasts</span>
              <p className="text-xl font-black text-rose-600">
                {studentGroups.reduce((acc, g) => acc + (g.broadcasts?.length || 0), 0)}
              </p>
              <span className="text-[10px] text-rose-700 font-semibold">Notices Sent</span>
            </div>
          </div>

          {/* Search & Course Type Filter Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="Search batches by batch name, batch number (e.g. 31st, 5th), course, or coordinator..."
                value={groupSearch}
                onChange={(e) => setGroupSearch(e.target.value)}
                className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs bg-slate-50/60 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <select
                value={groupCourseFilter}
                onChange={(e) => setGroupCourseFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-slate-700 bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="ALL">All Programs</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-[#12315A] bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer ml-1"
                title="Toggle Date Sort Order"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-700" />
                <span>{dateSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
              </button>
            </div>
          </div>

          {/* Groups Grid */}
          {(() => {
            const filteredGroups = sortByDate(
              studentGroups.filter((g) => {
                if (groupCourseFilter !== 'ALL' && g.courseSlug !== groupCourseFilter) return false;
                if (!groupSearch.trim()) return true;
                const q = groupSearch.toLowerCase();
                const gName = g.name || g.title || '';
                const gBatchNo = g.batchNumber || '';
                const gCode = g.code || '';
                return (
                  gName.toLowerCase().includes(q) ||
                  gBatchNo.toLowerCase().includes(q) ||
                  gCode.toLowerCase().includes(q) ||
                  g.courseName.toLowerCase().includes(q) ||
                  g.academicLevel.toLowerCase().includes(q) ||
                  g.coordinatorName.toLowerCase().includes(q)
                );
              }),
              (g) => g.createdAt,
              dateSortOrder,
              { getFallbackDate: (g) => g.updatedAt, getId: (g) => g.id }
            );

            if (filteredGroups.length === 0) {
              return (
                <div className="p-12 text-center rounded-3xl bg-white border border-slate-200 space-y-3">
                  <Users className="w-10 h-10 text-slate-300 mx-auto" />
                  <h4 className="font-bold text-slate-800 text-sm">No student groups found</h4>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    No cohort matches your active search or filter. Create a new group to begin organizing enrolled students.
                  </p>
                  {canCreateAndEdit && (
                    <button
                      onClick={() => {
                        setEditingGroup(null);
                        setIsGroupModalOpen(true);
                      }}
                      className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A]"
                    >
                      Create First Group
                    </button>
                  )}
                </div>
              );
            }

            return (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {filteredGroups.map((g) => (
                  <div
                    key={g.id}
                    className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between hover:border-blue-300 transition-all"
                  >
                    <div className="space-y-3">
                      {/* Top Badges */}
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                            {g.shift} Shift
                          </span>
                          {g.batchNumber && (
                            <span className="text-[10px] font-extrabold px-2 py-0.5 rounded bg-indigo-100 text-indigo-900 border border-indigo-200">
                              Batch No: {g.batchNumber}
                            </span>
                          )}
                          {g.code && (
                            <span className="text-[10px] font-mono font-semibold px-2 py-0.5 rounded bg-slate-50 text-slate-600 border border-slate-200">
                              {g.code}
                            </span>
                          )}
                          {(g.academicYearOrBatch || g.batchYear) && (
                            <span className="text-[10px] font-semibold text-slate-500">
                              Session {g.academicYearOrBatch || g.batchYear}
                            </span>
                          )}
                        </div>

                        <span className="text-[11px] font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                          {g.members?.length || 0} Students Enrolled
                        </span>
                      </div>

                      {/* Title & Course */}
                      <div>
                        <h4 className="text-base font-bold text-slate-900 leading-snug">{g.name || g.title}</h4>
                        <p className="text-xs text-blue-800 font-semibold mt-0.5">
                          {g.courseName} • Level: {g.academicLevel}
                        </p>
                      </div>

                      {/* Assigned Faculty & Per-Subject Teachers */}
                      {(g.teacherName || (g.subjectTeachers && g.subjectTeachers.length > 0)) && (
                        <div className="p-2.5 rounded-xl bg-indigo-50/70 border border-indigo-200 text-xs space-y-1.5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] text-indigo-800 font-bold uppercase tracking-wider">
                              Batch Teachers Assigned
                            </span>
                            {g.teacherName && (
                              <span className="text-[10px] font-bold text-indigo-900 bg-white px-2 py-0.5 rounded border border-indigo-200">
                                Lead: {g.teacherName}
                              </span>
                            )}
                          </div>
                          {g.subjectTeachers && g.subjectTeachers.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                              {g.subjectTeachers.map((st, idx) => (
                                <span
                                  key={`${st.subject}-${idx}`}
                                  className="text-[10px] px-2 py-0.5 rounded bg-white text-slate-700 border border-indigo-200 font-medium"
                                >
                                  <strong className="text-indigo-900">{st.subject}:</strong> {st.teacherName}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Coordinator Bar */}
                      <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs">
                        <div className="min-w-0">
                          <p className="text-[10px] text-slate-400 font-bold uppercase">Coordinator</p>
                          <p className="font-bold text-slate-800 truncate">{g.coordinatorName}</p>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <a
                            href={`tel:${g.coordinatorPhone}`}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-bold text-blue-700 bg-white border border-slate-200 hover:bg-blue-50 flex items-center gap-1 cursor-pointer"
                          >
                            <Phone className="w-3 h-3 text-blue-600" />
                            <span>{g.coordinatorPhone}</span>
                          </a>
                        </div>
                      </div>

                      {/* WhatsApp Official Batch Link Card */}
                      <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-200 text-xs space-y-1.5">
                        <div className="flex items-center justify-between">
                          <span className="font-bold text-emerald-950 text-[11px] flex items-center gap-1.5">
                            <MessageCircle className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Official Batch WhatsApp Group</span>
                          </span>
                          {g.whatsappGroupLink ? (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-emerald-200 text-emerald-900">
                              Active Link
                            </span>
                          ) : (
                            <span className="text-[9px] font-bold px-1.5 py-0.2 rounded bg-amber-100 text-amber-800">
                              No Link Set
                            </span>
                          )}
                        </div>

                        {g.whatsappGroupLink ? (
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <p className="text-[11px] font-mono text-emerald-800 truncate max-w-[200px]">
                              {g.whatsappGroupLink}
                            </p>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => {
                                  const link = g.whatsappGroupLink || g.whatsappGroupUrl || '';
                                  navigator.clipboard.writeText(link);
                                  setGroupToastMessage(`Copied WhatsApp group link for ${g.name || g.title}!`);
                                  setTimeout(() => setGroupToastMessage(null), 3000);
                                }}
                                className="px-2 py-1 rounded-lg text-[10px] font-bold text-emerald-800 bg-white border border-emerald-300 hover:bg-emerald-100 cursor-pointer"
                              >
                                Copy Link
                              </button>
                              <a
                                href={g.whatsappGroupLink || g.whatsappGroupUrl || '#'}
                                target="_blank"
                                rel="noreferrer"
                                className="px-2 py-1 rounded-lg text-[10px] font-bold text-white bg-emerald-600 hover:bg-emerald-700 flex items-center gap-1 cursor-pointer"
                              >
                                <span>Open</span>
                                <ExternalLink className="w-2.5 h-2.5" />
                              </a>
                            </div>
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-500 italic">
                            No WhatsApp link configured. Tap Edit to paste group invite link.
                          </p>
                        )}
                      </div>

                      {/* Latest Broadcast Excerpt if Any */}
                      {g.broadcasts && g.broadcasts.length > 0 && (
                        <div className="p-2.5 rounded-xl bg-blue-50/50 border border-blue-100 text-xs space-y-0.5">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-blue-900 flex items-center gap-1">
                              <Radio className="w-3 h-3 text-blue-600" />
                              <span>Latest Broadcast</span>
                            </span>
                            <span className="text-[10px] text-slate-400">
                              {g.broadcasts[0].sentAt}
                            </span>
                          </div>
                          <p className="font-bold text-slate-800 text-[11px] truncate">
                            {g.broadcasts[0].title}
                          </p>
                          <p className="text-[10px] text-slate-500 line-clamp-1">
                            {g.broadcasts[0].message}
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <div className={`grid ${canCreateAndEdit ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                        {canCreateAndEdit && (
                          <button
                            type="button"
                            onClick={() => setSelectedGroupForBroadcast(g)}
                            className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-blue-700 hover:bg-blue-800 shadow transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5 text-amber-300" />
                            <span>Broadcast Notice</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => setSelectedGroupForMembers(g)}
                          className="px-3 py-2 rounded-xl text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Users className="w-3.5 h-3.5 text-blue-600" />
                          <span>
                            {canCreateAndEdit ? 'Manage Students' : 'View Roster'} ({g.members?.length || 0})
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 text-slate-400">
                        <span className="text-[11px]">Created {g.createdAt}</span>
                        <div className="flex items-center gap-2">
                          {canCreateAndEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingGroup(g);
                                setIsGroupModalOpen(true);
                              }}
                              className="p-1.5 rounded-lg text-slate-600 hover:text-blue-700 hover:bg-slate-100"
                              title="Edit Group"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDeleteRecords && (
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmAction({
                                  title: 'Delete Student Group',
                                  message: `Are you sure you want to permanently delete group "${g.title || g.name}"?`,
                                  confirmLabel: 'Delete Group',
                                  onConfirm: () => {
                                    deleteStudentGroup(g.id);
                                    setGroupToastMessage(`Group "${g.title || g.name}" deleted.`);
                                    setTimeout(() => setGroupToastMessage(null), 3000);
                                  },
                                });
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Delete Group"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            );
          })()}
        </div>
      )}

      {/* Group Create/Edit Modal */}
      {isGroupModalOpen &&
        canCreateAndEdit &&
        (canViewBatches ||
          canViewInquiries ||
          canViewRegisteredStudents ||
          canViewMockTests ||
          canViewNotices ||
          canViewMaterials) && (
        <GroupEditModal
          key={editingGroup?.id || quickCreateBatchConfig?.defaultCourseSlug || 'new-batch'}
          group={editingGroup}
          courses={courses}
          teachers={teachers}
          defaultCourseSlug={quickCreateBatchConfig?.defaultCourseSlug}
          onClose={() => {
            setIsGroupModalOpen(false);
            setQuickCreateBatchConfig(null);
          }}
          onSave={(data) => {
            if (editingGroup) {
              updateStudentGroup(editingGroup.id, data);
              setGroupToastMessage(`Updated batch/group: ${data.name || editingGroup.name}`);
            } else {
              const created = addStudentGroup(data as any);
              setGroupToastMessage(`Created new batch/group: ${data.name}`);
              if (quickCreateBatchConfig?.onCreated) {
                quickCreateBatchConfig.onCreated(created);
              }
            }
            setIsGroupModalOpen(false);
            setQuickCreateBatchConfig(null);
            setTimeout(() => setGroupToastMessage(null), 3000);
          }}
        />
      )}

      {/* Group Immediate Broadcast Notice Modal */}
      {selectedGroupForBroadcast && canViewBatches && canCreateAndEdit && (
        <GroupBroadcastModal
          group={studentGroups.find((g) => g.id === selectedGroupForBroadcast.id) || selectedGroupForBroadcast}
          onClose={() => setSelectedGroupForBroadcast(null)}
          onSendBroadcast={(groupId, data) => {
            sendGroupBroadcast(groupId, data);
          }}
          onDeleteBroadcast={(groupId, broadcastId) => {
            deleteGroupBroadcast(groupId, broadcastId);
          }}
        />
      )}

      {/* Group Members Management Modal */}
      {selectedGroupForMembers && canViewBatches && (
        <GroupMembersModal
          group={studentGroups.find((g) => g.id === selectedGroupForMembers.id) || selectedGroupForMembers}
          allGroups={studentGroups}
          inquiries={inquiries}
          mockRegistrations={mockTestRegistrations}
          courses={courses}
          canEdit={canCreateAndEdit}
          canDelete={canDeleteRecords}
          onClose={() => setSelectedGroupForMembers(null)}
          onAddMember={(groupId, member) => {
            addMemberToGroup(groupId, member);
          }}
          onBulkAddMembers={(groupId, members) => {
            bulkAddMembersToGroup(groupId, members);
          }}
          onImportFromInquiries={(groupId) => importVerifiedInquiriesToGroup(groupId)}
          onRemoveMember={(groupId, memberId) => {
            removeMemberFromGroup(groupId, memberId);
          }}
          onMoveMember={(fromGroupId, memberId, toGroupId) => {
            moveMemberToBatch(fromGroupId, memberId, toGroupId);
          }}
          onAssignInquiryToBatch={(inquiryId, batchId) => {
            assignInquiryBatch(inquiryId, batchId);
          }}
          onAssignRegToBatch={(regId, batchId) => {
            assignMockRegistrationBatch(regId, batchId);
          }}
        />
      )}

      {/* TAB 4: TEACHER MANAGEMENT */}
      {activeTab === 'teachers' && canViewTeachers && (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Faculty & Teachers Directory')}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#12315A]">Faculty & Instructor Directory</h3>
              <p className="text-xs text-slate-400">Add, edit, or customize teacher profiles</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {canDeleteRecords && teachers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Faculty Profiles',
                      message: `Permanently delete ALL ${teachers.length} faculty members? This cannot be undone.`,
                      confirmLabel: `Delete All (${teachers.length})`,
                      onConfirm: () => clearAllTeachers(),
                    });
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({teachers.length})</span>
                </button>
              )}
              {canCreateAndEdit && (
                <button
                  onClick={() => {
                    setEditingTeacher(null);
                    setIsTeacherModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Faculty Member</span>
                </button>
              )}
            </div>
          </div>

          {teachers.length === 0 ? (
            <div className="bg-white p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-2">
              <Users className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-[#12315A]">No Faculty Profiles Listed</h4>
              <p className="text-xs text-slate-500">
                {canCreateAndEdit
                  ? 'Click Add Faculty Member above to add instructors.'
                  : 'No faculty members are currently listed.'}
              </p>
            </div>
          ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {teachers.map((t) => (
              <div
                key={t.id}
                className="bg-white p-5 rounded-3xl border border-slate-200 shadow-sm space-y-4 flex flex-col justify-between"
              >
                <div className="flex items-start gap-3.5">
                  {canCreateAndEdit ? (
                    <label
                      className="relative group shrink-0 cursor-pointer block"
                      title="Click to change photo from hard drive"
                    >
                      <img
                        src={t.avatarUrl}
                        alt={t.name}
                        className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-slate-200 group-hover:opacity-75 transition-opacity"
                      />
                      <span className="absolute inset-0 bg-slate-950/60 rounded-2xl opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center text-white text-[9px] font-bold transition-opacity">
                        <Camera className="w-3.5 h-3.5 text-amber-400" />
                        <span>Change</span>
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            const dataUrl = await compressFacultyPhoto(file);
                            if (dataUrl) {
                              updateTeacher(t.id, { avatarUrl: dataUrl });
                            }
                          }
                        }}
                      />
                    </label>
                  ) : (
                    <img
                      src={t.avatarUrl}
                      alt={t.name}
                      className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-slate-200"
                    />
                  )}
                  <div className="min-w-0">
                    <h4 className="font-bold text-slate-900 text-sm truncate">{t.name}</h4>
                    <p className="text-xs text-blue-700 font-semibold">{t.designation}</p>
                    <p className="text-[11px] text-slate-400">{t.experience}</p>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 rounded-xl text-xs text-slate-600 line-clamp-2">
                  {t.qualification}
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-[10px] text-slate-400 font-semibold">
                    {t.assignedCourseSlugs.length} Assigned Program(s)
                  </span>
                  <div className="flex items-center gap-2">
                    {canCreateAndEdit && (
                      <button
                        onClick={() => {
                          setEditingTeacher(t);
                          setIsTeacherModalOpen(true);
                        }}
                        className="p-1.5 rounded-lg text-slate-600 hover:text-blue-700 hover:bg-slate-100"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                    )}
                    {canDeleteRecords && (
                      <button
                        onClick={() => {
                          setConfirmAction({
                            title: 'Delete Faculty Profile',
                            message: `Remove teacher profile for ${t.name}?`,
                            confirmLabel: 'Remove',
                            onConfirm: () => deleteTeacher(t.id),
                          });
                        }}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* Teacher Modal */}
      {isTeacherModalOpen && canViewTeachers && canCreateAndEdit && (
        <TeacherEditModal
          teacher={editingTeacher}
          onClose={() => setIsTeacherModalOpen(false)}
          onSave={(data) => {
            if (editingTeacher) {
              updateTeacher(editingTeacher.id, data);
            } else {
              addTeacher(data as any);
            }
            setIsTeacherModalOpen(false);
          }}
        />
      )}

      {/* TAB 5: NOTICE MANAGEMENT */}
      {activeTab === 'notices' && canViewNotices && (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Notices & Announcements')}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#12315A]">Public Notice Board Announcements</h3>
              <p className="text-xs text-slate-400">Publish batch schedules, holiday alerts, and admissions</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {notices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#12315A] bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-blue-700" />
                  <span>Date: {dateSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
                </button>
              )}
              {canDeleteRecords && notices.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Notices',
                      message: `Permanently delete ALL ${notices.length} announcements? This cannot be undone.`,
                      confirmLabel: `Delete All (${notices.length})`,
                      onConfirm: () => clearAllNotices(),
                    });
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({notices.length})</span>
                </button>
              )}
              {canCreateAndEdit && (
                <button
                  onClick={() => {
                    setEditingNotice(null);
                    setIsNoticeModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Announcement</span>
                </button>
              )}
            </div>
          </div>

          {notices.length === 0 ? (
            <div className="bg-white p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-2">
              <Bell className="w-10 h-10 text-slate-400 mx-auto" />
              <h4 className="text-sm font-bold text-[#12315A]">No Announcements Published</h4>
              <p className="text-xs text-slate-500">
                {canCreateAndEdit
                  ? 'Click Create Announcement above to post a notice.'
                  : 'No announcements have been published yet.'}
              </p>
            </div>
          ) : (
          <div className="space-y-3">
            {sortByDate(notices, (n) => n.publishDate, dateSortOrder, { getId: (n) => n.id }).map((n) => (
              <div
                key={n.id}
                className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1 max-w-2xl">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold uppercase text-[10px] px-2 py-0.5 rounded bg-blue-100 text-blue-800">
                      {n.category}
                    </span>
                    <span className="text-slate-400 text-[11px]">{n.publishDate}</span>
                    {n.targetBatchId && n.targetBatchId !== 'ALL' && n.targetBatchName && (
                      <span className="text-[10px] font-bold text-indigo-800 bg-indigo-50 px-2 py-0.5 rounded border border-indigo-200">
                        Batch: {n.targetBatchName}
                      </span>
                    )}
                    {n.important && (
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-100 px-1.5 py-0.2 rounded">
                        High Priority
                      </span>
                    )}
                  </div>
                  <h4 className="font-bold text-slate-900 text-sm">{n.title}</h4>
                  <p className="text-slate-600 line-clamp-1">{n.content}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {canCreateAndEdit && (
                    <button
                      onClick={() => {
                        setEditingNotice(n);
                        setIsNoticeModalOpen(true);
                      }}
                      className="p-1.5 rounded-lg text-slate-600 hover:text-blue-700 hover:bg-slate-100"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                  )}
                  {canDeleteRecords && (
                    <button
                      onClick={() => {
                        setConfirmAction({
                          title: 'Delete Announcement',
                          message: `Delete announcement: "${n.title}"?`,
                          confirmLabel: 'Delete',
                          onConfirm: () => deleteNotice(n.id),
                        });
                      }}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
          )}
        </div>
      )}

      {/* Notice Modal */}
      {isNoticeModalOpen && canViewNotices && canCreateAndEdit && (
        <NoticeEditModal
          notice={editingNotice}
          studentGroups={studentGroups}
          onQuickCreateBatch={(defaultCourseSlug, onCreated) => {
            setQuickCreateBatchConfig({ defaultCourseSlug, onCreated });
            setEditingGroup(null);
            setIsGroupModalOpen(true);
          }}
          onClose={() => setIsNoticeModalOpen(false)}
          onSave={(data) => {
            if (editingNotice) {
              updateNotice(editingNotice.id, data);
            } else {
              addNotice(data as any);
            }
            setIsNoticeModalOpen(false);
          }}
        />
      )}

      {/* TAB 6: STUDY MATERIAL MANAGEMENT */}
      {activeTab === 'materials' && canViewMaterials && (
        <div className="space-y-6 animate-fadeIn">
          {renderReadOnlyBanner('Study Materials & Lecture Videos')}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#12315A]">Study Materials & Resource Repository</h3>
              <p className="text-xs text-slate-400">Publish notes, past papers, and access permission levels</p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              {studyMaterials.length > 0 && (
                <select
                  value={materialBatchFilter}
                  onChange={(e) => setMaterialBatchFilter(e.target.value)}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-slate-700 bg-white border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="ALL">All Batches</option>
                  <option value="COMMON">All Batches (Common Only)</option>
                  {studentGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name || g.title}
                    </option>
                  ))}
                </select>
              )}
              {studyMaterials.length > 0 && (
                <button
                  type="button"
                  onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#12315A] bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowUpDown className="w-3.5 h-3.5 text-blue-700" />
                  <span>Date: {dateSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
                </button>
              )}
              {canDeleteRecords && studyMaterials.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Study Materials',
                      message: `Permanently delete ALL ${studyMaterials.length} uploaded study resources? This cannot be undone.`,
                      confirmLabel: `Delete All (${studyMaterials.length})`,
                      onConfirm: () => clearAllStudyMaterials(),
                    });
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({studyMaterials.length})</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => refreshStudyMaterialsFromCloud()}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold text-[#12315A] bg-white border border-slate-200 hover:bg-slate-50 cursor-pointer"
                title="Refresh study materials from Supabase Cloud"
              >
                <RefreshCw className="w-3.5 h-3.5 text-blue-700" />
                <span>Sync Cloud</span>
              </button>
              {canCreateAndEdit && (
                <>
                  <button
                    onClick={() => {
                      setEditingMaterial(null);
                      setMaterialModalDefaultType('Recorded Videos');
                      setIsMaterialModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span>Upload Video (View-Only)</span>
                  </button>
                  <button
                    onClick={() => {
                      setEditingMaterial(null);
                      setMaterialModalDefaultType('PDF Notes');
                      setIsMaterialModalOpen(true);
                    }}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Add Resource</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {canCreateAndEdit && storageBucketStatus && !storageBucketStatus.ready && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-2.5 shadow-xs">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <div className="space-y-1 flex-1">
                  <p className="font-bold text-amber-950">
                    One-Time Cloud Storage Setup Needed for Direct Video &amp; File Uploads
                  </p>
                  <p className="text-[11px] text-amber-900 leading-relaxed">
                    {storageBucketStatus.message} Run the Cloud Bucket SQL once in your Supabase SQL Editor so large lecture videos (like 82 MB / 113 MB `.mp4` files) sync directly to Cloud Storage for all students across every device.
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(SUPABASE_STORAGE_SQL);
                    setCopiedMaterialStorageSql(true);
                    setTimeout(() => setCopiedMaterialStorageSql(false), 2500);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-amber-200/90 hover:bg-amber-300 text-amber-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedMaterialStorageSql ? 'Copied Cloud Bucket SQL!' : 'Copy Cloud Bucket SQL'}</span>
                </button>
                <a
                  href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/sql/new`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1.5 rounded-xl bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Supabase SQL Editor</span>
                </a>
                <button
                  type="button"
                  disabled={isCheckingStorageBucket}
                  onClick={() => refreshMaterialsStorageStatus()}
                  className="px-3 py-1.5 rounded-xl bg-[#12315A] hover:bg-blue-900 disabled:opacity-60 text-white font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStorageBucket ? 'animate-spin' : ''}`} />
                  <span>{isCheckingStorageBucket ? 'Checking...' : 'Recheck Cloud Storage'}</span>
                </button>
              </div>
            </div>
          )}

          {studyMaterials.length === 0 ? (
            <div className="bg-white p-10 rounded-3xl border border-dashed border-slate-300 text-center space-y-4">
              <FileText className="w-10 h-10 text-slate-400 mx-auto" />
              <div className="space-y-1">
                <h4 className="text-sm font-bold text-[#12315A]">No Study Resources or Videos Uploaded Yet</h4>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Only resources uploaded by the administrator appear here and in the student portal. Upload view-only video lectures, PDF notes, Word documents, or past papers.
                </p>
              </div>
              {canCreateAndEdit && (
                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMaterial(null);
                      setMaterialModalDefaultType('Recorded Videos');
                      setIsMaterialModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-xs cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span>Upload Video (View-Only)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingMaterial(null);
                      setMaterialModalDefaultType('PDF Notes');
                      setIsMaterialModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-[#12315A] bg-slate-100 hover:bg-slate-200 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Upload PDF / Document</span>
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-sm divide-y divide-slate-100 overflow-hidden">
              {sortByDate(
                studyMaterials.filter((m) => {
                  if (materialBatchFilter === 'ALL') return true;
                  if (materialBatchFilter === 'COMMON') return !m.batchId || m.batchId === 'ALL';
                  return m.batchId === materialBatchFilter;
                }),
                (m) => m.uploadDate,
                dateSortOrder,
                { getId: (m) => m.id }
              ).map((m) => {
                const isCloudSynced = isCloudPlayableUrl(m.downloadUrl);
                const isLocalPlayable = Boolean(
                  !isCloudSynced &&
                    m.downloadUrl &&
                    (m.downloadUrl === IDB_MARKER ||
                      (m.downloadUrl.startsWith('blob:') && getTransientBlob(m.downloadUrl)))
                );
                const hasAttachment = isCloudSynced || isLocalPlayable;
                const isVideo = isVideoMaterial(m);
                const displayFileName =
                  m.fileName ||
                  m.attachmentName ||
                  (hasAttachment ? (isVideo ? 'Lecture_Video.mp4' : 'Attached_Resource.pdf') : '');
                const isPdfFile =
                  !isVideo &&
                  (displayFileName.toLowerCase().endsWith('.pdf') ||
                    m.resourceType === 'PDF Notes' ||
                    m.resourceType === 'Past Papers' ||
                    m.resourceType === 'Model Question Papers' ||
                    m.resourceType === 'Assignments');
                return (
                  <div
                    key={m.id}
                    className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-start gap-3.5 min-w-0 flex-1">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                          isVideo
                            ? 'bg-purple-50 text-purple-700 border-purple-200'
                            : isPdfFile
                            ? 'bg-rose-50 text-rose-600 border-rose-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {isVideo ? <Video className="w-5 h-5" /> : <FileText className="w-5 h-5" />}
                      </div>
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                              isVideo ? 'bg-purple-100 text-purple-900' : 'bg-blue-50 text-blue-800'
                            }`}
                          >
                            {m.resourceType}
                          </span>
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                              m.accessLevel === 'Public' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                            }`}
                          >
                            {m.accessLevel}
                          </span>
                          {m.batchName ? (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 border border-indigo-200">
                              Batch: {m.batchName}
                            </span>
                          ) : (
                            <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                              All Batches
                            </span>
                          )}
                          {m.teacherName && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50 text-purple-800 border border-purple-200">
                              Teacher: {m.teacherName}
                            </span>
                          )}
                          <span className="text-slate-400 text-[11px] font-medium">
                            {m.fileSize} • {m.uploadDate}
                          </span>
                        </div>
                        <h4 className="font-bold text-slate-900 text-sm leading-snug truncate">{m.title}</h4>
                        <p className="text-slate-500 font-medium truncate">
                          {m.courseName} • {m.subject} • {m.semesterOrYear}
                        </p>
                        {m.description && (
                          <p className="text-slate-600 line-clamp-1">{m.description}</p>
                        )}
                        {isCloudSynced ? (
                          <p className="text-[11px] text-emerald-800 font-semibold truncate flex items-center gap-1.5">
                            <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                            <span>
                              {isVideo ? 'Cloud Video (View Only • All Devices): ' : 'Cloud File (All Devices): '}
                              {displayFileName}
                            </span>
                          </p>
                        ) : isLocalPlayable ? (
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-amber-800 font-semibold">
                              <span>This Browser Only ({displayFileName}) — Not synced for other student devices</span>
                              {canCreateAndEdit && (
                                <>
                                  <button
                                    type="button"
                                    disabled={Boolean(rowSyncProgress[m.id]?.text)}
                                    onClick={() => handleSyncMaterialRowToCloud(m)}
                                    className="px-2.5 py-1 rounded-lg bg-[#12315A] text-white font-bold hover:bg-blue-900 disabled:opacity-60 cursor-pointer inline-flex items-center gap-1"
                                  >
                                    <Cloud className="w-3 h-3" />
                                    <span>
                                      {rowSyncProgress[m.id]?.text
                                        ? `Syncing ${rowSyncProgress[m.id].percent}%...`
                                        : 'Sync to Cloud Now ↑'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMaterial(m);
                                      setIsMaterialModalOpen(true);
                                    }}
                                    className="text-blue-700 font-bold hover:underline cursor-pointer"
                                  >
                                    Edit / Paste Link →
                                  </button>
                                </>
                              )}
                            </div>
                            {canCreateAndEdit && rowSyncProgress[m.id]?.error && (
                              <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-[11px] text-rose-900 space-y-2">
                                <p className="font-semibold leading-relaxed">
                                  {rowSyncProgress[m.id].error}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {rowSyncProgress[m.id].needsSqlSetup && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          navigator.clipboard.writeText(SUPABASE_STORAGE_SQL);
                                          setCopiedMaterialStorageSql(true);
                                          setTimeout(() => setCopiedMaterialStorageSql(false), 2500);
                                        }}
                                        className="px-2.5 py-1 rounded-lg bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <Copy className="w-3 h-3" />
                                        <span>
                                          {copiedMaterialStorageSql ? 'Copied Cloud Bucket SQL!' : 'Copy Cloud Bucket SQL'}
                                        </span>
                                      </button>
                                      <a
                                        href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/sql/new`}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="px-2.5 py-1 rounded-lg bg-white border border-rose-200 hover:bg-rose-100 text-slate-900 font-bold inline-flex items-center gap-1"
                                      >
                                        <ExternalLink className="w-3 h-3" />
                                        <span>Open Supabase SQL Editor →</span>
                                      </a>
                                    </>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleSyncMaterialRowToCloud(m)}
                                    className="px-2.5 py-1 rounded-lg bg-[#12315A] hover:bg-blue-900 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <RefreshCw className="w-3 h-3" />
                                    <span>Retry Sync ↑</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingMaterial(m);
                                      setIsMaterialModalOpen(true);
                                    }}
                                    className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-blue-700 font-bold inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Globe className="w-3 h-3" />
                                    <span>Paste Google Drive / YouTube Link</span>
                                  </button>
                                </div>
                                {rowSyncProgress[m.id].needsSqlSetup && (
                                  <p className="text-[10px] text-slate-600 font-medium">
                                    Steps: 1. Click Copy Cloud Bucket SQL → 2. Open SQL Editor, paste &amp; click Run → 3. Click Retry Sync ↑
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-center gap-2 text-[11px] text-rose-700 font-semibold">
                            <span>
                              {m.fileName || m.attachmentName
                                ? `${isVideo ? 'Video' : 'File'} (${displayFileName}) not synced to Cloud Storage`
                                : isVideo
                                ? 'No video uploaded yet'
                                : 'No PDF file uploaded (Summary Note only)'}
                            </span>
                            {canCreateAndEdit && (
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingMaterial(m);
                                  setIsMaterialModalOpen(true);
                                }}
                                className="text-blue-700 font-bold hover:underline cursor-pointer"
                              >
                                {isVideo ? 'Upload Video / Paste Link →' : 'Upload PDF / Paste Link →'}
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                      {hasAttachment && (
                        isVideo ? (
                          <button
                            type="button"
                            onClick={() => handleOpenMaterialPreview(m)}
                            className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 transition-colors flex items-center gap-1.5 cursor-pointer shadow-xs"
                          >
                            <Play className="w-3.5 h-3.5 fill-current" />
                            <span>Watch Video</span>
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenMaterialPreview(m)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold text-[#12315A] bg-white border border-slate-200 hover:bg-blue-50 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-blue-700" />
                              <span>View</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAdminDownloadMaterial(m)}
                              className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 transition-colors flex items-center gap-1 cursor-pointer"
                            >
                              <Download className="w-3.5 h-3.5 text-amber-400" />
                              <span>Download</span>
                            </button>
                          </>
                        )
                      )}
                      {canCreateAndEdit && (
                        <button
                          onClick={() => {
                            setEditingMaterial(m);
                            setIsMaterialModalOpen(true);
                          }}
                          className="p-2 rounded-xl text-slate-600 hover:text-blue-700 hover:bg-slate-100 border border-slate-200 cursor-pointer"
                          title="Edit Resource"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                      )}
                      {canDeleteRecords && (
                        <button
                          onClick={() => {
                            setConfirmAction({
                              title: 'Delete Study Material',
                              message: `Permanently delete study material "${m.title}"?`,
                              confirmLabel: 'Delete',
                              onConfirm: () => deleteStudyMaterial(m.id),
                            });
                          }}
                          className="p-2 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 border border-slate-200 cursor-pointer"
                          title="Delete Resource"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Material Modal */}
      {isMaterialModalOpen && canViewMaterials && canCreateAndEdit && (
        <MaterialEditModal
          material={editingMaterial}
          defaultResourceType={materialModalDefaultType}
          courses={courses}
          studentGroups={studentGroups}
          teachers={teachers}
          resolveMaterialUrl={resolveMaterialUrl}
          onQuickCreateBatch={(defaultCourseSlug, onCreated) => {
            setQuickCreateBatchConfig({ defaultCourseSlug, onCreated });
            setEditingGroup(null);
            setIsGroupModalOpen(true);
          }}
          onClose={() => setIsMaterialModalOpen(false)}
          onSave={(data) => {
            if (editingMaterial) {
              updateStudyMaterial(editingMaterial.id, data);
            } else {
              addStudyMaterial(data as any);
            }
            setIsMaterialModalOpen(false);
          }}
        />
      )}

      {/* Admin Uploaded Resource Preview Modal */}
      {previewMaterial && (
        <DocumentViewerModal
          material={previewMaterial.mat}
          sourceUrl={previewMaterial.sourceUrl}
          onClose={closePreviewMaterial}
          allowDownload={!isVideoMaterial(previewMaterial.mat, previewMaterial.sourceUrl)}
          onDownload={
            isVideoMaterial(previewMaterial.mat, previewMaterial.sourceUrl)
              ? undefined
              : () => handleAdminDownloadMaterial(previewMaterial.mat)
          }
        />
      )}

      {/* Admin Preview Unavailable Modal (local-only file opened from another browser) */}
      {unavailablePreviewMat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 relative">
            <button
              type="button"
              onClick={() => setUnavailablePreviewMat(null)}
              className="absolute top-4 right-4 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertCircle className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">File Not Available in This Browser</h4>
                <p className="text-xs text-slate-500 truncate max-w-[260px]">{unavailablePreviewMat.title}</p>
              </div>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              This resource ({unavailablePreviewMat.fileSize || 'Local file'}) was previously saved in another browser&apos;s local storage and is not synced to Cloud Storage yet. Re-upload the file or attach a YouTube / Google Drive / MP4 link so all students can open it from any device.
            </p>
            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setUnavailablePreviewMat(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = unavailablePreviewMat;
                  setUnavailablePreviewMat(null);
                  setEditingMaterial(target);
                  setIsMaterialModalOpen(true);
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 cursor-pointer"
              >
                Re-Upload / Attach Cloud Link
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: WEBSITE SETTINGS */}
      {activeTab === 'settings' && canViewSettings && (
        <div className="bg-white p-6 sm:p-10 rounded-3xl border border-slate-200 shadow-sm space-y-8 animate-fadeIn text-xs sm:text-sm">
          {renderReadOnlyBanner('Website Settings & Branding')}
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-bold text-[#12315A]">Central Website & Brand Settings</h3>
              <p className="text-xs text-slate-500">
                Update institute name, tagline, official contact details, social links, and notice marquee.
              </p>
            </div>
            {canCreateAndEdit && (
              <button
                onClick={() => {
                  if (confirm('Reset all website settings to original default values?')) {
                    resetSettings();
                    setTempSettings(settings);
                  }
                }}
                className="text-xs font-semibold text-rose-600 hover:underline flex items-center gap-1"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Reset to Defaults</span>
              </button>
            )}
          </div>

          {settingsSavedMessage && (
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
              <Check className="w-4 h-4 text-emerald-600" />
              <span>Website settings successfully updated and saved!</span>
            </div>
          )}

          {/* Quick Multi-Admin Access Banner inside Settings */}
          {canManageAdmins && (
            <div className="p-4 sm:p-5 rounded-2xl bg-blue-50/80 border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="p-2 rounded-xl bg-[#12315A] text-amber-400 shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-[#12315A]">
                    Multiple Administrators &amp; Role Permissions ({adminAccounts.length + 1})
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Add co-admins and choose exactly which sections, create/edit actions, deletions, or exports they can perform.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 flex-wrap shrink-0">
                <button
                  type="button"
                  onClick={openAddAdminModalDirect}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>+ Add New Admin</span>
                </button>
                <Link
                  to="/admin/manage-admins"
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow-xs"
                >
                  Open Full Admin Page &rarr;
                </Link>
              </div>
            </div>
          )}

          <form onSubmit={handleSaveSettings} className="space-y-6">
            <fieldset disabled={!canCreateAndEdit} className="space-y-6 disabled:opacity-75">
            {/* Institute Identity */}
            <div className="space-y-4">
              <h4 className="font-bold text-[#12315A] uppercase text-xs tracking-wider">
                1. Institutional Identity & Tagline
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Institute Name (English)
                  </label>
                  <input
                    type="text"
                    value={tempSettings.instituteName}
                    onChange={(e) => setTempSettings({ ...tempSettings, instituteName: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Institute Name (Nepali Devanagari)
                  </label>
                  <input
                    type="text"
                    value={tempSettings.instituteDevanagariName}
                    onChange={(e) =>
                      setTempSettings({ ...tempSettings, instituteDevanagariName: e.target.value })
                    }
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 font-['Noto_Sans_Devanagari',sans-serif]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Primary Tagline</label>
                  <input
                    type="text"
                    value={tempSettings.tagline}
                    onChange={(e) => setTempSettings({ ...tempSettings, tagline: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alternative Tagline</label>
                  <input
                    type="text"
                    value={tempSettings.altTagline}
                    onChange={(e) => setTempSettings({ ...tempSettings, altTagline: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Custom Logo URL (Optional)</label>
                <input
                  type="text"
                  placeholder="Leave empty to use the official vector emblem"
                  value={tempSettings.logoUrl || ''}
                  onChange={(e) => setTempSettings({ ...tempSettings, logoUrl: e.target.value })}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Contact Details */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="font-bold text-[#12315A] uppercase text-xs tracking-wider">
                2. Contact & Physical Location
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Primary Phone</label>
                  <input
                    type="text"
                    value={tempSettings.contactNumber}
                    onChange={(e) => setTempSettings({ ...tempSettings, contactNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Alternate Phone</label>
                  <input
                    type="text"
                    value={tempSettings.contactNumberAlt || ''}
                    onChange={(e) => setTempSettings({ ...tempSettings, contactNumberAlt: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Official Email</label>
                  <input
                    type="email"
                    value={tempSettings.emailAddress}
                    onChange={(e) => setTempSettings({ ...tempSettings, emailAddress: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Physical Address</label>
                  <input
                    type="text"
                    value={tempSettings.physicalAddress}
                    onChange={(e) => setTempSettings({ ...tempSettings, physicalAddress: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Office Hours</label>
                  <input
                    type="text"
                    value={tempSettings.officeHours}
                    onChange={(e) => setTempSettings({ ...tempSettings, officeHours: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Social & WhatsApp */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="font-bold text-[#12315A] uppercase text-xs tracking-wider">
                3. Social Media & WhatsApp
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">WhatsApp Phone Number</label>
                  <input
                    type="text"
                    value={tempSettings.whatsappNumber}
                    onChange={(e) => setTempSettings({ ...tempSettings, whatsappNumber: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Facebook Page URL</label>
                  <input
                    type="text"
                    value={tempSettings.facebookUrl}
                    onChange={(e) => setTempSettings({ ...tempSettings, facebookUrl: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">YouTube Channel URL</label>
                  <input
                    type="text"
                    value={tempSettings.youtubeUrl}
                    onChange={(e) => setTempSettings({ ...tempSettings, youtubeUrl: e.target.value })}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>

            {/* Top Notice Marquee */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="font-bold text-[#12315A] uppercase text-xs tracking-wider">
                4. Notice Marquee Banner
              </h4>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Banner Text</label>
                <input
                  type="text"
                  value={tempSettings.noticeMarqueeText}
                  onChange={(e) =>
                    setTempSettings({ ...tempSettings, noticeMarqueeText: e.target.value })
                  }
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tempSettings.isNoticeMarqueeActive}
                    onChange={(e) =>
                      setTempSettings({ ...tempSettings, isNoticeMarqueeActive: e.target.checked })
                    }
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Display Top Notice Marquee</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tempSettings.registrationOpen}
                    onChange={(e) =>
                      setTempSettings({ ...tempSettings, registrationOpen: e.target.checked })
                    }
                    className="w-4 h-4 text-blue-600 rounded"
                  />
                  <span className="font-semibold text-slate-700">Admissions Open Status Badge</span>
                </label>
              </div>
            </div>

            </fieldset>

            {canCreateAndEdit && (
              <div className="pt-4 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  className="px-6 py-3 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow-md transition-colors cursor-pointer"
                >
                  Save Website Settings
                </button>
              </div>
            )}
          </form>
        </div>
      )}

      {/* TAB 8: SUPABASE CLOUD DATABASE & REAL-TIME STORAGE */}
      {activeTab === 'database' && canViewDatabase && (
        <div className="space-y-6 animate-fadeIn text-xs sm:text-sm">
          {/* Header Card */}
          <div className="bg-gradient-to-r from-[#12315A] to-[#1e4976] text-white p-6 sm:p-8 rounded-3xl shadow-xl space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start sm:items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-emerald-400 text-slate-950 flex items-center justify-center font-bold shadow-md shrink-0">
                  <Database className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-lg sm:text-xl font-bold text-white">
                      Supabase PostgreSQL Cloud Database
                    </h3>
                    <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 flex items-center gap-1">
                      <span className="w-2 h-2 rounded-full bg-slate-950 animate-pulse" />
                      <span>{supabaseStatus?.connected ? 'Online & Configured' : 'Configured'}</span>
                    </span>
                  </div>
                  <p className="text-xs text-blue-200 mt-1">
                    Project ID: <strong className="font-mono text-white">{SUPABASE_PROJECT_ID}</strong> •
                    Storage Endpoint: <span className="font-mono text-blue-100">{SUPABASE_URL}</span>
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isTestingSupabase}
                  onClick={async () => {
                    setIsTestingSupabase(true);
                    setSupabaseTestFeedback(null);
                    try {
                      const res = await checkSupabaseStatus();
                      setSupabaseTestFeedback(
                        res.connected
                          ? `✅ Connection confirmed: Reachable at ${res.url} (${new Date().toLocaleTimeString()})`
                          : `⚠️ Connection test notice: ${res.message}`
                      );
                    } catch (e: any) {
                      setSupabaseTestFeedback(`❌ Connection test failed: ${e?.message}`);
                    } finally {
                      setIsTestingSupabase(false);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isTestingSupabase ? 'animate-spin' : ''}`} />
                  <span>{isTestingSupabase ? 'Testing...' : 'Test Connection'}</span>
                </button>

                <button
                  type="button"
                  disabled={isSyncingSupabase}
                  onClick={async () => {
                    setIsSyncingSupabase(true);
                    setSupabaseSyncMessage(null);
                    try {
                      const result = await syncAllToSupabase();
                      if (result.success || Object.values(result.syncedCounts).some((c) => c > 0)) {
                        const total = Object.values(result.syncedCounts).reduce((a, b) => a + b, 0);
                        setSupabaseSyncMessage({
                          type: 'success',
                          text: `Successfully synced ${total} records into your Supabase project (Inquiries: ${result.syncedCounts.inquiries}, Submissions: ${result.syncedCounts.mockSubmissions}, Groups: ${result.syncedCounts.studentGroups}, Contacts: ${result.syncedCounts.contactMessages}, Settings: ${result.syncedCounts.settings})!`,
                        });
                      } else {
                        setSupabaseSyncMessage({
                          type: 'error',
                          text: result.errors[0] || 'Sync completed with notice. Ensure your database tables exist via the SQL schema below.',
                        });
                      }
                    } catch (err: any) {
                      setSupabaseSyncMessage({
                        type: 'error',
                        text: `Sync error: ${err?.message}`,
                      });
                    } finally {
                      setIsSyncingSupabase(false);
                    }
                  }}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-emerald-400 hover:bg-emerald-300 text-slate-950 shadow-md transition-all cursor-pointer font-black"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>{isSyncingSupabase ? 'Syncing Records...' : 'Sync All Details to Supabase'}</span>
                </button>
              </div>
            </div>

            {/* Live Feedback Alerts */}
            {supabaseTestFeedback && (
              <div className="p-3 rounded-xl bg-white/10 border border-white/20 text-xs font-semibold text-white animate-fadeIn flex items-center justify-between">
                <span>{supabaseTestFeedback}</span>
                <button onClick={() => setSupabaseTestFeedback(null)} className="text-white/70 hover:text-white">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {supabaseSyncMessage && (
              <div
                className={`p-3.5 rounded-xl text-xs font-bold animate-fadeIn flex items-center justify-between shadow-xs ${
                  supabaseSyncMessage.type === 'success'
                    ? 'bg-emerald-500 text-slate-950 border border-emerald-400'
                    : 'bg-rose-500 text-white border border-rose-400'
                }`}
              >
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{supabaseSyncMessage.text}</span>
                </div>
                <button onClick={() => setSupabaseSyncMessage(null)} className="opacity-70 hover:opacity-100">
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Cloud Storage Bucket Status for Lecture Videos & PDFs */}
          <div
            className={`p-5 rounded-3xl border shadow-2xs space-y-3 text-xs ${
              storageBucketStatus?.ready
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                : 'bg-amber-50 border-amber-300 text-amber-950'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-3">
                {storageBucketStatus?.ready ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                )}
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h4 className="font-bold text-sm">
                      Cloud Storage Bucket (<code className="font-mono">study-materials</code>) for Large Videos &amp; PDFs
                    </h4>
                    <span
                      className={`text-[10px] uppercase font-bold px-2 py-0.5 rounded-full ${
                        storageBucketStatus?.ready
                          ? 'bg-emerald-200 text-emerald-900'
                          : 'bg-amber-200 text-amber-950'
                      }`}
                    >
                      {storageBucketStatus?.ready ? 'Upload Ready' : 'Setup Needed'}
                    </span>
                  </div>
                  <p className="text-[11px] opacity-90 leading-relaxed">
                    {storageBucketStatus?.message ||
                      'Checking whether your Supabase Storage bucket allows direct multi-part video & PDF uploads...'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isCheckingStorageBucket}
                  onClick={() => refreshMaterialsStorageStatus()}
                  className="px-3 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-slate-900 font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isCheckingStorageBucket ? 'animate-spin' : ''}`} />
                  <span>{isCheckingStorageBucket ? 'Checking...' : 'Test Bucket Upload'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(SUPABASE_STORAGE_SQL);
                    setCopiedMaterialStorageSql(true);
                    setTimeout(() => setCopiedMaterialStorageSql(false), 2500);
                  }}
                  className="px-3 py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>{copiedMaterialStorageSql ? 'Copied Cloud Bucket SQL!' : 'Copy Cloud Bucket SQL'}</span>
                </button>
                <a
                  href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/sql/new`}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-2 rounded-xl bg-[#12315A] hover:bg-blue-900 text-white font-bold inline-flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open SQL Editor →</span>
                </a>
              </div>
            </div>
          </div>

          {/* Configuration & Credentials Details */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Supabase Project ID
              </span>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <code className="font-mono font-bold text-slate-900 text-xs">{SUPABASE_PROJECT_ID}</code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(SUPABASE_PROJECT_ID);
                    alert('Copied Project ID: ' + SUPABASE_PROJECT_ID);
                  }}
                  className="p-1 text-slate-400 hover:text-blue-700"
                  title="Copy Project ID"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Identifies your hosted Supabase PostgreSQL project instance.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Database REST / API Endpoint
              </span>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <code className="font-mono font-bold text-slate-900 text-xs truncate mr-1">
                  {SUPABASE_URL}
                </code>
                <a
                  href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1 text-slate-400 hover:text-blue-700 shrink-0"
                  title="Open Supabase Dashboard"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
              <p className="text-[11px] text-slate-500">
                All data packets, student records, and submissions route to this URL.
              </p>
            </div>

            <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs space-y-2">
              <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider">
                Publishable API Key
              </span>
              <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                <code className="font-mono text-xs text-slate-700 truncate mr-1">
                  {SUPABASE_ANON_KEY.slice(0, 16)}•••••••••
                </code>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(SUPABASE_ANON_KEY);
                    setCopiedSupabaseKey(true);
                    setTimeout(() => setCopiedSupabaseKey(false), 2500);
                  }}
                  className="p-1 text-slate-400 hover:text-blue-700 shrink-0"
                  title="Copy API Key"
                >
                  {copiedSupabaseKey ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                Client authorization key configured for live writes.
              </p>
            </div>
          </div>

          {/* Database Tables & Live Records Inventory */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  Supabase Data Tables & Real-Time Sync Inventory
                </h4>
                <p className="text-xs text-slate-400">
                  Every admission form, PDF answer sheet, contact message, and cohort is stored both in Supabase and offline cache.
                </p>
              </div>
              <span className="text-[11px] font-bold text-emerald-800 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                Dual Storage Active (Cloud + Local Cache)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: admission_inquiries</span>
                <p className="text-xl font-black text-[#12315A]">{inquiries.length}</p>
                <p className="text-[11px] text-slate-500">Student admissions & vouchers</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: mock_test_submissions</span>
                <p className="text-xl font-black text-blue-700">{mockTestSubmissions.length}</p>
                <p className="text-[11px] text-slate-500">Uploaded answer sheets & grades</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: contact_messages</span>
                <p className="text-xl font-black text-purple-700">{contactMessages.length}</p>
                <p className="text-[11px] text-slate-500">Contact form submissions</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: student_groups</span>
                <p className="text-xl font-black text-amber-700">{studentGroups.length}</p>
                <p className="text-[11px] text-slate-500">Batch groups & student rosters</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: mock_tests</span>
                <p className="text-xl font-black text-slate-800">{mockTests.length}</p>
                <p className="text-[11px] text-slate-500">Live timed exam question papers</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: notices</span>
                <p className="text-xl font-black text-slate-800">{notices.length}</p>
                <p className="text-[11px] text-slate-500">Announcements & circulars</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: study_materials</span>
                <p className="text-xl font-black text-slate-800">{studyMaterials.length}</p>
                <p className="text-[11px] text-slate-500">Notes & PDF syllabi</p>
              </div>

              <div className="p-4 rounded-2xl border border-slate-200 bg-slate-50/60 space-y-1">
                <span className="text-[10px] font-bold text-slate-400 uppercase">Table: site_settings</span>
                <p className="text-xl font-black text-slate-800">1</p>
                <p className="text-[11px] text-slate-500">Institute config & contacts</p>
              </div>
            </div>
          </div>

          {/* SQL Editor Instructions & Schema Script */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Server className="w-4 h-4 text-blue-600" />
                  <span>One-Click SQL Schema for Supabase SQL Editor</span>
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  If you are initializing a brand new Supabase project, execute this SQL in your Supabase Dashboard to create all tables and RLS security policies.
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
                  setCopiedSqlSchema(true);
                  setTimeout(() => setCopiedSqlSchema(false), 2500);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold bg-[#12315A] hover:bg-blue-900 text-white shadow-xs transition-colors shrink-0 cursor-pointer"
              >
                {copiedSqlSchema ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{copiedSqlSchema ? 'Copied SQL Script!' : 'Copy Complete SQL Script'}</span>
              </button>
            </div>

            {/* Quick 3-step guide */}
            <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200 space-y-2 text-xs">
              <p className="font-bold text-amber-950">How to initialize tables in your Supabase account (1 minute):</p>
              <ol className="list-decimal list-inside space-y-1 text-slate-700">
                <li>
                  Open your{' '}
                  <a
                    href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/sql/new`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-bold text-blue-700 underline"
                  >
                    Supabase SQL Editor (Click here) &rarr;
                  </a>
                </li>
                <li>Click <strong>New Query</strong>, paste the copied SQL schema below, and click <strong>Run</strong>.</li>
                <li>
                  Once run, click <strong>"Sync All Details to Supabase"</strong> above. All student inquiries, answer sheets, and messages will immediately populate your Supabase dashboard!
                </li>
              </ol>
            </div>

            {/* Read-only SQL Code preview */}
            <div className="relative">
              <pre className="p-4 rounded-2xl bg-slate-900 text-slate-200 font-mono text-[11px] max-h-60 overflow-y-auto leading-relaxed border border-slate-800">
                {SUPABASE_SQL_SCHEMA}
              </pre>
            </div>
          </div>

          {/* Netlify Deployment Section */}
          <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-sm space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-teal-500/10 text-teal-600 flex items-center justify-center font-bold">
                  <Globe className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-bold text-slate-900 text-base">Netlify Production Deployment</h4>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-teal-50 text-teal-700 border border-teal-200">
                      <span className="w-1.5 h-1.5 rounded-full bg-teal-500 animate-pulse"></span>
                      <span>Configured & Ready</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pre-configured with <code className="text-teal-700 font-mono font-bold">netlify.toml</code>, SPA catch-all redirect <code className="text-teal-700 font-mono font-bold">public/_redirects</code>, and production headers.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => {
                    const envSnippet = `VITE_SUPABASE_URL=https://pyjsnwazsbdaupjbaqcd.supabase.co\nVITE_SUPABASE_ANON_KEY=sb_publishable_Sb_og4V9GxxLA_yiZCVMdQ_wfydVcil\nNODE_VERSION=20`;
                    navigator.clipboard.writeText(envSnippet);
                    setCopiedNetlifySnippet(true);
                    setTimeout(() => setCopiedNetlifySnippet(false), 2500);
                  }}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs transition-colors cursor-pointer"
                >
                  {copiedNetlifySnippet ? <Check className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  <span>{copiedNetlifySnippet ? 'Copied Netlify Env!' : 'Copy Netlify Environment Variables'}</span>
                </button>

                <a
                  href="https://app.netlify.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open Netlify</span>
                </a>
              </div>
            </div>

            {/* Netlify Build Settings Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Build Command</span>
                <p className="font-mono font-bold text-xs text-slate-900">npm run build</p>
                <p className="text-[10px] text-slate-500">Compiles Vite + Tailwind CSS</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Publish Directory</span>
                <p className="font-mono font-bold text-xs text-slate-900">dist</p>
                <p className="text-[10px] text-slate-500">Output production directory</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">Node Version</span>
                <p className="font-mono font-bold text-xs text-slate-900">20</p>
                <p className="text-[10px] text-slate-500">Defined in netlify.toml</p>
              </div>

              <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
                <span className="text-[10px] uppercase font-bold text-slate-400">SPA Route Fallback</span>
                <p className="font-mono font-bold text-xs text-slate-900">/* &rarr; /index.html 200</p>
                <p className="text-[10px] text-slate-500">Prevents 404 on page refresh</p>
              </div>
            </div>

            {/* Netlify Environment Variables Box */}
            <div className="p-4 rounded-2xl bg-slate-900 text-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-teal-400 text-xs uppercase tracking-wider">
                  Netlify Site configuration &rarr; Environment variables:
                </span>
                <span className="text-[10px] text-slate-400 font-mono">Key-Value Pairs</span>
              </div>
              <div className="divide-y divide-slate-800 font-mono text-[11px]">
                <div className="py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-teal-300 font-bold">VITE_SUPABASE_URL</span>
                  <span className="text-slate-300 text-right truncate">https://pyjsnwazsbdaupjbaqcd.supabase.co</span>
                </div>
                <div className="py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-teal-300 font-bold">VITE_SUPABASE_ANON_KEY</span>
                  <span className="text-slate-300 text-right truncate">sb_publishable_Sb_og4V9GxxLA_yiZCVMdQ_wfydVcil</span>
                </div>
                <div className="py-1.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                  <span className="text-teal-300 font-bold">NODE_VERSION</span>
                  <span className="text-slate-300 text-right">20</span>
                </div>
              </div>
            </div>

            {/* 2 Deployment Options Guide */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-2">
                <p className="font-bold text-blue-950 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center text-[10px] font-bold">1</span>
                  <span>Option A: Deploy via GitHub / GitLab</span>
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-700 text-[11px]">
                  <li>Push your repository to GitHub.</li>
                  <li>In Netlify, click <strong>"Add new site" &rarr; "Import an existing project"</strong>.</li>
                  <li>Select your repo; Netlify will auto-detect settings from <code className="font-bold">netlify.toml</code>.</li>
                  <li>Add the 2 Supabase environment variables shown above and click <strong>Deploy</strong>.</li>
                </ol>
              </div>

              <div className="p-4 rounded-2xl bg-emerald-50/60 border border-emerald-200 space-y-2">
                <p className="font-bold text-emerald-950 flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center text-[10px] font-bold">2</span>
                  <span>Option B: Direct Drag & Drop Deploy</span>
                </p>
                <ol className="list-decimal list-inside space-y-1 text-slate-700 text-[11px]">
                  <li>Run <code className="font-bold">npm run build</code> to generate the <code className="font-bold">dist</code> folder.</li>
                  <li>Go to <a href="https://app.netlify.com/drop" target="_blank" rel="noreferrer" className="text-emerald-700 font-bold underline">app.netlify.com/drop</a>.</li>
                  <li>Drag and drop the entire <strong>dist</strong> folder into Netlify.</li>
                  <li>Your site is instantly live with custom subdomain and free HTTPS SSL!</li>
                </ol>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: MULTI-ADMIN TEAM & GRANULAR PERMISSIONS MANAGEMENT */}
      {activeTab === 'admins' && canManageAdmins && (() => {
        const filteredAdmins = adminAccounts.filter((acc) => {
          if (!adminSearchQuery.trim()) return true;
          const q = adminSearchQuery.toLowerCase();
          return (
            acc.name.toLowerCase().includes(q) ||
            acc.username.toLowerCase().includes(q) ||
            acc.email.toLowerCase().includes(q) ||
            (acc.phone && acc.phone.includes(q)) ||
            (acc.designation && acc.designation.toLowerCase().includes(q))
          );
        });

        const openNewAdminModal = () => {
          setEditingAdmin(null);
          setAdminFormName('');
          setAdminFormUsername('');
          setAdminFormEmail('');
          setAdminFormPhone('');
          setAdminFormDesignation('Co-Administrator');
          setAdminFormPassword('');
          setAdminFormActive(true);
          setAdminFormPermissions({ ...DEFAULT_NEW_ADMIN_PERMISSIONS });
          setShowAdminModalPassword(false);
          setAdminFormError(null);
          setIsAdminModalOpen(true);
        };

        const openEditAdminModal = (acc: AdminAccount) => {
          setEditingAdmin(acc);
          setAdminFormName(acc.name);
          setAdminFormUsername(acc.username);
          setAdminFormEmail(acc.email);
          setAdminFormPhone(acc.phone || '');
          setAdminFormDesignation(acc.designation || 'Co-Administrator');
          setAdminFormPassword('');
          setAdminFormActive(acc.active);
          setAdminFormPermissions(resolveAdminAccountPermissions(acc));
          setShowAdminModalPassword(false);
          setAdminFormError(null);
          setIsAdminModalOpen(true);
        };

        return (
          <div className="space-y-6 animate-fadeIn">
            {/* Header Card */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-2xl bg-blue-50 text-[#12315A] shrink-0">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#12315A]">
                    Multiple Administrators &amp; Role Permissions Control
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Choose exactly which dashboard sections, upload/edit actions, delete controls, or data exports each co-administrator is permitted to access.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  disabled={isRefreshingAdmins}
                  onClick={async () => {
                    setIsRefreshingAdmins(true);
                    try {
                      const res = await refreshAdminAccounts();
                      setAdminTeamToast(
                        res.error
                          ? res.error
                          : `Synced Admin Team from cloud (${res.count} co-admin account${res.count === 1 ? '' : 's'}).`
                      );
                      setTimeout(() => setAdminTeamToast(null), 4000);
                    } finally {
                      setIsRefreshingAdmins(false);
                    }
                  }}
                  className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingAdmins ? 'animate-spin' : ''}`} />
                  <span>{isRefreshingAdmins ? 'Syncing...' : 'Refresh Cloud'}</span>
                </button>
                <button
                  type="button"
                  onClick={openNewAdminModal}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow-sm cursor-pointer"
                >
                  <Plus className="w-4 h-4 text-amber-400" />
                  <span>Add New Admin</span>
                </button>
              </div>
            </div>

            {adminTeamToast && (
              <div className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{adminTeamToast}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setAdminTeamToast(null)}
                  className="text-emerald-700 hover:text-emerald-900 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* Granular Permissions Info Banner */}
            <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-950 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>Custom Access Per Admin:</strong> Click <strong>Edit / Permissions</strong> on any co-admin to toggle allowed modules, upload/edit privileges, record deletion, or sensitive controls.
                </span>
              </div>
              <span className="text-[11px] font-bold text-amber-800 whitespace-nowrap">
                Login via /admin or Home Login
              </span>
            </div>

            {/* Search & Primary Root Admin Card */}
            <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <h4 className="text-sm font-bold text-[#12315A]">
                  Authorized Administrators ({adminAccounts.length + 1})
                </h4>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Search admins by name, username, email..."
                    value={adminSearchQuery}
                    onChange={(e) => setAdminSearchQuery(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Built-in Primary Super Admin Card */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#12315A] text-amber-400 flex items-center justify-center font-black text-sm shrink-0">
                    SA
                  </div>
                  <div className="space-y-1 text-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-bold text-slate-900 text-sm">Primary Super Admin</span>
                      <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold uppercase">
                        Root Account
                      </span>
                      <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        Always Active
                      </span>
                      {currentUser.id === 'admin-1' && (
                        <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                          Currently Signed In
                        </span>
                      )}
                    </div>
                    <p className="text-slate-600">
                      Username: <code className="font-mono font-bold">admin</code> • Email:{' '}
                      <code className="font-mono">admin@shikshyalaya.edu.np</code>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Full System Access (Upload, Edit, Delete, Settings &amp; Multi-Admin Control)
                    </p>
                  </div>
                </div>
              </div>

              {/* Added Co-Admins List */}
              {filteredAdmins.length === 0 ? (
                <div className="p-8 text-center rounded-2xl border border-dashed border-slate-200 space-y-2">
                  <ShieldCheck className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-xs font-semibold text-slate-600">
                    {adminAccounts.length === 0
                      ? 'No additional co-admins added yet.'
                      : 'No admin accounts match your search.'}
                  </p>
                  {adminAccounts.length === 0 && (
                    <button
                      type="button"
                      onClick={openNewAdminModal}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-amber-400" />
                      <span>Create First Co-Admin</span>
                    </button>
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredAdmins.map((acc) => {
                    const isSelf = currentUser.id === acc.id;
                    const permSummary = summarizeAccountPermissions(acc);
                    return (
                      <div
                        key={acc.id}
                        className={`p-4 rounded-2xl border transition-all space-y-3 ${
                          acc.active
                            ? 'bg-white border-slate-200 hover:border-blue-300'
                            : 'bg-slate-50 border-slate-200 opacity-80'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-blue-100 text-[#12315A] flex items-center justify-center font-black text-sm shrink-0 uppercase">
                              {acc.name
                                .split(' ')
                                .map((w) => w[0])
                                .join('')
                                .slice(0, 2) || 'AD'}
                            </div>
                            <div>
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h5 className="font-bold text-sm text-slate-900">{acc.name}</h5>
                                {isSelf && (
                                  <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">
                                    You
                                  </span>
                                )}
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    acc.active
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                  }`}
                                >
                                  {acc.active ? 'Active' : 'Suspended'}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                    permSummary.isFullAccess
                                      ? 'bg-blue-100 text-blue-800'
                                      : 'bg-amber-100 text-amber-900'
                                  }`}
                                >
                                  {permSummary.isFullAccess
                                    ? 'Full Access'
                                    : `${permSummary.enabled}/${permSummary.total} Access`}
                                </span>
                              </div>
                              <p className="text-[11px] font-semibold text-blue-700">
                                {acc.designation || 'Co-Administrator'}
                              </p>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-1 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-100">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400">Username:</span>
                            <code className="font-mono font-bold text-slate-800">{acc.username}</code>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-slate-400">Email:</span>
                            <span className="font-medium text-slate-800 truncate">{acc.email}</span>
                          </div>
                          {acc.phone && (
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-slate-400">Mobile:</span>
                              <span className="font-mono font-medium text-slate-800">{acc.phone}</span>
                            </div>
                          )}
                          <div className="flex items-center justify-between gap-2 text-[11px] pt-1 border-t border-slate-200/70">
                            <span className="text-slate-400">Added by {acc.createdBy || 'Admin'}:</span>
                            <span className="text-slate-500">
                              {new Date(acc.createdAt).toLocaleDateString()}
                            </span>
                          </div>
                        </div>

                        {/* Allowed & Restricted Badges */}
                        <div className="space-y-1.5 text-[10px]">
                          <div className="flex flex-wrap gap-1">
                            {permSummary.allowedLabels.slice(0, 5).map((lbl) => (
                              <span
                                key={lbl}
                                className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-semibold"
                              >
                                ✓ {lbl}
                              </span>
                            ))}
                            {permSummary.allowedLabels.length > 5 && (
                              <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 font-semibold">
                                +{permSummary.allowedLabels.length - 5} more
                              </span>
                            )}
                            {permSummary.allowedLabels.length === 0 && (
                              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200 font-semibold">
                                No permissions enabled
                              </span>
                            )}
                          </div>
                          {permSummary.restrictedLabels.length > 0 && (
                            <p className="text-rose-700 font-medium leading-snug">
                              Restricted: {permSummary.restrictedLabels.slice(0, 4).join(', ')}
                              {permSummary.restrictedLabels.length > 4
                                ? ` +${permSummary.restrictedLabels.length - 4} more`
                                : ''}
                            </p>
                          )}
                        </div>

                        <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                          <button
                            type="button"
                            onClick={() => openEditAdminModal(acc)}
                            className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700 hover:bg-blue-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit / Permissions</span>
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            onClick={async () => {
                              const res = await updateAdminAccount(acc.id, { active: !acc.active });
                              if (res.success) {
                                setAdminTeamToast(
                                  `${acc.name} is now ${!acc.active ? 'Active' : 'Suspended'}.`
                                );
                                setTimeout(() => setAdminTeamToast(null), 3500);
                              } else if (res.error) {
                                setAdminTeamToast(res.error);
                              }
                            }}
                            title={
                              isSelf
                                ? 'Cannot suspend your own active session'
                                : acc.active
                                ? 'Suspend admin login'
                                : 'Re-activate admin login'
                            }
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                              acc.active
                                ? 'bg-amber-50 text-amber-800 hover:bg-amber-100'
                                : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                            }`}
                          >
                            {acc.active ? 'Suspend' : 'Activate'}
                          </button>
                          <button
                            type="button"
                            disabled={isSelf}
                            title={isSelf ? 'Cannot delete your own active session' : 'Delete admin account'}
                            onClick={() => {
                              setConfirmAction({
                                title: 'Delete Administrator Account',
                                message: `Permanently delete admin access for ${acc.name} (${acc.username})? They will no longer be able to sign in to the Admin Control Center.`,
                                confirmLabel: 'Delete Admin',
                                onConfirm: async () => {
                                  const res = await deleteAdminAccount(acc.id);
                                  if (res.success) {
                                    setAdminTeamToast(`Admin account "${acc.name}" deleted.`);
                                    setTimeout(() => setAdminTeamToast(null), 3500);
                                  } else if (res.error) {
                                    setAdminTeamToast(res.error);
                                  }
                                },
                              });
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 text-xs font-bold flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Delete</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* TAB: MOCK TESTS & TIMED EXAMINATIONS */}
      {activeTab === 'mock-tests' && canViewMockTests && (
        <div className="space-y-6">
          {renderReadOnlyBanner('Mock Tests & Timed Examinations')}
          {/* Top Header & Actions */}
          <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-blue-50 text-blue-700">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#12315A]">
                    Mock Tests & Timed Examinations Control
                  </h3>
                  <p className="text-xs text-slate-500">
                    Upload question papers with strict time limits, manage scheduled exam sessions, and evaluate student answer uploads with private examiner feedback.
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {canDeleteRecords && mockTestSubView === 'tests' && mockTests.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Mock Tests',
                      message: `Permanently delete ALL ${mockTests.length} mock tests? This cannot be undone.`,
                      confirmLabel: `Delete All (${mockTests.length})`,
                      onConfirm: () => clearAllMockTests(),
                    });
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All Tests ({mockTests.length})</span>
                </button>
              )}
              {canDeleteRecords && mockTestSubView === 'answer-sheets' && mockTestSubmissions.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Answer Sheets',
                      message: `Permanently delete ALL ${mockTestSubmissions.length} student answer submissions? This cannot be undone.`,
                      confirmLabel: `Delete All (${mockTestSubmissions.length})`,
                      onConfirm: () => clearAllMockTestSubmissions(),
                    });
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All Sheets ({mockTestSubmissions.length})</span>
                </button>
              )}
              {canDeleteRecords && mockTestSubView === 'registrations' && mockTestRegistrations.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setConfirmAction({
                      title: 'Delete All Mock Registrations',
                      message: `Permanently delete ALL ${mockTestRegistrations.length} mock test registrations? This cannot be undone.`,
                      confirmLabel: `Delete All (${mockTestRegistrations.length})`,
                      onConfirm: () => clearAllMockTestRegistrations(),
                    });
                  }}
                  className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                  <span>Delete All ({mockTestRegistrations.length})</span>
                </button>
              )}
              {canCreateAndEdit && (
                <>
                  <button
                    type="button"
                    onClick={() => setIsDirectResultModalOpen(true)}
                    className="px-3.5 py-2.5 rounded-xl text-xs font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors flex items-center gap-1.5 shadow-2xs cursor-pointer"
                  >
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>Upload Student Result</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEditingMockTest(null);
                      setIsMockTestModalOpen(true);
                    }}
                    className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Mock Test</span>
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Quick Metrics */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <p className="text-[10px] uppercase font-bold text-slate-400">Total Mock Tests</p>
              <p className="text-2xl font-extrabold text-slate-900 mt-1">{mockTests.length}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">
                {mockTests.filter((t) => t.published).length} Published Live
              </p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <p className="text-[10px] uppercase font-bold text-slate-400">Total Submissions</p>
              <p className="text-2xl font-extrabold text-blue-700 mt-1">{mockTestSubmissions.length}</p>
              <p className="text-[10px] text-slate-500 mt-0.5">Student Answer Sheets</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <p className="text-[10px] uppercase font-bold text-slate-400">Evaluated Papers</p>
              <p className="text-2xl font-extrabold text-emerald-700 mt-1">
                {mockTestSubmissions.filter((s) => s.evaluationStatus === 'Evaluated').length}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">With Marks & Examiner Feedback</p>
            </div>

            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs">
              <p className="text-[10px] uppercase font-bold text-slate-400">Pending Evaluation</p>
              <p className="text-2xl font-extrabold text-amber-600 mt-1">
                {mockTestSubmissions.filter((s) => s.evaluationStatus !== 'Evaluated').length}
              </p>
              <p className="text-[10px] text-slate-500 mt-0.5">Awaiting Examiner Review</p>
            </div>
          </div>

          {/* Sub-View Navigation Tabs */}
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <button
              type="button"
              onClick={() => setMockTestSubView('tests')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                mockTestSubView === 'tests'
                  ? 'bg-[#12315A] text-white shadow-xs'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Mock Tests & Papers ({mockTests.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMockTestSubView('answer-sheets')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                mockTestSubView === 'answer-sheets'
                  ? 'bg-amber-400 text-slate-950 shadow-xs font-black'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              <span>Check Answer Sheets by Subject ({mockTestSubmissions.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMockTestSubView('registrations')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                mockTestSubView === 'registrations'
                  ? 'bg-amber-400 text-slate-950 shadow-xs font-black'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Mock Test Registrations ({mockTestRegistrations.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setMockTestSubView('shifts')}
              className={`px-4 py-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                mockTestSubView === 'shifts'
                  ? 'bg-amber-400 text-slate-950 shadow-xs font-black'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Exam Shifts & Timings ({(settings.mockExamShifts || []).length})</span>
            </button>
          </div>

          {/* Filters & Search */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-2xs flex flex-col md:flex-row gap-3 items-center justify-between">
            <div className="relative flex-1 w-full">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder={
                  mockTestSubView === 'tests'
                    ? 'Search mock tests by title, subject...'
                    : 'Search answer sheets by student name, roll number, subject, title...'
                }
                value={mockTestSearch}
                onChange={(e) => setMockTestSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center gap-2 w-full md:w-auto flex-wrap">
              {/* Course filter */}
              <select
                value={mockTestCourseFilter}
                onChange={(e) => setMockTestCourseFilter(e.target.value)}
                aria-label="Filter by Course"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Courses</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>

              {/* Year / Semester filter */}
              <select
                value={mockTestYearFilter}
                onChange={(e) => setMockTestYearFilter(e.target.value)}
                aria-label="Filter by Year or Semester"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Years / Semesters ({adminMockTestYears.length})</option>
                {adminMockTestYears.map((yr: string) => (
                  <option key={yr} value={yr}>
                    {yr}
                  </option>
                ))}
              </select>

              {/* Subject filter */}
              <select
                value={mockTestSubjectFilter}
                onChange={(e) => setMockTestSubjectFilter(e.target.value)}
                aria-label="Filter by Subject"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Subjects ({adminMockTestSubjects.length})</option>
                {adminMockTestSubjects.map((sub: string) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>

              {/* Batch Filter */}
              <select
                value={mockTestBatchFilter}
                onChange={(e) => setMockTestBatchFilter(e.target.value)}
                aria-label="Filter by Batch"
                className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Batches</option>
                <option value="COMMON">All Batches (Common Only)</option>
                {studentGroups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name || g.title}
                  </option>
                ))}
              </select>

              {/* Evaluation Status Filter (when viewing answer sheets) */}
              {mockTestSubView === 'answer-sheets' && (
                <select
                  value={mockTestEvaluationStatusFilter}
                  onChange={(e) => setMockTestEvaluationStatusFilter(e.target.value as any)}
                  aria-label="Filter by Status"
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
                >
                  <option value="ALL">All Evaluation Status</option>
                  <option value="Submitted">Pending Evaluation</option>
                  <option value="Evaluated">Evaluated</option>
                </select>
              )}

              {/* Reset Filters */}
              {(mockTestCourseFilter !== 'ALL' ||
                mockTestYearFilter !== 'ALL' ||
                mockTestSubjectFilter !== 'ALL' ||
                mockTestBatchFilter !== 'ALL' ||
                mockTestEvaluationStatusFilter !== 'ALL' ||
                mockTestSearch) && (
                <button
                  type="button"
                  onClick={() => {
                    setMockTestCourseFilter('ALL');
                    setMockTestYearFilter('ALL');
                    setMockTestSubjectFilter('ALL');
                    setMockTestBatchFilter('ALL');
                    setMockTestEvaluationStatusFilter('ALL');
                    setMockTestSearch('');
                  }}
                  className="px-3 py-2 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDateSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-[#12315A] cursor-pointer"
                title="Toggle Date Sort Order"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-blue-700" />
                <span>Date: {dateSortOrder === 'desc' ? 'Newest First' : 'Oldest First'}</span>
              </button>
            </div>
          </div>

          {/* SUBVIEW 1: MOCK TESTS LIST */}
          {mockTestSubView === 'tests' && (
            <div className="space-y-4">
              {/* Feedback Toast */}
              {mockTimerToast && (
                <div className="p-3.5 rounded-2xl bg-[#12315A] text-white shadow-lg border border-amber-400/40 flex items-center justify-between text-xs animate-fadeIn">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                    <span className="font-bold">{mockTimerToast}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setMockTimerToast(null)}
                    className="text-white/60 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* LIVE EXAM CONTROL & TIMING DASHBOARD */}
              <div className="bg-gradient-to-r from-[#12315A] via-[#1a4176] to-[#12315A] text-white rounded-3xl p-5 sm:p-6 shadow-md border border-blue-900/40 relative overflow-hidden space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-amber-400 text-slate-950">
                      <Clock className="w-3.5 h-3.5" />
                      <span>Live Exam Controller & Timer Sync</span>
                    </span>
                    <h3 className="text-base sm:text-lg font-black text-white mt-1">
                      Official Mock Examination Clock & Upload Window Manager
                    </h3>
                    <p className="text-xs text-blue-100 max-w-2xl">
                      Control real-time start times, grant extra upload grace periods (+10m, +15m, +30m) for student answer sheet scanning, and conclude examinations. All timer changes synchronize immediately to the Student Portal.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/10 text-amber-300 border border-white/15">
                      <Radio className="w-3.5 h-3.5 text-emerald-400 animate-pulse" />
                      <span>Synchronized Real-Time Clocks</span>
                    </span>
                  </div>
                </div>

                {/* Active / Scheduled Tests Highlights */}
                {(() => {
                  const activeOrScheduledTests = mockTests.filter(
                    (t) => t.published && (t.liveExamStartedAt || t.scheduledStartTime) && !t.concludedAt
                  );

                  if (activeOrScheduledTests.length === 0) {
                    return (
                      <div className="bg-white/5 border border-white/10 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-blue-100">
                        <div className="flex items-center gap-2">
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                          <span>No live exams currently running. Pick any test from the table below and click <strong>"Start Exam Now"</strong> to begin an official timed session for all students.</span>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                      {activeOrScheduledTests.map((test) => {
                        const timer = getExamTimerInfo(test);
                        return (
                          <div
                            key={test.id}
                            className="bg-white/10 border border-white/20 rounded-2xl p-4 space-y-3 backdrop-blur-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full uppercase border ${timer.badgeClass}`}>
                                  {timer.label}
                                </span>
                                <h4 className="font-bold text-white text-sm line-clamp-1 mt-1">
                                  {test.title}
                                </h4>
                                <p className="text-[11px] text-blue-200">
                                  Subject: <span className="text-amber-300 font-semibold">{test.subject}</span> • {test.courseName}
                                </p>
                              </div>

                              <div className="text-right shrink-0">
                                <p className="text-[10px] uppercase font-bold text-white/70">Live Clock</p>
                                <p className="text-lg font-mono font-black text-amber-300">
                                  {timer.timeText}
                                </p>
                              </div>
                            </div>

                            {/* Control Action Buttons */}
                            {canCreateAndEdit && (
                              <div className="flex items-center gap-2 flex-wrap pt-1 border-t border-white/10">
                                {!test.liveExamStartedAt && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      startMockExamTimer(test.id);
                                      setMockTimerToast(`Live exam timer started for "${test.title}"! Students can now access questions and timer countdown is running.`);
                                      setTimeout(() => setMockTimerToast(null), 5000);
                                    }}
                                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-950 bg-emerald-400 hover:bg-emerald-300 transition-colors flex items-center gap-1.5 cursor-pointer shadow-sm"
                                  >
                                    <Play className="w-3.5 h-3.5 fill-current" />
                                    <span>Start Exam Now</span>
                                  </button>
                                )}

                                {test.liveExamStartedAt && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        extendMockExamTimer(test.id, 15, 'Official 15-minute answer sheet scanning and upload grace extension');
                                        setMockTimerToast(`+15 minutes upload grace added to "${test.title}"! All connected students notified.`);
                                        setTimeout(() => setMockTimerToast(null), 5000);
                                      }}
                                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors flex items-center gap-1 cursor-pointer shadow-sm"
                                    >
                                      <Clock className="w-3.5 h-3.5" />
                                      <span>+15m Upload Grace</span>
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setExtendTimeModalTest(test);
                                        setExtendMinutesInput(15);
                                      }}
                                      className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-white bg-white/20 hover:bg-white/30 transition-colors cursor-pointer"
                                    >
                                      Custom Extension...
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmAction({
                                          title: 'Conclude Live Exam',
                                          message: `Conclude exam now for "${test.title}"? Students will immediately see that the exam is finished.`,
                                          confirmLabel: 'End Exam',
                                          onConfirm: () => {
                                            concludeMockExamTimer(test.id);
                                            setMockTimerToast(`Exam "${test.title}" officially concluded.`);
                                            setTimeout(() => setMockTimerToast(null), 5000);
                                          },
                                        });
                                      }}
                                      className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-500 transition-colors flex items-center gap-1 cursor-pointer ml-auto"
                                    >
                                      <Square className="w-3 h-3 fill-current" />
                                      <span>End Exam</span>
                                    </button>
                                  </>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>

              {/* Table of all tests */}
              <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-100 bg-slate-50/80 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                        <th className="py-3 px-4">Test Title & Subject</th>
                        <th className="py-3 px-4">Course & Stream</th>
                        <th className="py-3 px-4">Duration & Marks</th>
                        <th className="py-3 px-4">Exam Timer & Controls</th>
                        <th className="py-3 px-4">Student Submissions</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {sortByDate(
                        mockTests.filter((t) => {
                          if (mockTestCourseFilter !== 'ALL' && t.courseSlug !== mockTestCourseFilter) return false;
                          if (mockTestYearFilter !== 'ALL' && t.semesterOrYear && t.semesterOrYear !== mockTestYearFilter) return false;
                          if (mockTestSubjectFilter !== 'ALL' && t.subject !== mockTestSubjectFilter) return false;
                          if (mockTestBatchFilter === 'COMMON') {
                            if (t.batchId && t.batchId !== 'ALL') return false;
                          } else if (mockTestBatchFilter !== 'ALL' && t.batchId !== mockTestBatchFilter) {
                            return false;
                          }
                          if (!mockTestSearch.trim()) return true;
                          const q = mockTestSearch.toLowerCase();
                          return (
                            t.title.toLowerCase().includes(q) ||
                            t.subject.toLowerCase().includes(q) ||
                            t.courseName.toLowerCase().includes(q) ||
                            (t.batchName && t.batchName.toLowerCase().includes(q)) ||
                            (t.semesterOrYear && t.semesterOrYear.toLowerCase().includes(q))
                          );
                        }),
                        (t) => t.scheduledStartTime || t.examDate || t.createdAt,
                        dateSortOrder,
                        { getFallbackDate: (t) => t.updatedAt, getId: (t) => t.id }
                      ).map((test) => {
                          const testSubs = mockTestSubmissions.filter((s) => (s.mockTestId || s.testId) === test.id);
                          const evaluatedCount = testSubs.filter((s) => s.evaluationStatus === 'Evaluated').length;
                          const timerInfo = getExamTimerInfo(test);

                          return (
                            <tr key={test.id} className="hover:bg-slate-50/80 transition-colors">
                              <td className="py-3 px-4">
                                <p className="font-bold text-slate-900">{test.title}</p>
                                <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                  <p className="text-[11px] text-blue-700 font-bold">
                                    Subject: {test.subject}
                                  </p>
                                  {test.semesterOrYear && (
                                    <span className="text-[10px] font-semibold text-purple-700 bg-purple-50 px-2 py-0.2 rounded-full border border-purple-200">
                                      {test.semesterOrYear}
                                    </span>
                                  )}
                                  {test.batchId && test.batchId !== 'ALL' && test.batchName ? (
                                    <span className="text-[10px] font-bold text-indigo-800 bg-indigo-50 px-2 py-0.2 rounded-full border border-indigo-200">
                                      Batch: {test.batchName}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] font-semibold text-slate-500 bg-slate-100 px-2 py-0.2 rounded-full">
                                      All Batches
                                    </span>
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <p className="font-medium text-slate-700">{test.courseName}</p>
                              </td>

                              <td className="py-3 px-4">
                                <p className="font-mono text-slate-800 font-semibold">
                                  {test.durationMinutes} Mins
                                </p>
                                <p className="text-[10px] text-slate-500">
                                  Full: {test.fullMarks} • Pass: {test.passMarks}
                                </p>
                              </td>

                              {/* Exam Timer & Live Controls Column */}
                              <td className="py-3 px-4">
                                <div className="space-y-1.5 min-w-[200px]">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span
                                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full border ${timerInfo.badgeClass}`}
                                    >
                                      <Clock className="w-3 h-3" />
                                      <span>{timerInfo.label}</span>
                                    </span>
                                    {test.extendedMinutes ? (
                                      <span className="text-[9px] font-extrabold px-1.5 py-0.2 rounded bg-amber-200 text-amber-950 border border-amber-300">
                                        +{test.extendedMinutes}m Grace
                                      </span>
                                    ) : null}
                                  </div>

                                  <p className="text-xs font-mono font-extrabold text-slate-800">
                                    {timerInfo.timeText}
                                  </p>
                                  {timerInfo.subText && (
                                    <p className="text-[10px] text-slate-500 font-medium">
                                      {timerInfo.subText}
                                    </p>
                                  )}

                                  {/* Quick Actions */}
                                  {canCreateAndEdit && (
                                    <div className="flex items-center gap-1 pt-0.5 flex-wrap">
                                      {!test.liveExamStartedAt && !test.concludedAt && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            startMockExamTimer(test.id);
                                            setMockTimerToast(`Live exam timer started for "${test.title}"! Writing clock is now live on student portal.`);
                                            setTimeout(() => setMockTimerToast(null), 5000);
                                          }}
                                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer shadow-2xs flex items-center gap-0.5"
                                          title="Start exam countdown now"
                                        >
                                          <Play className="w-2.5 h-2.5 fill-current" />
                                          <span>Start Exam Now</span>
                                        </button>
                                      )}

                                      {test.liveExamStartedAt && !test.concludedAt && (
                                        <>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              extendMockExamTimer(test.id, 15, '15-minute standard scan and upload grace period');
                                              setMockTimerToast(`+15 minutes upload grace added to "${test.title}"! All students notified.`);
                                              setTimeout(() => setMockTimerToast(null), 5000);
                                            }}
                                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-400 hover:bg-amber-500 text-slate-950 cursor-pointer shadow-2xs"
                                            title="Grant quick +15 mins upload window"
                                          >
                                            +15m Upload
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setExtendTimeModalTest(test);
                                              setExtendMinutesInput(15);
                                            }}
                                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer border border-slate-200"
                                            title="Extend upload time with custom minutes"
                                          >
                                            Extend...
                                          </button>
                                          <button
                                            type="button"
                                            onClick={() => {
                                              setConfirmAction({
                                                title: 'Conclude Live Exam',
                                                message: `Conclude exam timer for "${test.title}"? Students will no longer be able to submit.`,
                                                confirmLabel: 'End Exam',
                                                onConfirm: () => {
                                                  concludeMockExamTimer(test.id);
                                                  setMockTimerToast(`Exam "${test.title}" marked as Concluded.`);
                                                  setTimeout(() => setMockTimerToast(null), 5000);
                                                },
                                              });
                                            }}
                                            className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer shadow-2xs"
                                            title="End exam immediately"
                                          >
                                            End
                                          </button>
                                        </>
                                      )}

                                      {(test.liveExamStartedAt || test.concludedAt) && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setConfirmAction({
                                              title: 'Reset Exam Timer',
                                              message: `Reset live timer for "${test.title}"?`,
                                              confirmLabel: 'Reset Timer',
                                              onConfirm: () => {
                                                resetMockExamTimer(test.id);
                                                setMockTimerToast(`Timer reset for "${test.title}".`);
                                                setTimeout(() => setMockTimerToast(null), 5000);
                                              },
                                            });
                                          }}
                                          className="p-1 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                                          title="Reset Timer"
                                        >
                                          <RotateCcw className="w-2.5 h-2.5" />
                                        </button>
                                      )}
                                    </div>
                                  )}
                                </div>
                              </td>

                              <td className="py-3 px-4">
                                <button
                                  type="button"
                                  onClick={() => setSelectedTestForSubmissions(test)}
                                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                  <FileCheck className="w-3.5 h-3.5" />
                                  <span>
                                    {testSubs.length} Uploads ({evaluatedCount} Evaluated)
                                  </span>
                                </button>
                              </td>

                              <td className="py-3 px-4">
                                {canCreateAndEdit ? (
                                  <button
                                    type="button"
                                    onClick={() => togglePublishMockTest(test.id)}
                                    className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                      test.published
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {test.published ? 'Live Active' : 'Draft Hidden'}
                                  </button>
                                ) : (
                                  <span
                                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                      test.published
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {test.published ? 'Live Active' : 'Draft Hidden'}
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-4 text-right">
                                <div className="flex items-center justify-end gap-1.5">
                                  {canCreateAndEdit && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => setSelectedTestForSubmissions(test)}
                                        className="p-1.5 text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                                        title="Grade Submissions"
                                      >
                                        <Award className="w-4 h-4" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setEditingMockTest(test);
                                          setIsMockTestModalOpen(true);
                                        }}
                                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                                        title="Edit Test Details"
                                      >
                                        <Edit2 className="w-4 h-4" />
                                      </button>
                                    </>
                                  )}
                                  {canDeleteRecords && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setConfirmAction({
                                          title: 'Delete Mock Test',
                                          message: `Permanently delete mock test "${test.title}"?`,
                                          confirmLabel: 'Delete Test',
                                          onConfirm: () => deleteMockTest(test.id),
                                        });
                                      }}
                                      className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer"
                                      title="Delete Test"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                  {!canCreateAndEdit && !canDeleteRecords && (
                                    <button
                                      type="button"
                                      onClick={() => setSelectedTestForSubmissions(test)}
                                      className="p-1.5 text-slate-500 hover:text-blue-700 hover:bg-blue-50 rounded-lg cursor-pointer"
                                      title="View Submissions"
                                    >
                                      <Eye className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

          {/* SUBVIEW 2: FACULTY ANSWER SHEET CHECKING (FILTERED BY COURSE & SUBJECT) */}
          {mockTestSubView === 'answer-sheets' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden space-y-4">
              <div className="p-4 bg-slate-50/80 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-xl bg-amber-400 text-slate-950 font-bold flex items-center justify-center text-xs shadow-2xs">
                    <FileCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Faculty Examiner Answer Sheet Evaluation Queue
                    </h3>
                    <p className="text-xs text-slate-500">
                      Filtered by Course: <strong>{mockTestCourseFilter}</strong> • Year/Sem: <strong>{mockTestYearFilter}</strong> • Subject: <strong>{mockTestSubjectFilter}</strong>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">
                    Showing {
                      mockTestSubmissions.filter((sub) => {
                        if (mockTestCourseFilter !== 'ALL' && sub.courseSlug !== mockTestCourseFilter) return false;
                        const tTest = mockTests.find((t) => t.id === sub.mockTestId || t.id === sub.testId);
                        if (mockTestYearFilter !== 'ALL') {
                          const subYr = (sub as any).semesterOrYear || tTest?.semesterOrYear;
                          if (subYr && subYr !== mockTestYearFilter) return false;
                        }
                        if (mockTestSubjectFilter !== 'ALL') {
                          const sSub = (sub.subject || '').toLowerCase();
                          const fSub = mockTestSubjectFilter.toLowerCase();
                          if (sSub !== fSub && !sSub.includes(fSub)) return false;
                        }
                        if (mockTestBatchFilter === 'COMMON') {
                          const bId = sub.batchId || tTest?.batchId;
                          if (bId && bId !== 'ALL') return false;
                        } else if (mockTestBatchFilter !== 'ALL') {
                          const bId = sub.batchId || tTest?.batchId;
                          if (bId !== mockTestBatchFilter) return false;
                        }
                        if (mockTestEvaluationStatusFilter !== 'ALL' && sub.evaluationStatus !== mockTestEvaluationStatusFilter) return false;
                        if (!mockTestSearch.trim()) return true;
                        const q = mockTestSearch.toLowerCase();
                        return (
                          sub.studentName.toLowerCase().includes(q) ||
                          (sub.rollNumber || '').toLowerCase().includes(q) ||
                          (sub.subject || '').toLowerCase().includes(q) ||
                          (sub.batchName || '').toLowerCase().includes(q) ||
                          (sub.mockTestTitle || sub.testTitle || '').toLowerCase().includes(q)
                        );
                      }).length
                    } submissions
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                      <th className="py-3 px-4">Student & Roll No</th>
                      <th className="py-3 px-4">Course & Academic Level</th>
                      <th className="py-3 px-4">Exam Subject</th>
                      <th className="py-3 px-4">Uploaded PDF Paper</th>
                      <th className="py-3 px-4">Evaluation Status</th>
                      <th className="py-3 px-4 text-right">Faculty Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const filteredSubmissions = sortByDate(
                        mockTestSubmissions.filter((sub) => {
                          if (mockTestCourseFilter !== 'ALL' && sub.courseSlug !== mockTestCourseFilter) return false;
                          const tTest = mockTests.find((t) => t.id === sub.mockTestId || t.id === sub.testId);
                          if (mockTestYearFilter !== 'ALL') {
                            const subYr = (sub as any).semesterOrYear || tTest?.semesterOrYear;
                            if (subYr && subYr !== mockTestYearFilter) return false;
                          }
                          if (mockTestSubjectFilter !== 'ALL') {
                            const sSub = (sub.subject || '').toLowerCase();
                            const fSub = mockTestSubjectFilter.toLowerCase();
                            if (sSub !== fSub && !sSub.includes(fSub)) return false;
                          }
                          if (mockTestBatchFilter === 'COMMON') {
                            const bId = sub.batchId || tTest?.batchId;
                            if (bId && bId !== 'ALL') return false;
                          } else if (mockTestBatchFilter !== 'ALL') {
                            const bId = sub.batchId || tTest?.batchId;
                            if (bId !== mockTestBatchFilter) return false;
                          }
                          if (mockTestEvaluationStatusFilter !== 'ALL' && sub.evaluationStatus !== mockTestEvaluationStatusFilter) return false;
                          if (!mockTestSearch.trim()) return true;
                          const q = mockTestSearch.toLowerCase();
                          return (
                            sub.studentName.toLowerCase().includes(q) ||
                            (sub.rollNumber || '').toLowerCase().includes(q) ||
                            (sub.subject || '').toLowerCase().includes(q) ||
                            (sub.batchName || '').toLowerCase().includes(q) ||
                            (sub.mockTestTitle || sub.testTitle || '').toLowerCase().includes(q)
                          );
                        }),
                        (sub) => sub.submittedAt,
                        dateSortOrder,
                        { getId: (sub) => sub.id }
                      );

                      if (filteredSubmissions.length === 0) {
                        return (
                          <tr>
                            <td colSpan={6} className="py-12 text-center text-slate-400">
                              <FileCheck className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                              <p className="font-bold text-slate-700">No student answer sheets match the selected Course, Year/Semester & Subject filters.</p>
                              <p className="text-xs text-slate-400 mt-1">Try selecting "All Years / Semesters" or "All Subjects" to broaden your view.</p>
                            </td>
                          </tr>
                        );
                      }

                      return filteredSubmissions.map((sub) => {
                        const targetTest = mockTests.find((t) => t.id === sub.mockTestId || t.id === sub.testId);
                        const courseObj = courses.find((c) => c.slug === sub.courseSlug);
                        const fullMarks = targetTest?.fullMarks || 100;
                        const submissionYearOrSem = (sub as any).semesterOrYear || targetTest?.semesterOrYear;
                        const subBatchLabel =
                          (sub.batchId && sub.batchId !== 'ALL' && sub.batchName) ||
                          (targetTest?.batchId && targetTest?.batchId !== 'ALL' && targetTest?.batchName) ||
                          undefined;

                        return (
                          <tr key={sub.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="py-3 px-4">
                              <p className="font-bold text-slate-900">{sub.studentName}</p>
                              <div className="flex items-center gap-1.5 mt-0.5">
                                <span className="font-mono text-[11px] font-semibold text-blue-700 bg-blue-50 px-1.5 py-0.2 rounded border border-blue-200">
                                  Roll: {sub.rollNumber}
                                </span>
                                {sub.studentPhone && (
                                  <span className="text-[10px] text-slate-500 font-mono">
                                    {sub.studentPhone}
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                Submitted {new Date(sub.submittedAt).toLocaleDateString()}
                              </p>
                            </td>

                            <td className="py-3 px-4">
                              <p className="font-medium text-slate-700">
                                {courseObj?.title || sub.courseSlug}
                              </p>
                              <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                {submissionYearOrSem && (
                                  <span className="inline-block text-[9px] font-bold px-2 py-0.2 rounded-full bg-purple-50 text-purple-800 border border-purple-200">
                                    {submissionYearOrSem}
                                  </span>
                                )}
                                {subBatchLabel && (
                                  <span className="inline-block text-[9px] font-bold px-2 py-0.2 rounded-full bg-indigo-50 text-indigo-800 border border-indigo-200">
                                    {subBatchLabel}
                                  </span>
                                )}
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              <div className="inline-flex items-center gap-1 bg-amber-50 text-amber-950 font-bold px-2.5 py-1 rounded-lg border border-amber-200/80">
                                <BookOpen className="w-3.5 h-3.5 text-amber-600" />
                                <span>{sub.subject || targetTest?.subject || 'Curriculum Subject'}</span>
                              </div>
                              {sub.mockTestTitle && (
                                <p className="text-[10px] text-slate-500 mt-1 line-clamp-1">
                                  {sub.mockTestTitle}
                                </p>
                              )}
                            </td>

                            <td className="py-3 px-4">
                              {sub.answerFileUrl ? (
                                <div className="space-y-1">
                                  <a
                                    href={sub.answerFileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors"
                                  >
                                    <Download className="w-3.5 h-3.5 text-rose-600" />
                                    <span>{sub.answerFileName || 'Student_Answer_Sheet.pdf'}</span>
                                  </a>
                                  {sub.evaluatedPaperUrl && (
                                    <div>
                                      <a
                                        href={sub.evaluatedPaperUrl}
                                        target="_blank"
                                        rel="noreferrer"
                                        className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 hover:underline"
                                      >
                                        <FileCheck className="w-3 h-3" />
                                        <span>Checked Paper Attached</span>
                                      </a>
                                    </div>
                                  )}
                                </div>
                              ) : (
                                <span className="text-slate-400 italic">Typed text only</span>
                              )}
                            </td>

                            <td className="py-3 px-4">
                              <span
                                className={`inline-block text-[11px] font-bold px-2.5 py-0.5 rounded-lg ${
                                  sub.evaluationStatus === 'Evaluated'
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-amber-100 text-amber-900 border border-amber-300'
                                }`}
                              >
                                {sub.evaluationStatus === 'Evaluated'
                                  ? `Evaluated: ${sub.marksObtained}/${fullMarks}`
                                  : 'Pending Evaluation'}
                              </span>
                              {sub.feedbackRemarks && (
                                <p className="text-[10px] text-slate-500 mt-1 line-clamp-1 italic">
                                  "{sub.feedbackRemarks}"
                                </p>
                              )}
                            </td>

                            <td className="py-3 px-4 text-right">
                              <div className="flex items-center justify-end gap-1.5">
                                {canCreateAndEdit && (
                                  <button
                                    type="button"
                                    onClick={() => setGradingSubmission(sub)}
                                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                                  >
                                    <Award className="w-3.5 h-3.5" />
                                    <span>{sub.evaluationStatus === 'Evaluated' ? 'Update Grade' : 'Grade & Feedback'}</span>
                                  </button>
                                )}
                                {canDeleteRecords && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setConfirmAction({
                                        title: 'Delete Submission',
                                        message: `Permanently delete answer submission by ${sub.studentName}?`,
                                        confirmLabel: 'Delete',
                                        onConfirm: () => deleteMockTestSubmission(sub.id),
                                      });
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                    title="Delete Submission"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                )}
                                {!canCreateAndEdit && !canDeleteRecords && (
                                  <span className="text-[11px] text-slate-400 font-medium">View Only</span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      });
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SUBVIEW 3: MOCK TEST ONLY REGISTRATIONS */}
          {mockTestSubView === 'registrations' && (
            <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
              <div className="p-4 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-sm text-[#12315A]">
                    Students Registered for Mock Tests Series Only
                  </h4>
                  <p className="text-xs text-slate-500">
                    Students interested only in mock examination batches, model papers, and official grading.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={async () => {
                      setIsRefreshingRegistrations(true);
                      await refreshMockRegistrations();
                      setIsRefreshingRegistrations(false);
                      setRegStudentToast('Mock test registrations refreshed from cloud storage.');
                      setTimeout(() => setRegStudentToast(null), 3000);
                    }}
                    disabled={isRefreshingRegistrations}
                    className="px-3 py-1.5 rounded-xl text-xs font-bold text-blue-900 bg-white hover:bg-blue-50 border border-blue-200 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs"
                    title="Pull recent registrations from cloud database"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingRegistrations ? 'animate-spin text-blue-700' : 'text-blue-600'}`} />
                    <span>{isRefreshingRegistrations ? 'Syncing...' : 'Sync / Refresh Cloud'}</span>
                  </button>
                  <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-100 text-amber-900 border border-amber-300">
                    Total Registrations: {mockTestRegistrations.length}
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/80 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                      <th className="py-3 px-4">Pass Ref & Date</th>
                      <th className="py-3 px-4">Student Name & Contact</th>
                      <th className="py-3 px-4">Target Course & Shift</th>
                      <th className="py-3 px-4">Assigned Batch</th>
                      <th className="py-3 px-4">Registered Subjects</th>
                      <th className="py-3 px-4">Mode</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {(() => {
                      const filteredRegs = sortByDate(
                        mockTestRegistrations.filter((reg) => {
                          if (mockTestCourseFilter !== 'ALL' && reg.courseSlug !== mockTestCourseFilter) return false;
                          if (mockTestBatchFilter === 'COMMON') {
                            if (reg.batchId) return false;
                          } else if (mockTestBatchFilter !== 'ALL' && reg.batchId !== mockTestBatchFilter) {
                            return false;
                          }
                          if (!mockTestSearch.trim()) return true;
                          const q = mockTestSearch.toLowerCase();
                          return (
                            reg.fullName.toLowerCase().includes(q) ||
                            reg.referenceNumber.toLowerCase().includes(q) ||
                            reg.phone.includes(q) ||
                            (reg.batchName && reg.batchName.toLowerCase().includes(q)) ||
                            reg.courseName.toLowerCase().includes(q)
                          );
                        }),
                        (reg) => reg.createdAt,
                        dateSortOrder,
                        { getId: (reg) => reg.id }
                      );

                      if (filteredRegs.length === 0) {
                        return (
                          <tr>
                            <td colSpan={8} className="py-8 text-center text-slate-400">
                              No mock test registrations match your current filters.
                            </td>
                          </tr>
                        );
                      }

                      return filteredRegs.map((reg) => (
                        <tr key={reg.id} className="hover:bg-slate-50/80 transition-colors">
                          <td className="py-3 px-4 font-mono">
                            <span className="font-bold text-slate-900">{reg.referenceNumber}</span>
                            <p className="text-[10px] text-slate-400">
                              {reg.createdAt ? new Date(reg.createdAt).toLocaleDateString() : 'Active'}
                            </p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-bold text-slate-900">{reg.fullName}</p>
                            <p className="text-[11px] text-slate-500">{reg.phone}</p>
                            <p className="text-[10px] text-slate-400">{reg.email}</p>
                          </td>
                          <td className="py-3 px-4">
                            <span className="font-semibold text-blue-900">{reg.courseName}</span>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[10px] text-slate-500">
                              <span className="bg-slate-100 px-1.5 py-0.5 rounded">{reg.semesterOrYear}</span>
                              <span>•</span>
                              <span className="font-medium">{reg.shift}</span>
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            {(() => {
                              const resolved = resolveAssignedBatchInfo(reg);
                              const rowKey = `mock-reg-tab-${reg.id}`;
                              return (
                                <div className="flex items-center gap-1.5">
                                  <select
                                    value={resolved.batchId}
                                    disabled={!canCreateAndEdit}
                                    onChange={(e) => {
                                      if (!canCreateAndEdit) return;
                                      const chosenId = e.target.value;
                                      if (chosenId === '__create_new__') {
                                        setEditingGroup(null);
                                        setQuickCreateBatchConfig({
                                          defaultCourseSlug: reg.courseSlug,
                                          onCreated: (created) => {
                                            assignMockRegistrationBatch(reg.id, created.id);
                                            showBatchFeedback(
                                              rowKey,
                                              `Created batch "${created.name || created.title}" & assigned ${reg.fullName}.`,
                                              setMockTimerToast
                                            );
                                          },
                                        });
                                        setIsGroupModalOpen(true);
                                        return;
                                      }
                                      const chosen = studentGroups.find((g) => g.id === chosenId);
                                      assignMockRegistrationBatch(reg.id, chosenId);
                                      showBatchFeedback(
                                        rowKey,
                                        chosen
                                          ? `Assigned ${reg.fullName} to batch "${chosen.name || chosen.title}".`
                                          : `Cleared batch assignment for ${reg.fullName}.`,
                                        setMockTimerToast
                                      );
                                    }}
                                    className={`text-[11px] font-bold px-2 py-1 rounded-lg border max-w-[185px] focus:outline-none ${
                                      canCreateAndEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                                    } ${
                                      resolved.batchId
                                        ? 'bg-indigo-50 text-indigo-900 border-indigo-200'
                                        : 'bg-slate-50 text-slate-600 border-slate-200'
                                    }`}
                                  >
                                    {renderBatchOptions(reg.courseSlug, resolved.batchId, resolved.batchName)}
                                  </select>
                                  {savedBatchKey === rowKey && (
                                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded whitespace-nowrap">
                                      ✓ Saved
                                    </span>
                                  )}
                                </div>
                              );
                            })()}
                          </td>
                          <td className="py-3 px-4">
                            <div className="flex flex-wrap gap-1 max-w-xs">
                              {reg.enrolledSubjects && reg.enrolledSubjects.length > 0 ? (
                                reg.enrolledSubjects.map((s) => (
                                  <span
                                    key={s}
                                    className="px-2 py-0.5 rounded text-[10px] font-bold bg-amber-50 text-amber-900 border border-amber-200"
                                  >
                                    {s}
                                  </span>
                                ))
                              ) : (
                                <span className="text-slate-400 italic text-[11px]">All Course Subjects</span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4">
                            <span className="text-[11px] font-medium text-slate-600 bg-slate-100 px-2 py-0.5 rounded">
                              {reg.preferredMode}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <select
                              value={reg.status}
                              disabled={!canCreateAndEdit}
                              onChange={(e) => {
                                if (!canCreateAndEdit) return;
                                updateMockTestRegistrationStatus(
                                  reg.id,
                                  e.target.value as MockTestRegistration['status']
                                );
                              }}
                              className={`text-[11px] font-bold px-2 py-1 rounded-lg border focus:outline-none ${
                                canCreateAndEdit ? 'cursor-pointer' : 'cursor-not-allowed opacity-75'
                              } ${
                                reg.status === 'Confirmed'
                                  ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                                  : reg.status === 'Completed'
                                  ? 'bg-blue-50 text-blue-800 border-blue-300'
                                  : reg.status === 'Cancelled'
                                  ? 'bg-rose-50 text-rose-800 border-rose-300'
                                  : 'bg-amber-50 text-amber-900 border-amber-300'
                              }`}
                            >
                              <option value="Registered">Registered</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {canDeleteRecords ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setConfirmAction({
                                    title: 'Delete Mock Registration',
                                    message: `Delete mock test registration for ${reg.fullName} (${reg.referenceNumber})?`,
                                    confirmLabel: 'Delete',
                                    onConfirm: () => deleteMockTestRegistration(reg.id),
                                  });
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                title="Delete Registration"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            ) : (
                              <span className="text-[11px] text-slate-400">—</span>
                            )}
                          </td>
                        </tr>
                      ));
                    })()}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SUBVIEW 4: EXAM SHIFTS & TIMINGS MANAGEMENT */}
          {mockTestSubView === 'shifts' && (
            <div className="space-y-6">
              <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h4 className="text-base font-bold text-[#12315A]">
                    Authorized Mock Exam Shifts & Timings
                  </h4>
                  <p className="text-xs text-slate-500">
                    Fix and schedule official start and end times, exam days, and reporting rules for candidates.
                  </p>
                </div>

                {canEditShifts && (
                  <button
                    type="button"
                    onClick={handleOpenAddShift}
                    className="px-4 py-2.5 rounded-xl text-xs font-black text-slate-950 bg-amber-400 hover:bg-amber-300 transition-colors flex items-center gap-1.5 shadow-sm cursor-pointer self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    <span>+ Add New Exam Shift</span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {(settings.mockExamShifts || []).map((shift) => (
                  <div
                    key={shift.id}
                    className={`bg-white rounded-3xl border p-5 shadow-2xs space-y-4 transition-all ${
                      shift.isActive ? 'border-slate-200' : 'border-slate-100 opacity-60 bg-slate-50/60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                      <div>
                        <span className="font-extrabold text-sm text-[#12315A]">
                          {shift.shiftName}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          <span
                            className={`text-[9px] font-bold px-2 py-0.5 rounded-full uppercase ${
                              shift.isActive
                                ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            {shift.isActive ? 'Active for Enrollment' : 'Suspended / Paused'}
                          </span>
                          {shift.mode && (
                            <span className="text-[9px] font-medium text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                              {shift.mode}
                            </span>
                          )}
                        </div>
                      </div>

                      {canEditShifts && (
                        <button
                          type="button"
                          onClick={() => handleToggleShiftStatus(shift.id)}
                          className={`text-[10px] font-bold px-2 py-1 rounded-lg border transition-colors cursor-pointer ${
                            shift.isActive
                              ? 'bg-rose-50 text-rose-700 border-rose-200 hover:bg-rose-100'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                          }`}
                        >
                          {shift.isActive ? 'Disable' : 'Enable'}
                        </button>
                      )}
                    </div>

                    <div className="space-y-2 text-xs">
                      <div className="flex items-center justify-between p-2 rounded-xl bg-blue-50/50 border border-blue-100">
                        <span className="text-slate-500 text-[11px] font-medium">Exam Duration Hours:</span>
                        <span className="font-mono font-black text-blue-900">{shift.timeSlot}</span>
                      </div>

                      {shift.reportingTime && (
                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                          <span className="text-slate-500 text-[11px]">Reporting Time:</span>
                          <span className="font-semibold text-slate-800">{shift.reportingTime}</span>
                        </div>
                      )}

                      {shift.days && (
                        <div className="flex items-center justify-between p-2 rounded-xl bg-slate-50">
                          <span className="text-slate-500 text-[11px]">Active Days:</span>
                          <span className="font-semibold text-slate-800">{shift.days}</span>
                        </div>
                      )}

                      {shift.notes && (
                        <p className="text-[11px] text-slate-500 italic pt-1 border-t border-slate-100">
                          "{shift.notes}"
                        </p>
                      )}
                    </div>

                    {(canEditShifts || canDeleteShifts) && (
                      <div className="pt-2 border-t border-slate-100 flex items-center justify-end gap-2">
                        {canEditShifts && (
                          <button
                            type="button"
                            onClick={() => handleOpenEditShift(shift)}
                            className="px-3 py-1.5 rounded-xl text-xs font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                            <span>Edit Hours</span>
                          </button>
                        )}

                        {canDeleteShifts && (
                          <button
                            type="button"
                            onClick={() => handleDeleteShift(shift.id, shift.shiftName)}
                            className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                            title="Delete Shift"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* SUBMISSIONS & GRADING DRAWER / MODAL */}
      {selectedTestForSubmissions && canViewMockTests && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
            {/* Header */}
            <div className="p-5 border-b border-slate-100 bg-[#12315A] text-white flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-amber-400 text-slate-950">
                    {selectedTestForSubmissions.courseType}
                  </span>
                  <span className="text-xs text-blue-200">
                    {selectedTestForSubmissions.courseName}
                  </span>
                </div>
                <h3 className="text-base sm:text-lg font-bold mt-1">
                  Student Submissions: {selectedTestForSubmissions.title}
                </h3>
                <p className="text-xs text-white/80">
                  Full Marks: {selectedTestForSubmissions.fullMarks} • Time Limit: {selectedTestForSubmissions.durationMinutes} Mins
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedTestForSubmissions(null)}
                className="text-white/70 hover:text-white p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Submissions List */}
            <div className="p-5 sm:p-6 overflow-y-auto space-y-4 flex-1">
              {(() => {
                const subs = sortByDate(
                  mockTestSubmissions.filter(
                    (s) => (s.mockTestId || s.testId) === selectedTestForSubmissions.id
                  ),
                  (s) => s.submittedAt,
                  dateSortOrder,
                  { getId: (s) => s.id }
                );
                if (subs.length === 0) {
                  return (
                    <div className="p-10 text-center rounded-2xl bg-slate-50 border border-slate-200 text-slate-500 text-xs space-y-2">
                      <FileCheck className="w-8 h-8 text-slate-400 mx-auto" />
                      <p className="font-bold text-slate-700">No Student Answer Sheets Uploaded Yet</p>
                      <p>When students take this timed mock test and upload their answers, their papers will appear here for grading.</p>
                    </div>
                  );
                }

                return (
                  <div className="space-y-4">
                    {subs.map((sub) => (
                      <div
                        key={sub.id}
                        className="bg-slate-50/80 rounded-2xl border border-slate-200 p-4 sm:p-5 space-y-3 hover:bg-white transition-colors"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200/60 pb-3">
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-bold text-slate-900 text-sm">{sub.studentName}</span>
                              <span className="text-xs font-mono font-semibold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                                Roll: {sub.rollNumber}
                              </span>
                              {sub.isLateSubmission && (
                                <span className="text-[10px] font-bold text-rose-700 bg-rose-100 px-2 py-0.5 rounded">
                                  Late Submission
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              Phone: <span className="font-mono">{sub.studentPhone || 'N/A'}</span> • Submitted {new Date(sub.submittedAt).toLocaleString()}
                              {sub.timeTakenSeconds && ` • Time taken: ${Math.floor(sub.timeTakenSeconds / 60)}m ${sub.timeTakenSeconds % 60}s`}
                            </p>
                          </div>

                          <div className="flex items-center gap-2">
                            <span
                              className={`text-[11px] font-bold px-2.5 py-1 rounded-lg ${
                                sub.evaluationStatus === 'Evaluated'
                                  ? 'bg-emerald-100 text-emerald-800 border border-emerald-300'
                                  : 'bg-amber-100 text-amber-900 border border-amber-300'
                              }`}
                            >
                              {sub.evaluationStatus === 'Evaluated'
                                ? `Evaluated: ${sub.marksObtained}/${selectedTestForSubmissions.fullMarks}`
                                : 'Pending Evaluation'}
                            </span>

                            {canCreateAndEdit && (
                              <button
                                type="button"
                                onClick={() => setGradingSubmission(sub)}
                                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 transition-colors flex items-center gap-1 cursor-pointer shadow-2xs"
                              >
                                <Award className="w-3.5 h-3.5" />
                                <span>{sub.evaluationStatus === 'Evaluated' ? 'Update Grade' : 'Grade & Feedback'}</span>
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Uploaded answer paper & typed text */}
                        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                          <div className="flex items-center gap-3">
                            {sub.answerFileUrl ? (
                              <a
                                href={sub.answerFileUrl}
                                target="_blank"
                                rel="noreferrer"
                                className="px-3 py-1.5 rounded-lg text-xs font-bold text-blue-700 bg-white border border-blue-300 hover:bg-blue-50 transition-colors flex items-center gap-1.5"
                              >
                                <Download className="w-3.5 h-3.5" />
                                <span>View Student Answer Sheet ({sub.answerFileName || 'PDF'})</span>
                              </a>
                            ) : (
                              <span className="text-slate-400 italic">No external file attached</span>
                            )}
                          </div>

                          {sub.evaluatedPaperUrl && (
                            <a
                              href={sub.evaluatedPaperUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="px-3 py-1.5 rounded-lg text-xs font-bold text-emerald-800 bg-emerald-100 hover:bg-emerald-200 transition-colors flex items-center gap-1.5"
                            >
                              <FileCheck className="w-3.5 h-3.5 text-emerald-700" />
                              <span>Checked Paper Attached</span>
                            </a>
                          )}
                        </div>

                        {sub.typedAnswers && (
                          <div className="bg-white p-3 rounded-xl border border-slate-200 text-xs text-slate-700 font-mono whitespace-pre-line leading-relaxed max-h-32 overflow-y-auto">
                            {sub.typedAnswers}
                          </div>
                        )}

                        {/* Existing examiner feedback if evaluated */}
                        {sub.feedbackRemarks && (
                          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-3 text-xs space-y-1">
                            <p className="font-bold text-amber-950 flex items-center gap-1">
                              <Award className="w-3.5 h-3.5 text-amber-600" />
                              <span>Examiner Remarks ({sub.evaluatedBy || 'Examiner'}):</span>
                            </p>
                            <p className="text-slate-800 whitespace-pre-line">{sub.feedbackRemarks}</p>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      {/* GRADING & EXAMINER FEEDBACK MODAL */}
      {gradingSubmission && canViewMockTests && canCreateAndEdit && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 relative space-y-4">
            <button
              type="button"
              onClick={() => setGradingSubmission(null)}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-600" />
              <div>
                <h3 className="text-base font-bold text-[#12315A]">Evaluate Student Answer Sheet</h3>
                <p className="text-xs text-slate-500">
                  Student: <strong>{gradingSubmission.studentName}</strong> (Roll: {gradingSubmission.rollNumber})
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const marksObtained = Number(formData.get('marksObtained') || 0);
                const feedbackRemarks = String(formData.get('feedbackRemarks') || '');
                const evaluatedBy = String(formData.get('evaluatedBy') || '');
                const evaluatedPaperUrl = String(formData.get('evaluatedPaperUrl') || '');

                gradeMockTestSubmission(gradingSubmission.id, {
                  marksObtained,
                  evaluationStatus: 'Evaluated',
                  feedbackRemarks,
                  evaluatedBy,
                  evaluatedPaperUrl: evaluatedPaperUrl || undefined,
                  evaluatedPaperName: evaluatedPaperUrl ? 'Checked_Answer_Sheet.pdf' : undefined,
                });

                setGradingSubmission(null);
              }}
              className="space-y-4 text-xs"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  {(() => {
                    const targetTest = mockTests.find(
                      (t) => t.id === gradingSubmission.mockTestId || t.id === gradingSubmission.testId
                    );
                    const targetFullMarks = targetTest?.fullMarks || selectedTestForSubmissions?.fullMarks || 100;
                    return (
                      <>
                        <label className="block font-bold text-slate-700 mb-1">
                          Marks Obtained (Full: {targetFullMarks}) *
                        </label>
                        <input
                          type="number"
                          name="marksObtained"
                          required
                          min={0}
                          max={targetFullMarks}
                          defaultValue={gradingSubmission.marksObtained ?? 75}
                          className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm font-bold bg-slate-50 focus:bg-white"
                        />
                      </>
                    );
                  })()}
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Examiner Name / Faculty *</label>
                  <input
                    type="text"
                    name="evaluatedBy"
                    required
                    defaultValue={gradingSubmission.evaluatedBy || 'Prof. Dr. Narayan Prasad Sharma, Head of Dept.'}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Examiner Constructive Feedback & Critique (Visible to this student ONLY) *
                </label>
                <textarea
                  name="feedbackRemarks"
                  required
                  rows={4}
                  defaultValue={
                    gradingSubmission.feedbackRemarks ||
                    `Commendable conceptual clarity in theoretical questions. In numerical questions, review calculation steps carefully. Structure conclusions and point-wise presentation to maximize scores in the upcoming board exam.`
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-xs focus:ring-2 focus:ring-blue-500 font-sans"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Private feedback: Only this student will be able to view these evaluation remarks upon entering their roll number.
                </p>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Checked Answer Sheet PDF Link (Optional)
                </label>
                <input
                  type="url"
                  name="evaluatedPaperUrl"
                  placeholder="https://example.com/checked-papers/sample_checked.pdf"
                  defaultValue={gradingSubmission.evaluatedPaperUrl || ''}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setGradingSubmission(null)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 shadow-sm cursor-pointer"
                >
                  Publish Result & Feedback
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DIRECT RESULT UPLOAD MODAL */}
      {isDirectResultModalOpen && canViewMockTests && canCreateAndEdit && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-xl w-full p-6 shadow-2xl border border-slate-200 relative space-y-4">
            <button
              type="button"
              onClick={() => setIsDirectResultModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-emerald-600" />
              <div>
                <h3 className="text-base font-bold text-[#12315A]">Directly Publish Student Result</h3>
                <p className="text-xs text-slate-500">
                  Assign marks and examiner remarks directly for an enrolled student by roll number.
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const form = e.currentTarget;
                const testId = (form.elements.namedItem('testId') as HTMLSelectElement).value;
                const studentName = (form.elements.namedItem('studentName') as HTMLInputElement).value;
                const rollNumber = (form.elements.namedItem('rollNumber') as HTMLInputElement).value;
                const studentPhone = (form.elements.namedItem('studentPhone') as HTMLInputElement).value;
                const marksObtained = Number((form.elements.namedItem('marksObtained') as HTMLInputElement).value);
                const evaluatedBy = (form.elements.namedItem('evaluatedBy') as HTMLInputElement).value;
                const feedbackRemarks = (form.elements.namedItem('feedbackRemarks') as HTMLTextAreaElement).value;
                const evaluatedPaperUrl = (form.elements.namedItem('evaluatedPaperUrl') as HTMLInputElement).value;

                uploadMockTestResult({
                  mockTestId: testId,
                  studentId: rollNumber,
                  studentName,
                  rollNumber,
                  studentPhone,
                  marksObtained,
                  evaluatedBy,
                  feedbackRemarks,
                  evaluatedPaperUrl: evaluatedPaperUrl || undefined,
                });

                setIsDirectResultModalOpen(false);
              }}
              className="space-y-3.5 text-xs"
            >
              <div>
                <label className="block font-bold text-slate-700 mb-1">Select Mock Test *</label>
                <select
                  name="testId"
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  {mockTests.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.title} ({t.courseType} • {t.subject})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                  <input
                    type="text"
                    name="studentName"
                    required
                    placeholder="e.g. Ramesh Kumar Adhikari"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Roll Number / Student ID *</label>
                  <input
                    type="text"
                    name="rollNumber"
                    required
                    placeholder="e.g. SSS-STU-2026-08"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Student Contact Phone *</label>
                  <input
                    type="text"
                    name="studentPhone"
                    required
                    placeholder="e.g. 9841234567"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">Marks Obtained *</label>
                  <input
                    type="number"
                    name="marksObtained"
                    required
                    min={0}
                    max={100}
                    defaultValue={78}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Evaluator / Examiner Name *</label>
                <input
                  type="text"
                  name="evaluatedBy"
                  required
                  defaultValue="Prof. Dr. Narayan Prasad Sharma, Head of Department"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Examiner Feedback Remarks *</label>
                <textarea
                  name="feedbackRemarks"
                  required
                  rows={3}
                  defaultValue="Excellent comprehension of the curriculum. Detailed presentation and neat working in numerical questions. Recommended to maintain this time management speed during the upcoming board examination."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-sans"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Checked Paper Link (Optional)</label>
                <input
                  type="url"
                  name="evaluatedPaperUrl"
                  placeholder="https://example.com/checked-papers/sample.pdf"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDirectResultModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold text-white bg-emerald-700 hover:bg-emerald-800 shadow cursor-pointer"
                >
                  Publish Result
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MOCK TEST MODAL */}
      {isMockTestModalOpen && canViewMockTests && canCreateAndEdit && (
        <MockTestEditModal
          mockTest={editingMockTest}
          courses={courses}
          studentGroups={studentGroups}
          onQuickCreateBatch={(defaultCourseSlug, onCreated) => {
            setQuickCreateBatchConfig({ defaultCourseSlug, onCreated });
            setEditingGroup(null);
            setIsGroupModalOpen(true);
          }}
          onClose={() => setIsMockTestModalOpen(false)}
          onSave={(data) => {
            if (editingMockTest) {
              updateMockTest(editingMockTest.id, data);
            } else {
              addMockTest({
                ...(data as any),
                published: true,
              });
            }
            setIsMockTestModalOpen(false);
          }}
        />
      )}

      {/* EXTEND UPLOAD TIME MODAL */}
      {extendTimeModalTest && canViewMockTests && canCreateAndEdit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => setExtendTimeModalTest(null)}
              className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-full cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 pb-2 border-b border-slate-100">
              <div className="p-2.5 bg-amber-50 text-amber-700 rounded-2xl">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-[#12315A]">
                  Extend Student Answer Sheet Upload Window
                </h3>
                <p className="text-[11px] text-slate-500">
                  {extendTimeModalTest.title} ({extendTimeModalTest.subject})
                </p>
              </div>
            </div>

            <div className="p-3.5 bg-amber-50/70 border border-amber-200/80 rounded-2xl space-y-2 text-xs text-amber-950">
              <p className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-600" />
                <span>Live Student Sync Notice</span>
              </p>
              <p className="text-[11px] leading-relaxed">
                Extending time will update the live countdown on student exam screens immediately. Students will receive an extra grace allowance to finish scanning and uploading their handwritten answer sheets.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1.5">
                  Extra Grace Minutes to Add *
                </label>
                <div className="flex items-center gap-2 mb-2">
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={extendMinutesInput}
                    onChange={(e) => setExtendMinutesInput(Math.max(1, Number(e.target.value)))}
                    className="w-28 px-3 py-2 rounded-xl border border-slate-200 font-mono font-bold text-sm"
                  />
                  <span className="text-slate-600 font-semibold text-xs">Minutes</span>
                </div>
                {/* Quick Presets */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  {[5, 10, 15, 20, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setExtendMinutesInput(mins)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
                        extendMinutesInput === mins
                          ? 'bg-amber-400 text-slate-950 border-amber-500 shadow-2xs'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      +{mins} Mins
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Extension Reason / Public Announcement Note
                </label>
                <input
                  type="text"
                  value={extendReasonInput}
                  onChange={(e) => setExtendReasonInput(e.target.value)}
                  placeholder="e.g. Granted upload grace for network slowdown / scanner delays"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setExtendTimeModalTest(null)}
                className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  extendMockExamTimer(extendTimeModalTest.id, extendMinutesInput, extendReasonInput);
                  setMockTimerToast(`+${extendMinutesInput} minutes upload grace granted to all candidates for "${extendTimeModalTest.title}"!`);
                  setExtendTimeModalTest(null);
                  setTimeout(() => setMockTimerToast(null), 5000);
                }}
                className="px-5 py-2 rounded-xl font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 shadow cursor-pointer flex items-center gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Apply Time Extension</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT MOCK EXAM SHIFT MODAL */}
      {isShiftModalOpen && canEditShifts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-5 text-xs sm:text-sm">
            <button
              onClick={() => setIsShiftModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
              <div className="p-2 rounded-xl bg-amber-50 text-amber-700">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-[#12315A]">
                  {editingShift ? 'Edit Mock Exam Shift & Timing' : 'Add New Authorized Exam Shift'}
                </h3>
                <p className="text-xs text-slate-400">
                  Configure fixed examination hours that candidates choose upon registration.
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveShift} className="space-y-4">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Shift Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Morning Exam Shift, Evening Shift, Saturday Special"
                  value={shiftNameInput}
                  onChange={(e) => setShiftNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Exact Time Slot *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. 06:30 AM – 09:30 AM"
                    value={shiftTimeSlotInput}
                    onChange={(e) => setShiftTimeSlotInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <p className="text-[10px] text-slate-400 mt-0.5">Fixed exam commencement to conclusion</p>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Reporting Time (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 06:15 AM (15 mins prior)"
                    value={shiftReportingTimeInput}
                    onChange={(e) => setShiftReportingTimeInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Scheduled Days
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Sunday – Friday or Every Saturday"
                    value={shiftDaysInput}
                    onChange={(e) => setShiftDaysInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">
                    Exam Delivery Mode
                  </label>
                  <select
                    value={shiftModeInput}
                    onChange={(e) => setShiftModeInput(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                  >
                    <option value="Online & Campus Exam Hall">Online & Campus Exam Hall</option>
                    <option value="Online (PDF Scanned Upload)">Online (PDF Scanned Upload)</option>
                    <option value="Physical Campus Exam Hall Only">Physical Campus Exam Hall Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  Administrative Instructions / Notes
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Strict attendance required 15 minutes before model question paper rollout."
                  value={shiftNotesInput}
                  onChange={(e) => setShiftNotesInput(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="shiftActiveCheck"
                  checked={shiftIsActiveInput}
                  onChange={(e) => setShiftIsActiveInput(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="shiftActiveCheck" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Active & Available for Candidate Selection on Website
                </label>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsShiftModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer"
                >
                  {editingShift ? 'Save Changes' : 'Authorize & Add Shift'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ALWAYS-VISIBLE BOTTOM BOX: ADMIN TEAM & MULTIPLE ADMINISTRATORS */}
      {activeTab !== 'admins' && canManageAdmins && (
        <div
          id="admin-team-bottom-box"
          className="bg-white p-6 sm:p-7 rounded-3xl border-2 border-[#12315A]/20 shadow-md space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-[#12315A] text-amber-400 shrink-0 shadow-xs">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#12315A]">
                  Admin Team &amp; Multiple Administrators ({adminAccounts.length + 1})
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Add, edit, or remove co-administrators and choose exactly which sections, edit actions, deletions, or exports each admin can access.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                onClick={openAddAdminModalDirect}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-950 bg-amber-400 hover:bg-amber-300 shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>+ Add New Admin</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('admins')}
                className="px-4 py-2.5 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow-sm cursor-pointer"
              >
                Manage All Admins
              </button>
            </div>
          </div>

          {adminTeamToast && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs font-semibold flex items-center justify-between">
              <span>{adminTeamToast}</span>
              <button type="button" onClick={() => setAdminTeamToast(null)} className="cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
            {/* Primary Super Admin Summary */}
            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-slate-900">Primary Super Admin</span>
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">
                  Root
                </span>
              </div>
              <p className="text-slate-600">
                Username: <code className="font-mono font-bold">admin</code>
              </p>
              <p className="text-[11px] text-emerald-700 font-semibold">Always Active • Full Access</p>
            </div>

            {/* Co-Admin Summary Cards */}
            {adminAccounts.map((acc) => {
              const isSelf = currentUser.id === acc.id;
              const permSummary = summarizeAccountPermissions(acc);
              return (
                <div
                  key={acc.id}
                  className="p-4 rounded-2xl bg-white border border-slate-200 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 truncate">{acc.name}</span>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        acc.active ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {acc.active ? 'Active' : 'Suspended'}
                    </span>
                  </div>
                  <p className="text-slate-600 truncate">
                    Username: <code className="font-mono font-bold">{acc.username}</code> • {acc.email}
                  </p>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                        permSummary.isFullAccess
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-blue-50 text-blue-800 border border-blue-200'
                      }`}
                    >
                      {permSummary.isFullAccess
                        ? 'Full Access'
                        : `${permSummary.enabled}/${permSummary.total} Permissions`}
                    </span>
                  </div>
                  <div className="flex items-center justify-end gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingAdmin(acc);
                        setAdminFormName(acc.name);
                        setAdminFormUsername(acc.username);
                        setAdminFormEmail(acc.email);
                        setAdminFormPhone(acc.phone || '');
                        setAdminFormDesignation(acc.designation || 'Co-Administrator');
                        setAdminFormPassword('');
                        setAdminFormActive(acc.active);
                        setAdminFormPermissions(resolveAdminAccountPermissions(acc));
                        setShowAdminModalPassword(false);
                        setAdminFormError(null);
                        setIsAdminModalOpen(true);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 hover:bg-blue-100 font-bold cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={isSelf}
                      onClick={() => {
                        setConfirmAction({
                          title: 'Delete Administrator Account',
                          message: `Permanently delete admin access for ${acc.name} (${acc.username})?`,
                          confirmLabel: 'Delete Admin',
                          onConfirm: async () => {
                            const res = await deleteAdminAccount(acc.id);
                            if (res.success) {
                              setAdminTeamToast(`Admin account "${acc.name}" deleted.`);
                              setTimeout(() => setAdminTeamToast(null), 3500);
                            }
                          },
                        });
                      }}
                      className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 hover:bg-rose-100 font-bold cursor-pointer disabled:opacity-40"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ADD / EDIT ADMIN ACCOUNT MODAL */}
      {isAdminModalOpen && canManageAdmins && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsAdminModalOpen(false);
          }}
        >
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-5 text-xs sm:text-sm">
            <button
              type="button"
              onClick={() => setIsAdminModalOpen(false)}
              className="absolute top-5 right-5 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
              <div className="p-2 rounded-xl bg-blue-50 text-[#12315A]">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-base text-[#12315A]">
                  {editingAdmin ? 'Edit Administrator & Permissions' : 'Add New Co-Administrator'}
                </h3>
                <p className="text-xs text-slate-400">
                  Choose which dashboard sections, edit actions, deletions, or exports this administrator can access.
                </p>
              </div>
            </div>

            {adminFormError && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                <span>{adminFormError}</span>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setAdminFormError(null);
                setIsSavingAdmin(true);
                try {
                  if (editingAdmin) {
                    const res = await updateAdminAccount(editingAdmin.id, {
                      name: adminFormName,
                      username: adminFormUsername,
                      email: adminFormEmail,
                      phone: adminFormPhone,
                      designation: adminFormDesignation,
                      active: adminFormActive,
                      newPassword: adminFormPassword || undefined,
                      permissions: adminFormPermissions,
                    });
                    if (!res.success) {
                      setAdminFormError(res.error || 'Could not update administrator.');
                      return;
                    }
                    setAdminTeamToast(`Updated admin account & permissions for ${adminFormName.trim()}.`);
                  } else {
                    const res = await addAdminAccount({
                      name: adminFormName,
                      username: adminFormUsername,
                      email: adminFormEmail,
                      phone: adminFormPhone,
                      designation: adminFormDesignation,
                      password: adminFormPassword,
                      active: adminFormActive,
                      permissions: adminFormPermissions,
                    });
                    if (!res.success) {
                      setAdminFormError(res.error || 'Could not create administrator.');
                      return;
                    }
                    const { enabled } = countEnabledPermissions(adminFormPermissions);
                    setAdminTeamToast(
                      `Created co-admin "${adminFormName.trim()}" (${enabled} permissions enabled).`
                    );
                  }
                  setIsAdminModalOpen(false);
                  setTimeout(() => setAdminTeamToast(null), 5000);
                } finally {
                  setIsSavingAdmin(false);
                }
              }}
              className="space-y-4"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Adhikari"
                    value={adminFormName}
                    onChange={(e) => setAdminFormName(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Designation / Title</label>
                  <input
                    type="text"
                    placeholder="e.g. Academic Coordinator"
                    value={adminFormDesignation}
                    onChange={(e) => setAdminFormDesignation(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Login Username *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. ramesh.admin"
                    value={adminFormUsername}
                    onChange={(e) => setAdminFormUsername(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-mono focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">Mobile Number (Optional)</label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="e.g. 98XXXXXXXX"
                      value={adminFormPhone}
                      onChange={(e) => setAdminFormPhone(e.target.value)}
                      className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Admin Email *</label>
                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    placeholder="name@shikshyalaya.edu.np"
                    value={adminFormEmail}
                    onChange={(e) => setAdminFormEmail(e.target.value)}
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {editingAdmin ? 'New Password (Leave blank to keep current password)' : 'Login Password *'}
                </label>
                <div className="relative">
                  <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type={showAdminModalPassword ? 'text' : 'password'}
                    required={!editingAdmin}
                    minLength={editingAdmin && !adminFormPassword ? undefined : 6}
                    placeholder={
                      editingAdmin ? 'Optional: enter new password (min 6 chars)' : 'Minimum 6 characters'
                    }
                    value={adminFormPassword}
                    onChange={(e) => setAdminFormPassword(e.target.value)}
                    className="w-full pl-8 pr-10 py-2 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowAdminModalPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    {showAdminModalPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="adminActiveCheck"
                  checked={adminFormActive}
                  disabled={Boolean(editingAdmin && currentUser.id === editingAdmin.id)}
                  onChange={(e) => setAdminFormActive(e.target.checked)}
                  className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 w-4 h-4 cursor-pointer"
                />
                <label htmlFor="adminActiveCheck" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Active Administrator (Can sign in with the permissions selected below)
                </label>
              </div>

              <AdminPermissionsEditor
                value={adminFormPermissions}
                onChange={setAdminFormPermissions}
              />

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAdminModalOpen(false)}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingAdmin}
                  className="px-5 py-2 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer disabled:opacity-60 flex items-center gap-1.5"
                >
                  <Check className="w-4 h-4 text-amber-400" />
                  <span>
                    {isSavingAdmin
                      ? 'Saving...'
                      : editingAdmin
                      ? 'Save Admin Changes'
                      : 'Create Admin Account'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-UI Confirmation Modal for Single & Delete All Admin Actions */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={(e) => {
            if (e.target === e.currentTarget) setConfirmAction(null);
          }}
        >
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2.5 rounded-2xl bg-rose-50 text-rose-600 shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base font-bold text-[#12315A]">{confirmAction.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{confirmAction.message}</p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const action = confirmAction.onConfirm;
                  setConfirmAction(null);
                  await action();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 cursor-pointer shadow-xs"
              >
                {confirmAction.confirmLabel || 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {floatingBatchToast && (
        <div className="fixed bottom-5 right-5 z-[70] bg-[#12315A] text-white px-4 py-3 rounded-2xl shadow-2xl border border-blue-400/30 flex items-center gap-2.5 text-xs font-bold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{floatingBatchToast}</span>
        </div>
      )}
    </div>
  );
};

// Course Modal Subcomponent
const CourseEditModal: React.FC<{
  course: Course | null;
  onClose: () => void;
  onSave: (data: Partial<Course>) => void;
}> = ({ course, onClose, onSave }) => {
  const [title, setTitle] = useState(course?.title || '');
  const [board, setBoard] = useState(course?.board || 'Tribhuvan University (TU)');
  const [category, setCategory] = useState(course?.category || 'bachelor');
  const [courseType] = useState<CourseType>('New Course');
  const [syllabusVersion, setSyllabusVersion] = useState(
    course?.syllabusVersion || 'Standard Regular Syllabus'
  );
  const [duration, setDuration] = useState(course?.duration || '');
  const [schedule, setSchedule] = useState(course?.schedule || '');
  const [shortDesc, setShortDesc] = useState(course?.shortDescription || '');
  const [feeInfo, setFeeInfo] = useState(course?.feeInfo || '');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
        <button onClick={onClose} className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700">
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-bold text-[#12315A]">
          {course ? 'Edit Course Details' : 'Create New Academic Course'}
        </h3>

        <div className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Course Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          {/* Syllabus Version */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Syllabus Version / Exam Scheme (Optional)
            </label>
            <input
              type="text"
              value={syllabusVersion}
              placeholder="e.g. Revised 4-Year BBS Annual Curriculum"
              onChange={(e) => setSyllabusVersion(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Board / University</label>
              <input
                type="text"
                value={board}
                onChange={(e) => setBoard(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Duration</label>
              <input
                type="text"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Schedule</label>
            <input
              type="text"
              value={schedule}
              onChange={(e) => setSchedule(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Short Description</label>
            <textarea
              rows={3}
              value={shortDesc}
              onChange={(e) => setShortDesc(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Fee & Batch Information</label>
            <input
              type="text"
              value={feeInfo}
              onChange={(e) => setFeeInfo(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100">
            Cancel
          </button>
          <button
            onClick={() =>
              onSave({
                title,
                board: board as any,
                category: category as any,
                courseType,
                syllabusVersion,
                duration,
                schedule,
                shortDescription: shortDesc,
                feeInfo,
              })
            }
            className="px-5 py-2 rounded-xl font-bold text-white bg-[#12315A]"
          >
            Save Course
          </button>
        </div>
      </div>
    </div>
  );
};

// Teacher Modal Subcomponent
const compressFacultyPhoto = (file: File): Promise<string> => {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = () => {
      const rawResult = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onload = () => {
        try {
          const maxDim = 600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(rawResult);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.85));
        } catch {
          resolve(rawResult);
        }
      };
      img.onerror = () => resolve(rawResult);
      img.src = rawResult;
    };
    reader.onerror = () => resolve('');
    reader.readAsDataURL(file);
  });
};

const TeacherEditModal: React.FC<{
  teacher: Teacher | null;
  onClose: () => void;
  onSave: (data: Partial<Teacher>) => void;
}> = ({ teacher, onClose, onSave }) => {
  const [name, setName] = useState(teacher?.name || '');
  const [designation, setDesignation] = useState(teacher?.designation || '');
  const [qualification, setQualification] = useState(teacher?.qualification || '');
  const [experience, setExperience] = useState(teacher?.experience || '');
  const [bio, setBio] = useState(teacher?.bio || '');
  const [avatarUrl, setAvatarUrl] = useState(
    teacher?.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
        <button onClick={onClose} className="absolute top-5 right-5 p-1 text-slate-400">
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-bold text-[#12315A]">
          {teacher ? 'Edit Faculty Member' : 'Add New Faculty Member'}
        </h3>

        <div className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Full Name</label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Designation</label>
            <input
              type="text"
              value={designation}
              onChange={(e) => setDesignation(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Qualification</label>
            <input
              type="text"
              value={qualification}
              onChange={(e) => setQualification(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Experience</label>
            <input
              type="text"
              value={experience}
              onChange={(e) => setExperience(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          {/* Photo upload from computer hard drive */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-2.5">
            <label className="block font-bold text-slate-800 text-xs">
              Faculty Profile Picture
            </label>
            <div className="flex items-center gap-4">
              <img
                src={avatarUrl}
                alt={name || 'Faculty'}
                className="w-16 h-16 rounded-2xl object-cover border-2 border-white shadow-md bg-white shrink-0"
                onError={(e) => {
                  (e.target as HTMLImageElement).src =
                    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80';
                }}
              />
              <div className="space-y-1.5 flex-1 min-w-0">
                <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-[#12315A] hover:bg-blue-900 cursor-pointer shadow-xs transition-colors">
                  <Upload className="w-3.5 h-3.5 text-amber-400" />
                  <span>Choose Photo from Hard Drive</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const dataUrl = await compressFacultyPhoto(file);
                        if (dataUrl) {
                          setAvatarUrl(dataUrl);
                        }
                      }
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-500">
                  Select a JPG, PNG, or WebP picture directly from your computer files.
                </p>
              </div>
            </div>

            <div className="pt-1.5">
              <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                Or Photo Image URL / Web Link
              </label>
              <input
                type="text"
                placeholder="https://..."
                value={avatarUrl}
                onChange={(e) => setAvatarUrl(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-mono bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Biography</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100">
            Cancel
          </button>
          <button
            onClick={() =>
              onSave({
                name,
                designation,
                qualification,
                experience,
                bio,
                avatarUrl,
                specialization:
                  teacher?.specialization && teacher.specialization.length > 0
                    ? teacher.specialization
                    : ['Academic Subject Expert'],
                assignedCourseSlugs:
                  teacher?.assignedCourseSlugs && teacher.assignedCourseSlugs.length > 0
                    ? teacher.assignedCourseSlugs
                    : ['mbs-tu'],
                published: teacher?.published ?? true,
              })
            }
            className="px-5 py-2 rounded-xl font-bold text-white bg-[#12315A]"
          >
            Save Faculty
          </button>
        </div>
      </div>
    </div>
  );
};

// Notice Modal Subcomponent
const NoticeEditModal: React.FC<{
  notice: Notice | null;
  studentGroups: StudentGroup[];
  onQuickCreateBatch?: (defaultCourseSlug: string, onCreated: (batch: StudentGroup) => void) => void;
  onClose: () => void;
  onSave: (data: Partial<Notice>) => void;
}> = ({ notice, studentGroups, onQuickCreateBatch, onClose, onSave }) => {
  const [title, setTitle] = useState(notice?.title || '');
  const [category, setCategory] = useState(notice?.category || 'Admission');
  const [content, setContent] = useState(notice?.content || '');
  const [important, setImportant] = useState(notice?.important || false);
  const [targetBatchId, setTargetBatchId] = useState(notice?.targetBatchId || 'ALL');

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 relative max-h-[90vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
        <button onClick={onClose} className="absolute top-5 right-5 p-1 text-slate-400">
          <X className="w-5 h-5" />
        </button>

        <h3 className="text-lg font-bold text-[#12315A]">
          {notice ? 'Edit Notice' : 'Publish New Notice'}
        </h3>

        <div className="space-y-3">
          <div>
            <label className="block font-bold text-slate-700 mb-1">Notice Headline</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as any)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
            >
              <option value="Admission">Admission</option>
              <option value="New Courses">New Courses</option>
              <option value="Class Schedules">Class Schedules</option>
              <option value="Exam Prep">Exam Prep</option>
              <option value="Holidays">Holidays</option>
              <option value="Academic Events">Academic Events</option>
              <option value="General">General</option>
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="block font-bold text-slate-700">Target Batch (Optional)</label>
              {onQuickCreateBatch && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickCreateBatch('', (created) => {
                      setTargetBatchId(created.id);
                    })
                  }
                  className="text-[11px] font-bold text-indigo-700 hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Batch</span>
                </button>
              )}
            </div>
            <select
              value={targetBatchId}
              onChange={(e) => setTargetBatchId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs"
            >
              <option value="ALL">All Students & Public Notice Board</option>
              {studentGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name || g.title} ({g.courseName} • {g.shift})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Notice Full Content</label>
            <textarea
              rows={4}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={important}
              onChange={(e) => setImportant(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded"
            />
            <span className="font-semibold text-slate-700">Mark as High Priority / Urgent Notice</span>
          </label>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
          <button onClick={onClose} className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-slate-100">
            Cancel
          </button>
          <button
            onClick={() => {
              const matchedBatch =
                targetBatchId && targetBatchId !== 'ALL'
                  ? studentGroups.find((g) => g.id === targetBatchId)
                  : undefined;
              onSave({
                title,
                category: category as any,
                content,
                important,
                targetBatchId: matchedBatch ? matchedBatch.id : 'ALL',
                targetBatchName: matchedBatch ? matchedBatch.name || matchedBatch.title : undefined,
                publishDate: new Date().toISOString().slice(0, 10),
                published: true,
              });
            }}
            className="px-5 py-2 rounded-xl font-bold text-white bg-[#12315A]"
          >
            Publish Notice
          </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// COURSE DROPDOWN & FILE UPLOAD HELPERS
// ==========================================
export const getAvailableSemestersForCourse = (course?: Course): string[] => {
  if (!course) return [];
  const set = new Set<string>();

  course.subjectsOffered?.forEach((s) => {
    if (s.semesterOrYear && s.semesterOrYear.trim()) {
      set.add(s.semesterOrYear.trim());
    }
  });

  const slug = course.slug.toLowerCase();
  if (slug.startsWith('bbs')) {
    ['1st Year', '2nd Year', '3rd Year', '4th Year'].forEach((t) => set.add(t));
  } else if (slug.startsWith('mbs')) {
    ['1st Semester', '2nd Semester', '3rd Semester', '4th Semester'].forEach((t) => set.add(t));
  } else if (slug.startsWith('bba') || slug.startsWith('bbm')) {
    [
      '1st Semester', '2nd Semester', '3rd Semester', '4th Semester',
      '5th Semester', '6th Semester', '7th Semester', '8th Semester'
    ].forEach((t) => set.add(t));
  } else if (slug.startsWith('plus-two')) {
    ['Grade 11', 'Grade 12'].forEach((t) => set.add(t));
  } else if (slug.startsWith('loksewa') || slug.includes('tsc')) {
    [
      '1st Paper (Objective - 100 Marks)',
      '2nd Paper (Subjective - 100 Marks)',
      '3rd Paper',
      '4th Paper'
    ].forEach((t) => set.add(t));
  }

  return Array.from(set);
};

export const getAvailableSubjectsForCourse = (course?: Course, semesterOrYear?: string): string[] => {
  if (!course || !course.subjectsOffered) return [];
  if (!semesterOrYear || semesterOrYear === 'ALL') {
    return Array.from(new Set(course.subjectsOffered.map((s) => s.name.trim()))).filter(Boolean);
  }

  const sNorm = semesterOrYear.toLowerCase().trim();
  const matched = course.subjectsOffered
    .filter((s) => {
      if (!s.semesterOrYear) return true;
      const termNorm = s.semesterOrYear.toLowerCase().trim();
      return termNorm === sNorm || termNorm.includes(sNorm) || sNorm.includes(termNorm);
    })
    .map((s) => s.name.trim());

  if (matched.length > 0) {
    return Array.from(new Set(matched));
  }
  return Array.from(new Set(course.subjectsOffered.map((s) => s.name.trim()))).filter(Boolean);
};

// ==========================================
// FILE UPLOAD COMPONENT FOR PDF, WORD & IMAGE
// ==========================================
interface UniversalFileUploaderProps {
  label: string;
  acceptTypesLabel?: string;
  currentUrl?: string;
  currentFileName?: string;
  currentFileSize?: string;
  allowVideo?: boolean;
  forceVideo?: boolean;
  enableCloudUpload?: boolean;
  uploadScopeId?: string;
  onCloudStateChange?: (state: 'idle' | 'uploading' | 'synced' | 'local-only') => void;
  onFileSelect: (fileData: {
    dataUrl: string;
    fileName: string;
    fileSize: string;
    fileType: 'pdf' | 'word' | 'image' | 'video' | 'other';
  }) => void;
  onClear: () => void;
  onManualUrlChange?: (url: string) => void;
}

export interface UniversalFileUploaderHandle {
  syncToCloud: () => Promise<string | null>;
}

const UniversalFileUploader = React.forwardRef<
  UniversalFileUploaderHandle,
  UniversalFileUploaderProps
>(
  (
    {
      label,
      acceptTypesLabel,
      currentUrl,
      currentFileName,
      currentFileSize,
      allowVideo = false,
      forceVideo = false,
      enableCloudUpload = false,
      uploadScopeId,
      onCloudStateChange,
      onFileSelect,
      onClear,
      onManualUrlChange,
    },
    ref
  ) => {
  const effectiveAcceptLabel =
    acceptTypesLabel ||
    (forceVideo
      ? 'Supports MP4 (.mp4), WebM (.webm), MOV (.mov), MKV (.mkv), AVI (.avi) — View-Only for Students'
      : allowVideo
      ? 'Video (.mp4, .webm, .mov, .mkv), PDF (.pdf), Word (.doc, .docx), or Image (.jpg, .png)'
      : 'PDF (.pdf), Word Document (.doc, .docx), or Image (.jpg, .png, .webp)');
  const [isDragOver, setIsDragOver] = useState(false);
  const [showManualUrl, setShowManualUrl] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [videoPreviewError, setVideoPreviewError] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ percent: number; text: string }>({
    percent: 0,
    text: 'Uploading to Cloud Storage...',
  });
  const [cloudStatus, setCloudStatus] = useState<
    | { state: 'idle' }
    | { state: 'uploading' }
    | { state: 'synced'; bucket?: string }
    | { state: 'local-only'; reason?: StorageUploadResult['reason']; message: string }
  >({ state: 'idle' });
  const [copiedStorageSql, setCopiedStorageSql] = useState(false);
  const [lastSelectedBlobMeta, setLastSelectedBlobMeta] = useState<{
    blob: Blob;
    fileName: string;
    fileSize: string;
    fileType: 'pdf' | 'word' | 'image' | 'video' | 'other';
  } | null>(null);
  const [manualUrlInput, setManualUrlInput] = useState(
    currentUrl &&
      !currentUrl.startsWith('data:') &&
      !currentUrl.startsWith('blob:') &&
      !currentUrl.startsWith(CHUNKED_PREFIX) &&
      !currentUrl.startsWith(DBCHUNKS_PREFIX) &&
      currentUrl !== IDB_MARKER
      ? currentUrl
      : ''
  );
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const uploadGenRef = useRef<number>(0);

  useEffect(() => {
    onCloudStateChange?.(cloudStatus.state);
  }, [cloudStatus.state, onCloudStateChange]);

  useEffect(() => {
    if (!currentUrl) {
      setManualUrlInput('');
      setVideoPreviewError(false);
      setCloudStatus({ state: 'idle' });
    } else if (
      currentUrl.startsWith(CHUNKED_PREFIX) ||
      currentUrl.startsWith(DBCHUNKS_PREFIX)
    ) {
      setManualUrlInput('');
      setCloudStatus((prev) => (prev.state === 'uploading' ? prev : { state: 'synced' }));
    } else if (
      !currentUrl.startsWith('data:') &&
      !currentUrl.startsWith('blob:') &&
      currentUrl !== IDB_MARKER
    ) {
      setManualUrlInput(currentUrl);
      if (currentUrl.startsWith('http://') || currentUrl.startsWith('https://')) {
        setCloudStatus((prev) => (prev.state === 'uploading' ? prev : { state: 'synced' }));
      }
    }
  }, [currentUrl]);

  const isVideo =
    forceVideo ||
    (currentFileName && isVideoFileName(currentFileName)) ||
    (currentUrl && isExternalVideoUrl(currentUrl));

  const isImage =
    !isVideo &&
    ((currentFileName && /\.(png|jpe?g|webp|gif|svg)$/i.test(currentFileName)) ||
      (currentUrl && currentUrl.startsWith('data:image/')));

  const isWord =
    !isVideo &&
    ((currentFileName && /\.(docx?|rtf)$/i.test(currentFileName)) ||
      (currentUrl && currentUrl.includes('wordprocessingml')));

  const isPdf =
    !isVideo &&
    !isImage &&
    !isWord &&
    ((currentFileName && /\.pdf$/i.test(currentFileName)) ||
      (currentUrl && currentUrl.startsWith('data:application/pdf')));

  const isChunkedManifest = Boolean(
    currentUrl && (currentUrl.startsWith(CHUNKED_PREFIX) || currentUrl.startsWith(DBCHUNKS_PREFIX))
  );
  const videoEmbedInfo = isVideo && currentUrl && !isChunkedManifest ? getVideoEmbedUrl(currentUrl) : null;

  // Always feed <video> a seekable blob: URL (converting any legacy data:video/ URL cleanly)
  const previewVideoObj = useMemo(() => {
    if (!isVideo || !currentUrl || currentUrl === IDB_MARKER || videoEmbedInfo || isChunkedManifest) {
      return null;
    }
    if (currentUrl.startsWith('data:')) {
      return dataUrlToBlobUrl(currentUrl, currentFileName);
    }
    return { url: currentUrl, revoke: false };
  }, [isVideo, currentUrl, currentFileName, videoEmbedInfo, isChunkedManifest]);

  useEffect(() => {
    setVideoPreviewError(false);
    return () => {
      if (previewVideoObj?.revoke) {
        URL.revokeObjectURL(previewVideoObj.url);
      }
    };
  }, [previewVideoObj]);

  const attemptCloudUpload = async (
    blob: Blob | string,
    fileName: string,
    fileSize: string,
    fileType: 'pdf' | 'word' | 'image' | 'video' | 'other'
  ): Promise<string | null> => {
    if (!enableCloudUpload) return null;
    const gen = ++uploadGenRef.current;
    setUploadProgress({ percent: 5, text: 'Connecting to Cloud Storage...' });
    setCloudStatus({ state: 'uploading' });
    const scope = uploadScopeId || `mat-${Date.now()}`;
    const res = await uploadMaterialFileToSupabaseStorage(
      scope,
      blob,
      fileName,
      typeof blob === 'string' ? undefined : blob.type,
      (percent, text) => {
        if (uploadGenRef.current === gen) {
          setUploadProgress({ percent, text });
        }
      }
    );
    if (uploadGenRef.current !== gen) return null;

    if (res.success && res.publicUrl) {
      setCloudStatus({ state: 'synced', bucket: res.bucket });
      onFileSelect({
        dataUrl: res.publicUrl,
        fileName,
        fileSize,
        fileType,
      });
      return res.publicUrl;
    }

    let friendlyMsg = `Saved in this browser only (${res.error || 'Cloud upload unavailable'}).`;
    if (res.reason === 'file_too_large') {
      friendlyMsg = `Saved in this browser only — Supabase rejected a file chunk (${res.error || fileSize}). Run the Cloud Bucket SQL or paste a Google Drive / Unlisted YouTube link so all students can watch.`;
    } else if (res.reason === 'bucket_missing' || res.reason === 'policy_denied') {
      friendlyMsg = `Cloud Storage bucket "study-materials" needs 1-time SQL setup (${res.error || res.reason}), so this file is saved in your browser only until you run the Storage SQL or paste a Google Drive / YouTube link.`;
    }
    setCloudStatus({
      state: 'local-only',
      reason: res.reason,
      message: friendlyMsg,
    });
    return null;
  };

  useImperativeHandle(ref, () => ({
    syncToCloud: async () => {
      if (!currentUrl || isCloudPlayableUrl(currentUrl) || currentUrl === IDB_MARKER) {
        return currentUrl || null;
      }
      const fType: 'pdf' | 'word' | 'image' | 'video' | 'other' = isVideo
        ? 'video'
        : isWord
        ? 'word'
        : isImage
        ? 'image'
        : isPdf
        ? 'pdf'
        : 'other';
      const fallbackName =
        currentFileName || (isVideo ? 'Lecture_Video.mp4' : 'Study_Resource.pdf');
      const fallbackSize = currentFileSize || (isVideo ? 'Video Lecture' : 'Document');

      if (lastSelectedBlobMeta) {
        return attemptCloudUpload(
          lastSelectedBlobMeta.blob,
          lastSelectedBlobMeta.fileName,
          lastSelectedBlobMeta.fileSize,
          lastSelectedBlobMeta.fileType
        );
      }
      if (currentUrl.startsWith('blob:')) {
        const b = getTransientBlob(currentUrl);
        if (b) {
          return attemptCloudUpload(b, fallbackName, fallbackSize, fType);
        }
      }
      if (currentUrl.startsWith('data:')) {
        return attemptCloudUpload(currentUrl, fallbackName, fallbackSize, fType);
      }
      return null;
    },
  }));

  const handleProcessFile = (file: File, forcedType?: 'video' | 'document') => {
    setUploadError(null);
    setVideoPreviewError(false);

    if (file.size === 0) {
      setUploadError('The selected file appears to be empty (0 bytes). Please select a valid file.');
      return;
    }

    const formattedSize =
      file.size > 1024 * 1024
        ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
        : `${Math.max(1, Math.round(file.size / 1024))} KB`;

    let fileType: 'pdf' | 'word' | 'image' | 'video' | 'other' = 'other';
    const nameLower = file.name.toLowerCase();
    if (
      forcedType === 'video' ||
      file.type.toLowerCase().startsWith('video/') ||
      isVideoFileName(nameLower)
    ) {
      fileType = 'video';
    } else if (file.type === 'application/pdf' || nameLower.endsWith('.pdf')) {
      fileType = 'pdf';
    } else if (
      file.type.includes('word') ||
      nameLower.endsWith('.docx') ||
      nameLower.endsWith('.doc')
    ) {
      fileType = 'word';
    } else if (file.type.startsWith('image/') || /\.(png|jpe?g|webp|gif)$/i.test(nameLower)) {
      fileType = 'image';
    }

    let uploadBlob: Blob = file;
    if (fileType === 'video' && !file.type.toLowerCase().startsWith('video/')) {
      uploadBlob = new Blob([file], { type: inferVideoMimeFromName(file.name, file.type) });
    }
    setLastSelectedBlobMeta({ blob: uploadBlob, fileName: file.name, fileSize: formattedSize, fileType });

    // Store ALL uploaded video files (any size) & large files (>12 MB) directly as IndexedDB-backed Blob URLs.
    // Simultaneously attempt Supabase Storage cloud upload when enabled so all student devices can stream.
    if (fileType === 'video' || file.size > 12 * 1024 * 1024) {
      try {
        const blobUrl = createTransientBlobUrl(uploadBlob, fileType === 'video');
        setShowManualUrl(false);
        onFileSelect({
          dataUrl: blobUrl,
          fileName: file.name,
          fileSize: formattedSize,
          fileType,
        });
        if (enableCloudUpload) {
          void attemptCloudUpload(uploadBlob, file.name, formattedSize, fileType);
        }
      } catch (err: any) {
        setUploadError(err?.message || 'Unable to process the selected video file in this browser.');
      }
      return;
    }

    setIsProcessingFile(true);
    const reader = new FileReader();
    reader.onload = (e) => {
      setIsProcessingFile(false);
      const result = e.target?.result as string;
      if (!result) {
        setUploadError('Could not read the selected file. Please try again.');
        return;
      }
      setShowManualUrl(false);
      onFileSelect({
        dataUrl: result,
        fileName: file.name,
        fileSize: formattedSize,
        fileType,
      });
      if (enableCloudUpload) {
        void attemptCloudUpload(uploadBlob, file.name, formattedSize, fileType);
      }
    };
    reader.onerror = () => {
      setIsProcessingFile(false);
      setUploadError('Failed to read the file. Make sure the file is accessible and not locked.');
    };
    reader.readAsDataURL(file);
  };

  const handleClearUpload = () => {
    uploadGenRef.current += 1;
    setUploadError(null);
    setVideoPreviewError(false);
    setManualUrlInput('');
    setLastSelectedBlobMeta(null);
    onClear();
  };

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <label className="block font-bold text-slate-700 text-xs flex items-center gap-1.5">
          {forceVideo ? (
            <Video className="w-4 h-4 text-rose-600" />
          ) : (
            <Upload className="w-4 h-4 text-blue-600" />
          )}
          <span>{label} *</span>
        </label>
        <button
          type="button"
          onClick={() => {
            setUploadError(null);
            setShowManualUrl(!showManualUrl);
          }}
          className="text-[11px] font-semibold text-blue-700 hover:underline cursor-pointer"
        >
          {showManualUrl ? 'Switch to File Upload' : 'Or enter external link / URL'}
        </button>
      </div>

      {uploadError && (
        <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{uploadError}</span>
        </div>
      )}

      {isProcessingFile ? (
        <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col items-center justify-center gap-2 text-xs text-slate-600">
          <RefreshCw className="w-5 h-5 text-blue-600 animate-spin" />
          <span className="font-semibold">Preparing uploaded file...</span>
        </div>
      ) : showManualUrl ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-2">
            <input
              type="url"
              placeholder={
                forceVideo || allowVideo
                  ? 'https://youtube.com/watch?v=... or Google Drive / Vimeo / direct .mp4 URL'
                  : 'https://example.com/question-paper.pdf or Google Drive link'
              }
              value={manualUrlInput}
              onChange={(e) => {
                const nextVal = e.target.value;
                setManualUrlInput(nextVal);
                setUploadError(null);
                if (onManualUrlChange) onManualUrlChange(nextVal.trim());
              }}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 text-xs font-mono bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            {manualUrlInput && (
              <button
                type="button"
                onClick={handleClearUpload}
                className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 border border-slate-200 cursor-pointer shrink-0"
                title="Clear URL"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-500">
            {forceVideo || allowVideo
              ? 'Recommended for all student phones/devices: Paste an Unlisted YouTube, Vimeo, Google Drive, Loom, or direct .mp4 link.'
              : 'Paste a public Google Drive, Dropbox, or web URL if the file is already hosted online.'}
          </p>
          {manualUrlInput.trim() && isVideo && (
            <div className="rounded-xl overflow-hidden bg-black border border-slate-800" onContextMenu={(e) => e.preventDefault()}>
              {videoEmbedInfo ? (
                <iframe
                  src={videoEmbedInfo.embedUrl}
                  title={currentFileName || 'Video Preview'}
                  className="w-full aspect-video"
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                />
              ) : /^https?:\/\//i.test(manualUrlInput.trim()) ? (
                <video
                  key={manualUrlInput.trim()}
                  src={manualUrlInput.trim()}
                  controls
                  playsInline
                  controlsList="nodownload"
                  disablePictureInPicture
                  onContextMenu={(e) => e.preventDefault()}
                  className="w-full max-h-48 bg-black outline-none"
                />
              ) : null}
            </div>
          )}
        </div>
      ) : currentUrl || currentFileName ? (
        <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {isImage ? (
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-slate-100 border border-slate-200 shrink-0 flex items-center justify-center">
                  {currentUrl && currentUrl !== IDB_MARKER ? (
                    <img
                      src={currentUrl}
                      alt={currentFileName || 'Uploaded image'}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <ImageIcon className="w-5 h-5 text-purple-600" />
                  )}
                </div>
              ) : isVideo ? (
                <div className="w-12 h-12 rounded-xl overflow-hidden bg-rose-600 text-white flex items-center justify-center shrink-0 border border-rose-700">
                  <Video className="w-5 h-5" />
                </div>
              ) : isWord ? (
                <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0 font-bold text-xs border border-blue-200">
                  DOCX
                </div>
              ) : isPdf ? (
                <div className="w-12 h-12 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0 font-bold text-xs border border-rose-200">
                  PDF
                </div>
              ) : (
                <div className="w-12 h-12 rounded-xl bg-slate-200 text-slate-700 flex items-center justify-center shrink-0 font-bold text-xs border border-slate-300">
                  FILE
                </div>
              )}

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                      isImage
                        ? 'bg-purple-100 text-purple-800'
                        : isVideo
                        ? 'bg-rose-100 text-rose-900'
                        : isWord
                        ? 'bg-blue-100 text-blue-800'
                        : isPdf
                        ? 'bg-rose-100 text-rose-800'
                        : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    {isImage
                      ? 'Image'
                      : isVideo
                      ? 'Video File (View-Only)'
                      : isWord
                      ? 'Word Document'
                      : isPdf
                      ? 'PDF Document'
                      : 'Attached File'}
                  </span>
                  <span className="text-[11px] text-emerald-700 font-bold flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    Ready
                  </span>
                </div>
                <p className="font-bold text-slate-900 text-xs truncate max-w-xs sm:max-w-md mt-0.5">
                  {currentFileName || (isVideo ? 'Uploaded_Video.mp4' : 'Uploaded_Document')}
                </p>
                {currentFileSize && (
                  <p className="text-[11px] text-slate-400 font-mono">{currentFileSize}</p>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => (isVideo && videoInputRef.current ? videoInputRef.current.click() : fileInputRef.current?.click())}
                className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 cursor-pointer"
              >
                {isVideo ? 'Replace Video' : 'Replace'}
              </button>
              <button
                type="button"
                onClick={handleClearUpload}
                className="p-1.5 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                title="Remove file"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          {isVideo && isChunkedManifest && (
            <div className="p-3 rounded-xl bg-slate-900 text-white border border-slate-700 flex items-center gap-3 text-xs">
              <div className="w-9 h-9 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                <Video className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="font-bold text-emerald-300">Cloud Multi-Part Video Ready</p>
                <p className="text-[11px] text-slate-300 truncate">
                  {currentFileName || 'Recorded_Lecture.mp4'} • Streams in view-only player for all student devices.
                </p>
              </div>
            </div>
          )}

          {isVideo && (videoEmbedInfo || previewVideoObj) && (
            <div className="space-y-2">
              {videoEmbedInfo ? (
                <div
                  className="rounded-xl overflow-hidden bg-black border border-slate-800"
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <iframe
                    src={videoEmbedInfo.embedUrl}
                    title={currentFileName || 'Video Preview'}
                    className="w-full aspect-video"
                    allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                    allowFullScreen
                  />
                </div>
              ) : videoPreviewError ? (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Video file is attached & ready to save.</strong> Your current browser cannot natively decode this codec for inline preview — <strong>MP4 (H.264)</strong> or <strong>WebM</strong> plays best across all student browsers.
                  </span>
                </div>
              ) : previewVideoObj ? (
                <div
                  className="rounded-xl overflow-hidden bg-black border border-slate-800"
                  onContextMenu={(e) => e.preventDefault()}
                >
                  <video
                    key={previewVideoObj.url}
                    src={previewVideoObj.url}
                    controls
                    playsInline
                    controlsList="nodownload"
                    disablePictureInPicture
                    onContextMenu={(e) => e.preventDefault()}
                    onError={() => setVideoPreviewError(true)}
                    className="w-full max-h-48 bg-black outline-none"
                  />
                </div>
              ) : null}
            </div>
          )}

          {enableCloudUpload &&
            cloudStatus.state === 'idle' &&
            currentUrl &&
            currentUrl !== IDB_MARKER &&
            !isCloudPlayableUrl(currentUrl) && (
              <div className="p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex flex-wrap items-center justify-between gap-2">
                <span>
                  <strong>Browser Storage Only:</strong> Not yet uploaded to Cloud Storage.
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const fType: 'pdf' | 'word' | 'image' | 'video' | 'other' = isVideo
                      ? 'video'
                      : isWord
                      ? 'word'
                      : isImage
                      ? 'image'
                      : isPdf
                      ? 'pdf'
                      : 'other';
                    const b = currentUrl.startsWith('blob:') ? getTransientBlob(currentUrl) : undefined;
                    const src: Blob | string | undefined = b || (currentUrl.startsWith('data:') ? currentUrl : undefined);
                    if (src) {
                      void attemptCloudUpload(
                        src,
                        currentFileName || (isVideo ? 'Lecture_Video.mp4' : 'Study_Resource.pdf'),
                        currentFileSize || (isVideo ? 'Video Lecture' : 'Document'),
                        fType
                      );
                    }
                  }}
                  className="px-2.5 py-1 rounded-lg bg-[#12315A] text-white font-bold hover:bg-blue-900 cursor-pointer"
                >
                  Sync to Cloud Now ↑
                </button>
              </div>
            )}

          {cloudStatus.state === 'uploading' && (
            <div className="p-3 rounded-xl bg-blue-50 border border-blue-200 text-[11px] text-blue-900 space-y-2 font-semibold">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <RefreshCw className="w-3.5 h-3.5 text-blue-600 animate-spin shrink-0" />
                  <span>{uploadProgress.text}</span>
                </div>
                <span className="font-mono text-blue-800">{uploadProgress.percent}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-blue-100 overflow-hidden">
                <div
                  className="h-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${Math.max(8, uploadProgress.percent)}%` }}
                />
              </div>
            </div>
          )}

          {cloudStatus.state === 'synced' && (
            <div className="p-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[11px] text-emerald-900 flex items-center gap-2 font-semibold">
              <Cloud className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Synced to Cloud Storage — playable across all student browsers &amp; mobile devices.</span>
            </div>
          )}

          {cloudStatus.state === 'local-only' && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span className="leading-relaxed">{cloudStatus.message}</span>
              </div>
              <div className="flex flex-wrap items-center gap-2 pl-6">
                {(cloudStatus.reason === 'bucket_missing' || cloudStatus.reason === 'policy_denied') && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(SUPABASE_STORAGE_SQL);
                        setCopiedStorageSql(true);
                        setTimeout(() => setCopiedStorageSql(false), 2500);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-amber-200/80 hover:bg-amber-300 text-amber-950 font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedStorageSql ? 'Copied Storage SQL!' : 'Copy Cloud Bucket SQL'}</span>
                    </button>
                    <a
                      href={`https://supabase.com/dashboard/project/${SUPABASE_PROJECT_ID}/sql/new`}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold inline-flex items-center gap-1"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Open Supabase SQL Editor</span>
                    </a>
                    {lastSelectedBlobMeta && (
                      <button
                        type="button"
                        onClick={() =>
                          attemptCloudUpload(
                            lastSelectedBlobMeta.blob,
                            lastSelectedBlobMeta.fileName,
                            lastSelectedBlobMeta.fileSize,
                            lastSelectedBlobMeta.fileType
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 hover:bg-amber-100 text-amber-950 font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="w-3 h-3" />
                        <span>Retry Cloud Upload</span>
                      </button>
                    )}
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setShowManualUrl(true)}
                  className="px-2.5 py-1 rounded-lg bg-[#12315A] text-white hover:bg-blue-900 font-bold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Globe className="w-3 h-3" />
                  <span>Paste Video / Cloud Link</span>
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragOver(false);
            const file = e.dataTransfer.files?.[0];
            if (file) handleProcessFile(file, forceVideo ? 'video' : undefined);
          }}
          onClick={() =>
            forceVideo && videoInputRef.current
              ? videoInputRef.current.click()
              : fileInputRef.current?.click()
          }
          className={`border-2 border-dashed rounded-2xl p-4 text-center cursor-pointer transition-all space-y-3 ${
            isDragOver
              ? 'border-blue-500 bg-blue-50/70 scale-[0.99]'
              : forceVideo
              ? 'border-rose-300 hover:border-rose-500 bg-rose-50/30 hover:bg-rose-50/60'
              : 'border-slate-300 hover:border-blue-400 bg-slate-50/50 hover:bg-blue-50/30'
          }`}
        >
          <div className="flex items-center justify-center gap-3">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                forceVideo ? 'bg-rose-100 text-rose-700' : 'bg-blue-100 text-blue-700'
              }`}
            >
              {forceVideo ? <Video className="w-5 h-5" /> : <Upload className="w-5 h-5" />}
            </div>
            <div className="text-left">
              <p className="text-xs font-bold text-slate-800">
                {forceVideo ? 'Click to browse or drag & drop Video file' : 'Click to browse or drag & drop file'}
              </p>
              <p className="text-[11px] text-slate-500">{effectiveAcceptLabel}</p>
            </div>
          </div>

          {allowVideo && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 border-t border-slate-200/80">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  videoInputRef.current?.click();
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 flex items-center gap-1.5 cursor-pointer shadow-xs"
              >
                <Video className="w-4 h-4" />
                <span>Upload Video File (View-Only)</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setShowManualUrl(true);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-rose-800 bg-white hover:bg-rose-50 border border-rose-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Globe className="w-4 h-4 text-rose-600" />
                <span>Paste Video Link</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  fileInputRef.current?.click();
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#12315A] bg-white hover:bg-blue-50 border border-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <FileText className="w-4 h-4 text-blue-600" />
                <span>Upload PDF / Word / Image</span>
              </button>
            </div>
          )}
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept={
          allowVideo
            ? '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,.mp4,.m4v,.webm,.mov,.mkv,.avi,.ogv,.3gp,.wmv,.flv,.mpeg,.mpg,.ts,.m2ts,video/*,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*'
            : '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/*'
        }
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleProcessFile(file, forceVideo ? 'video' : undefined);
          e.target.value = '';
        }}
        className="hidden"
      />
      {allowVideo && (
        <input
          ref={videoInputRef}
          type="file"
          accept="video/*,.mp4,.m4v,.webm,.mov,.mkv,.avi,.ogv,.3gp,.wmv,.flv,.mpeg,.mpg,.ts,.m2ts"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleProcessFile(file, 'video');
            e.target.value = '';
          }}
          className="hidden"
        />
      )}
    </div>
  );
  }
);
UniversalFileUploader.displayName = 'UniversalFileUploader';

// ==========================================
// 1. MATERIAL EDIT / UPLOAD MODAL
// ==========================================
const MaterialEditModal: React.FC<{
  material: StudyMaterial | null;
  defaultResourceType?: string;
  courses: Course[];
  studentGroups: StudentGroup[];
  teachers: Teacher[];
  resolveMaterialUrl?: (mat: StudyMaterial) => Promise<string | undefined>;
  onQuickCreateBatch?: (defaultCourseSlug: string, onCreated: (batch: StudentGroup) => void) => void;
  onClose: () => void;
  onSave: (data: Partial<StudyMaterial>) => void;
}> = ({ material, defaultResourceType, courses, studentGroups, teachers, resolveMaterialUrl, onQuickCreateBatch, onClose, onSave }) => {
  const [title, setTitle] = useState(material?.title || '');
  const [courseSlug, setCourseSlug] = useState(material?.courseSlug || courses[0]?.slug || '');

  const selectedCourse = useMemo(
    () => courses.find((c) => c.slug === courseSlug) || courses[0],
    [courses, courseSlug]
  );

  // Available semesters for the chosen course
  const availableSemesters = useMemo(
    () => getAvailableSemestersForCourse(selectedCourse),
    [selectedCourse]
  );

  const [selectedSemester, setSelectedSemester] = useState<string>(() => {
    if (material?.semesterOrYear) {
      return availableSemesters.includes(material.semesterOrYear)
        ? material.semesterOrYear
        : '__custom__';
    }
    return availableSemesters[0] || '1st Year';
  });
  const [customSemester, setCustomSemester] = useState<string>(
    material?.semesterOrYear && !availableSemesters.includes(material.semesterOrYear)
      ? material.semesterOrYear
      : ''
  );

  // Effective semester
  const effectiveSemester =
    selectedSemester === '__custom__' ? customSemester : selectedSemester;

  // Available subjects for the chosen course + semester
  const availableSubjects = useMemo(
    () => getAvailableSubjectsForCourse(selectedCourse, effectiveSemester),
    [selectedCourse, effectiveSemester]
  );

  const [selectedSubject, setSelectedSubject] = useState<string>(() => {
    if (material?.subject) {
      return availableSubjects.includes(material.subject)
        ? material.subject
        : '__custom__';
    }
    return availableSubjects[0] || '';
  });
  const [customSubject, setCustomSubject] = useState<string>(
    material?.subject && !availableSubjects.includes(material.subject)
      ? material.subject
      : ''
  );

  const effectiveSubject =
    selectedSubject === '__custom__' ? customSubject : selectedSubject;

  // Batch & Teacher state
  const [batchId, setBatchId] = useState<string>(material?.batchId || 'ALL');
  const [teacherId, setTeacherId] = useState<string>(material?.teacherId || '');
  const [customTeacherName, setCustomTeacherName] = useState<string>(
    material?.teacherName && !teachers.some((t) => t.id === material?.teacherId || t.name === material?.teacherName)
      ? material.teacherName
      : ''
  );

  const resolveAssignedTeacherForBatchSubject = (targetBatchId: string, targetSubject: string) => {
    if (!targetBatchId || targetBatchId === 'ALL') return { id: '', name: '' };
    const grp = studentGroups.find((g) => g.id === targetBatchId);
    if (!grp) return { id: '', name: '' };
    const subjLower = targetSubject.trim().toLowerCase();
    const subjectMatch = grp.subjectTeachers?.find(
      (st) => st.subject.trim().toLowerCase() === subjLower
    );
    if (subjectMatch) {
      const matchedT = teachers.find(
        (t) => t.id === subjectMatch.teacherId || t.name.toLowerCase() === subjectMatch.teacherName.toLowerCase()
      );
      return { id: matchedT?.id || subjectMatch.teacherId || '', name: subjectMatch.teacherName };
    }
    if (grp.teacherId || grp.teacherName) {
      const matchedT = teachers.find(
        (t) => t.id === grp.teacherId || (grp.teacherName && t.name.toLowerCase() === grp.teacherName.toLowerCase())
      );
      return { id: matchedT?.id || grp.teacherId || '', name: grp.teacherName || matchedT?.name || '' };
    }
    return { id: '', name: '' };
  };

  // When course changes, auto-select first semester & subject
  const handleCourseChange = (newSlug: string) => {
    setCourseSlug(newSlug);
    const newCourse = courses.find((c) => c.slug === newSlug);
    const newSems = getAvailableSemestersForCourse(newCourse);
    const defaultSem = newSems[0] || '1st Year';
    setSelectedSemester(defaultSem);
    setCustomSemester('');

    const newSubs = getAvailableSubjectsForCourse(newCourse, defaultSem);
    setSelectedSubject(newSubs[0] || '');
    setCustomSubject('');
    setBatchId('ALL');
  };

  // When semester changes, refresh subject selection
  const handleSemesterChange = (newSem: string) => {
    setSelectedSemester(newSem);
    if (newSem !== '__custom__') {
      const newSubs = getAvailableSubjectsForCourse(selectedCourse, newSem);
      if (newSubs.length > 0 && !newSubs.includes(selectedSubject)) {
        setSelectedSubject(newSubs[0]);
      }
    }
  };

  const handleBatchChange = (newBatchId: string) => {
    setBatchId(newBatchId);
    const assigned = resolveAssignedTeacherForBatchSubject(newBatchId, effectiveSubject);
    if (assigned.id) {
      setTeacherId(assigned.id);
      setCustomTeacherName('');
    } else if (assigned.name) {
      setTeacherId('__custom__');
      setCustomTeacherName(assigned.name);
    }
  };

  const handleSubjectChange = (newSub: string) => {
    setSelectedSubject(newSub);
    if (batchId && batchId !== 'ALL') {
      const assigned = resolveAssignedTeacherForBatchSubject(batchId, newSub === '__custom__' ? customSubject : newSub);
      if (assigned.id) {
        setTeacherId(assigned.id);
        setCustomTeacherName('');
      } else if (assigned.name) {
        setTeacherId('__custom__');
        setCustomTeacherName(assigned.name);
      }
    }
  };

  const matchingCourseBatches = useMemo(
    () => studentGroups.filter((g) => g.courseSlug === courseSlug),
    [studentGroups, courseSlug]
  );
  const otherBatches = useMemo(
    () => studentGroups.filter((g) => g.courseSlug !== courseSlug),
    [studentGroups, courseSlug]
  );

  // File Upload State
  const [fileDataUrl, setFileDataUrl] = useState<string>(
    material?.downloadUrl && material.downloadUrl !== IDB_MARKER ? material.downloadUrl : ''
  );
  const [uploadedFileName, setUploadedFileName] = useState<string>(
    material?.fileName ||
      material?.attachmentName ||
      (material?.downloadUrl
        ? material.resourceType === 'Recorded Videos'
          ? 'Lecture_Video.mp4'
          : 'Study_Material.pdf'
        : '')
  );
  const [uploadedFileSize, setUploadedFileSize] = useState<string>(material?.fileSize || '');
  const [resourceType, setResourceType] = useState<string>(
    material?.resourceType || defaultResourceType || 'PDF Notes'
  );
  const [accessLevel, setAccessLevel] = useState<string>(material?.accessLevel || 'Public');
  const [description, setDescription] = useState(material?.description || '');
  const [formError, setFormError] = useState('');
  const [missingAttachmentNotice, setMissingAttachmentNotice] = useState(false);
  const [cloudUploadState, setCloudUploadState] = useState<
    'idle' | 'uploading' | 'synced' | 'local-only'
  >('idle');
  const [confirmLocalOnlySave, setConfirmLocalOnlySave] = useState(false);
  const uploaderRef = useRef<UniversalFileUploaderHandle | null>(null);
  const isVideoMode = resourceType === 'Recorded Videos';

  // Resolve IndexedDB-stored file URL when editing an existing material whose URL is __idb__ or missing locally
  useEffect(() => {
    let active = true;
    if (!material) return;
    const needsResolve =
      !material.downloadUrl ||
      material.downloadUrl === IDB_MARKER ||
      (material.downloadUrl.startsWith('blob:') && !getTransientBlob(material.downloadUrl));

    if (needsResolve && resolveMaterialUrl) {
      resolveMaterialUrl(material).then((resolved) => {
        if (!active) return;
        if (resolved) {
          setFileDataUrl(resolved);
          setMissingAttachmentNotice(false);
        } else {
          setFileDataUrl('');
          setMissingAttachmentNotice(true);
        }
      });
    }
    return () => {
      active = false;
    };
  }, [material, resolveMaterialUrl]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-slate-950/70 backdrop-blur-sm overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-7 shadow-2xl border border-slate-200 relative max-h-[92vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <h3 className="text-lg font-bold text-[#12315A] flex items-center gap-2">
            {isVideoMode ? (
              <Video className="w-5 h-5 text-rose-600" />
            ) : (
              <BookOpen className="w-5 h-5 text-blue-600" />
            )}
            <span>
              {material
                ? 'Edit Study Material'
                : isVideoMode
                ? 'Upload Lecture Video (View-Only for Students)'
                : 'Add Study Material / Video / Question Paper'}
            </span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select Video or Document mode below, then pick your course, semester, subject, and target batch.
          </p>
        </div>

        {/* Mode Switcher: Video vs Document */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => {
              setResourceType('Recorded Videos');
              if (
                uploadedFileName === 'Online_Resource.pdf' ||
                uploadedFileName === 'Study_Material.pdf'
              ) {
                setUploadedFileName('Online_Video_Lecture.mp4');
              }
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              isVideoMode
                ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-rose-300 hover:bg-rose-50/40'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>Upload Video (View-Only)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (resourceType === 'Recorded Videos') setResourceType('PDF Notes');
              if (uploadedFileName === 'Online_Video_Lecture.mp4') {
                setUploadedFileName('Online_Resource.pdf');
              }
            }}
            className={`py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 border transition-all cursor-pointer ${
              !isVideoMode
                ? 'bg-[#12315A] text-white border-[#12315A] shadow-sm'
                : 'bg-white text-slate-700 border-slate-200 hover:border-blue-300 hover:bg-blue-50/40'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>PDF / Word / Image</span>
          </button>
        </div>

        {/* File Upload Zone */}
        <div
          className={`p-3.5 rounded-2xl border ${
            isVideoMode ? 'bg-rose-50/40 border-rose-200' : 'bg-slate-50/80 border-slate-200'
          }`}
        >
          <UniversalFileUploader
            ref={uploaderRef}
            label={
              isVideoMode
                ? 'Upload Video Lecture (View-Only — No Student Download)'
                : 'Upload Resource File (Video, PDF, Word, or Image)'
            }
            acceptTypesLabel={
              isVideoMode
                ? 'Supports MP4, WebM, MOV, MKV, AVI — students can watch inline only (download disabled)'
                : 'Supports Video (.mp4, .webm, .mov, .mkv), PDF (.pdf), Word (.doc, .docx), Image (.jpg, .png)'
            }
            allowVideo={true}
            forceVideo={isVideoMode}
            enableCloudUpload={true}
            uploadScopeId={material?.id || 'material-upload'}
            onCloudStateChange={(state) => {
              setCloudUploadState(state);
              if (state === 'synced') setConfirmLocalOnlySave(false);
            }}
            currentUrl={fileDataUrl}
            currentFileName={
              uploadedFileName ||
              (isVideoMode && fileDataUrl ? 'Lecture_Video.mp4' : '')
            }
            currentFileSize={uploadedFileSize}
            onFileSelect={({ dataUrl, fileName, fileSize, fileType }) => {
              setMissingAttachmentNotice(false);
              setFileDataUrl(dataUrl);
              setUploadedFileName(fileName);
              setUploadedFileSize(fileSize);

              // Auto-fill document title if empty
              if (!title) {
                const cleanName = fileName
                  .replace(/\.[^/.]+$/, '')
                  .replace(/[-_]/g, ' ')
                  .trim();
                setTitle(cleanName);
              }

              // Auto-adjust resource type based on detected file type
              if (fileType === 'video' || isVideoMode) {
                setResourceType('Recorded Videos');
              } else if (fileType === 'word') {
                setResourceType('Word Document / Notes');
              } else if (fileType === 'image') {
                setResourceType('Image / Handwritten Solutions');
              } else if (fileType === 'pdf') {
                setResourceType('PDF Notes');
              }
            }}
            onClear={() => {
              setFileDataUrl('');
              setUploadedFileName('');
              setUploadedFileSize('');
            }}
            onManualUrlChange={(url) => {
              setFileDataUrl(url);
              if (!url) {
                setUploadedFileName('');
                setUploadedFileSize('');
                return;
              }
              if (isVideoMode || isExternalVideoUrl(url)) {
                setResourceType('Recorded Videos');
                if (!uploadedFileName || uploadedFileName === 'Online_Resource.pdf') {
                  setUploadedFileName('Online_Video_Lecture.mp4');
                }
              } else if (!uploadedFileName) {
                setUploadedFileName('Online_Resource.pdf');
              }
            }}
          />
          {missingAttachmentNotice && !fileDataUrl && (
            <div className="mt-2.5 p-2.5 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-950 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
              <span>
                <strong>Previous file not in cloud yet:</strong> The earlier file ({material?.fileSize || 'Local upload'}) was saved only on the browser that originally uploaded it. Upload the file again or paste a YouTube / Google Drive / MP4 URL above so every student device can open it.
              </span>
            </div>
          )}
          {isVideoMode && (
            <p className="mt-2 text-[11px] text-rose-800 font-semibold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 shrink-0" />
              <span>View-Only Protection: Students can stream this video online; all download options are disabled.</span>
            </p>
          )}
        </div>

        <div className="space-y-3.5">
          {/* Document Title */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Document Title *
            </label>
            <input
              type="text"
              required
              value={title}
              placeholder="e.g. BBS 4th Year Corporate Finance Chapter 4 Model Numerical Solutions"
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Target Course & Semester Dropdowns */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Target Course *
              </label>
              <select
                value={courseSlug}
                onChange={(e) => handleCourseChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {courses.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title} ({c.board})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Semester or Year (Select from List) *
              </label>
              <select
                value={selectedSemester}
                onChange={(e) => handleSemesterChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableSemesters.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
                <option value="__custom__">+ Enter Custom Semester / Year...</option>
              </select>

              {selectedSemester === '__custom__' && (
                <input
                  type="text"
                  placeholder="e.g. 5th Semester / Year 3"
                  value={customSemester}
                  onChange={(e) => setCustomSemester(e.target.value)}
                  className="w-full mt-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                />
              )}
            </div>
          </div>

          {/* Subject Dropdown & Access Level */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Subject (Select from Course List) *
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => handleSubjectChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
                <option value="__custom__">+ Enter Custom Subject...</option>
              </select>

              {selectedSubject === '__custom__' && (
                <input
                  type="text"
                  placeholder="e.g. Advanced Financial Management"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  className="w-full mt-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                />
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Access Level *</label>
              <select
                value={accessLevel}
                onChange={(e) => setAccessLevel(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="Public">
                  {isVideoMode ? 'Public (Free View-Only Streaming)' : 'Public (Free Download for All)'}
                </option>
                <option value="Enrolled Students">
                  {isVideoMode ? 'Enrolled Students Only (View-Only / Locked)' : 'Enrolled Students Only (Locked)'}
                </option>
              </select>
            </div>
          </div>

          {/* Batch & Assigned Teacher Selection */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-800 block">
                Batch & Teacher Assignment
              </span>
              <p className="text-[11px] text-indigo-700">
                Assign this resource to a specific batch when different teachers prepare separate notes for the same subject.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block font-bold text-slate-700 text-xs">Target Batch</label>
                  {onQuickCreateBatch && (
                    <button
                      type="button"
                      onClick={() =>
                        onQuickCreateBatch(courseSlug, (created) => {
                          handleBatchChange(created.id);
                        })
                      }
                      className="text-[11px] font-bold text-indigo-700 hover:underline flex items-center gap-0.5 cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>New Batch</span>
                    </button>
                  )}
                </div>
                <select
                  value={batchId}
                  onChange={(e) => handleBatchChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white font-medium text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="ALL">All Batches (Common Resource)</option>
                  {matchingCourseBatches.length > 0 && (
                    <optgroup label="Batches for Selected Course">
                      {matchingCourseBatches.map((g) => {
                        const bName = g.name || g.title;
                        const numSuffix =
                          g.batchNumber && !bName.toLowerCase().includes(g.batchNumber.toLowerCase())
                            ? ` • ${g.batchNumber}`
                            : '';
                        return (
                          <option key={g.id} value={g.id}>
                            {bName}
                            {numSuffix} ({g.shift})
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                  {otherBatches.length > 0 && (
                    <optgroup label="Other Academic Batches">
                      {otherBatches.map((g) => {
                        const bName = g.name || g.title;
                        const numSuffix =
                          g.batchNumber && !bName.toLowerCase().includes(g.batchNumber.toLowerCase())
                            ? ` • ${g.batchNumber}`
                            : '';
                        return (
                          <option key={g.id} value={g.id}>
                            {bName}
                            {numSuffix} ({g.shift})
                          </option>
                        );
                      })}
                    </optgroup>
                  )}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 text-xs">
                  Assigned Subject Teacher
                </label>
                <select
                  value={teacherId}
                  onChange={(e) => {
                    setTeacherId(e.target.value);
                    if (e.target.value !== '__custom__') {
                      setCustomTeacherName('');
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white font-medium text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                >
                  <option value="">-- Select Teacher (Optional) --</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name} ({t.designation})
                    </option>
                  ))}
                  <option value="__custom__">+ Enter Custom Teacher Name...</option>
                </select>

                {teacherId === '__custom__' && (
                  <input
                    type="text"
                    placeholder="e.g. Prof. Nischal Rayamajhi"
                    value={customTeacherName}
                    onChange={(e) => setCustomTeacherName(e.target.value)}
                    className="w-full mt-1.5 px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs"
                  />
                )}
              </div>
            </div>
          </div>

          {/* Resource Type */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Resource Classification *</label>
            <select
              value={resourceType}
              onChange={(e) => setResourceType(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="PDF Notes">PDF Notes</option>
              <option value="Word Document / Notes">Word Document / Notes (.docx)</option>
              <option value="Image / Handwritten Solutions">Image / Handwritten Solutions (.jpg/.png)</option>
              <option value="Model Question Papers">Model Question Papers</option>
              <option value="Past Papers">Past TU Board Examination Papers</option>
              <option value="Practice Questions">Practice Questions & Assignments</option>
              <option value="Lecture Slides">Lecture Slides & Formulas</option>
              <option value="Revision Materials">Revision Materials</option>
              <option value="Recorded Videos">Recorded Videos</option>
            </select>
          </div>

          {/* Short Description */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">Short Description (Optional)</label>
            <textarea
              rows={2}
              placeholder="e.g. Comprehensive chapter breakdown with step-by-step TU board examination numerical solutions."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500 text-xs"
            />
          </div>
          {formError && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{formError}</span>
            </div>
          )}
          {confirmLocalOnlySave && cloudUploadState !== 'synced' && !isCloudPlayableUrl(fileDataUrl) && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-950 text-xs space-y-2">
              <p className="font-bold flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>Not Synced to Cloud Storage Yet</span>
              </p>
              <p className="leading-relaxed">
                This file is currently saved only inside this browser. Students on other phones or browsers will see &ldquo;Video stream is not available&rdquo; unless you run the Cloud Bucket SQL above &amp; click <strong>Retry Cloud Upload</strong>, or paste a Google Drive / YouTube link.
              </p>
            </div>
          )}
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-wrap justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={cloudUploadState === 'uploading'}
            onClick={async () => {
              setFormError('');
              if (!title.trim()) {
                setFormError('Please enter a Document Title.');
                return;
              }
              if (!effectiveSubject.trim()) {
                setFormError('Please select or specify a Subject.');
                return;
              }
              if (!fileDataUrl) {
                setFormError('Please upload a Video, PDF, Word, or Image file (or enter a link) before saving.');
                return;
              }

              let finalUrlToSave = fileDataUrl;
              if (!isCloudPlayableUrl(finalUrlToSave) && !confirmLocalOnlySave) {
                if (cloudUploadState === 'local-only') {
                  setConfirmLocalOnlySave(true);
                  return;
                }
                if (cloudUploadState === 'idle' && uploaderRef.current) {
                  const syncedUrl = await uploaderRef.current.syncToCloud();
                  if (syncedUrl && isCloudPlayableUrl(syncedUrl)) {
                    finalUrlToSave = syncedUrl;
                  } else {
                    setConfirmLocalOnlySave(true);
                    return;
                  }
                }
              }

              const chosenBatch =
                batchId && batchId !== 'ALL'
                  ? studentGroups.find((g) => g.id === batchId)
                  : undefined;
              const chosenTeacherObj =
                teacherId && teacherId !== '__custom__'
                  ? teachers.find((t) => t.id === teacherId)
                  : undefined;
              const resolvedTeacherName =
                teacherId === '__custom__'
                  ? customTeacherName.trim() || undefined
                  : chosenTeacherObj?.name || undefined;

              const isVideoUpload =
                resourceType === 'Recorded Videos' ||
                isVideoFileName(uploadedFileName) ||
                isExternalVideoUrl(finalUrlToSave);
              const fallbackFileName = isVideoUpload
                ? `${title.trim().replace(/\s+/g, '_') || 'Lecture_Video'}.mp4`
                : 'Resource_Document.pdf';
              const normalizedFileName =
                isVideoUpload &&
                (uploadedFileName === 'Online_Resource.pdf' || uploadedFileName === 'Study_Material.pdf')
                  ? fallbackFileName
                  : uploadedFileName;

              onSave({
                title: title.trim(),
                courseSlug,
                courseName: selectedCourse?.title || 'Academic Course',
                board: selectedCourse?.board || 'Board',
                subject: effectiveSubject.trim(),
                semesterOrYear: effectiveSemester.trim(),
                resourceType: (isVideoUpload ? 'Recorded Videos' : resourceType) as any,
                accessLevel: accessLevel as any,
                batchId: chosenBatch ? chosenBatch.id : 'ALL',
                batchName: chosenBatch ? chosenBatch.name || chosenBatch.title : undefined,
                teacherId: chosenTeacherObj?.id || undefined,
                teacherName: resolvedTeacherName,
                downloadUrl: finalUrlToSave,
                fileName: normalizedFileName || material?.fileName || fallbackFileName,
                attachmentName: normalizedFileName || material?.attachmentName || fallbackFileName,
                fileSize: uploadedFileSize || material?.fileSize || (isVideoUpload ? 'Video Lecture' : '2.4 MB'),
                uploadDate: new Date().toISOString().slice(0, 10),
                description: description.trim(),
                published: true,
              });
            }}
            className="px-5 py-2.5 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 disabled:opacity-60 shadow-sm cursor-pointer flex items-center gap-1.5"
          >
            {cloudUploadState === 'uploading' ? (
              <>
                <RefreshCw className="w-4 h-4 animate-spin text-blue-300" />
                <span>Uploading to Cloud...</span>
              </>
            ) : confirmLocalOnlySave && !isCloudPlayableUrl(fileDataUrl) ? (
              <>
                <AlertCircle className="w-4 h-4 text-amber-300" />
                <span>Save for This Browser Only</span>
              </>
            ) : (
              <>
                <Check className="w-4 h-4 text-emerald-400" />
                <span>Save Resource</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. MOCK TEST EDIT / UPLOAD MODAL
// ==========================================
const MockTestEditModal: React.FC<{
  mockTest: MockTest | null;
  courses: Course[];
  studentGroups: StudentGroup[];
  onQuickCreateBatch?: (defaultCourseSlug: string, onCreated: (batch: StudentGroup) => void) => void;
  onClose: () => void;
  onSave: (data: Partial<MockTest>) => void;
}> = ({ mockTest, courses, studentGroups, onQuickCreateBatch, onClose, onSave }) => {
  const [title, setTitle] = useState(mockTest?.title || '');
  const [courseSlug, setCourseSlug] = useState(mockTest?.courseSlug || courses[0]?.slug || '');
  const [courseType, setCourseType] = useState<CourseType>(mockTest?.courseType || 'New Course');
  const [batchId, setBatchId] = useState<string>(mockTest?.batchId || 'ALL');

  const selectedCourse = useMemo(
    () => courses.find((c) => c.slug === courseSlug) || courses[0],
    [courses, courseSlug]
  );

  // Available semesters for the chosen course
  const availableSemesters = useMemo(
    () => getAvailableSemestersForCourse(selectedCourse),
    [selectedCourse]
  );

  const [selectedSemester, setSelectedSemester] = useState<string>(() => {
    if (mockTest?.semesterOrYear) {
      return availableSemesters.includes(mockTest.semesterOrYear)
        ? mockTest.semesterOrYear
        : '__custom__';
    }
    return availableSemesters[0] || '1st Year';
  });
  const [customSemester, setCustomSemester] = useState<string>(
    mockTest?.semesterOrYear && !availableSemesters.includes(mockTest.semesterOrYear)
      ? mockTest.semesterOrYear
      : ''
  );

  const effectiveSemester =
    selectedSemester === '__custom__' ? customSemester : selectedSemester;

  // Available subjects for the chosen course + semester
  const availableSubjects = useMemo(
    () => getAvailableSubjectsForCourse(selectedCourse, effectiveSemester),
    [selectedCourse, effectiveSemester]
  );

  const [selectedSubject, setSelectedSubject] = useState<string>(() => {
    if (mockTest?.subject) {
      return availableSubjects.includes(mockTest.subject)
        ? mockTest.subject
        : '__custom__';
    }
    return availableSubjects[0] || '';
  });
  const [customSubject, setCustomSubject] = useState<string>(
    mockTest?.subject && !availableSubjects.includes(mockTest.subject)
      ? mockTest.subject
      : ''
  );

  const effectiveSubject =
    selectedSubject === '__custom__' ? customSubject : selectedSubject;

  const matchingCourseBatches = useMemo(
    () => studentGroups.filter((g) => g.courseSlug === courseSlug),
    [studentGroups, courseSlug]
  );
  const otherBatches = useMemo(
    () => studentGroups.filter((g) => g.courseSlug !== courseSlug),
    [studentGroups, courseSlug]
  );

  // Handlers for dynamic dropdown cascade
  const handleCourseChange = (newSlug: string) => {
    setCourseSlug(newSlug);
    const newCourse = courses.find((c) => c.slug === newSlug);
    const newSems = getAvailableSemestersForCourse(newCourse);
    const defaultSem = newSems[0] || '1st Year';
    setSelectedSemester(defaultSem);
    setCustomSemester('');

    const newSubs = getAvailableSubjectsForCourse(newCourse, defaultSem);
    setSelectedSubject(newSubs[0] || '');
    setCustomSubject('');
    setBatchId('ALL');
  };

  const handleSemesterChange = (newSem: string) => {
    setSelectedSemester(newSem);
    if (newSem !== '__custom__') {
      const newSubs = getAvailableSubjectsForCourse(selectedCourse, newSem);
      if (newSubs.length > 0 && !newSubs.includes(selectedSubject)) {
        setSelectedSubject(newSubs[0]);
      }
    }
  };

  // Exam details
  const [durationMinutes, setDurationMinutes] = useState<number>(mockTest?.durationMinutes || 180);
  const [fullMarks, setFullMarks] = useState<number>(mockTest?.fullMarks || 100);
  const [passMarks, setPassMarks] = useState<number>(mockTest?.passMarks || 40);
  const [instructions, setInstructions] = useState<string>(
    Array.isArray(mockTest?.instructions)
      ? mockTest.instructions.join('\n')
      : mockTest?.instructions ||
          'Candidates are required to give answers in their own words as far as practicable. Figures in the margin indicate full marks. Upload your scanned handwritten answers before the countdown expires.'
  );
  // Admin Exam Timer & Upload Window Configuration
  const [scheduledStartTime, setScheduledStartTime] = useState<string>(() => {
    if (mockTest?.scheduledStartTime) {
      try {
        const d = new Date(mockTest.scheduledStartTime);
        return !isNaN(d.getTime()) ? d.toISOString().slice(0, 16) : '';
      } catch {
        return '';
      }
    }
    return '';
  });
  const [uploadGraceMinutes, setUploadGraceMinutes] = useState<number>(
    mockTest?.uploadGraceMinutes !== undefined ? mockTest.uploadGraceMinutes : 15
  );
  const [endOption, setEndOption] = useState<'automatic' | 'manual'>(
    mockTest?.concludedAt ? 'manual' : 'automatic'
  );

  // File Upload State
  const [fileDataUrl, setFileDataUrl] = useState<string>(mockTest?.questionPaperUrl || '');
  const [uploadedFileName, setUploadedFileName] = useState<string>(
    mockTest?.questionFileName || mockTest?.questionPaperName || (mockTest?.questionPaperUrl ? 'Official_Question_Paper.pdf' : '')
  );
  const [uploadedFileSize, setUploadedFileSize] = useState<string>(mockTest?.questionPaperSize || '');
  const [uploadedFileType, setUploadedFileType] = useState<string>(mockTest?.questionFileType || 'pdf');

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative max-h-[92vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <h3 className="text-lg font-bold text-[#12315A] flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-500" />
            <span>{mockTest ? 'Edit Mock Test Examination' : 'Upload Questions / Create Mock Test'}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Select course, subject, and target batch from dropdowns, set examination timers, and upload official question papers in PDF, Word, or image format.
          </p>
        </div>

        {/* File Upload Zone */}
        <div className="p-3.5 bg-slate-50/80 rounded-2xl border border-slate-200">
          <UniversalFileUploader
            label="Question Paper File (PDF, Word, or Image)"
            acceptTypesLabel="Upload official question paper in PDF (.pdf), Word (.doc/.docx), or Image (.jpg/.png)"
            currentUrl={fileDataUrl}
            currentFileName={uploadedFileName}
            currentFileSize={uploadedFileSize}
            onFileSelect={({ dataUrl, fileName, fileSize, fileType }) => {
              setFileDataUrl(dataUrl);
              setUploadedFileName(fileName);
              setUploadedFileSize(fileSize);
              setUploadedFileType(fileType);

              if (!title) {
                const cleanName = fileName
                  .replace(/\.[^/.]+$/, '')
                  .replace(/[-_]/g, ' ')
                  .trim();
                setTitle(`${cleanName} Pre-Board Exam`);
              }
            }}
            onClear={() => {
              setFileDataUrl('');
              setUploadedFileName('');
              setUploadedFileSize('');
              setUploadedFileType('');
            }}
            onManualUrlChange={(url) => {
              setFileDataUrl(url);
              if (url && !uploadedFileName) {
                setUploadedFileName('Official_Question_Paper.pdf');
              }
            }}
          />
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!title.trim()) {
              alert('Please enter a Mock Test Examination Title.');
              return;
            }
            if (!effectiveSubject.trim()) {
              alert('Please select or specify a Subject.');
              return;
            }

            const chosenBatch =
              batchId && batchId !== 'ALL'
                ? studentGroups.find((g) => g.id === batchId)
                : undefined;

            onSave({
              title: title.trim(),
              courseSlug,
              courseName: selectedCourse?.title || 'Academic Course',
              courseType,
              semesterOrYear: effectiveSemester.trim() || undefined,
              subject: effectiveSubject.trim(),
              batchId: chosenBatch ? chosenBatch.id : 'ALL',
              batchName: chosenBatch ? chosenBatch.name || chosenBatch.title : undefined,
              durationMinutes,
              fullMarks,
              passMarks,
              scheduledStartTime: scheduledStartTime ? new Date(scheduledStartTime).toISOString() : undefined,
              uploadGraceMinutes,
              questionPaperUrl: fileDataUrl || undefined,
              questionFileName: uploadedFileName || (fileDataUrl ? 'Official_Question_Paper.pdf' : undefined),
              questionPaperName: uploadedFileName || (fileDataUrl ? 'Official_Question_Paper.pdf' : undefined),
              questionPaperSize: uploadedFileSize || (fileDataUrl ? '2.4 MB' : undefined),
              questionFileType: uploadedFileType || 'pdf',
              instructions: instructions.includes('\n') ? instructions.split('\n').filter(Boolean) : [instructions],
            });
          }}
          className="space-y-3.5"
        >
          {/* Exam Title */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Mock Test Examination Title *
            </label>
            <input
              type="text"
              required
              value={title}
              placeholder="e.g. BBS 4th Year Corporate Finance Pre-Board Model Exam"
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Target Course */}
          <div>
            <label className="block font-bold text-slate-700 mb-1">
              Target Academic Course *
            </label>
            <select
              value={courseSlug}
              onChange={(e) => handleCourseChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.title} ({c.board})
                </option>
              ))}
            </select>
          </div>

          {/* Target Batch Selection */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-indigo-900 block">
                  Target Academic Batch
                </span>
                <p className="text-[11px] text-indigo-700">
                  Restrict this mock exam to a specific batch or publish to everyone in the course.
                </p>
              </div>
              {onQuickCreateBatch && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickCreateBatch(courseSlug, (created) => {
                      setBatchId(created.id);
                    })
                  }
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold text-white bg-indigo-700 hover:bg-indigo-800 flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                  <span>New Batch</span>
                </button>
              )}
            </div>
            <select
              value={batchId}
              onChange={(e) => setBatchId(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white font-medium text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="ALL">All Batches (Common Exam for Everyone)</option>
              {matchingCourseBatches.length > 0 && (
                <optgroup label="Batches for Selected Course">
                  {matchingCourseBatches.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name || g.title} ({g.shift})
                    </option>
                  ))}
                </optgroup>
              )}
              {otherBatches.length > 0 && (
                <optgroup label="Other Academic Batches">
                  {otherBatches.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name || g.title} ({g.shift})
                    </option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>

          {/* Dynamic Semester & Subject Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Academic Year or Semester (Select from List) *
              </label>
              <select
                value={selectedSemester}
                onChange={(e) => handleSemesterChange(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableSemesters.map((sem) => (
                  <option key={sem} value={sem}>
                    {sem}
                  </option>
                ))}
                <option value="__custom__">+ Enter Custom Semester / Year...</option>
              </select>

              {selectedSemester === '__custom__' && (
                <input
                  type="text"
                  placeholder="e.g. 1st Year, 2nd Year, Grade 11..."
                  value={customSemester}
                  onChange={(e) => setCustomSemester(e.target.value)}
                  className="w-full mt-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                />
              )}
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">
                Subject Name (Select from Course List) *
              </label>
              <select
                value={selectedSubject}
                onChange={(e) => setSelectedSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                {availableSubjects.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
                <option value="__custom__">+ Enter Custom Subject Name...</option>
              </select>

              {selectedSubject === '__custom__' && (
                <input
                  type="text"
                  placeholder="e.g. Cost and Management Accounting"
                  value={customSubject}
                  onChange={(e) => setCustomSubject(e.target.value)}
                  className="w-full mt-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                />
              )}
            </div>
          </div>

          {/* Time Limit & Marks */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Time Limit (Minutes) *</label>
              <input
                type="number"
                required
                min={10}
                max={360}
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Full / Pass Marks *</label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  required
                  min={10}
                  value={fullMarks}
                  onChange={(e) => setFullMarks(Number(e.target.value))}
                  className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200"
                  placeholder="Full"
                />
                <input
                  type="number"
                  required
                  min={5}
                  value={passMarks}
                  onChange={(e) => setPassMarks(Number(e.target.value))}
                  className="w-1/2 px-2.5 py-2 rounded-xl border border-slate-200"
                  placeholder="Pass"
                />
              </div>
            </div>
          </div>

          {/* Admin Exam Schedule, Timer & Upload Window Settings */}
          <div className="p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-amber-950 flex items-center gap-1.5 uppercase tracking-wider">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Exam Timer, Schedule & Upload Window Settings</span>
              </span>
              <span className="text-[10px] font-semibold text-amber-800 bg-amber-100/80 px-2 py-0.5 rounded-full border border-amber-300/60">
                Live Synced with Student Portal
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Scheduled Start Time */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Scheduled Start Date & Time (Optional)
                </label>
                <input
                  type="datetime-local"
                  value={scheduledStartTime}
                  onChange={(e) => setScheduledStartTime(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-mono"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Leave blank to allow student self-paced start or use "Start Exam Now" button anytime.
                </p>
              </div>

              {/* Upload Grace Period for Students */}
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  Upload Grace Time for Students (Minutes) *
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={5}
                    max={120}
                    value={uploadGraceMinutes}
                    onChange={(e) => setUploadGraceMinutes(Math.max(5, Number(e.target.value)))}
                    className="w-24 px-3 py-2 rounded-xl border border-slate-200 bg-white text-xs font-bold font-mono"
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    {[10, 15, 20, 30].map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setUploadGraceMinutes(m)}
                        className={`px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                          uploadGraceMinutes === m
                            ? 'bg-amber-400 text-slate-950 border-amber-500'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        +{m}m
                      </button>
                    ))}
                  </div>
                </div>
                <p className="text-[10px] text-slate-500 mt-1">
                  Extra minutes granted after writing time to scan & upload handwritten answer sheets.
                </p>
              </div>
            </div>

            {/* Ending Time Option */}
            <div className="pt-2 border-t border-amber-200/60 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="text-[11px] font-bold text-slate-700">
                Exam Ending Time Behavior:
              </label>
              <div className="flex items-center gap-3 text-xs">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="endOption"
                    value="automatic"
                    checked={endOption === 'automatic'}
                    onChange={() => setEndOption('automatic')}
                    className="text-amber-600"
                  />
                  <span className="text-slate-700 font-medium">Auto-Conclude when Time + Grace Expires</span>
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="radio"
                    name="endOption"
                    value="manual"
                    checked={endOption === 'manual'}
                    onChange={() => setEndOption('manual')}
                    className="text-amber-600"
                  />
                  <span className="text-slate-700 font-medium">Manual End by Admin Only</span>
                </label>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl font-bold text-slate-950 bg-amber-400 hover:bg-amber-500 shadow-sm cursor-pointer flex items-center gap-1.5"
            >
              <Check className="w-4 h-4 text-slate-950" />
              <span>{mockTest ? 'Save Changes' : 'Upload Question Paper'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ==========================================
// 1. GROUP EDIT MODAL (CREATE / EDIT)
// ==========================================
const GroupEditModal: React.FC<{
  group: StudentGroup | null;
  courses: Course[];
  teachers: Teacher[];
  defaultCourseSlug?: string;
  onClose: () => void;
  onSave: (data: Partial<StudentGroup>) => void;
}> = ({ group, courses, teachers, defaultCourseSlug, onClose, onSave }) => {
  const [name, setName] = useState(group?.name || group?.title || '');
  const [batchNumber, setBatchNumber] = useState(group?.batchNumber || '');
  const [code, setCode] = useState(group?.code || '');
  const [courseSlug, setCourseSlug] = useState(
    group?.courseSlug || defaultCourseSlug || (courses[0]?.slug || '')
  );
  const selectedCourse = courses.find((c) => c.slug === courseSlug);
  const [courseType, setCourseType] = useState<CourseType>(
    group?.courseType || selectedCourse?.courseType || 'New Course'
  );
  const [syllabusVersion, setSyllabusVersion] = useState(
    group?.syllabusVersion || selectedCourse?.syllabusVersion || ''
  );
  const [academicLevel, setAcademicLevel] = useState(group?.academicLevel || '1st Year');
  const [academicYearOrBatch, setAcademicYearOrBatch] = useState(
    group?.academicYearOrBatch || group?.batchYear || '2081/82'
  );
  const [shift, setShift] = useState<'Morning' | 'Day' | 'Evening' | 'Flexible' | 'Online' | 'All Shifts'>(
    group?.shift || 'Morning'
  );
  const [leadTeacherId, setLeadTeacherId] = useState<string>(group?.teacherId || '');
  const [subjectTeachers, setSubjectTeachers] = useState<BatchTeacherAssignment[]>(
    group?.subjectTeachers || []
  );
  const [assignSubjectInput, setAssignSubjectInput] = useState<string>(
    selectedCourse?.subjectsOffered?.[0]?.name || ''
  );
  const [assignCustomSubject, setAssignCustomSubject] = useState('');
  const [assignTeacherIdInput, setAssignTeacherIdInput] = useState<string>(teachers[0]?.id || '');

  const [whatsappGroupLink, setWhatsappGroupLink] = useState(
    group?.whatsappGroupLink || group?.whatsappGroupUrl || 'https://chat.whatsapp.com/'
  );
  const [coordinatorName, setCoordinatorName] = useState(
    group?.coordinatorName || 'Prof. Narayan Kafle'
  );
  const [coordinatorPhone, setCoordinatorPhone] = useState(
    group?.coordinatorPhone || '9767648342'
  );

  const courseSubjectsList = useMemo(
    () => (selectedCourse?.subjectsOffered || []).map((s) => s.name),
    [selectedCourse]
  );

  const handleAssignSubjectTeacher = () => {
    const subj =
      assignSubjectInput === '__custom__' ? assignCustomSubject.trim() : assignSubjectInput.trim();
    const tObj = teachers.find((t) => t.id === assignTeacherIdInput);
    if (!subj || !tObj) return;
    setSubjectTeachers((prev) => {
      const filtered = prev.filter((item) => item.subject.toLowerCase() !== subj.toLowerCase());
      return [...filtered, { subject: subj, teacherId: tObj.id, teacherName: tObj.name }];
    });
    setAssignCustomSubject('');
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative max-h-[92vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <h3 className="text-lg font-bold text-[#12315A] flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <span>{group ? 'Edit Batch & Student Group' : 'Create Academic Batch / Student Group'}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Define batches, assign subject-specific faculty teachers, organize students, and manage WhatsApp/Notice broadcasts.
          </p>
        </div>

        <div className="space-y-3.5">
          <div className="p-3.5 rounded-2xl bg-blue-50/60 border border-blue-200 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8">
                <label className="block font-bold text-[#12315A] mb-1">
                  Custom Batch Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. BBS 1st Year 31st Batch or BBS 2nd Year 5th Batch"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block font-bold text-[#12315A] mb-1">
                  Batch Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 31st Batch, 5th Batch"
                  value={batchNumber}
                  onChange={(e) => setBatchNumber(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-blue-200 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500 font-semibold"
                />
              </div>
            </div>
            <p className="text-[11px] text-slate-600">
              Admin has full control over batch naming and numbering (e.g., Batch Name: &quot;BBS 1st Year 31st Batch&quot;, Batch Number: &quot;31st Batch&quot;).
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Target Academic Program *</label>
              <select
                value={courseSlug}
                onChange={(e) => {
                  const s = e.target.value;
                  setCourseSlug(s);
                  const matched = courses.find((c) => c.slug === s);
                  if (matched?.courseType) {
                    setCourseType(matched.courseType);
                  }
                  if (matched?.syllabusVersion) {
                    setSyllabusVersion(matched.syllabusVersion);
                  }
                  if (matched?.subjectsOffered?.[0]?.name) {
                    setAssignSubjectInput(matched.subjectsOffered[0].name);
                  }
                }}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium"
              >
                {courses.map((c) => (
                  <option key={c.slug} value={c.slug}>
                    {c.title} ({c.board})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Class Shift</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value as any)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 bg-white font-medium"
              >
                <option value="Morning">Morning (6:30 AM - 10:30 AM)</option>
                <option value="Day">Day Shift (11:00 AM - 3:30 PM)</option>
                <option value="Evening">Evening Shift (4:00 PM - 7:30 PM)</option>
                <option value="Flexible">Flexible / Hybrid</option>
                <option value="Online">Online Virtual Batch</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Academic Year / Term</label>
              <input
                type="text"
                placeholder="e.g. 1st Year / 3rd Semester"
                value={academicLevel}
                onChange={(e) => setAcademicLevel(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Academic Session</label>
              <input
                type="text"
                placeholder="e.g. 2081/82 or 2078 Backpaper"
                value={academicYearOrBatch}
                onChange={(e) => setAcademicYearOrBatch(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Batch Code (Optional)</label>
              <input
                type="text"
                placeholder="e.g. BBS-1Y-31"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-mono text-xs font-medium"
              />
            </div>
          </div>

          {/* Lead Teacher & Subject-Specific Teacher Mapping */}
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 border border-indigo-200 space-y-3">
            <div>
              <label className="block font-bold text-indigo-950 text-xs mb-1">
                Lead / Primary Batch Teacher
              </label>
              <select
                value={leadTeacherId}
                onChange={(e) => setLeadTeacherId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-medium"
              >
                <option value="">-- Optional Lead Faculty --</option>
                {teachers.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.designation})
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-2 pt-1 border-t border-indigo-200/70">
              <label className="block font-bold text-indigo-950 text-xs">
                Assign Different Teachers per Subject for This Batch
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select
                  value={assignSubjectInput}
                  onChange={(e) => setAssignSubjectInput(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-medium"
                >
                  {courseSubjectsList.map((subj) => (
                    <option key={subj} value={subj}>
                      {subj}
                    </option>
                  ))}
                  <option value="__custom__">+ Custom Subject...</option>
                </select>

                <select
                  value={assignTeacherIdInput}
                  onChange={(e) => setAssignTeacherIdInput(e.target.value)}
                  className="px-2.5 py-2 rounded-xl border border-indigo-200 bg-white text-xs font-medium"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              {assignSubjectInput === '__custom__' && (
                <input
                  type="text"
                  placeholder="Enter Subject Name..."
                  value={assignCustomSubject}
                  onChange={(e) => setAssignCustomSubject(e.target.value)}
                  className="w-full px-3 py-1.5 rounded-lg border border-indigo-200 bg-white text-xs"
                />
              )}

              <button
                type="button"
                onClick={handleAssignSubjectTeacher}
                className="px-3 py-1.5 rounded-lg bg-indigo-700 hover:bg-indigo-800 text-white text-[11px] font-bold cursor-pointer"
              >
                + Assign Teacher to Subject
              </button>

              {subjectTeachers.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {subjectTeachers.map((st, idx) => (
                    <span
                      key={`${st.subject}-${idx}`}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-indigo-200 text-[11px] text-slate-800"
                    >
                      <span>
                        <strong className="text-indigo-900">{st.subject}:</strong> {st.teacherName}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setSubjectTeachers((prev) =>
                            prev.filter((_, i) => i !== idx)
                          )
                        }
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Official WhatsApp Group Invite Link */}
          <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-1.5">
            <label className="block font-bold text-emerald-950 text-xs flex items-center gap-1.5">
              <MessageCircle className="w-4 h-4 text-emerald-600" />
              <span>Official WhatsApp Group Invite Link</span>
            </label>
            <input
              type="url"
              placeholder="https://chat.whatsapp.com/inviteCode..."
              value={whatsappGroupLink}
              onChange={(e) => setWhatsappGroupLink(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-emerald-300 bg-white text-xs font-mono"
            />
            <p className="text-[11px] text-emerald-800">
              Students can tap "Join Batch WhatsApp Group" directly from their student dashboard to join this official discussion group.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Faculty Coordinator Name</label>
              <input
                type="text"
                value={coordinatorName}
                onChange={(e) => setCoordinatorName(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-medium"
              />
            </div>
            <div>
              <label className="block font-bold text-slate-700 mb-1">Coordinator Mobile Phone</label>
              <input
                type="text"
                value={coordinatorPhone}
                onChange={(e) => setCoordinatorPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-medium"
              />
            </div>
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2.5 rounded-xl font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 cursor-pointer"
          >
            Cancel
          </button>
          <button
            onClick={() => {
              if (!name.trim()) return;
              const leadTeacherObj = teachers.find((t) => t.id === leadTeacherId);
              onSave({
                title: name.trim(),
                name: name.trim(),
                batchNumber: batchNumber.trim() || undefined,
                code: code.trim() || undefined,
                courseSlug,
                courseName: selectedCourse?.title || 'Academic Course',
                courseType,
                syllabusVersion,
                shift,
                academicLevel,
                batchYear: academicYearOrBatch,
                academicYearOrBatch,
                teacherId: leadTeacherObj?.id || undefined,
                teacherName: leadTeacherObj?.name || undefined,
                subjectTeachers,
                whatsappGroupLink,
                whatsappGroupUrl: whatsappGroupLink,
                coordinatorName,
                coordinatorPhone,
              });
            }}
            className="px-6 py-2.5 rounded-xl font-bold text-white bg-[#12315A] hover:bg-blue-900 shadow cursor-pointer"
          >
            Save Batch / Group
          </button>
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 2. GROUP BROADCAST NOTICE MODAL
// ==========================================
const GroupBroadcastModal: React.FC<{
  group: StudentGroup;
  onClose: () => void;
  onSendBroadcast: (
    groupId: string,
    data: {
      title: string;
      message: string;
      urgency: 'Normal' | 'Important' | 'Urgent / Exam Alert';
      sentBy: string;
    }
  ) => void;
  onDeleteBroadcast: (groupId: string, broadcastId: string) => void;
}> = ({ group, onClose, onSendBroadcast, onDeleteBroadcast }) => {
  const [title, setTitle] = useState('');
  const [broadcastText, setBroadcastText] = useState('');
  const [urgency, setUrgency] = useState<'Normal' | 'Important' | 'Urgent / Exam Alert'>('Urgent / Exam Alert');
  const [sentBy, setSentBy] = useState(group.coordinatorName || 'Academic Coordinator');
  const [broadcastSentToast, setBroadcastSentToast] = useState(false);
  const [copiedSMSList, setCopiedSMSList] = useState(false);
  const [copiedWhatsAppText, setCopiedWhatsAppText] = useState(false);

  const handleSendInApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !broadcastText.trim()) return;
    onSendBroadcast(group.id, {
      title: title.trim(),
      message: broadcastText.trim(),
      urgency,
      sentBy,
    });
    setBroadcastSentToast(true);
    setTitle('');
    setBroadcastText('');
    setTimeout(() => setBroadcastSentToast(false), 3000);
  };

  const formattedWhatsAppMessage = `📢 *[SHIKSHYALAYA SANSTHA - URGENT NOTICE]*
🎯 *Group:* ${group.name} (${group.courseType || 'Regular'})
⚡ *Priority:* ${urgency}
📌 *Topic:* ${title || 'Notice to Enrolled Students'}

${broadcastText || 'Please check your student portal for class updates and syllabus routines.'}

☎ *Academic Coordinator:* ${group.coordinatorName} (${group.coordinatorPhone})
🌐 *Student Portal:* https://shikshyalaya.edu.np/student/dashboard`;

  const handleOpenWhatsAppBroadcast = () => {
    navigator.clipboard.writeText(formattedWhatsAppMessage);
    setCopiedWhatsAppText(true);
    setTimeout(() => setCopiedWhatsAppText(false), 3000);

    const waUrl = group.whatsappGroupLink && group.whatsappGroupLink.includes('whatsapp.com')
      ? group.whatsappGroupLink
      : `https://api.whatsapp.com/send?text=${encodeURIComponent(formattedWhatsAppMessage)}`;
    window.open(waUrl, '_blank');
  };

  const handleCopySMSNumbers = () => {
    const numbers = group.members.map((m) => m.phone.replace(/[^0-9]/g, '')).filter(Boolean);
    const unique = Array.from(new Set(numbers));
    navigator.clipboard.writeText(unique.join(', '));
    setCopiedSMSList(true);
    setTimeout(() => setCopiedSMSList(false), 3000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-2xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative max-h-[92vh] overflow-y-auto space-y-5 text-xs sm:text-sm">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping" />
            <span className="text-[10px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-200">
              Immediate Communication Hub
            </span>
          </div>
          <h3 className="text-lg font-bold text-[#12315A] mt-1">
            Broadcast Urgent Notice: {group.name}
          </h3>
          <p className="text-xs text-slate-500">
            {group.members.length} enrolled students • Shift: {group.shift} • {group.courseType || 'New Course'}
          </p>
        </div>

        {broadcastSentToast && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            <span className="font-bold text-xs">
              Notice broadcasted successfully to all {group.members.length} students!
            </span>
          </div>
        )}

        {/* Quick Action Buttons Bar */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 p-3.5 bg-slate-50 border border-slate-200 rounded-2xl">
          <button
            type="button"
            onClick={handleOpenWhatsAppBroadcast}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-700 shadow transition-colors cursor-pointer"
          >
            <MessageCircle className="w-4 h-4" />
            <span>
              {copiedWhatsAppText ? 'Copied & Opening WhatsApp...' : 'Launch WhatsApp Group Notice'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopySMSNumbers}
            className="flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl font-bold text-xs text-slate-800 bg-white hover:bg-slate-100 border border-slate-200 shadow-xs transition-colors cursor-pointer"
          >
            <Copy className="w-4 h-4 text-blue-600" />
            <span>
              {copiedSMSList
                ? `Copied ${group.members.length} Numbers!`
                : `Copy ${group.members.length} Numbers for SMS Broadcast`}
            </span>
          </button>
        </div>

        {/* In-App Broadcast Form */}
        <form onSubmit={handleSendInApp} className="space-y-3.5 p-4 rounded-2xl border border-slate-200 bg-white">
          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center justify-between">
            <span>Compose In-App Notice & Alert</span>
            <span className="text-[10px] text-slate-400 font-normal">Pushed to Student Dashboard</span>
          </h4>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Notice Headline / Topic *</label>
            <input
              type="text"
              required
              placeholder="e.g. Revised Exam Routine, Sunday Special Numerical Class, Room Change"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block font-bold text-slate-700 mb-1">Notice Content / Instructions *</label>
            <textarea
              required
              rows={3}
              placeholder="Enter exact timing, classroom or Zoom meeting link, preparation guidelines, and required books..."
              value={broadcastText}
              onChange={(e) => setBroadcastText(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-bold text-slate-700 mb-1">Urgency Priority</label>
              <select
                value={urgency}
                onChange={(e) => setUrgency(e.target.value as any)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-medium"
              >
                <option value="Normal">Normal Announcement</option>
                <option value="Important">Important Class Update</option>
                <option value="Urgent / Exam Alert">Urgent / Exam Alert (High Priority)</option>
              </select>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">Sender Tag</label>
              <input
                type="text"
                value={sentBy}
                onChange={(e) => setSentBy(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl font-bold text-white bg-blue-700 hover:bg-blue-800 transition-colors shadow flex items-center gap-1.5 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              <span>Send Broadcast Notice to Group</span>
            </button>
          </div>
        </form>

        {/* Broadcast History */}
        <div className="space-y-2 pt-2">
          <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center justify-between">
            <span>Recent Broadcast History ({group.broadcasts?.length || 0})</span>
            <span className="text-[10px] text-slate-400">Stored on student feeds</span>
          </h4>

          {(!group.broadcasts || group.broadcasts.length === 0) ? (
            <p className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-slate-400 text-xs">
              No previous broadcasts recorded for this group.
            </p>
          ) : (
            <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
              {sortByDate(group.broadcasts, (b) => b.sentAt, 'desc', { getId: (b) => b.id }).map((b) => (
                <div
                  key={b.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50/70 flex items-start justify-between gap-3 text-xs"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded ${
                          b.urgency === 'Urgent / Exam Alert'
                            ? 'bg-rose-100 text-rose-800'
                            : b.urgency === 'Important'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-blue-100 text-blue-800'
                        }`}
                      >
                        {b.urgency}
                      </span>
                      <span className="text-slate-400 text-[10px]">{b.sentAt}</span>
                      <span className="text-slate-400 text-[10px]">• By {b.sentBy}</span>
                    </div>
                    <p className="font-bold text-slate-900">{b.title}</p>
                    <p className="text-slate-600 line-clamp-2">{b.message}</p>
                  </div>
                  <button
                    onClick={() => onDeleteBroadcast(group.id, b.id)}
                    className="p-1 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    title="Delete notice"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ==========================================
// 3. GROUP MEMBERS MODAL (ADD / BULK / PICK / MOVE)
// ==========================================
const GroupMembersModal: React.FC<{
  group: StudentGroup;
  allGroups: StudentGroup[];
  inquiries: any[];
  mockRegistrations: MockTestRegistration[];
  courses: Course[];
  onClose: () => void;
  onAddMember: (groupId: string, member: Omit<StudentGroupMember, 'id' | 'addedAt'>) => void;
  onBulkAddMembers: (
    groupId: string,
    members: Array<Omit<StudentGroupMember, 'id' | 'addedAt'>>
  ) => void;
  onImportFromInquiries: (groupId: string) => number;
  onRemoveMember: (groupId: string, memberId: string) => void;
  onMoveMember: (fromGroupId: string, memberId: string, toGroupId: string) => void;
  onAssignInquiryToBatch: (inquiryId: string, batchId: string) => void;
  onAssignRegToBatch: (regId: string, batchId: string) => void;
  canEdit?: boolean;
  canDelete?: boolean;
}> = ({
  group,
  allGroups,
  inquiries,
  mockRegistrations,
  courses,
  onClose,
  onAddMember,
  onBulkAddMembers,
  onImportFromInquiries,
  onRemoveMember,
  onMoveMember,
  onAssignInquiryToBatch,
  onAssignRegToBatch,
  canEdit = true,
  canDelete = true,
}) => {
  const [activeTab, setActiveTab] = useState<'list' | 'pick' | 'single' | 'bulk'>('list');
  const [searchMember, setSearchMember] = useState('');
  const [pickSearch, setPickSearch] = useState('');
  const [pickCourseFilter, setPickCourseFilter] = useState<string>(group.courseSlug || 'ALL');
  const [singleName, setSingleName] = useState('');
  const [singlePhone, setSinglePhone] = useState('');
  const [singleRollNo, setSingleRollNo] = useState('');
  const [singleAcademicLevel, setSingleAcademicLevel] = useState(group.academicLevel || '');
  const [bulkText, setBulkText] = useState('');
  const [bulkStatus, setBulkStatus] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  const otherBatches = allGroups.filter((g) => g.id !== group.id);

  // Filter group members (sorted by addedAt newest first)
  const filteredMembers = sortByDate(
    (group.members || []).filter((m) => {
      if (!searchMember.trim()) return true;
      const q = searchMember.toLowerCase();
      return (
        m.fullName.toLowerCase().includes(q) ||
        m.phone.includes(q) ||
        (m.rollNumber && m.rollNumber.toLowerCase().includes(q))
      );
    }),
    (m) => m.addedAt,
    'desc',
    { getId: (m) => m.id }
  );

  // Unified list of Inquiries & Registered Students to pick/assign into this batch
  const pickCandidates = useMemo(() => {
    type Candidate = {
      kind: 'inquiry' | 'reg';
      id: string;
      fullName: string;
      phone: string;
      courseSlug: string;
      courseName: string;
      statusLabel: string;
      batchId?: string;
      batchName?: string;
      ref: string;
      createdAt: string;
    };

    const list: Candidate[] = [];
    const seenKeys = new Set<string>();

    inquiries.forEach((inq) => {
      const key = `${(inq.phone || '').replace(/[^0-9]/g, '')}:${inq.courseSlug}`;
      seenKeys.add(key);
      list.push({
        kind: 'inquiry',
        id: inq.id,
        fullName: inq.fullName,
        phone: inq.phone,
        courseSlug: inq.courseSlug,
        courseName: inq.courseName,
        statusLabel: inq.status || 'New',
        batchId: inq.batchId,
        batchName: inq.batchName,
        ref: inq.referenceNumber,
        createdAt: inq.createdAt,
      });
    });

    mockRegistrations.forEach((reg) => {
      const key = `${(reg.phone || '').replace(/[^0-9]/g, '')}:${reg.courseSlug}`;
      if (seenKeys.has(key)) return;
      list.push({
        kind: 'reg',
        id: reg.id,
        fullName: reg.fullName,
        phone: reg.phone,
        courseSlug: reg.courseSlug,
        courseName: reg.courseName,
        statusLabel: `Mock Reg (${reg.status})`,
        batchId: reg.batchId,
        batchName: reg.batchName,
        ref: reg.referenceNumber,
        createdAt: reg.createdAt,
      });
    });

    return list.filter((c) => {
      if (pickCourseFilter !== 'ALL' && c.courseSlug !== pickCourseFilter) return false;
      if (!pickSearch.trim()) return true;
      const q = pickSearch.toLowerCase();
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.ref.toLowerCase().includes(q) ||
        c.courseName.toLowerCase().includes(q)
      );
    });
  }, [inquiries, mockRegistrations, pickCourseFilter, pickSearch]);

  const handleSingleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!singleName.trim() || !singlePhone.trim()) return;
    onAddMember(group.id, {
      fullName: singleName.trim(),
      phone: singlePhone.trim(),
      rollNumber: singleRollNo.trim() || undefined,
      academicLevel: singleAcademicLevel.trim() || undefined,
      source: 'manual',
    });
    setSingleName('');
    setSinglePhone('');
    setSingleRollNo('');
    setActiveTab('list');
  };

  const handleBulkAdd = () => {
    if (!bulkText.trim()) return;
    const lines = bulkText.split('\n').map((l) => l.trim()).filter(Boolean);
    const parsed: Array<Omit<StudentGroupMember, 'id' | 'addedAt'>> = [];

    lines.forEach((line) => {
      const parts = line.split(/[,;\t]+/).map((p) => p.trim()).filter(Boolean);
      let name = '';
      let phone = '';

      if (parts.length >= 2) {
        if (/^\+?\d[\d\s-]{6,}$/.test(parts[0])) {
          phone = parts[0];
          name = parts.slice(1).join(' ');
        } else {
          name = parts[0];
          phone = parts[1];
        }
      } else {
        const phoneMatch = line.match(/\b(\+?977[- ]?)?[987]\d{7,9}\b/);
        if (phoneMatch) {
          phone = phoneMatch[0];
          name = line.replace(phoneMatch[0], '').replace(/[-:,]/g, '').trim() || 'Enrolled Student';
        } else {
          name = line;
          phone = '98' + Math.floor(10000000 + Math.random() * 90000000);
        }
      }

      if (name && phone) {
        parsed.push({
          fullName: name,
          phone,
          academicLevel: group.academicLevel,
          source: 'bulk',
        });
      }
    });

    if (parsed.length > 0) {
      onBulkAddMembers(group.id, parsed);
      setBulkStatus(`Successfully parsed and added ${parsed.length} student contact(s)!`);
      setBulkText('');
      setTimeout(() => {
        setBulkStatus(null);
        setActiveTab('list');
      }, 1500);
    }
  };

  const handleAutoImportInquiries = () => {
    const importedCount = onImportFromInquiries(group.id);
    setImportStatus(
      importedCount > 0
        ? `Successfully imported ${importedCount} verified student(s) matching ${group.courseName}!`
        : `All verified applicants for ${group.courseName} are already in this group.`
    );
    setTimeout(() => setImportStatus(null), 3500);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-3xl w-full p-6 sm:p-8 shadow-2xl border border-slate-200 relative max-h-[92vh] overflow-y-auto space-y-5 text-xs sm:text-sm">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 text-slate-400 hover:text-slate-700 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-[#12315A] flex items-center gap-2">
              <Users className="w-5 h-5 text-blue-600" />
              <span>Manage Student Batch: {group.name || group.title}</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Total Enrolled in Batch: <strong>{group.members.length}</strong> students •{' '}
              <span className="font-semibold text-blue-700">
                {group.courseName} • {group.shift} Shift
              </span>
            </p>
          </div>

          {canEdit && (
            <button
              type="button"
              onClick={handleAutoImportInquiries}
              className="px-3 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-colors shadow flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>1-Click Sync Enrolled Inquiries</span>
            </button>
          )}
        </div>

        {importStatus && (
          <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{importStatus}</span>
          </div>
        )}

        {/* Tab switcher: Student List vs Pick Students vs Add Single vs Bulk Paste */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-2 flex-wrap">
          <button
            onClick={() => setActiveTab('list')}
            className={`px-3.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
              activeTab === 'list'
                ? 'bg-[#12315A] text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            Enrolled Students ({group.members.length})
          </button>
          {canEdit && (
            <>
              <button
                onClick={() => setActiveTab('pick')}
                className={`px-3.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  activeTab === 'pick'
                    ? 'bg-[#12315A] text-white shadow-xs'
                    : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100 border border-indigo-200'
                }`}
              >
                Pick Students (Inquiries & Registered)
              </button>
              <button
                onClick={() => setActiveTab('single')}
                className={`px-3.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  activeTab === 'single'
                    ? 'bg-[#12315A] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                + Add Single Student
              </button>
              <button
                onClick={() => setActiveTab('bulk')}
                className={`px-3.5 py-1.5 rounded-lg font-bold text-xs transition-all cursor-pointer ${
                  activeTab === 'bulk'
                    ? 'bg-[#12315A] text-white shadow-xs'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                Bulk Paste Numbers & Names
              </button>
            </>
          )}
        </div>

        {/* SUBTAB 1: MEMBERS LIST */}
        {activeTab === 'list' && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search students by name, roll no, or phone number..."
                  value={searchMember}
                  onChange={(e) => setSearchMember(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/70"
                />
              </div>
              <span className="text-[11px] text-slate-500 whitespace-nowrap">
                Showing {filteredMembers.length} of {group.members.length}
              </span>
            </div>

            {filteredMembers.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 text-xs space-y-2">
                <Users className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="font-semibold text-slate-600">No students found</p>
                <p className="text-[11px]">Use "Pick Students", "+ Add Single Student", or "Bulk Paste Numbers" above to assign students to this batch.</p>
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden max-h-80 overflow-y-auto bg-white">
                {filteredMembers.map((m) => {
                  const cleanedDigits = m.phone.replace(/[^0-9]/g, '');
                  const waNumber = cleanedDigits.startsWith('977') ? cleanedDigits : `977${cleanedDigits}`;
                  return (
                    <div
                      key={m.id}
                      className="p-3 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-slate-900 truncate">{m.fullName}</span>
                          {m.rollNumber && (
                            <span className="text-[10px] font-mono bg-blue-50 text-blue-700 px-1.5 py-0.2 rounded border border-blue-200">
                              {m.rollNumber}
                            </span>
                          )}
                          {m.source && (
                            <span className="text-[9px] uppercase px-1.5 py-0.2 rounded bg-slate-100 text-slate-500">
                              {m.source}
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500 font-mono">
                          {m.phone} • Added {m.addedAt}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
                        {canEdit && otherBatches.length > 0 && (
                          <select
                            value=""
                            onChange={(e) => {
                              const destId = e.target.value;
                              if (!destId) return;
                              const dest = otherBatches.find((b) => b.id === destId);
                              onMoveMember(group.id, m.id, destId);
                              setImportStatus(
                                `Moved ${m.fullName} to batch "${dest?.name || dest?.title}".`
                              );
                              setTimeout(() => setImportStatus(null), 3000);
                            }}
                            className="px-2 py-1 rounded-lg text-[10px] font-bold text-indigo-800 bg-indigo-50 border border-indigo-200 max-w-[140px] cursor-pointer focus:outline-none"
                            title="Transfer student to another batch"
                          >
                            <option value="">Move to batch...</option>
                            {otherBatches.map((b) => (
                              <option key={b.id} value={b.id}>
                                {b.name || b.title}
                              </option>
                            ))}
                          </select>
                        )}

                        <a
                          href={`https://wa.me/${waNumber}`}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2 py-1 rounded-lg text-[10px] font-bold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 flex items-center gap-1 cursor-pointer"
                          title="Chat on WhatsApp"
                        >
                          <MessageCircle className="w-3 h-3 text-emerald-600" />
                          <span>WhatsApp</span>
                        </a>

                        <a
                          href={`tel:${m.phone}`}
                          className="px-2 py-1 rounded-lg text-[10px] font-bold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 flex items-center gap-1 cursor-pointer"
                          title="Call Student"
                        >
                          <Phone className="w-3 h-3 text-blue-600" />
                          <span>Call</span>
                        </a>

                        {canDelete && (
                          <button
                            onClick={() => {
                              if (confirm(`Remove ${m.fullName} from this batch?`)) {
                                onRemoveMember(group.id, m.id);
                              }
                            }}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                            title="Remove from batch"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 2: PICK STUDENTS FROM INQUIRIES & REGISTERED CANDIDATES */}
        {activeTab === 'pick' && canEdit && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search inquiries or registered candidates by name, mobile, or ref..."
                  value={pickSearch}
                  onChange={(e) => setPickSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-1.5 rounded-xl border border-slate-200 text-xs bg-slate-50/70"
                />
              </div>
              <select
                value={pickCourseFilter}
                onChange={(e) => setPickCourseFilter(e.target.value)}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium bg-white text-slate-700"
              >
                <option value="ALL">All Programs</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.title}
                  </option>
                ))}
              </select>
            </div>

            {pickCandidates.length === 0 ? (
              <div className="p-8 text-center rounded-2xl bg-slate-50 border border-slate-200 text-slate-400 text-xs">
                No matching inquiries or registered students found for the selected course filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl overflow-hidden max-h-80 overflow-y-auto bg-white">
                {pickCandidates.map((cand) => {
                  const isInThisBatch =
                    cand.batchId === group.id ||
                    (group.members || []).some(
                      (m) =>
                        (m.referenceNumber && m.referenceNumber === cand.ref) ||
                        (cand.phone &&
                          m.phone &&
                          m.phone.replace(/[^0-9]/g, '').slice(-10) ===
                            cand.phone.replace(/[^0-9]/g, '').slice(-10))
                    );

                  return (
                    <div
                      key={`${cand.kind}-${cand.id}`}
                      className="p-3 hover:bg-slate-50/80 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-bold text-slate-900">{cand.fullName}</span>
                          <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-1.5 py-0.2 rounded">
                            {cand.phone}
                          </span>
                          <span
                            className={`text-[9px] font-bold uppercase px-1.5 py-0.2 rounded ${
                              cand.statusLabel.includes('Verified')
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-blue-50 text-blue-800'
                            }`}
                          >
                            {cand.statusLabel}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500">
                          {cand.courseName} • Ref: {cand.ref} •{' '}
                          {cand.batchName ? (
                            <span className="font-semibold text-indigo-700">
                              Current Batch: {cand.batchName}
                            </span>
                          ) : (
                            <span className="text-slate-400">Unassigned</span>
                          )}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {isInThisBatch ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>In This Batch</span>
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              if (cand.kind === 'inquiry') {
                                onAssignInquiryToBatch(cand.id, group.id);
                              } else {
                                onAssignRegToBatch(cand.id, group.id);
                              }
                              setImportStatus(
                                `${cand.fullName} assigned to "${group.name || group.title}".`
                              );
                              setTimeout(() => setImportStatus(null), 3000);
                            }}
                            className="px-3 py-1.5 rounded-lg text-[11px] font-bold text-white bg-[#12315A] hover:bg-blue-900 cursor-pointer shadow-2xs"
                          >
                            {cand.batchName ? 'Move Here' : 'Assign to Batch'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* SUBTAB 3: ADD SINGLE STUDENT */}
        {activeTab === 'single' && canEdit && (
          <form onSubmit={handleSingleAdd} className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
              Add Enrolled Student to Batch
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Student Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Ramesh Kumar Adhikari"
                  value={singleName}
                  onChange={(e) => setSingleName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Mobile / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  placeholder="e.g. 9841234567 / 9767648342"
                  value={singlePhone}
                  onChange={(e) => setSinglePhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">Roll / SSS Reg Number</label>
                <input
                  type="text"
                  placeholder="e.g. SSS-BBS-2081-45"
                  value={singleRollNo}
                  onChange={(e) => setSingleRollNo(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">Academic Level / Term</label>
                <input
                  type="text"
                  value={singleAcademicLevel}
                  onChange={(e) => setSingleAcademicLevel(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                />
              </div>
            </div>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('list')}
                className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-white border border-slate-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl font-bold text-white bg-blue-700 hover:bg-blue-800 shadow"
              >
                Add Student to Batch
              </button>
            </div>
          </form>
        )}

        {/* SUBTAB 4: BULK PASTE NUMBERS & NAMES */}
        {activeTab === 'bulk' && canEdit && (
          <div className="space-y-3.5 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider">
                Bulk Paste Student Contact Numbers & Names
              </h4>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Paste student lists directly from Excel, CSV, or WhatsApp exports. Supports formats:
                <code className="text-blue-700 ml-1">Name, 98XXXXXXXX</code> or <code className="text-blue-700">98XXXXXXXX Name</code> (one per line).
              </p>
            </div>

            {bulkStatus && (
              <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold">
                {bulkStatus}
              </div>
            )}

            <div>
              <textarea
                rows={6}
                placeholder={`Ramesh Kumar Adhikari, 9841234567\nSita Sharma, 9801234567\nBikash Thapa, 9812345678\nPooja Shrestha, 9860123456`}
                value={bulkText}
                onChange={(e) => setBulkText(e.target.value)}
                className="w-full p-3 rounded-xl border border-slate-200 bg-white font-mono text-xs focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <span className="text-[11px] text-slate-500">
                {bulkText.trim() ? `${bulkText.split('\n').filter(Boolean).length} line(s) detected` : 'Empty list'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('list')}
                  className="px-4 py-2 rounded-xl font-bold text-slate-600 bg-white border border-slate-200"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleBulkAdd}
                  disabled={!bulkText.trim()}
                  className="px-5 py-2 rounded-xl font-bold text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-50 shadow cursor-pointer"
                >
                  Parse & Add All Students
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
