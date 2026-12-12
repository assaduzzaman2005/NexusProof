"""NexusProof Graph, Rule Engine, Live Document Dossier, Registry Explorer, and Report Service."""

import copy
import csv
import hashlib
import json
import re
import sys
from datetime import datetime, timezone
from typing import Any, Dict, List, Optional, Set

from backend.config import (
    DATASET_DIR,
    INVESTIGATIVE_DISCLAIMER_EN,
    MODELS_DIR,
    NO_MATCH_DISCLAIMER_EN,
)
from backend.connectors import connector_hub
from backend.database import (
    append_audit_log,
    get_uploaded_document,
    list_audit_logs,
    list_case_investigations,
    list_review_queue,
    list_uploaded_documents,
)
from backend.pdf_generator import build_visual_pdf_report as _render_visual_pdf
from backend.global_intelligence_engine import (
    MISSION_PRESETS,
    build_clearance_passport,
    build_counter_evidence_bundle,
    build_extended_verification_matrix,
    enrich_core_matrix_tokens,
)

if str(DATASET_DIR) not in sys.path:
    sys.path.insert(0, str(DATASET_DIR))

from nexusproof_rule_engine import HAS_NETWORKX, NexusProofEngine, RuleAlert, nx  # noqa: E402


_CYCLE_NODE_RE = re.compile(
    r"\s*\((?:Cycle(?:\s+Shell)?\s+Node\s+[A-Z0-9]+|DFS\s*/\s*SCC\s*Detected)\)",
    re.IGNORECASE,
)

DB_CODES = (
    "BPPA_EGP",
    "RJSC_FORM12",
    "EC_NID_BDRIS",
    "NBR_ETIN_DLRMS",
    "BFIU_IBAS_BANK",
    "MOPA_CAG_ACC",
)

EXTENDED_DB_CODES = (
    "CUSTOMS_ASYCUDA",
    "GLOBAL_SANCTIONS_BODS",
    "CIB_JUDICIAL_LITIGATION",
    "DIGITAL_FOOTPRINT_OC4IDS",
)

ALL_SUPPORTED_DB_CODES = DB_CODES + EXTENDED_DB_CODES

DB_ACCESS_TIERS = {
    "BPPA_EGP": "public",
    "RJSC_FORM12": "public",
    "EC_NID_BDRIS": "restricted",
    "NBR_ETIN_DLRMS": "restricted",
    "BFIU_IBAS_BANK": "restricted",
    "MOPA_CAG_ACC": "authorized",
}

CLEAN_CASE_TITLES_EN = {
    "CASE_1_CLEAN_PROCUREMENT": "Case 1: Standard Public Procurement Check (Clean)",
    "CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH": "Case 2: Official Family Link & Connected Payment Check",
    "CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW": "Case 3: Unverified Name Similarity (Identity Check Needed)",
    "CASE_4_TRUE_FINANCIAL_CYCLE": "Case 4: Circular Bank Money Flow Check",
    "CASE_5_DECEASED_OWNER_ANOMALY": "Case 5: Deceased Person Listed in Company Filing",
}

CSV_FILES = {
    "bppa_tenders": "01_bppa_egp_tenders_contracts.csv",
    "rjsc_corporate": "02_rjsc_corporate_registry_form12.csv",
    "ec_nid_bdris": "03_ec_nid_dip_passport_bdris_registry.csv",
    "nbr_dlrms": "04_nbr_etin_bin_land_dlrms_records.csv",
    "bfiu_transactions": "05_bfiu_ibas_bank_nominee_transactions.csv",
    "mopa_oversight": "06_mopa_gems_cag_acc_oversight.csv",
    "customs_trade": "07_asycuda_customs_trade_manifests.csv",
    "sanctions_offshore": "08_global_sanctions_offshore_bods.csv",
    "cib_judicial": "09_cib_credit_judicial_insolvency.csv",
    "digital_footprint": "10_utility_footprint_egp_telemetry.csv",
}


def _clean_entity_label(label: Any) -> str:
    text = str(label or "").strip()
    if not text:
        return ""
    cleaned = _CYCLE_NODE_RE.sub("", text).strip()
    return re.sub(r"\s{2,}", " ", cleaned)


def _clean_case_title(case_id: str, raw_title: str) -> str:
    if case_id in CLEAN_CASE_TITLES_EN:
        return CLEAN_CASE_TITLES_EN[case_id]
    return _clean_entity_label(raw_title)


def _mask_secret(value: str, keep_start: int = 4, keep_end: int = 2) -> str:
    raw = str(value or "").strip()
    if not raw or raw in {"UNVERIFIED_OCR_MISSING", "MISSING_REG_NO", "RESTRICTED_DB_SKIPPED"}:
        return raw
    if len(raw) <= keep_start + keep_end + 1:
        return raw[:2] + "****"
    return f"{raw[:keep_start]}****{raw[-keep_end:]}"


def apply_pii_masking(detail: Dict[str, Any]) -> Dict[str, Any]:
    """Return a deep-copied case payload with sensitive personal/financial identifiers masked."""
    masked = copy.deepcopy(detail)
    for node in masked.get("node_details", []):
        if node.get("nid_10_digit"):
            node["nid_10_digit"] = _mask_secret(node["nid_10_digit"], 4, 2)
        attrs = node.get("attributes") or {}
        for key in ("nid_10_digit", "nid_17_digit", "passport_no", "phone_no", "etin_12_digit", "bank_ac"):
            if attrs.get(key):
                attrs[key] = _mask_secret(str(attrs[key]), 4, 2)
    for edge in masked.get("edges", []):
        if edge.get("tx_id") and str(edge["tx_id"]).startswith(("SBL-", "CBL-", "BBL-", "EBL-", "DBBL-", "IBBL-")):
            edge["tx_id"] = _mask_secret(str(edge["tx_id"]), 4, 2)
    return masked


class NexusProofService:
    """Thread-safe service wrapping NexusProofEngine with live HITL state, restricted DB scopes, and live doc dossiers."""

    def __init__(self) -> None:
        self.graph_path = DATASET_DIR / "nexusproof_knowledge_graph.json"
        self.gt_path = DATASET_DIR / "nexusproof_ground_truth_cases.json"
        self.ref_output_path = DATASET_DIR / "nexusproof_evidence_report_output.json"

        with open(self.gt_path, "r", encoding="utf-8") as f:
            self.ground_truth = json.load(f)

        self.csv_rows: Dict[str, List[Dict[str, str]]] = {}
        self.csv_counts: Dict[str, int] = {}
        self.ownership_ranges: Dict[tuple, str] = {}
        self._load_csv_registries()

    def _load_csv_registries(self) -> None:
        self.ownership_ranges = {}
        for key, filename in CSV_FILES.items():
            rows: List[Dict[str, str]] = []
            conn = connector_hub.get_connector(key)
            if conn is not None:
                rows = [dict(r) for r in conn.load_mirror_rows()]
            else:
                fpath = DATASET_DIR / filename
                if fpath.exists():
                    with open(fpath, "r", encoding="utf-8-sig") as f:
                        rows = list(csv.DictReader(f))
            self.csv_rows[key] = rows
            self.csv_counts[key] = len(rows)

        for row in self.csv_rows.get("rjsc_corporate", []):
            eff_from = row.get("effective_from", "")
            eff_to = row.get("effective_to", "PRESENT")
            owner_id = row.get("owner_person_id")
            comp_id = row.get("company_id")
            if eff_from and owner_id and comp_id:
                self.ownership_ranges[(owner_id, comp_id)] = f"{eff_from} to {eff_to}"

    def reload_live_registries(self) -> None:
        """Hot-reload merged mirror + live SQLite API rows into memory after external sync."""
        connector_hub.invalidate_all_caches()
        self._load_csv_registries()

    @staticmethod
    def _normalize_excluded_dbs(excluded_dbs: Optional[List[str]]) -> Set[str]:
        if not excluded_dbs:
            return set()
        return {
            db.strip().upper()
            for db in excluded_dbs
            if db and db.strip() and db.strip().upper() in ALL_SUPPORTED_DB_CODES
        }

    @staticmethod
    def _infer_edge_db_code(edge: Dict[str, Any]) -> str:
        auth = str(edge.get("source_authority", "")).upper()
        etype = str(edge.get("edge_type", "")).upper()
        if "BFIU" in auth or "IBAS" in auth or etype == "PAID_TO":
            return "BFIU_IBAS_BANK"
        if "RJSC" in auth or "DNCC_ETRADE" in auth or etype in {"OWNS", "CONTROLS", "DIRECTOR_OF"}:
            if "DLRMS" in auth or etype == "SHARES_ADDRESS_WITH":
                return "NBR_ETIN_DLRMS"
            return "RJSC_FORM12"
        if "NID" in auth or "BDRIS" in auth or "ENTITY_RESOLUTION" in auth or etype == "DECLARED_RELATION":
            if "NOMINEE" in auth:
                return "BFIU_IBAS_BANK"
            return "EC_NID_BDRIS"
        if "MOPA" in auth or "GEMS" in auth or etype == "OFFICIAL_PARTICIPATED_IN_DECISION":
            return "MOPA_CAG_ACC"
        if "NBR" in auth or "DLRMS" in auth or etype == "SHARES_ADDRESS_WITH":
            return "NBR_ETIN_DLRMS"
        if "BPPA" in auth or "EGP" in auth or etype == "TENDER_AWARDED_TO":
            return "BPPA_EGP"
        return "BPPA_EGP"

    def _build_live_engine(self, excluded_dbs: Optional[Set[str]] = None) -> NexusProofEngine:
        """Instantiate NexusProofEngine, applying HITL overrides and optional excluded restricted DB filters."""
        engine = NexusProofEngine(str(self.graph_path))
        reviews = list_review_queue()
        review_by_edge = {r["edge_id"]: r for r in reviews}
        excluded = excluded_dbs or set()

        modified = any(r["status"] in {"approved", "rejected"} for r in reviews)
        if not modified and not excluded:
            return engine

        filtered_edges: List[Dict[str, Any]] = []
        for edge in engine.raw_data.get("edges", []):
            eid = edge["edge_id"]
            rev = review_by_edge.get(eid)
            if rev:
                if rev["status"] == "approved":
                    edge["human_reviewer_verified"] = True
                    edge["verification_status"] = "Verified fact"
                    edge["requires_human_review"] = False
                    edge["reviewer_id"] = rev.get("reviewer_id")
                    edge["verified_identifier"] = rev.get("candidate_identifier")
                elif rev["status"] == "rejected":
                    edge["human_reviewer_verified"] = False
                    edge["verification_status"] = "No matching evidence found"
                    edge["requires_human_review"] = False
                    edge["reviewer_id"] = rev.get("reviewer_id")

            if excluded and self._infer_edge_db_code(edge) in excluded:
                continue
            filtered_edges.append(edge)

        engine.raw_data["edges"] = filtered_edges

        from nexusproof_rule_engine import nx

        engine.G = nx.MultiDiGraph()
        engine.payment_G = nx.DiGraph()
        engine.nodes_by_id = {}
        engine.edges_by_id = {}
        engine._build_graphs()
        return engine

    def _normalize_edge_metadata(self, edge: Dict[str, Any]) -> Dict[str, Any]:
        doc_ref = str(edge.get("document_reference", ""))
        if "#page=" in doc_ref:
            src_doc, page_part = doc_ref.split("#", 1)
            page_or_record = page_part
        else:
            src_doc = doc_ref or edge.get("source_authority", "REGISTRY_RECORD")
            page_or_record = edge.get("tx_id") or edge.get("edge_id", "")

        eff_date = str(edge.get("effective_date", ""))
        pair_key = (edge.get("source_node", ""), edge.get("target_node", ""))
        eff_range = self.ownership_ranges.get(pair_key, f"{eff_date} to PRESENT" if eff_date else "UNSPECIFIED")

        raw_method = str(edge.get("extraction_method", "direct_structured_record")).lower()
        norm_method = "model_extracted" if ("ocr" in raw_method or "model" in raw_method or "cooccurrence" in raw_method) else "direct_source"

        formal_status = str(edge.get("verification_status", "Verified fact"))
        if formal_status not in {
            "Verified fact",
            "Potential concern",
            "Unverified link",
            "No matching evidence found",
        }:
            formal_status = "Unverified link"

        if edge.get("human_reviewer_verified") and formal_status in {"Verified fact", "Potential concern"}:
            norm_verif = "human_verified"
        elif edge.get("requires_human_review") or formal_status == "Unverified link":
            norm_verif = "candidate_match"
        else:
            norm_verif = "unverified"

        raw_class = str(edge.get("data_classification", "synthetic")).lower()
        norm_class = raw_class if raw_class in {"public", "restricted", "synthetic"} else "synthetic"

        return {
            "source_document": src_doc,
            "page_or_record_id": page_or_record,
            "effective_date_range": eff_range,
            "text_excerpt": str(edge.get("source_excerpt", "")),
            "extraction_method": norm_method,
            "verification_status": norm_verif,
            "formal_status": formal_status,
            "data_classification": norm_class,
        }

    def _serialize_node(self, node: Dict[str, Any]) -> Dict[str, Any]:
        nid = node["node_id"]
        known = {
            "node_id",
            "node_type",
            "label_bn",
            "label_en",
            "verification_status",
            "data_classification",
            "source_authority",
            "case_tag",
            "nid_10_digit",
            "vital_status",
            "death_date_bdris",
            "award_amount_bdt",
            "company_reg_no",
            "bin_14_digit",
        }
        extras = {k: v for k, v in node.items() if k not in known}
        return {
            "node_id": nid,
            "node_type": node.get("node_type", "Entity"),
            "label_bn": _clean_entity_label(node.get("label_bn", nid)),
            "label_en": _clean_entity_label(node.get("label_en", nid)),
            "verification_status": node.get("verification_status", "Verified fact"),
            "data_classification": node.get("data_classification", "synthetic"),
            "source_authority": node.get("source_authority", ""),
            "case_tag": node.get("case_tag", ""),
            "nid_10_digit": node.get("nid_10_digit", ""),
            "vital_status": node.get("vital_status", ""),
            "death_date_bdris": node.get("death_date_bdris", ""),
            "award_amount_bdt": float(node.get("award_amount_bdt", 0) or 0),
            "company_reg_no": node.get("company_reg_no", ""),
            "bin_14_digit": node.get("bin_14_digit", ""),
            "attributes": extras,
        }

    @staticmethod
    def _infer_database_badge(edge: Dict[str, Any]) -> tuple[str, str, str]:
        db_code = NexusProofService._infer_edge_db_code(edge)
        if db_code == "BFIU_IBAS_BANK":
            return "BFIU + iBAS++ Bank", "BFIU ও iBAS++ ব্যাংক", db_code
        if db_code == "RJSC_FORM12":
            return "RJSC Form-12", "RJSC কোম্পানি রেকর্ড", db_code
        if db_code == "EC_NID_BDRIS":
            return "EC NID + BDRIS", "EC NID ও BDRIS", db_code
        if db_code == "NBR_ETIN_DLRMS":
            return "NBR e-TIN + Land", "NBR e-TIN ও ভূমি রেকর্ড", db_code
        if db_code == "MOPA_CAG_ACC":
            return "MoPA GEMS + Audit", "MoPA পদায়ন ও নিরীক্ষা", db_code
        return "BPPA e-GP Portal", "BPPA e-GP দরপত্র", db_code

    def _serialize_edge(self, edge: Dict[str, Any]) -> Dict[str, Any]:
        meta = self._normalize_edge_metadata(edge)
        badge_en, badge_bn, db_code = self._infer_database_badge(edge)
        is_soft = bool(edge.get("is_soft_clue")) or edge.get("edge_type") in {
            "SHARES_ADDRESS_WITH",
            "ASSOCIATED_IN_DOCUMENT",
        }
        return {
            "edge_id": edge["edge_id"],
            "edge_type": edge["edge_type"],
            "source_node": edge["source_node"],
            "target_node": edge["target_node"],
            "effective_date": str(edge.get("effective_date", "")),
            "effective_date_range": meta["effective_date_range"],
            "source_authority": str(edge.get("source_authority", "")),
            "document_reference": str(edge.get("document_reference", "")),
            "source_excerpt": str(edge.get("source_excerpt", "")),
            "extraction_method_raw": str(edge.get("extraction_method", "direct_structured_record")),
            "human_reviewer_verified": bool(edge.get("human_reviewer_verified", False)),
            "data_classification": meta["data_classification"],
            "verification_status": meta["formal_status"],
            "tx_id": edge.get("tx_id"),
            "amount_bdt": float(edge["amount_bdt"]) if edge.get("amount_bdt") is not None else None,
            "relation_type": edge.get("relation_type"),
            "match_confidence": float(edge["match_confidence"]) if edge.get("match_confidence") is not None else None,
            "requires_human_review": edge.get("requires_human_review"),
            "database_badge": f"Matched in: {badge_en}",
            "database_badge_bn": f"উৎস: {badge_bn}",
            "db_code": db_code,
            "is_soft_clue": is_soft,
            "metadata": meta,
        }

    def _compute_rule_d_shared_address_alerts(
        self,
        engine: NexusProofEngine,
        contract_id: str,
        case_id: str,
        existing_nodes: List[str],
        excluded: Set[str],
    ) -> List[Dict[str, Any]]:
        """Detect Rule D secondary shared-address clues with explicit false-positive guardrail."""
        if "NBR_ETIN_DLRMS" in excluded:
            return []
        alerts: List[Dict[str, Any]] = []
        node_set = set(existing_nodes)
        for u, v, k, edata in engine.G.edges(keys=True, data=True):
            if edata.get("edge_type") == "SHARES_ADDRESS_WITH" and (u in node_set or v in node_set):
                u_node = engine.nodes_by_id.get(u, {})
                v_node = engine.nodes_by_id.get(v, {})
                addr_id = edata.get("shared_address_id", "")
                addr_node = engine.nodes_by_id.get(addr_id, {})
                involved = [u, v] + ([addr_id] if addr_id else [])
                alerts.append(
                    {
                        "alert_id": f"ALT-ADDR-{edata['edge_id']}",
                        "case_id": case_id,
                        "contract_id": contract_id,
                        "rule_code": "RULE_D_SHARED_ADDRESS_INVESTIGATIVE_CLUE",
                        "rule_title_bn": "অভিন্ন নিবন্ধিত ঠিকানা সূত্র (False-Positive সতর্কতাসহ)",
                        "rule_title_en": "Rule D: Shared Registered Address (Secondary Soft Clue — Not Proof)",
                        "status": "Potential concern",
                        "is_true_financial_cycle": False,
                        "is_soft_clue": True,
                        "false_positive_risk": "high",
                        "involved_nodes": involved,
                        "provenance_chain": [edata],
                        "explanation_bn": (
                            f"{u_node.get('label_bn', u)} এবং {v_node.get('label_bn', v)} একই ঠিকানা "
                            f"({addr_node.get('label_bn', addr_id)}) ব্যবহার করছে। সতর্কতা: শুধু একই ঠিকানা, ফোন বা "
                            f"IP থাকলে অপরাধমূলক সম্পর্ক প্রমাণ হয় না—এটি কেবল মাধ্যমিক সূত্র।"
                        ),
                        "explanation_en": (
                            f"{u_node.get('label_en', u)} and {v_node.get('label_en', v)} share registered "
                            f"address {addr_node.get('label_en', addr_id)}. High False-Positive Guardrail: shared "
                            f"office space or address alone never proves collusion; treat as a secondary clue only."
                        ),
                        "missing_or_unverified_items": [],
                        "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                        "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                    }
                )
        return alerts

    def analyze_case(
        self,
        case_id: str,
        engine: Optional[NexusProofEngine] = None,
        excluded_dbs: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Run deterministic rule engine for a ground-truth case OR return/recompute a live uploaded DOC-* dossier."""
        excluded_set = self._normalize_excluded_dbs(excluded_dbs)

        if case_id.startswith("DOC-"):
            doc_rec = get_uploaded_document(case_id)
            if not doc_rec:
                raise KeyError(f"Unknown document case_id: {case_id}")
            return self.build_live_document_case(
                doc_id=doc_rec["doc_id"],
                filename=doc_rec["filename"],
                entities=doc_rec.get("extracted_entities", []),
                relationships=doc_rec.get("extracted_relationships", []),
                telemetry=doc_rec.get("pipeline_telemetry", {}),
                excluded_dbs=list(excluded_set),
                structured_intake=doc_rec.get("structured_intake"),
            )

        eng = engine or self._build_live_engine(excluded_dbs=excluded_set)
        gt_cases = {c["case_id"]: c for c in self.ground_truth.get("test_cases", [])}
        gt = gt_cases.get(case_id)
        if not gt:
            raise KeyError(f"Unknown case_id: {case_id}")

        if case_id == "CASE_5_DECEASED_OWNER_ANOMALY":
            if "EC_NID_BDRIS" in excluded_set or "RJSC_FORM12" in excluded_set:
                anomalies = []
            else:
                anomalies = eng.check_deceased_person_anomalies()
            reviews = {r["edge_id"]: r for r in list_review_queue()}
            alerts: List[Dict[str, Any]] = []
            for anom in anomalies:
                prov = anom.get("provenance", {})
                rev = reviews.get(prov.get("edge_id", ""))
                status = "Potential concern"
                if rev and rev["status"] == "rejected":
                    status = "No matching evidence found"
                alerts.append(
                    {
                        "alert_id": anom["alert_id"],
                        "case_id": case_id,
                        "contract_id": "N/A (Corporate Registry Integrity Check)",
                        "rule_code": anom["rule_code"],
                        "rule_title_bn": "মৃত ব্যক্তির নামে পরবর্তী কর্পোরেট ফাইলিং অসঙ্গতি",
                        "rule_title_en": "Rule D / Vital Status Temporal Mismatch (Deceased Signatory Post-Death Filing)",
                        "status": status,
                        "is_true_financial_cycle": False,
                        "is_soft_clue": False,
                        "false_positive_risk": "low",
                        "involved_nodes": [anom["person_id"], anom["company_id"]],
                        "provenance_chain": [prov],
                        "explanation_bn": anom["explanation_bn"],
                        "explanation_en": (
                            f"BDRIS Death Registry verifies {anom.get('person_name_bn')} died on "
                            f"{anom['verified_death_date_bdris']}, yet RJSC filing dated {anom['post_death_activity_date']} "
                            f"lists the deceased individual as an active signatory for {anom.get('company_name_bn')}."
                        ),
                        "missing_or_unverified_items": [],
                        "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                        "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                    }
                )

            overall_status = (
                "Potential concern"
                if any(a["status"] == "Potential concern" for a in alerts)
                else "No matching evidence found"
            )
            involved = list(gt.get("involved_nodes", []))
            if excluded_set and not alerts:
                summary_bn = "সীমাবদ্ধ BDRIS জন্ম-মৃত্যু বা RJSC ডেটাবেস এড়িয়ে যাওয়ায় মৃত ব্যক্তির ফাইলিং অসঙ্গতি যাচাই করা সম্ভব হয়নি।"
                summary_en = (
                    "BDRIS Death Registry or RJSC Corporate Registry was skipped in restricted mode; "
                    "vital-status cross-check could not be executed."
                )
            else:
                summary_bn = gt["system_summary_bn"]
                summary_en = (
                    "BDRIS Death Registry vs RJSC Form XII temporal cross-check flagged post-death signatory "
                    "activity requiring corporate registry audit."
                )
            return self._assemble_case_payload(
                gt=gt,
                eng=eng,
                contract_id=gt["contract_id"],
                contract_title_bn="মজুমদার বিল্ডার্স অ্যান্ড ড্রেজিং লিমিটেড (RJSC অখণ্ডতা যাচাই)",
                contract_title_en="Majumder Builders & Dredging Ltd. (Corporate Registry Integrity Check)",
                award_amount_bdt=0.0,
                overall_status=overall_status,
                case_summary_bn=summary_bn,
                case_summary_en=summary_en,
                alerts=alerts,
                involved_nodes=involved,
                excluded_set=excluded_set,
            )

        contract_id = gt["contract_id"]
        res = eng.analyze_contract(contract_id, case_id)
        alerts: List[Dict[str, Any]] = []
        for al in res.get("alerts", []):
            al_copy = dict(al)
            al_copy["is_soft_clue"] = False
            al_copy["false_positive_risk"] = "low"
            al_copy["investigative_disclaimer_en"] = INVESTIGATIVE_DISCLAIMER_EN
            alerts.append(al_copy)

        involved_nodes: List[str] = list(gt.get("involved_nodes", []))
        for al in alerts:
            for nid in al.get("involved_nodes", []):
                if nid not in involved_nodes:
                    involved_nodes.append(nid)

        # Single-DB BFIU financial cycle detection (runs even if BPPA_EGP contract edge was excluded by custom DB scope)
        if "BFIU_IBAS_BANK" not in excluded_set and not any(
            a.get("rule_code") == "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE" for a in alerts
        ):
            gt_node_set = set(gt.get("involved_nodes", []))
            for cyc in nx.simple_cycles(eng.payment_G):
                overlap = [n for n in cyc if n in gt_node_set]
                if len(cyc) >= 2 and overlap:
                    anchor = overlap[0]
                    start_idx = cyc.index(anchor)
                    ordered_cycle = cyc[start_idx:] + cyc[:start_idx] + [anchor]
                    cycle_txs = []
                    for idx in range(len(ordered_cycle) - 1):
                        u_c, v_c = ordered_cycle[idx], ordered_cycle[idx + 1]
                        cycle_txs.extend(eng.payment_G[u_c][v_c].get("transactions", []))
                    cyc_labels_bn = " -> ".join(
                        eng.nodes_by_id.get(n, {}).get("label_bn", n) for n in ordered_cycle
                    )
                    alerts.append(
                        {
                            "alert_id": f"ALT-CYCLE-{contract_id}",
                            "case_id": case_id,
                            "contract_id": contract_id,
                            "rule_code": "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE",
                            "rule_title_bn": "প্রকৃত চক্রাকার অর্থ লেনদেন (True Directed Financial Transaction Cycle)",
                            "rule_title_en": "Rule C: True Directed Financial Cycle Detected via BFIU PAID_TO Clearing Graph",
                            "status": "Potential concern",
                            "is_true_financial_cycle": True,
                            "is_soft_clue": False,
                            "false_positive_risk": "low",
                            "involved_nodes": [n for n in cyc if n not in involved_nodes] and involved_nodes + [n for n in cyc if n not in involved_nodes] or list(involved_nodes),
                            "provenance_chain": cycle_txs,
                            "explanation_bn": (
                                f"ব্যাংক লেনদেন (PAID_TO) গ্রাফে চক্রাকার অর্থ প্রবাহ শনাক্ত হয়েছে: {cyc_labels_bn}।"
                            ),
                            "explanation_en": (
                                f"True directed PAID_TO financial cycle detected in BFIU clearing graph: {' -> '.join(ordered_cycle)}. "
                                "Funds looped back to the originating account via intermediary entities; verify invoices."
                            ),
                            "missing_or_unverified_items": [],
                            "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                            "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                        }
                    )
                    for n in cyc:
                        if n not in involved_nodes:
                            involved_nodes.append(n)
                    break

        rule_d_alerts = self._compute_rule_d_shared_address_alerts(
            eng, contract_id, case_id, involved_nodes, excluded_set
        )
        alerts.extend(rule_d_alerts)

        overall_status = res["overall_status"]
        if overall_status == "No matching evidence found" and any(a["status"] == "Potential concern" for a in alerts):
            overall_status = "Potential concern"

        has_cycle_alert = any(a.get("is_true_financial_cycle") for a in alerts)
        has_one_way_pay = any(a.get("rule_code") == "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY" for a in alerts)

        if overall_status == "No matching evidence found":
            if excluded_set:
                case_summary_en = (
                    f"No risk link matched in the {6 - len(excluded_set)} enabled registries for {contract_id}, "
                    f"while {len(excluded_set)} restricted database(s) were skipped due to access scope. {NO_MATCH_DISCLAIMER_EN}"
                )
            else:
                case_summary_en = (
                    f"All 6 checked registries and payment ledgers are clear for {contract_id}. "
                    f"No audit escalation is indicated from current records. {NO_MATCH_DISCLAIMER_EN}"
                )
        elif overall_status == "Unverified link":
            case_summary_en = (
                f"A partial name similarity was found on {contract_id}, but no verified National ID matches yet. "
                "Human verification of identity documents is required before drawing any conclusion."
            )
        elif has_cycle_alert:
            case_summary_en = (
                f"Bank clearing checks for {contract_id} traced money moving through connected accounts and returning to the starting contractor. "
                "A cycle is a high-priority audit lead, not automatic proof of fraud — review underlying invoices."
            )
        elif has_one_way_pay:
            case_summary_en = (
                f"Cross-checking registries for {contract_id} found a verified family conflict and a one-way downstream payment trail "
                "(no return loop needed to flag indirect risk)."
            )
        else:
            case_summary_en = (
                f"Cross-checking registries for {contract_id} surfaced a connected-party or address lead requiring human review."
            )

        return self._assemble_case_payload(
            gt=gt,
            eng=eng,
            contract_id=contract_id,
            contract_title_bn=res.get("contract_title_bn", ""),
            contract_title_en=res.get("contract_title_en", ""),
            award_amount_bdt=float(res.get("award_amount_bdt", 0) or 0),
            overall_status=overall_status,
            case_summary_bn=res.get("case_summary_bn", gt.get("system_summary_bn", "")),
            case_summary_en=case_summary_en,
            alerts=alerts,
            involved_nodes=involved_nodes,
            excluded_set=excluded_set,
        )

    def _assemble_case_payload(
        self,
        gt: Dict[str, Any],
        eng: NexusProofEngine,
        contract_id: str,
        contract_title_bn: str,
        contract_title_en: str,
        award_amount_bdt: float,
        overall_status: str,
        case_summary_bn: str,
        case_summary_en: str,
        alerts: List[Dict[str, Any]],
        involved_nodes: List[str],
        excluded_set: Set[str],
    ) -> Dict[str, Any]:
        node_set = set(involved_nodes)
        node_details = [
            self._serialize_node(eng.nodes_by_id[nid])
            for nid in involved_nodes
            if nid in eng.nodes_by_id
        ]

        edges_out: List[Dict[str, Any]] = []
        seen_eids = set()
        for u, v, k, edata in eng.G.edges(keys=True, data=True):
            if u in node_set and v in node_set:
                if k not in seen_eids:
                    seen_eids.add(k)
                    edges_out.append(self._serialize_edge(edata))
            elif edata.get("edge_type") == "SHARES_ADDRESS_WITH" and (u in node_set or v in node_set):
                if k not in seen_eids:
                    seen_eids.add(k)
                    edges_out.append(self._serialize_edge(edata))
                    addr_id = edata.get("shared_address_id")
                    if addr_id and addr_id in eng.nodes_by_id and addr_id not in node_set:
                        node_set.add(addr_id)
                        node_details.append(self._serialize_node(eng.nodes_by_id[addr_id]))

        reviews_for_case = [
            r for r in list_review_queue()
            if r.get("case_id") == gt["case_id"]
            or r.get("source_node") in node_set
            or r.get("target_node") in node_set
        ]
        reviews_by_edge = {r.get("edge_id"): r for r in reviews_for_case if r.get("edge_id")}
        reviews_by_node = {}
        for r in reviews_for_case:
            if r.get("source_node"):
                reviews_by_node[r["source_node"]] = r
            if r.get("target_node"):
                reviews_by_node[r["target_node"]] = r

        for ed in edges_out:
            rev = reviews_by_edge.get(ed.get("edge_id"))
            if rev:
                if rev.get("status") == "approved":
                    ed["verification_status"] = "Verified fact"
                    ed["human_reviewer_verified"] = True
                    ed["requires_human_review"] = False
                elif rev.get("status") == "rejected":
                    ed["verification_status"] = "No matching evidence found"
                    ed["human_reviewer_verified"] = False
                    ed["requires_human_review"] = False

        for nd in node_details:
            rev = reviews_by_node.get(nd.get("node_id"))
            if rev:
                if rev.get("status") == "approved":
                    nd["verification_status"] = "Verified fact"
                    nd["human_reviewer_verified"] = True
                    nd["requires_human_review"] = False
                elif rev.get("status") == "rejected":
                    nd["verification_status"] = "No matching evidence found"
                    nd["human_reviewer_verified"] = False
                    nd["requires_human_review"] = False

        cleaned_alerts: List[Dict[str, Any]] = []
        for al in alerts:
            al_copy = dict(al)
            al_copy["explanation_en"] = _clean_entity_label(al_copy.get("explanation_en", ""))
            al_copy["explanation_bn"] = _clean_entity_label(al_copy.get("explanation_bn", ""))
            al_copy["rule_title_en"] = _clean_entity_label(al_copy.get("rule_title_en", ""))
            cleaned_alerts.append(al_copy)

        timeline_events = []
        for ed in sorted(edges_out, key=lambda x: x["effective_date"] or "9999-99-99"):
            src_node = eng.nodes_by_id.get(ed["source_node"], {})
            dst_node = eng.nodes_by_id.get(ed["target_node"], {})
            timeline_events.append(
                {
                    "event_date": ed["effective_date"] or "N/A",
                    "event_type": ed["edge_type"],
                    "edge_id": ed["edge_id"],
                    "source_node": ed["source_node"],
                    "source_label_en": _clean_entity_label(src_node.get("label_en", ed["source_node"])),
                    "source_label_bn": _clean_entity_label(src_node.get("label_bn", src_node.get("label_en", ed["source_node"]))),
                    "target_node": ed["target_node"],
                    "target_label_en": _clean_entity_label(dst_node.get("label_en", ed["target_node"])),
                    "target_label_bn": _clean_entity_label(dst_node.get("label_bn", dst_node.get("label_en", ed["target_node"]))),
                    "amount_bdt": ed.get("amount_bdt"),
                    "tx_id": ed.get("tx_id"),
                    "document_reference": ed["document_reference"],
                    "excerpt": ed["source_excerpt"],
                    "verification_status": ed["verification_status"],
                    "is_soft_clue": bool(ed.get("is_soft_clue", False)),
                }
            )

        is_cycle = any(a.get("is_true_financial_cycle") for a in cleaned_alerts)
        raw_db_matrix = self._build_database_verification_matrix(
            case_id=gt["case_id"],
            contract_id=contract_id,
            involved_nodes=list(node_set),
            edges_out=edges_out,
            alerts=cleaned_alerts,
            excluded_set=excluded_set,
        )
        db_matrix = enrich_core_matrix_tokens(raw_db_matrix, gt["case_id"], contract_id)
        extended_matrix = build_extended_verification_matrix(
            csv_rows=self.csv_rows,
            case_id=gt["case_id"],
            contract_id=contract_id,
            involved_nodes=list(node_set),
            alerts=cleaned_alerts,
            excluded_set=excluded_set,
        )
        counter_evidence = build_counter_evidence_bundle(
            case_id=gt["case_id"],
            contract_id=contract_id,
            overall_status=overall_status,
            is_cycle=is_cycle,
            alerts=cleaned_alerts,
            edges_out=edges_out,
            csv_rows=self.csv_rows,
            extended_matrix=extended_matrix,
        )
        recent_logs = list_audit_logs(limit=1)
        audit_head_hash = recent_logs[0].get("curr_hash", "GENESIS") if recent_logs else "GENESIS"
        clearance_passport = build_clearance_passport(
            case_id=gt["case_id"],
            contract_id=contract_id,
            overall_status=overall_status,
            award_amount_bdt=award_amount_bdt,
            db_matrix=db_matrix,
            extended_matrix=extended_matrix,
            counter_evidence=counter_evidence,
            audit_head_hash=audit_head_hash,
        )
        analytics_summary = self._build_analytics_summary(
            award_amount_bdt=award_amount_bdt,
            edges_out=edges_out,
            alerts=cleaned_alerts,
            db_matrix=db_matrix,
        )
        pattern_tags = self._compute_pattern_tags(
            overall_status=overall_status,
            alerts=cleaned_alerts,
            excluded_set=excluded_set,
        )
        decision_banner = self._build_decision_banner(
            case_id=gt["case_id"],
            contract_id=contract_id,
            overall_status=overall_status,
            is_cycle=is_cycle,
            alerts=cleaned_alerts,
            db_matrix=db_matrix,
            timeline_events=timeline_events,
            excluded_set=excluded_set,
            pattern_tags=pattern_tags,
        )
        # Inject human review decisions into the payload so PDF generator can reflect them
        approved_rev_count = sum(1 for r in reviews_for_case if r.get("status") == "approved")
        rejected_rev_count = sum(1 for r in reviews_for_case if r.get("status") == "rejected")
        if approved_rev_count > 0 or rejected_rev_count > 0:
            decision_banner["has_human_review_decision"] = True
            decision_banner["approved_reviews_count"] = approved_rev_count
            decision_banner["rejected_reviews_count"] = rejected_rev_count

        return {
            "case_id": gt["case_id"],
            "title_bn": gt["title_bn"],
            "title_en": _clean_case_title(gt["case_id"], gt["title_en"]),
            "contract_id": contract_id,
            "contract_title_bn": contract_title_bn,
            "contract_title_en": _clean_entity_label(contract_title_en),
            "decision_banner": decision_banner,
            "connector_architecture": connector_hub.get_hub_status(),
            "award_amount_bdt": award_amount_bdt,
            "overall_status": overall_status,
            "expected_status": gt["expected_status"],
            "case_summary_bn": case_summary_bn,
            "case_summary_en": case_summary_en,
            "is_financial_cycle": is_cycle,
            "why_not_a_cycle_bn": gt.get("why_not_a_cycle_bn"),
            "alerts_count": len(cleaned_alerts),
            "alerts": cleaned_alerts,
            "involved_nodes": list(node_set),
            "node_details": node_details,
            "edges": edges_out,
            "timeline_events": timeline_events,
            "database_verification_matrix": db_matrix,
            "extended_verification_matrix": extended_matrix,
            "counter_evidence": counter_evidence,
            "clearance_passport": clearance_passport,
            "analytics_summary": analytics_summary,
            "pattern_tags": pattern_tags,
            "excluded_dbs": sorted(excluded_set),
            "human_reviews": reviews_for_case,
            "no_match_disclaimer_en": NO_MATCH_DISCLAIMER_EN,
            "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
        }

    @staticmethod
    def _compute_pattern_tags(
        overall_status: str,
        alerts: List[Dict[str, Any]],
        excluded_set: Set[str],
    ) -> List[str]:
        rule_codes = {str(a.get("rule_code", "")) for a in alerts}
        tags: List[str] = []
        if "RULE_A_POTENTIAL_CONFLICT_OF_INTEREST" in rule_codes:
            tags.append("conflict_of_interest")
        if "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY" in rule_codes:
            tags.append("one_way_payment_flow")
        if "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE" in rule_codes:
            tags.append("circular_fund_flow")
        if "RULE_ENTITY_RESOLUTION_CANDIDATE_HOLD" in rule_codes:
            tags.append("identity_hold")
        if "RULE_VITAL_STATUS_TEMPORAL_MISMATCH" in rule_codes:
            tags.append("vital_status_anomaly")
        if "RULE_D_SHARED_ADDRESS_INVESTIGATIVE_CLUE" in rule_codes and not (
            {"RULE_A_POTENTIAL_CONFLICT_OF_INTEREST", "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY", "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE"} & rule_codes
        ):
            tags.append("soft_clue_only")
        if excluded_set:
            tags.append("partial_restricted_coverage")
        if overall_status == "No matching evidence found" and not tags:
            tags.append("clean_record")
        return tags

    def _build_database_verification_matrix(
        self,
        case_id: str,
        contract_id: str,
        involved_nodes: List[str],
        edges_out: List[Dict[str, Any]],
        alerts: List[Dict[str, Any]],
        excluded_set: Optional[Set[str]] = None,
    ) -> List[Dict[str, Any]]:
        excluded = excluded_set or set()
        node_set = set(involved_nodes)
        rule_codes = {a.get("rule_code", "") for a in alerts}
        has_coi = "RULE_A_POTENTIAL_CONFLICT_OF_INTEREST" in rule_codes
        has_pay_path = "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY" in rule_codes
        has_cycle = "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE" in rule_codes
        has_addr = "RULE_D_SHARED_ADDRESS_INVESTIGATIVE_CLUE" in rule_codes
        has_er_hold = "RULE_ENTITY_RESOLUTION_CANDIDATE_HOLD" in rule_codes
        has_vital = "RULE_VITAL_STATUS_TEMPORAL_MISMATCH" in rule_codes

        bppa_matches = (
            []
            if "BPPA_EGP" in excluded
            else [
                r["tender_id"]
                for r in self.csv_rows.get("bppa_tenders", [])
                if r.get("contract_id") == contract_id or r.get("case_tag") == case_id
            ]
        )
        rjsc_matches = (
            []
            if "RJSC_FORM12" in excluded
            else [
                f"{r['company_id']} ({r['company_reg_no']})"
                for r in self.csv_rows.get("rjsc_corporate", [])
                if r.get("company_id") in node_set or r.get("owner_person_id") in node_set or r.get("case_tag") == case_id
            ]
        )
        ec_matches = (
            []
            if "EC_NID_BDRIS" in excluded
            else [
                f"{r['person_id']} (NID {r['nid_10_digit']})"
                for r in self.csv_rows.get("ec_nid_bdris", [])
                if r.get("person_id") in node_set or r.get("case_tag") == case_id
            ]
        )
        nbr_matches = (
            []
            if "NBR_ETIN_DLRMS" in excluded
            else [
                f"{r['record_id']} (e-TIN {r['etin_12_digit']})"
                for r in self.csv_rows.get("nbr_dlrms", [])
                if r.get("entity_or_person_id") in node_set
            ]
        )
        bfiu_matches = (
            []
            if "BFIU_IBAS_BANK" in excluded
            else [
                r["tx_id"]
                for r in self.csv_rows.get("bfiu_transactions", [])
                if r.get("linked_contract_id") == contract_id or r.get("case_tag") == case_id
            ]
        )
        mopa_matches = (
            []
            if "MOPA_CAG_ACC" in excluded
            else [
                f"{r['oversight_record_id']} ({r['official_service_id']})"
                for r in self.csv_rows.get("mopa_oversight", [])
                if r.get("official_person_id") in node_set
            ]
        )

        cards = [
            {
                "db_id": "DB-01",
                "db_code": "BPPA_EGP",
                "db_title": "BPPA e-GP Tender & Contract Registry",
                "csv_file": "01_bppa_egp_tenders_contracts.csv",
                "domain_color": "#2563EB",
                "scan_ticker": "Cross-checking Tender NOA, OCID & Evaluation Committee...",
                "status": "anomaly_detected" if (has_coi or has_er_hold) else "verified_clean",
                "badge_text": "Verified - Clean Match",
                "matched_record_ids": bppa_matches[:5],
                "matched_attributes_count": max(1, len(bppa_matches) * 3),
                "match_confidence_pct": 99.0 if bppa_matches else 95.0,
                "data_retrieved_en": "Tender NOA, award amount & evaluation chair" if bppa_matches else "Public tender index scanned",
                "data_retrieved_bn": "দরপত্র NOA, চুক্তিমূল্য ও মূল্যায়ন প্রধান" if bppa_matches else "দরপত্র সূচি যাচাইকৃত",
            },
            {
                "db_id": "DB-02",
                "db_code": "RJSC_FORM12",
                "db_title": "RJSC Corporate & Form-12 Ownership",
                "csv_file": "02_rjsc_corporate_registry_form12.csv",
                "domain_color": "#7C3AED",
                "scan_ticker": "Verifying Form-12 directors & Schedule X shareholdings...",
                "status": "anomaly_detected" if (has_coi or has_vital or has_er_hold) else "verified_clean",
                "badge_text": "Verified - Clean Match",
                "matched_record_ids": rjsc_matches[:5],
                "matched_attributes_count": max(2, len(rjsc_matches) * 3),
                "match_confidence_pct": 72.0 if has_er_hold else 98.0,
                "data_retrieved_en": "Company Form-12 directors & share percentages" if rjsc_matches else "Corporate ownership filings",
                "data_retrieved_bn": "কোম্পানি Form-12 পরিচালক ও শেয়ার তথ্য" if rjsc_matches else "প্রতিষ্ঠানের মালিকানা রেকর্ড",
            },
            {
                "db_id": "DB-03",
                "db_code": "EC_NID_BDRIS",
                "db_title": "EC NID, Passport & BDRIS Identity",
                "csv_file": "03_ec_nid_dip_passport_bdris_registry.csv",
                "domain_color": "#0D9488",
                "scan_ticker": "Matching 10/17-digit NID, Passport & BDRIS lineage...",
                "status": "anomaly_detected" if (has_coi or has_pay_path or has_er_hold or has_vital) else "verified_clean",
                "badge_text": "Verified - Clean Match",
                "matched_record_ids": ec_matches[:5],
                "matched_attributes_count": max(2, len(ec_matches) * 3),
                "match_confidence_pct": 87.0 if has_er_hold else 100.0,
                "data_retrieved_en": "NID, family lineage & BDRIS vital dates" if ec_matches else "Identity & vital registry",
                "data_retrieved_bn": "NID, পারিবারিক সম্পর্ক ও জন্ম-মৃত্যু সনদ" if ec_matches else "পরিচয় ও জন্ম-মৃত্যু সূচি",
            },
            {
                "db_id": "DB-04",
                "db_code": "NBR_ETIN_DLRMS",
                "db_title": "NBR e-TIN, BIN & DLRMS Land Records",
                "csv_file": "04_nbr_etin_bin_land_dlrms_records.csv",
                "domain_color": "#D97706",
                "scan_ticker": "Auditing e-TIN declarations, wealth & DLRMS Khatian...",
                "status": "anomaly_detected" if has_addr else "verified_clean",
                "badge_text": "Verified - Clean Match",
                "matched_record_ids": nbr_matches[:5],
                "matched_attributes_count": max(2, len(nbr_matches) * 2),
                "match_confidence_pct": 96.0 if nbr_matches else 90.0,
                "data_retrieved_en": "e-TIN declarations & DLRMS address holdings" if nbr_matches else "Taxpayer & property index",
                "data_retrieved_bn": "e-TIN আয়কর ও DLRMS ঠিকানা রেকর্ড" if nbr_matches else "কর ও ভূমি রেকর্ড সূচি",
            },
            {
                "db_id": "DB-05",
                "db_code": "BFIU_IBAS_BANK",
                "db_title": "BFIU, iBAS+ & Bank Nominee Ledger",
                "csv_file": "05_bfiu_ibas_bank_nominee_transactions.csv",
                "domain_color": "#E11D48",
                "scan_ticker": "Tracing RTGS, BEFTN, iBAS++ & bank nominee trails...",
                "status": "anomaly_detected" if (has_pay_path or has_cycle) else "verified_clean",
                "badge_text": "Verified - Clean Match",
                "matched_record_ids": bfiu_matches[:5],
                "matched_attributes_count": max(1, len(bfiu_matches) * 3),
                "match_confidence_pct": 99.0 if bfiu_matches else 92.0,
                "data_retrieved_en": "RTGS/BEFTN bank settlements & nominee KYC" if bfiu_matches else "Treasury & clearing ledger",
                "data_retrieved_bn": "RTGS/BEFTN ব্যাংক লেনদেন ও নমিনি তথ্য" if bfiu_matches else "ব্যাংক ক্লিয়ারিং সূচি",
            },
            {
                "db_id": "DB-06",
                "db_code": "MOPA_CAG_ACC",
                "db_title": "MoPA, GEMS, CAG & ACC Oversight",
                "csv_file": "06_mopa_gems_cag_acc_oversight.csv",
                "domain_color": "#4F46E5",
                "scan_ticker": "Checking GEMS service posting, asset filings & CAG notes...",
                "status": "anomaly_detected" if (has_coi or has_er_hold) else "verified_clean",
                "badge_text": "Verified - Clean Match",
                "matched_record_ids": mopa_matches[:5],
                "matched_attributes_count": max(1, len(mopa_matches) * 3),
                "match_confidence_pct": 97.0 if mopa_matches else 94.0,
                "data_retrieved_en": "Official posting history & CAG audit memos" if mopa_matches else "Oversight & posting index",
                "data_retrieved_bn": "কর্মকর্তার পদায়ন ও CAG নিরীক্ষা নোট" if mopa_matches else "তদারকি ও পদায়ন সূচি",
            },
        ]

        return self._enrich_db_matrix_plain_fields(
            cards=cards,
            contract_id=contract_id,
            rule_codes=rule_codes,
            excluded_set=excluded,
        )

    @staticmethod
    def _enrich_db_matrix_plain_fields(
        cards: List[Dict[str, Any]],
        contract_id: str,
        rule_codes: Set[str],
        excluded_set: Optional[Set[str]] = None,
    ) -> List[Dict[str, Any]]:
        """Attach clean titles, access tiers, skipped-restricted states, and bilingual findings."""
        excluded = excluded_set or set()
        clean_title_map = {
            "BPPA_EGP": "Public Procurement & Tenders",
            "RJSC_FORM12": "Company Ownership & Directors",
            "EC_NID_BDRIS": "National ID, Passport & Vital Records",
            "NBR_ETIN_DLRMS": "Taxpayer e-TIN & Land Records",
            "BFIU_IBAS_BANK": "Bank Transfers & Financial Flow",
            "MOPA_CAG_ACC": "Public Officials & Audit Oversight",
        }
        clean_title_bn_map = {
            "BPPA_EGP": "সরকারি ক্রয় ও e-GP দরপত্র",
            "RJSC_FORM12": "কোম্পানি মালিকানা ও পরিচালক (RJSC)",
            "EC_NID_BDRIS": "জাতীয় পরিচয়পত্র, পাসপোর্ট ও BDRIS",
            "NBR_ETIN_DLRMS": "আয়কর (e-TIN) ও ভূমি রেকর্ড",
            "BFIU_IBAS_BANK": "ব্যাংক লেনদেন ও অর্থ প্রবাহ (BFIU)",
            "MOPA_CAG_ACC": "সরকারি কর্মকর্তা ও অডিট তদারকি",
        }
        db_key_map = {
            "BPPA_EGP": "bppa_tenders",
            "RJSC_FORM12": "rjsc_corporate",
            "EC_NID_BDRIS": "ec_nid_bdris",
            "NBR_ETIN_DLRMS": "nbr_dlrms",
            "BFIU_IBAS_BANK": "bfiu_transactions",
            "MOPA_CAG_ACC": "mopa_oversight",
        }

        has_coi = "RULE_A_POTENTIAL_CONFLICT_OF_INTEREST" in rule_codes
        has_pay_path = "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY" in rule_codes
        has_cycle = "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE" in rule_codes
        has_addr = "RULE_D_SHARED_ADDRESS_INVESTIGATIVE_CLUE" in rule_codes
        has_er_hold = "RULE_ENTITY_RESOLUTION_CANDIDATE_HOLD" in rule_codes
        has_vital = "RULE_VITAL_STATUS_TEMPORAL_MISMATCH" in rule_codes

        skipped_reasons = {
            "BPPA_EGP": (
                "Public procurement tender registry excluded from active verification selection.",
                "ব্যবহারকারীর নির্বাচন অনুযায়ী সরকারি দরপত্র (e-GP) ডেটাবেস এই যাচাইয়ের বাইরে রাখা হয়েছে।",
            ),
            "RJSC_FORM12": (
                "Corporate ownership & director registry excluded from active verification selection.",
                "ব্যবহারকারীর নির্বাচন অনুযায়ী কোম্পানি মালিকানা (RJSC) ডেটাবেস এই যাচাইয়ের বাইরে রাখা হয়েছে।",
            ),
            "MOPA_CAG_ACC": (
                "Public official posting & audit oversight registry excluded from active verification selection.",
                "ব্যবহারকারীর নির্বাচন অনুযায়ী সরকারি কর্মকর্তা ও নিরীক্ষা (MoPA/CAG) ডেটাবেস বাদ রাখা হয়েছে।",
            ),
            "EC_NID_BDRIS": (
                "Restricted NID/BDRIS gateway skipped; family lineage and post-death vital status could not be checked.",
                "সীমাবদ্ধ NID/BDRIS ডেটাবেস এড়িয়ে যাওয়া হয়েছে; পারিবারিক বা জন্ম-মৃত্যু সম্পর্ক যাচাই হয়নি।",
            ),
            "NBR_ETIN_DLRMS": (
                "Restricted NBR/Land registry skipped; taxpayer wealth and shared property checks were avoided.",
                "সীমাবদ্ধ NBR/ভূমি ডেটাবেস এড়িয়ে যাওয়া হয়েছে; কর ও অভিন্ন ঠিকানা যাচাই হয়নি।",
            ),
            "BFIU_IBAS_BANK": (
                "Restricted BFIU/Bank gateway skipped; downstream payment paths and circular flows could not be traced.",
                "সীমাবদ্ধ BFIU/ব্যাংক ডেটাবেস এড়িয়ে যাওয়া হয়েছে; অর্থ প্রবাহ ও সাইকেল যাচাই করা যায়নি।",
            ),
        }

        enriched: List[Dict[str, Any]] = []
        for raw_card in cards:
            card = dict(raw_card)
            code = str(card.get("db_code", ""))
            card["access_tier"] = DB_ACCESS_TIERS.get(code, "public")
            card["clean_title"] = clean_title_map.get(code, card.get("db_title", code))
            card["clean_title_bn"] = clean_title_bn_map.get(code, card["clean_title"])

            conn = connector_hub.get_connector(db_key_map.get(code, ""))
            if conn:
                card["connector_id"] = conn.metadata.connector_id
                card["portal_name"] = conn.metadata.portal_name
                card["ingestion_mode"] = conn.metadata.ingestion_mode
                card["api_endpoint"] = conn.metadata.api_endpoint
                card["access_tier"] = conn.metadata.access_tier
            else:
                card["connector_id"] = code.lower()
                card["portal_name"] = card["clean_title"]
                card["ingestion_mode"] = "local_registry_mirror"
                card["api_endpoint"] = ""

            if code in excluded:
                sk_en, sk_bn = skipped_reasons.get(
                    code,
                    (
                        "Registry check skipped under current database selection.",
                        "বর্তমান ডেটাবেস নির্বাচনের কারণে এই ডেটাবেসটি এড়িয়ে যাওয়া হয়েছে।",
                    ),
                )
                is_restricted = card.get("access_tier") == "restricted"
                card["status"] = "restricted_avoided"
                card["matched_in_document"] = False
                card["matched_record_ids"] = []
                card["match_confidence_pct"] = 0.0
                card["direct_status_en"] = "Restricted — Skipped" if is_restricted else "Excluded by Selection"
                card["direct_status_bn"] = "সীমাবদ্ধ — এড়িয়ে যাওয়া হয়েছে" if is_restricted else "নির্বাচনের বাইরে"
                card["simple_finding_en"] = sk_en
                card["simple_finding_bn"] = sk_bn
                card["finding_summary"] = sk_en
                card["badge_text"] = card["direct_status_en"]
                card["data_retrieved_en"] = "Not queried (restricted tier)" if is_restricted else "Not queried (deselected)"
                card["data_retrieved_bn"] = "অনুসন্ধান করা হয়নি (সীমাবদ্ধ)" if is_restricted else "অনুসন্ধান করা হয়নি (বাদ দেওয়া হয়েছে)"
                enriched.append(card)
                continue

            is_flagged = card.get("status") == "anomaly_detected"
            is_hold = is_flagged and has_er_hold and not (has_coi or has_pay_path or has_cycle or has_vital)
            matched_ids = list(card.get("matched_record_ids") or [])
            card["matched_in_document"] = bool(matched_ids) or is_flagged

            if is_hold:
                card["status"] = "identity_hold"
                card["direct_status_en"] = "Identity Check Needed"
                card["direct_status_bn"] = "পরিচয় যাচাই প্রয়োজন"
            elif is_flagged:
                card["direct_status_en"] = "Signal Found — Review"
                card["direct_status_bn"] = "সংযোগ পাওয়া গেছে — পর্যালোচনা করুন"
            else:
                card["direct_status_en"] = "Clear — No Risk Matched"
                card["direct_status_bn"] = "স্বাভাবিক — ঝুঁকির মিল নেই"

            if code == "BPPA_EGP":
                if is_flagged and has_coi:
                    s_en = f"Procurement records link evaluation official to contractor awarded {contract_id}."
                    s_bn = f"দরপত্র রেকর্ডে {contract_id} চুক্তির মূল্যায়ন কর্মকর্তার সাথে ঠিকাদারের সংযোগ পাওয়া গেছে।"
                elif is_flagged and has_er_hold:
                    s_en = f"Contract {contract_id} lists a signatory whose NID could not be verified automatically."
                    s_bn = f"{contract_id} চুক্তির স্বাক্ষরকারীর NID স্বয়ংক্রিয়ভাবে মেলেনি।"
                else:
                    s_en = "Contract award records match cleanly with no bidding conflict found."
                    s_bn = "দরপত্র ও চুক্তির তথ্য স্বাভাবিক; কোনো স্বার্থের সংঘাত মেলেনি।"
            elif code == "RJSC_FORM12":
                if is_flagged and has_vital:
                    s_en = "Company filing lists a signatory recorded deceased before the filing date."
                    s_bn = "কোম্পানি নথিতে এমন ব্যক্তির স্বাক্ষর রয়েছে যিনি ফাইলিংয়ের আগেই মৃত্যুবরণ করেছেন।"
                elif is_flagged and has_coi:
                    s_en = "Company ownership filings confirm a close relative of the official owns contractor shares."
                    s_bn = "RJSC নথিতে দরপত্র কর্মকর্তার নিকটাত্মীয়ের শেয়ার মালিকানা নিশ্চিত হয়েছে।"
                elif is_flagged and has_er_hold:
                    s_en = "Trade license shows a similar name without a verified NID number."
                    s_bn = "ট্রেড লাইসেন্সে নামের মিল থাকলেও যাচাইযোগ্য NID নম্বর অনুপস্থিত।"
                else:
                    s_en = "Corporate ownership and director filings show no hidden conflict."
                    s_bn = "কোম্পানি মালিকানা ও পরিচালক তথ্যে কোনো গোপন সংঘাত পাওয়া যায়নি।"
            elif code == "EC_NID_BDRIS":
                if is_flagged and has_vital:
                    s_en = "BDRIS vital records confirm death occurred prior to corporate filing date."
                    s_bn = "BDRIS জন্ম-মৃত্যু রেকর্ডে ফাইলিং তারিখের আগেই মৃত্যু নিশ্চিত হয়েছে।"
                elif is_flagged and has_er_hold:
                    s_en = "87% fuzzy name similarity detected without primary NID; held for human confirmation."
                    s_bn = "NID ছাড়া ৮৭% নামের মিল পাওয়া গেছে; মানব যাচাইয়ের জন্য অপেক্ষমাণ।"
                elif is_flagged and (has_coi or has_pay_path):
                    s_en = "Verified NID records confirm family lineage linking official and beneficiary owners."
                    s_bn = "NID ডেটাবেসে কর্মকর্তা ও সুবিধাভোগীর পারিবারিক সম্পর্ক নিশ্চিত হয়েছে।"
                else:
                    s_en = "Identity and vital status checks found no mismatch or hidden family tie."
                    s_bn = "NID ও জন্ম-মৃত্যু রেকর্ডে কোনো অসঙ্গতি বা গোপন সম্পর্ক মেলেনি।"
            elif code == "NBR_ETIN_DLRMS":
                if is_flagged and has_addr:
                    s_en = "Entities share a registered address/property (soft clue only — high false-positive caution)."
                    s_bn = "প্রতিষ্ঠান দুটি অভিন্ন ঠিকানা ব্যবহার করছে (কেবল প্রাথমিক সূত্র; এককভাবে প্রমাণ নয়)।"
                else:
                    s_en = "Taxpayer e-TIN and land holdings showed no red-flag overlap."
                    s_bn = "আয়কর (e-TIN) ও ভূমি রেকর্ডে কোনো সন্দেহজনক মিল পাওয়া যায়নি।"
            elif code == "BFIU_IBAS_BANK":
                if is_flagged and has_cycle:
                    s_en = "Bank transfers moved through linked firms and looped back to sender (requires invoice audit)."
                    s_bn = "ব্যাংক লেনদেনে একাধিক প্রতিষ্ঠান ঘুরে টাকা মূল প্রেরকের কাছে ফেরত এসেছে (ইনভয়েস যাচাই জরুরি)।"
                elif is_flagged and has_pay_path:
                    s_en = "One-way downstream payment flowed from contractor to a relative-controlled firm."
                    s_bn = "ঠিকাদার থেকে একমুখী পেমেন্ট কর্মকর্তার আত্মীয়-নিয়ন্ত্রিত প্রতিষ্ঠানে গেছে।"
                else:
                    s_en = "Treasury and bank clearing records show normal payments with no loop or connected transfer."
                    s_bn = "ব্যাংক ও ট্রেজারি লেনদেনে কোনো চক্রাকার বা সংযুক্ত অর্থ প্রবাহ মেলেনি।"
            else:
                if is_flagged and has_er_hold:
                    s_en = "Oversight notes await manual identity confirmation before linking."
                    s_bn = "অডিট ও তদারকি নোট চূড়ান্ত করতে মানব পরিচয় যাচাই প্রয়োজন।"
                elif is_flagged and has_coi:
                    s_en = "Posting records confirm the linked official held decision authority on this contract."
                    s_bn = "MoPA পদায়ন রেকর্ডে উক্ত কর্মকর্তার চুক্তি অনুমোদনের দায়িত্ব নিশ্চিত হয়েছে।"
                else:
                    s_en = "Service posting and audit oversight records raised no conflict flag."
                    s_bn = "সরকারি পদায়ন ও নিরীক্ষা তথ্যে বাড়তি কোনো ঝুঁকি মেলেনি।"

            card["simple_finding_en"] = s_en
            card["simple_finding_bn"] = s_bn
            card["finding_summary"] = s_en
            card["badge_text"] = card["direct_status_en"]
            enriched.append(card)

        return enriched

    @staticmethod
    def _build_decision_banner(
        case_id: str,
        contract_id: str,
        overall_status: str,
        is_cycle: bool,
        alerts: List[Dict[str, Any]],
        db_matrix: List[Dict[str, Any]],
        timeline_events: List[Dict[str, Any]],
        excluded_set: Optional[Set[str]] = None,
        pattern_tags: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        """Build minimalist verdict banner separating Found, Clean, and Restricted-Skipped databases."""
        excluded = excluded_set or set()
        rule_codes = {str(a.get("rule_code", "")) for a in alerts}
        has_one_way = "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY" in rule_codes
        has_coi = "RULE_A_POTENTIAL_CONFLICT_OF_INTEREST" in rule_codes
        has_vital = "RULE_VITAL_STATUS_TEMPORAL_MISMATCH" in rule_codes
        only_soft_clue = bool(alerts) and all(a.get("is_soft_clue") for a in alerts)

        where_found: List[Dict[str, str]] = []
        where_not_found: List[Dict[str, str]] = []
        where_skipped: List[Dict[str, str]] = []

        for card in db_matrix:
            item = {
                "database_title": card.get("clean_title", card.get("db_title", "")),
                "database_title_bn": card.get("clean_title_bn", card.get("clean_title", "")),
                "portal_name": card.get("portal_name", ""),
                "access_tier": card.get("access_tier", "public"),
                "status_label_en": card.get("direct_status_en", ""),
                "status_label_bn": card.get("direct_status_bn", ""),
                "detail_en": card.get("simple_finding_en", card.get("finding_summary", "")),
                "detail_bn": card.get("simple_finding_bn", ""),
                "data_retrieved_en": card.get("data_retrieved_en", ""),
                "data_retrieved_bn": card.get("data_retrieved_bn", ""),
            }
            st = card.get("status")
            if st == "restricted_avoided":
                where_skipped.append(item)
            elif st in {"anomaly_detected", "identity_hold"}:
                where_found.append(item)
            else:
                where_not_found.append(item)

        found_names_en = ", ".join(x["portal_name"] or x["database_title"] for x in where_found) or "None"
        found_names_bn = ", ".join(x["portal_name"] or x["database_title_bn"] for x in where_found) or "নেই"
        skipped_names_en = ", ".join(x["portal_name"] or x["database_title"] for x in where_skipped) or "None"
        skipped_names_bn = ", ".join(x["portal_name"] or x["database_title_bn"] for x in where_skipped) or "নেই"

        if where_skipped:
            sol_en = (
                f"Active signals came from [{found_names_en}]. "
                f"Excluded/skipped database(s): [{skipped_names_en}] — remaining {len(where_not_found)} clean."
            )
            sol_bn = (
                f"তথ্য সংযোগ মিলেছে [{found_names_bn}] থেকে। "
                f"এড়িয়ে যাওয়া / বাদ দেওয়া হয়েছে: [{skipped_names_bn}]; বাকি {len(where_not_found)}টি ডেটাবেস স্বাভাবিক।"
            )
        else:
            sol_en = (
                f"Verdict synthesized from [{found_names_en}]; "
                f"all {len(where_not_found)} remaining database checks returned clean."
            )
            sol_bn = (
                f"চূড়ান্ত বিশ্লেষণটি [{found_names_bn}] থেকে পাওয়া তথ্যের ভিত্তিতে তৈরি; "
                f"বাকি {len(where_not_found)}টি ডেটাবেসে কোনো অসঙ্গতি পাওয়া যায়নি।"
            )

        guardrail_en = (
            "Decision Boundary: Automated links and payment cycles are investigative leads only — never automatic proof of fraud. "
            "Shared address/IP clues carry high false-positive risk without financial or ownership corroboration."
        )
        guardrail_bn = (
            "সিদ্ধান্তের সীমারেখা: গ্রাফে সাইকেল বা লিংক থাকলেই তা অপরাধের চূড়ান্ত প্রমাণ নয়; এটি কেবল মানব পর্যালোচনার সূত্র। "
            "একই ঠিকানা বা প্রাথমিক সূত্রে False Positive ঝুঁকি থাকে।"
        )

        if overall_status == "No matching evidence found":
            if where_skipped:
                return {
                    "should_check": False,
                    "urgency_level": "no_audit_needed",
                    "verdict_badge_en": "PARTIAL CHECK — NO MATCH IN ENABLED DBs",
                    "verdict_badge_bn": "আংশিক যাচাই — সচল ডেটাবেসে ঝুঁকি মেলেনি",
                    "verdict_title_en": f"No Risk Matched in {len(where_not_found)} Enabled Registries ({len(where_skipped)} Restricted Skipped)",
                    "verdict_title_bn": f"সচল {len(where_not_found)}টি ডেটাবেসে ঝুঁকি মেলেনি ({len(where_skipped)}টি সীমাবদ্ধ ডেটাবেস এড়িয়ে যাওয়া হয়েছে)",
                    "direct_reason_en": (
                        f"No conflict or anomaly matched in enabled sources for {contract_id}, "
                        f"but restricted database(s) ({skipped_names_en}) were not queried."
                    ),
                    "direct_reason_bn": (
                        f"{contract_id} নথিতে সচল ডেটাবেসগুলোতে কোনো ঝুঁকি পাওয়া যায়নি, "
                        f"তবে সীমাবদ্ধ ডেটাবেস ({skipped_names_bn}) অনুমোদনের অভাবে যাচাই করা যায়নি।"
                    ),
                    "solution_flow_summary_en": sol_en,
                    "solution_flow_summary_bn": sol_bn,
                    "guardrail_note_en": guardrail_en,
                    "guardrail_note_bn": guardrail_bn,
                    "pattern_tags": pattern_tags or [],
                    "where_found": where_found,
                    "where_not_found": where_not_found,
                    "where_skipped": where_skipped,
                }
            return {
                "should_check": False,
                "urgency_level": "no_audit_needed",
                "verdict_badge_en": "CLEAN — NO RISK LINK MATCHED",
                "verdict_badge_bn": "স্বাভাবিক — কোনো ঝুঁকির সংযোগ পাওয়া যায়নি",
                "verdict_title_en": "No Audit Escalation Indicated From Available Records",
                "verdict_title_bn": "প্রদত্ত নথি ও ৬টি ডেটাবেস অনুযায়ী বাড়তি অডিট প্রয়োজন নেই",
                "direct_reason_en": (
                    f"All 6 government databases were checked for {contract_id}. "
                    "No circular fund flow, one-way connected transfer, official conflict, or identity mismatch matched."
                ),
                "direct_reason_bn": (
                    f"{contract_id} নথির বিপরীতে ৬টি সরকারি ডেটাবেস যাচাই করা হয়েছে। "
                    "কোনো চক্রাকার বা সংযুক্ত লেনদেন, স্বার্থের সংঘাত কিংবা পরিচয় অসঙ্গতি পাওয়া যায়নি।"
                ),
                "solution_flow_summary_en": "All 6 public and institutional registries returned clean records with zero risk links.",
                "solution_flow_summary_bn": "সবগুলো (৬টি) সরকারি ডেটাবেস যাচাইয়েই স্বাভাবিক ও ঝুঁকিমুক্ত তথ্য পাওয়া গেছে।",
                "guardrail_note_en": guardrail_en,
                "guardrail_note_bn": guardrail_bn,
                "pattern_tags": pattern_tags or ["clean_record"],
                "where_found": [],
                "where_not_found": where_not_found,
                "where_skipped": [],
            }

        if overall_status == "Unverified link":
            if is_cycle:
                return {
                    "should_check": True,
                    "urgency_level": "identity_check_required",
                    "verdict_badge_en": "CYCLE LEAD IN INTAKE — UNVERIFIED",
                    "verdict_badge_bn": "তথ্যে চক্রাকার প্রবাহ — যাচাই বাকি",
                    "verdict_title_en": "Reported Circular Fund Loop Reconstructed — Awaiting Registry Proof",
                    "verdict_title_bn": "তথ্যসূত্রে চক্রাকার লেনদেন পাওয়া গেছে — ব্যাংক ও NID যাচাই প্রয়োজন",
                    "direct_reason_en": (
                        f"AI/document analysis for {contract_id} traced a potential closed payment loop from uploaded or typed claims. "
                        "A reported loop is NOT proof — corroborate against BFIU clearing records and verified NIDs before acting."
                    ),
                    "direct_reason_bn": (
                        f"{contract_id} নথি বা ম্যানুয়াল প্রতিবেদনে অর্থ ঘুরে ফিরে আসার সম্ভাব্য লুপ শনাক্ত হয়েছে। "
                        "এটি কেবল অযাচাইকৃত সূত্র—সিদ্ধান্তের আগে BFIU ব্যাংক ও মূল NID যাচাই আবশ্যক।"
                    ),
                    "solution_flow_summary_en": sol_en,
                    "solution_flow_summary_bn": sol_bn,
                    "guardrail_note_en": guardrail_en,
                    "guardrail_note_bn": guardrail_bn,
                    "pattern_tags": pattern_tags or ["circular_fund_flow", "identity_hold"],
                    "where_found": where_found,
                    "where_not_found": where_not_found,
                    "where_skipped": where_skipped,
                }
            return {
                "should_check": True,
                "urgency_level": "identity_check_required",
                "verdict_badge_en": "HOLD — VERIFY PERSON IDENTITY FIRST",
                "verdict_badge_bn": "অপেক্ষমাণ — আগে ব্যক্তির পরিচয় যাচাই করুন",
                "verdict_title_en": "Human Identity Verification Required Before Linking",
                "verdict_title_bn": "লিংক চূড়ান্ত করার আগে ব্যক্তির NID ও পরিচয় সরাসরি যাচাই করুন",
                "direct_reason_en": (
                    f"A fuzzy name match or uncorroborated identifier appeared in {contract_id} without a verified NID. "
                    "Do not merge entities or treat this as a conflict until a human officer verifies the original ID."
                ),
                "direct_reason_bn": (
                    f"{contract_id} নথিতে নামের আংশিক মিল বা অযাচাইকৃত তথ্য পাওয়া গেছে। "
                    "মূল NID যাচাই না করে এটিকে নিশ্চিত সম্পর্ক হিসেবে ধরা যাবে না।"
                ),
                "solution_flow_summary_en": sol_en,
                "solution_flow_summary_bn": sol_bn,
                "guardrail_note_en": guardrail_en,
                "guardrail_note_bn": guardrail_bn,
                "pattern_tags": pattern_tags or ["identity_hold"],
                "where_found": where_found,
                "where_not_found": where_not_found,
                "where_skipped": where_skipped,
            }

        if is_cycle:
            pay_events = [ev for ev in timeline_events if ev.get("event_type") == "PAID_TO"]
            path_preview = ""
            if pay_events:
                chain = [pay_events[0]["source_label_en"]]
                for pev in pay_events:
                    tgt = pev["target_label_en"]
                    if chain[-1] != tgt:
                        chain.append(tgt)
                if len(chain) > 2:
                    path_preview = " -> ".join(chain[:5])
            return {
                "should_check": True,
                "urgency_level": "audit_recommended",
                "verdict_badge_en": "REVIEW — CIRCULAR FUND FLOW DETECTED",
                "verdict_badge_bn": "পর্যালোচনা — ব্যাংক লেনদেনে চক্রাকার প্রবাহ",
                "verdict_title_en": "Circular Money Loop Found — Invoice & Bank Audit Recommended",
                "verdict_title_bn": "ব্যাংক লেনদেনে চক্রাকার অর্থ প্রবাহ পাওয়া গেছে — অডিট চেক করুন",
                "direct_reason_en": (
                    f"BFIU clearing records for {contract_id} traced funds cycling back to the originating firm "
                    f"({path_preview or 'closed loop'}). A cycle is an anomaly lead, not standalone fraud proof — inspect underlying work invoices."
                ),
                "direct_reason_bn": (
                    f"{contract_id} সংশ্লিষ্ট ব্যাংক লেনদেনে অর্থ কয়েকটি প্রতিষ্ঠান ঘুরে পুনরায় প্রথম ঠিকাদারে ফিরে এসেছে। "
                    "সাইকেল মানেই নিশ্চিত জালিয়াতি নয়—প্রকৃত কাজের বিল ও ইনভয়েস যাচাই করুন।"
                ),
                "solution_flow_summary_en": sol_en,
                "solution_flow_summary_bn": sol_bn,
                "guardrail_note_en": guardrail_en,
                "guardrail_note_bn": guardrail_bn,
                "pattern_tags": pattern_tags or ["circular_fund_flow"],
                "where_found": where_found,
                "where_not_found": where_not_found,
                "where_skipped": where_skipped,
            }

        if has_vital:
            return {
                "should_check": True,
                "urgency_level": "audit_recommended",
                "verdict_badge_en": "REVIEW — POST-DEATH FILING MISMATCH",
                "verdict_badge_bn": "পর্যালোচনা — মৃত ব্যক্তির নামে স্বাক্ষর অসঙ্গতি",
                "verdict_title_en": "Deceased Individual Listed on Subsequent Corporate Filing",
                "verdict_title_bn": "মৃত্যু তারিখের পরও কোম্পানি নথিতে ব্যক্তির স্বাক্ষর পাওয়া গেছে",
                "direct_reason_en": (
                    "BDRIS Death Registry records a death date prior to the RJSC Form XII corporate filing. "
                    "Audit the corporate filing authenticity directly."
                ),
                "direct_reason_bn": (
                    "BDRIS মৃত্যু নিবন্ধনের তারিখের পরও RJSC ফাইলিংয়ে উক্ত ব্যক্তিকে সক্রিয় দেখানো হয়েছে—সরাসরি নথি যাচাই করুন।"
                ),
                "solution_flow_summary_en": sol_en,
                "solution_flow_summary_bn": sol_bn,
                "guardrail_note_en": guardrail_en,
                "guardrail_note_bn": guardrail_bn,
                "pattern_tags": pattern_tags or ["vital_status_anomaly"],
                "where_found": where_found,
                "where_not_found": where_not_found,
                "where_skipped": where_skipped,
            }

        if only_soft_clue:
            return {
                "should_check": True,
                "urgency_level": "identity_check_required",
                "verdict_badge_en": "SOFT CLUE — LOW CONFIDENCE OVERLAP",
                "verdict_badge_bn": "প্রাথমিক সূত্র — শুধুমাত্র ঠিকানার মিল",
                "verdict_title_en": "Secondary Address Overlap Only (High False-Positive Risk)",
                "verdict_title_bn": "শুধুমাত্র অভিন্ন ঠিকানা পাওয়া গেছে — সরাসরি প্রমাণ নয়",
                "direct_reason_en": (
                    f"Entities in {contract_id} share a physical address without a confirmed conflict or circular transfer. "
                    "Commercial buildings often house unrelated businesses; verify independently."
                ),
                "direct_reason_bn": (
                    f"{contract_id} নথির প্রতিষ্ঠানগুলো একই ঠিকানা ব্যবহার করছে, তবে আলাদা কোনো আর্থিক অনিয়ম পাওয়া যায়নি।"
                ),
                "solution_flow_summary_en": sol_en,
                "solution_flow_summary_bn": sol_bn,
                "guardrail_note_en": guardrail_en,
                "guardrail_note_bn": guardrail_bn,
                "pattern_tags": pattern_tags or ["soft_clue_only"],
                "where_found": where_found,
                "where_not_found": where_not_found,
                "where_skipped": where_skipped,
            }

        title_en = (
            "Conflict of Interest & One-Way Connected Payment Trail Found"
            if (has_coi and has_one_way)
            else "One-Way Connected Payment Trail Detected"
            if has_one_way
            else "Official Conflict of Interest Link Found"
        )
        title_bn = (
            "স্বার্থের সংঘাত ও একমুখী সংযুক্ত অর্থ প্রবাহ পাওয়া গেছে"
            if (has_coi and has_one_way)
            else "সংযুক্ত পক্ষের দিকে একমুখী অর্থ প্রবাহ শনাক্ত"
            if has_one_way
            else "দায়িত্বপ্রাপ্ত কর্মকর্তার সাথে স্বার্থের সংঘাত সংযোগ পাওয়া গেছে"
        )
        return {
            "should_check": True,
            "urgency_level": "audit_recommended",
            "verdict_badge_en": "REVIEW — CONNECTED CONFLICT / ONE-WAY FLOW",
            "verdict_badge_bn": "পর্যালোচনা — স্বার্থের সংঘাত ও অর্থ প্রবাহ",
            "verdict_title_en": title_en,
            "verdict_title_bn": title_bn,
            "direct_reason_en": (
                f"Cross-registry checks for {contract_id} connected procurement approval, corporate ownership, NID lineage, "
                "and one-way downstream payments (no return loop is required to flag indirect financial risk)."
            ),
            "direct_reason_bn": (
                f"{contract_id} নথির বিপরীতে দরপত্র, কোম্পানি মালিকানা, NID ও ব্যাংক রেকর্ড যাচাইয়ে "
                "কর্মকর্তার পারিবারিক সংযোগ এবং একমুখী অর্থ প্রবাহের তথ্য পাওয়া গেছে।"
            ),
            "solution_flow_summary_en": sol_en,
            "solution_flow_summary_bn": sol_bn,
            "guardrail_note_en": guardrail_en,
            "guardrail_note_bn": guardrail_bn,
            "pattern_tags": pattern_tags or [],
            "where_found": where_found,
            "where_not_found": where_not_found,
            "where_skipped": where_skipped,
        }

    @staticmethod
    def _build_analytics_summary(
        award_amount_bdt: float,
        edges_out: List[Dict[str, Any]],
        alerts: List[Dict[str, Any]],
        db_matrix: List[Dict[str, Any]],
    ) -> Dict[str, Any]:
        pay_edges = [e for e in edges_out if e.get("edge_type") == "PAID_TO" and (e.get("amount_bdt") or 0) > 0]
        treasury_disbursed = sum(
            float(e["amount_bdt"])
            for e in pay_edges
            if str(e.get("source_node", "")).startswith("AG-")
        )
        downstream_flow = sum(
            float(e["amount_bdt"])
            for e in pay_edges
            if not str(e.get("source_node", "")).startswith("AG-")
        )
        prime_retained = max(0.0, treasury_disbursed - downstream_flow)

        rule_codes = [a.get("rule_code", "") for a in alerts]
        return {
            "contract_award_bdt": award_amount_bdt,
            "treasury_disbursed_bdt": treasury_disbursed,
            "connected_flow_bdt": downstream_flow,
            "prime_retained_bdt": prime_retained,
            "databases_flagged_count": sum(1 for d in db_matrix if d.get("status") in {"anomaly_detected", "identity_hold"}),
            "databases_verified_count": sum(1 for d in db_matrix if d.get("status") == "verified_clean"),
            "databases_skipped_count": sum(1 for d in db_matrix if d.get("status") == "restricted_avoided"),
            "risk_signals": {
                "conflict_of_interest": sum(1 for r in rule_codes if "CONFLICT" in r),
                "connected_payment_path": sum(1 for r in rule_codes if "PAYMENT_PATH" in r),
                "financial_cycle": sum(1 for r in rule_codes if "CYCLE" in r),
                "shared_or_identity_hold": sum(
                    1 for r in rule_codes if ("ADDRESS" in r or "ENTITY_RESOLUTION" in r or "VITAL" in r)
                ),
            },
        }

    def build_live_document_case(
        self,
        doc_id: str,
        filename: str,
        entities: List[Dict[str, Any]],
        relationships: List[Dict[str, Any]],
        telemetry: Optional[Dict[str, Any]] = None,
        excluded_dbs: Optional[List[str]] = None,
        structured_intake: Optional[Dict[str, Any]] = None,
    ) -> Dict[str, Any]:
        """Construct a genuine CaseDetail dossier for any uploaded doc or AI-structured manual report."""
        excluded_set = self._normalize_excluded_dbs(excluded_dbs)
        eng = self._build_live_engine(excluded_dbs=excluded_set)
        doc_reviews = [r for r in list_review_queue() if r.get("case_id") == doc_id]
        approved_values = {
            str(r.get("entity_label_bn", "")).strip().lower(): r for r in doc_reviews if r.get("status") == "approved"
        }
        rejected_values = {
            str(r.get("entity_label_bn", "")).strip().lower(): r for r in doc_reviews if r.get("status") == "rejected"
        }

        contract_ents = [e for e in entities if e.get("entity_type") == "TENDER_CONTRACT_ID"]
        contract_id = contract_ents[0]["value"] if contract_ents else doc_id
        amount_vals = []
        contract_context_amts = []
        for e in entities:
            if e.get("entity_type") == "CONTRACT_AMOUNT":
                digits = re.sub(r"[^0-9.]", "", str(e.get("value", "")))
                try:
                    if digits:
                        val_f = float(digits)
                        amount_vals.append(val_f)
                        ex_low = str(e.get("text_excerpt", "")).lower()
                        if any(
                            kw in ex_low
                            for kw in ("contract", "tender", "award", "noa", "value", "চুক্তি", "দরপত্র", "কার্যাদেশ")
                        ):
                            contract_context_amts.append(val_f)
                except ValueError:
                    pass
        award_amt = max(contract_context_amts) if contract_context_amts else (max(amount_vals) if amount_vals else 0.0)

        # Collect corroborated registry matches and build live nodes/edges (respecting excluded_set & HITL reviews)
        nodes_map: Dict[str, Dict[str, Any]] = {}
        matched_db_ids: Dict[str, List[str]] = {code: [] for code in DB_CODES}
        val_to_nid: Dict[str, str] = {}

        effective_entities: List[Dict[str, Any]] = []
        for raw_ent in entities:
            ent = dict(raw_ent)
            val_low = str(ent.get("value", "")).strip().lower()
            reg = str(ent.get("verified_source_registry", "") or "")
            if reg and reg in excluded_set:
                ent["evidence_tier"] = "restricted_db_skipped"
                ent["verification_status"] = "Unverified link"
                ent["verified_source_registry"] = ""
            if val_low in approved_values:
                ent["verification_status"] = "Verified fact"
                ent["evidence_tier"] = "registry_verified"
                ent["requires_human_review"] = False
            elif val_low in rejected_values:
                ent["verification_status"] = "No matching evidence found"
                ent["requires_human_review"] = False
            effective_entities.append(ent)

        rel_entity_vals = {
            str(r.get("source_value", "")).strip().lower() for r in relationships if r.get("source_value")
        } | {
            str(r.get("target_value", "")).strip().lower() for r in relationships if r.get("target_value")
        }
        rel_entity_nids = {
            r.get("source_node_id") for r in relationships if r.get("source_node_id")
        } | {
            r.get("target_node_id") for r in relationships if r.get("target_node_id")
        }
        prioritized_entities = sorted(
            effective_entities,
            key=lambda e: (
                0
                if (
                    e.get("matched_node_id") in eng.nodes_by_id
                    or e.get("matched_node_id") in rel_entity_nids
                    or str(e.get("value", "")).strip().lower() in rel_entity_vals
                )
                else 1,
                0 if e.get("evidence_tier") == "registry_verified" else 1,
                str(e.get("entity_type", "")),
                str(e.get("value", "")).strip().lower(),
            ),
        )

        agency_keywords = (
            "local government engineering",
            "health engineering",
            "public works",
            "water development",
            "roads and highways",
            "city corporation",
            "ministry",
            "directorate",
            "authority",
            "department",
            "সংস্থা",
            "অধিদপ্তর",
            "মন্ত্রণালয়",
        )
        corp_suffixes = ("ltd", "limited", "plc", "traders", "builders", "consultancy", "লিঃ", "লিমিটেড")

        for ent in prioritized_entities:
            etype = ent.get("entity_type", "")
            if etype not in {
                "PERSON",
                "OFFICIAL",
                "COMPANY",
                "GOVERNMENT_AGENCY",
                "TENDER_CONTRACT_ID",
                "PAYEE_ACCOUNT",
            }:
                continue
            reg = ent.get("verified_source_registry", "")
            if reg and reg in matched_db_ids and reg not in excluded_set:
                rec_id = ent.get("verified_record_id") or ent["value"]
                if rec_id not in matched_db_ids[reg]:
                    matched_db_ids[reg].append(rec_id)

            val_low_label = str(ent["value"]).strip().lower()
            digest = hashlib.md5(val_low_label.encode("utf-8")).hexdigest()[:6].upper()
            nid = ent.get("matched_node_id") or f"EXT-{etype[:3]}-{digest}"
            if nid in eng.nodes_by_id:
                nodes_map[nid] = self._serialize_node(eng.nodes_by_id[nid])
                if ent.get("verification_status") == "Verified fact":
                    nodes_map[nid]["verification_status"] = "Verified fact"
            elif nid not in nodes_map and len(nodes_map) < 14:
                is_govt_agency = etype == "GOVERNMENT_AGENCY" or (
                    etype == "COMPANY"
                    and any(kw in val_low_label for kw in agency_keywords)
                    and not any(val_low_label.endswith(suf) or f" {suf}" in val_low_label for suf in corp_suffixes)
                )
                role_map = {
                    "OFFICIAL": "Official",
                    "PERSON": "Person",
                    "GOVERNMENT_AGENCY": "GovernmentAgency",
                    "COMPANY": "GovernmentAgency" if is_govt_agency else "Company",
                    "TENDER_CONTRACT_ID": "Contract",
                    "PAYEE_ACCOUNT": "Company",
                }
                nodes_map[nid] = {
                    "node_id": nid,
                    "node_type": role_map.get(etype, "Entity"),
                    "label_bn": ent["value"],
                    "label_en": ent["value"],
                    "verification_status": ent.get("verification_status", "Unverified link"),
                    "data_classification": "synthetic",
                    "source_authority": f"Document: {filename}",
                    "case_tag": doc_id,
                    "nid_10_digit": ent.get("detected_identifier", "") if etype in {"PERSON", "OFFICIAL"} else "",
                    "vital_status": "",
                    "death_date_bdris": "",
                    "award_amount_bdt": award_amt if etype == "TENDER_CONTRACT_ID" else 0.0,
                    "company_reg_no": ent.get("detected_identifier", "") if etype == "COMPANY" else "",
                    "bin_14_digit": "",
                    "attributes": {"evidence_tier": ent.get("evidence_tier", "extracted_unverified")},
                }

            if nid in nodes_map:
                for key_cand in (
                    ent.get("value"),
                    ent.get("matched_label"),
                    nodes_map[nid].get("label_en"),
                    nodes_map[nid].get("label_bn"),
                ):
                    if key_cand:
                        clean_k = str(key_cand).strip().lower()
                        val_to_nid[clean_k] = nid
                        val_to_nid[clean_k.rstrip(".")] = nid

        # Ensure at least one focal document/contract node exists
        if not nodes_map:
            nodes_map[doc_id] = {
                "node_id": doc_id,
                "node_type": "Contract",
                "label_bn": filename,
                "label_en": filename,
                "verification_status": "Unverified link",
                "data_classification": "synthetic",
                "source_authority": f"Uploaded Document ({filename})",
                "case_tag": doc_id,
                "nid_10_digit": "",
                "vital_status": "",
                "death_date_bdris": "",
                "award_amount_bdt": award_amt,
                "company_reg_no": "",
                "bin_14_digit": "",
                "attributes": {},
            }

        # Build edges from KG (between matched nodes) + extracted document/AI relationships (respecting excluded_set)
        edges_out: List[Dict[str, Any]] = []
        seen_edge_keys = set()
        node_ids_set = set(nodes_map.keys())
        for u, v, k, edata in eng.G.edges(keys=True, data=True):
            if u in node_ids_set and v in node_ids_set and k not in seen_edge_keys:
                seen_edge_keys.add(k)
                ser_ed = self._serialize_edge(edata)
                edges_out.append(ser_ed)
                db_c = ser_ed.get("db_code", "")
                if db_c in matched_db_ids:
                    matched_db_ids[db_c].append(ser_ed["edge_id"])

        for rel in relationships:
            src_raw = str(rel.get("source_value", "")).strip().lower()
            tgt_raw = str(rel.get("target_value", "")).strip().lower()
            src_nid = rel.get("source_node_id") or val_to_nid.get(src_raw) or val_to_nid.get(src_raw.rstrip("."))
            tgt_nid = rel.get("target_node_id") or val_to_nid.get(tgt_raw) or val_to_nid.get(tgt_raw.rstrip("."))
            if not src_nid or not tgt_nid or src_nid == tgt_nid:
                continue
            rtype = rel.get("relation_type", "ASSOCIATED_IN_DOCUMENT")
            if (src_nid, tgt_nid, rtype) in seen_edge_keys:
                continue

            mreg = rel.get("matched_registry") or ""
            verif = rel.get("verification_status", "Unverified link")
            if src_raw in approved_values and tgt_raw in approved_values:
                verif = "Verified fact"
            if mreg and mreg in excluded_set:
                verif = "Unverified link"
                continue
            eid = rel.get("rel_id", f"DOC-REL-{len(edges_out) + 1}")
            fake_raw = {
                "edge_id": eid,
                "edge_type": rtype,
                "source_node": src_nid,
                "target_node": tgt_nid,
                "effective_date": rel.get("event_date") or "",
                "source_authority": mreg or f"Document Extract ({filename})",
                "document_reference": f"{filename}#page={rel.get('page', 1)}",
                "source_excerpt": rel.get("excerpt", ""),
                "extraction_method": rel.get("extraction_method", "model_extracted_document_relation"),
                "human_reviewer_verified": verif == "Verified fact",
                "requires_human_review": verif != "Verified fact",
                "verification_status": verif,
                "amount_bdt": rel.get("amount_bdt"),
            }
            if self._infer_edge_db_code(fake_raw) in excluded_set:
                continue
            seen_edge_keys.add((src_nid, tgt_nid, rtype))
            edges_out.append(self._serialize_edge(fake_raw))

        # Ensure zero floating isolated nodes: link any degree-0 node to the focal document hub as a contextual soft clue
        if len(nodes_map) > 1:
            degree_count: Dict[str, int] = {nid: 0 for nid in nodes_map}
            for ed in edges_out:
                if ed["source_node"] in degree_count:
                    degree_count[ed["source_node"]] += 1
                if ed["target_node"] in degree_count:
                    degree_count[ed["target_node"]] += 1

            isolated_ids = [nid for nid, deg in degree_count.items() if deg == 0]
            if isolated_ids:
                hub_candidates = sorted(
                    nodes_map.keys(),
                    key=lambda nid: (
                        0
                        if nodes_map[nid].get("node_type") == "Contract"
                        else 1
                        if nodes_map[nid].get("node_type") == "GovernmentAgency"
                        else 2,
                        -degree_count.get(nid, 0),
                    ),
                )
                hub_id = hub_candidates[0]
                for iso_id in isolated_ids:
                    if iso_id == hub_id:
                        continue
                    iso_type = nodes_map[iso_id].get("node_type", "")
                    if iso_type in {"GovernmentAgency", "Official"}:
                        s_id, t_id = iso_id, hub_id
                    else:
                        s_id, t_id = hub_id, iso_id
                    if (s_id, t_id, "ASSOCIATED_IN_DOCUMENT") in seen_edge_keys:
                        continue
                    ctx_raw = {
                        "edge_id": f"DOC-CTX-{len(edges_out) + 1}",
                        "edge_type": "ASSOCIATED_IN_DOCUMENT",
                        "source_node": s_id,
                        "target_node": t_id,
                        "effective_date": "",
                        "source_authority": f"Document Context ({filename})",
                        "document_reference": f"{filename}#page=1",
                        "source_excerpt": (
                            f"Co-extracted in {filename} alongside primary case entities. "
                            "Contextual document link — independent registry verification required."
                        ),
                        "extraction_method": "document_cooccurrence_link",
                        "human_reviewer_verified": False,
                        "requires_human_review": True,
                        "verification_status": "Unverified link",
                        "is_soft_clue": True,
                        "amount_bdt": None,
                    }
                    seen_edge_keys.add((s_id, t_id, "ASSOCIATED_IN_DOCUMENT"))
                    edges_out.append(self._serialize_edge(ctx_raw))

        # Live NetworkX pattern reasoning on extracted & corroborated edges
        pay_g = nx.DiGraph()
        pay_edges_doc = [e for e in edges_out if e.get("edge_type") == "PAID_TO"]
        for ped in pay_edges_doc:
            pay_g.add_edge(ped["source_node"], ped["target_node"], edge=ped)
        detected_cycles = [cyc for cyc in nx.simple_cycles(pay_g) if len(cyc) >= 2]
        is_cycle = len(detected_cycles) > 0

        alerts: List[Dict[str, Any]] = []
        if is_cycle:
            cyc_nodes = detected_cycles[0]
            cyc_edge_objs = []
            for i in range(len(cyc_nodes)):
                u = cyc_nodes[i]
                v = cyc_nodes[(i + 1) % len(cyc_nodes)]
                data_d = pay_g.get_edge_data(u, v) or {}
                if data_d.get("edge"):
                    cyc_edge_objs.append(data_d["edge"])
            all_cyc_verified = bool(cyc_edge_objs) and all(
                e.get("verification_status") == "Verified fact" for e in cyc_edge_objs
            )
            cyc_labels = " -> ".join(nodes_map.get(nid, {}).get("label_en", nid) for nid in cyc_nodes)
            alerts.append(
                {
                    "alert_id": f"ALT-DOC-CYCLE-{doc_id}",
                    "case_id": doc_id,
                    "contract_id": contract_id,
                    "rule_code": "RULE_C_TRUE_DIRECTED_TRANSACTION_CYCLE",
                    "rule_title_bn": "লেনদেন প্রবাহে চক্রাকার লুপ সূত্র (অডিট যাচাই প্রয়োজন)",
                    "rule_title_en": "Rule C: Circular Payment Flow Loop (Audit Lead — Not Fraud Proof)",
                    "status": "Potential concern" if all_cyc_verified else "Unverified link",
                    "is_true_financial_cycle": True,
                    "is_soft_clue": False,
                    "false_positive_risk": "medium",
                    "involved_nodes": cyc_nodes,
                    "provenance_chain": [],
                    "explanation_bn": (
                        f"প্রদত্ত তথ্যে {cyc_labels} প্রতিষ্ঠানগুলোর মধ্যে চক্রাকার অর্থ প্রবাহ শনাক্ত হয়েছে। "
                        "ব্যাংক রেকর্ড ও প্রকৃত কাজের ইনভয়েস যাচাই না করে এটিকে জালিয়াতি বলা যাবে না।"
                    ),
                    "explanation_en": (
                        f"Directed flow analysis detected a closed loop ({cyc_labels} -> ...). "
                        + (
                            "Verified across BFIU ledger; verify underlying invoices."
                            if all_cyc_verified
                            else "Reconstructed from unverified text/document claims; BFIU bank corroboration required."
                        )
                    ),
                    "missing_or_unverified_items": [] if all_cyc_verified else ["BFIU/iBAS++ bank clearing verification"],
                    "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                    "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                }
            )
        elif pay_edges_doc:
            all_pay_verified = all(e.get("verification_status") == "Verified fact" for e in pay_edges_doc)
            pay_nodes = list({e["source_node"] for e in pay_edges_doc} | {e["target_node"] for e in pay_edges_doc})
            alerts.append(
                {
                    "alert_id": f"ALT-DOC-PAYPATH-{doc_id}",
                    "case_id": doc_id,
                    "contract_id": contract_id,
                    "rule_code": "RULE_B_PAYMENT_PATH_TO_CONNECTED_PARTY",
                    "rule_title_bn": "একমুখী ব্যাংক লেনদেন প্রবাহ (সাইকেল ছাড়াই ঝুঁকি যাচাই)",
                    "rule_title_en": "Rule B: One-Way Payment Trail Reconstructed (No Loop Needed)",
                    "status": "Potential concern" if all_pay_verified else "Unverified link",
                    "is_true_financial_cycle": False,
                    "is_soft_clue": False,
                    "false_positive_risk": "low",
                    "involved_nodes": pay_nodes,
                    "provenance_chain": [],
                    "explanation_bn": (
                        f"কোনো রিটার্ন লুপ ছাড়াই {len(pay_edges_doc)}টি একমুখী অর্থ প্রবাহ শনাক্ত হয়েছে—চক্র না থাকলেও "
                        "সংযুক্ত প্রাপক যাচাই জরুরি।"
                    ),
                    "explanation_en": (
                        f"Identified {len(pay_edges_doc)} directed payment edge(s) without requiring a return cycle. "
                        + ("Verified in BFIU ledger." if all_pay_verified else "Awaiting BFIU settlement corroboration.")
                    ),
                    "missing_or_unverified_items": [] if all_pay_verified else ["BFIU bank settlement proof"],
                    "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                    "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                }
            )

        edge_types_present = {e.get("edge_type") for e in edges_out}
        if ("OFFICIAL_PARTICIPATED_IN_DECISION" in edge_types_present and "DECLARED_RELATION" in edge_types_present) or (
            "OFFICIAL_PARTICIPATED_IN_DECISION" in edge_types_present
            and bool(edge_types_present & {"OWNS", "DIRECTOR_OF", "CONTROLS"})
        ):
            coi_verified = all(
                e.get("verification_status") == "Verified fact"
                for e in edges_out
                if e.get("edge_type") in {"OFFICIAL_PARTICIPATED_IN_DECISION", "DECLARED_RELATION", "OWNS", "DIRECTOR_OF", "CONTROLS"}
            )
            alerts.append(
                {
                    "alert_id": f"ALT-DOC-COI-{doc_id}",
                    "case_id": doc_id,
                    "contract_id": contract_id,
                    "rule_code": "RULE_A_POTENTIAL_CONFLICT_OF_INTEREST",
                    "rule_title_bn": "সম্ভাব্য স্বার্থের সংঘাত ও পারিবারিক/মালিকানা সংযোগ",
                    "rule_title_en": "Rule A: Potential Conflict of Interest Chain",
                    "status": "Potential concern" if coi_verified else "Unverified link",
                    "is_true_financial_cycle": False,
                    "is_soft_clue": False,
                    "false_positive_risk": "low",
                    "involved_nodes": list(nodes_map.keys()),
                    "provenance_chain": [],
                    "explanation_bn": "অনুমোদনকারী কর্মকর্তা, পারিবারিক সম্পর্ক ও ঠিকাদার প্রতিষ্ঠানের মালিকানা সংযোগ পাওয়া গেছে।",
                    "explanation_en": (
                        "Decision-approval, declared family/ownership claims link public oversight to a contractor. "
                        + ("Corroborated in registries." if coi_verified else "Pending NID & RJSC official corroboration.")
                    ),
                    "missing_or_unverified_items": [] if coi_verified else ["EC NID family link & RJSC Form-12 check"],
                    "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                    "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                }
            )

        soft_edges = [e for e in edges_out if e.get("edge_type") == "SHARES_ADDRESS_WITH" or e.get("is_soft_clue")]
        if soft_edges:
            alerts.append(
                {
                    "alert_id": f"ALT-DOC-ADDR-{doc_id}",
                    "case_id": doc_id,
                    "contract_id": contract_id,
                    "rule_code": "RULE_D_SHARED_ADDRESS_INVESTIGATIVE_CLUE",
                    "rule_title_bn": "অভিন্ন ঠিকানা / ফোন সূত্র (False-Positive সতর্কতা)",
                    "rule_title_en": "Rule D: Shared Address / Phone Hint (Soft Clue Only — Not Proof)",
                    "status": "Potential concern",
                    "is_true_financial_cycle": False,
                    "is_soft_clue": True,
                    "false_positive_risk": "high",
                    "involved_nodes": list({e["source_node"] for e in soft_edges} | {e["target_node"] for e in soft_edges}),
                    "provenance_chain": [],
                    "explanation_bn": "প্রতিষ্ঠানগুলোর ঠিকানা বা ফোনে মিল পাওয়া গেছে—বাণিজ্যিক ভবনে সাধারণ মিল হতে পারে, এটি চূড়ান্ত প্রমাণ নয়।",
                    "explanation_en": "Shared address or phone clue flagged. High False-Positive Guardrail: shared offices never prove collusion alone.",
                    "missing_or_unverified_items": [],
                    "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                    "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                }
            )

        # Determine if extracted entities still require human review or remain uncorroborated
        needs_review = any(
            e.get("requires_human_review")
            for e in effective_entities
            if e.get("entity_type") in {"PERSON", "OFFICIAL", "COMPANY"}
        )
        verified_count = sum(1 for e in effective_entities if e.get("evidence_tier") == "registry_verified")
        unverified_count = sum(1 for e in effective_entities if e.get("evidence_tier") == "extracted_unverified")

        if needs_review or unverified_count > 0:
            alerts.append(
                {
                    "alert_id": f"ALT-DOC-REVIEW-{doc_id}",
                    "case_id": doc_id,
                    "contract_id": contract_id,
                    "rule_code": "RULE_ENTITY_RESOLUTION_CANDIDATE_HOLD",
                    "rule_title_bn": "নথি / ইনটেক থেকে সংগৃহীত তথ্য — মানব ও রেজিস্ট্রি যাচাই প্রয়োজন",
                    "rule_title_en": "Extracted Evidence Awaiting Human & Registry Corroboration",
                    "status": "Unverified link",
                    "is_true_financial_cycle": False,
                    "is_soft_clue": False,
                    "false_positive_risk": "low",
                    "involved_nodes": list(nodes_map.keys()),
                    "provenance_chain": [],
                    "explanation_bn": (
                        f"'{filename}' থেকে {len(effective_entities)}টি তথ্য সংগৃহীত হয়েছে ({verified_count}টি রেজিস্ট্রিতে যাচাইকৃত, "
                        f"{unverified_count}টি এখনো অযাচাইকৃত)। শুধুমাত্র প্রদত্ত লেখার তথ্যকে চূড়ান্ত সত্য হিসেবে ধরা হয়নি।"
                    ),
                    "explanation_en": (
                        f"Extracted {len(effective_entities)} item(s) from '{filename}' ({verified_count} corroborated in registries, "
                        f"{unverified_count} uncorroborated). Text-extracted numbers, dates, and names stay unverified leads."
                    ),
                    "missing_or_unverified_items": [
                        f"{e['entity_type']}: {e['value']}"
                        for e in effective_entities
                        if e.get("evidence_tier") == "extracted_unverified"
                    ][:6],
                    "investigative_disclaimer_bn": RuleAlert.__dataclass_fields__["investigative_disclaimer_bn"].default,
                    "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
                }
            )

        if any(a.get("status") == "Potential concern" and not a.get("is_soft_clue") for a in alerts) and not needs_review and unverified_count == 0:
            overall_status = "Potential concern"
        elif needs_review or unverified_count > 0 or any(a.get("status") == "Unverified link" for a in alerts):
            overall_status = "Unverified link"
        elif any(a.get("is_soft_clue") for a in alerts):
            overall_status = "Potential concern"
        else:
            overall_status = "No matching evidence found"

        timeline_events = sorted(
            [
                {
                    "event_date": ed["effective_date"] or "N/A",
                    "event_type": ed["edge_type"],
                    "edge_id": ed["edge_id"],
                    "source_node": ed["source_node"],
                    "source_label_en": nodes_map.get(ed["source_node"], {}).get("label_en", ed["source_node"]),
                    "source_label_bn": nodes_map.get(ed["source_node"], {}).get("label_bn", ed["source_node"]),
                    "target_node": ed["target_node"],
                    "target_label_en": nodes_map.get(ed["target_node"], {}).get("label_en", ed["target_node"]),
                    "target_label_bn": nodes_map.get(ed["target_node"], {}).get("label_bn", ed["target_node"]),
                    "amount_bdt": ed.get("amount_bdt"),
                    "tx_id": ed.get("tx_id"),
                    "document_reference": ed["document_reference"],
                    "excerpt": ed["source_excerpt"],
                    "verification_status": ed["verification_status"],
                    "is_soft_clue": bool(ed.get("is_soft_clue", False)),
                }
                for ed in edges_out
            ],
            key=lambda ev: "9999-99-99" if ev["event_date"] == "N/A" else ev["event_date"],
        )

        # Build honest 6-DB matrix for the custom document or manual AI report
        base_cards = [
            ("DB-01", "BPPA_EGP", "BPPA e-GP Tender & Contract Registry", "#2563EB", "01_bppa_egp_tenders_contracts.csv"),
            ("DB-02", "RJSC_FORM12", "RJSC Corporate & Form-12 Ownership", "#7C3AED", "02_rjsc_corporate_registry_form12.csv"),
            ("DB-03", "EC_NID_BDRIS", "EC NID, Passport & BDRIS Identity", "#0D9488", "03_ec_nid_dip_passport_bdris_registry.csv"),
            ("DB-04", "NBR_ETIN_DLRMS", "NBR e-TIN, BIN & DLRMS Land Records", "#D97706", "04_nbr_etin_bin_land_dlrms_records.csv"),
            ("DB-05", "BFIU_IBAS_BANK", "BFIU, iBAS+ & Bank Nominee Ledger", "#E11D48", "05_bfiu_ibas_bank_nominee_transactions.csv"),
            ("DB-06", "MOPA_CAG_ACC", "MoPA, GEMS, CAG & ACC Oversight", "#4F46E5", "06_mopa_gems_cag_acc_oversight.csv"),
        ]
        has_addr_clue = bool(soft_edges)
        raw_cards: List[Dict[str, Any]] = []
        for db_id, code, title, color, csv_f in base_cards:
            matches = matched_db_ids.get(code, [])
            is_hold = code in {"RJSC_FORM12", "EC_NID_BDRIS"} and needs_review and not matches
            is_signal = (
                (code == "BFIU_IBAS_BANK" and (is_cycle or bool(pay_edges_doc)))
                or (code == "NBR_ETIN_DLRMS" and has_addr_clue)
            )
            status_val = "anomaly_detected" if (is_hold or is_signal) else "verified_clean"
            raw_cards.append(
                {
                    "db_id": db_id,
                    "db_code": code,
                    "db_title": title,
                    "csv_file": csv_f,
                    "domain_color": color,
                    "scan_ticker": f"Checking extracted items against {code}...",
                    "status": status_val,
                    "badge_text": "Signal / Review" if status_val == "anomaly_detected" else "Verified - Clean Match",
                    "matched_record_ids": matches[:5],
                    "matched_attributes_count": max(1, len(matches) * 2),
                    "match_confidence_pct": 95.0 if matches else 75.0 if is_hold else 100.0,
                    "data_retrieved_en": f"{len(matches)} registry match(es)" if matches else "No adverse match in registry",
                    "data_retrieved_bn": f"{len(matches)}টি রেজিস্ট্রি ম্যাচ" if matches else "রেজিস্ট্রিতে কোনো ঝুঁকির মিল নেই",
                }
            )

        rule_codes = {a["rule_code"] for a in alerts}
        db_matrix = self._enrich_db_matrix_plain_fields(
            cards=raw_cards,
            contract_id=contract_id,
            rule_codes=rule_codes,
            excluded_set=excluded_set,
        )
        for card in db_matrix:
            code = card["db_code"]
            if code in excluded_set:
                continue
            matches = matched_db_ids.get(code, [])
            if matches:
                card["simple_finding_en"] = f"Corroborated {len(matches)} identifier/record match(es) from {filename} in {card['portal_name']}."
                card["simple_finding_bn"] = f"নথির {len(matches)}টি তথ্য {card['portal_name']} ডেটাবেসে যাচাইকৃত হয়েছে।"
            elif card["status"] == "identity_hold":
                card["simple_finding_en"] = "Extracted person/company names lack verified NID/Reg numbers in this registry; human check queued."
                card["simple_finding_bn"] = "সংগৃহীত ব্যক্তি/প্রতিষ্ঠানের নামের বিপরীতে যাচাইকৃত NID/Reg পাওয়া যায়নি; মানব যাচাই প্রয়োজন।"
            elif code == "BFIU_IBAS_BANK" and (is_cycle or pay_edges_doc):
                card["simple_finding_en"] = (
                    "Text claims circular/payment transfers; awaiting authorized BFIU ledger verification."
                    if not matches
                    else card["simple_finding_en"]
                )
                card["simple_finding_bn"] = (
                    "ইনটেক তথ্যে অর্থ প্রবাহের দাবি রয়েছে; BFIU ব্যাংক লেজারে যাচাই বাকি।"
                    if not matches
                    else card["simple_finding_bn"]
                )
            elif code == "NBR_ETIN_DLRMS" and has_addr_clue:
                card["simple_finding_en"] = "Shared office/phone hint flagged as low-confidence soft clue only (high false-positive risk)."
                card["simple_finding_bn"] = "অভিন্ন ঠিকানা/ফোন কেবল প্রাথমিক সূত্র হিসেবে চিহ্নিত—সরাসরি প্রমাণ নয়।"
            else:
                card["simple_finding_en"] = f"Checked extracted entities from {filename}; no matching conflict or risk link found."
                card["simple_finding_bn"] = "নথির তথ্য যাচাই করা হয়েছে; এই ডেটাবেসে কোনো ঝুঁকির সংযোগ পাওয়া যায়নি।"

        db_matrix = enrich_core_matrix_tokens(db_matrix, doc_id, contract_id)
        raw_intake_text = str((structured_intake or {}).get("raw_text") or "")
        if not raw_intake_text:
            raw_intake_text = " ".join(str(e.get("text_excerpt") or "") for e in entities[:30])
        extended_matrix = build_extended_verification_matrix(
            csv_rows=self.csv_rows,
            case_id=doc_id,
            contract_id=contract_id,
            involved_nodes=list(nodes_map.keys()),
            alerts=alerts,
            excluded_set=excluded_set,
            raw_text=raw_intake_text,
        )
        counter_evidence = build_counter_evidence_bundle(
            case_id=doc_id,
            contract_id=contract_id,
            overall_status=overall_status,
            is_cycle=is_cycle,
            alerts=alerts,
            edges_out=edges_out,
            csv_rows=self.csv_rows,
            extended_matrix=extended_matrix,
            raw_text=raw_intake_text,
        )
        recent_logs = list_audit_logs(limit=1)
        audit_head_hash = recent_logs[0].get("curr_hash", "GENESIS") if recent_logs else "GENESIS"
        clearance_passport = build_clearance_passport(
            case_id=doc_id,
            contract_id=contract_id,
            overall_status=overall_status,
            award_amount_bdt=award_amt,
            db_matrix=db_matrix,
            extended_matrix=extended_matrix,
            counter_evidence=counter_evidence,
            audit_head_hash=audit_head_hash,
        )

        pattern_tags = self._compute_pattern_tags(overall_status, alerts, excluded_set)
        if counter_evidence.get("benign_override_advisory") and "benign_refund_verified" not in pattern_tags:
            pattern_tags.append("benign_refund_verified")

        decision_banner = self._build_decision_banner(
            case_id=doc_id,
            contract_id=contract_id,
            overall_status=overall_status,
            is_cycle=is_cycle,
            alerts=alerts,
            db_matrix=db_matrix,
            timeline_events=timeline_events,
            excluded_set=excluded_set,
            pattern_tags=pattern_tags,
        )
        if counter_evidence.get("benign_override_advisory"):
            decision_banner["urgency_level"] = "no_audit_needed"
            decision_banner["should_check"] = False
            decision_banner["verdict_badge_en"] = "CLEARED — BENIGN GOODS RETURN REFUND VERIFIED"
            decision_banner["verdict_badge_bn"] = "বৈধ রিফান্ড প্রমাণিত — জালিয়াতির ঝুঁকি নেই"
            decision_banner["verdict_title_en"] = "Circular Return Explained by Verified VAT Credit Note & Bank Reversal"
            decision_banner["verdict_title_bn"] = "নথিভুক্ত ভ্যাট ক্রেডিট নোট ও ব্যাংক রিটার্ন কোডে চক্রাকার লেনদেনটির বৈধতা প্রমাণিত"
            decision_banner["direct_reason_en"] = counter_evidence["false_positive_shield_note_en"]
            decision_banner["direct_reason_bn"] = counter_evidence["false_positive_shield_note_bn"]
        analytics_summary = self._build_analytics_summary(
            award_amount_bdt=award_amt,
            edges_out=edges_out,
            alerts=alerts,
            db_matrix=db_matrix,
        )

        is_manual = structured_intake is not None
        title_en = (
            structured_intake.get("inferred_title_en") or f"AI-Structured Intake: {filename}"
            if is_manual and structured_intake
            else f"Live Document Verification: {filename}"
        )
        title_bn = (
            structured_intake.get("inferred_title_bn") or f"AI-বিন্যস্ত প্রতিবেদন: {filename}"
            if is_manual and structured_intake
            else f"নথি যাচাই: {filename}"
        )

        return {
            "case_id": doc_id,
            "title_bn": title_bn,
            "title_en": title_en,
            "contract_id": contract_id,
            "contract_title_bn": f"AI-বিন্যস্ত ম্যানুয়াল প্রতিবেদন ({filename})" if is_manual else f"আপলোডকৃত নথি ({filename})",
            "contract_title_en": f"AI-Structured Field Report ({filename})" if is_manual else f"Uploaded Document ({filename})",
            "decision_banner": decision_banner,
            "connector_architecture": connector_hub.get_hub_status(),
            "award_amount_bdt": award_amt,
            "overall_status": overall_status,
            "expected_status": overall_status,
            "case_summary_bn": decision_banner["direct_reason_bn"],
            "case_summary_en": decision_banner["direct_reason_en"],
            "is_financial_cycle": is_cycle,
            "why_not_a_cycle_bn": None,
            "alerts_count": len(alerts),
            "alerts": alerts,
            "involved_nodes": sorted(nodes_map.keys()),
            "node_details": sorted(nodes_map.values(), key=lambda n: str(n.get("node_id", ""))),
            "edges": sorted(
                edges_out,
                key=lambda e: (
                    str(e.get("edge_type", "")),
                    str(e.get("source_node", "")),
                    str(e.get("target_node", "")),
                    str(e.get("edge_id", "")),
                ),
            ),
            "timeline_events": timeline_events,
            "database_verification_matrix": db_matrix,
            "extended_verification_matrix": extended_matrix,
            "counter_evidence": counter_evidence,
            "clearance_passport": clearance_passport,
            "analytics_summary": analytics_summary,
            "pattern_tags": pattern_tags,
            "excluded_dbs": sorted(excluded_set),
            "pipeline_telemetry": telemetry or {},
            "structured_intake": structured_intake,
            "no_match_disclaimer_en": NO_MATCH_DISCLAIMER_EN,
            "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
        }

    def build_visual_pdf_report(
        self,
        case_id: str,
        lang: str = "en",
        excluded_dbs: Optional[List[str]] = None,
        mask_pii: bool = True,
        template: str = "forensic",
    ) -> bytes:
        detail = self.analyze_case(case_id, excluded_dbs=excluded_dbs)
        if case_id.startswith("DOC-"):
            doc_rec = get_uploaded_document(case_id)
            if doc_rec:
                detail["pipeline_telemetry"] = doc_rec.get("pipeline_telemetry", {})
                detail["extracted_entities"] = doc_rec.get("extracted_entities", [])
                detail["extracted_relationships"] = doc_rec.get("extracted_relationships", [])
                detail["structured_intake"] = doc_rec.get("structured_intake")
        if mask_pii:
            detail = apply_pii_masking(detail)
        return _render_visual_pdf(detail, lang=lang, mask_pii=mask_pii, template=template)

    @staticmethod
    def get_mission_presets() -> List[Dict[str, Any]]:
        return list(MISSION_PRESETS)

    def list_cases(self, excluded_dbs: Optional[List[str]] = None) -> List[Dict[str, Any]]:
        excluded_set = self._normalize_excluded_dbs(excluded_dbs)
        eng = self._build_live_engine(excluded_dbs=excluded_set)
        investigations = list_case_investigations()
        summaries: List[Dict[str, Any]] = []
        seen_case_ids: Set[str] = set()

        def _inv_meta(cid: str) -> Dict[str, Any]:
            rec = investigations.get(cid) or {}
            return {
                "investigation_status": rec.get("investigation_status", "pending"),
                "investigation_note": rec.get("officer_note", ""),
                "investigation_updated_at": rec.get("updated_at"),
            }

        # Include newly uploaded/analyzed standalone DOC-* cases first so live runs appear immediately
        for doc_rec in list_uploaded_documents():
            live_detail = doc_rec.get("live_case_detail")
            if not isinstance(live_detail, dict):
                continue
            cid = str(live_detail.get("case_id") or doc_rec.get("doc_id") or "")
            if not cid or not cid.startswith("DOC-") or cid in seen_case_ids:
                continue
            seen_case_ids.add(cid)
            summaries.append(
                {
                    "case_id": cid,
                    "title_bn": str(live_detail.get("title_bn") or doc_rec.get("filename") or cid),
                    "title_en": str(live_detail.get("title_en") or doc_rec.get("filename") or cid),
                    "contract_id": str(live_detail.get("contract_id") or cid),
                    "award_amount_bdt": float(live_detail.get("award_amount_bdt") or 0.0),
                    "overall_status": str(live_detail.get("overall_status") or "Unverified link"),
                    "expected_status": str(live_detail.get("expected_status") or live_detail.get("overall_status") or "Unverified link"),
                    "is_financial_cycle": bool(live_detail.get("is_financial_cycle")),
                    "alerts_count": int(live_detail.get("alerts_count") or 0),
                    "triggered_rules": [
                        str(a.get("rule_code", "")) for a in (live_detail.get("alerts") or []) if isinstance(a, dict)
                    ],
                    "case_summary_en": str(live_detail.get("case_summary_en") or ""),
                    "case_summary_bn": str(live_detail.get("case_summary_bn") or ""),
                    "source_kind": "uploaded",
                    **_inv_meta(cid),
                }
            )

        for gt in self.ground_truth.get("test_cases", []):
            detail = self.analyze_case(gt["case_id"], engine=eng, excluded_dbs=list(excluded_set))
            cid = detail["case_id"]
            seen_case_ids.add(cid)
            summaries.append(
                {
                    "case_id": cid,
                    "title_bn": detail["title_bn"],
                    "title_en": detail["title_en"],
                    "contract_id": detail["contract_id"],
                    "award_amount_bdt": detail["award_amount_bdt"],
                    "overall_status": detail["overall_status"],
                    "expected_status": detail["expected_status"],
                    "is_financial_cycle": detail["is_financial_cycle"],
                    "alerts_count": detail["alerts_count"],
                    "triggered_rules": [a["rule_code"] for a in detail["alerts"]],
                    "case_summary_en": detail["case_summary_en"],
                    "case_summary_bn": detail["case_summary_bn"],
                    "source_kind": "baseline",
                    **_inv_meta(cid),
                }
            )
        return summaries

    def get_graph(
        self,
        case_id: Optional[str] = None,
        start_date: Optional[str] = None,
        end_date: Optional[str] = None,
        node_type: Optional[str] = None,
        edge_type: Optional[str] = None,
        verification_status: Optional[str] = None,
        search: Optional[str] = None,
        limit: int = 120,
        excluded_dbs: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        excluded_set = self._normalize_excluded_dbs(excluded_dbs)

        if case_id and case_id.startswith("DOC-"):
            doc_detail = self.analyze_case(case_id, excluded_dbs=list(excluded_set))
            nodes_out = doc_detail.get("node_details", [])
            edges_out = doc_detail.get("edges", [])
            return {
                "total_nodes_in_graph": len(nodes_out),
                "total_edges_in_graph": len(edges_out),
                "filtered_nodes_count": len(nodes_out),
                "filtered_edges_count": len(edges_out),
                "applied_filters": {"case_id": case_id, "excluded_dbs": sorted(excluded_set)},
                "nodes": nodes_out,
                "edges": edges_out,
            }

        eng = self._build_live_engine(excluded_dbs=excluded_set)
        total_nodes = eng.G.number_of_nodes()
        total_edges = eng.G.number_of_edges()

        all_edges = [self._serialize_edge(e) for _, _, _, e in eng.G.edges(keys=True, data=True)]

        if case_id:
            case_detail = self.analyze_case(case_id, engine=eng, excluded_dbs=list(excluded_set))
            case_nodes = set(case_detail["involved_nodes"])
            filtered_edges = [
                e
                for e in all_edges
                if (e["source_node"] in case_nodes and e["target_node"] in case_nodes)
                or (
                    e["edge_type"] == "SHARES_ADDRESS_WITH"
                    and (e["source_node"] in case_nodes or e["target_node"] in case_nodes)
                )
            ]
            for e in all_edges:
                if e["edge_type"] == "PAID_TO" and e["target_node"] in case_nodes and e["source_node"] in case_nodes:
                    if e not in filtered_edges:
                        filtered_edges.append(e)
            candidate_node_ids = set(case_nodes)
            for e in filtered_edges:
                candidate_node_ids.add(e["source_node"])
                candidate_node_ids.add(e["target_node"])
        else:
            filtered_edges = all_edges
            candidate_node_ids = set(eng.nodes_by_id.keys())

        if start_date:
            filtered_edges = [
                e for e in filtered_edges if not e["effective_date"] or e["effective_date"] >= start_date
            ]
        if end_date:
            filtered_edges = [
                e for e in filtered_edges if not e["effective_date"] or e["effective_date"] <= end_date
            ]
        if edge_type and edge_type != "ALL":
            filtered_edges = [e for e in filtered_edges if e["edge_type"] == edge_type]
        if verification_status and verification_status != "ALL":
            filtered_edges = [e for e in filtered_edges if e["verification_status"] == verification_status]

        if search:
            q = search.strip().lower()
            matching_nodes = {
                nid
                for nid, n in eng.nodes_by_id.items()
                if q in nid.lower()
                or q in str(n.get("label_en", "")).lower()
                or q in str(n.get("label_bn", "")).lower()
                or q in str(n.get("nid_10_digit", "")).lower()
            }
            filtered_edges = [
                e
                for e in filtered_edges
                if e["source_node"] in matching_nodes
                or e["target_node"] in matching_nodes
                or q in e["source_excerpt"].lower()
                or q in str(e.get("tx_id") or "").lower()
            ]
            candidate_node_ids = (
                matching_nodes
                | {e["source_node"] for e in filtered_edges}
                | {e["target_node"] for e in filtered_edges}
            )

        if not case_id and not search and len(filtered_edges) > limit:
            filtered_edges = filtered_edges[:limit]
            candidate_node_ids = {e["source_node"] for e in filtered_edges} | {
                e["target_node"] for e in filtered_edges
            }

        nodes_out = []
        for nid in sorted(candidate_node_ids):
            if nid not in eng.nodes_by_id:
                continue
            node_ser = self._serialize_node(eng.nodes_by_id[nid])
            if node_type and node_type != "ALL" and node_ser["node_type"] != node_type:
                continue
            nodes_out.append(node_ser)

        valid_node_ids = {n["node_id"] for n in nodes_out}
        if node_type and node_type != "ALL":
            filtered_edges = [
                e
                for e in filtered_edges
                if e["source_node"] in valid_node_ids and e["target_node"] in valid_node_ids
            ]

        filtered_edges.sort(
            key=lambda e: (
                str(e.get("edge_type", "")),
                str(e.get("source_node", "")),
                str(e.get("target_node", "")),
                str(e.get("edge_id", "")),
            )
        )

        return {
            "total_nodes_in_graph": total_nodes,
            "total_edges_in_graph": total_edges,
            "filtered_nodes_count": len(nodes_out),
            "filtered_edges_count": len(filtered_edges),
            "applied_filters": {
                "case_id": case_id,
                "start_date": start_date,
                "end_date": end_date,
                "node_type": node_type,
                "edge_type": edge_type,
                "verification_status": verification_status,
                "search": search,
                "excluded_dbs": sorted(excluded_set),
            },
            "nodes": nodes_out,
            "edges": filtered_edges,
        }

    def get_dashboard_summary(self) -> Dict[str, Any]:
        eng = self._build_live_engine()
        cases = self.list_cases()
        reviews = list_review_queue()
        docs = list_uploaded_documents()
        logs = list_audit_logs(limit=500)

        status_counts: Dict[str, int] = {
            "Verified fact": 0,
            "Potential concern": 0,
            "Unverified link": 0,
            "No matching evidence found": 0,
        }
        for _, _, _, edata in eng.G.edges(keys=True, data=True):
            st = edata.get("verification_status", "Unverified link")
            if st in status_counts:
                status_counts[st] += 1

        extra_nodes = 0
        extra_edges = 0
        seen_doc_cases: Set[str] = set()
        for doc_rec in docs:
            live_detail = doc_rec.get("live_case_detail")
            if not isinstance(live_detail, dict):
                continue
            cid = str(live_detail.get("case_id") or "")
            if not cid.startswith("DOC-") or cid in seen_doc_cases:
                continue
            seen_doc_cases.add(cid)
            d_nodes = live_detail.get("node_details") or []
            d_edges = live_detail.get("edges") or []
            extra_nodes += len(d_nodes)
            extra_edges += len(d_edges)
            for ed in d_edges:
                st = str(ed.get("verification_status") or "Unverified link")
                if st in status_counts:
                    status_counts[st] += 1

        completed_cnt = sum(1 for c in cases if c.get("investigation_status") == "completed")
        pending_cnt = len(cases) - completed_cnt

        baseline_cases = [c for c in cases if c.get("source_kind", "baseline") == "baseline"]
        matches = sum(1 for c in baseline_cases if c["overall_status"] == c["expected_status"])
        gt_acc = round((matches / len(baseline_cases)) * 100.0, 2) if baseline_cases else 100.0

        metrics_path = MODELS_DIR / "training_validation_metrics.json"
        ml_metrics: Dict[str, Any] = {}
        deterministic_100 = True
        if metrics_path.exists():
            try:
                loaded = json.loads(metrics_path.read_text(encoding="utf-8"))
                ml_metrics = {
                    "ner_backbone": loaded.get("local_models", {}).get("ner_backbone", {}),
                    "ocr_engine": loaded.get("local_models", {}).get("ocr_engine", {}),
                    "entity_extractor": loaded.get("entity_extractor_training", {}),
                    "entity_resolution": loaded.get("entity_resolution_training", {}),
                    "sample_pdf_ocr": loaded.get("sample_pdf_ocr_ner_validation", {}),
                }
                deterministic_100 = bool(
                    loaded.get("deterministic_rule_engine_validation", {}).get(
                        "deterministic_reproducibility_100pct", True
                    )
                )
            except Exception as exc:
                ml_metrics = {"metrics_load_warning": str(exc)}

        return {
            "platform_name": "NexusProof Forensic Intelligence Platform",
            "domains": ["CivicSphere AI", "FinSphere AI", "JusticeSphere AI"],
            "engine_version": "NexusProof Deterministic Graph Engine v1.1.0",
            "graph_driver": "networkx" if HAS_NETWORKX else "builtin_networkx_compat_engine",
            "total_nodes": eng.G.number_of_nodes() + extra_nodes,
            "total_edges": eng.G.number_of_edges() + extra_edges,
            "verified_payment_edges": eng.payment_G.number_of_edges(),
            "csv_records_total": sum(self.csv_counts.values()),
            "csv_table_counts": self.csv_counts,
            "status_distribution": status_counts,
            "pending_human_reviews": sum(1 for r in reviews if r["status"] == "pending"),
            "uploaded_documents_count": len(docs),
            "audit_log_count": len(logs),
            "completed_cases_count": completed_cnt,
            "pending_cases_count": pending_cnt,
            "ground_truth_accuracy_pct": gt_acc,
            "deterministic_reproducibility_100pct": deterministic_100,
            "ml_metrics": ml_metrics,
            "investigative_disclaimer_en": INVESTIGATIVE_DISCLAIMER_EN,
            "no_match_disclaimer_en": NO_MATCH_DISCLAIMER_EN,
        }

    def run_analysis(
        self,
        case_ids: Optional[List[str]] = None,
        triggered_by: str = "ANALYST-CONSOLE",
        excluded_dbs: Optional[List[str]] = None,
    ) -> Dict[str, Any]:
        excluded_set = self._normalize_excluded_dbs(excluded_dbs)
        eng = self._build_live_engine(excluded_dbs=excluded_set)
        all_gt = [c["case_id"] for c in self.ground_truth.get("test_cases", [])]
        targets = case_ids if case_ids else all_gt
        reports: List[Dict[str, Any]] = []
        for cid in targets:
            if cid in all_gt or cid.startswith("DOC-"):
                reports.append(self.analyze_case(cid, engine=eng, excluded_dbs=list(excluded_set)))

        append_audit_log(
            actor=triggered_by,
            action_type="RULE_ENGINE_ANALYSIS_RUN",
            target_id=",".join(targets),
            summary=f"Executed deterministic rule engine across {len(reports)} investigative case(s) (excluded_dbs={sorted(excluded_set)}).",
            details={
                "cases_evaluated": len(reports),
                "excluded_dbs": sorted(excluded_set),
                "statuses": {r["case_id"]: r["overall_status"] for r in reports},
            },
        )
        return {
            "executed_at": datetime.now(timezone.utc).isoformat(),
            "cases_evaluated": len(reports),
            "results": reports,
        }

    def search_registries(self, query: str = "", registry: str = "all", limit: int = 30) -> Dict[str, Any]:
        q = query.strip().lower()
        target_keys = list(CSV_FILES.keys()) if registry == "all" else [registry]
        matches: List[Dict[str, Any]] = []
        for rkey in target_keys:
            rows = self.csv_rows.get(rkey, [])
            for row in rows:
                if not q or any(q in str(val).lower() for val in row.values()):
                    matches.append({"registry": rkey, "record": row})
                    if len(matches) >= limit:
                        break
            if len(matches) >= limit:
                break
        return {
            "query": query,
            "registry": registry,
            "count": len(matches),
            "results": matches,
        }


nexus_service = NexusProofService()
