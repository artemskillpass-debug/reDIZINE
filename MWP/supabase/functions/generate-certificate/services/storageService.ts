// @ts-nocheck
/**
 * Сервис для работы с Supabase Storage
 */

/**
 * Удаление PDF файла из Storage
 * @param storage - клиент Supabase Storage bucket
 * @param pdfPath - путь к файлу в Storage
 */
export async function removePdf(storage: any, pdfPath: string): Promise<void> {
  if (!pdfPath) {
    console.warn("[storageService] pdfPath is empty, skipping removal");
    return;
  }

  // Удаляем только если путь начинается с issued/ или issued_org/
  if (!pdfPath.startsWith("issued/") && !pdfPath.startsWith("issued_org/")) {
    console.warn(
      `[storageService] pdf_path "${pdfPath}" does not start with issued/ or issued_org/, skipping storage deletion`,
    );
    return;
  }

  console.log(`[storageService] removing PDF file: ${pdfPath}`);
  const { error: storageError } = await storage.remove([pdfPath]);

  if (storageError) {
    // Если файл не найден - это нормально (возможно уже удалён), только предупреждение
    if (storageError.message?.includes("not found") || storageError.message?.includes("does not exist")) {
      console.warn(`[storageService] storage file not found (may be already deleted): ${pdfPath}`);
    } else {
      console.error(`[storageService] storage remove error:`, storageError);
      throw new Error(`Failed to delete file from storage: ${storageError.message}`);
    }
  } else {
    console.log(`[storageService] storage remove ok`);
  }
}


















