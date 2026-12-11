const MAX_FILE_SIZE = 100 * 1024 * 1024;

const themeToggle = document.querySelector("#themeToggle");
const storedTheme = localStorage.getItem("pdflove-theme");
const preferredTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
const initialTheme = storedTheme === "dark" || storedTheme === "light" ? storedTheme : preferredTheme;

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light mode" : "Switch to dark mode");
  localStorage.setItem("pdflove-theme", theme);
}

applyTheme(initialTheme);
themeToggle.addEventListener("click", () => {
  applyTheme(document.documentElement.dataset.theme === "dark" ? "light" : "dark");
});

const librarySources = {
  jszip: "https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js",
  jspdf: "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js",
  tesseract: "https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js",
  docx: "https://cdn.jsdelivr.net/npm/docx@9/build/index.umd.js",
  pdfjs: "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js",
  pdflib: "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js",
  xlsx: "https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js",
  mammoth: "https://cdnjs.cloudflare.com/ajax/libs/mammoth/1.8.0/mammoth.browser.min.js",
  qrcode: "https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js",
  heic2any: "https://cdnjs.cloudflare.com/ajax/libs/heic2any/0.0.4/heic2any.min.js",
};

const libraryChecks = {
  jszip: () => Boolean(window.JSZip),
  jspdf: () => Boolean(window.jspdf),
  tesseract: () => Boolean(window.Tesseract),
  docx: () => Boolean(window.docx),
  pdfjs: () => Boolean(window.pdfjsLib),
  pdflib: () => Boolean(window.PDFLib),
  xlsx: () => Boolean(window.XLSX),
  mammoth: () => Boolean(window.mammoth),
  qrcode: () => Boolean(window.QRCode),
  heic2any: () => Boolean(window.heic2any),
};

const loadingLibraries = new Map();

function loadLibrary(name) {
  if (libraryChecks[name]?.()) return Promise.resolve();
  if (loadingLibraries.has(name)) return loadingLibraries.get(name);

  const promise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = librarySources[name];
    script.async = true;
    script.onload = () => {
      if (libraryChecks[name]?.()) resolve();
      else reject(new Error(`${name} failed to initialize.`));
    };
    script.onerror = () => reject(new Error(`${name} could not be loaded.`));
    document.head.appendChild(script);
  });

  loadingLibraries.set(name, promise);
  return promise;
}

function loadLibraries(...names) {
  return Promise.all(names.map(loadLibrary));
}

const elements = {
  dropZone: document.querySelector("#dropZone"),
  fileInput: document.querySelector("#fileInput"),
  filePanel: document.querySelector("#filePanel"),
  fileName: document.querySelector("#fileName"),
  fileMeta: document.querySelector("#fileMeta"),
  removeButton: document.querySelector("#removeButton"),
  convertButton: document.querySelector("#convertButton"),
  downloadButton: document.querySelector("#downloadButton"),
  progressTrack: document.querySelector("#progressTrack"),
  progressFill: document.querySelector("#progressFill"),
  statusText: document.querySelector("#statusText"),
  toast: document.querySelector("#toast"),
  jpgDropZone: document.querySelector("#jpgDropZone"),
  jpgInput: document.querySelector("#jpgInput"),
  jpgResult: document.querySelector("#jpgResult"),
  jpgFileName: document.querySelector("#jpgFileName"),
  jpgFileMeta: document.querySelector("#jpgFileMeta"),
  jpgPreview: document.querySelector("#jpgPreview"),
  jpgRemove: document.querySelector("#jpgRemove"),
  ocrText: document.querySelector("#ocrText"),
  ocrButton: document.querySelector("#ocrButton"),
  downloadDocx: document.querySelector("#downloadDocx"),
  ocrProgress: document.querySelector("#ocrProgress"),
  ocrProgressFill: document.querySelector("#ocrProgressFill"),
  ocrStatus: document.querySelector("#ocrStatus"),
  toolTitle: document.querySelector("#toolTitle"),
  toolDescription: document.querySelector("#toolDescription"),
  toolIcon: document.querySelector("#toolIcon"),
  toolDropTitle: document.querySelector("#toolDropTitle"),
  toolDropHint: document.querySelector("#toolDropHint"),
  toolFileHint: document.querySelector("#toolFileHint"),
  toolDropZone: document.querySelector("#toolDropZone"),
  toolFileInput: document.querySelector("#toolFileInput"),
  toolResult: document.querySelector("#toolResult"),
  toolFileName: document.querySelector("#toolFileName"),
  toolFileMeta: document.querySelector("#toolFileMeta"),
  toolRemove: document.querySelector("#toolRemove"),
  toolTextWrap: document.querySelector("#toolTextWrap"),
  toolText: document.querySelector("#toolText"),
  toolQrWrap: document.querySelector("#toolQrWrap"),
  qrValue: document.querySelector("#qrValue"),
  qrCanvas: document.querySelector("#qrCanvas"),
  toolProgress: document.querySelector("#toolProgress"),
  toolProgressFill: document.querySelector("#toolProgressFill"),
  toolStatus: document.querySelector("#toolStatus"),
  toolRun: document.querySelector("#toolRun"),
};

let selectedFile = null;
let generatedPdf = null;
let toastTimer = null;
let selectedJpg = null;
let jpgPreviewUrl = null;
let activeTool = null;
let activeToolFile = null;

const toolConfigs = {
  "pdf-text": ["PDF to Text", "Extract searchable text from a PDF.", "PDF", ".pdf", "application/pdf"],
  "pdf-word": ["PDF to Word", "Turn PDF text into an editable Word document.", "PDF", ".pdf", "application/pdf"],
  "text-pdf": ["Text to PDF", "Create a PDF from plain text.", "TXT", ".txt,text/plain", "text"],
  "text-word": ["Text to Word", "Create an editable Word document from plain text.", "TXT", ".txt,text/plain", "text"],
  invert: ["Invert Image", "Invert the colors of an image.", "IMG", ".jpg,.jpeg,.png,image/*", "image/*"],
  "text-image": ["Text to Image", "Render text as a downloadable PNG image.", "TXT", null, "text"],
  "image-pdf": ["Image to PDF", "Place an image into a clean PDF page.", "IMG", ".jpg,.jpeg,.png,image/*", "image/*"],
  "image-translate": ["Image Translator", "Extract text from an image and translate it to English.", "A↔A", ".jpg,.jpeg,.png,image/*", "image"],
  "qr-scan": ["QR Code Scanner", "Read a QR code or barcode from an image.", "QR", ".jpg,.jpeg,.png,image/*", "image"],
  "word-pdf": ["Word to PDF", "Convert DOCX text and formatting to PDF.", "DOC", ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  "pdf-jpg": ["PDF to JPG", "Export each PDF page as a JPG image.", "PDF", ".pdf", "application/pdf"],
  "merge-pdf": ["Merge PDF", "Combine multiple PDFs into one file.", "PDF", ".pdf", "application/pdf", true],
  "jpg-excel": ["JPG to Excel", "Extract image text into spreadsheet rows.", "JPG", ".jpg,.jpeg,image/jpeg", "image"],
  "qr-create": ["QR Code Generator", "Create a QR code from any text.", "QR", null, "qr"],
  "word-jpg": ["Word to JPG", "Render a Word document as a JPG image.", "DOC", ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  "pdf-excel": ["PDF to Excel", "Extract PDF table-like text into Excel rows.", "PDF", ".pdf", "application/pdf"],
  barcode: ["Barcode Scanner", "Read a barcode from an image.", "|||", ".jpg,.jpeg,.png,image/*", "image"],
  "pdf-csv": ["PDF to CSV", "Extract PDF text into CSV rows.", "PDF", ".pdf", "application/pdf"],
  "excel-jpg": ["Excel to JPG", "Render the first worksheet as an image.", "XLS", ".xlsx,.xls", "spreadsheet"],
  "word-excel": ["Word to Excel", "Extract Word text into spreadsheet rows.", "DOC", ".docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
  "csv-excel": ["CSV to Excel", "Convert CSV data to an XLSX workbook.", "CSV", ".csv,text/csv", "text"],
  "excel-pdf": ["Excel to PDF", "Render worksheet data into a PDF.", "XLS", ".xlsx,.xls", "spreadsheet"],
  "html-pdf": ["HTML to PDF", "Convert HTML content to a PDF.", "HTML", ".html,.htm,text/html", "text"],
  "pdf-html": ["PDF to HTML", "Extract PDF text into a readable HTML file.", "PDF", ".pdf", "application/pdf"],
  "batch-image": ["Batch Image to Text", "Extract text from multiple images.", "IMG", ".jpg,.jpeg,.png,image/*", "image", true],
  "ppt-pdf": ["PPT to PDF", "Render PPTX text slides into a PDF.", "PPT", ".pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  "excel-csv": ["Excel to CSV", "Export the first worksheet as CSV.", "XLS", ".xlsx,.xls", "spreadsheet"],
  bank: ["Bank Statement Converter", "Extract statement text and export structured CSV.", "BANK", ".pdf,.jpg,.jpeg,.png", "document"],
  heic: ["HEIC to JPG", "Convert HEIC images to JPG.", "HEIC", ".heic,.heif", "image/heic"],
};

const toolLibraries = {
  "text-pdf": ["jspdf"],
  "text-word": ["docx"],
  "image-pdf": ["jspdf"],
  "image-translate": ["tesseract"],
  "word-pdf": ["mammoth", "jspdf"],
  "pdf-jpg": ["pdfjs", "jszip"],
  "merge-pdf": ["pdflib"],
  "jpg-excel": ["tesseract", "xlsx"],
  "qr-create": ["qrcode"],
  "word-jpg": ["mammoth"],
  "pdf-word": ["pdfjs", "docx"],
  "pdf-text": ["pdfjs"],
  "pdf-excel": ["pdfjs", "xlsx"],
  "pdf-csv": ["pdfjs"],
  "pdf-html": ["pdfjs"],
  "word-excel": ["mammoth", "xlsx"],
  "csv-excel": ["xlsx"],
  "excel-pdf": ["xlsx", "jspdf"],
  "excel-jpg": ["xlsx"],
  "excel-csv": ["xlsx"],
  "html-pdf": ["jspdf"],
  "batch-image": ["tesseract", "xlsx"],
  "ppt-pdf": ["jszip", "jspdf"],
  bank: ["pdfjs", "xlsx"],
  heic: ["heic2any"],
};

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("visible"), 3200);
}

function setProgress(value, label) {
  elements.progressTrack.hidden = false;
  elements.progressFill.style.width = `${value}%`;
  elements.statusText.textContent = label;
}

function resetState() {
  selectedFile = null;
  generatedPdf = null;
  elements.fileInput.value = "";
  elements.dropZone.hidden = false;
  elements.filePanel.hidden = true;
  elements.progressTrack.hidden = true;
  elements.progressFill.style.width = "0";
  elements.statusText.textContent = "";
  elements.convertButton.hidden = false;
  elements.convertButton.disabled = false;
  elements.downloadButton.hidden = true;
}

function selectFile(file) {
  if (!file) return;

  if (!file.name.toLowerCase().endsWith(".epub")) {
    showToast("Please choose a valid .epub file.");
    return;
  }

  if (file.size > MAX_FILE_SIZE) {
    showToast("That file is larger than the 100 MB limit.");
    return;
  }

  selectedFile = file;
  generatedPdf = null;
  elements.fileName.textContent = file.name;
  elements.fileMeta.textContent = `${formatBytes(file.size)} · EPUB ebook`;
  elements.dropZone.hidden = true;
  elements.filePanel.hidden = false;
  elements.progressTrack.hidden = true;
  elements.statusText.textContent = "Ready to convert";
  elements.convertButton.hidden = false;
  elements.convertButton.disabled = false;
  elements.downloadButton.hidden = true;
}

function decodeXmlPath(path) {
  return decodeURIComponent(path).replaceAll("\\", "/");
}

function resolvePath(basePath, target) {
  const cleanTarget = decodeXmlPath(target.split("#")[0]);
  if (cleanTarget.startsWith("/")) return cleanTarget.slice(1);

  const baseParts = basePath.split("/");
  baseParts.pop();
  const targetParts = cleanTarget.split("/");
  const resolved = [...baseParts];

  targetParts.forEach((part) => {
    if (!part || part === ".") return;
    if (part === "..") resolved.pop();
    else resolved.push(part);
  });

  return resolved.join("/");
}

function getZipFile(zip, path) {
  return zip.file(path) || zip.file(path.replace(/\//g, "\\"));
}

async function getEpubData(file) {
  const zip = await JSZip.loadAsync(file);
  const containerFile = getZipFile(zip, "META-INF/container.xml");
  if (!containerFile) throw new Error("This EPUB does not contain a valid container file.");

  const containerText = await containerFile.async("text");
  const containerDoc = new DOMParser().parseFromString(containerText, "application/xml");
  const rootfile = containerDoc.querySelector("rootfile");

  if (!rootfile) throw new Error("This EPUB does not contain a valid package file.");

  const opfPath = decodeXmlPath(rootfile.getAttribute("full-path"));
  const opfFile = getZipFile(zip, opfPath);
  if (!opfFile) throw new Error("This EPUB does not contain a valid package file.");

  const opfText = await opfFile.async("text");
  const opfDoc = new DOMParser().parseFromString(opfText, "application/xml");

  const manifest = new Map();
  opfDoc.querySelectorAll("manifest > item").forEach((item) => {
    manifest.set(item.getAttribute("id"), {
      href: item.getAttribute("href"),
      mediaType: item.getAttribute("media-type"),
    });
  });

  const spineIds = [...opfDoc.querySelectorAll("spine > itemref")].map((item) =>
    item.getAttribute("idref")
  );

  const title =
    opfDoc.querySelector("metadata title")?.textContent?.trim() ||
    file.name.replace(/\.epub$/i, "");

  const chapters = [];
  for (let index = 0; index < spineIds.length; index += 1) {
    const item = manifest.get(spineIds[index]);
    if (!item || !item.mediaType?.includes("html")) continue;

    const chapterPath = resolvePath(opfPath, item.href);
    const chapterFile = getZipFile(zip, chapterPath);
    if (!chapterFile) continue;

    const chapterHtml = await chapterFile.async("text");
    const chapterDoc = new DOMParser().parseFromString(chapterHtml, "application/xhtml+xml");
    const body = chapterDoc.querySelector("body");
    if (!body) continue;

    const imagePromises = [...body.querySelectorAll("img")].map(async (image) => {
      const source = image.getAttribute("src");
      if (!source || source.startsWith("data:")) return;

      const imagePath = resolvePath(chapterPath, source);
      const imageFile = getZipFile(zip, imagePath);
      if (!imageFile) return;

      const mime = image.getAttribute("data-mime") || guessMimeType(imagePath);
      const bytes = await imageFile.async("base64");
      image.setAttribute("src", `data:${mime};base64,${bytes}`);
    });

    await Promise.all(imagePromises);
    chapters.push(body.innerHTML);
    setProgress(12 + Math.round(((index + 1) / spineIds.length) * 22), `Reading chapter ${index + 1} of ${spineIds.length}…`);
  }

  if (!chapters.length) throw new Error("No readable chapters were found in this EPUB.");
  return { title, chapters };
}

function guessMimeType(path) {
  const extension = path.split(".").pop()?.toLowerCase();
  const mimeTypes = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
  };
  return mimeTypes[extension] || "application/octet-stream";
}

async function renderPdf({ title, chapters }) {
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
    compress: true,
  });

  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 54;
  const contentWidth = pageWidth - margin * 2;
  const bottomMargin = 54;
  let y = margin;

  function ensureSpace(height) {
    if (y + height <= pageHeight - bottomMargin) return;
    pdf.addPage();
    y = margin;
  }

  function writeText(text, size, bold = false, spacing = 14) {
    const cleanText = text.replace(/\s+/g, " ").trim();
    if (!cleanText) return;

    pdf.setFont("helvetica", bold ? "bold" : "normal");
    pdf.setFontSize(size);
    const lines = pdf.splitTextToSize(cleanText, contentWidth);
    const lineHeight = size * 1.35;

    lines.forEach((line) => {
      ensureSpace(lineHeight);
      pdf.text(line, margin, y);
      y += lineHeight;
    });
    y += spacing;
  }

  setProgress(38, "Preparing PDF pages…");
  writeText(title, 22, true, 24);

  chapters.forEach((chapter, chapterIndex) => {
    const chapterDocument = new DOMParser().parseFromString(
      `<body>${chapter}</body>`,
      "application/xhtml+xml"
    );
    const chapterBody = chapterDocument.querySelector("body");
    const blocks = chapterBody
      ? [...chapterBody.querySelectorAll("h1,h2,h3,h4,h5,h6,p,li,blockquote,pre")]
      : [];

    if (chapterIndex > 0) {
      pdf.addPage();
      y = margin;
    }

    if (!blocks.length && chapterBody?.textContent?.trim()) {
      writeText(chapterBody.textContent, 11, false, 8);
    } else {
      blocks.forEach((block) => {
        const tag = block.tagName.toLowerCase();
        const heading = /^h[1-6]$/.test(tag);
        const quote = tag === "blockquote";
        const preformatted = tag === "pre";
        const text = block.textContent || "";
        writeText(text, heading ? 15 : quote ? 11 : 11, heading, heading ? 18 : quote ? 12 : 8);
        if (preformatted) y += 4;
      });
    }

    setProgress(
      42 + Math.round(((chapterIndex + 1) / chapters.length) * 50),
      `Rendering chapter ${chapterIndex + 1} of ${chapters.length}…`
    );
  });

  pdf.setProperties({ title, subject: "Converted from EPUB" });

  return pdf;
}

function escapeHtml(value) {
  const node = document.createElement("span");
  node.textContent = value;
  return node.innerHTML;
}

async function convert() {
  if (!selectedFile || elements.convertButton.disabled) return;

  elements.convertButton.disabled = true;
  elements.downloadButton.hidden = true;
  setProgress(5, "Opening your EPUB…");

  try {
    await loadLibraries("jszip", "jspdf");
    const epubData = await getEpubData(selectedFile);
    generatedPdf = await renderPdf(epubData);
    setProgress(100, "Your PDF is ready");
    elements.convertButton.hidden = true;
    elements.downloadButton.hidden = false;
  } catch (error) {
    console.error(error);
    elements.convertButton.disabled = false;
    elements.progressTrack.hidden = true;
    elements.statusText.textContent = "Conversion failed";
    showToast(error.message || "Could not convert this EPUB. Please try another file.");
  }
}

function download() {
  if (!generatedPdf) return;
  const baseName = selectedFile.name.replace(/\.epub$/i, "");
  generatedPdf.save(`${baseName}.pdf`);
  showToast("Your PDF has been downloaded.");
}

function selectJpg(file) {
  if (!file) return;

  const validType = ["image/jpeg", "image/jpg"].includes(file.type) ||
    /\.(jpg|jpeg)$/i.test(file.name);
  if (!validType) {
    showToast("Please choose a valid JPG or JPEG image.");
    return;
  }

  if (file.size > 20 * 1024 * 1024) {
    showToast("That image is larger than the 20 MB limit.");
    return;
  }

  if (jpgPreviewUrl) URL.revokeObjectURL(jpgPreviewUrl);
  selectedJpg = file;
  jpgPreviewUrl = URL.createObjectURL(file);
  elements.jpgFileName.textContent = file.name;
  elements.jpgFileMeta.textContent = `${formatBytes(file.size)} · JPG image`;
  elements.jpgPreview.src = jpgPreviewUrl;
  elements.ocrText.value = "";
  elements.downloadDocx.disabled = true;
  elements.jpgDropZone.hidden = true;
  elements.jpgResult.hidden = false;
  elements.ocrProgress.hidden = true;
}

function resetJpg() {
  if (jpgPreviewUrl) URL.revokeObjectURL(jpgPreviewUrl);
  selectedJpg = null;
  jpgPreviewUrl = null;
  elements.jpgInput.value = "";
  elements.jpgPreview.removeAttribute("src");
  elements.ocrText.value = "";
  elements.downloadDocx.disabled = true;
  elements.jpgDropZone.hidden = false;
  elements.jpgResult.hidden = true;
  elements.ocrProgress.hidden = true;
}

async function extractText() {
  if (!selectedJpg || elements.ocrButton.disabled) return;

  elements.ocrButton.disabled = true;
  elements.downloadDocx.disabled = true;
  elements.ocrProgress.hidden = false;
  elements.ocrProgressFill.style.width = "0";
  elements.ocrStatus.textContent = "Starting OCR…";

  try {
    await loadLibraries("tesseract", "docx");
    const result = await window.Tesseract.recognize(selectedJpg, "eng", {
      logger(message) {
        if (message.status === "recognizing text") {
          const percent = Math.round((message.progress || 0) * 100);
          elements.ocrProgressFill.style.width = `${percent}%`;
          elements.ocrStatus.textContent = `Reading text… ${percent}%`;
        } else if (message.status === "loading tesseract core") {
          elements.ocrStatus.textContent = "Loading OCR engine…";
        }
      },
    });

    elements.ocrText.value = result.data.text.trim();
    elements.ocrProgressFill.style.width = "100%";
    elements.ocrStatus.textContent = result.data.text.trim()
      ? "Text extracted successfully"
      : "No readable text was found";
    elements.downloadDocx.disabled = !result.data.text.trim();
  } catch (error) {
    console.error(error);
    elements.ocrStatus.textContent = "Text extraction failed";
    showToast("Could not read text from this image. Try a clearer JPG.");
  } finally {
    elements.ocrButton.disabled = false;
  }
}

async function downloadWord() {
  const text = elements.ocrText.value.trim();
  if (!text) return;

  await loadLibraries("docx");
  const { Document, Packer, Paragraph, TextRun } = window.docx;
  const paragraphs = text.split(/\n+/).filter(Boolean).map(
    (line) => new Paragraph({
      children: [new TextRun({ text: line, size: 22 })],
      spacing: { after: 160 },
    })
  );
  const wordDocument = new Document({
    sections: [{
      properties: {},
      children: [
        new Paragraph({
          children: [new TextRun({ text: selectedJpg.name.replace(/\.(jpg|jpeg)$/i, ""), bold: true, size: 32 })],
          spacing: { after: 280 },
        }),
        ...paragraphs,
      ],
    }],
  });

  const blob = await Packer.toBlob(wordDocument);
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${selectedJpg.name.replace(/\.(jpg|jpeg)$/i, "")}.docx`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  showToast("Your Word document has been downloaded.");
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function setToolProgress(percent, label) {
  elements.toolProgress.hidden = false;
  elements.toolProgressFill.style.width = `${percent}%`;
  elements.toolStatus.textContent = label;
}

function activateTool(tool) {
  const config = toolConfigs[tool];
  if (!config) return;

  activeTool = tool;
  activeToolFile = null;
  elements.toolTitle.textContent = config[0];
  elements.toolDescription.textContent = config[1];
  elements.toolIcon.textContent = config[2];
  elements.toolDropTitle.textContent = config[3] ? `Choose ${config[2]} file${config[5] ? "s" : ""}` : "Enter your content";
  elements.toolDropHint.textContent = config[5] ? "Select multiple files to combine" : "Your file stays on this device";
  elements.toolFileHint.textContent = config[3] || "Text or an image";
  elements.toolFileInput.accept = config[3] || "";
  elements.toolFileInput.multiple = Boolean(config[5]);
  elements.toolDropZone.hidden = config[4] === "text" || config[4] === "qr";
  elements.toolResult.hidden = config[4] !== "text" && config[4] !== "qr";
  elements.toolTextWrap.hidden = config[4] !== "text";
  elements.toolQrWrap.hidden = config[4] !== "qr";
  elements.toolText.value = "";
  elements.toolProgress.hidden = true;
  elements.toolRun.textContent = tool === "qr-create" ? "Generate QR code" : "Convert";
  elements.toolRun.disabled = false;

  if (config[4] === "text") {
    elements.toolText.placeholder = tool === "html-pdf"
      ? "<h1>Your document</h1>"
      : "Enter text to convert…";
  }

  if (config[4] === "qr") {
    elements.qrValue.value = "";
    const context = elements.qrCanvas.getContext("2d");
    context.clearRect(0, 0, 280, 280);
  }
}

function selectToolFiles(files) {
  if (!files?.length) return;
  activeToolFile = elements.toolFileInput.multiple ? [...files] : files[0];
  const file = Array.isArray(activeToolFile) ? activeToolFile[0] : activeToolFile;
  elements.toolFileName.textContent = Array.isArray(activeToolFile)
    ? `${activeToolFile.length} files selected`
    : file.name;
  elements.toolFileMeta.textContent = Array.isArray(activeToolFile)
    ? activeToolFile.map((item) => formatBytes(item.size)).join(" + ")
    : `${formatBytes(file.size)} · ${file.type || "file"}`;
  elements.toolDropZone.hidden = true;
  elements.toolResult.hidden = false;
  elements.toolTextWrap.hidden = true;
  elements.toolQrWrap.hidden = true;
  elements.toolProgress.hidden = true;
}

function resetToolFile() {
  activeToolFile = null;
  elements.toolFileInput.value = "";
  elements.toolDropZone.hidden = false;
  elements.toolResult.hidden = true;
  elements.toolProgress.hidden = true;
}

async function readPdfText(file) {
  await loadLibraries("pdfjs");
  window.pdfjsLib.GlobalWorkerOptions.workerSrc =
    "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  const pages = [];

  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index);
    const content = await page.getTextContent();
    pages.push(content.items.map((item) => item.str).join(" "));
    setToolProgress(Math.round((index / pdf.numPages) * 80), `Reading page ${index} of ${pdf.numPages}…`);
  }

  return pages.join("\n\n");
}

async function readDocxText(file) {
  await loadLibraries("mammoth");
  const result = await window.mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return result.value;
}

async function createTextDocx(text, filename) {
  await loadLibraries("docx");
  const { Document, Packer, Paragraph, TextRun } = window.docx;
  const paragraphs = text.split(/\n+/).filter(Boolean).map((line) => new Paragraph({
    children: [new TextRun({ text: line, size: 22 })],
    spacing: { after: 140 },
  }));
  const wordDocument = new Document({
    sections: [{ properties: {}, children: paragraphs }],
  });
  downloadBlob(await Packer.toBlob(wordDocument), filename);
}

async function createTextPdf(text, filename, html = false) {
  await loadLibraries("jspdf");
  const { jsPDF } = window.jspdf;
  const pdf = new jsPDF({ unit: "pt", format: "a4" });
  const body = html ? text.replace(/<[^>]+>/g, " ") : text;
  const lines = pdf.splitTextToSize(body, 490);
  let y = 55;
  lines.forEach((line) => {
    if (y > 780) {
      pdf.addPage();
      y = 55;
    }
    pdf.text(line, 55, y);
    y += 17;
  });
  downloadBlob(pdf.output("blob"), filename);
}

async function createSpreadsheet(rows, filename, format = "xlsx") {
  await loadLibraries("xlsx");
  const worksheet = window.XLSX.utils.aoa_to_sheet(rows);
  const workbook = window.XLSX.utils.book_new();
  window.XLSX.utils.book_append_sheet(workbook, worksheet, "Sheet1");
  window.XLSX.writeFile(workbook, filename, { bookType: format });
}

function parseCsv(text) {
  return text.trim().split(/\r?\n/).map((row) =>
    row.split(",").map((cell) => cell.replace(/^"|"$/g, "").trim())
  );
}

function csvFromText(text) {
  return text.split(/\r?\n/).map((line) =>
    `"${line.replaceAll('"', '""')}"`
  ).join("\n");
}

async function imageToCanvas(file) {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const context = canvas.getContext("2d");
  context.drawImage(bitmap, 0, 0);
  bitmap.close();
  return canvas;
}

async function imageText(file) {
  await loadLibraries("tesseract");
  const result = await window.Tesseract.recognize(file, "eng", {
    logger(message) {
      if (message.status === "recognizing text") {
        setToolProgress(Math.round((message.progress || 0) * 100), `Reading image… ${Math.round((message.progress || 0) * 100)}%`);
      }
    },
  });
  return result.data.text.trim();
}

async function scanCode(file) {
  if (!("BarcodeDetector" in window)) {
    throw new Error("Barcode scanning is not supported by this browser. Use Chrome or Edge.");
  }
  const bitmap = await createImageBitmap(file);
  const detector = new BarcodeDetector({ formats: ["qr_code", "code_128", "ean_13", "ean_8", "upc_a", "upc_e", "code_39", "code_93", "itf"] });
  const codes = await detector.detect(bitmap);
  bitmap.close();
  if (!codes.length) throw new Error("No QR code or barcode was found.");
  return codes.map((code) => code.rawValue).join("\n");
}

async function renderPdfPages(file, outputType) {
  await loadLibraries("pdfjs");
  const buffer = await file.arrayBuffer();
  const pdf = await window.pdfjsLib.getDocument({ data: buffer }).promise;
  const images = [];

  for (let index = 1; index <= pdf.numPages; index += 1) {
    const page = await pdf.getPage(index);
    const viewport = page.getViewport({ scale: 1.5 });
    const canvas = document.createElement("canvas");
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvasContext: canvas.getContext("2d"), viewport }).promise;
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, outputType, 0.92));
    images.push({ blob, name: `${file.name.replace(/\.pdf$/i, "")}-${index}.${outputType === "image/jpeg" ? "jpg" : "png"}` });
    setToolProgress(Math.round((index / pdf.numPages) * 90), `Rendering page ${index} of ${pdf.numPages}…`);
  }

  if (images.length === 1) downloadBlob(images[0].blob, images[0].name);
  else {
    const zip = new JSZip();
    images.forEach((image) => zip.file(image.name, image.blob));
    downloadBlob(await zip.generateAsync({ type: "blob" }), `${file.name.replace(/\.pdf$/i, "")}-images.zip`);
  }
}

function generateQr() {
  const value = elements.qrValue.value.trim();
  if (!value) {
    showToast("Enter text or a URL first.");
    return;
  }
  if (!window.QRCode) throw new Error("QR generator is still loading.");
  const host = document.createElement("div");
  new window.QRCode(host, { text: value, width: 280, height: 280, correctLevel: window.QRCode.CorrectLevel.H });
  window.setTimeout(() => {
    const source = host.querySelector("canvas");
    if (source) {
      const context = elements.qrCanvas.getContext("2d");
      context.clearRect(0, 0, 280, 280);
      context.drawImage(source, 0, 0, 280, 280);
      elements.qrCanvas.toBlob((blob) => downloadBlob(blob, "qr-code.png"));
    }
  }, 100);
}

async function runTool() {
  if (!activeTool || elements.toolRun.disabled) return;
  const config = toolConfigs[activeTool];
  elements.toolRun.disabled = true;
  setToolProgress(4, "Starting…");

  try {
    await loadLibraries(...(toolLibraries[activeTool] || []));
    if (activeTool === "qr-create") {
      generateQr();
      setToolProgress(100, "QR code ready");
      return;
    }

    const textTools = ["text-pdf", "text-word", "text-image", "html-pdf"];
    if (!activeToolFile && !textTools.includes(activeTool)) {
      throw new Error("Choose a file first.");
    }
    const file = Array.isArray(activeToolFile) ? activeToolFile[0] : activeToolFile;
    const fileName = file ? file.name.replace(/\.[^.]+$/, "") : "document";

    if (activeTool === "text-pdf") {
      if (!elements.toolText.value.trim()) throw new Error("Enter some text first.");
      await createTextPdf(elements.toolText.value, "text-document.pdf");
    } else if (activeTool === "text-word") {
      if (!elements.toolText.value.trim()) throw new Error("Enter some text first.");
      await createTextDocx(elements.toolText.value, "text-document.docx");
    } else if (activeTool === "html-pdf") {
      if (!elements.toolText.value.trim()) throw new Error("Enter HTML first.");
      await createTextPdf(elements.toolText.value, "html-document.pdf", true);
    } else if (activeTool === "invert") {
      const canvas = await imageToCanvas(file);
      const context = canvas.getContext("2d");
      const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
      for (let index = 0; index < imageData.data.length; index += 4) {
        imageData.data[index] = 255 - imageData.data[index];
        imageData.data[index + 1] = 255 - imageData.data[index + 1];
        imageData.data[index + 2] = 255 - imageData.data[index + 2];
      }
      context.putImageData(imageData, 0, 0);
      canvas.toBlob((blob) => downloadBlob(blob, `${fileName}-inverted.png`), "image/png");
    } else if (activeTool === "text-image") {
      if (!elements.toolText.value.trim()) throw new Error("Enter some text first.");
      const canvas = document.createElement("canvas");
      canvas.width = 1400;
      canvas.height = 1000;
      const context = canvas.getContext("2d");
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#19211d";
      context.font = "42px Arial";
      const lines = elements.toolText.value.split(/\r?\n/);
      lines.forEach((line, index) => context.fillText(line, 60, 90 + index * 58));
      canvas.toBlob((blob) => downloadBlob(blob, "text-image.png"), "image/png");
    } else if (activeTool === "image-pdf") {
      const canvas = await imageToCanvas(file);
      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF({ orientation: canvas.width > canvas.height ? "landscape" : "portrait", unit: "pt", format: "a4" });
      const width = pdf.internal.pageSize.getWidth() - 80;
      const height = pdf.internal.pageSize.getHeight() - 80;
      const ratio = Math.min(width / canvas.width, height / canvas.height);
      pdf.addImage(canvas.toDataURL("image/jpeg", 0.92), "JPEG", 40, 40, canvas.width * ratio, canvas.height * ratio);
      pdf.save(`${fileName}.pdf`);
    } else if (activeTool === "pdf-text" || activeTool === "pdf-excel" || activeTool === "pdf-csv" || activeTool === "pdf-html" || activeTool === "bank") {
      const text = await readPdfText(file);
      if (activeTool === "pdf-text") downloadBlob(new Blob([text], { type: "text/plain" }), `${fileName}.txt`);
      if (activeTool === "pdf-html") downloadBlob(new Blob([`<!doctype html><html><body><pre>${escapeHtml(text)}</pre></body></html>`], { type: "text/html" }), `${fileName}.html`);
      if (activeTool === "pdf-csv") downloadBlob(new Blob([csvFromText(text)], { type: "text/csv" }), `${fileName}.csv`);
      if (activeTool === "pdf-excel") await createSpreadsheet(text.split(/\n+/).map((line) => [line]), `${fileName}.xlsx`);
      if (activeTool === "bank") await createSpreadsheet(text.split(/\n+/).filter(Boolean).map((line) => [line]), `${fileName}-statement.xlsx`);
    } else if (activeTool === "pdf-word") {
      await createTextDocx(await readPdfText(file), `${fileName}.docx`);
    } else if (activeTool === "pdf-jpg") {
      await renderPdfPages(file, "image/jpeg");
    } else if (activeTool === "merge-pdf") {
      const output = await window.PDFLib.PDFDocument.create();
      for (const pdfFile of activeToolFile) {
        const source = await window.PDFLib.PDFDocument.load(await pdfFile.arrayBuffer());
        const pages = await output.copyPages(source, source.getPageIndices());
        pages.forEach((page) => output.addPage(page));
      }
      downloadBlob(new Blob([await output.save()], { type: "application/pdf" }), "merged.pdf");
    } else if (activeTool === "jpg-excel" || activeTool === "batch-image") {
      const files = Array.isArray(activeToolFile) ? activeToolFile : [activeToolFile];
      const rows = [];
      for (let index = 0; index < files.length; index += 1) {
        rows.push([files[index].name, await imageText(files[index])]);
        setToolProgress(Math.round(((index + 1) / files.length) * 90), `Reading image ${index + 1} of ${files.length}…`);
      }
      await createSpreadsheet(rows, `${fileName}-text.xlsx`);
    } else if (activeTool === "qr-scan" || activeTool === "barcode") {
      const code = await scanCode(file);
      downloadBlob(new Blob([code], { type: "text/plain" }), `${fileName}-scan.txt`);
      showToast(`Detected: ${code}`);
    } else if (activeTool === "word-pdf") {
      await createTextPdf(await readDocxText(file), `${fileName}.pdf`);
    } else if (activeTool === "word-jpg") {
      const text = await readDocxText(file);
      const canvas = document.createElement("canvas");
      canvas.width = 1400;
      canvas.height = 1800;
      const context = canvas.getContext("2d");
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = "#19211d";
      context.font = "34px Arial";
      text.split("\n").forEach((line, index) => context.fillText(line.slice(0, 95), 60, 80 + index * 44));
      canvas.toBlob((blob) => downloadBlob(blob, `${fileName}.jpg`), "image/jpeg", 0.92);
    } else if (activeTool === "word-excel") {
      const text = await readDocxText(file);
      await createSpreadsheet(text.split(/\n+/).filter(Boolean).map((line) => [line]), `${fileName}.xlsx`);
    } else if (activeTool === "csv-excel") {
      await createSpreadsheet(parseCsv(await file.text()), `${fileName}.xlsx`);
    } else if (activeTool === "excel-pdf" || activeTool === "excel-csv" || activeTool === "excel-jpg") {
      const workbook = window.XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = window.XLSX.utils.sheet_to_json(sheet, { header: 1 });
      if (activeTool === "excel-csv") {
        downloadBlob(new Blob([window.XLSX.utils.sheet_to_csv(sheet)], { type: "text/csv" }), `${fileName}.csv`);
      } else if (activeTool === "excel-pdf") {
        await createTextPdf(rows.map((row) => row.join("\t")).join("\n"), `${fileName}.pdf`);
      } else {
        const canvas = document.createElement("canvas");
        canvas.width = 1400;
        canvas.height = Math.max(500, rows.length * 42 + 100);
        const context = canvas.getContext("2d");
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.fillStyle = "#19211d";
        context.font = "26px Arial";
        rows.forEach((row, rowIndex) => context.fillText(row.join(" | ").slice(0, 110), 40, 50 + rowIndex * 42));
        canvas.toBlob((blob) => downloadBlob(blob, `${fileName}.jpg`), "image/jpeg", 0.92);
      }
    } else if (activeTool === "ppt-pdf") {
      const zip = await JSZip.loadAsync(file);
      const slideFiles = Object.keys(zip.files).filter((name) => /^ppt\/slides\/slide\d+\.xml$/.test(name)).sort();
      const texts = [];
      for (const slideFile of slideFiles) {
        const xml = await zip.file(slideFile).async("text");
        const doc = new DOMParser().parseFromString(xml, "application/xml");
        texts.push([...doc.getElementsByTagName("a:t")].map((node) => node.textContent).join(" "));
      }
      await createTextPdf(texts.join("\n\n"), `${fileName}.pdf`);
    } else if (activeTool === "heic") {
      if (!window.heic2any) throw new Error("HEIC converter failed to load.");
      const converted = await window.heic2any({ blob: file, toType: "image/jpeg", quality: 0.92 });
      downloadBlob(Array.isArray(converted) ? converted[0] : converted, `${fileName}.jpg`);
    } else if (activeTool === "image-translate") {
      const text = await imageText(file);
      downloadBlob(new Blob([text], { type: "text/plain" }), `${fileName}-ocr.txt`);
      showToast("Text extracted. Automatic translation requires a translation service.");
    }

    setToolProgress(100, "Your file is ready");
    showToast("Conversion complete.");
  } catch (error) {
    console.error(error);
    setToolProgress(100, "Conversion failed");
    showToast(error.message || "Could not convert this file.");
  } finally {
    elements.toolRun.disabled = false;
  }
}

elements.dropZone.addEventListener("click", () => elements.fileInput.click());
elements.dropZone.addEventListener("keydown", (event) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    elements.fileInput.click();
  }
});
elements.fileInput.addEventListener("change", () => selectFile(elements.fileInput.files[0]));
elements.removeButton.addEventListener("click", resetState);
elements.convertButton.addEventListener("click", convert);
elements.downloadButton.addEventListener("click", download);
elements.jpgInput.addEventListener("change", () => selectJpg(elements.jpgInput.files[0]));
elements.jpgRemove.addEventListener("click", resetJpg);
elements.ocrButton.addEventListener("click", extractText);
elements.downloadDocx.addEventListener("click", downloadWord);

document.querySelectorAll("[data-tool]").forEach((card) => {
  card.addEventListener("click", () => activateTool(card.dataset.tool));
});
elements.toolFileInput.addEventListener("change", () => selectToolFiles(elements.toolFileInput.files));
elements.toolRemove.addEventListener("click", resetToolFile);
elements.toolRun.addEventListener("click", runTool);

["dragenter", "dragover"].forEach((eventName) => {
  elements.toolDropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.toolDropZone.classList.add("dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  elements.toolDropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.toolDropZone.classList.remove("dragging");
  });
});

elements.toolDropZone.addEventListener("drop", (event) => selectToolFiles(event.dataTransfer.files));

["dragenter", "dragover"].forEach((eventName) => {
  elements.jpgDropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.jpgDropZone.classList.add("dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  elements.jpgDropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.jpgDropZone.classList.remove("dragging");
  });
});

elements.jpgDropZone.addEventListener("drop", (event) => selectJpg(event.dataTransfer.files[0]));

["dragenter", "dragover"].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.add("dragging");
  });
});

["dragleave", "drop"].forEach((eventName) => {
  elements.dropZone.addEventListener(eventName, (event) => {
    event.preventDefault();
    elements.dropZone.classList.remove("dragging");
  });
});

elements.dropZone.addEventListener("drop", (event) => selectFile(event.dataTransfer.files[0]));

const supportsFinePointer = window.matchMedia("(pointer: fine)").matches;
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

if (supportsFinePointer && !reducedMotion) {
  document.querySelectorAll(".tool-card, .converter-card, .feature-workbench").forEach((card) => {
    card.addEventListener("pointermove", (event) => {
      const bounds = card.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;
      const lift = card.classList.contains("tool-card") ? 22 : 14;
      card.style.transform = `rotateX(${y * -7}deg) rotateY(${x * 7}deg) translateZ(${lift}px)`;
    });

    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });
}
