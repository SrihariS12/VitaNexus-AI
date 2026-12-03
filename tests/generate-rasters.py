"""Regenerate the synthetic binary fixtures using Python and Pillow."""

from io import BytesIO
from pathlib import Path
from zlib import compress

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1] / "public" / "samples"


def write_pdf(name, objects):
    file = BytesIO()
    file.write(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
    offsets = [0]
    for number, obj in enumerate(objects, 1):
        offsets.append(file.tell())
        file.write(f"{number} 0 obj\n".encode() + obj + b"\nendobj\n")
    xref = file.tell()
    file.write(f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode())
    for offset in offsets[1:]:
        file.write(f"{offset:010d} 00000 n \n".encode())
    file.write(f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode())
    (ROOT / name).write_bytes(file.getvalue())


def stream(data, attributes=b""):
    return b"<< /Length " + str(len(data)).encode() + b" " + attributes + b" >>\nstream\n" + data + b"\nendstream"


def page_text(lines):
    content = "BT /F1 13 Tf 20 TL 44 737 Td " + " T* ".join(f"({line}) Tj" for line in lines) + " ET"
    return stream(compress(content.encode("ascii")), b"/Filter /FlateDecode")


def image_fixture():
    image = Image.new("RGB", (1500, 640), "white")
    drawing = ImageDraw.Draw(image)
    try:
        header = ImageFont.truetype("DejaVuSans-Bold.ttf", 48)
        body = ImageFont.truetype("DejaVuSans.ttf", 42)
    except OSError:
        header = ImageFont.truetype("arialbd.ttf", 48)
        body = ImageFont.truetype("arial.ttf", 42)
    drawing.text((80, 70), "SYNTHETIC KIDNEY PANEL", font=header, fill="#0F172A")
    for index, line in enumerate((
        "VitaNexus AI - Demo Laboratory",
        "Test    Result    Unit    Reference Interval",
        "Creatinine    1.42    mg/dL    0.60-1.20",
        "Serum Sodium    138    mmol/L    135-145",
        "Serum Potassium    3.2    mmol/L    3.5-5.1",
    )):
        drawing.text((80, 170 + index * 74), line, font=body, fill="#0F172A")
    image.save(ROOT / "kidney-panel.png")
    image.save(ROOT / "kidney-panel.jpg", quality=94)
    jpeg = (ROOT / "kidney-panel.jpg").read_bytes()
    return jpeg


if __name__ == "__main__":
    font = b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"
    write_pdf("metabolic-panel.pdf", [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R 4 0 R] /Count 2 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 6 0 R >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents [7 0 R] >>",
        font,
        page_text(["SYNTHETIC METABOLIC PANEL", "Fasting Glucose | 142 | mg/dL | 70-99", "Creatinine | 0.91 | mg/dL | 0.60-1.20"]),
        page_text(["SYNTHETIC METABOLIC PANEL", "Serum Sodium | 133 | mmol/L | 135-145", "Serum Potassium | 4.2 | mmol/L | 3.5-5.1"]),
    ])
    image = image_fixture()
    write_pdf("kidney-panel-scanned.pdf", [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 750 320] /Resources << /XObject << /Im1 4 0 R >> >> /Contents 5 0 R >>",
        stream(image, b"/Filter /DCTDecode /Type /XObject /Subtype /Image /Width 1500 /Height 640 /ColorSpace /DeviceRGB /BitsPerComponent 8"),
        stream(b"q 750 0 0 320 0 0 cm /Im1 Do Q"),
    ])
