// @ts-nocheck
import { SupabaseClient } from "jsr:@supabase/supabase-js@2";
import { createCertificatePDF } from "../pdf/createPdf.ts";
import { ohranaTrudaTemplate } from "../templates/ohranaTruda.ts";
import { generateAntiterrorOrgCertificate } from "../templates/antiterror.ts";
import { formatDateRussian } from "../utils/date.ts";
import type { CallerInfo, EmployeeInfo, OrganizationInfo } from "./userService.ts";
import { removePdf } from "./storageService.ts";

export type CertificateRecord = {
  id: string;
  organization_id: string;
  pdf_path: string;
};

/**
 * Генерация и сохранение именного сертификата
 */
export async function issuePersonalCertificate(
  srv: SupabaseClient,
  storage: any,
  callerInfo: CallerInfo,
  employeeInfo: EmployeeInfo,
  organizationInfo: OrganizationInfo,
  isDebug: boolean,
  courseId?: string | null,
  courseTitle?: string | null,
): Promise<{ ok: boolean; certificate_id?: string; pdf_path?: string; signed_url?: string | null; debug?: boolean; pdf_base64?: string }> {
  // Генерация PDF
  const issuedDate = new Date();
  const issuedDateStr = formatDateRussian(issuedDate);
  const issuedDateOnly = issuedDate.toISOString().split("T")[0];

  let pdfBytes: Uint8Array;
  try {
    pdfBytes = await createCertificatePDF(
      storage,
      {
        templatePath: ohranaTrudaTemplate.templatePath,
        fontPath: ohranaTrudaTemplate.fontPath,
        layout: ohranaTrudaTemplate.layout,
      },
      {
        organizationName: organizationInfo.name,
        employeeName: employeeInfo.fullName,
        issuedDateStr,
      },
    );
  } catch (pdfError) {
    console.error("[certificateService] PDF generation error:", pdfError);
    const errorMessage = pdfError instanceof Error ? pdfError.message : String(pdfError);

    if (errorMessage.includes("storage.download failed") || errorMessage.includes("Failed to download assets")) {
      throw new Error(
        `Failed to download assets. Ensure files exist in bucket certificates/assets/: ${errorMessage}`,
      );
    }

    throw new Error(`Failed to generate PDF: ${errorMessage}`);
  }

  // DEBUG: base64
  if (isDebug) {
    let binary = "";
    const chunkSize = 8192;
    for (let i = 0; i < pdfBytes.length; i += chunkSize) {
      const chunk = pdfBytes.slice(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, Array.from(chunk));
    }
    const pdfBase64 = btoa(binary);
    return { ok: true, debug: true, pdf_base64: pdfBase64 };
  }

  // Upload PDF
  const now = new Date();
  const timestamp =
    `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}` +
    `_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
  const fileName = `certificate_${timestamp}.pdf`;
  const storagePath = `issued/${employeeInfo.organizationId}/${employeeInfo.id}/${fileName}`;

  const { error: uploadError } = await srv.storage
    .from("certificates")
    .upload(storagePath, pdfBytes, { contentType: "application/pdf", upsert: true });

  if (uploadError) {
    console.error("[certificateService] Storage upload error:", uploadError);
    throw new Error(`Failed to upload PDF: ${uploadError.message}`);
  }

  // Insert DB
  const { data: certificateData, error: certError } = await srv
    .from("certificates")
    .insert({
      employee_id: employeeInfo.id,
      organization_id: employeeInfo.organizationId,
      employee_name: employeeInfo.fullName,
      organization_name: organizationInfo.name,
      issued_at: issuedDateOnly,
      pdf_path: storagePath,
      course_id: courseId || null,
      course_title: courseTitle || null,
    })
    .select("id")
    .single();

  if (certError || !certificateData) {
    console.error("[certificateService] Certificate insert error:", certError);
    await srv.storage.from("certificates").remove([storagePath]);
    throw new Error(`Failed to insert certificate: ${certError?.message}`);
  }

  // Signed URL
  const { data: signedUrlData, error: signedUrlError } = await srv.storage
    .from("certificates")
    .createSignedUrl(storagePath, 600);

  if (signedUrlError) {
    console.warn("[certificateService] Signed URL error:", signedUrlError);
  }

  return {
    ok: true,
    certificate_id: certificateData.id,
    pdf_path: storagePath,
    signed_url: signedUrlData?.signedUrl || null,
  };
}

/**
 * Генерация и сохранение сертификата на организацию (антитеррор)
 */
export async function issueOrgCertificate(
  srv: SupabaseClient,
  storage: any,
  callerInfo: CallerInfo,
  organizationInfo: OrganizationInfo,
  isDebug: boolean,
  courseId?: string | null,
  courseTitle?: string | null,
): Promise<{ ok: boolean; certificate_id?: string; pdf_path?: string; signed_url?: string | null; debug?: boolean; pdf_base64?: string }> {
  // Генерация PDF
  const issuedDate = new Date();
  const issuedDateStr = formatDateRussian(issuedDate);
  const issuedDateOnly = issuedDate.toISOString().split("T")[0];

  let pdfBytes: Uint8Array;
  try {
    pdfBytes = await generateAntiterrorOrgCertificate(
      storage,
      organizationInfo.name,
      issuedDateStr,
    );
  } catch (pdfError) {
    console.error("[certificateService] PDF generation error:", pdfError);
    const errorMessage = pdfError instanceof Error ? pdfError.message : String(pdfError);

    if (errorMessage.includes("storage.download failed") || errorMessage.includes("Failed to download assets")) {
      throw new Error(
        `Failed to download assets. Ensure files exist in bucket certificates/assets/: ${errorMessage}`,
      );
    }

    throw new Error(`Failed to generate PDF: ${errorMessage}`);
  }

  // DEBUG: base64
  if (isDebug) {
    let binary = "";
    const chunkSize = 8192;
    for (let i = 0; i < pdfBytes.length; i += chunkSize) {
      const chunk = pdfBytes.slice(i, i + chunkSize);
      binary += String.fromCharCode.apply(null, Array.from(chunk));
    }
    const pdfBase64 = btoa(binary);
    return { ok: true, debug: true, pdf_base64: pdfBase64 };
  }

  // Upload PDF
  const now = new Date();
  const timestamp =
    `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}` +
    `_${String(now.getHours()).padStart(2, "0")}${String(now.getMinutes()).padStart(2, "0")}${String(now.getSeconds()).padStart(2, "0")}`;
  const fileName = `certificate_org_${timestamp}.pdf`;
  const storagePath = `issued_org/${organizationInfo.id}/${fileName}`;

  const { error: uploadError } = await srv.storage
    .from("certificates")
    .upload(storagePath, pdfBytes, { contentType: "application/pdf", upsert: true });

  if (uploadError) {
    console.error("[certificateService] Storage upload error:", uploadError);
    throw new Error(`Failed to upload PDF: ${uploadError.message}`);
  }

  // Insert DB - в таблицу org_certificates (НЕ в certificates)
  const { data: certificateData, error: certError } = await srv
    .from("org_certificates")
    .insert({
      organization_id: organizationInfo.id,
      organization_name: organizationInfo.name,
      issued_at: issuedDateOnly,
      pdf_path: storagePath,
      issued_by: callerInfo.id,
      course_id: courseId || null,
      course_title: courseTitle || null,
    })
    .select("id")
    .single();

  if (certError || !certificateData) {
    console.error("[certificateService] Certificate insert error:", certError);
    await srv.storage.from("certificates").remove([storagePath]);
    throw new Error(`Failed to insert certificate: ${certError?.message}`);
  }

  // Signed URL
  const { data: signedUrlData, error: signedUrlError } = await srv.storage
    .from("certificates")
    .createSignedUrl(storagePath, 600);

  if (signedUrlError) {
    console.warn("[certificateService] Signed URL error:", signedUrlError);
  }

  return {
    ok: true,
    certificate_id: certificateData.id,
    pdf_path: storagePath,
    signed_url: signedUrlData?.signedUrl || null,
  };
}

/**
 * Получение именного сертификата по ID
 */
export async function getEmployeeCertificateById(
  srv: SupabaseClient,
  certificateId: string,
): Promise<CertificateRecord | null> {
  console.log(`[getEmployeeCertificateById] Fetching certificate: ${certificateId}`);

  const { data: certificate, error } = await srv
    .from("certificates")
    .select("id, organization_id, pdf_path")
    .eq("id", certificateId)
    .maybeSingle();

  if (error) {
    console.error(`[getEmployeeCertificateById] Error:`, error);
    throw new Error(`Failed to fetch certificate: ${error.message}`);
  }

  return certificate || null;
}

/**
 * Удаление именного сертификата
 */
export async function deleteEmployeeCertificate(
  srv: SupabaseClient,
  storage: any,
  certificateId: string,
): Promise<void> {
  console.log(`[deleteEmployeeCertificate] Deleting certificate: ${certificateId}`);

  const { error: dbError } = await srv.from("certificates").delete().eq("id", certificateId);

  if (dbError) {
    console.error(`[deleteEmployeeCertificate] db delete error:`, dbError);
    throw new Error(`Failed to delete certificate from database: ${dbError.message}`);
  }

  console.log(`[deleteEmployeeCertificate] db delete ok`);
}

/**
 * Получение сертификата на организацию по ID
 */
export async function getOrgCertificateById(
  srv: SupabaseClient,
  certificateId: string,
): Promise<CertificateRecord | null> {
  console.log(`[getOrgCertificateById] Fetching certificate: ${certificateId}`);

  const { data: certificate, error } = await srv
    .from("org_certificates")
    .select("id, organization_id, pdf_path")
    .eq("id", certificateId)
    .maybeSingle();

  if (error) {
    console.error(`[getOrgCertificateById] Error:`, error);
    throw new Error(`Failed to fetch certificate: ${error.message}`);
  }

  return certificate || null;
}

/**
 * Удаление сертификата на организацию
 */
export async function deleteOrgCertificate(
  srv: SupabaseClient,
  storage: any,
  certificateId: string,
): Promise<void> {
  console.log(`[deleteOrgCertificate] Deleting certificate: ${certificateId}`);

  const { error: dbError } = await srv.from("org_certificates").delete().eq("id", certificateId);

  if (dbError) {
    console.error(`[deleteOrgCertificate] db delete error:`, dbError);
    throw new Error(`Failed to delete certificate from database: ${dbError.message}`);
  }

  console.log(`[deleteOrgCertificate] db delete ok`);
}
