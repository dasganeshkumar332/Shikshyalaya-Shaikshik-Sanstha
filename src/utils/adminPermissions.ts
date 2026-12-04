import { AdminAccount, AdminPermissionKey, AdminPermissions, UserProfile } from '../types';

export interface AdminPermissionDefinition {
  key: AdminPermissionKey;
  label: string;
  shortLabel: string;
  description: string;
  group: 'sections' | 'actions';
  sensitive?: boolean;
}

export const ADMIN_PERMISSION_DEFINITIONS: AdminPermissionDefinition[] = [
  {
    key: 'manageInquiries',
    label: 'Student Applications & Fee Verification',
    shortLabel: 'Applications',
    description: 'View admission forms, verify payment slips, and enroll students.',
    group: 'sections',
  },
  {
    key: 'manageRegisteredStudents',
    label: 'Mock Exam Registered Students',
    shortLabel: 'Registered Students',
    description: 'View mock test registrations and assign students to batches.',
    group: 'sections',
  },
  {
    key: 'manageBatches',
    label: 'Batches & Student Groups',
    shortLabel: 'Batches',
    description: 'View and manage academic batches, rosters, and batch notices.',
    group: 'sections',
  },
  {
    key: 'manageMaterials',
    label: 'Study Materials & View-Only Videos',
    shortLabel: 'Materials & Videos',
    description: 'Access PDFs, notes, past papers, and recorded video lectures.',
    group: 'sections',
  },
  {
    key: 'manageMockTests',
    label: 'Mock Tests & Answer Evaluation',
    shortLabel: 'Mock Tests',
    description: 'Access live exam clocks, question papers, and student grading.',
    group: 'sections',
  },
  {
    key: 'manageNotices',
    label: 'Notices & Announcements',
    shortLabel: 'Notices',
    description: 'Access institute circulars and targeted batch notices.',
    group: 'sections',
  },
  {
    key: 'manageCourses',
    label: 'Courses & Syllabus',
    shortLabel: 'Courses',
    description: 'View and manage +2, Bachelor, Master, and Loksewa course catalogs.',
    group: 'sections',
  },
  {
    key: 'manageTeachers',
    label: 'Faculty & Teachers',
    shortLabel: 'Teachers',
    description: 'View and manage teacher profiles and subject assignments.',
    group: 'sections',
  },
  {
    key: 'manageSettings',
    label: 'Website Settings & Branding',
    shortLabel: 'Settings',
    description: 'Modify institute contact details, shifts, marquee, and site switches.',
    group: 'sections',
    sensitive: true,
  },
  {
    key: 'manageDatabase',
    label: 'Supabase Cloud Database & SQL',
    shortLabel: 'Database & SQL',
    description: 'Access cloud sync tools, SQL schema, and storage bucket setup.',
    group: 'sections',
    sensitive: true,
  },
  {
    key: 'manageAdmins',
    label: 'Admin Team & Permissions',
    shortLabel: 'Admin Team',
    description: 'Create, edit, suspend, delete admins, and change admin permissions.',
    group: 'sections',
    sensitive: true,
  },
  {
    key: 'canCreateAndEdit',
    label: 'Can Upload, Create & Edit Content',
    shortLabel: 'Upload / Edit',
    description: 'Turn OFF to give View-Only / Read-Only access across allowed sections.',
    group: 'actions',
  },
  {
    key: 'canDelete',
    label: 'Can Delete Records & Files',
    shortLabel: 'Delete',
    description: 'Turn OFF to stop this admin from deleting students, videos, tests, or notices.',
    group: 'actions',
    sensitive: true,
  },
  {
    key: 'canExportData',
    label: 'Can Export CSV & Student Lists',
    shortLabel: 'Export CSV',
    description: 'Allow downloading CSV spreadsheets of applications and students.',
    group: 'actions',
  },
];

export const FULL_ADMIN_PERMISSIONS: AdminPermissions = {
  manageInquiries: true,
  manageRegisteredStudents: true,
  manageBatches: true,
  manageMaterials: true,
  manageMockTests: true,
  manageNotices: true,
  manageCourses: true,
  manageTeachers: true,
  manageSettings: true,
  manageDatabase: true,
  manageAdmins: true,
  canCreateAndEdit: true,
  canDelete: true,
  canExportData: true,
};

export const EMPTY_ADMIN_PERMISSIONS: AdminPermissions = {
  manageInquiries: false,
  manageRegisteredStudents: false,
  manageBatches: false,
  manageMaterials: false,
  manageMockTests: false,
  manageNotices: false,
  manageCourses: false,
  manageTeachers: false,
  manageSettings: false,
  manageDatabase: false,
  manageAdmins: false,
  canCreateAndEdit: false,
  canDelete: false,
  canExportData: false,
};

// Default for newly added co-admins: helpful academic operations without delete/settings/admin/db access
export const DEFAULT_NEW_ADMIN_PERMISSIONS: AdminPermissions = {
  manageInquiries: true,
  manageRegisteredStudents: true,
  manageBatches: true,
  manageMaterials: true,
  manageMockTests: false,
  manageNotices: true,
  manageCourses: false,
  manageTeachers: false,
  manageSettings: false,
  manageDatabase: false,
  manageAdmins: false,
  canCreateAndEdit: true,
  canDelete: false,
  canExportData: false,
};

export interface AdminPermissionPreset {
  id: string;
  label: string;
  permissions: AdminPermissions;
}

export const ADMIN_PERMISSION_PRESETS: AdminPermissionPreset[] = [
  {
    id: 'materials',
    label: 'Materials & Notices Uploader',
    permissions: {
      ...EMPTY_ADMIN_PERMISSIONS,
      manageMaterials: true,
      manageNotices: true,
      canCreateAndEdit: true,
    },
  },
  {
    id: 'admissions',
    label: 'Admissions & Batch Coordinator',
    permissions: {
      ...EMPTY_ADMIN_PERMISSIONS,
      manageInquiries: true,
      manageRegisteredStudents: true,
      manageBatches: true,
      canCreateAndEdit: true,
      canExportData: true,
    },
  },
  {
    id: 'exams',
    label: 'Exam & Grading Coordinator',
    permissions: {
      ...EMPTY_ADMIN_PERMISSIONS,
      manageMockTests: true,
      manageRegisteredStudents: true,
      canCreateAndEdit: true,
    },
  },
  {
    id: 'readonly',
    label: 'View-Only Observer',
    permissions: {
      ...EMPTY_ADMIN_PERMISSIONS,
      manageInquiries: true,
      manageRegisteredStudents: true,
      manageBatches: true,
      manageMaterials: true,
      manageMockTests: true,
      manageNotices: true,
      manageCourses: true,
      manageTeachers: true,
    },
  },
  {
    id: 'full',
    label: 'Full Access',
    permissions: { ...FULL_ADMIN_PERMISSIONS },
  },
];

export function resolveAdminAccountPermissions(
  account?: Partial<AdminAccount> | null
): AdminPermissions {
  if (!account || !account.permissions) {
    // Legacy co-admins without stored permissions retain full access until edited
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  const resolved: AdminPermissions = { ...EMPTY_ADMIN_PERMISSIONS };
  for (const def of ADMIN_PERMISSION_DEFINITIONS) {
    resolved[def.key] = account.permissions[def.key] === true;
  }
  return resolved;
}

export function resolveUserAdminPermissions(user?: UserProfile | null): AdminPermissions {
  if (!user || user.role !== 'admin') {
    return { ...EMPTY_ADMIN_PERMISSIONS };
  }
  if (user.id === 'admin-1' || user.isRootAdmin || !user.permissions) {
    return { ...FULL_ADMIN_PERMISSIONS };
  }
  const resolved: AdminPermissions = { ...EMPTY_ADMIN_PERMISSIONS };
  for (const def of ADMIN_PERMISSION_DEFINITIONS) {
    resolved[def.key] = user.permissions[def.key] === true;
  }
  return resolved;
}

export function countEnabledPermissions(perms: AdminPermissions): {
  enabled: number;
  total: number;
  isFullAccess: boolean;
} {
  const total = ADMIN_PERMISSION_DEFINITIONS.length;
  const enabled = ADMIN_PERMISSION_DEFINITIONS.filter((d) => perms[d.key] === true).length;
  return {
    enabled,
    total,
    isFullAccess: enabled === total,
  };
}

export function summarizeAccountPermissions(account?: Partial<AdminAccount> | null): {
  isFullAccess: boolean;
  enabled: number;
  total: number;
  allowedLabels: string[];
  restrictedLabels: string[];
} {
  const perms = resolveAdminAccountPermissions(account);
  const allowedLabels: string[] = [];
  const restrictedLabels: string[] = [];
  for (const def of ADMIN_PERMISSION_DEFINITIONS) {
    if (perms[def.key]) {
      allowedLabels.push(def.shortLabel);
    } else {
      restrictedLabels.push(def.shortLabel);
    }
  }
  return {
    isFullAccess: restrictedLabels.length === 0,
    enabled: allowedLabels.length,
    total: ADMIN_PERMISSION_DEFINITIONS.length,
    allowedLabels,
    restrictedLabels,
  };
}
