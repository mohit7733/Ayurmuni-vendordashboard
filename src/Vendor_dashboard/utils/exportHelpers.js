import * as XLSX from "xlsx";

export function exportToCsv(filename, rows, columns) {
  if (!rows?.length) return;

  const headers = columns.map((c) => c.label || c.key);
  const keys = columns.map((c) => c.key);

  const escape = (val) => {
    const str = val == null ? "" : String(val);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.join(","),
    ...rows.map((row) => keys.map((k) => escape(typeof k === "function" ? k(row) : row[k])).join(",")),
  ];

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  URL.revokeObjectURL(link.href);
}

export function extractApiErrorMessage(err) {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.detail ||
    err?.message ||
    "Something went wrong"
  );
}

function cellValue(value) {
  if (value == null) return "";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return value;
}

function asTaxList(taxes) {
  if (Array.isArray(taxes)) return taxes.filter(Boolean);
  if (taxes && typeof taxes === "object") return [taxes];
  return [];
}

function taxPercentValue(tax) {
  const value = tax?.percent ?? tax?.rate ?? tax?.tax_rate;
  return value == null || value === "" ? "" : value;
}

function taxMatches(tax, label) {
  const needle = String(label || "").trim().toLowerCase();
  if (!needle || !tax || typeof tax !== "object") return false;
  const candidates = [tax.name, tax.tax_type, tax.code, tax.tax_name]
    .filter((value) => value != null && value !== "")
    .map((value) => String(value).trim().toLowerCase().replace(/[_-]+/g, " "));
  return candidates.some(
    (value) => value === needle || value.startsWith(`${needle} `) || value.includes(needle)
  );
}

function taxRate(taxes, name) {
  const match = asTaxList(taxes).find((tax) => taxMatches(tax, name));
  return match ? taxPercentValue(match) : "";
}

function platformFeeRate(item) {
  const fromTaxes = taxRate(item?.taxes, "Platform Fee");
  if (fromTaxes !== "") return fromTaxes;

  const sources = [item, item?.product];
  const keys = ["platform_fee_percent", "platformFee", "platform_fee_rate", "platform_fee"];
  for (const source of sources) {
    if (!source || typeof source !== "object") continue;
    for (const key of keys) {
      const value = source[key];
      if (value != null && value !== "") return value;
    }
  }
  return "";
}

function formatHealthDiseases(list) {
  if (!Array.isArray(list) || !list.length) return "";
  return list
    .map((item) => item?.name)
    .filter(Boolean)
    .join(", ");
}

function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value);
  return date.toLocaleString("en-IN");
}

/** Flatten catalogue API variant rows into Excel-friendly columns. */
export function mapCatalogueToRows(results = []) {
  return results.map((item) => {
    const product = item?.product || {};
    const sizeLabel = [item?.size, item?.weightage].filter(Boolean).join(" ");
    return {
      "Product Name": product.name || "",
      "Variant Title": item?.title || "",
      "SKU Code": item?.sku_code || "",
      "Vendor SKU": item?.vendor_sku_code || "",
      Brand: product.brand_name || "",
      Category: product.product_category_name || "",
      Subcategory: product.product_subcategory || "",
      "Service Category": product.service_category_name || "",
      Manufacturer: product.manufacturer || "",
      Origin: product.origin || "",
      Size: sizeLabel || item?.size || "",
      "Physical State": item?.physical_state || "",
      HSN: item?.hsn_code || "",
      MRP: item?.mrp ?? "",
      "Selling Price": item?.selling_price ?? "",
      "Vendor Price": item?.vendor_price ?? "",
      "Cost Per Item": item?.cost_per_item ?? "",
      "Discount %": item?.discount ?? "",
      "GST %": taxRate(item?.taxes, "GST"),
      "Platform Fee %": platformFeeRate(item),
      "Calculation Mode": item?.calculation_mode || "",
      Quantity: item?.quantity ?? "",
      "Out of Stock": cellValue(item?.out_of_stock),
      Status: item?.status || "",
      "Approval Status": item?.approval_status || "",
      Reason: item?.reason || "",
      "Prescription Required": cellValue(item?.prescription_required),
      Returnable: cellValue(item?.is_returnable),
      "Returnable Days": item?.returnable_days ?? "",
      "Free Shipping": cellValue(item?.is_free_shipping),
      "Shipping Amount": item?.shipping_amount ?? "",
      "Pay on Delivery": cellValue(item?.pay_on_delivery),
      "Is Default Variant": cellValue(item?.is_default),
      "Short Description": product.short_description || "",
      Benefits: product.benifits || "",
      Compositions: product.compositions || "",
      "How to Use": product.how_to_use || "",
      Dosages: product.dosages || "",
      "Side Effects": product.side_effects || "",
      "Safety Information": product.safety_information || "",
      "Health Concerns": formatHealthDiseases(product.health_diseases),
      "Cover Image URL": item?.cover_image?.media_url || "",
      "Vendor Business": product.vendor_business_name || "",
      "Created At": formatDate(item?.created_at),
      "Updated At": formatDate(item?.updated_at),
      "Approved At": formatDate(item?.approved_at),
    };
  });
}

export function exportRowsToExcel(filename, rows) {
  if (!rows?.length) return;

  const worksheet = XLSX.utils.json_to_sheet(rows);
  const columnKeys = Object.keys(rows[0] || {});
  worksheet["!cols"] = columnKeys.map((key) => {
    const maxLen = rows.reduce((max, row) => {
      const len = String(row[key] ?? "").length;
      return Math.max(max, len);
    }, key.length);
    return { wch: Math.min(Math.max(maxLen + 2, 12), 40) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Product Catalogue");
  XLSX.writeFile(workbook, filename);
}

/**
 * One sticker column on a 4×6 sheet.
 * Name and SKU code are 9px Excel text (6.75pt) in that same column.
 * Only the bars are an image, stored larger than the print size.
 */
const LABEL_TEXT_PX = 9;
const LABEL_TEXT_PT = (LABEL_TEXT_PX * 72) / 96;

const BARCODE_PRINT = {
  cols: 1,
  rowsPerPage: 4,
  perPage: 4,
  rowsPerLabel: 3,
  columnWidth: 44,
  nameRowHeight: 14,
  barcodeRowHeight: 56,
  skuRowHeight: 14,
  nameFontSize: LABEL_TEXT_PT,
  skuFontSize: LABEL_TEXT_PT,
  imageWidthPx: 280,
  imageHeightPx: 58,
  paperWidth: "4in",
  paperHeight: "6in",
  marginInches: 0.14,
};

const STICKER_EDGE = { style: "medium", color: { argb: "FF222222" } };

const LABEL_FILL = {
  type: "pattern",
  pattern: "solid",
  fgColor: { argb: "FFFFFFFF" },
};

function triggerBrowserDownload(blob, filename) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

const EMU_PER_PIXEL = 9525;

function columnWidthToPixels(width) {
  // Excel's Calibri 11 column-width → screen-pixel conversion at 96 DPI.
  return Math.floor(((256 * width + Math.floor(128 / 7)) / 256) * 7);
}

/**
 * ExcelJS stores a fractional cell offset in an internal unit (size × 10000)
 * and writes that number straight out as EMUs. Convert a pixel inset into
 * that fraction so the barcode sits in the middle of the label.
 */
function anchorFraction(offsetPx, excelUnit) {
  if (!excelUnit) return 0;
  const emu = Math.max(0, offsetPx) * EMU_PER_PIXEL;
  return Math.min(0.95, emu / excelUnit);
}

function rowHeightToPixels(points) {
  return Math.round((points * 96) / 72);
}

function buildLabelName(item) {
  const name = String(item?.productName || "").trim();
  const sizeWeight = [item?.size, item?.weightage]
    .map((value) => String(value || "").trim())
    .filter(Boolean)
    .join(" ");
  if (name && sizeWeight) return `${name} (${sizeWeight})`;
  return name || sizeWeight || "Product";
}

function applyStickerChrome(cell, position, { wrapText }) {
  const border = { left: STICKER_EDGE, right: STICKER_EDGE };
  if (position === "top") border.top = STICKER_EDGE;
  if (position === "bottom") border.bottom = STICKER_EDGE;
  cell.fill = LABEL_FILL;
  cell.border = border;
  cell.alignment = {
    horizontal: "center",
    vertical: "middle",
    wrapText,
    shrinkToFit: !wrapText,
  };
}

function writeLabelName(cell, item, fontSize) {
  cell.value = buildLabelName(item);
  cell.numFmt = "@";
  cell.font = {
    name: "Arial",
    size: fontSize,
    bold: true,
    color: { argb: "FF111111" },
  };
  applyStickerChrome(cell, "top", { wrapText: true });
}

function writeLabelSku(cell, item, fontSize) {
  // Print the system SKU (v00…), which is the value encoded in the bars.
  cell.value = String(item?.sku || "").trim();
  cell.numFmt = "@";
  cell.font = {
    name: "Arial",
    size: fontSize,
    bold: true,
    color: { argb: "FF111111" },
  };
  applyStickerChrome(cell, "bottom", { wrapText: false });
}

/**
 * ExcelJS does not write custom paper size. Inject 4in × 6in so the
 * printer uses the label sheet instead of shrinking onto Letter.
 */
async function applyLabelPaperSize(buffer, paperWidth, paperHeight) {
  const jszipModule = await import("jszip");
  const JSZip = jszipModule.default || jszipModule;
  const zip = await JSZip.loadAsync(buffer);
  const sheetPaths = Object.keys(zip.files).filter((name) =>
    /^xl\/worksheets\/sheet\d+\.xml$/.test(name)
  );

  await Promise.all(
    sheetPaths.map(async (path) => {
      const file = zip.file(path);
      if (!file) return;
      let xml = await file.async("string");
      if (xml.includes("paperWidth=")) return;
      if (xml.includes("<pageSetup")) {
        xml = xml.replace(
          "<pageSetup",
          `<pageSetup paperWidth="${paperWidth}" paperHeight="${paperHeight}"`
        );
      }
      zip.file(path, xml);
    })
  );

  return zip.generateAsync({ type: "arraybuffer" });
}

/**
 * Print-ready stickers in one column. Product name (9px) above the barcode,
 * SKU code (9px, v00…) below it. Bars are a high-resolution CODE128 image
 * sized for the sticker so Excel does not stretch them.
 *
 * @param {string} filename
 * @param {Array<{ sku: string, productName?: string, vendorSku?: string, size?: string, weightage?: string, imageBase64: string, imageWidth?: number, imageHeight?: number }>} items
 */
export async function exportSkuBarcodesToExcel(filename, items = []) {
  if (!items.length) return false;

  const ExcelJS = (await import("exceljs")).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Ayurmuni Vendor Dashboard";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("SKU Barcodes");
  const {
    cols,
    rowsPerPage,
    perPage,
    rowsPerLabel,
    columnWidth,
    nameRowHeight,
    barcodeRowHeight,
    skuRowHeight,
    nameFontSize,
    skuFontSize,
    imageWidthPx,
    imageHeightPx,
    paperWidth,
    paperHeight,
    marginInches,
  } = BARCODE_PRINT;

  sheet.getColumn(1).width = columnWidth;
  sheet.views = [{ showGridLines: false }];

  // 100% scale. Fit-to-page would shrink the bars and the type.
  sheet.pageSetup = {
    orientation: "portrait",
    fitToPage: false,
    scale: 100,
    horizontalDpi: 600,
    verticalDpi: 600,
    horizontalCentered: true,
    verticalCentered: false,
    showGridLines: false,
    margins: {
      left: marginInches,
      right: marginInches,
      top: marginInches,
      bottom: marginInches,
      header: 0,
      footer: 0,
    },
  };

  const colWidthPx = columnWidthToPixels(columnWidth);
  const barcodeRowPx = rowHeightToPixels(barcodeRowHeight);
  const colAnchorUnit = Math.floor(columnWidth * 10000);
  const rowAnchorUnit = Math.floor(barcodeRowHeight * 10000);
  const pageCount = Math.ceil(items.length / perPage);
  const rowBreaks = [];
  let lastRow = 1;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const pageIndex = Math.floor(i / perPage);
    const indexOnPage = i % perPage;
    const colIndex = indexOnPage % cols;
    const rowOnPage = Math.floor(indexOnPage / cols);
    const nameRow = pageIndex * rowsPerPage * rowsPerLabel + rowOnPage * rowsPerLabel + 1;
    const barcodeRow = nameRow + 1;
    const skuRow = nameRow + 2;
    const excelCol = colIndex + 1;

    sheet.getRow(nameRow).height = nameRowHeight;
    sheet.getRow(barcodeRow).height = barcodeRowHeight;
    sheet.getRow(skuRow).height = skuRowHeight;

    writeLabelName(sheet.getCell(nameRow, excelCol), item, nameFontSize);

    const barcodeCell = sheet.getCell(barcodeRow, excelCol);
    barcodeCell.value = "";
    applyStickerChrome(barcodeCell, "middle", { wrapText: false });

    writeLabelSku(sheet.getCell(skuRow, excelCol), item, skuFontSize);

    const imageId = workbook.addImage({
      base64: item.imageBase64,
      extension: "png",
    });

    const nativeW = Number(item.imageWidth) || imageWidthPx;
    const nativeH = Number(item.imageHeight) || imageHeightPx;
    const scale = Math.min(imageWidthPx / nativeW, imageHeightPx / nativeH, 1);
    const drawW = Math.max(1, Math.round(nativeW * scale));
    const drawH = Math.max(1, Math.round(nativeH * scale));
    const offsetX = anchorFraction((colWidthPx - drawW) / 2, colAnchorUnit);
    const offsetY = anchorFraction((barcodeRowPx - drawH) / 2, rowAnchorUnit);

    sheet.addImage(imageId, {
      tl: { col: colIndex + offsetX, row: barcodeRow - 1 + offsetY },
      ext: { width: drawW, height: drawH },
      editAs: "oneCell",
    });

    lastRow = skuRow;

    if (indexOnPage === perPage - 1 && pageIndex < pageCount - 1) {
      // id is the zero-based index of the first row on the next page.
      rowBreaks.push({ id: skuRow, min: 0, max: 16383, man: 1 });
    }
  }

  if (rowBreaks.length) {
    sheet.rowBreaks = rowBreaks;
  }

  sheet.pageSetup.printArea = `A$1:A$${lastRow}`;

  const rawBuffer = await workbook.xlsx.writeBuffer();
  const buffer = await applyLabelPaperSize(rawBuffer, paperWidth, paperHeight);
  const blob = new Blob([buffer], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  triggerBrowserDownload(blob, filename);
  return true;
}

export const BULK_UPDATE_PRODUCT_HEADERS = [
  "product_id",
  "name",
  "product_subcategory_id",
  "brand_name_id",
  "manufacturer",
  "origin",
  "short_description",
  "full_description",
  "how_to_use",
  "health_disease_ids",
  "benifits",
  "treatment_type",
  "compositions",
  "side_effects",
  "dosages",
  "safety_information",
  "model_number",
  "is_nutrition",
  "is_featured",
  "is_active",
];

export const BULK_UPDATE_VARIANT_HEADERS = [
  "product_id",
  "variant_id",
  "vendor_sku_code",
  "title",
  "is_default",
  "physical_state",
  "calculation_mode",
  "cost_per_item",
  "size",
  "weightage",
  "selling_price",
  "mrp",
  "discount",
  "is_free_shipping",
  "shipping_amount",
  "is_returnable",
  "returnable_days",
  "pay_on_delivery",
  "prescription_required",
  "expire_at",
  "tax_name",
];

export const BULK_UPDATE_GALLERY_HEADERS = [
  "product_id",
  "variant_id",
  "media_url",
  "media_type",
  "is_cover",
];

const PHYSICAL_STATES = [
  "solid",
  "liquid",
  "gas",
  "tablet",
  "capsule",
  "powder",
  "syrup",
  "oil",
  "cream",
  "gel",
  "drops",
  "juice",
  "other",
];

const BULK_UPDATE_INSTRUCTIONS = [
  ["PRODUCT BULK UPDATE TEMPLATE - INSTRUCTIONS"],
  [null],
  ["HOW TO USE THIS FILE"],
  [null],
  ["1. Download Product Excel fills your current catalog in the update format."],
  ["2. Edit fields you want to change (mrp, selling_price, expire_at, descriptions, etc.)."],
  ["3. Keep sheet names and header columns exactly as they are."],
  ["4. Keep product_id unchanged — this is the real product UUID used for updates."],
  ["5. Keep variant_id unchanged — this is the real variant UUID used for updates."],
  ["6. Keep vendor_sku_code unchanged so existing variants can be matched."],
  ["7. product_id links Products, Variants, and Gallery rows — keep it consistent across sheets."],
  ["8. health_disease_ids can be pipe-separated (id1|id2)."],
  ["9. expire_at is optional (YYYY-MM-DD or ISO datetime); leave blank if none."],
  ["10. Save as .xlsx and upload on the Bulk Update tab."],
];

function boolCell(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value === "boolean") return value;
  const normalized = String(value).trim().toLowerCase();
  if (["true", "1", "yes", "y"].includes(normalized)) return true;
  if (["false", "0", "no", "n"].includes(normalized)) return false;
  return Boolean(value);
}

function formatExpireAt(value) {
  if (!value) return "";
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const date = new Date(raw);
  if (Number.isNaN(date.getTime())) return raw;
  return date.toISOString().slice(0, 10);
}

function formatHealthDiseaseIds(product = {}) {
  if (typeof product.health_disease_ids === "string" && product.health_disease_ids.trim()) {
    return product.health_disease_ids.trim();
  }
  if (Array.isArray(product.health_disease_ids)) {
    return product.health_disease_ids.filter(Boolean).join("|");
  }
  if (Array.isArray(product.health_diseases)) {
    return product.health_diseases
      .map((item) => item?.id || item?.health_disease_id)
      .filter(Boolean)
      .join("|");
  }
  return "";
}

function pickTax(taxes) {
  const list = asTaxList(taxes);
  if (!list.length) {
    return { tax_name: "" };
  }
  const chosen = list.find((tax) => taxMatches(tax, "gst")) || list[0];
  // Update Excel stores the tax code (GST_5), not the percent.
  return {
    tax_name: chosen?.code || chosen?.name || "",
  };
}

function resolveByName(list = [], name) {
  if (!name) return "";
  const needle = String(name).trim().toLowerCase();
  const match = list.find((item) => {
    const label = item?.name || item?.brand_name || item?.title || "";
    return String(label).trim().toLowerCase() === needle;
  });
  return match?.id || match?.brand_name_id || match?.pk || "";
}

function collectVariantMedia(variant = {}) {
  const rows = [];
  const seen = new Set();
  const pushMedia = (url, mediaType = "image", isCover = false) => {
    const mediaUrl = String(url || "").trim();
    if (!mediaUrl || seen.has(mediaUrl)) return;
    seen.add(mediaUrl);
    rows.push({
      media_url: mediaUrl,
      media_type: mediaType || "image",
      is_cover: Boolean(isCover),
    });
  };

  const cover = variant.cover_image;
  if (typeof cover === "string") pushMedia(cover, "image", true);
  else if (cover?.media_url || cover?.url) {
    pushMedia(cover.media_url || cover.url, cover.media_type || "image", true);
  }

  const mediaList = Array.isArray(variant.media)
    ? variant.media
    : Array.isArray(variant.gallery)
      ? variant.gallery
      : Array.isArray(variant.galleryImages)
        ? variant.galleryImages
        : [];

  mediaList.forEach((item) => {
    if (!item) return;
    if (typeof item === "string") {
      pushMedia(item, "image", false);
      return;
    }
    pushMedia(
      item.media_url || item.url || item.preview,
      item.media_type || "image",
      Boolean(item.is_cover)
    );
  });

  if (!rows.some((row) => row.is_cover) && rows.length) {
    rows[0].is_cover = true;
  }

  return rows;
}

function autosizeSheet(worksheet, rows = [], headers = []) {
  worksheet["!cols"] = headers.map((header, index) => {
    const maxLen = rows.reduce((max, row) => {
      const value = Array.isArray(row) ? row[index] : row?.[header];
      return Math.max(max, String(value ?? "").length);
    }, String(header).length);
    return { wch: Math.min(Math.max(maxLen + 2, 12), 40) };
  });
}

function sheetFromObjects(headers, rows) {
  const aoa = [
    headers,
    ...rows.map((row) => headers.map((header) => (row[header] == null ? "" : row[header]))),
  ];
  const worksheet = XLSX.utils.aoa_to_sheet(aoa);
  autosizeSheet(worksheet, rows, headers);
  return worksheet;
}

/** Map vendor products (+ nested variants) into bulk-update template sheets. */
export function mapProductsToBulkUpdateSheets(products = [], references = {}) {
  const brands = Array.isArray(references.brands) ? references.brands : [];
  const subcategories = Array.isArray(references.subcategories) ? references.subcategories : [];

  const productRows = [];
  const variantRows = [];
  const galleryRows = [];

  products.forEach((product) => {
    if (!product || typeof product !== "object") return;
    const productId = product.id || product.product_id || "";
    if (!productId) return;

    const subcategoryId =
      product.product_subcategory_id ||
      product.product_subcategory?.id ||
      resolveByName(
        subcategories,
        product.product_subcategory_name || product.product_subcategory
      );
    const brandId =
      product.brand_name_id ||
      product.brand_id ||
      product.brand?.id ||
      resolveByName(brands, product.brand_name || product.brand?.name);

    productRows.push({
      product_id: productId,
      name: product.name || "",
      product_subcategory_id: subcategoryId || "",
      brand_name_id: brandId || "",
      manufacturer: product.manufacturer || "",
      origin: product.origin || "",
      short_description: product.short_description || "",
      full_description: product.full_description || "",
      how_to_use: product.how_to_use || "",
      health_disease_ids: formatHealthDiseaseIds(product),
      benifits: product.benifits || "",
      treatment_type: product.treatment_type || "",
      compositions: product.compositions || "",
      side_effects: product.side_effects || "",
      dosages: product.dosages || "",
      safety_information: product.safety_information || "",
      model_number: product.model_number || "",
      is_nutrition: boolCell(product.is_nutrition, true),
      is_featured: boolCell(product.is_featured, false),
      is_active: boolCell(product.is_active, true),
    });

    const variants = Array.isArray(product.variants) ? product.variants : [];
    variants.forEach((variant, variantIndex) => {
      if (!variant || typeof variant !== "object") return;
      const vendorSku =
        variant.vendor_sku_code || variant.sku_code || variant.sku || "";
      const { tax_name } = pickTax(variant.taxes);

      const variantId = variant.id || variant.variant_id || "";
      if (!variantId) return;

      variantRows.push({
        product_id: productId,
        variant_id: variantId,
        vendor_sku_code: vendorSku,
        title: variant.title || "",
        is_default: boolCell(
          variant.is_default,
          variantIndex === 0 && variants.length > 0
        ),
        physical_state: variant.physical_state || "",
        calculation_mode: variant.calculation_mode || "selling_price",
        cost_per_item: variant.cost_per_item ?? "",
        size: variant.size ?? "",
        weightage: variant.weightage || "",
        selling_price: variant.selling_price ?? "",
        mrp: variant.mrp ?? "",
        discount: variant.discount ?? "",
        is_free_shipping: boolCell(variant.is_free_shipping, false),
        shipping_amount: variant.shipping_amount ?? "",
        is_returnable: boolCell(variant.is_returnable, false),
        returnable_days: variant.returnable_days ?? 0,
        pay_on_delivery: boolCell(variant.pay_on_delivery, false),
        prescription_required: boolCell(variant.prescription_required, false),
        expire_at: formatExpireAt(variant.expire_at),
        tax_name,
      });

      collectVariantMedia(variant).forEach((media) => {
        galleryRows.push({
          product_id: productId,
          variant_id: variantId,
          media_url: media.media_url,
          media_type: media.media_type,
          is_cover: media.is_cover,
        });
      });
    });
  });

  return { productRows, variantRows, galleryRows };
}

function buildReferencesSheet(references = {}) {
  const subcategories = Array.isArray(references.subcategories)
    ? references.subcategories
    : [];
  const brands = Array.isArray(references.brands) ? references.brands : [];
  const diseases = Array.isArray(references.diseases) ? references.diseases : [];
  const physicalStates = Array.isArray(references.physicalStates)
    ? references.physicalStates
    : PHYSICAL_STATES;

  const maxRows = Math.max(
    subcategories.length,
    brands.length,
    diseases.length,
    physicalStates.length,
    1
  );

  const aoa = [
    [
      "product_subcategory_id",
      "product_subcategory_name",
      null,
      null,
      "brand_name_id",
      "brand_name",
      null,
      null,
      "health_disease_id",
      "health_disease_name",
      null,
      null,
      "physical_state",
    ],
  ];

  for (let i = 0; i < maxRows; i += 1) {
    const subcategory = subcategories[i];
    const brand = brands[i];
    const disease = diseases[i];
    aoa.push([
      subcategory?.id || subcategory?.pk || "",
      subcategory?.name || subcategory?.product_subcategory_name || "",
      null,
      null,
      brand?.id || brand?.brand_name_id || brand?.pk || "",
      brand?.name || brand?.brand_name || "",
      null,
      null,
      disease?.id || disease?.health_disease_id || disease?.pk || "",
      disease?.name || disease?.health_disease_name || "",
      null,
      null,
      physicalStates[i] || "",
    ]);
  }

  return XLSX.utils.aoa_to_sheet(aoa);
}

/** Export products in the same multi-sheet format as the bulk-update template. */
export function exportBulkUpdateWorkbook(filename, products = [], references = {}) {
  const { productRows, variantRows, galleryRows } = mapProductsToBulkUpdateSheets(
    products,
    references
  );

  if (!productRows.length) return false;

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFromObjects(BULK_UPDATE_PRODUCT_HEADERS, productRows),
    "Products"
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFromObjects(BULK_UPDATE_VARIANT_HEADERS, variantRows),
    "Variants"
  );
  XLSX.utils.book_append_sheet(
    workbook,
    sheetFromObjects(BULK_UPDATE_GALLERY_HEADERS, galleryRows),
    "Gallery"
  );
  XLSX.utils.book_append_sheet(workbook, buildReferencesSheet(references), "References");
  XLSX.utils.book_append_sheet(
    workbook,
    XLSX.utils.aoa_to_sheet(BULK_UPDATE_INSTRUCTIONS),
    "Instructions"
  );
  XLSX.writeFile(workbook, filename);
  return true;
}
