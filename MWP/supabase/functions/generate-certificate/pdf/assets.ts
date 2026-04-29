/** Загрузка файлов из Supabase Storage (только download, без upload) */
export async function downloadStorageBytes(storage: any, path: string): Promise<Uint8Array> {
  console.log(`[downloadStorageBytes] Downloading from storage: ${path}`);

  const { data, error } = await storage.download(path);

  if (error) {
    console.error(`[downloadStorageBytes] Download error for ${path}:`, error);
    throw new Error(`storage.download failed for ${path}: ${error.message}`);
  }

  if (!data) {
    console.error(`[downloadStorageBytes] No data returned for ${path}`);
    throw new Error(`storage.download returned no data for ${path}`);
  }

  const ab = await data.arrayBuffer();
  const bytes = new Uint8Array(ab);

  console.log(`[downloadStorageBytes] Successfully downloaded ${path}, size: ${bytes.length} bytes`);
  return bytes;
}



















