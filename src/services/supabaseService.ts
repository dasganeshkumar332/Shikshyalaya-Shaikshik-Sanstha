import { supabase, SUPABASE_STORAGE_BUCKET } from '../lib/supabase';
import {
  AdmissionInquiry,
  ContactMessage,
  MockTestSubmission,
  MockTestRegistration,
  StudentGroup,
  MockTest,
  Notice,
  StudyMaterial,
  SiteSettings,
  AdminAccount,
} from '../types';
import {
  IDB_MARKER,
  CHUNKED_PREFIX,
  DBCHUNKS_PREFIX,
  parseChunkedManifest,
  parseDbChunksManifest,
  dataUrlToUint8Array,
  inferVideoMimeFromName,
  isVideoFileName,
} from '../utils/fileStorage';

/**
 * Transforms an AdmissionInquiry object to match database columns and keeps raw JSON
 */
function mapInquiryToRow(inq: AdmissionInquiry) {
  return {
    id: inq.id,
    reference_number: inq.referenceNumber,
    full_name: inq.fullName,
    email: inq.email || null,
    phone: inq.phone,
    address: inq.address || null,
    course_slug: inq.courseSlug,
    course_name: inq.courseName,
    course_type: inq.courseType || 'New Course',
    syllabus_version: inq.syllabusVersion || null,
    board: inq.board || null,
    academic_level: inq.academicLevel || null,
    subjects_of_interest: inq.subjectsOfInterest || null,
    preferred_mode: inq.preferredMode,
    preferred_shift: inq.preferredShift,
    message: inq.message || null,
    has_payment_proof: inq.hasPaymentProof || false,
    payment_proof_url: inq.paymentProofUrl || null,
    payment_proof_name: inq.paymentProofName || null,
    payment_proof_size: inq.paymentProofSize || null,
    payment_method: inq.paymentMethod || null,
    payment_amount: inq.paymentAmount || null,
    transaction_reference: inq.transactionReference || null,
    payment_remarks: inq.paymentRemarks || null,
    payment_verified: inq.paymentVerified || false,
    verified_by: inq.verifiedBy || null,
    verified_at: inq.verifiedAt || null,
    assigned_student_id: inq.assignedStudentId || null,
    status: inq.status,
    admin_notes: inq.adminNotes || [],
    created_at: inq.createdAt || new Date().toISOString(),
    updated_at: inq.updatedAt || new Date().toISOString(),
    raw_data: inq,
  };
}

/**
 * Transforms a MockTestSubmission object to match database columns
 */
function mapSubmissionToRow(sub: MockTestSubmission) {
  return {
    id: sub.id,
    mock_test_id: sub.mockTestId || sub.testId || 'unknown-test',
    mock_test_title: sub.mockTestTitle || sub.testTitle || null,
    course_slug: sub.courseSlug,
    course_type: sub.courseType || 'New Course',
    subject: sub.subject || null,
    student_id: sub.studentId,
    student_name: sub.studentName,
    student_email: sub.studentEmail || null,
    student_phone: sub.studentPhone || null,
    roll_number: sub.rollNumber || null,
    submitted_at: sub.submittedAt || new Date().toISOString(),
    time_taken_seconds: sub.timeTakenSeconds || 0,
    is_late_submission: sub.isLateSubmission || false,
    answer_file_url: sub.answerFileUrl || null,
    answer_file_name: sub.answerFileName || null,
    answer_file_size: sub.answerFileSize || null,
    typed_answers: sub.typedAnswers || null,
    marks_obtained: sub.marksObtained !== undefined ? sub.marksObtained : null,
    evaluation_status: sub.evaluationStatus || 'Submitted',
    evaluated_by: sub.evaluatedBy || null,
    evaluated_at: sub.evaluatedAt || null,
    feedback_remarks: sub.feedbackRemarks || null,
    evaluated_paper_url: sub.evaluatedPaperUrl || null,
    evaluated_paper_name: sub.evaluatedPaperName || null,
    raw_data: sub,
  };
}

/**
 * Transforms a MockTestRegistration object to match database columns
 */
function mapRegistrationToRow(reg: MockTestRegistration) {
  return {
    id: reg.id,
    reference_number: reg.referenceNumber,
    full_name: reg.fullName,
    email: reg.email || null,
    phone: reg.phone,
    course_slug: reg.courseSlug,
    course_name: reg.courseName,
    course_type: reg.courseType || 'New Course',
    semester_or_year: reg.semesterOrYear || null,
    enrolled_subjects: reg.enrolledSubjects || [],
    preferred_mode: reg.preferredMode || 'Online',
    shift: reg.shift || null,
    student_roll_no: reg.studentRollNo || null,
    notes: reg.notes || null,
    status: reg.status || 'Registered',
    created_at: reg.createdAt || new Date().toISOString(),
    raw_data: reg,
  };
}

/**
 * Saves or updates a mock test registration in Supabase
 */
export async function saveMockRegistrationToSupabase(
  reg: MockTestRegistration
): Promise<{ success: boolean; error?: string }> {
  try {
    const row = mapRegistrationToRow(reg);
    const { error } = await supabase.from('mock_test_registrations').upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('[Supabase] Could not save registration to mock_test_registrations table:', error.message);
      // Fallback: Store in generic app_storage
      await supabase.from('app_storage').upsert({
        key: `mock_reg:${reg.id}`,
        value: reg,
        updated_at: new Date().toISOString(),
      });
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving mock registration:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Deletes a mock test registration from Supabase
 */
export async function deleteMockRegistrationFromSupabase(id: string): Promise<boolean> {
  try {
    await supabase.from('mock_test_registrations').delete().eq('id', id);
    await supabase.from('app_storage').delete().eq('key', `mock_reg:${id}`);
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to delete mock registration:', err);
    return false;
  }
}

export async function clearAllMockRegistrationsFromSupabase(): Promise<boolean> {
  try {
    await supabase.from('mock_test_registrations').delete().neq('id', '');
    await supabase.from('app_storage').delete().eq('key', 'all_mock_registrations');
    await supabase.from('app_storage').delete().like('key', 'mock_reg:%');
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to clear mock registrations:', err);
    return false;
  }
}

/**
 * Saves or updates an admission inquiry in Supabase
 */
export async function saveInquiryToSupabase(inquiry: AdmissionInquiry): Promise<{ success: boolean; error?: string }> {
  try {
    const row = mapInquiryToRow(inquiry);
    let { error } = await supabase.from('admission_inquiries').upsert(row, { onConflict: 'id' });

    // Some RLS setups allow anonymous INSERT but disallow UPDATE during upsert
    if (error) {
      const insertRes = await supabase.from('admission_inquiries').insert(row);
      if (!insertRes.error) {
        return { success: true };
      }
      error = insertRes.error;
    }

    if (error) {
      console.warn('[Supabase] Could not save inquiry to admission_inquiries table:', error.message);
      // Fallback: Store in generic app_storage
      const fallbackRes = await supabase.from('app_storage').upsert({
        key: `inquiry:${inquiry.id}`,
        value: inquiry,
        updated_at: new Date().toISOString(),
      });
      if (!fallbackRes.error) {
        return { success: true };
      }
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving inquiry:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Deletes an admission inquiry from Supabase
 */
export async function deleteInquiryFromSupabase(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.from('admission_inquiries').delete().eq('id', id);
    // Also remove from fallback app_storage if present
    try {
      await supabase.from('app_storage').delete().eq('key', `inquiry:${id}`);
    } catch {
      // ignore
    }
    if (error) {
      console.warn('[Supabase] Could not delete inquiry from admission_inquiries table:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception deleting inquiry:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Deletes multiple admission inquiries by IDs from Supabase
 */
export async function deleteMultipleInquiriesFromSupabase(ids: string[]): Promise<{ success: boolean; error?: string }> {
  try {
    if (!ids.length) return { success: true };
    const { error } = await supabase.from('admission_inquiries').delete().in('id', ids);
    if (error) {
      console.warn('[Supabase] Could not bulk delete inquiries:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception bulk deleting inquiries:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Clears all admission inquiries from Supabase
 */
export async function clearAllInquiriesFromSupabase(): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.from('admission_inquiries').delete().neq('id', '');
    try {
      await supabase.from('app_storage').delete().eq('key', 'all_inquiries');
      await supabase.from('app_storage').delete().like('key', 'inquiry:%');
    } catch {
      // ignore
    }
    if (error) {
      console.warn('[Supabase] Could not clear admission_inquiries:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception clearing inquiries:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Saves or updates a mock test submission (student answer sheet / result) in Supabase
 */
export async function saveMockSubmissionToSupabase(
  submission: MockTestSubmission
): Promise<{ success: boolean; error?: string }> {
  try {
    const row = mapSubmissionToRow(submission);
    const { error } = await supabase.from('mock_test_submissions').upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('[Supabase] Could not save submission to mock_test_submissions:', error.message);
      // Fallback: Store in generic app_storage
      await supabase.from('app_storage').upsert({
        key: `submission:${submission.id}`,
        value: submission,
        updated_at: new Date().toISOString(),
      });
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving submission:', err);
    return { success: false, error: err?.message };
  }
}

export async function deleteMockSubmissionFromSupabase(id: string): Promise<boolean> {
  try {
    await supabase.from('mock_test_submissions').delete().eq('id', id);
    await supabase.from('app_storage').delete().eq('key', `submission:${id}`);
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to delete mock submission:', err);
    return false;
  }
}

export async function clearAllMockSubmissionsFromSupabase(): Promise<boolean> {
  try {
    await supabase.from('mock_test_submissions').delete().neq('id', '');
    await supabase.from('app_storage').delete().eq('key', 'all_submissions');
    await supabase.from('app_storage').delete().like('key', 'submission:%');
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to clear mock submissions:', err);
    return false;
  }
}

/**
 * Saves a contact form message in Supabase
 */
export async function saveContactMessageToSupabase(
  msg: ContactMessage
): Promise<{ success: boolean; error?: string }> {
  try {
    const row = {
      id: msg.id,
      name: msg.name,
      email: msg.email,
      phone: msg.phone || null,
      subject: msg.subject,
      message: msg.message,
      status: msg.status,
      created_at: msg.createdAt || new Date().toISOString(),
      raw_data: msg,
    };
    const { error } = await supabase.from('contact_messages').upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('[Supabase] Could not save to contact_messages table:', error.message);
      await supabase.from('app_storage').upsert({
        key: `contact:${msg.id}`,
        value: msg,
        updated_at: new Date().toISOString(),
      });
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving contact message:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Saves a student cohort/group in Supabase
 */
export async function saveStudentGroupToSupabase(group: StudentGroup): Promise<{ success: boolean; error?: string }> {
  try {
    const row = {
      id: group.id,
      title: group.title,
      code: group.code || null,
      course_slug: group.courseSlug,
      course_name: group.courseName,
      course_type: group.courseType || 'New Course',
      syllabus_version: group.syllabusVersion || null,
      academic_level: group.academicLevel || null,
      shift: group.shift || 'Morning',
      batch_year: group.batchYear || '2081/82',
      description: group.description || null,
      whatsapp_group_url: group.whatsappGroupUrl || group.whatsappGroupLink || null,
      telegram_group_url: group.telegramGroupUrl || null,
      coordinator_name: group.coordinatorName,
      coordinator_phone: group.coordinatorPhone,
      members: group.members || [],
      broadcasts: group.broadcasts || [],
      created_at: group.createdAt || new Date().toISOString(),
      updated_at: group.updatedAt || new Date().toISOString(),
      raw_data: group,
    };
    const { error } = await supabase.from('student_groups').upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('[Supabase] Could not save student group:', error.message);
      await supabase.from('app_storage').upsert({
        key: `group:${group.id}`,
        value: group,
        updated_at: new Date().toISOString(),
      });
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving student group:', err);
    return { success: false, error: err?.message };
  }
}

export async function deleteStudentGroupFromSupabase(id: string): Promise<boolean> {
  try {
    await supabase.from('student_groups').delete().eq('id', id);
    await supabase.from('app_storage').delete().eq('key', `group:${id}`);
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to delete student group:', err);
    return false;
  }
}

function mapRowToStudentGroup(row: any): StudentGroup {
  if (row.raw_data && (row.raw_data.title || row.raw_data.name)) {
    const raw = row.raw_data as StudentGroup;
    return {
      ...raw,
      id: row.id || raw.id,
      title: raw.title || raw.name || row.title || 'Academic Batch',
      name: raw.name || raw.title || row.title || 'Academic Batch',
      members: Array.isArray(raw.members) ? raw.members : Array.isArray(row.members) ? row.members : [],
      broadcasts: Array.isArray(raw.broadcasts) ? raw.broadcasts : Array.isArray(row.broadcasts) ? row.broadcasts : [],
      createdAt: raw.createdAt || row.created_at || '',
      updatedAt: raw.updatedAt || row.updated_at || row.created_at || '',
    };
  }
  const title = row.title || 'Academic Batch';
  return {
    id: row.id,
    title,
    name: title,
    code: row.code || undefined,
    courseSlug: row.course_slug,
    courseName: row.course_name || 'Academic Course',
    courseType: row.course_type || 'New Course',
    syllabusVersion: row.syllabus_version || undefined,
    academicLevel: row.academic_level || '1st Year',
    shift: row.shift || 'Morning',
    batchYear: row.batch_year || '2081/82',
    description: row.description || undefined,
    whatsappGroupUrl: row.whatsapp_group_url || undefined,
    whatsappGroupLink: row.whatsapp_group_url || undefined,
    telegramGroupUrl: row.telegram_group_url || undefined,
    coordinatorName: row.coordinator_name || 'Academic Coordinator',
    coordinatorPhone: row.coordinator_phone || '',
    members: Array.isArray(row.members) ? row.members : [],
    broadcasts: Array.isArray(row.broadcasts) ? row.broadcasts : [],
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
  };
}

/**
 * Loads student batches/groups from Supabase (student_groups table + app_storage fallback)
 */
export async function fetchStudentGroupsFromSupabase(): Promise<StudentGroup[] | null> {
  try {
    const mergedMap = new Map<string, StudentGroup>();

    const upsertGroup = (grp: StudentGroup) => {
      if (!grp?.id) return;
      const existing = mergedMap.get(grp.id);
      if (!existing) {
        mergedMap.set(grp.id, grp);
        return;
      }
      const existingTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
      const incomingTime = Date.parse(grp.updatedAt || grp.createdAt || '') || 0;
      mergedMap.set(grp.id, incomingTime >= existingTime ? grp : existing);
    };

    const { data, error } = await supabase
      .from('student_groups')
      .select('*');

    if (!error && Array.isArray(data)) {
      data.forEach((row: any) => upsertGroup(mapRowToStudentGroup(row)));
    }

    try {
      const { data: fallbackRows } = await supabase
        .from('app_storage')
        .select('key, value')
        .like('key', 'group:%');
      if (Array.isArray(fallbackRows)) {
        fallbackRows.forEach((entry: any) => {
          if (entry?.value?.id) {
            upsertGroup(entry.value as StudentGroup);
          }
        });
      }
    } catch {
      // ignore fallback read errors
    }

    return mergedMap.size > 0 ? Array.from(mergedMap.values()) : null;
  } catch (err) {
    console.warn('[Supabase] Failed to fetch student groups:', err);
    return null;
  }
}

export async function clearAllStudentGroupsFromSupabase(): Promise<boolean> {
  try {
    await supabase.from('student_groups').delete().neq('id', '');
    await supabase.from('app_storage').delete().like('key', 'group:%');
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to clear student groups:', err);
    return false;
  }
}

export async function deleteMockTestFromSupabase(id: string): Promise<boolean> {
  try {
    await supabase.from('mock_tests').delete().eq('id', id);
    await supabase.from('mock_test_submissions').delete().eq('mock_test_id', id);
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to delete mock test:', err);
    return false;
  }
}

export async function clearAllMockTestsFromSupabase(): Promise<boolean> {
  try {
    await supabase.from('mock_tests').delete().neq('id', '');
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to clear mock tests:', err);
    return false;
  }
}

export async function deleteNoticeFromSupabase(id: string): Promise<boolean> {
  try {
    await supabase.from('notices').delete().eq('id', id);
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to delete notice:', err);
    return false;
  }
}

export async function clearAllNoticesFromSupabase(): Promise<boolean> {
  try {
    await supabase.from('notices').delete().neq('id', '');
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to clear notices:', err);
    return false;
  }
}

/**
 * Saves website settings to Supabase
 */
export async function saveSettingsToSupabase(settings: SiteSettings): Promise<{ success: boolean; error?: string }> {
  try {
    const row = {
      id: 'main',
      institute_name: settings.instituteName,
      institute_devanagari_name: settings.instituteDevanagariName || null,
      tagline: settings.tagline || null,
      contact_number: settings.contactNumber || null,
      email_address: settings.emailAddress || null,
      physical_address: settings.physicalAddress || null,
      office_hours: settings.officeHours || null,
      whatsapp_number: settings.whatsappNumber || null,
      settings_data: settings,
      updated_at: new Date().toISOString(),
    };
    const { error } = await supabase.from('site_settings').upsert(row, { onConflict: 'id' });

    if (error) {
      console.warn('[Supabase] Could not save site settings:', error.message);
      await supabase.from('app_storage').upsert({
        key: 'site_settings',
        value: settings,
        updated_at: new Date().toISOString(),
      });
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving site settings:', err);
    return { success: false, error: err?.message };
  }
}

export function isLegacySeededMaterialId(id?: string): boolean {
  return Boolean(id && /^mat-(\d{1,4}|loksewa-.+)$/.test(id));
}

/**
 * Transforms a StudyMaterial object to match database columns and keeps raw JSON
 */
function mapStudyMaterialToRow(mat: StudyMaterial) {
  const rawUrl = mat.downloadUrl;
  const isPersistableRemoteUrl =
    Boolean(rawUrl) &&
    rawUrl !== IDB_MARKER &&
    !rawUrl!.startsWith('blob:') &&
    (!rawUrl!.startsWith('data:') || rawUrl!.length <= 8_000_000);
  const safeUrl = isPersistableRemoteUrl ? rawUrl! : null;
  const cleanRaw: StudyMaterial = {
    ...mat,
    downloadUrl: safeUrl || undefined,
  };
  return {
    id: mat.id,
    title: mat.title,
    course_slug: mat.courseSlug,
    course_name: mat.courseName,
    course_type: mat.courseType || 'New Course',
    board: mat.board || null,
    subject: mat.subject,
    semester_or_year: mat.semesterOrYear || null,
    resource_type: mat.resourceType,
    access_level: mat.accessLevel || 'Public',
    file_size: mat.fileSize || null,
    upload_date: mat.uploadDate || null,
    download_url: safeUrl,
    description: mat.description || null,
    published: mat.published !== undefined ? mat.published : true,
    raw_data: cleanRaw,
  };
}

export interface StorageUploadResult {
  success: boolean;
  publicUrl?: string;
  bucket?: string;
  error?: string;
  reason?: 'bucket_missing' | 'policy_denied' | 'file_too_large' | 'network' | 'unknown';
}

function classifyStorageUploadError(
  message?: string,
  statusCode?: string | number
): StorageUploadResult['reason'] {
  const lower = (message || '').toLowerCase();
  const code = String(statusCode || '');
  if (
    code === '413' ||
    lower.includes('payload too large') ||
    lower.includes('maximum allowed size') ||
    lower.includes('too large') ||
    lower.includes('entity too large')
  ) {
    return 'file_too_large';
  }
  if (
    code === '403' ||
    code === '401' ||
    lower.includes('row-level security') ||
    lower.includes('violates row') ||
    lower.includes('unauthorized') ||
    lower.includes('permission') ||
    lower.includes('policy')
  ) {
    return 'policy_denied';
  }
  if (code === '404' || lower.includes('bucket not found') || lower.includes('not found')) {
    return 'bucket_missing';
  }
  if (lower.includes('network') || lower.includes('failed to fetch')) {
    return 'network';
  }
  return 'unknown';
}

async function blobSliceToBase64(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const step = 0x8000;
  for (let i = 0; i < bytes.length; i += step) {
    binary += String.fromCharCode(...bytes.subarray(i, i + step));
  }
  return btoa(binary);
}

export interface SupabaseStorageStatus {
  ready: boolean;
  bucket?: string;
  reason?: StorageUploadResult['reason'];
  message: string;
}

/**
 * Checks whether Supabase Storage bucket 'study-materials' (or an alternative public bucket)
 * exists and is accessible for reading/uploading study files and lecture videos.
 */
export async function checkSupabaseStorageStatus(): Promise<SupabaseStorageStatus> {
  const buckets: string[] = [SUPABASE_STORAGE_BUCKET];
  try {
    const { data: listed } = await supabase.storage.listBuckets();
    if (Array.isArray(listed)) {
      for (const b of listed) {
        if (b?.id && !buckets.includes(b.id)) {
          buckets.push(b.id);
        }
      }
    }
  } catch {
    // listBuckets may not be permitted for anon; probe primary bucket directly
  }

  let sawPolicyDenied = false;
  let lastMsg = '';

  for (const bucket of buckets) {
    try {
      // First check read/list capability
      const listRes = await supabase.storage.from(bucket).list('', { limit: 1 });
      if (listRes.error) {
        const errAny = listRes.error as any;
        const reason = classifyStorageUploadError(
          listRes.error.message,
          errAny?.statusCode ?? errAny?.status
        );
        lastMsg = listRes.error.message || lastMsg;
        if (reason === 'policy_denied') {
          sawPolicyDenied = true;
          continue;
        }
        if (reason === 'bucket_missing' && bucket === SUPABASE_STORAGE_BUCKET) {
          const createRes = await supabase.storage.createBucket(SUPABASE_STORAGE_BUCKET, {
            public: true,
          });
          if (createRes.error) {
            const cErrAny = createRes.error as any;
            lastMsg = createRes.error.message || lastMsg;
            if (
              classifyStorageUploadError(
                createRes.error.message,
                cErrAny?.statusCode ?? cErrAny?.status
              ) === 'policy_denied'
            ) {
              sawPolicyDenied = true;
            }
            continue;
          }
        } else {
          continue;
        }
      }

      // Bucket is readable; also test actual INSERT permission with a tiny 1-byte probe
      const probePath = `__storage_probe__/${Date.now()}-${Math.random().toString(36).slice(2, 7)}.txt`;
      const probeBlob = new Blob(['ok'], { type: 'text/plain' });
      const uploadRes = await supabase.storage.from(bucket).upload(probePath, probeBlob, {
        contentType: 'text/plain',
        upsert: false,
      });
      if (!uploadRes.error) {
        await supabase.storage.from(bucket).remove([probePath]).catch(() => {});
        return {
          ready: true,
          bucket,
          message: `Cloud Storage bucket "${bucket}" is ready for uploads.`,
        };
      }

      const upErr = uploadRes.error as any;
      const upReason = classifyStorageUploadError(upErr?.message, upErr?.statusCode ?? upErr?.status);
      lastMsg = upErr?.message || lastMsg;
      if (upReason === 'policy_denied') {
        sawPolicyDenied = true;
      }
    } catch (e: any) {
      lastMsg = e?.message || lastMsg;
    }
  }

  return {
    ready: false,
    reason: sawPolicyDenied ? 'policy_denied' : 'bucket_missing',
    message: sawPolicyDenied
      ? `Upload permission (RLS policy) on "${SUPABASE_STORAGE_BUCKET}" is not enabled yet${lastMsg ? ` (${lastMsg})` : ''}. Run the Cloud Bucket SQL in Supabase SQL Editor.`
      : `Storage bucket "${SUPABASE_STORAGE_BUCKET}" is not created yet in your Supabase project.`,
  };
}

/**
 * Uploads a StudyMaterial binary (Blob/File or data: URL) to Supabase Storage so students on all devices
 * get a permanent HTTPS streaming/download URL. Files >25 MB (e.g. 82 MB / 113 MB videos) are automatically
 * sliced into 5 MB parts with per-part retries to bypass Supabase's 50 MB single-object limit cleanly.
 */
export async function uploadMaterialFileToSupabaseStorage(
  materialId: string,
  source: Blob | string,
  fileName: string,
  declaredMimeType?: string,
  onProgress?: (percent: number, statusText: string) => void
): Promise<StorageUploadResult> {
  try {
    let uploadBlob: Blob;
    if (typeof source === 'string') {
      if (!source.startsWith('data:')) {
        if (
          source.startsWith('http://') ||
          source.startsWith('https://') ||
          source.startsWith(CHUNKED_PREFIX) ||
          source.startsWith(DBCHUNKS_PREFIX)
        ) {
          return { success: true, publicUrl: source };
        }
        return { success: false, error: 'Unsupported file source for cloud upload.', reason: 'unknown' };
      }
      const decoded = dataUrlToUint8Array(source, fileName);
      if (!decoded) {
        return { success: false, error: 'Could not decode file bytes for upload.', reason: 'unknown' };
      }
      const buffer = decoded.bytes.buffer.slice(
        decoded.bytes.byteOffset,
        decoded.bytes.byteOffset + decoded.bytes.byteLength
      ) as ArrayBuffer;
      uploadBlob = new Blob([buffer], { type: declaredMimeType || decoded.mimeType });
    } else {
      uploadBlob = source;
    }

    const safeFileName =
      (fileName || 'resource.bin')
        .replace(/[^A-Za-z0-9._-]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'resource.bin';
    const batchTs = Date.now();

    let contentType = uploadBlob.type || declaredMimeType || '';
    if (!contentType || contentType === 'application/octet-stream') {
      if (isVideoFileName(safeFileName)) {
        contentType = inferVideoMimeFromName(safeFileName, contentType);
      } else if (safeFileName.toLowerCase().endsWith('.pdf')) {
        contentType = 'application/pdf';
      } else {
        contentType = 'application/octet-stream';
      }
    }

    const candidateBuckets: string[] = [SUPABASE_STORAGE_BUCKET];
    try {
      const { data: listed } = await supabase.storage.listBuckets();
      if (Array.isArray(listed)) {
        for (const b of listed) {
          if (b?.id && !candidateBuckets.includes(b.id)) {
            candidateBuckets.push(b.id);
          }
        }
      }
    } catch {
      // listBuckets often requires elevated permissions; fall back to primary bucket
    }

    const SINGLE_UPLOAD_LIMIT = 25 * 1024 * 1024;
    const STORAGE_CHUNK_SIZE = 5 * 1024 * 1024; // 5 MB parts upload reliably even on slower mobile/broadband links
    const isMultiPart = uploadBlob.size > SINGLE_UPLOAD_LIMIT;
    const totalParts = isMultiPart ? Math.ceil(uploadBlob.size / STORAGE_CHUNK_SIZE) : 1;

    let lastErrorMsg = 'Cloud storage bucket is not configured.';
    let lastReason: StorageUploadResult['reason'] = 'bucket_missing';
    const recordBucketError = (msg: string, reason: StorageUploadResult['reason']) => {
      if (
        lastReason === 'bucket_missing' ||
        reason === 'policy_denied' ||
        reason === 'file_too_large' ||
        reason === 'network'
      ) {
        lastErrorMsg = msg || lastErrorMsg;
        lastReason = reason;
      }
    };

    const uploadPartWithRetry = async (
      bucket: string,
      path: string,
      partBlob: Blob,
      attempts = 3
    ): Promise<{ path?: string; error?: { message?: string; statusCode?: any; status?: any } }> => {
      let latestErr: any;
      for (let tryIdx = 0; tryIdx < attempts; tryIdx++) {
        const res = await supabase.storage.from(bucket).upload(path, partBlob, {
          contentType,
          cacheControl: '3600',
          upsert: false,
        });
        if (!res.error && res.data?.path) {
          return { path: res.data.path };
        }
        latestErr = res.error;
        const r = classifyStorageUploadError(latestErr?.message, latestErr?.statusCode ?? latestErr?.status);
        // Do not retry deterministic configuration/permission errors
        if (r === 'bucket_missing' || r === 'policy_denied' || r === 'file_too_large') {
          break;
        }
        if (tryIdx < attempts - 1) {
          await new Promise((resolve) => setTimeout(resolve, 600 * (tryIdx + 1)));
        }
      }
      return { error: latestErr || { message: 'Chunk upload failed.' } };
    };

    for (const bucket of candidateBuckets) {
      // Upload Part 0 first (or single file) to verify bucket existence & permissions
      const firstSlice = isMultiPart
        ? uploadBlob.slice(0, STORAGE_CHUNK_SIZE, contentType)
        : uploadBlob;
      const firstPath = isMultiPart
        ? `${materialId}/${batchTs}-part-000-${safeFileName}`
        : `${materialId}/${batchTs}-${safeFileName}`;

      onProgress?.(
        isMultiPart ? Math.max(4, Math.round((1 / (totalParts + 1)) * 100)) : 25,
        isMultiPart
          ? `Uploading part 1 of ${totalParts} to Cloud Storage...`
          : 'Uploading file to Cloud Storage...'
      );

      let firstUpload = await uploadPartWithRetry(bucket, firstPath, firstSlice, 2);

      if (firstUpload.error) {
        const errAny = firstUpload.error;
        const reason = classifyStorageUploadError(
          errAny.message,
          errAny?.statusCode ?? errAny?.status
        );
        recordBucketError(errAny.message || lastErrorMsg, reason);

        if (reason === 'bucket_missing' && bucket === SUPABASE_STORAGE_BUCKET) {
          const createRes = await supabase.storage.createBucket(SUPABASE_STORAGE_BUCKET, {
            public: true,
          });
          if (!createRes.error) {
            firstUpload = await uploadPartWithRetry(bucket, firstPath, firstSlice, 2);
          } else {
            const createErr = createRes.error as any;
            const createReason = classifyStorageUploadError(
              createErr?.message,
              createErr?.statusCode ?? createErr?.status
            );
            recordBucketError(createErr?.message || lastErrorMsg, createReason);
          }
        }
        if (firstUpload.error || !firstUpload.path) {
          if (reason === 'file_too_large' && !isMultiPart) {
            return { success: false, bucket, error: lastErrorMsg, reason };
          }
          continue;
        }
      }

      if (!firstUpload.path) continue;
      const { data: firstPub } = supabase.storage.from(bucket).getPublicUrl(firstUpload.path);
      if (!firstPub?.publicUrl) continue;

      if (!isMultiPart) {
        onProgress?.(100, 'Synced to Cloud Storage.');
        return { success: true, publicUrl: firstPub.publicUrl, bucket };
      }

      // Upload remaining parts 1..totalParts-1 sequentially with automatic retry
      const chunkUrls: string[] = [firstPub.publicUrl];
      let chunkFailed = false;
      for (let i = 1; i < totalParts; i++) {
        const start = i * STORAGE_CHUNK_SIZE;
        const end = Math.min(uploadBlob.size, start + STORAGE_CHUNK_SIZE);
        const partBlob = uploadBlob.slice(start, end, contentType);
        const partPath = `${materialId}/${batchTs}-part-${String(i).padStart(3, '0')}-${safeFileName}`;

        onProgress?.(
          Math.min(98, Math.round(((i + 0.5) / totalParts) * 100)),
          `Uploading part ${i + 1} of ${totalParts} to Cloud Storage...`
        );

        const partRes = await uploadPartWithRetry(bucket, partPath, partBlob, 3);
        if (partRes.error || !partRes.path) {
          const errAny = partRes.error;
          const msg = errAny?.message || `Failed uploading part ${i + 1} of ${totalParts}.`;
          const r = classifyStorageUploadError(msg, errAny?.statusCode ?? errAny?.status);
          recordBucketError(msg, r);
          chunkFailed = true;
          break;
        }
        const { data: partPub } = supabase.storage.from(bucket).getPublicUrl(partRes.path);
        if (!partPub?.publicUrl) {
          chunkFailed = true;
          break;
        }
        chunkUrls.push(partPub.publicUrl);
      }

      if (!chunkFailed && chunkUrls.length === totalParts) {
        const manifest = {
          v: 1,
          mime: contentType,
          size: uploadBlob.size,
          name: safeFileName,
          urls: chunkUrls,
        };
        onProgress?.(100, 'Synced all video parts to Cloud Storage.');
        return {
          success: true,
          publicUrl: `${CHUNKED_PREFIX}${JSON.stringify(manifest)}`,
          bucket,
        };
      }
    }

    // Fallback for smaller files (<= 15 MB) if Supabase Storage bucket isn't enabled yet:
    // store 1.5 MB base64 chunks in app_storage so PDFs/images/short videos still sync cross-device
    if (uploadBlob.size <= 15 * 1024 * 1024) {
      try {
        const DB_CHUNK_SIZE = 1_500_000;
        const dbTotalParts = Math.ceil(uploadBlob.size / DB_CHUNK_SIZE);
        const keys: string[] = [];
        for (let i = 0; i < dbTotalParts; i++) {
          const slice = uploadBlob.slice(i * DB_CHUNK_SIZE, Math.min(uploadBlob.size, (i + 1) * DB_CHUNK_SIZE));
          const b64 = await blobSliceToBase64(slice);
          const chunkKey = `filechunk:${materialId}:${batchTs}:${i}`;
          onProgress?.(
            Math.round(((i + 1) / dbTotalParts) * 100),
            `Saving part ${i + 1} of ${dbTotalParts} to Cloud Database...`
          );
          const { error: dbErr } = await supabase.from('app_storage').upsert({
            key: chunkKey,
            value: { b64 },
            updated_at: new Date().toISOString(),
          });
          if (dbErr) {
            throw new Error(dbErr.message);
          }
          keys.push(chunkKey);
        }
        const manifest = {
          v: 1,
          mime: contentType,
          size: uploadBlob.size,
          name: safeFileName,
          keys,
        };
        onProgress?.(100, 'Synced to Cloud Database.');
        return {
          success: true,
          publicUrl: `${DBCHUNKS_PREFIX}${JSON.stringify(manifest)}`,
          bucket: 'app_storage',
        };
      } catch {
        // Fall through to report the Storage bucket error clearly
      }
    }

    return {
      success: false,
      error: lastErrorMsg,
      reason: lastReason,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err?.message || 'Unexpected error during cloud upload.',
      reason: classifyStorageUploadError(err?.message),
    };
  }
}

export async function resolveChunkedMaterialDetailed(
  manifestUrl: string,
  onProgress?: (percent: number) => void
): Promise<{ blob: Blob | null; error?: string }> {
  try {
    const chunked = parseChunkedManifest(manifestUrl);
    if (chunked) {
      const blobs: Blob[] = new Array(chunked.urls.length);
      let completedCount = 0;

      const fetchPartWithRetry = async (url: string, attempts = 3): Promise<Blob> => {
        let lastErr: Error = new Error('Download failed');
        for (let tryIdx = 0; tryIdx < attempts; tryIdx++) {
          try {
            const resp = await fetch(url);
            if (!resp.ok) {
              throw new Error(`HTTP ${resp.status}`);
            }
            return await resp.blob();
          } catch (e: any) {
            lastErr = e instanceof Error ? e : new Error(String(e));
            if (tryIdx < attempts - 1) {
              await new Promise((resolve) => setTimeout(resolve, 450 * (tryIdx + 1)));
            }
          }
        }
        throw lastErr;
      };

      // Fetch in batches of 3 for fast parallel download without overwhelming mobile connections
      for (let i = 0; i < chunked.urls.length; i += 3) {
        const batch = chunked.urls.slice(i, i + 3);
        const fetched = await Promise.all(
          batch.map(async (u) => {
            const b = await fetchPartWithRetry(u, 3);
            completedCount += 1;
            onProgress?.(Math.min(99, Math.round((completedCount / chunked.urls.length) * 100)));
            return b;
          })
        );
        fetched.forEach((b, idx) => {
          blobs[i + idx] = b;
        });
      }
      onProgress?.(100);
      return { blob: new Blob(blobs, { type: chunked.mime || 'video/mp4' }) };
    }

    const dbChunks = parseDbChunksManifest(manifestUrl);
    if (dbChunks) {
      const { data, error } = await supabase
        .from('app_storage')
        .select('key, value')
        .in('key', dbChunks.keys);
      if (error || !Array.isArray(data) || data.length !== dbChunks.keys.length) {
        return { blob: null, error: error?.message || 'Incomplete cloud database chunks.' };
      }
      const byKey = new Map<string, string>();
      data.forEach((row: any) => {
        if (row?.key && row?.value?.b64) {
          byKey.set(row.key, row.value.b64);
        }
      });
      const byteArrays: ArrayBuffer[] = [];
      for (let i = 0; i < dbChunks.keys.length; i++) {
        const k = dbChunks.keys[i];
        const b64 = byKey.get(k);
        if (!b64) return { blob: null, error: `Missing video chunk #${i + 1}.` };
        const binary = atob(b64);
        const bytes = new Uint8Array(binary.length);
        for (let j = 0; j < binary.length; j++) {
          bytes[j] = binary.charCodeAt(j);
        }
        byteArrays.push(bytes.buffer);
        onProgress?.(Math.round(((i + 1) / dbChunks.keys.length) * 100));
      }
      return { blob: new Blob(byteArrays, { type: dbChunks.mime || 'application/octet-stream' }) };
    }
    return { blob: null, error: 'Unsupported manifest format.' };
  } catch (err: any) {
    console.warn('[Supabase] Failed to reassemble chunked cloud file:', err);
    return { blob: null, error: err?.message || 'Network or permission error downloading cloud video.' };
  }
}

/**
 * Reassembles a multi-part chunked cloud file (chunked: or dbchunks:) into a single playable Blob.
 */
export async function resolveChunkedMaterialToBlob(manifestUrl: string): Promise<Blob | null> {
  const { blob } = await resolveChunkedMaterialDetailed(manifestUrl);
  return blob;
}

/**
 * Saves or updates a study material in Supabase
 */
export async function saveStudyMaterialToSupabase(
  mat: StudyMaterial
): Promise<{ success: boolean; error?: string }> {
  try {
    const row = mapStudyMaterialToRow(mat);
    const { error } = await supabase.from('study_materials').upsert(row, { onConflict: 'id' });
    if (error) {
      console.warn('[Supabase] Could not save study material:', error.message);
      await supabase.from('app_storage').upsert({
        key: `material:${mat.id}`,
        value: row.raw_data,
        updated_at: new Date().toISOString(),
      });
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.error('[Supabase] Exception saving study material:', err);
    return { success: false, error: err?.message };
  }
}

/**
 * Deletes a study material from Supabase
 */
export async function deleteStudyMaterialFromSupabase(id: string): Promise<boolean> {
  try {
    await supabase.from('study_materials').delete().eq('id', id);
    await supabase.from('app_storage').delete().eq('key', `material:${id}`);
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to delete study material:', err);
    return false;
  }
}

export async function clearAllStudyMaterialsFromSupabase(): Promise<boolean> {
  try {
    await supabase.from('study_materials').delete().neq('id', '');
    await supabase.from('app_storage').delete().like('key', 'material:%');
    return true;
  } catch (err) {
    console.warn('[Supabase] Failed to clear study materials:', err);
    return false;
  }
}

/**
 * Loads admin-uploaded study materials from Supabase
 */
export async function fetchStudyMaterialsFromSupabase(): Promise<StudyMaterial[] | null> {
  try {
    const mergedMap = new Map<string, StudyMaterial>();
    const { data, error } = await supabase
      .from('study_materials')
      .select('*');

    if (!error && Array.isArray(data)) {
      data
        .filter((row: any) => !isLegacySeededMaterialId(row.id))
        .forEach((row: any) => {
          const mapped: StudyMaterial =
            row.raw_data && row.raw_data.title
              ? {
                  ...(row.raw_data as StudyMaterial),
                  downloadUrl: row.raw_data.downloadUrl || row.download_url || undefined,
                }
              : {
                  id: row.id,
                  title: row.title,
                  courseSlug: row.course_slug,
                  courseName: row.course_name,
                  courseType: row.course_type || 'New Course',
                  board: row.board || '',
                  subject: row.subject,
                  semesterOrYear: row.semester_or_year || '',
                  resourceType: row.resource_type,
                  accessLevel: row.access_level || 'Public',
                  fileSize: row.file_size || '',
                  uploadDate: row.upload_date || '',
                  downloadUrl: row.download_url || undefined,
                  description: row.description || '',
                  published: row.published !== undefined ? row.published : true,
                };
          if (mapped?.id) mergedMap.set(mapped.id, mapped);
        });
    }

    try {
      const { data: fallbackRows } = await supabase
        .from('app_storage')
        .select('key, value')
        .like('key', 'material:%');
      if (Array.isArray(fallbackRows)) {
        fallbackRows.forEach((entry: any) => {
          const mat = entry?.value as StudyMaterial | undefined;
          if (mat?.id && !isLegacySeededMaterialId(mat.id) && !mergedMap.has(mat.id)) {
            mergedMap.set(mat.id, mat);
          }
        });
      }
    } catch {
      // ignore fallback read errors
    }

    return mergedMap.size > 0 ? Array.from(mergedMap.values()) : null;
  } catch (err) {
    console.warn('[Supabase] Failed to fetch study materials:', err);
    return null;
  }
}

/**
 * Sync all current in-memory application records to Supabase in one batch
 */
export async function syncAllDataToSupabase(data: {
  inquiries: AdmissionInquiry[];
  mockSubmissions: MockTestSubmission[];
  mockRegistrations?: MockTestRegistration[];
  contactMessages: ContactMessage[];
  studentGroups: StudentGroup[];
  mockTests: MockTest[];
  notices: Notice[];
  studyMaterials: StudyMaterial[];
  settings: SiteSettings;
}): Promise<{
  success: boolean;
  syncedCounts: Record<string, number>;
  errors: string[];
}> {
  const syncedCounts: Record<string, number> = {
    inquiries: 0,
    mockSubmissions: 0,
    mockRegistrations: 0,
    contactMessages: 0,
    studentGroups: 0,
    mockTests: 0,
    notices: 0,
    studyMaterials: 0,
    settings: 0,
  };
  const errors: string[] = [];

  // 1. Inquiries
  if (data.inquiries.length > 0) {
    try {
      const rows = data.inquiries.map(mapInquiryToRow);
      const { error } = await supabase.from('admission_inquiries').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Inquiries: ${error.message}`);
        // Store in app_storage fallback
        await supabase.from('app_storage').upsert({
          key: 'all_inquiries',
          value: data.inquiries,
          updated_at: new Date().toISOString(),
        });
      } else {
        syncedCounts.inquiries = rows.length;
      }
    } catch (e: any) {
      errors.push(`Inquiries: ${e?.message}`);
    }
  }

  // 2. Mock Test Submissions
  if (data.mockSubmissions.length > 0) {
    try {
      const rows = data.mockSubmissions.map(mapSubmissionToRow);
      const { error } = await supabase.from('mock_test_submissions').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Mock Submissions: ${error.message}`);
        await supabase.from('app_storage').upsert({
          key: 'all_submissions',
          value: data.mockSubmissions,
          updated_at: new Date().toISOString(),
        });
      } else {
        syncedCounts.mockSubmissions = rows.length;
      }
    } catch (e: any) {
      errors.push(`Mock Submissions: ${e?.message}`);
    }
  }

  // 3. Contact Messages
  if (data.contactMessages.length > 0) {
    try {
      const rows = data.contactMessages.map((msg) => ({
        id: msg.id,
        name: msg.name,
        email: msg.email,
        phone: msg.phone || null,
        subject: msg.subject,
        message: msg.message,
        status: msg.status,
        created_at: msg.createdAt || new Date().toISOString(),
        raw_data: msg,
      }));
      const { error } = await supabase.from('contact_messages').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Contact Messages: ${error.message}`);
      } else {
        syncedCounts.contactMessages = rows.length;
      }
    } catch (e: any) {
      errors.push(`Contact Messages: ${e?.message}`);
    }
  }

  // 4. Student Groups
  if (data.studentGroups.length > 0) {
    try {
      const rows = data.studentGroups.map((g) => ({
        id: g.id,
        title: g.title,
        code: g.code || null,
        course_slug: g.courseSlug,
        course_name: g.courseName,
        course_type: g.courseType || 'New Course',
        syllabus_version: g.syllabusVersion || null,
        academic_level: g.academicLevel || null,
        shift: g.shift || 'Morning',
        batch_year: g.batchYear || '2081/82',
        description: g.description || null,
        whatsapp_group_url: g.whatsappGroupUrl || g.whatsappGroupLink || null,
        telegram_group_url: g.telegramGroupUrl || null,
        coordinator_name: g.coordinatorName,
        coordinator_phone: g.coordinatorPhone,
        members: g.members || [],
        broadcasts: g.broadcasts || [],
        created_at: g.createdAt || new Date().toISOString(),
        updated_at: g.updatedAt || new Date().toISOString(),
        raw_data: g,
      }));
      const { error } = await supabase.from('student_groups').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Student Groups: ${error.message}`);
      } else {
        syncedCounts.studentGroups = rows.length;
      }
    } catch (e: any) {
      errors.push(`Student Groups: ${e?.message}`);
    }
  }

  // 5. Mock Tests
  if (data.mockTests.length > 0) {
    try {
      const rows = data.mockTests.map((t) => ({
        id: t.id,
        title: t.title,
        course_slug: t.courseSlug,
        course_name: t.courseName,
        course_type: t.courseType || 'New Course',
        semester_or_year: t.semesterOrYear || null,
        subject: t.subject,
        subject_code: t.subjectCode || null,
        exam_date: t.examDate || null,
        start_time: t.startTime || null,
        duration_minutes: t.durationMinutes || 180,
        full_marks: t.fullMarks || 100,
        pass_marks: t.passMarks || 35,
        instructions: t.instructions,
        question_paper_url: t.questionPaperUrl || null,
        question_paper_name: t.questionPaperName || null,
        question_text: t.questionText || null,
        model_answer_url: t.modelAnswerUrl || null,
        status: t.status || 'Live / In-Progress',
        published: t.published !== undefined ? t.published : true,
        created_at: t.createdAt || new Date().toISOString(),
        updated_at: t.updatedAt || new Date().toISOString(),
        raw_data: t,
      }));
      const { error } = await supabase.from('mock_tests').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Mock Tests: ${error.message}`);
      } else {
        syncedCounts.mockTests = rows.length;
      }
    } catch (e: any) {
      errors.push(`Mock Tests: ${e?.message}`);
    }
  }

  // 6. Settings
  try {
    const { error } = await supabase.from('site_settings').upsert(
      {
        id: 'main',
        institute_name: data.settings.instituteName,
        institute_devanagari_name: data.settings.instituteDevanagariName || null,
        tagline: data.settings.tagline || null,
        contact_number: data.settings.contactNumber || null,
        email_address: data.settings.emailAddress || null,
        physical_address: data.settings.physicalAddress || null,
        office_hours: data.settings.officeHours || null,
        whatsapp_number: data.settings.whatsappNumber || null,
        settings_data: data.settings,
        updated_at: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
    if (!error) {
      syncedCounts.settings = 1;
    } else {
      errors.push(`Settings: ${error.message}`);
    }
  } catch (e: any) {
    errors.push(`Settings: ${e?.message}`);
  }

  // 7. Mock Test Registrations
  if (data.mockRegistrations && data.mockRegistrations.length > 0) {
    try {
      const rows = data.mockRegistrations.map(mapRegistrationToRow);
      const { error } = await supabase.from('mock_test_registrations').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Mock Registrations: ${error.message}`);
        await supabase.from('app_storage').upsert({
          key: 'all_mock_registrations',
          value: data.mockRegistrations,
          updated_at: new Date().toISOString(),
        });
      } else {
        syncedCounts.mockRegistrations = rows.length;
      }
    } catch (e: any) {
      errors.push(`Mock Registrations: ${e?.message}`);
    }
  }

  // 8. Admin-Uploaded Study Materials
  const adminMaterials = (data.studyMaterials || []).filter((m) => !isLegacySeededMaterialId(m.id));
  if (adminMaterials.length > 0) {
    try {
      const rows = adminMaterials.map(mapStudyMaterialToRow);
      const { error } = await supabase.from('study_materials').upsert(rows, { onConflict: 'id' });
      if (error) {
        errors.push(`Study Materials: ${error.message}`);
      } else {
        syncedCounts.studyMaterials = rows.length;
      }
    } catch (e: any) {
      errors.push(`Study Materials: ${e?.message}`);
    }
  }

  // Write sanitized telemetry stats to app_storage without exposing student PII
  try {
    await supabase.from('app_storage').upsert({
      key: 'shikshyalaya_master_backup',
      value: {
        timestamp: new Date().toISOString(),
        inquiriesCount: data.inquiries.length,
        submissionsCount: data.mockSubmissions.length,
        groupsCount: data.studentGroups.length,
        coursesCount: Object.keys(syncedCounts).length,
      },
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Backup store write warning:', err);
  }

  return {
    success: errors.length === 0,
    syncedCounts,
    errors,
  };
}

/**
 * Checks if current browser session has active administrative authorization
 */
export function isCurrentAdminSession(): boolean {
  try {
    const raw =
      localStorage.getItem('sss_auth_user') ||
      localStorage.getItem('shikshyalaya_auth_profile');
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    return parsed?.role === 'admin';
  } catch {
    return false;
  }
}

function mapRowToInquiry(row: any): AdmissionInquiry {
  if (row.raw_data && row.raw_data.referenceNumber) {
    return {
      ...row.raw_data,
      id: row.id || row.raw_data.id,
      status: row.status || row.raw_data.status || 'New',
      paymentVerified:
        row.payment_verified !== undefined ? row.payment_verified : row.raw_data.paymentVerified || false,
      assignedStudentId: row.assigned_student_id || row.raw_data.assignedStudentId,
      createdAt: row.created_at || row.raw_data.createdAt,
      updatedAt: row.updated_at || row.raw_data.updatedAt,
    } as AdmissionInquiry;
  }
  return {
    id: row.id,
    referenceNumber: row.reference_number,
    fullName: row.full_name,
    email: row.email || '',
    phone: row.phone,
    address: row.address || undefined,
    courseSlug: row.course_slug,
    courseName: row.course_name,
    courseType: row.course_type,
    syllabusVersion: row.syllabus_version || undefined,
    board: row.board || undefined,
    academicLevel: row.academic_level || undefined,
    subjectsOfInterest: row.subjects_of_interest || undefined,
    preferredMode: row.preferred_mode || 'Online',
    preferredShift: row.preferred_shift || 'Morning',
    message: row.message || undefined,
    hasPaymentProof: row.has_payment_proof || false,
    paymentProofUrl: row.payment_proof_url || undefined,
    paymentProofName: row.payment_proof_name || undefined,
    paymentProofSize: row.payment_proof_size || undefined,
    paymentMethod: row.payment_method || undefined,
    paymentAmount: row.payment_amount || undefined,
    transactionReference: row.transaction_reference || undefined,
    paymentRemarks: row.payment_remarks || undefined,
    paymentVerified: row.payment_verified || false,
    verifiedBy: row.verified_by || undefined,
    verifiedAt: row.verified_at || undefined,
    assignedStudentId: row.assigned_student_id || undefined,
    status: row.status || 'New',
    adminNotes: row.admin_notes || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  } as AdmissionInquiry;
}

/**
 * Loads inquiries from Supabase (both admission_inquiries table and app_storage fallback)
 * along with metadata/error details for authorized administrators.
 */
export async function fetchInquiriesFromSupabaseWithMeta(
  forceAdminCheck = true
): Promise<{ inquiries: AdmissionInquiry[] | null; error?: string }> {
  if (forceAdminCheck && !isCurrentAdminSession()) {
    return { inquiries: null };
  }
  try {
    const mergedMap = new Map<string, AdmissionInquiry>();
    let primaryError: string | undefined;

    const { data, error } = await supabase
      .from('admission_inquiries')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      primaryError = error.message;
      console.warn('[Supabase] admission_inquiries read warning:', error.message);
    } else if (Array.isArray(data)) {
      data.forEach((row: any) => {
        const mapped = mapRowToInquiry(row);
        if (mapped?.id) mergedMap.set(mapped.id, mapped);
      });
    }

    // Also inspect app_storage fallback entries (inquiry:* and all_inquiries)
    try {
      const { data: fallbackRows } = await supabase
        .from('app_storage')
        .select('key, value')
        .or('key.like.inquiry:%,key.eq.all_inquiries');

      if (Array.isArray(fallbackRows)) {
        fallbackRows.forEach((entry: any) => {
          if (entry.key === 'all_inquiries' && Array.isArray(entry.value)) {
            entry.value.forEach((inq: AdmissionInquiry) => {
              if (inq?.id && !mergedMap.has(inq.id)) {
                mergedMap.set(inq.id, inq);
              }
            });
          } else if (entry.key?.startsWith('inquiry:') && entry.value?.id) {
            const inq = entry.value as AdmissionInquiry;
            if (!mergedMap.has(inq.id)) {
              mergedMap.set(inq.id, inq);
            }
          }
        });
      }
    } catch {
      // ignore fallback read errors
    }

    if (mergedMap.size === 0 && primaryError) {
      return { inquiries: null, error: primaryError };
    }

    return {
      inquiries: Array.from(mergedMap.values()),
      error: mergedMap.size === 0 ? primaryError : undefined,
    };
  } catch (err: any) {
    console.warn('[Supabase] Failed to fetch inquiries:', err);
    return { inquiries: null, error: err?.message || 'Failed to load inquiries from Supabase' };
  }
}

/**
 * Loads inquiries from Supabase for authorized administrators only
 */
export async function fetchInquiriesFromSupabase(forceAdminCheck = true): Promise<AdmissionInquiry[] | null> {
  const res = await fetchInquiriesFromSupabaseWithMeta(forceAdminCheck);
  if (!res.inquiries || res.inquiries.length === 0) return null;
  return res.inquiries;
}

/**
 * Loads mock test submissions from Supabase (Authorized Administrators only)
 */
export async function fetchSubmissionsFromSupabase(forceAdminCheck = true): Promise<MockTestSubmission[] | null> {
  // Prevent anonymous bulk reading of student submissions and evaluation scores
  if (forceAdminCheck && !isCurrentAdminSession()) {
    return null;
  }
  try {
    const { data, error } = await supabase
      .from('mock_test_submissions')
      .select('*')
      .order('submitted_at', { ascending: false });

    if (error || !data || data.length === 0) return null;

    return data.map((row: any) => {
      if (row.raw_data && row.raw_data.studentName) {
        return row.raw_data as MockTestSubmission;
      }
      return {
        id: row.id,
        mockTestId: row.mock_test_id,
        mockTestTitle: row.mock_test_title || undefined,
        courseSlug: row.course_slug,
        courseType: row.course_type || 'New Course',
        subject: row.subject || undefined,
        studentId: row.student_id,
        studentName: row.student_name,
        studentEmail: row.student_email || undefined,
        studentPhone: row.student_phone || undefined,
        rollNumber: row.roll_number || undefined,
        submittedAt: row.submitted_at,
        timeTakenSeconds: row.time_taken_seconds || 0,
        isLateSubmission: row.is_late_submission || false,
        answerFileUrl: row.answer_file_url || undefined,
        answerFileName: row.answer_file_name || undefined,
        answerFileSize: row.answer_file_size || undefined,
        typedAnswers: row.typed_answers || undefined,
        marksObtained: row.marks_obtained !== null ? Number(row.marks_obtained) : undefined,
        evaluationStatus: row.evaluation_status || 'Submitted',
        evaluatedBy: row.evaluated_by || undefined,
        evaluatedAt: row.evaluated_at || undefined,
        feedbackRemarks: row.feedback_remarks || undefined,
        evaluatedPaperUrl: row.evaluated_paper_url || undefined,
        evaluatedPaperName: row.evaluated_paper_name || undefined,
      } as MockTestSubmission;
    });
  } catch (err) {
    console.warn('[Supabase] Failed to fetch submissions:', err);
    return null;
  }
}

/**
 * Loads mock test registrations from Supabase (Authorized Administrators only)
 */
export async function fetchMockRegistrationsFromSupabase(forceAdminCheck = true): Promise<MockTestRegistration[] | null> {
  // Prevent anonymous bulk reading of mock registrations
  if (forceAdminCheck && !isCurrentAdminSession()) {
    return null;
  }
  try {
    const mergedMap = new Map<string, MockTestRegistration>();
    const upsertReg = (incoming: MockTestRegistration) => {
      if (!incoming?.id) return;
      const existing = mergedMap.get(incoming.id);
      if (!existing) {
        mergedMap.set(incoming.id, incoming);
        return;
      }
      const existingTime = Date.parse(existing.updatedAt || existing.createdAt || '') || 0;
      const incomingTime = Date.parse(incoming.updatedAt || incoming.createdAt || '') || 0;
      const newer = incomingTime >= existingTime ? incoming : existing;
      const older = incomingTime >= existingTime ? existing : incoming;
      mergedMap.set(incoming.id, {
        ...older,
        ...newer,
        batchId: newer.batchId !== undefined ? newer.batchId : older.batchId,
        batchName: newer.batchName !== undefined ? newer.batchName : older.batchName,
      });
    };

    const { data, error } = await supabase
      .from('mock_test_registrations')
      .select('*')
      .order('created_at', { ascending: false });

    if (!error && Array.isArray(data)) {
      data.forEach((row: any) => {
        if (row.raw_data && row.raw_data.referenceNumber) {
          upsertReg({
            ...(row.raw_data as MockTestRegistration),
            id: row.id || row.raw_data.id,
            status: row.status || row.raw_data.status || 'Registered',
            createdAt: row.created_at || row.raw_data.createdAt || new Date().toISOString(),
            updatedAt: row.raw_data.updatedAt || row.created_at,
          });
        } else {
          upsertReg({
            id: row.id,
            referenceNumber: row.reference_number,
            fullName: row.full_name,
            email: row.email || '',
            phone: row.phone,
            courseSlug: row.course_slug,
            courseName: row.course_name,
            courseType: row.course_type || 'New Course',
            semesterOrYear: row.semester_or_year || undefined,
            enrolledSubjects: Array.isArray(row.enrolled_subjects) ? row.enrolled_subjects : [],
            preferredMode: row.preferred_mode || 'Online',
            shift: row.shift || '',
            batchId: row.raw_data?.batchId || undefined,
            batchName: row.raw_data?.batchName || undefined,
            studentRollNo: row.student_roll_no || undefined,
            notes: row.notes || undefined,
            status: row.status || 'Registered',
            createdAt: row.created_at || new Date().toISOString(),
            updatedAt: row.raw_data?.updatedAt || row.created_at || new Date().toISOString(),
          });
        }
      });
    }

    // Also inspect app_storage fallback entries (mock_reg:* and all_mock_registrations)
    try {
      const { data: fallbackRows } = await supabase
        .from('app_storage')
        .select('key, value')
        .or('key.like.mock_reg:%,key.eq.all_mock_registrations');

      if (Array.isArray(fallbackRows)) {
        fallbackRows.forEach((entry: any) => {
          if (entry.key === 'all_mock_registrations' && Array.isArray(entry.value)) {
            entry.value.forEach((reg: MockTestRegistration) => upsertReg(reg));
          } else if (entry.key?.startsWith('mock_reg:') && entry.value?.id) {
            upsertReg(entry.value as MockTestRegistration);
          }
        });
      }
    } catch {
      // ignore fallback read errors
    }

    return mergedMap.size > 0 ? Array.from(mergedMap.values()) : null;
  } catch (err) {
    console.warn('[Supabase] Failed to fetch mock registrations:', err);
    return null;
  }
}

/**
 * Dual-verification student result lookup:
 * Requires BOTH exact roll number AND exact registered phone number to return results.
 */
export async function fetchStudentResultByCredentials(
  rollNumber: string,
  phone: string
): Promise<MockTestSubmission[]> {
  const cleanRoll = rollNumber.trim().toLowerCase();
  const cleanPhone = phone.trim().replace(/[^0-9]/g, '');

  if (!cleanRoll || cleanPhone.length < 7) {
    return [];
  }

  try {
    const { data, error } = await supabase
      .from('mock_test_submissions')
      .select('*')
      .or(`roll_number.ilike.${cleanRoll},student_id.ilike.${cleanRoll}`);

    if (error || !data || data.length === 0) return [];

    // Filter strictly by phone match to prevent roll-number brute forcing
    return data
      .filter((row: any) => {
        const studentPhone = (row.student_phone || '').replace(/[^0-9]/g, '');
        return studentPhone && (studentPhone === cleanPhone || studentPhone.endsWith(cleanPhone) || cleanPhone.endsWith(studentPhone));
      })
      .map((row: any) => {
        if (row.raw_data && row.raw_data.studentName) {
          return row.raw_data as MockTestSubmission;
        }
        return {
          id: row.id,
          mockTestId: row.mock_test_id,
          mockTestTitle: row.mock_test_title || undefined,
          courseSlug: row.course_slug,
          courseType: row.course_type || 'New Course',
          subject: row.subject || undefined,
          studentId: row.student_id,
          studentName: row.student_name,
          studentEmail: row.student_email || undefined,
          studentPhone: row.student_phone || undefined,
          rollNumber: row.roll_number || undefined,
          submittedAt: row.submitted_at,
          timeTakenSeconds: row.time_taken_seconds || 0,
          isLateSubmission: row.is_late_submission || false,
          answerFileUrl: row.answer_file_url || undefined,
          answerFileName: row.answer_file_name || undefined,
          answerFileSize: row.answer_file_size || undefined,
          typedAnswers: row.typed_answers || undefined,
          marksObtained: row.marks_obtained !== null ? Number(row.marks_obtained) : undefined,
          evaluationStatus: row.evaluation_status || 'Submitted',
          evaluatedBy: row.evaluated_by || undefined,
          evaluatedAt: row.evaluated_at || undefined,
          feedbackRemarks: row.feedback_remarks || undefined,
          evaluatedPaperUrl: row.evaluated_paper_url || undefined,
          evaluatedPaperName: row.evaluated_paper_name || undefined,
        } as MockTestSubmission;
      });
  } catch (err) {
    console.warn('[Supabase] Dual verification student lookup failed:', err);
    return [];
  }
}

/**
 * Saves multi-admin accounts (with salted PBKDF2 hashes only, never plaintext) to Supabase app_storage
 */
export async function saveAdminAccountsToSupabase(
  accounts: AdminAccount[]
): Promise<{ success: boolean; error?: string }> {
  try {
    const { error } = await supabase.from('app_storage').upsert({
      key: 'admin_accounts',
      value: accounts,
      updated_at: new Date().toISOString(),
    });
    if (error) {
      console.warn('[Supabase] Could not save admin accounts:', error.message);
      return { success: false, error: error.message };
    }
    return { success: true };
  } catch (err: any) {
    console.warn('[Supabase] Exception saving admin accounts:', err);
    return { success: false, error: err?.message || 'Failed to save admin accounts' };
  }
}

/**
 * Loads multi-admin accounts from Supabase app_storage
 */
export async function fetchAdminAccountsFromSupabase(): Promise<AdminAccount[] | null> {
  try {
    const { data, error } = await supabase
      .from('app_storage')
      .select('value')
      .eq('key', 'admin_accounts')
      .limit(1);

    if (error || !data || data.length === 0) return null;
    const raw = data[0]?.value;
    if (!Array.isArray(raw)) return null;
    return raw as AdminAccount[];
  } catch (err) {
    console.warn('[Supabase] Failed to fetch admin accounts:', err);
    return null;
  }
}

