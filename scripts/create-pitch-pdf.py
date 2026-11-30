from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import inch
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle


OUT = Path(__file__).resolve().parents[1] / "docs" / "HAQ_Resolve_Pitch.pdf"
navy = colors.HexColor("#0C2340")
teal = colors.HexColor("#007F78")
muted = colors.HexColor("#536273")
light = colors.HexColor("#EAF4F3")
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="Hero", parent=styles["Title"], fontName="Helvetica-Bold", fontSize=24, leading=28, textColor=navy, alignment=TA_CENTER, spaceAfter=5))
styles.add(ParagraphStyle(name="Deck", parent=styles["Normal"], fontName="Helvetica", fontSize=11, leading=15, textColor=teal, alignment=TA_CENTER, spaceAfter=14))
styles.add(ParagraphStyle(name="Section", parent=styles["Heading2"], fontName="Helvetica-Bold", fontSize=12, leading=14, textColor=teal, spaceBefore=8, spaceAfter=4))
styles.add(ParagraphStyle(name="Body2", parent=styles["BodyText"], fontName="Helvetica", fontSize=9, leading=12, textColor=navy, spaceAfter=4))
styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontName="Helvetica", fontSize=8, leading=10, textColor=muted))
styles.add(ParagraphStyle(name="Callout", parent=styles["BodyText"], fontName="Helvetica-Bold", fontSize=10, leading=13, textColor=colors.white))


def P(text: str, style: str = "Body2") -> Paragraph:
    return Paragraph(text, styles[style])


story = [
    Spacer(1, 0.15 * inch),
    P("HAQ RESOLVE", "Hero"),
    P("A voice-first guide to the next step for a pension problem", "Deck"),
]

summary = Table(
    [[P("THE NEED", "Section"), P("THE APPROACH", "Section")],
     [P("A delayed pension can leave a person unsure which official channel to use and what to ask."),
      P("One guided conversation confirms reported facts, keeps uncertainty visible, and links to official guidance.")]],
    colWidths=[3.55 * inch, 3.55 * inch],
)
summary.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, -1), light), ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#C5DEDB")),
    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white), ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ("LEFTPADDING", (0, 0), (-1, -1), 12), ("RIGHTPADDING", (0, 0), (-1, -1), 12),
    ("TOPPADDING", (0, 0), (-1, -1), 8), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
]))
story.extend([summary, Spacer(1, 6), P("WHAT IS BUILT", "Section")])

features = Table([
    [P("1. Understand", "Section"), P("2. Resolve", "Section"), P("3. Assist", "Section")],
    [P("Hindi-first flow with visible transcript review and correction."),
     P("Four general paths: payment, bank/DBT, life-certificate question, grievance."),
     P("Self, trusted helper, official help, or decide later - in the same conversation.")],
], colWidths=[2.36 * inch, 2.36 * inch, 2.36 * inch])
features.setStyle(TableStyle([
    ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#F7F9FB")), ("BOX", (0, 0), (-1, -1), 0.6, colors.HexColor("#D9E1E8")),
    ("INNERGRID", (0, 0), (-1, -1), 0.5, colors.white), ("VALIGN", (0, 0), (-1, -1), "TOP"),
    ("LEFTPADDING", (0, 0), (-1, -1), 10), ("RIGHTPADDING", (0, 0), (-1, -1), 10),
    ("TOPPADDING", (0, 0), (-1, -1), 7), ("BOTTOMPADDING", (0, 0), (-1, -1), 8),
]))
story.extend([features, Spacer(1, 8), P("HONEST EVIDENCE", "Section")])
story.append(P("Internal synthetic text diagnostics: 40/40 tuned cases and 60/60 separate cases after two parser fixes. This is not speech accuracy, native-speaker validation, or user research."))
story.extend([P("SAFETY BY DESIGN", "Section"), P("HAQ cannot verify a government record, eligibility, or payment, and does not submit portal forms. Users operate official services themselves; HAQ does not request identity numbers, passwords, or OTPs."), P("NEXT VALIDATION", "Section"), P("Consented human speech testing, unfamiliar-user task testing, physical-device accessibility review, and owner-approved licensing."), Spacer(1, 8)])

close = Table([[P("HAQ helps turn a concern into a clear, source-linked next step - while keeping the person in control.", "Callout")]], colWidths=[7.1 * inch])
close.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), navy), ("TEXTCOLOR", (0, 0), (-1, -1), colors.white), ("LEFTPADDING", (0, 0), (-1, -1), 12), ("RIGHTPADDING", (0, 0), (-1, -1), 12), ("TOPPADDING", (0, 0), (-1, -1), 10), ("BOTTOMPADDING", (0, 0), (-1, -1), 10)]))
story.extend([close, Spacer(1, 8), P("Independent prototype for Bihar pension assistance. Official sources are linked in the application. No impact or accuracy claim beyond the evidence above.", "Small")])

doc = SimpleDocTemplate(str(OUT), pagesize=letter, rightMargin=0.7 * inch, leftMargin=0.7 * inch, topMargin=0.45 * inch, bottomMargin=0.45 * inch, title="HAQ Resolve Pitch", author="HAQ Resolve")
doc.build(story)
print(OUT)
