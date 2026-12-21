"""In-memory PDF export. All provider content goes through plain text primitives."""

from collections.abc import Iterator
from io import BytesIO

from reportlab.lib.pagesizes import A4
from reportlab.pdfbase.pdfmetrics import stringWidth
from reportlab.pdfgen.canvas import Canvas

from .schemas import Report


_WIDTH, _HEIGHT = A4
_MARGIN = 46
_COLUMN = _WIDTH - 2 * _MARGIN
_INK = "#17213D"
_BLUE = "#244ACF"
_MUTED = "#53617C"
_MAX_PAGES = 80


class TooManyPages(Exception):
    pass


def _lines(text: str, font: str, size: int, width: float) -> Iterator[str]:
    # The PDF base fonts use WinAnsi. Preserve other code points as readable
    # escapes, including in code blocks, instead of silently losing glyphs.
    safe = text.encode("cp1252", "backslashreplace").decode("cp1252")
    widths = {}
    for line in safe.replace("\r\n", "\n").replace("\r", "\n").expandtabs(4).split("\n"):
        start = 0
        while True:
            used = 0.0
            end = start
            while end < len(line):
                char = line[end]
                if char not in widths:
                    widths[char] = stringWidth(char, font, size)
                used += widths[char]
                if used > width and end > start:
                    break
                end += 1
            if end == len(line):
                yield line[start:]
                break
            if font != "Courier":
                space = line.rfind(" ", start, end)
                if space > start:
                    end = space + 1
            yield line[start:end]
            start = end


def render_pdf(report: Report) -> bytes:
    output = BytesIO()
    pdf = Canvas(output, pagesize=A4, pageCompression=1)
    pdf.setTitle("CodeSentry AI report")
    pdf.setAuthor("CodeSentry AI")
    y = 0

    def page() -> None:
        nonlocal y
        if y:
            if pdf.getPageNumber() >= _MAX_PAGES:
                raise TooManyPages
            pdf.showPage()
        pdf.setFillColor(_BLUE)
        pdf.setFont("Helvetica-Bold", 14)
        pdf.drawString(_MARGIN, _HEIGHT - 48, "CodeSentry AI")
        pdf.setFillColor(_MUTED)
        pdf.setFont("Helvetica", 9)
        pdf.drawRightString(_WIDTH - _MARGIN, _HEIGHT - 48, report.created_at)
        pdf.setStrokeColor("#D4DBEB")
        pdf.line(_MARGIN, _HEIGHT - 61, _WIDTH - _MARGIN, _HEIGHT - 61)
        pdf.drawRightString(_WIDTH - _MARGIN, 30, f"Page {pdf.getPageNumber()}")
        y = _HEIGHT - 90

    def paragraph(
        text: str, *, size: int = 11, bold: bool = False, code: bool = False, color: str = _INK
    ) -> None:
        nonlocal y
        font = "Courier" if code else "Helvetica-Bold" if bold else "Helvetica"
        inset = 8 if code else 0
        for line in _lines(text, font, size, _COLUMN - 2 * inset):
            if y < 54 + (20 if bold else 0):
                page()
            if code:
                pdf.setFillColor("#EFF3FA")
                pdf.rect(_MARGIN, y - 4, _COLUMN, size + 5, fill=1, stroke=0)
            pdf.setFillColor(color)
            pdf.setFont(font, size)
            pdf.drawString(_MARGIN + inset, y, line)
            y -= size + 5
        y -= 6

    page()
    paragraph(f"{report.task.capitalize()} · {report.language}", size=18, bold=True)
    paragraph(f"{report.provider} / {report.model}", size=10, color=_MUTED)
    paragraph(f"ID: {report.id}", size=9, color=_MUTED)
    paragraph("Summary", size=13, bold=True, color=_BLUE)
    paragraph(report.summary)
    for number, item in enumerate(report.suggestions, 1):
        y -= 8
        paragraph(f"{number}. {item.title}", size=13, bold=True, color=_BLUE)
        paragraph(item.detail)
        for label, snippet in (("Before", item.before), ("After", item.after)):
            if snippet:
                paragraph(label, size=10, bold=True, color=_MUTED)
                paragraph(snippet, size=9, code=True)
    pdf.save()
    return output.getvalue()
