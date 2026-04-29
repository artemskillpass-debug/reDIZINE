// @ts-nocheck
import { PDFDocument } from "npm:pdf-lib";
import fontkit from "npm:@pdf-lib/fontkit";
import { downloadStorageBytes } from "./assets.ts";
import { fitFontSizeToWidth, drawTextAligned, TEXT_COLOR } from "./drawText.ts";
import type { CertificateData } from "../templates/ohranaTruda.ts";

type TemplateLayout = {
  ORG: { x: number; y: number; size: number; minSize: number; maxWidth: number; align: "center" | "left" };
  EMP: { x: number; y: number; size: number; minSize: number; maxWidth: number; align: "center" | "left" };
  DATE: { x: number; y: number; size: number; minSize: number; maxWidth: number; align: "center" | "left" };
};

type Template = {
  templatePath: string;
  fontPath: string;
  layout: TemplateLayout;
};

/**
 * Генерация PDF сертификата
 * 
 * @param storage - клиент Supabase Storage
 * @param template - шаблон сертификата (путь к фону, шрифту, координаты layout)
 * @param data - данные для заполнения (название организации, ФИО сотрудника, дата)
 */
export async function createCertificatePDF(
  storage: any,
  template: Template,
  data: CertificateData,
): Promise<Uint8Array> {
  console.log("[createCertificatePDF] Loading assets from Storage...");

  let templateBytes: Uint8Array;
  let fontBytes: Uint8Array;

  try {
    [templateBytes, fontBytes] = await Promise.all([
      downloadStorageBytes(storage, template.templatePath),
      downloadStorageBytes(storage, template.fontPath),
    ]);

    console.log("template bytes:", templateBytes.length);
    console.log("font bytes:", fontBytes.length);
  } catch (assetError) {
    console.error("[createCertificatePDF] Asset download error:", assetError);
    const errorMessage = assetError instanceof Error ? assetError.message : String(assetError);
    throw new Error(
      `Failed to download assets. Ensure files exist in bucket certificates/${template.templatePath}: ${errorMessage}`,
    );
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);

  const font = await pdfDoc.embedFont(fontBytes);

  const page = pdfDoc.addPage([842, 595]); // A4 landscape = 842 x 595 points

  // Фон
  const templateImage = await pdfDoc.embedPng(templateBytes);
  page.drawImage(templateImage, {
    x: 0,
    y: 0,
    width: 842,
    height: 595,
  });

  // Подгонка размеров
  const orgSize = fitFontSizeToWidth(
    font,
    data.organizationName,
    template.layout.ORG.size,
    template.layout.ORG.minSize,
    template.layout.ORG.maxWidth,
  );
  const empSize = fitFontSizeToWidth(
    font,
    data.employeeName,
    template.layout.EMP.size,
    template.layout.EMP.minSize,
    template.layout.EMP.maxWidth,
  );
  const dateSize = fitFontSizeToWidth(
    font,
    data.issuedDateStr,
    template.layout.DATE.size,
    template.layout.DATE.minSize,
    template.layout.DATE.maxWidth,
  );

  // 1) Организация — под "ПО БЕЗОПАСНОСТИ И ОХРАНЕ ТРУДА"
  drawTextAligned(
    page,
    font,
    data.organizationName,
    template.layout.ORG.x,
    template.layout.ORG.y,
    orgSize,
    template.layout.ORG.maxWidth,
    TEXT_COLOR,
    template.layout.ORG.align,
  );

  // 2) ФИО — на жёлтой линии по центру
  drawTextAligned(
    page,
    font,
    data.employeeName,
    template.layout.EMP.x,
    template.layout.EMP.y,
    empSize,
    template.layout.EMP.maxWidth,
    TEXT_COLOR,
    template.layout.EMP.align,
  );

  // 3) Дата — внизу слева на жёлтых линиях
  drawTextAligned(
    page,
    font,
    data.issuedDateStr,
    template.layout.DATE.x,
    template.layout.DATE.y,
    dateSize,
    template.layout.DATE.maxWidth,
    TEXT_COLOR,
    template.layout.DATE.align,
  );

  const pdfBytes = await pdfDoc.save();
  return pdfBytes;
}

