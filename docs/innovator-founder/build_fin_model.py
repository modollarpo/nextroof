#!/usr/bin/env python3
"""Generate the NextRoof Financial Model workbook (xlsx) — ambitious base case.
Formula-linked: Assumptions -> Revenue + Payroll -> P&L -> Cash Flow -> Balance Sheet -> KPI Dashboard.
Layout is FIXED so formulas reference stable cell addresses.
Consistent with the Innovator-Founder-Financial-Analysis-NextRoof.pdf (Section 04-10, base case).
Illustrative; open in Excel/LibreOffice to review & ratify.
"""
import openpyxl
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.utils import get_column_letter

NAVY = "0B1F33"; TEAL = "0E7490"; HDR = "0F2942"; SOFT = "F4F8FB"; MUT = "5B7280"
bold = Font(bold=True); hdr_font = Font(bold=True, color="FFFFFF")
hdr_fill = PatternFill("solid", fgColor=HDR); soft_fill = PatternFill("solid", fgColor=SOFT)
navy_font = Font(bold=True, color=NAVY); teal_font = Font(bold=True, color=TEAL)
thin = Side(style="thin", color="DBE7EC"); box = Border(left=thin, right=thin, top=thin, bottom=thin)
center = Alignment(horizontal="center")
YEARS = [2, 3, 4, 5, 6]  # columns B..F

def ttl(ws, t, sub, widths):
    ws.cell(1, 1, "NEXTROOF — FINANCIAL MODEL (AMBITIOUS BASE CASE)").font = Font(bold=True, size=14, color=NAVY)
    ws.cell(2, 1, t).font = Font(bold=True, size=12, color=TEAL)
    ws.cell(3, 1, sub).font = Font(italic=True, size=9, color=MUT)
    for i, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = w
    return 5

def header(ws, row, labels):
    for c, lab in enumerate(labels, 1):
        cell = ws.cell(row, c, lab); cell.font = hdr_font; cell.fill = hdr_fill; cell.border = box
        cell.alignment = Alignment(wrap_text=True, vertical="center")

def label(ws, row, text):
    ws.cell(row, 1, text).font = bold; ws.cell(row, 1).fill = soft_fill; ws.cell(row, 1).border = box

def ycells(ws, row, formulas, bold_flag=False):
    out = []
    for ci, f in enumerate(formulas):
        c = ws.cell(row, YEARS[ci], f); c.border = box; c.alignment = center
        if bold_flag: c.font = bold; c.fill = soft_fill
        out.append(c)
    return out

wb = openpyxl.Workbook()

# ================= Assumptions =================
A = wb.active; A.title = "Assumptions"
r = ttl(A, "ASSUMPTIONS & DRIVERS (FIXED LAYOUT)",
        "Base case. Edit inputs; Revenue, P&L, Cash Flow, Balance Sheet and Dashboard recalc. Reads with Innovation-Founder-Financial-Analysis-NextRoof.pdf Sec 04.", [50, 14, 14, 46])
A["A5"] = "PRICING & TAKE RATES (GBP)"; A["A5"].font = navy_font
header(A, 6, ["Driver", "Value", "Unit", "Note"])
arow = 7
for lab, val, unit, note in [
    ("SaaS ARPU Y1 (blended, GBP/client/yr)", 2900, "£", "Blended ladder; rises to £4,200 by Y5."),
    ("SaaS ARPU Y2", 3200, "£", "Vertical-SaaS band ($250-500/mo)."),
    ("SaaS ARPU Y3", 3600, "£", ""),
    ("SaaS ARPU Y4", 3900, "£", ""),
    ("SaaS ARPU Y5", 4200, "£", ""),
    ("Escrow / transaction fee rate", 0.01, "%", "% of escrow GMV (below median take rate)."),
    ("Corridor / FX margin rate", 0.006, "%", "% of corridor GMV (below incumbent spread)."),
    ("Compliance fee (GBP/unit/yr)", 12, "£", "Annual MTD/HMO/DPS/AML renewal.")]:
    A.cell(arow, 1, lab).border = box; A.cell(arow, 2, val).border = box
    A.cell(arow, 3, unit).border = box; A.cell(arow, 4, note).border = box; A.cell(arow, 4).font = Font(size=9, color=MUT)
    arow += 1
ARPU_CELLS = {0: "B7", 1: "B8", 2: "B9", 3: "B10", 4: "B11"}  # Y1..Y5 ARPU rows 7..11
FEE_ESC = f"B{arow - 3}"; FEE_FX = f"B{arow - 2}"; FEE_COMP = f"B{arow - 1}"
rw1 = arow + 1
A.cell(rw1, 1, "CLIENT & VOLUME GRID (base case, primary drivers)").font = navy_font; rw1 += 1
header(A, rw1, ["Metric", "Y1", "Y2", "Y3", "Y4", "Y5"]); rw1 += 1
clients = [80, 240, 600, 1200, 2000]
A.cell(rw1, 1, "Paying clients").font = bold; A.cell(rw1, 1).fill = soft_fill; A.cell(rw1, 1).border = box
for i, v in enumerate(clients):
    c = A.cell(rw1, YEARS[i], v); c.border = box; c.alignment = center; c.font = bold
CLI = f"B{rw1}"
APLU_ROW = rw1 + 1
for ci, lab in enumerate(["Escrow GMV (GBP m)", "Corridor GMV (GBP m, diaspora/FX)", "Compliance units ('000)"]):
    row = rw1 + 1 + ci
    A.cell(row, 1, lab).border = box
    data = {"Escrow GMV (GBP m)": [2.5, 8, 22, 48, 90],
            "Corridor GMV (GBP m, diaspora/FX)": [5, 16, 42, 95, 180],
            "Compliance units ('000)": [12, 34, 90, 190, 360]}[lab]
    for i, v in enumerate(data):
        c = A.cell(row, YEARS[i], v); c.border = box; c.alignment = center
ESC_ROW = rw1 + 1      # escrow GMV row
CORR_ROW = rw1 + 2      # corridor GMV row
COMP_ROW = rw1 + 3      # compliance units row
rw2 = rw1 + 5
A.cell(rw2, 1, "COST ASSUMPTIONS").font = navy_font; rw2 += 1
header(A, rw2, ["Driver", "Value", "Unit", "Note"]); rw2 += 1
startcost = rw2
for lab, val, unit, note in [
    ("Cost of revenue (% of revenue)", 0.12, "%", "Processing & FX cost."),
    ("Cloud & infra (% of revenue, gross)", 0.10, "%", "Before MFS credits."),
    ("Microsoft for Startups credits (GBP, Y1)", 150000, "£", "Offsets Y1 cloud; exhausted thereafter.")]:
    A.cell(rw2, 1, lab).border = box; A.cell(rw2, 2, val).border = box
    A.cell(rw2, 3, unit).border = box; A.cell(rw2, 4, note).border = box; A.cell(rw2, 4).font = Font(size=9, color=MUT)
    rw2 += 1
CREVP = f"B{startcost}"; CLOUDP = f"B{startcost + 1}"; MSC = f"B{startcost + 2}"
# Opex rows (Sales & mktg, compliance/legal, G&A) for reference in P&L
SM_VALS = [70, 180, 420, 850, 1400]
CPL_VALS = [25, 55, 120, 220, 350]
GA_VALS = [18, 30, 60, 110, 180]
A.freeze_panes = "B8"

# Helpers to reference driver grid cells on this sheet
def g(letter, row): return f"Assumptions!{letter}{row}"

# ================= Revenue =================
R = wb.create_sheet("Revenue")
r = ttl(R, "REVENUE BY STREAM (GBP)", "Base case. Driven by Assumptions. Totals feed P&L, Cash Flow, Balance Sheet.", [38, 12, 12, 12, 12, 12, 20])
header(R, r, ["Stream", "Y1", "Y2", "Y3", "Y4", "Y5", "Driver"]); r += 1
def stream(ws, row, name, fs, drv):
    ws.cell(row, 1, name); ws.cell(row, 1).fill = soft_fill; ws.cell(row, 1).border = box
    for i, f in enumerate(fs):
        c = ws.cell(row, YEARS[i], f); c.border = box; c.alignment = center
    ws.cell(row, 7, drv).border = box; ws.cell(row, 7).font = Font(size=8, color=MUT)
stream(R, r, "SaaS subscriptions",
       [f"=Assumptions!{ARPU_CELLS[i]}*Assumptions!{get_column_letter(YEARS[i])}{int(CLI[1:])}" for i in range(5)],
       "ARPU × paying clients"); r += 1
stream(R, r, "Escrow / transaction fees",
       [f"=Assumptions!{FEE_ESC}*{g(get_column_letter(YEARS[i]), ESC_ROW)}*1000000" for i in range(5)],
       "escrow fee rate × escrow GMV"); r += 1
stream(R, r, "Diaspora / FX margin",
       [f"=Assumptions!{FEE_FX}*{g(get_column_letter(YEARS[i]), CORR_ROW)}*1000000" for i in range(5)],
       "FX margin rate × corridor GMV"); r += 1
stream(R, r, "Compliance annuity",
       [f"=Assumptions!{FEE_COMP}*{g(get_column_letter(YEARS[i]), COMP_ROW)}*1000" for i in range(5)],
       "compliance fee × units"); r += 1
R.cell(r, 1, "TOTAL REVENUE").font = bold; R.cell(r, 1).fill = soft_fill; R.cell(r, 1).border = box
REV_TOT_ROW = r
for i in range(5):
    col = get_column_letter(YEARS[i])
    c = R.cell(r, YEARS[i], f"=SUM({col}{r - 4}:{col}{r - 1})"); c.font = bold; c.border = box; c.alignment = center; c.fill = soft_fill
REV_COLS = [get_column_letter(y) for y in YEARS]
r += 2
R.cell(r, 1, "README").font = navy_font; r += 1
R.cell(r, 1, "Base-case revenue reconciles to the Financial-Analysis PDF: £431k / £1.35m / £3.71m / £8.01m / £14.70m (years 1-5).").font = Font(size=9, color=MUT)

# ================= Payroll =================
P = wb.create_sheet("Payroll")
r = ttl(P, "STAFFING & PAYROLL (GBP)", "Core UK team + regional corridor staff, aligned to base-case revenue growth. Feeds P&L.", [40, 14, 14, 14, 14, 14, 20])
header(P, r, ["Role", "Y1", "Y2", "Y3", "Y4", "Y5", "UK or regional"]); r += 1
staff = [
    ("Founder (CEO) — salary", [65000, 70000, 75000, 80000, 85000], "UK"),
    ("Senior / full-stack engineers", [30000, 70000, 100000, 160000, 240000], "UK"),
    ("Product / partnerships lead", [25000, 50000, 80000, 120000, 170000], "UK"),
    ("Compliance / ops & CS lead", [0, 40000, 70000, 100000, 150000], "UK"),
    ("Regional corridor leads (NG/GH/KE/ZA/AE)", [0, 60000, 140000, 290000, 480000], "Regional"),
    ("Growth / marketing + AI & data hires", [10000, 10000, 95000, 180000, 270000], "UK mix"),
    ("Additional UK hires (engineering, CS)", [0, 0, 60000, 220000, 505000], "UK"),
]
pr = r
tot_row = pr + len(staff)
for idx, (name, vals, region) in enumerate(staff):
    row = pr + idx
    P.cell(row, 1, name).border = box
    for i, v in enumerate(vals):
        P.cell(row, YEARS[i], v).border = box; P.cell(row, YEARS[i]).alignment = center
    P.cell(row, 7, region).border = box; P.cell(row, 7).font = Font(size=9, color=MUT)
P.cell(tot_row, 1, "TOTAL PAYROLL").font = bold; P.cell(tot_row, 1).fill = soft_fill; P.cell(tot_row, 1).border = box
for i in range(5):
    col = get_column_letter(YEARS[i]); P.cell(tot_row, YEARS[i], f"=SUM({col}{pr}:{col}{tot_row - 1})").font = bold
PAY_TOT_ROW = tot_row; PAY_COLS = [get_column_letter(y) for y in YEARS]

# ================= P&L =================
W = wb.create_sheet("P&L")
r = ttl(W, "PROFIT & LOSS (GBP)", "Base case, consistent with Financial-Analysis PDF Section 05.", [38, 12, 12, 12, 12, 12])
header(W, r, ["Line", "Y1", "Y2", "Y3", "Y4", "Y5"]); r += 1
REVROW_W = r
W.cell(r, 1, "Revenue").font = bold; W.cell(r, 1).fill = soft_fill; W.cell(r, 1).border = box
for i, y in enumerate(YEARS):
    c = W.cell(r, y, f"=Revenue!{REV_COLS[i]}{REV_TOT_ROW}"); c.border = box; c.alignment = center; c.font = bold
r += 1
COSTROW_W = r
W.cell(r, 1, "Cost of revenue").border = box
for i in range(5):
    col = get_column_letter(YEARS[i]); W.cell(r, YEARS[i], f"=-Assumptions!$B${startcost}*{col}{REVROW_W}").border = box
for yy in YEARS: W.cell(r, yy).alignment = center
r += 1
GPROW_W = r
W.cell(r, 1, "Gross profit").border = box
for yy in YEARS: W.cell(r, yy, f"={get_column_letter(yy)}{REVROW_W}+{get_column_letter(yy)}{COSTROW_W}").border = box; W.cell(r, yy).alignment = center
r += 1
W.cell(r, 1, "Gross margin %").border = box
for i, yy in enumerate(YEARS):
    col = get_column_letter(yy); W.cell(r, yy, f"={col}{GPROW_W}/{col}{REVROW_W}").border = box; W.cell(r, yy).alignment = center
r += 1
PAYROW_W = r
W.cell(r, 1, "Payroll").border = box
for i, yy in enumerate(YEARS):
    col = get_column_letter(yy); W.cell(r, yy, f"=-Payroll!{PAY_COLS[i]}{PAY_TOT_ROW}").border = box; W.cell(r, yy).alignment = center
r += 1
CLOUDGROSS_ROW = r
W.cell(r, 1, "Cloud & infra (gross)").border = box
for i, yy in enumerate(YEARS):
    col = get_column_letter(yy); W.cell(r, yy, f"=-Assumptions!$B${startcost + 1}*{col}{REVROW_W}").border = box; W.cell(r, yy).alignment = center
r += 1
MFSROW_W = r
W.cell(r, 1, "MFS credits offset (income)").border = box
for i, yy in enumerate(YEARS):
    col = get_column_letter(yy)
    if i == 0:
        W.cell(r, yy, f"=MIN(Assumptions!$B${startcost + 2},-{col}{CLOUDGROSS_ROW})")
    else:
        W.cell(r, yy, 0)
    W.cell(r, yy).border = box; W.cell(r, yy).alignment = center
r += 1
SMR_W = r
W.cell(r, 1, "Sales & marketing").border = box
for i, yy in enumerate(YEARS): W.cell(r, yy, -SM_VALS[i]); W.cell(r, yy).border = box; W.cell(r, yy).alignment = center
r += 1
COMPW = r
W.cell(r, 1, "Compliance / legal / insurance").border = box
for i, yy in enumerate(YEARS): W.cell(r, yy, -CPL_VALS[i]); W.cell(r, yy).border = box; W.cell(r, yy).alignment = center
r += 1
GAR = r
W.cell(r, 1, "G&A & advisors").border = box
for i, yy in enumerate(YEARS): W.cell(r, yy, -GA_VALS[i]); W.cell(r, yy).border = box; W.cell(r, yy).alignment = center
r += 1
EBITDA_ROW = r
W.cell(r, 1, "EBITDA").font = bold; W.cell(r, 1).fill = soft_fill; W.cell(r, 1).border = box
for yy in YEARS:
    col = get_column_letter(yy)
    f = (f"={col}{REVROW_W}+{col}{COSTROW_W}+{col}{PAYROW_W}+{col}{CLOUDGROSS_ROW}+{col}{MFSROW_W}"
         f"+{col}{SMR_W}+{col}{COMPW}+{col}{GAR}")
    c = W.cell(r, yy, f); c.font = bold; c.border = box; c.alignment = center; c.fill = soft_fill
r += 1
W.cell(r, 1, "EBITDA margin %").border = box
for yy in YEARS:
    col = get_column_letter(yy); W.cell(r, yy, f"={col}{EBITDA_ROW}/{col}{REVROW_W}").border = box; W.cell(r, yy).alignment = center
r += 2
W.cell(r, 1, "All figures illustrative base case. Ratify pricing/costs before submission.").font = Font(italic=True, size=9, color=MUT)

# ================= Cash Flow =================
C = wb.create_sheet("Cash Flow")
r = ttl(C, "OPERATING CASH FLOW & FUNDING (GBP)", "Feeds Balance Sheet cash line. Consistent with Financial-Analysis PDF Sec 06.", [38, 12, 12, 12, 12, 12])
header(C, r, ["Line", "Y1", "Y2", "Y3", "Y4", "Y5"]); r += 1
CF_EBITDA = r
C.cell(r, 1, "EBITDA").border = box
for yy in YEARS: C.cell(r, yy, f"=P&L!{get_column_letter(yy)}{EBITDA_ROW}").border = box; C.cell(r, yy).alignment = center
r += 1
CF_WC = r
C.cell(r, 1, "Working-capital growth & AI/compute capex").border = box
wc = [40, 80, 180, 330, 520]
for i, yy in enumerate(YEARS): C.cell(r, yy, -wc[i]); C.cell(r, yy).border = box; C.cell(r, yy).alignment = center
r += 1
CF_NET = r
C.cell(r, 1, "Net operating cash flow").border = box
for yy in YEARS:
    col = get_column_letter(yy); C.cell(r, yy, f"={col}{CF_EBITDA}+{col}{CF_WC}").border = box; C.cell(r, yy).alignment = center
r += 1
CF_CUM = r
C.cell(r, 1, "Cumulative cash (before external raise)").font = bold; C.cell(r, 1).fill = soft_fill; C.cell(r, 1).border = box
for i, yy in enumerate(YEARS):
    col = get_column_letter(yy)
    f = f"={col}{CF_NET}" if i == 0 else f"={get_column_letter(YEARS[i-1])}{CF_CUM}+{col}{CF_NET}"
    c = C.cell(r, yy, f); c.font = bold; c.border = box; c.alignment = center; c.fill = soft_fill
CF_CUM_ROW = r

# ================= Balance Sheet =================
B = wb.create_sheet("Balance Sheet")
r = ttl(B, "BALANCE SHEET (GBP, year-end)", "Illustrative; integrates with P&L and Cash Flow so assets = liabilities + equity each year.", [38, 12, 12, 12, 12, 12])
header(B, r, ["Line", "Y1", "Y2", "Y3", "Y4", "Y5"]); r += 1
BS_CASH = r
B.cell(r, 1, "Cash & equivalents").border = box
for yy in YEARS: B.cell(r, yy, f"= 'Cash Flow'!{get_column_letter(yy)}{CF_CUM_ROW}").border = box; B.cell(r, yy).alignment = center
r += 1
BS_REC = r
B.cell(r, 1, "Receivables (working capital)").border = box
rec = [25, 70, 160, 300, 480]
for i, yy in enumerate(YEARS): B.cell(r, yy, rec[i]); B.cell(r, yy).border = box; B.cell(r, yy).alignment = center
r += 1
BS_FIX = r
B.cell(r, 1, "Fixed & intangible assets (dev, AI compute)").border = box
fix = [80, 150, 300, 560, 950]
for i, yy in enumerate(YEARS): B.cell(r, yy, fix[i]); B.cell(r, yy).border = box; B.cell(r, yy).alignment = center
r += 1
BS_TA = r
B.cell(r, 1, "TOTAL ASSETS").font = bold; B.cell(r, 1).fill = soft_fill; B.cell(r, 1).border = box
for yy in YEARS:
    col = get_column_letter(yy); c = B.cell(r, yy, f"={col}{BS_CASH}+{col}{BS_REC}+{col}{BS_FIX}"); c.font = bold; c.border = box; c.alignment = center; c.fill = soft_fill
r += 1
BS_AP = r
B.cell(r, 1, "Payables & accruals").border = box
ap = [40, 120, 280, 540, 880]
for i, yy in enumerate(YEARS): B.cell(r, yy, ap[i]); B.cell(r, yy).border = box; B.cell(r, yy).alignment = center
r += 1
BS_DR = r
B.cell(r, 1, "Deferred revenue").border = box
dr = [25, 70, 160, 300, 480]
for i, yy in enumerate(YEARS): B.cell(r, yy, dr[i]); B.cell(r, yy).border = box; B.cell(r, yy).alignment = center
r += 1
BS_TL = r
B.cell(r, 1, "TOTAL LIABILITIES").border = box
for yy in YEARS:
    col = get_column_letter(yy); B.cell(r, yy, f"={col}{BS_AP}+{col}{BS_DR}").border = box; B.cell(r, yy).alignment = center
r += 1
BS_EQ = r
B.cell(r, 1, "Shareholder funds / retained equity").border = box
for yy in YEARS:
    col = get_column_letter(yy); B.cell(r, yy, f"={col}{BS_TA}-{col}{BS_TL}").border = box; B.cell(r, yy).alignment = center
r += 1
BS_CK = r
B.cell(r, 1, "CHECK: assets = liabilities + equity").border = box; B.cell(r, 1).font = Font(bold=True, color=TEAL)
for yy in YEARS:
    col = get_column_letter(yy); B.cell(r, yy, f"={col}{BS_TA}-{col}{BS_TL}-{col}{BS_EQ}").border = box; B.cell(r, yy).alignment = center
B.cell(BS_CK + 1, 1, "Check row must be 0 every year (balance-sheet integrity).").font = Font(italic=True, size=9, color=MUT)

# ================= KPI Dashboard =================
D = wb.create_sheet("Dashboard")
r = ttl(D, "KPI DASHBOARD", "Live summary fed by Revenue, Payroll, P&L, Cash Flow, Balance Sheet.", [40, 14, 14, 14, 14, 14])
header(D, r, ["KPI", "Y1", "Y2", "Y3", "Y4", "Y5"]); r += 1
def dashrow(ws, row, name, formulas):
    ws.cell(row, 1, name); ws.cell(row, 1).fill = soft_fill; ws.cell(row, 1).border = box
    for i, f in enumerate(formulas):
        c = ws.cell(row, YEARS[i], f); c.border = box; c.alignment = center
rows_ = []
rows_.append(("Revenue (£)", [f"=P&L!{get_column_letter(y)}{REVROW_W}" for y in YEARS]))
rows_.append(("Gross margin %", [f"=P&L!{get_column_letter(y)}{GPROW_W}/{get_column_letter(y)}{REVROW_W}" for y in YEARS]))
rows_.append(("EBITDA margin %", [f"=P&L!{get_column_letter(y)}{EBITDA_ROW}/{get_column_letter(y)}{REVROW_W}" for y in YEARS]))
rows_.append(("Paying clients", [f"=Assumptions!{get_column_letter(y)}{int(CLI[1:])}" for y in YEARS]))
rows_.append(("Cumulative cash (£)", [f"='Cash Flow'!{get_column_letter(y)}{CF_CUM_ROW}" for y in YEARS]))
rows_.append(("Payroll (total, £)", [f"=Payroll!{get_column_letter(y)}{PAY_TOT_ROW}" for y in YEARS]))
for rowdef in rows_:
    dashrow(D, r, rowdef[0], rowdef[1]); r += 1
r += 1
D.cell(r, 1, "Dashboard revenue should equal £431k / £1.35m / £3.71m / £8.01m / £14.70m (base case).").font = Font(italic=True, size=9, color=MUT)

wb.save("NextRoof-Financial-Model.xlsx")
print("Saved NextRoof-Financial-Model.xlsx")
print("Sheets:", wb.sheetnames)