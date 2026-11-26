import PDFDocument from "pdfkit";

// Brand this however you want. Shows on every report.
const BRAND = {
  name: "Audit Reports",
  tagline: "Website quality audit",
  color: "#2a5d3f",
  contact: "youremail@example.com",
};

const STATUS_COLOR = { pass: "#2a7a4a", warn: "#b47a1a", fail: "#b4332a" };
const STATUS_BG    = { pass: "#e4efe6", warn: "#f6ecd9", fail: "#f6e0dc" };

export function buildReport(res, data) {
  const doc = new PDFDocument({ size: "A4", margin: 50, bufferPages: true });
  doc.pipe(res);

  // ---- COVER PAGE ----
  // Header band
  doc.rect(0, 0, doc.page.width, 110).fill(BRAND.color);
  doc.fillColor("#fff")
     .fontSize(24).font("Helvetica-Bold").text(BRAND.name, 50, 40)
     .fontSize(11).font("Helvetica").text(BRAND.tagline, 50, 72);

  doc.fillColor("#000").moveDown(4);

  // Title
  doc.font("Helvetica-Bold").fontSize(26).text("Website Audit Report", 50, 150);
  doc.font("Helvetica").fontSize(11).fillColor("#666")
     .text(new Date().toLocaleDateString("en-IN", { day:"numeric", month:"long", year:"numeric" }));

  // Audited URL card
  doc.moveDown(2);
  doc.roundedRect(50, doc.y, doc.page.width - 100, 60, 6).fillAndStroke("#f7f6f2", "#e6e4dc");
  doc.fillColor("#666").fontSize(9).font("Helvetica").text("AUDITED URL", 65, doc.y - 50);
  doc.fillColor("#000").fontSize(13).font("Helvetica-Bold").text(data.url || "(pasted HTML)", 65, doc.y + 2, {
    width: doc.page.width - 130, ellipsis: true,
  });

  // Score ring
  doc.moveDown(5);
  const cx = doc.page.width / 2;
  const cy = doc.y + 70;
  const score = data.totalScore;

  // Background circle
  doc.lineWidth(12).strokeColor("#e6e4dc").circle(cx, cy, 60).stroke();
  // Score arc
  const startAngle = -Math.PI / 2;
  const endAngle = startAngle + (score / 100) * 2 * Math.PI;
  doc.lineWidth(12).strokeColor(BRAND.color)
     .path(describeArc(cx, cy, 60, startAngle, endAngle)).stroke();
  // Score number
  doc.font("Helvetica-Bold").fontSize(38).fillColor("#000")
     .text(String(score), cx - 40, cy - 22, { width: 80, align: "center" });
  doc.font("Helvetica").fontSize(10).fillColor("#666")
     .text("out of 100", cx - 40, cy + 20, { width: 80, align: "center" });

  // Category scores row
  doc.moveDown(6);
  const y = doc.y + 30;
  const colW = (doc.page.width - 100) / data.sections.length;
  data.sections.forEach((sec, i) => {
    const x = 50 + i * colW;
    doc.font("Helvetica").fontSize(9).fillColor("#666").text(sec.name.toUpperCase(), x, y, { width: colW - 10 });
    doc.font("Helvetica-Bold").fontSize(20).fillColor("#000")
       .text(String(sec.score), x, y + 14, { width: colW - 10 });
  });

  // Footer
  doc.font("Helvetica").fontSize(8).fillColor("#999")
     .text(`Contact: ${BRAND.contact}`, 50, doc.page.height - 50);

  // ---- DETAIL PAGES ----
  for (const section of data.sections) {
    doc.addPage();

    // Section header
    doc.rect(0, 0, doc.page.width, 70).fill(BRAND.color);
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(20).text(section.name, 50, 25);
    doc.font("Helvetica").fontSize(10)
       .text(`${section.checks.filter(c => c.s === "pass").length} of ${section.checks.length} checks passing  ·  Score: ${section.score}/100`, 50, 50);

    doc.y = 100;
    doc.fillColor("#000");

    for (const check of section.checks) {
      ensureSpace(doc, 70);
      drawCheck(doc, check);
    }
  }

  // ---- PAGE NUMBERS ----
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i++) {
    doc.switchToPage(i);
    doc.font("Helvetica").fontSize(8).fillColor("#999")
       .text(`Page ${i + 1} of ${range.count}`,
             doc.page.width - 100, doc.page.height - 30,
             { width: 50, align: "right" });
  }

  doc.end();
}

function drawCheck(doc, check) {
  const startY = doc.y;
  const bg = STATUS_BG[check.s] || "#f7f6f2";
  const fg = STATUS_COLOR[check.s] || "#333";

  // Badge
  doc.roundedRect(50, startY, 55, 20, 10).fill(bg);
  doc.fillColor(fg).font("Helvetica-Bold").fontSize(8)
     .text(check.s.toUpperCase(), 50, startY + 6, { width: 55, align: "center" });

  // Title + detail
  doc.fillColor("#000").font("Helvetica-Bold").fontSize(12)
     .text(check.t, 120, startY, { width: doc.page.width - 170 });

  doc.fillColor("#555").font("Helvetica").fontSize(10)
     .text(check.d, 120, doc.y + 2, { width: doc.page.width - 170 });

  doc.moveDown(1.2);
}

function ensureSpace(doc, needed) {
  if (doc.y + needed > doc.page.height - 50) doc.addPage();
}

// Describe an SVG-like arc as a PDFKit path (for the score ring).
function describeArc(cx, cy, r, start, end) {
  const steps = 60;
  let path = "";
  for (let i = 0; i <= steps; i++) {
    const t = start + (end - start) * (i / steps);
    const x = cx + r * Math.cos(t);
    const y = cy + r * Math.sin(t);
    path += (i === 0 ? "M " : "L ") + x + " " + y + " ";
  }
  return path;
}
