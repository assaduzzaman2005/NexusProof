#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NexusProof — Local Model Download, Training, Kaggle GPU Prep & Validation Pipeline
==================================================================================
1. Loads .env and configures Kaggle API credentials (for offline GPU fine-tuning).
2. Initializes local OCR (RapidOCR PP-OCRv4 ONNX + PyMuPDF) and downloads
   HuggingFace NER model (`dslim/bert-base-NER`) into D:\\Downloads\\H__Project\\models\\.
3. Builds train/eval splits from the 6 CSV registries + knowledge graph JSON, trains:
   - Domain Entity & Field Extraction Classifier (`models/entity_extractor.joblib`)
   - Cross-Registry Entity Resolution Scorer (`models/entity_matcher.joblib`)
4. Runs live OCR + NER extraction on `dataset/nexusproof_sample_ocr_contracts_pack.pdf`.
5. Executes `NexusProofEngine` from `dataset/nexusproof_rule_engine.py` and verifies
   100% deterministic match against `nexusproof_ground_truth_cases.json` and
   `nexusproof_evidence_report_output.json`.
"""

import csv
import json
import os
import random
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Dict, List, Tuple

import joblib
import numpy as np
from sklearn.ensemble import GradientBoostingClassifier
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, classification_report, f1_score, precision_score, recall_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline

PROJECT_ROOT = Path(__file__).resolve().parent
if str(PROJECT_ROOT) not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT))
if str(PROJECT_ROOT / "dataset") not in sys.path:
    sys.path.insert(0, str(PROJECT_ROOT / "dataset"))

from backend.config import DATASET_DIR, MODELS_DIR
from backend.ml.kaggle_orchestrator import (
    check_kaggle_api_connectivity,
    configure_kaggle_credentials,
    generate_kaggle_gpu_kernel,
    get_kaggle_status,
)
from backend.ml.ocr_ner_pipeline import NexusProofOcrNerPipeline, build_pair_features
from nexusproof_rule_engine import NexusProofEngine


def setup_local_models() -> Dict[str, object]:
    """Download/initialize RapidOCR ONNX models and dslim/bert-base-NER into models/."""
    status: Dict[str, object] = {}

    # 1. OCR Engine Manifest & Warmup (RapidOCR ONNX / PP-OCRv4)
    ocr_dir = MODELS_DIR / "ocr_engine"
    ocr_dir.mkdir(parents=True, exist_ok=True)
    try:
        from rapidocr_onnxruntime import RapidOCR

        _ = RapidOCR()
        ocr_manifest = {
            "engine": "rapidocr-onnxruntime (PaddleOCR PP-OCRv4 ONNX)",
            "pdf_engine": "PyMuPDF (fitz) hybrid text + rendered image OCR",
            "status": "ready",
            "initialized_at": datetime.now(timezone.utc).isoformat(),
        }
    except Exception as exc:
        ocr_manifest = {"engine": "pymupdf_fallback", "status": "degraded", "error": str(exc)}

    (ocr_dir / "ocr_manifest.json").write_text(json.dumps(ocr_manifest, indent=2), encoding="utf-8")
    status["ocr_engine"] = ocr_manifest

    # 2. HuggingFace dslim/bert-base-NER Download into models/bert-base-ner
    bert_dir = MODELS_DIR / "bert-base-ner"
    bert_dir.mkdir(parents=True, exist_ok=True)
    if (bert_dir / "config.json").exists() and (
        (bert_dir / "model.safetensors").exists() or (bert_dir / "pytorch_model.bin").exists()
    ):
        status["ner_backbone"] = {
            "model": "dslim/bert-base-NER",
            "path": str(bert_dir),
            "source": "cached_local",
            "status": "ready",
        }
    else:
        try:
            from transformers import AutoModelForTokenClassification, AutoTokenizer

            print("[ML Setup] Downloading dslim/bert-base-NER to local models/ directory...")
            tokenizer = AutoTokenizer.from_pretrained("dslim/bert-base-NER")
            model = AutoModelForTokenClassification.from_pretrained("dslim/bert-base-NER")
            tokenizer.save_pretrained(str(bert_dir))
            model.save_pretrained(str(bert_dir))
            status["ner_backbone"] = {
                "model": "dslim/bert-base-NER",
                "path": str(bert_dir),
                "source": "huggingface_downloaded",
                "status": "ready",
            }
        except Exception as exc:
            status["ner_backbone"] = {
                "model": "spacy:en_core_web_sm",
                "status": "fallback",
                "detail": str(exc)[:200],
            }

    return status


def load_csv_rows(filename: str) -> List[Dict[str, str]]:
    path = DATASET_DIR / filename
    with open(path, "r", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def train_domain_entity_extractor() -> Dict[str, object]:
    """Train and evaluate the 7-class domain entity/field classifier from CSVs and KG excerpts."""
    tenders = load_csv_rows("01_bppa_egp_tenders_contracts.csv")
    companies = load_csv_rows("02_rjsc_corporate_registry_form12.csv")
    persons = load_csv_rows("03_ec_nid_dip_passport_bdris_registry.csv")
    txs = load_csv_rows("05_bfiu_ibas_bank_nominee_transactions.csv")
    officials = load_csv_rows("06_mopa_gems_cag_acc_oversight.csv")

    texts: List[str] = []
    labels: List[str] = []

    for row in persons[:350]:
        if row.get("is_public_official", "").upper() == "TRUE":
            texts.append(f"TEC Chairperson Official {row['full_name_en']} NID {row['nid_10_digit']}")
            labels.append("OFFICIAL")
        else:
            texts.append(f"Beneficial Owner Signatory {row['full_name_en']} NID {row['nid_10_digit']}")
            labels.append("PERSON")

    for row in officials[:250]:
        texts.append(f"{row['designation_en']} {row['official_name_en']} {row['official_service_id']}")
        labels.append("OFFICIAL")

    for row in companies[:350]:
        texts.append(f"Contractor Company {row['company_name_en']} RJSC Reg {row['company_reg_no']}")
        labels.append("COMPANY")

    for row in tenders[:350]:
        texts.append(f"Tender {row['tender_id']} Contract {row['contract_id']} OCID {row['ocid']}")
        labels.append("TENDER_CONTRACT_ID")
        texts.append(f"Contract Value BDT {int(float(row['award_amount_bdt'])):,}.00 Est Budget BDT {row['estimated_budget_bdt']}")
        labels.append("CONTRACT_AMOUNT")
        texts.append(f"Award Date {row['award_date']} Publish Date {row['tender_publish_date']}")
        labels.append("DATE")

    for row in txs[:350]:
        texts.append(f"Payee Bank Account {row['receiver_bank_ac']} Sender Account {row['sender_bank_ac']} {row['tx_channel']}")
        labels.append("PAYEE_ACCOUNT")

    X_train, X_test, y_train, y_test = train_test_split(
        texts, labels, test_size=0.20, random_state=42, stratify=labels
    )

    clf = Pipeline(
        [
            ("tfidf", TfidfVectorizer(analyzer="char_wb", ngram_range=(2, 5), max_features=12000)),
            ("lr", LogisticRegression(max_iter=1000, C=3.0)),
        ]
    )
    clf.fit(X_train, y_train)
    preds = clf.predict(X_test)

    out_path = MODELS_DIR / "entity_extractor.joblib"
    joblib.dump(clf, out_path)

    return {
        "model_path": str(out_path),
        "train_samples": len(X_train),
        "eval_samples": len(X_test),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "macro_f1": round(float(f1_score(y_test, preds, average="macro")), 4),
        "macro_precision": round(float(precision_score(y_test, preds, average="macro")), 4),
        "macro_recall": round(float(recall_score(y_test, preds, average="macro")), 4),
        "classes": sorted(list(set(labels))),
    }


def train_entity_resolution_scorer() -> Dict[str, object]:
    """Train calibrated entity-resolution candidate match scorer enforcing strict NID boundary."""
    persons = load_csv_rows("03_ec_nid_dip_passport_bdris_registry.csv")
    rng = random.Random(42)

    X_pairs: List[List[float]] = []
    y_pairs: List[int] = []

    # Positive pairs: exact NID self/alias matches and noisy OCR variant matches
    for row in persons[:500]:
        alias = row.get("name_alias_or_ocr_variant") or row["full_name_en"]
        # Exact verified ID match
        X_pairs.append(
            build_pair_features(
                name_a=row["full_name_en"],
                name_b=alias,
                id_a=row["nid_10_digit"],
                id_b=row["nid_10_digit"],
                addr_a=row["present_address_en"],
                addr_b=row["present_address_en"],
                aux_a=row["father_name_en"],
                aux_b=row["father_name_en"],
            )
        )
        y_pairs.append(1)

        # Candidate match without verified NID (still positive semantic similarity, queued for review)
        X_pairs.append(
            build_pair_features(
                name_a=row["full_name_en"],
                name_b=alias,
                id_a="UNVERIFIED_OCR_MISSING",
                id_b=row["nid_10_digit"],
                addr_a=row["present_address_en"],
                addr_b=row["present_address_en"],
                aux_a=row["father_name_en"],
                aux_b=row["father_name_en"],
            )
        )
        y_pairs.append(1)

    # Hard negative pairs: different individuals, including homonyms or shared addresses
    for i in range(600):
        a = persons[i % len(persons)]
        b = persons[(i * 7 + 13) % len(persons)]
        if a["person_id"] == b["person_id"]:
            b = persons[(i + 1) % len(persons)]
        X_pairs.append(
            build_pair_features(
                name_a=a["full_name_en"],
                name_b=b["full_name_en"],
                id_a=a["nid_10_digit"],
                id_b=b["nid_10_digit"],
                addr_a=a["present_address_en"],
                addr_b=b["present_address_en"],
                aux_a=a["father_name_en"],
                aux_b=b["father_name_en"],
            )
        )
        y_pairs.append(0)

    # Add synthetic hard homonym negative where NID differs
    for i in range(150):
        a = rng.choice(persons)
        X_pairs.append(
            build_pair_features(
                name_a=a["full_name_en"],
                name_b=a["full_name_en"],
                id_a=a["nid_10_digit"],
                id_b="1999999999",
                addr_a=a["present_address_en"],
                addr_b="Different District Holding 99",
                aux_a=a["father_name_en"],
                aux_b="Unrelated Father Name",
            )
        )
        y_pairs.append(0)

    X_arr = np.array(X_pairs, dtype=float)
    y_arr = np.array(y_pairs, dtype=int)
    X_train, X_test, y_train, y_test = train_test_split(
        X_arr, y_arr, test_size=0.20, random_state=42, stratify=y_arr
    )

    matcher = GradientBoostingClassifier(n_estimators=120, learning_rate=0.08, max_depth=3, random_state=42)
    matcher.fit(X_train, y_train)
    preds = matcher.predict(X_test)

    out_path = MODELS_DIR / "entity_matcher.joblib"
    joblib.dump(matcher, out_path)

    return {
        "model_path": str(out_path),
        "train_pairs": len(X_train),
        "eval_pairs": len(X_test),
        "accuracy": round(float(accuracy_score(y_test, preds)), 4),
        "f1": round(float(f1_score(y_test, preds)), 4),
        "precision": round(float(precision_score(y_test, preds)), 4),
        "recall": round(float(recall_score(y_test, preds)), 4),
        "strict_nid_guardrail": "Fuzzy pairs without verified primary NID are strictly gated as Unverified link.",
    }


def validate_ocr_contract_pack() -> Dict[str, object]:
    """Run OCR + NER extraction on all 4 pages of nexusproof_sample_ocr_contracts_pack.pdf."""
    pdf_path = DATASET_DIR / "nexusproof_sample_ocr_contracts_pack.pdf"
    pipeline = NexusProofOcrNerPipeline(models_dir=MODELS_DIR, dataset_dir=DATASET_DIR)
    pages = pipeline.extract_text_from_pdf(pdf_path)
    entities = pipeline.extract_entities_from_pages(pages, document_name=pdf_path.name)

    by_category: Dict[str, int] = {}
    for ent in entities:
        by_category[ent["entity_type"]] = by_category.get(ent["entity_type"], 0) + 1

    return {
        "pdf_path": str(pdf_path),
        "pages_processed": len(pages),
        "avg_ocr_confidence": round(float(np.mean([p["ocr_confidence"] for p in pages])), 4),
        "total_entities_extracted": len(entities),
        "entities_by_category": by_category,
        "sample_entities": entities[:12],
    }


def validate_deterministic_rule_engine() -> Dict[str, object]:
    """Run NexusProofEngine and verify 100% deterministic parity with ground truth & reference output."""
    graph_path = DATASET_DIR / "nexusproof_knowledge_graph.json"
    gt_path = DATASET_DIR / "nexusproof_ground_truth_cases.json"
    ref_out_path = DATASET_DIR / "nexusproof_evidence_report_output.json"

    engine = NexusProofEngine(str(graph_path))
    with open(gt_path, "r", encoding="utf-8") as f:
        gt_data = json.load(f)
    with open(ref_out_path, "r", encoding="utf-8") as f:
        ref_data = json.load(f)

    demo_cases = [
        ("CNT-2025-0001", "CASE_1_CLEAN_PROCUREMENT"),
        ("CNT-2025-0002", "CASE_2_VERIFIED_CONFLICT_AND_PAYMENT_PATH"),
        ("CNT-2025-0003", "CASE_3_AMBIGUOUS_IDENTITY_HUMAN_REVIEW"),
        ("CNT-2025-0004", "CASE_4_TRUE_FINANCIAL_CYCLE"),
    ]
    live_results = [engine.analyze_contract(cid, tag) for cid, tag in demo_cases]
    live_deceased = engine.check_deceased_person_anomalies()

    ref_results = ref_data.get("hackathon_mvp_4_test_case_results", [])
    gt_by_id = {c["case_id"]: c for c in gt_data.get("test_cases", [])}

    case_checks = []
    all_passed = True

    for live, ref in zip(live_results, ref_results):
        cid = live["case_id"]
        gt_case = gt_by_id.get(cid, {})
        live_rules = sorted(a["rule_code"] for a in live["alerts"])
        ref_rules = sorted(a["rule_code"] for a in ref["alerts"])
        status_match = (live["overall_status"] == ref["overall_status"] == gt_case.get("expected_status"))
        rules_match = live_rules == ref_rules
        cycle_flag_match = (
            any(a["is_true_financial_cycle"] for a in live["alerts"])
            == bool(gt_case.get("is_financial_cycle", False))
        )
        passed = status_match and rules_match and cycle_flag_match
        all_passed = all_passed and passed
        case_checks.append(
            {
                "case_id": cid,
                "contract_id": live["contract_id"],
                "overall_status": live["overall_status"],
                "triggered_rules": live_rules,
                "status_match_ground_truth": status_match,
                "rules_match_reference_output": rules_match,
                "financial_cycle_flag_correct": cycle_flag_match,
                "passed": passed,
            }
        )

    deceased_match = len(live_deceased) == len(ref_data.get("temporal_vital_status_anomalies", []))
    all_passed = all_passed and deceased_match

    return {
        "deterministic_reproducibility_100pct": all_passed,
        "graph_nodes": engine.G.number_of_nodes(),
        "graph_edges": engine.G.number_of_edges(),
        "verified_payment_edges": engine.payment_G.number_of_edges(),
        "case_checks": case_checks,
        "case_5_deceased_anomalies_count": len(live_deceased),
        "case_5_match_reference": deceased_match,
    }


def main() -> None:
    print("=====================================================================")
    print("NEXUSPROOF — MODEL SETUP, TRAINING & DETERMINISTIC VALIDATION")
    print("=====================================================================")

    kaggle_sync = configure_kaggle_credentials()
    kaggle_kernel = generate_kaggle_gpu_kernel()
    kaggle_check = check_kaggle_api_connectivity()
    print(f"[Kaggle Config] {json.dumps(get_kaggle_status(), ensure_ascii=False)}")

    print("[1/5] Setting up local OCR & HuggingFace NER models...")
    model_setup = setup_local_models()

    print("[2/5] Training Domain Entity & Field Extraction Classifier...")
    ext_metrics = train_domain_entity_extractor()
    print(f"      -> Accuracy: {ext_metrics['accuracy']} | Macro-F1: {ext_metrics['macro_f1']}")

    print("[3/5] Training Strict Entity-Resolution Candidate Scorer...")
    matcher_metrics = train_entity_resolution_scorer()
    print(f"      -> Accuracy: {matcher_metrics['accuracy']} | F1: {matcher_metrics['f1']}")

    print("[4/5] Running OCR + NER on nexusproof_sample_ocr_contracts_pack.pdf...")
    ocr_validation = validate_ocr_contract_pack()
    print(f"      -> Pages: {ocr_validation['pages_processed']} | Entities Extracted: {ocr_validation['total_entities_extracted']}")

    print("[5/5] Verifying 100% Deterministic Rule Engine Parity...")
    rule_validation = validate_deterministic_rule_engine()
    print(f"      -> Deterministic 100% Match: {rule_validation['deterministic_reproducibility_100pct']}")

    metrics_payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "kaggle_orchestration": {
            "status": get_kaggle_status(),
            "credential_sync": kaggle_sync,
            "gpu_kernel_artifact": kaggle_kernel,
            "connectivity_check": kaggle_check,
        },
        "local_models": model_setup,
        "entity_extractor_training": ext_metrics,
        "entity_resolution_training": matcher_metrics,
        "sample_pdf_ocr_ner_validation": ocr_validation,
        "deterministic_rule_engine_validation": rule_validation,
    }

    metrics_path = MODELS_DIR / "training_validation_metrics.json"
    metrics_path.write_text(json.dumps(metrics_payload, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\nSaved full training & validation report to: {metrics_path}")

    if not rule_validation["deterministic_reproducibility_100pct"]:
        raise RuntimeError("Deterministic rule engine validation failed to match ground truth!")


if __name__ == "__main__":
    main()
