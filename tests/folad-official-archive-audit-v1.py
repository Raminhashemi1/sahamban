"""Offline reproducible evidence check; never authorizes adjusted prices or trades."""
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile
from fractions import Fraction
from datetime import datetime
from bisect import bisect_left

ROOT = Path(__file__).resolve().parents[1]
FOLDER = ROOT / "docs/evidence/2026-12-19"
CODE = "46348559193224090"
ARCHIVE_HASH = "7d43d564af4ad02ff509a2ec41c05b4da90cc9496739e1ea66220a39646dd68e"

def check(condition, message):
    if not condition:
        raise ValueError(message)

def sha(b):
    return hashlib.sha256(b).hexdigest()

def exact_code(value):
    # Python preserves integer JSON tokens exactly. Floats, booleans and coercion
    # are not acceptable instrument identifiers.
    return (type(value) is str and value == CODE) or (type(value) is int and str(value) == CODE)

def strict_object(pairs):
    result = {}
    for key, value in pairs:
        check(key not in result, "DUPLICATE_JSON_KEY")
        result[key] = value
    return result

def parse(raw):
    return json.loads(raw, object_pairs_hook=strict_object, parse_constant=lambda value: check(False, "INVALID_JSON_CONSTANT"))

def date(value):
    check(type(value) is int and len(str(value)) == 8, "INVALID_DATE")
    datetime.strptime(str(value), "%Y%m%d")
    return value

def integer(value):
    check(type(value) in (int, float) and value > 0 and int(value) == value, "INVALID_POSITIVE_INTEGER")
    return int(value)

def audit(folder=FOLDER):
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    entry = next(x for x in index["archives"] if x["file"] == "sahamban-tsetmc-iran-folad-evidence-v1.zip")
    raw = (folder / entry["file"]).read_bytes()
    check(len(raw) == 199825 == entry["bytes"] and sha(raw) == ARCHIVE_HASH == entry["sha256"], "ZIP_HASH_MISMATCH")
    with ZipFile(folder / entry["file"]) as z:
        names = z.namelist()
        check(len(names) == 6 and set(names) == {"capture.json", "search.json", "quote.json", "history.json", "adjustments.json", "shares.json"}, "ZIP_MEMBERS")
        check(z.testzip() is None, "ZIP_CRC")
        capture = parse(z.read("capture.json"))
        check(capture["insCode"] == CODE and capture["transportStatus"] == "ALL_FIVE_OFFICIAL_PAYLOADS_CAPTURED", "CAPTURE_IDENTITY")
        check(capture["quoteError"] == "QUOTE_IDENTITY_MISMATCH" and capture["quoteAcceptance"] == "UNVERIFIED", "ORIGINAL_ACCEPTANCE_CHANGED")
        check(all(capture[k] is False for k in ("physicalDeviceAccepted", "priceAdjustmentAllowed", "totalReturnApproved")), "CAPTURE_GATE_CHANGED")
        requests = {r["file"]: r for r in capture["requests"]}
        check(len(requests) == 5 == len(entry["members"]), "REQUEST_COUNT")
        payloads = {}
        for member in entry["members"]:
            name = member["file"]
            data = z.read(name)
            req = requests[name]
            check(len(data) == member["bytes"] == req["byteCount"] and sha(data) == member["sha256"] == req["sha256"], "PAYLOAD_HASH_MISMATCH")
            check(req["upstreamUrl"] == member["source"] and req["httpStatus"] == 200 and req["rowCount"] == member["rows"], "PROVENANCE_MISMATCH")
            payloads[name] = parse(data)
    search = payloads["search.json"]["instrumentSearch"]
    exact = [r for r in search if r["lVal18AFC"] == "فولاد"]
    check(len(exact) == 1 and exact_code(exact[0]["insCode"]), "SEARCH_IDENTITY")
    q = payloads["quote.json"]["closingPriceInfo"]
    check(q["insCode"] == "0" and q["instrument"] is None and q["instrumentState"]["insCode"] is None, "QUOTE_SENTINEL_CHANGED")
    h = sorted(payloads["history.json"]["closingPriceDaily"], key=lambda r: date(r["dEven"]))
    check(len(h) == 4704 and len({r["dEven"] for r in h}) == len(h), "HISTORY_COUNT_OR_DUPLICATE")
    check(all(exact_code(r["insCode"]) and integer(r["pClosing"]) > 0 for r in h), "HISTORY_IDENTITY_OR_CLOSE")
    traded = [r for r in h if r["zTotTran"] > 0]
    check(len(h) - len(traded) == 414 and all(r["zTotTran"] >= 0 for r in h), "TRADE_COUNT")
    dates = [r["dEven"] for r in traded]
    bydate = {r["dEven"]: r for r in h}
    check(h[0]["dEven"] == 20070311 and h[-1]["dEven"] == 20261216, "HISTORY_RANGE")
    check(q["dEven"] == 20261219 and q["dEven"] not in bydate and q["priceYesterday"] == h[-1]["pClosing"] == 6000, "QUOTE_HISTORY_BOUNDARY")
    check(bydate[20261215]["pClosing"] == 5950, "RECORDED_WORKBOOK_BASELINE")
    adjustments = sorted(payloads["adjustments.json"]["priceAdjust"], key=lambda r: date(r["dEven"]))
    shares = sorted(payloads["shares.json"]["instrumentShareChange"], key=lambda r: date(r["dEven"]))
    check(len(adjustments) == 23 and len(shares) == 12, "CORPORATE_EVENT_COUNT")
    for rows in (adjustments, shares):
        check(len({r["dEven"] for r in rows}) == len(rows) and all(exact_code(r["insCode"]) for r in rows), "EVENT_IDENTITY_OR_DUPLICATE")
    check(all(r["corporateTypeCode"] is None for r in adjustments), "UNEXPECTED_EVENT_TYPE")
    for r in adjustments:
        integer(r["pClosing"]); integer(r["pClosingNotAdjusted"])
    for r in shares:
        check(integer(r["numberOfShareNew"]) > integer(r["numberOfShareOld"]), "INVALID_SHARE_CHANGE")
    check(all(x["numberOfShareNew"] == y["numberOfShareOld"] for x, y in zip(shares, shares[1:])), "SHARE_CHAIN_BREAK")
    # Group events by observed surrounding traded sessions, not an asserted ex-date.
    groups = {}
    for kind, rows in (("adjustment", adjustments), ("shares", shares)):
        for row in rows:
            i = bisect_left(dates, row["dEven"])
            check(0 < i < len(dates), "EVENT_OUTSIDE_TRADED_HISTORY")
            pair = (dates[i-1], dates[i])
            groups.setdefault(pair, []).append((row["dEven"], kind, row))
    result = []
    for (before, after), events in sorted(groups.items()):
        prior = integer(bydate[before]["pClosing"])
        reference = integer(bydate[after]["priceYesterday"])
        result.append({"priorTradeDate":before, "nextTradeDate":after,
                       "priorClose":prior,"nextReference":reference,
                       "events":[{"date":d,"kind":kind} for d,kind,r in sorted(events,key=lambda e:(e[0],e[1]))]})
    # Two distinct events in each of these windows; no general attribution.
    e22 = next(r for r in adjustments if r["dEven"] == 20220803)
    s22 = next(r for r in shares if r["dEven"] == 20220809)
    e26 = next(r for r in adjustments if r["dEven"] == 20260803)
    s26 = next(r for r in shares if r["dEven"] == 20260330)
    check(e22["pClosingNotAdjusted"] - e22["pClosing"] == 1700, "2022_DPS_ARITHMETIC")
    chain22 = Fraction(integer(e22["pClosing"]) * integer(s22["numberOfShareOld"]), integer(s22["numberOfShareNew"]))
    chain26 = Fraction(integer(bydate[20260225]["pClosing"]) * integer(s26["numberOfShareOld"]), integer(s26["numberOfShareNew"]))
    check(bydate[20220809]["priceYesterday"] == 5240 and abs(chain22 - 5240) < 5, "2022_REFERENCE_CHECK")
    check(abs(chain26 - integer(e26["pClosingNotAdjusted"])) < 1 and e26["pClosingNotAdjusted"] - e26["pClosing"] == 55 and bydate[20260808]["priceYesterday"] == 2549, "2026_REFERENCE_CHECK")
    return {"status":"ARCHIVE_INTEGRITY_AND_HISTORICAL_OBSERVATIONS_VERIFIED",
            "quoteIdentity":"UNVERIFIED_ZERO_SENTINEL", "quoteHistory":"UNVERIFIED_HISTORY_NOT_PUBLISHED_AT_CAPTURE",
            "historyRows":len(h), "tradedRows":len(traded), "eventGroups":result,
            "chain2022":{"impliedReference":str(chain22),"observedReference":5240},
            "chain2026":{"impliedPreDividendReference":str(chain26),"observedPreDividendReference":2604,"observedNextReference":2549},
            "physicalDeviceAccepted":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_recheck(folder=FOLDER):
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    entry = next(x for x in index["archives"] if x["file"] == "sahamban-tsetmc-iran-folad-recheck-v1.zip")
    raw = (folder / entry["file"]).read_bytes()
    check(len(raw) == entry["bytes"] == 2272 and sha(raw) == entry["sha256"] == "d0c8ccbe605d2f91f76138db199d9253538bd8b012b3c0be0670367e3f50db84", "RECHECK_ZIP_HASH")
    with ZipFile(folder / entry["file"]) as z:
        check(len(z.namelist()) == 4 and set(z.namelist()) == {"capture.json", "instrument.json", "daily-20261219.json", "intraday-20261219.json"}, "RECHECK_MEMBERS")
        check(z.testzip() is None, "RECHECK_CRC")
        body = z.read("capture.json")
        check(len(body) == entry["captureManifestBytes"] and sha(body) == entry["captureManifestSha256"], "RECHECK_CAPTURE_HASH")
        capture = parse(body)
        check(capture["insCode"] == CODE and capture["mode"] == "recheck" and capture["transportStatus"] == "ALL_THREE_RECHECK_PAYLOADS_CAPTURED", "RECHECK_CAPTURE_ID")
        reqs = {r["file"]: r for r in capture["requests"]}
        check(len(reqs) == 3 == len(entry["members"]), "RECHECK_REQUEST_COUNT")
        payloads = {}
        for member in entry["members"]:
            name = member["file"]
            data = z.read(name)
            req = reqs[name]
            check(len(data) == member["bytes"] == req["byteCount"] and sha(data) == member["sha256"] == req["sha256"], "RECHECK_PAYLOAD_HASH")
            check(req["upstreamUrl"] == member["source"] and req["httpStatus"] == 200 and req["rowCount"] == member["rows"], "RECHECK_PROVENANCE")
            payloads[name] = parse(data)
    instrument = payloads["instrument.json"]["instrumentInfo"]
    daily = payloads["daily-20261219.json"]["closingPriceDaily"]
    intraday = payloads["intraday-20261219.json"]["closingPriceHistory"]
    check(exact_code(instrument["insCode"]) and instrument["lVal18AFC"] == "فولاد" and instrument["instrumentID"] == "IRO1FOLD0001" and instrument["cIsin"] == "IRO1FOLD0009", "RECHECK_INSTRUMENT_ID")
    check(instrument["zTitad"] == 1935000000000, "RECHECK_SHARES")
    check(exact_code(daily["insCode"]) and daily["dEven"] == 20261219 and daily["hEven"] == 122959 and daily["yClose"] is True, "RECHECK_DAILY_ID")
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as original:
        quote = parse(original.read("quote.json"))["closingPriceInfo"]
    check(daily["pClosing"] == quote["pClosing"] == 6180 and daily["priceYesterday"] == quote["priceYesterday"] == 6000, "RECHECK_CLOSE_MATCH")
    check(daily["pDrCotVal"] == 6180 and daily["zTotTran"] == 29996 and daily["qTotTran5J"] == 2802043351, "RECHECK_DAILY_FIELDS")
    check(daily["hEven"] != quote["lastHEven"] and quote["insCode"] == "0" and intraday == [], "RECHECK_TIME_AND_SENTINEL_BOUNDARY")
    r = capture["recheck"]
    check(r["instrumentMetadataVerified"] is True and r["datedRecordVerified"] is True and r["datedCloseRial"] == 6180 and r["intradayRows"] == 0, "RECHECK_MANIFEST_MATCH")
    check(capture["quoteAcceptance"] == r["quoteAcceptance"] == r["snapshotCorroboration"] == "UNVERIFIED", "RECHECK_GATE_CHANGED")
    for k in ("physicalDeviceAccepted", "priceAdjustmentAllowed", "totalReturnApproved"):
        check(capture[k] is False and r[k] is False, "RECHECK_GATE_CHANGED")
    check(r["liveAcceptance"] is False and r["archivedSnapshotFieldsAndIdentityMatched"] is False, "RECHECK_GATE_CHANGED")
    return {"instrumentMetadataVerified": True, "datedCloseMatchesArchivedQuote": True,
            "datedRecordHEven": daily["hEven"], "intradayRows": 0,
            "quoteAcceptance": "UNVERIFIED", "liveAcceptance": False,
            "physicalDeviceAccepted": False, "priceAdjustmentAllowed": False, "totalReturnApproved": False}

def audit_historical_financial_tables(folder=FOLDER):
    # This file contains reviewed non-personal transcriptions, not the private
    # source PDFs. CI checks the transcription's provenance references and
    # arithmetic against the immutable public market archive.
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    reviewed = parse((folder / "folad-historical-financial-reconciliation.json").read_bytes())
    archive = next(x for x in index["archives"] if x.get("workflowRun") == 50473543558)
    check(reviewed["sourceArchiveSha256"] == archive["sha256"] == "39dc13a67bbbc8445297da89dfd11b234c1bd8da001020c4f0125e9b3855d51f", "HISTORICAL_CODAL_ARCHIVE_REF")
    check(reviewed["marketArchiveSha256"] == ARCHIVE_HASH and reviewed["insCode"] == CODE, "HISTORICAL_MARKET_REF")
    members = {x["file"]:x for x in archive["members"]}
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        shares = {r["dEven"]:r for r in parse(z.read("shares.json"))["instrumentShareChange"]}
        adjustments = {r["dEven"]:r for r in parse(z.read("adjustments.json"))["priceAdjust"]}
        history = sorted((r for r in parse(z.read("history.json"))["closingPriceDaily"] if r["zTotTran"] > 0), key=lambda r:r["dEven"])
    caps,divs = reviewed["capitalEvents"],reviewed["dividendEvents"]
    check([x["marketEventDate"] for x in caps] == [20200112,20210524,20230319,20240227,20250312], "CAPITAL_EVENT_INVENTORY")
    check([x["marketEventDate"] for x in divs] == [20200805,20210803,20230722,20240721,20250804], "DIVIDEND_EVENT_INVENTORY")
    used = []
    for row in caps+divs:
        check(row["legalEffectiveDateVerified"] is False, "LEGAL_DATE_GATE")
        for src in row["sources"]:
            used.append(src["tracingNo"])
            member = members["codal-"+src["tracingNo"]+".pdf"]
            check(src["pdfSha256"] == member["sha256"] and 1 <= src["page"] <= member["pages"], "CODAL_PAGE_REF")
    check(sorted(used) == sorted(["599752","662313","749046","751160","779976","1003037","1059109","1154650","1215186","1314193","1388394"]), "FILING_INVENTORY")
    for row in caps:
        r = shares[row["marketEventDate"]]
        check(exact_code(r["insCode"]) and r["numberOfShareOld"] == row["oldShares"] and r["numberOfShareNew"] == row["newShares"], "CAPITAL_SHARE_MISMATCH")
        check((row["newShares"]-row["oldShares"])*row["nominalRialPerShare"] == row["capitalIncreaseMillionRial"]*1000000, "CAPITAL_AMOUNT_MISMATCH")
        check(row["retainedEarningsMillionRial"]+row["reservesMillionRial"] == row["capitalIncreaseMillionRial"], "CAPITAL_SOURCE_SUM")
        i = bisect_left([r["dEven"] for r in history], row["marketEventDate"])
        before,after = history[i-1:i+1]
        check((before["dEven"],before["pClosing"],after["dEven"],after["priceYesterday"]) == (row["priorTradeDate"],row["priorCloseRial"],row["nextTradeDate"],row["nextReferenceRial"]), "CAPITAL_REFERENCE_MISMATCH")
        implied = Fraction(row["priorCloseRial"]*row["oldShares"],row["newShares"])
        f = row["impliedReferenceRational"]
        diff = row["differenceRational"]
        check(implied == Fraction(f["numerator"],f["denominator"]) and row["nextReferenceRial"]-implied == Fraction(diff["numerator"],diff["denominator"]), "CAPITAL_DIAGNOSTIC_ARITHMETIC")
    for row in divs:
        r = adjustments[row["marketEventDate"]]
        check(exact_code(r["insCode"]) and r["pClosingNotAdjusted"] == row["priceAdjustBeforeRial"] and r["pClosing"] == row["priceAdjustAfterRial"], "DIVIDEND_PRICE_FIELDS")
        check(r["pClosingNotAdjusted"]-r["pClosing"] == row["dpsRial"] and row["shares"]*row["dpsRial"] == row["approvedDistributionMillionRial"]*1000000, "DIVIDEND_ARITHMETIC")
    for k in ("correctionCountAsSeparateEvent","legalEffectiveDatesVerified","independentAttestationIssued","priceAdjustmentAllowed","totalReturnApproved"):
        check(reviewed[k] is False, "HISTORICAL_GATE_CHANGED")
    return {"capitalShareCountMatches":5,"dividendAmountMatches":5,"distinctEvents":10,"filings":11,"legalEffectiveDatesVerified":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_pre2020_financial_tables(folder=FOLDER):
    # Private source PDFs are not in Git; verify reviewed field references,
    # exact source amounts and diagnostic arithmetic, not legal authenticity.
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    reviewed = parse((folder / "folad-pre2020-financial-reconciliation.json").read_bytes())
    archive = next(x for x in index["archives"] if x.get("workflowRun") == 50514774334)
    check(reviewed["sourceArchiveSha256"] == archive["sha256"] == "9f6df8eea67d5b303582793aaaa9d9cfcd6f4cdbd1ce42d430e5ad27a691e74d", "PRE2020_ARCHIVE_REF")
    check(reviewed["marketArchiveSha256"] == ARCHIVE_HASH and reviewed["insCode"] == CODE, "PRE2020_MARKET_REF")
    members = {x["file"]:x for x in archive["members"]}
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        shares = {r["dEven"]:r for r in parse(z.read("shares.json"))["instrumentShareChange"]}
        adjustments = {r["dEven"]:r for r in parse(z.read("adjustments.json"))["priceAdjust"]}
    caps = reviewed["capitalEvents"]
    all_divs = reviewed["dividendEvents"]
    check([x["marketEventDate"] for x in caps] == [20110214,20130727,20140806,20151018,20190219], "PRE2020_CAPITAL_INVENTORY")
    check([x["marketEventDate"] for x in all_divs] == [20110720,20120729,20130722,20140721,20150725,20160723,20170723,20180723,20190722], "PRE2020_FULL_DIVIDEND_INVENTORY")
    # The 2011, 2012 and 2016–2019 rows are independently audited by
    # audit_old_dividend_tables(); this 13-PDF batch contains the 2013–2015 rows.
    divs = [row for row in all_divs if row["marketEventDate"] in {20130722,20140721,20150725}]
    check([x["marketEventDate"] for x in divs] == [20130722,20140721,20150725], "PRE2020_DIRECT_ARCHIVE_DIVIDEND_INVENTORY")
    sources = [x["source"] for x in caps+divs+reviewed["capital2014NonApprovals"]] + [reviewed["dividend2014Original"]["source"],reviewed["registration2019"]["source"]]
    check(len(sources)==13 and len({x["tracingNo"] for x in sources})==13, "PRE2020_SOURCE_INVENTORY")
    for src in sources:
        member = members["codal-"+src["tracingNo"]+".pdf"]
        check(src["pdfSha256"]==member["sha256"] and 1<=src["page"]<=member["pages"], "PRE2020_PAGE_REF")
    for row in caps:
        r = shares[row["marketEventDate"]]
        a = adjustments[row["marketEventDate"]]
        check(exact_code(r["insCode"]) and exact_code(a["insCode"]), "PRE2020_IDENTITY")
        check((r["numberOfShareOld"],r["numberOfShareNew"])==(row["oldShares"],row["newShares"]), "PRE2020_SHARE_COUNTS")
        check((row["retainedEarningsMillionRial"]+row["receivablesAndCashMillionRial"])*1000000==(row["newShares"]-row["oldShares"])*row["nominalRialPerShare"], "PRE2020_SOURCE_SUM")
        check((a["pClosingNotAdjusted"],a["pClosing"])==(row["priceAdjustBeforeRial"],row["priceAdjustAfterRial"]), "PRE2020_MARKET_VALUES")
        expected = Fraction(row["priceAdjustBeforeRial"]*row["oldShares"]+row["receivablesAndCashMillionRial"]*1000000,row["newShares"])
        f, diff = row["diagnosticReference"],row["diagnosticResidual"]
        check(expected==Fraction(f["numerator"],f["denominator"]) and row["priceAdjustAfterRial"]-expected==Fraction(diff["numerator"],diff["denominator"]), "PRE2020_DIAGNOSTIC_ARITHMETIC")
        check(abs(row["priceAdjustAfterRial"]-expected)<1, "PRE2020_DIAGNOSTIC_RESIDUAL")
    check(sum(row["receivablesAndCashMillionRial"]>0 for row in caps)==4, "PRE2020_MIXED_FUNDING")
    for row in divs:
        a=adjustments[row["marketEventDate"]]
        check(exact_code(a["insCode"]) and (a["pClosingNotAdjusted"],a["pClosing"])==(row["priceAdjustBeforeRial"],row["priceAdjustAfterRial"]), "PRE2020_DIVIDEND_MARKET")
        check(a["pClosingNotAdjusted"]-a["pClosing"]==row["dpsRial"] and row["shares"]*row["dpsRial"]==row["approvedDistributionMillionRial"]*1000000, "PRE2020_DIVIDEND_ARITHMETIC")
    check(reviewed["dividend2014Original"]["countAsSeparateEvent"] is False and reviewed["dividend2014Original"]["correctedDpsRial"]==660, "PRE2020_CORRECTION")
    check(all(x["legalEffectiveDateVerified"] is False for x in caps+divs), "PRE2020_DATE_GATE")
    for k in ("allHistoryCovered","correctionPrecedenceIndependentlyVerified","legalEffectiveDatesVerified","priceAdjustmentAllowed","totalReturnApproved"):
        check(reviewed[k] is False, "PRE2020_GATE_CHANGED")
    return {"capitalShareCountMatches":5,"dividendMatches":3,"mixedFunding":4,"referenceResidualBelowOneRial":5,"methodologyVerified":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_old_dividend_tables(folder=FOLDER):
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    reviewed = parse((folder / "folad-old-dividend-reconciliation.json").read_bytes())
    archive = next(x for x in index["archives"] if x.get("workflowRun") == 50521037579)
    check(reviewed["sourceArchiveSha256"] == archive["sha256"] == "5eefc3c673178e0f0c59071ff480c5e48def792dbfc5e85b587e9dcf9d95a0b8", "OLD_DIVIDEND_ARCHIVE")
    check(reviewed["marketArchiveSha256"] == ARCHIVE_HASH and reviewed["insCode"] == CODE, "OLD_DIVIDEND_MARKET")
    members = {x["file"]:x for x in archive["members"]}
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        a = {r["dEven"]:r for r in parse(z.read("adjustments.json"))["priceAdjust"]}
        s = {r["dEven"]:r for r in parse(z.read("shares.json"))["instrumentShareChange"]}
    divs = reviewed["dividendEvents"]
    check([r["marketEventDate"] for r in divs] == [20110720,20120729,20160723,20170723,20180723,20190722], "OLD_DIVIDEND_DATES")
    refs = [src for row in divs for src in row["sources"]] + [reviewed["registration2011"]["source"],reviewed["extraordinary49363"]["source"]]
    check(len(refs) == 9 and len({src["tracingNo"] for src in refs}) == 9, "OLD_DIVIDEND_INVENTORY")
    for src in refs:
        member = members["codal-"+src["tracingNo"]+".pdf"]
        check(src["pdfSha256"] == member["sha256"] and 1 <= src["page"] <= member["pages"], "OLD_DIVIDEND_PAGE_REF")
    for row in divs:
        raw = a[row["marketEventDate"]]
        check(exact_code(raw["insCode"]) and (raw["pClosingNotAdjusted"],raw["pClosing"]) == (row["priceAdjustBeforeRial"],row["priceAdjustAfterRial"]), "OLD_DIVIDEND_PRICE")
        check(raw["pClosingNotAdjusted"]-raw["pClosing"] == row["dpsRial"] and row["shares"]*row["dpsRial"] == row["approvedDistributionMillionRial"]*1000000, "OLD_DIVIDEND_AMOUNT")
        preceding = max(date for date in s if date <= row["marketEventDate"])
        check(s[preceding]["numberOfShareNew"] == row["shares"], "OLD_DIVIDEND_SHARE_BASIS")
        check(row["legalEffectiveDateVerified"] is False, "OLD_DIVIDEND_DATE_GATE")
    reg = reviewed["registration2011"]
    raw = s[20110214]
    check((reg["oldCapitalMillionRial"]*1000,reg["newCapitalMillionRial"]*1000) == (raw["numberOfShareOld"],raw["numberOfShareNew"]), "OLD_REGISTRATION_SHARE_MATCH")
    check(reg["retainedEarningsMillionRial"]+reg["receivablesAndCashMillionRial"] == reg["newCapitalMillionRial"]-reg["oldCapitalMillionRial"], "OLD_REGISTRATION_SOURCE_SUM")
    check(reg["issuerDeclaredRegistryDateJalali"] == "1390/04/16" and reg["independentRegistryCertificateVerified"] is False, "OLD_REGISTRATION_SCOPE")
    prior = reviewed["priorYear2010"]
    check(prior["priorApprovedDistributionMillionRial"]*1000000 == prior["priorShareCountInferredFrom2011CapitalRecord"]*prior["impliedDpsRial"] and prior["priorShareCountInferredFrom2011CapitalRecord"] == raw["numberOfShareOld"], "OLD_INDIRECT_AMOUNT")
    check(prior["impliedDpsRial"] == a[20100707]["pClosingNotAdjusted"]-a[20100707]["pClosing"] and prior["status"] == "INDIRECT_PRIOR_YEAR_AMOUNT_CORROBORATION_NOT_DIRECT_2010_DECISION", "OLD_INDIRECT_SCOPE")
    check(reviewed["extraordinary49363"]["countAsSeparateEvent"] is False and reviewed["missingDirectDecisionDates"] == [20090623,20100707], "OLD_REMAINING_GAPS")
    for k in ("correctionPrecedenceVerified","legalEffectiveDatesVerified","methodologyVerified","priceAdjustmentAllowed","totalReturnApproved"):
        check(reviewed[k] is False, "OLD_DIVIDEND_GATE_CHANGED")
    return {"dividendAmountMatches":6,"distinctAnnualFilings":7,"issuerDeclared2011RegistrationDate":reg["issuerDeclaredRegistryDateJalali"],"missingDirectDecisionDates":reviewed["missingDirectDecisionDates"],"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_early_distribution_tables(folder=FOLDER):
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    reviewed = parse((folder / "folad-2009-2010-distribution-reconciliation.json").read_bytes())
    archive = next(x for x in index["archives"] if x.get("workflowRun") == 50525275805)
    check(reviewed["sourceArchiveSha256"] == archive["sha256"] == "cf817ca1831623dbf9b82b0c572e444a1920cb4448de6900e7882894c2267f2c", "EARLY_DISTRIBUTION_ARCHIVE")
    check(reviewed["marketArchiveSha256"] == ARCHIVE_HASH and reviewed["insCode"] == CODE, "EARLY_DISTRIBUTION_MARKET")
    members = {x["file"]:x for x in archive["members"]}
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        a = {r["dEven"]:r for r in parse(z.read("adjustments.json"))["priceAdjust"]}
        s = {r["dEven"]:r for r in parse(z.read("shares.json"))["instrumentShareChange"]}
    events = reviewed["events"]
    check([r["marketEventDate"] for r in events] == [20090623,20100707], "EARLY_DISTRIBUTION_DATES")
    check([r["meetingDateJalali"] for r in events] == ["1388/03/27","1389/04/14"], "EARLY_MEETING_DATES")
    for row in events:
        raw = a[row["marketEventDate"]]
        check(exact_code(raw["insCode"]) and (raw["pClosingNotAdjusted"],raw["pClosing"]) == (row["priceAdjustBeforeRial"],row["priceAdjustAfterRial"]), "EARLY_DISTRIBUTION_PRICE")
        check(row["meetingCapitalMillionRial"]*1000000 == row["shares"]*row["nominalRialPerShare"] and row["nominalRialPerShare"] == 1000 and row["shares"] == s[20110214]["numberOfShareOld"], "EARLY_MEETING_CAPITAL")
        check(row["reportedDistributionMillionRial"]*1000000 == row["shares"]*row["impliedDpsRial"] and raw["pClosingNotAdjusted"]-raw["pClosing"] == row["impliedDpsRial"], "EARLY_DISTRIBUTION_AMOUNT")
        check(row["directDecisionVerified"] is False and row["legalEffectiveDateVerified"] is False, "EARLY_DISTRIBUTION_SCOPE")
        for src in row["sources"]:
            member = members["codal-"+src["tracingNo"]+".pdf"]
            check(src["pdfSha256"] == member["sha256"] and 1 <= src["page"] <= member["pages"], "EARLY_DISTRIBUTION_PAGE")
    check([[x["tracingNo"] for x in r["sources"]] for r in events] == [["13637","13638","13666"],["13666"]], "EARLY_SOURCE_INVENTORY")
    check(reviewed["missingDirectDecisionDates"] == [20090623,20100707], "EARLY_DIRECT_GAPS")
    for k in ("directDecisionVerified","legalEffectiveDatesVerified","methodologyVerified","priceAdjustmentAllowed","totalReturnApproved"):
        check(reviewed[k] is False, "EARLY_DISTRIBUTION_GATE")
    return {"reportedDistributionAmountMatches":2,"directDecisionVerified":False,"missingDirectDecisionDates":reviewed["missingDirectDecisionDates"],"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_event_coverage(folder=FOLDER):
    # Every official raw observation must appear once. No classification of
    # null corporateTypeCode from the price difference alone.
    coverage = parse((folder / "folad-event-coverage-v1.json").read_bytes())
    pre = parse((folder / "folad-pre2020-financial-reconciliation.json").read_bytes())
    hist = parse((folder / "folad-historical-financial-reconciliation.json").read_bytes())
    check(coverage["marketArchiveSha256"] == ARCHIVE_HASH and coverage["insCode"] == CODE, "COVERAGE_MARKET_REF")
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        a = {r["dEven"]:r for r in parse(z.read("adjustments.json"))["priceAdjust"]}
        s = {r["dEven"]:r for r in parse(z.read("shares.json"))["instrumentShareChange"]}
    ar, sr = coverage["adjustments"], coverage["shareChanges"]
    check(len(ar) == 23 and {r["date"] for r in ar} == set(a), "COVERAGE_ADJUSTMENT_INVENTORY")
    check(len(sr) == 12 and {r["date"] for r in sr} == set(s), "COVERAGE_SHARE_INVENTORY")
    capital = {r["marketEventDate"]:[r["source"]["tracingNo"]] for r in pre["capitalEvents"]}
    dividends = {r["marketEventDate"]:[r["source"]["tracingNo"]] for r in pre["dividendEvents"]}
    dividends.update({r["marketEventDate"]:[x["tracingNo"] for x in r["sources"]] for r in hist["dividendEvents"]})
    old = parse((folder / "folad-old-dividend-reconciliation.json").read_bytes())
    dividends.update({r["marketEventDate"]:[x["tracingNo"] for x in r["sources"]] for r in old["dividendEvents"]})
    dividends.update({20220803:["921904","922050"],20260803:["1582657"]})
    early = parse((folder / "folad-2009-2010-distribution-reconciliation.json").read_bytes())
    reported = {r["marketEventDate"]:[x["tracingNo"] for x in r["sources"]] for r in early["events"]}
    expected_share_sources = dict(capital)
    expected_share_sources[20110214] = ["34346","47709"]
    expected_share_sources[20190219] = ["515298","519147"]
    expected_share_sources.update({r["marketEventDate"]:[x["tracingNo"] for x in r["sources"]] for r in hist["capitalEvents"]})
    expected_share_sources.update({20220809:["921899","948692"],20260330:["1502445","1502666"]})
    missing = []
    for r in ar:
        date = r["date"]
        raw = a[date]
        check((r["before"],r["after"]) == (raw["pClosingNotAdjusted"],raw["pClosing"]), "COVERAGE_PRICE_FIELDS")
        if date in capital:
            check(r["classification"] == "CAPITAL_AMOUNT_CORROBORATED" and r["sourceTracingNumbers"] == capital[date], "COVERAGE_CAPITAL_SOURCE")
        elif date in dividends:
            check(r["classification"] == "DIVIDEND_AMOUNT_CORROBORATED" and r["sourceTracingNumbers"] == dividends[date], "COVERAGE_DIVIDEND_SOURCE")
        elif date in reported:
            check(r["classification"] == "DIVIDEND_AMOUNT_CORROBORATED_BY_REPORTED_DISTRIBUTION" and r["sourceTracingNumbers"] == reported[date] and r["directDecisionVerified"] is False, "COVERAGE_REPORTED_DISTRIBUTION_SOURCE")
        else:
            check(r["classification"] == "UNATTRIBUTED_PRICE_ADJUSTMENT" and r["sourceTracingNumbers"] == [], "COVERAGE_UNSUPPORTED_ATTRIBUTION")
            missing.append(date)
    for r in sr:
        raw = s[r["date"]]
        check((r["oldShares"],r["newShares"]) == (raw["numberOfShareOld"],raw["numberOfShareNew"]), "COVERAGE_SHARE_FIELDS")
        check(r["sourceTracingNumbers"] == expected_share_sources[r["date"]], "COVERAGE_SHARE_SOURCE")
    check(missing == [] and len(capital) == 5 and len(dividends) == 16 and len(reported) == 2, "COVERAGE_GAP_INVENTORY")
    for k in ("legalEffectiveDatesVerified","methodologyVerified","priceAdjustmentAllowed","totalReturnApproved"):
        check(coverage[k] is False, "COVERAGE_GATE_CHANGED")
    return {"adjustmentRecords":23,"capitalAmountCorroborated":5,"dividendAmountCorroborated":18,"directDividendAmountCorroborated":16,"reportedDistributionAmountCorroborated":2,"missingDirectDecisionDates":early["missingDirectDecisionDates"],"unattributed":0,"shareChangeRecordsWithRelatedDocuments":12,"missingDates":missing,"methodologyVerified":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_reference_diagnostics(folder=FOLDER):
    # This is an offline reference-price reconstruction, NOT a total-return
    # index, provider methodology, cash subscription assumption for investors,
    # legal ex-date assertion, or attestation. Never feed into portfolio prices.
    groups = audit(folder)["eventGroups"]
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    pre = parse((folder / "folad-pre2020-financial-reconciliation.json").read_bytes())
    hist = parse((folder / "folad-historical-financial-reconciliation.json").read_bytes())
    old = parse((folder / "folad-old-dividend-reconciliation.json").read_bytes())
    early = parse((folder / "folad-2009-2010-distribution-reconciliation.json").read_bytes())
    coverage = parse((folder / "folad-event-coverage-v1.json").read_bytes())
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        a = {r["dEven"]:r for r in parse(z.read("adjustments.json"))["priceAdjust"]}
        s = {r["dEven"]:r for r in parse(z.read("shares.json"))["instrumentShareChange"]}
    cash = {r["marketEventDate"]:r["receivablesAndCashMillionRial"]*1000000 for r in pre["capitalEvents"]}
    for r in hist["capitalEvents"]:
        check(r["retainedEarningsMillionRial"]+r["reservesMillionRial"] == r["capitalIncreaseMillionRial"], "DIAGNOSTIC_NONCASH_SOURCE")
        cash[r["marketEventDate"]] = 0
    # 2022 retained earnings: issuer-declared registration 948692;
    # recorded annual decision 921904/922050. 2026: 1502666/1582657.
    # These are reviewed source records, not newly authenticated original PDFs.
    check(any(x.get("workflowRun")==50460005779 for x in index["archives"]), "DIAGNOSTIC_2022_SOURCE")
    cash[20220809] = 0
    filings = {r["tracingNo"]:r for r in index["codal2026"]["filings"]}
    check(filings["1502666"]["source"] == "RETAINED_EARNINGS", "DIAGNOSTIC_2026_SOURCE")
    cash[20260330] = 0
    dps = {r["marketEventDate"]:r["dpsRial"] for packet in (pre,hist,old) for r in packet["dividendEvents"]}
    dps.update({r["marketEventDate"]:r["impliedDpsRial"] for r in early["events"]})
    dps[20220803] = 1700
    dps[20260803] = filings["1582657"]["dpsRial"]
    paired = {r["date"] for r in coverage["adjustments"] if r["classification"]=="CAPITAL_AMOUNT_CORROBORATED"}
    check(set(cash)==set(s) and len(dps)==18 and set(dps)|paired==set(a) and not (set(dps)&paired) and paired<=set(s), "DIAGNOSTIC_EVENT_INVENTORY")
    check(sum(v>0 for v in cash.values())==4 and len(paired)==5, "DIAGNOSTIC_FUNDING_INVENTORY")
    for day,amount in dps.items():
        check(a[day]["pClosingNotAdjusted"]-a[day]["pClosing"] == amount, "DIAGNOSTIC_DPS_MISMATCH")
    def rational(x):
        return {"numerator":x.numerator,"denominator":x.denominator}
    records=[]
    used=set()
    for group in groups:
        price=Fraction(group["priorClose"])
        naive=price
        steps=[]
        for day in sorted({r["date"] for r in group["events"]}):
            kinds={r["kind"] for r in group["events"] if r["date"]==day}
            for kind in kinds:
                check((day,kind) not in used, "DIAGNOSTIC_DUPLICATE_EVENT")
                used.add((day,kind))
            if "adjustment" in kinds:
                naive*=Fraction(integer(a[day]["pClosing"]),integer(a[day]["pClosingNotAdjusted"]))
            start=price
            if "shares" in kinds:
                check(day in cash and (("adjustment" in kinds)==(day in paired)), "DIAGNOSTIC_PAIRED_CAPITAL")
                old_shares,new_shares=integer(s[day]["numberOfShareOld"]),integer(s[day]["numberOfShareNew"])
                price=(price*old_shares+cash[day])/new_shares
                naive*=Fraction(old_shares,new_shares)
                role="CAPITAL_REFERENCE_WITH_APPROVED_FUNDING"
            else:
                check(day in dps, "DIAGNOSTIC_DIVIDEND_REQUIRED")
                price-=dps[day]
                role="DIVIDEND_REFERENCE"
            check(price>0, "DIAGNOSTIC_NONPOSITIVE_REFERENCE")
            steps.append({"date":day,"role":role,"pairedCapitalObservationCountedOnce":day in paired,
                          "input":rational(start),"output":rational(price)})
        residual=group["nextReference"]-price
        records.append({"priorTradeDate":group["priorTradeDate"],"nextTradeDate":group["nextTradeDate"],
                        "priorClose":group["priorClose"],"observedReference":group["nextReference"],
                        "diagnosticReference":rational(price),"observedMinusDiagnostic":rational(residual),
                        "naiveDoubleStreamReference":rational(naive),"steps":steps})
    check(len(used)==35 and len(records)==27, "DIAGNOSTIC_OBSERVATION_COVERAGE")
    def residual(row):
        f=row["observedMinusDiagnostic"]
        return Fraction(f["numerator"],f["denominator"])
    exceptions=[r for r in records if abs(residual(r))>=1]
    check(len(exceptions)==3 and [r["nextTradeDate"] for r in exceptions]==[20200810,20210525,20220809], "DIAGNOSTIC_EXCEPTION_INVENTORY")
    check(sum(residual(r)==0 for r in records)==16, "DIAGNOSTIC_EXACT_COUNT")
    return {"scope":"OFFLINE_REFERENCE_DIAGNOSTIC_NOT_TOTAL_RETURN",
            "windows":27,"rawObservations":35,"pairedCapitalObservationsCountedOnce":5,
            "exactReferenceMatches":16,"absoluteResidualBelowOneRial":24,
            "exceptions":exceptions,"records":records,"methodologyVerified":False,
            "legalEffectiveDatesVerified":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_trade_archive(folder=FOLDER):
    # This reconstructs the recorded numeric corroboration from original
    # bytes. Missing row identity and incomplete trade coverage remain blockers.
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    reviewed = parse((folder / "folad-trade-reconciliation-v1.json").read_bytes())
    entry = next(x for x in index["archives"] if x.get("workflowRun")==50531545931)
    raw = (folder / entry["file"]).read_bytes()
    check(len(raw)==entry["bytes"]==44525 and sha(raw)==entry["sha256"]==reviewed["sourceArchiveSha256"]=="a15172eb6a4252cf6275c060e151d47c50efdc95178036d35f7f492681e4d41d", "TRADE_ZIP_HASH")
    check(hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\x00"+raw).hexdigest()==entry["gitBlobSha"]=="37f4965c6804f71732817f0e8e78089b27dd0a3f", "TRADE_GIT_BLOB")
    with ZipFile(folder / entry["file"]) as z:
        check(sorted(z.namelist())==["capture.json","trades-20261219.json"] and z.testzip() is None, "TRADE_ZIP_INVENTORY")
        for member in entry["members"]:
            body=z.read(member["file"])
            check(len(body)==member["bytes"] and sha(body)==member["sha256"], "TRADE_MEMBER_HASH")
        capture=parse(z.read("capture.json"))
        payload=z.read("trades-20261219.json")
        rows=parse(payload)["tradeHistory"]
    req=capture["requests"]
    check(len(req)==1 and capture["insCode"]==reviewed["requestInsCode"]==CODE and capture["mode"]=="trades", "TRADE_REQUEST_ID")
    check(req[0]["upstreamUrl"]==reviewed["sourceUrl"]=="https://cdn.tsetmc.com/api/Trade/GetTradeHistory/"+CODE+"/20261219/true" and req[0]["httpStatus"]==200, "TRADE_PROVENANCE")
    check(sha(payload)==req[0]["sha256"]==reviewed["payloadSha256"] and req[0]["byteCount"]==len(payload) and req[0]["rowCount"]==len(rows)==reviewed["rowCount"]==4863, "TRADE_PAYLOAD")
    def valid_time(t):
        return type(t) is int and 0<t<240000 and t//100%100<60 and t%100<60
    check(all(r["insCode"] is None and type(r["dEven"]) is int and r["dEven"]==0 and type(r["canceled"]) is int and r["canceled"] in (0,1) and valid_time(r["hEven"]) and type(r["nTran"]) is int and r["nTran"]>0 for r in rows), "TRADE_ROW_SENTINELS")
    check(len({r["nTran"] for r in rows})==reviewed["distinctTradeNumbers"]==4863, "TRADE_NUMBER_UNIQUENESS")
    active=[r for r in rows if r["canceled"]==0]
    check(len(active)==reviewed["nonCanceledRows"]==4738 and len(rows)-len(active)==reviewed["canceledRows"]==125, "TRADE_CANCEL_COUNTS")
    check(sum(integer(r["qTitTran"]) for r in active)==reviewed["nonCanceledQuantity"]==286076430, "TRADE_QUANTITY")
    check(sum(integer(r["qTitTran"])*integer(r["pTran"]) for r in active)==reviewed["nonCanceledNotionalRial"]==1766325079840, "TRADE_NOTIONAL")
    check(min(r["hEven"] for r in active)==reviewed["firstNonCanceledHEven"]==90040 and max(r["hEven"] for r in active)==reviewed["lastNonCanceledHEven"]==122958, "TRADE_TIME_RANGE")
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-evidence-v1.zip") as z:
        quote=parse(z.read("quote.json"))["closingPriceInfo"]
    with ZipFile(folder / "sahamban-tsetmc-iran-folad-recheck-v1.zip") as z:
        daily=parse(z.read("daily-20261219.json"))["closingPriceDaily"]
    candidates=[r for r in active if r["hEven"]==quote["lastHEven"] and r["pTran"]==quote["pDrCotVal"]]
    pick=lambda r:{k:r[k] for k in ("nTran","hEven","pTran","qTitTran","canceled")}
    snap=reviewed["archivedSnapshotMatch"]
    check(len(candidates)==snap["candidateRows"]==1 and pick(candidates[0])==snap["matchingTrade"], "TRADE_SNAPSHOT_PAIR")
    check(candidates[0]["nTran"]==quote["zTotTran"]==snap["quoteTradeCount"]==26885 and snap["identityDateMatched"] is False, "TRADE_SNAPSHOT_NUMBER_SCOPE")
    through=[r for r in active if r["hEven"]<=quote["lastHEven"]]
    check(len(through)==snap["subsetNonCanceledRowsThroughSample"]==3930 and sum(integer(r["qTitTran"]) for r in through)==snap["subsetQuantityThroughSample"]==239099118, "TRADE_SNAPSHOT_SUBSET")
    check(snap["subsetQuantityThroughSample"]!=quote["qTotTran5J"]==snap["quoteVolume"], "TRADE_SNAPSHOT_VOLUME_GAP")
    latest=max(active,key=lambda r:(r["hEven"],r["nTran"]))
    dated=reviewed["datedRecordMatch"]
    check(pick(latest)==dated["latestNonCanceledTrade"] and latest["nTran"]==daily["zTotTran"]==dated["dailyTradeCount"] and latest["pTran"]==daily["pDrCotVal"]==dated["dailyLastPriceRial"], "TRADE_DAILY_PAIR")
    check(latest["hEven"]==122958 and daily["hEven"]==dated["dailyRecordHEven"]==122959 and dated["recordTimeEqualsTradeTime"] is False, "TRADE_DAILY_TIME_SCOPE")
    check(reviewed["nonCanceledQuantity"]!=daily["qTotTran5J"]==dated["dailyVolume"], "TRADE_DAILY_VOLUME_GAP")
    check(capture["tradeDiagnostic"]["explicitlyIdentifiedSampleRows"]==0 and capture["quoteAcceptance"]=="UNVERIFIED", "TRADE_ORIGINAL_GATE")
    for k in ("completeTradeSequenceVerified","quoteSnapshotVerified","liveAcceptance","physicalDeviceAccepted","priceAdjustmentAllowed","totalReturnApproved"):
        check(reviewed[k] is False and capture["tradeDiagnostic"][k] is False, "TRADE_GATE_CHANGED")
    return {"rows":len(rows),"nonCanceledRows":len(active),"canceledRows":len(rows)-len(active),
            "snapshotTimePriceNumberCorroborated":True,"dailyLastPriceNumberCorroborated":True,
            "rowIdentityDateVerified":False,"completeTradeSequenceVerified":False,
            "quoteAcceptance":"UNVERIFIED","liveAcceptance":False,"physicalDeviceAccepted":False,
            "priceAdjustmentAllowed":False,"totalReturnApproved":False}


def audit_current_trade_archive(folder=FOLDER):
    # Reproduce Run 24/25 observations from immutable bytes, not a live check.
    index = parse((folder / "folad-evidence-manifest.json").read_bytes())
    def load(run, expected_hash, expected_blob, names):
        entry = next(x for x in index["archives"] if x.get("workflowRun")==run)
        raw = (folder / entry["file"]).read_bytes()
        check(len(raw)==entry["bytes"] and sha(raw)==entry["sha256"]==expected_hash, "CURRENT_ARCHIVE_HASH")
        check(hashlib.sha1(b"blob "+str(len(raw)).encode()+b"\x00"+raw).hexdigest()==entry["gitBlobSha"]==expected_blob, "CURRENT_ARCHIVE_BLOB")
        with ZipFile(folder / entry["file"]) as z:
            check(sorted(z.namelist())==sorted(names) and z.testzip() is None, "CURRENT_ARCHIVE_INVENTORY")
            members={m["file"]:m for m in entry["members"]}
            check(set(members)==set(names), "CURRENT_MANIFEST_MEMBERS")
            for name in names:
                body=z.read(name)
                check(len(body)==members[name]["bytes"] and sha(body)==members[name]["sha256"], "CURRENT_MEMBER_HASH")
            return {name:parse(z.read(name)) for name in names}
    session=load(50587023557,"40ca5e3aa125ad102bd60cb9e04e53ffd30215bb9797e88bbd70f745838c9692","2c893164632a32f9305ec938ce905d23144058fd",["capture.json","quote.json","trades-20261220.json"])
    watch=load(50588083046,"58797010d4d59c79ffc97a47eaafb45705691ce400197023b6a8d103b888ef99","18615a18ec315d05beb09696a7557a67d7f22216",["capture.json","trades-current.json"])
    q=session["quote.json"]["closingPriceInfo"]
    rows=watch["trades-current.json"]["trade"]
    meta=index["watch20261220Capture"]
    check(q["insCode"]=="0" and q["instrument"] is None and q["dEven"]==20261220, "CURRENT_QUOTE_SENTINEL")
    check(session["trades-20261220.json"]["tradeHistory"]==[], "CURRENT_DATED_TRADES")
    check(len(rows)==meta["currentTradeRows"]==5467, "CURRENT_TRADE_ROWS")
    def valid_time(t):
        return type(t) is int and 0<t<240000 and t//100%100<60 and t%100<60
    check(all(r["insCode"] is None and type(r["dEven"]) is int and r["dEven"]==0 and type(r["canceled"]) is int and r["canceled"]==0 and type(r["nTran"]) is int and valid_time(r["hEven"]) and integer(r["qTitTran"])>0 and integer(r["pTran"])>0 for r in rows), "CURRENT_TRADE_FIELDS")
    numbers=[r["nTran"] for r in rows]
    check(sorted(numbers)==list(range(1,5468)) and numbers!=sorted(numbers), "CURRENT_TRADE_NUMBER_SCOPE")
    check(min(r["hEven"] for r in rows)==meta["firstHEven"]==90023 and max(r["hEven"] for r in rows)==meta["lastHEven"]==91608, "CURRENT_TRADE_TIME_RANGE")
    check(sum(r["qTitTran"] for r in rows)==meta["totalQuantity"]==244248831, "CURRENT_TRADE_VOLUME")
    candidates=[r for r in rows if r["hEven"]==q["lastHEven"] and r["pTran"]==q["pDrCotVal"]]
    check(len(candidates)==1 and {k:candidates[0][k] for k in ("nTran","hEven","pTran","qTitTran")}==meta["matchingTrade"], "CURRENT_TRADE_PAIR")
    through=[r for r in rows if r["nTran"]<=candidates[0]["nTran"]]
    check(len(through)==4212==meta["subsetRowsThroughSample"] and sum(r["qTitTran"] for r in through)==193481578==meta["subsetQuantityThroughSample"], "CURRENT_SEQUENCE_SUBSET")
    check(q["zTotTran"]==3020==meta["priorQuoteCount"] and q["qTotTran5J"]==130907226==meta["priorQuoteVolume"], "CURRENT_QUOTE_COUNTS")
    check(len(through)!=q["zTotTran"] and sum(r["qTitTran"] for r in through)!=q["qTotTran5J"], "CURRENT_SNAPSHOT_GAP")
    for packet,mode in ((session,"session20"),(watch,"watch20")):
        capture=packet["capture.json"]
        check(capture["insCode"]==CODE and capture["mode"]==mode and capture["transportStatus"]=="INCOMPLETE" and capture["quoteAcceptance"]=="UNVERIFIED", "CURRENT_CAPTURE_SCOPE")
        check(all(capture[k] is False for k in ("physicalDeviceAccepted","priceAdjustmentAllowed","totalReturnApproved")), "CURRENT_GATE_CHANGED")
    req={r["role"]:r for r in watch["capture.json"]["requests"]}
    check(req["marketwatch-session"]["httpStatus"]==502 and req["marketwatch-session"]["relayError"]=="TSETMC_RESPONSE_TOO_LARGE_OR_EMPTY", "CURRENT_WATCH_FAILURE")
    check(req["trades-current"]["httpStatus"]==200 and req["trades-current"]["upstreamUrl"]=="https://cdn.tsetmc.com/api/Trade/GetTrade/"+CODE and req["trades-current"]["rowCount"]==len(rows), "CURRENT_TRADE_PROVENANCE")
    check(all(meta[k] is False for k in ("liveAcceptance","completeTradeSequenceVerified","physicalDeviceAccepted","priceAdjustmentAllowed","totalReturnApproved")), "CURRENT_MANIFEST_GATE")
    return {"rows":len(rows),"tradeNumberSetContiguous":True,"fileOrderAscending":False,"timePricePairMatched":True,
            "quoteCount":q["zTotTran"],"quoteVolume":q["qTotTran5J"],"subsetCount":len(through),"subsetVolume":sum(r["qTitTran"] for r in through),
            "rowIdentityDateVerified":False,"completeTradeSequenceVerified":False,"quoteAcceptance":"UNVERIFIED",
            "liveAcceptance":False,"physicalDeviceAccepted":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}

def audit_capital_funding_entitlements(folder=FOLDER):
    # Approved capital allocations, not actual shareholder transactions.
    # Per-1000-old-share quantities are exact theoretical proportional allocations,
    # before fractional-share rules, eligibility, fees, rights sales or set-off.
    # Receivables and cash are a combined source: do not infer fresh cash paid.
    def load(name):
        return parse((folder / name).read_bytes())
    pre = load("folad-pre2020-financial-reconciliation.json")
    hist = load("folad-historical-financial-reconciliation.json")
    index = load("folad-evidence-manifest.json")
    coverage = load("folad-event-coverage-v1.json")
    records = {}
    def add(day, old, new, nominal, internal_million, combined_million, tracing):
        check(day not in records, "FUNDING_DUPLICATE_EVENT")
        check(all(type(x) is int for x in (old,new,nominal,internal_million,combined_million)), "FUNDING_EXACT_INTEGER_REQUIRED")
        check(0 < old < new and nominal == 1000 and internal_million >= 0 and combined_million >= 0, "FUNDING_INVALID_AMOUNTS")
        internal = internal_million * 1000000
        combined = combined_million * 1000000
        check(internal + combined == (new-old)*nominal, "FUNDING_CAPITAL_BALANCE")
        check(internal % nominal == combined % nominal == 0, "FUNDING_WHOLE_ISSUE_SHARES")
        records[day] = (old,new,nominal,internal,combined,tracing)
    for r in pre["capitalEvents"]:
        add(r["marketEventDate"],r["oldShares"],r["newShares"],r["nominalRialPerShare"],
            r["retainedEarningsMillionRial"],r["receivablesAndCashMillionRial"],[r["source"]["tracingNo"]])
    for r in hist["capitalEvents"]:
        add(r["marketEventDate"],r["oldShares"],r["newShares"],r["nominalRialPerShare"],
            r["retainedEarningsMillionRial"]+r["reservesMillionRial"],0,[x["tracingNo"] for x in r["sources"]])
    # 948692 p1, reviewed official issuer-declared registration; values recorded
    # in docs/MODULE-16-FOLAD-REGISTRATION-DATE-RESOLUTION-2026-12-18.md,
    # not fresh authentication of the restricted PDF bytes in this audit.
    first = next(x for x in index["archives"] if x["workflowRun"]==50460005779)
    check(any(x["sha256"]=="833068927920cbfc320181a0335f832c3b7ce83af27023d2f097f0456156d62d" for x in first["members"]), "FUNDING_2022_SOURCE")
    add(20220809,293000000000,530000000000,1000,237000000,0,["948692"])
    filing = next(x for x in index["codal2026"]["filings"] if x["tracingNo"]=="1502666")
    check(filing["source"]=="RETAINED_EARNINGS" and filing["increaseRial"] % 1000000==0, "FUNDING_2026_SOURCE")
    add(20260330,filing["oldCapitalRial"]//1000,filing["newCapitalRial"]//1000,1000,filing["increaseRial"]//1000000,0,["1502666"])
    market = {r["date"]:r for r in coverage["shareChanges"]}
    check(len(records)==len(market)==len(coverage["shareChanges"])==12 and set(records)==set(market), "FUNDING_MARKET_INVENTORY")
    def rational(x):
        return {"numerator":x.numerator,"denominator":x.denominator}
    rows=[]
    previous=None
    for day,(old,new,nominal,internal,combined,tracing) in sorted(records.items()):
        r=market[day]
        check((old,new)==(r["oldShares"],r["newShares"]) and set(tracing)<=set(r["sourceTracingNumbers"]), "FUNDING_EVIDENCE_BINDING")
        check(previous is None or old==previous, "FUNDING_SHARE_CHAIN")
        previous=new
        internal_units=Fraction(internal*1000,nominal*old)
        combined_units=Fraction(combined*1000,nominal*old)
        check(internal_units+combined_units==Fraction((new-old)*1000,old), "FUNDING_ALLOCATION_BALANCE")
        rows.append({"marketObservationDate":day,"sourceTracingNumbers":tracing,
                     "oldShares":old,"newShares":new,
                     "internalAllocationRial":internal,"receivablesAndCashAllocationRial":combined,
                     "theoreticalInternalSharesPer1000OldShares":rational(internal_units),
                     "theoreticalCombinedSourceSharesPer1000OldShares":rational(combined_units),
                     "conditionalNominalCostIfFullyPaidInNewCashPer1000OldSharesRial":rational(combined_units*nominal)})
    mixed=[r for r in rows if r["receivablesAndCashAllocationRial"]>0]
    check([r["marketObservationDate"] for r in mixed]==[20110214,20130727,20140806,20151018], "FUNDING_MIXED_INVENTORY")
    check([r["theoreticalCombinedSourceSharesPer1000OldShares"] for r in mixed]==[rational(Fraction(500)),rational(Fraction(7000,43)),rational(Fraction(3125,9)),rational(Fraction(400))], "FUNDING_MIXED_ENTITLEMENTS")
    internal_total=sum(r["internalAllocationRial"] for r in rows)
    combined_total=sum(r["receivablesAndCashAllocationRial"] for r in rows)
    check(internal_total==1874600000000000 and combined_total==44600000000000, "FUNDING_AGGREGATE")
    check(internal_total+combined_total==(rows[-1]["newShares"]-rows[0]["oldShares"])*1000, "FUNDING_CHAIN_TOTAL")
    return {"scope":"APPROVED_FUNDING_ALLOCATION_ONLY_NOT_REALIZED_SHAREHOLDER_RETURN",
            "capitalRecords":len(rows),"mixedFundingRecords":len(mixed),"internalOnlyRecords":len(rows)-len(mixed),
            "internalAllocationTotalRial":internal_total,"receivablesAndCashAllocationTotalRial":combined_total,
            "records":rows,"actualCashPaymentsVerified":False,"rightsExerciseVerified":False,
            "fractionalShareTreatmentVerified":False,"legalEffectiveDatesVerified":False,
            "independentAttestationIssued":False,"priceAdjustmentAllowed":False,"totalReturnApproved":False}


if __name__ == "__main__":
    result = audit()
    groups = result["eventGroups"]
    counts = {"adjustmentOnly": 0, "shareChangeOnly": 0, "mixed": 0}
    for group in groups:
        kinds = {e["kind"] for e in group["events"]}
        check(kinds in ({"adjustment"}, {"shares"}, {"adjustment", "shares"}), "UNKNOWN_GROUP_KIND")
        counts["mixed" if len(kinds) == 2 else "adjustmentOnly" if "adjustment" in kinds else "shareChangeOnly"] += 1
    check(len(groups) == 27 and counts == {"adjustmentOnly": 15, "shareChangeOnly": 5, "mixed": 7}, "GROUP_INVENTORY")
    result["observedWindowCounts"] = counts
    result["recheck"] = audit_recheck()
    result["historicalFinancialTables"] = audit_historical_financial_tables()
    result["pre2020FinancialTables"] = audit_pre2020_financial_tables()
    result["oldDividendTables"] = audit_old_dividend_tables()
    result["earlyDistributionTables"] = audit_early_distribution_tables()
    result["eventCoverage"] = audit_event_coverage()
    result["referenceDiagnostics"] = audit_reference_diagnostics()
    result["capitalFundingEntitlements"] = audit_capital_funding_entitlements()
    result["tradeArchive"] = audit_trade_archive()
    result["currentTradeArchive"] = audit_current_trade_archive()
    print(json.dumps(result, ensure_ascii=False, indent=2))
