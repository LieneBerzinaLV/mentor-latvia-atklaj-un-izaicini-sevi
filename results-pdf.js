// Create the PDF in the browser so results stay on the device until shared.
window.createResultsPdf = function (sections, logo, totalCards) {
  const width = 620;
  const height = 877;
  const margin = 47;
  const bottom = height - 61;
  const planSpace = 84;
  const completed = sections.reduce((total, section) => total + section.items.length, 0);
  const pages = [];
  let canvas, context, cursor;

  function writeText(text, x, y, size, weight = 400) {
    context.font = weight + " " + size + "px Arial, sans-serif";
    context.fillStyle = "#000000";
    context.fillText(text, x, y);
  }

  function newPage() {
    canvas = document.createElement("canvas");
    canvas.width = width * 2;
    canvas.height = height * 2;
    context = canvas.getContext("2d", {alpha: false});
    context.scale(2, 2);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    context.fillStyle = "#00b469";
    context.fillRect(0, 0, width, 8);
    const logoWidth = 137;
    context.drawImage(logo, margin, 34, logoWidth, logoWidth * logo.height / logo.width);
    context.fillStyle = "#efeee6";
    context.beginPath();
    context.roundRect(margin, 91, width - margin * 2, 95, 14);
    context.fill();
    writeText("Atklāj un izaicini sevi", margin + 18, 131, 30, 700);
    writeText("Spēles rezultāti", margin + 18, 156, 15, 700);
    writeText(completed + " no " + totalCards + " kārtīm sašķirotas", margin + 162, 156, 15);
    context.fillStyle = "#efeee6";
    context.fillRect(margin, height - 49, width - margin * 2, 1);
    writeText("Atklāj un izaicini sevi", margin, height - 30, 11);
    context.textAlign = "right";
    writeText(String(pages.length + 1), width - margin, height - 30, 11, 700);
    context.textAlign = "left";
    cursor = 209;
  }

  function sectionHeader(section, continued) {
    context.fillStyle = section.color;
    context.beginPath();
    context.roundRect(margin, cursor, width - margin * 2, 32, 7);
    context.fill();
    writeText(section.label + (continued ? " (turpinājums)" : ""), margin + 11, cursor + 21, 15, 700);
    context.textAlign = "right";
    writeText(String(section.items.length), width - margin - 11, cursor + 21, 15, 700);
    context.textAlign = "left";
    cursor += 49;
  }

  function wrap(text) {
    context.font = "400 14px Arial, sans-serif";
    const lines = [];
    let line = "";
    for (const word of text.split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (line && context.measureText(next).width > width - margin * 2 - 25) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function itemText(item) {
    return typeof item === "string" ? item : item.text;
  }

  function itemHeight(item, lines) {
    return lines.length * 19 + 4 + (typeof item === "string" ? 0 : planSpace);
  }

  function writePlan(endDate) {
    const left = margin + 25;
    const right = width - margin;
    const endLabel = width / 2 + 5;
    writeText("Sākuma datums", left, cursor + 9, 12);
    writeText("Beigu datums", endLabel, cursor + 9, 12);
    if (endDate) writeText(endDate, endLabel + 105, cursor + 9, 12);
    writeText("Komentāri", left, cursor + 36, 12);
    context.strokeStyle = "#88867e";
    context.lineWidth = 0.75;
    context.beginPath();
    context.moveTo(left + 111, cursor + 14);
    context.lineTo(endLabel - 20, cursor + 14);
    context.moveTo(endLabel + 101, cursor + 14);
    context.lineTo(right, cursor + 14);
    context.moveTo(left + 76, cursor + 41);
    context.lineTo(right, cursor + 41);
    context.moveTo(left, cursor + 64);
    context.lineTo(right, cursor + 64);
    context.stroke();
    cursor += planSpace;
  }

  function finishPage() {
    const jpeg = canvas.toDataURL("image/jpeg", 0.9).split(",")[1];
    pages.push(Uint8Array.from(atob(jpeg), char => char.charCodeAt(0)));
  }

  newPage();
  for (const section of sections) {
    const firstItem = section.items[0];
    const firstHeight = firstItem ? itemHeight(firstItem, wrap(itemText(firstItem))) : 23;
    if (cursor + 49 + firstHeight > bottom) {
      finishPage();
      newPage();
    }
    sectionHeader(section, false);
    if (!section.items.length) {
      writeText("Šajā grupā nav kāršu.", margin + 10, cursor, 14);
      cursor += 23;
    }
    for (const item of section.items) {
      const lines = wrap(itemText(item));
      if (cursor + itemHeight(item, lines) > bottom) {
        finishPage();
        newPage();
        sectionHeader(section, true);
      }
      writeText("•", margin + 9, cursor, 14, 700);
      for (const line of lines) {
        writeText(line, margin + 25, cursor, 14);
        cursor += 19;
      }
      cursor += 4;
      if (typeof item !== "string") writePlan(item.endDate);
    }
    cursor += 11;
  }
  finishPage();

  const encoder = new TextEncoder();
  const pieces = [];
  const offsets = [0];
  let offset = 0;
  function add(value) {
    const bytes = typeof value === "string" ? encoder.encode(value) : value;
    pieces.push(bytes);
    offset += bytes.length;
  }
  function object(id, ...contents) {
    offsets[id] = offset;
    add(id + " 0 obj\n");
    contents.forEach(add);
    add("\nendobj\n");
  }
  add("%PDF-1.4\n%âãÏÓ\n");
  object(1, "<< /Type /Catalog /Pages 2 0 R >>");
  const kids = pages.map((_, index) => (3 + index * 3) + " 0 R").join(" ");
  object(2, "<< /Type /Pages /Count " + pages.length + " /Kids [" + kids + "] >>");
  pages.forEach((jpeg, index) => {
    const page = 3 + index * 3;
    const draw = "q\n595 0 0 842 0 0 cm\n/CardResults Do\nQ\n";
    object(page, "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /XObject << /CardResults " +
      (page + 1) + " 0 R >> >> /Contents " + (page + 2) + " 0 R >>");
    object(page + 1, "<< /Type /XObject /Subtype /Image /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode" +
      " /Width " + width * 2 + " /Height " + height * 2 + " /Length " + jpeg.length + " >>\nstream\n", jpeg, "\nendstream");
    object(page + 2, "<< /Length " + draw.length + " >>\nstream\n", draw, "endstream");
  });
  const xref = offset;
  add("xref\n0 " + offsets.length + "\n0000000000 65535 f \n");
  for (const position of offsets.slice(1)) add(String(position).padStart(10, "0") + " 00000 n \n");
  add("trailer\n<< /Size " + offsets.length + " /Root 1 0 R >>\nstartxref\n" + xref + "\n%%EOF\n");
  return new Blob(pieces, {type: "application/pdf"});
};
