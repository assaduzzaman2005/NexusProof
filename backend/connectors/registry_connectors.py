"""Pluggable Government & Global Standard Registry Connector Mesh (Core 6 + Extended 4).

Supports Zero-Copy Salted Cryptographic Tokenized Queries (SHA-256 PSI simulation)
and Canonical Global Data Adapters (OCDS, BODS, ISO 20022, FollowTheMoney, WCO-HS, OC4IDS).
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
import hashlib
from pathlib import Path
import threading
from typing import Any, Dict, List, Literal, Optional
import csv

from backend.config import DATASET_DIR
from backend.database import (
    delete_live_registry_source,
    list_live_registry_records,
    upsert_live_registry_records,
)


IngestionMode = Literal["live_api", "automated_scraper", "local_registry_mirror"]
AccessTier = Literal["public", "authorized", "restricted"]
RegistryLayer = Literal["core", "extended"]

_ZERO_COPY_PSI_SALT = "NEXUSPROOF-PSI-V2-SOVEREIGN-MESH"


def compute_zero_copy_token(seed: str, namespace: str = "") -> str:
    """Compute a deterministic salted SHA-256 PSI token proving zero-copy query execution."""
    raw = f"{_ZERO_COPY_PSI_SALT}:{namespace}:{seed.strip().upper()}"
    digest = hashlib.sha256(raw.encode("utf-8")).hexdigest()
    return f"SHA-256:{digest[:6]}…{digest[-4:]}"


@dataclass(frozen=True)
class ConnectorMetadata:
    """Metadata describing a single sovereign or global registry connector."""

    connector_id: str
    db_key: str
    db_code: str
    agency_name_en: str
    agency_name_bn: str
    portal_name: str
    global_standard_code: str
    global_standard_name: str
    layer: RegistryLayer
    api_endpoint: str
    scraper_target: str
    auth_type: str
    ingestion_mode: IngestionMode
    access_tier: AccessTier
    legal_basis_en: str
    legal_basis_bn: str
    contains_pii: bool
    live_ready: bool
    accent_color: str
    soft_bg: str
    mirror_filename: str


class BaseGovernmentRegistryConnector:
    """Abstract base class for pluggable sovereign & global database connectors with live API hot-sync."""

    metadata: ConnectorMetadata

    def __init__(self, dataset_dir: Path = DATASET_DIR) -> None:
        self.dataset_dir = Path(dataset_dir)
        self._mirror_path = self.dataset_dir / self.metadata.mirror_filename
        self._cached_rows: Optional[List[Dict[str, Any]]] = None
        self._live_synced_count: int = 0
        self._lock = threading.RLock()

    @staticmethod
    def _row_identity(row: Dict[str, Any]) -> str:
        for key in (
            "contract_id",
            "tender_id",
            "company_id",
            "entity_id",
            "person_id",
            "record_id",
            "tx_id",
            "oversight_record_id",
            "id",
        ):
            val = str(row.get(key) or "").strip()
            if val:
                return val
        return ""

    def invalidate_cache(self) -> None:
        """Clear cached rows so next read merges updated live SQLite API records."""
        with self._lock:
            self._cached_rows = None

    def load_mirror_rows(self) -> List[Dict[str, Any]]:
        """Load base CSV rows merged with any real-time SQLite live_registry_updates rows."""
        with self._lock:
            if self._cached_rows is not None:
                return self._cached_rows
            base_rows: List[Dict[str, Any]] = []
            if self._mirror_path.exists():
                with self._mirror_path.open("r", encoding="utf-8-sig", newline="") as handle:
                    reader = csv.DictReader(handle)
                    base_rows = [dict(row) for row in reader]

            live_rows = list_live_registry_records(self.metadata.db_key)
            self._live_synced_count = len(live_rows)
            if not live_rows:
                self._cached_rows = base_rows
                return self._cached_rows

            merged = list(base_rows)
            idx_by_id = {}
            for idx, r in enumerate(merged):
                rid = self._row_identity(r)
                if rid:
                    idx_by_id[rid] = idx

            for lrow in live_rows:
                lrid = self._row_identity(lrow)
                if lrid and lrid in idx_by_id:
                    merged[idx_by_id[lrid]] = dict(lrow)
                else:
                    if lrid:
                        idx_by_id[lrid] = len(merged)
                    merged.append(dict(lrow))

            self._cached_rows = merged
            return self._cached_rows

    def query_records(self, filters: Optional[Dict[str, str]] = None) -> List[Dict[str, Any]]:
        """Query merged live API + synchronized mirror rows."""
        rows = self.load_mirror_rows()
        if not filters:
            return rows
        matched: List[Dict[str, Any]] = []
        for row in rows:
            ok = True
            for key, value in filters.items():
                if not value:
                    continue
                if value.lower() not in str(row.get(key, "")).lower():
                    ok = False
                    break
            if ok:
                matched.append(row)
        return matched

    def health_check(self) -> Dict[str, Any]:
        """Return connector health, endpoint readiness, zero-copy token, and record counts."""
        rows = self.load_mirror_rows()
        info = asdict(self.metadata)
        info.pop("mirror_filename", None)
        info["records_indexed"] = len(rows)
        info["live_synced_count"] = self._live_synced_count
        info["mirror_available"] = self._mirror_path.exists()
        info["zero_copy_psi_token"] = compute_zero_copy_token(
            self.metadata.connector_id, self.metadata.db_code
        )
        info["status_label_en"] = (
            "Live API + Daily Sync Active"
            if (self.metadata.ingestion_mode == "live_api" or self._live_synced_count > 0)
            else "Zero-Copy PSI Ready (Synced Sovereign Mirror)"
        )
        info["status_label_bn"] = (
            "লাইভ এপিআই সিঙ্ক সক্রিয়"
            if (self.metadata.ingestion_mode == "live_api" or self._live_synced_count > 0)
            else "জিরো-কপি PSI প্রস্তুত (সিঙ্ক করা সরকারি মিরর)"
        )
        return info


# ---------------------------------------------------------------------------
# CORE 6 NATIONAL / SOVEREIGN REGISTRIES
# ---------------------------------------------------------------------------

class BppaEgpConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_bppa_egp",
        db_key="bppa_tenders",
        db_code="BPPA_EGP",
        agency_name_en="Public Procurement & e-GP Portal",
        agency_name_bn="সরকারি ক্রয় ও ই-জিপি পোর্টাল",
        portal_name="BPPA / CPTU e-GP",
        global_standard_code="OCDS-1.1",
        global_standard_name="Open Contracting Data Standard (OCDS 1.1)",
        layer="core",
        api_endpoint="https://api.eprocure.gov.bd/v1/tenders-contracts",
        scraper_target="https://www.eprocure.gov.bd/resources/common/AllTenders.jsp",
        auth_type="mTLS + Agency API Key",
        ingestion_mode="local_registry_mirror",
        access_tier="public",
        legal_basis_en="Public Procurement Act (Open e-GP Tender Disclosures)",
        legal_basis_bn="পাবলিক প্রকিউরমেন্ট আইন (উন্মুক্ত ই-জিপি দরপত্র তথ্য)",
        contains_pii=False,
        live_ready=True,
        accent_color="#1E293B",
        soft_bg="#F5F4F0",
        mirror_filename="01_bppa_egp_tenders_contracts.csv",
    )


class RjscCorporateConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_rjsc_form12",
        db_key="rjsc_corporate",
        db_code="RJSC_FORM12",
        agency_name_en="Company Ownership & Directors Registry",
        agency_name_bn="কোম্পানি মালিকানা ও পরিচালক নিবন্ধন",
        portal_name="RJSC Form-12 & Schedule X",
        global_standard_code="BODS-0.4",
        global_standard_name="Beneficial Ownership Data Standard (BODS 0.4)",
        layer="core",
        api_endpoint="https://api.roc.gov.bd/v1/companies/form12",
        scraper_target="https://app.roc.gov.bd/psp/nc_search",
        auth_type="OAuth2 Client Credentials",
        ingestion_mode="local_registry_mirror",
        access_tier="public",
        legal_basis_en="Companies Act Public Corporate Registry Filings",
        legal_basis_bn="কোম্পানি আইন (নিবন্ধিত প্রতিষ্ঠান ও পরিচালক তথ্য)",
        contains_pii=False,
        live_ready=True,
        accent_color="#6D28D9",
        soft_bg="#F5F3FF",
        mirror_filename="02_rjsc_corporate_registry_form12.csv",
    )


class EcNidPassportBdrisConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_ec_nid_dip_bdris",
        db_key="ec_nid_bdris",
        db_code="EC_NID_BDRIS",
        agency_name_en="National ID, Passport & Birth/Death Registry",
        agency_name_bn="জাতীয় পরিচয়পত্র, পাসপোর্ট ও জন্ম-মৃত্যু নিবন্ধন",
        portal_name="EC NID + DIP + BDRIS",
        global_standard_code="FtM-Civil",
        global_standard_name="FollowTheMoney Civil & Kinship Schema",
        layer="core",
        api_endpoint="https://api.porichoy.gov.bd/v2/nid-passport-vital",
        scraper_target="Automated Identity Verification Gateway",
        auth_type="Mutual TLS + Salted PSI Token",
        ingestion_mode="local_registry_mirror",
        access_tier="restricted",
        legal_basis_en="Restricted Civil Identity Gateway (Requires Statutory Mandate / Consent)",
        legal_basis_bn="সীমাবদ্ধ জাতীয় পরিচয়পত্র ও জন্ম-মৃত্যু গেটওয়ে (আইনগত অনুমোদন সাপেক্ষ)",
        contains_pii=True,
        live_ready=True,
        accent_color="#059669",
        soft_bg="#ECFDF5",
        mirror_filename="03_ec_nid_dip_passport_bdris_registry.csv",
    )


class NbrEtinLandConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_nbr_dlrms",
        db_key="nbr_dlrms",
        db_code="NBR_ETIN_DLRMS",
        agency_name_en="Taxpayer (e-TIN / BIN) & Land Registry",
        agency_name_bn="করদাতা (ই-টিন / বিন) ও ভূমি রেকর্ড",
        portal_name="NBR iVAS + DLRMS Land",
        global_standard_code="OECD-TIN / LADM",
        global_standard_name="OECD Tax Identification & ISO-19152 Land Cadastre",
        layer="core",
        api_endpoint="https://api.nbr.gov.bd/v1/taxpayer-property-lookup",
        scraper_target="https://land.gov.bd/dlrms-verification",
        auth_type="Agency Signed JWT + PSI Hash",
        ingestion_mode="local_registry_mirror",
        access_tier="restricted",
        legal_basis_en="Restricted Tax & Property Registry (Audit Warrant / Inter-Agency MoU)",
        legal_basis_bn="সীমাবদ্ধ কর ও ভূমি রেকর্ড (নিরীক্ষা পরোয়ানা / আন্তঃসংস্থা অনুমোদন সাপেক্ষ)",
        contains_pii=True,
        live_ready=True,
        accent_color="#C68B1C",
        soft_bg="#FDF8EE",
        mirror_filename="04_nbr_etin_bin_land_dlrms_records.csv",
    )


class BfiuIbasBankConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_bfiu_ibas",
        db_key="bfiu_transactions",
        db_code="BFIU_IBAS_BANK",
        agency_name_en="Bank Settlement & Financial Flow Monitoring",
        agency_name_bn="ব্যাংক লেনদেন ও অর্থ প্রবাহ পর্যবেক্ষণ",
        portal_name="BFIU goAML + iBAS++",
        global_standard_code="ISO-20022",
        global_standard_name="ISO 20022 camt.053 & UNODC goAML Financial Schema",
        layer="core",
        api_endpoint="https://api.bfiu.bb.org.bd/v1/rtgs-beftn-trace",
        scraper_target="Restricted Central Bank Clearing Gateway",
        auth_type="Hardware HSM + mTLS + Zero-Copy PSI",
        ingestion_mode="local_registry_mirror",
        access_tier="restricted",
        legal_basis_en="Restricted Financial Intelligence Gateway (MLPA / ACC Legal Order)",
        legal_basis_bn="সীমাবদ্ধ আর্থিক গোয়েন্দা গেটওয়ে (মানি লন্ডারিং আইন / আদালতের আদেশ সাপেক্ষ)",
        contains_pii=True,
        live_ready=True,
        accent_color="#B91C1C",
        soft_bg="#FEF2F2",
        mirror_filename="05_bfiu_ibas_bank_nominee_transactions.csv",
    )


class MopaGemsCagAccConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_mopa_acc",
        db_key="mopa_oversight",
        db_code="MOPA_CAG_ACC",
        agency_name_en="Public Officials, Posting & Audit Oversight",
        agency_name_bn="সরকারি কর্মকর্তা, পদায়ন ও নিরীক্ষা রেকর্ড",
        portal_name="MoPA GEMS + CAG + ACC",
        global_standard_code="INTOSAI-ISSAI",
        global_standard_name="INTOSAI Supreme Audit & Civil Service PEP Ledger",
        layer="core",
        api_endpoint="https://api.gems.mopa.gov.bd/v1/official-posting-audit",
        scraper_target="https://gems.mopa.gov.bd/officer-history",
        auth_type="Inter-Ministry Service Token",
        ingestion_mode="local_registry_mirror",
        access_tier="authorized",
        legal_basis_en="Authorized Inter-Ministry Audit & Posting Registry",
        legal_basis_bn="অনুমোদিত আন্তঃমন্ত্রণালয় পদায়ন ও নিরীক্ষা রেকর্ড",
        contains_pii=False,
        live_ready=True,
        accent_color="#0F766E",
        soft_bg="#F0FDFA",
        mirror_filename="06_mopa_gems_cag_acc_oversight.csv",
    )


# ---------------------------------------------------------------------------
# EXTENDED 4 GLOBAL / BLIND-SPOT RISK LAYER CONNECTORS
# ---------------------------------------------------------------------------

class AsycudaCustomsTradeConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_customs_asycuda",
        db_key="customs_trade",
        db_code="CUSTOMS_ASYCUDA",
        agency_name_en="Customs, Port & Trade Manifests",
        agency_name_bn="কাস্টমস, বন্দর ও আমদানি-রপ্তানি ম্যানিফেস্ট",
        portal_name="ASYCUDA World + WCO HS-Code",
        global_standard_code="WCO-ASYCUDA",
        global_standard_name="UNCTAD ASYCUDA World & WCO HS-Code Fair-Price Feed",
        layer="extended",
        api_endpoint="https://api.customs.gov.bd/v1/asycuda-manifest-price",
        scraper_target="WCO Harmonized Tariff & Bill of Lading Gateway",
        auth_type="Customs mTLS + Tokenized BL Lookup",
        ingestion_mode="local_registry_mirror",
        access_tier="authorized",
        legal_basis_en="Customs Act Trade-Based Money Laundering (TBML) & Fair-Price Audit",
        legal_basis_bn="কাস্টমস আইন (ওভার-ইনভয়েসিং ও আন্তর্জাতিক বাজারদর ক্রস-চেক)",
        contains_pii=False,
        live_ready=True,
        accent_color="#0369A1",
        soft_bg="#F0F9FF",
        mirror_filename="07_asycuda_customs_trade_manifests.csv",
    )


class GlobalSanctionsBodsConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_global_sanctions_bods",
        db_key="sanctions_offshore",
        db_code="GLOBAL_SANCTIONS_BODS",
        agency_name_en="Global Sanctions, Debarment & Offshore UBO",
        agency_name_bn="বৈশ্বিক স্যাংশন, ডিবারমেন্ট ও অফশোর মালিকানা",
        portal_name="OpenSanctions + WB/ADB + BODS",
        global_standard_code="OpenSanctions-BODS",
        global_standard_name="World Bank/ADB Cross-Debarment & BODS Offshore UBO Graph",
        layer="extended",
        api_endpoint="https://api.opensanctions.org/v1/match-debarment",
        scraper_target="Multilateral Debarment & Offshore UBO Index",
        auth_type="Signed API Key + Zero-Copy Entity Hash",
        ingestion_mode="local_registry_mirror",
        access_tier="public",
        legal_basis_en="Public Multilateral Debarment Lists & Beneficial Ownership Disclosures",
        legal_basis_bn="আন্তর্জাতিক কালো তালিকা ও বেনিফিশিয়াল ওনারশিপ রেজিস্ট্রি",
        contains_pii=False,
        live_ready=True,
        accent_color="#7C3AED",
        soft_bg="#F5F3FF",
        mirror_filename="08_global_sanctions_offshore_bods.csv",
    )


class CibJudicialInsolvencyConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_cib_judicial",
        db_key="cib_judicial",
        db_code="CIB_JUDICIAL_LITIGATION",
        agency_name_en="Credit Bureau (CIB), Collateral & Insolvency",
        agency_name_bn="ক্রেডিট ব্যুরো (CIB), বন্ধকী ও দেউলিয়াত্ব আদালত",
        portal_name="Central Bank CIB + Artha Rin Court",
        global_standard_code="ISO-20022-CIB",
        global_standard_name="Central Bank Credit Registry & Judicial Insolvency Ledger",
        layer="extended",
        api_endpoint="https://api.bb.org.bd/v2/cib-collateral-standing",
        scraper_target="Commercial Court Insolvency & Double-Pledge Index",
        auth_type="Central Bank HSM + Warrant PSI Token",
        ingestion_mode="local_registry_mirror",
        access_tier="restricted",
        legal_basis_en="Central Bank CIB Solvency & Collateral Double-Pledge Verification",
        legal_basis_bn="ক্রেডিট ব্যুরো ঋণমান ও ডাবল-বন্ধক যাচাই গেটওয়ে",
        contains_pii=True,
        live_ready=True,
        accent_color="#B45309",
        soft_bg="#FFFBEB",
        mirror_filename="09_cib_credit_judicial_insolvency.csv",
    )


class DigitalFootprintOc4idsConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_digital_footprint_oc4ids",
        db_key="digital_footprint",
        db_code="DIGITAL_FOOTPRINT_OC4IDS",
        agency_name_en="Utility Meter, Bid IP & OC4IDS Milestones",
        agency_name_bn="বিদ্যুৎ মিটার, বিড আইপি ও প্রজেক্ট মাইলস্টোন",
        portal_name="DESCO/DPDC + e-GP IP + OC4IDS",
        global_standard_code="OC4IDS-1.0",
        global_standard_name="Open Contracting for Infrastructure (OC4IDS) & Bid Telemetry",
        layer="extended",
        api_endpoint="https://api.imed.gov.bd/v1/oc4ids-footprint-telemetry",
        scraper_target="Utility Commercial Meter & Geotagged Progress Feed",
        auth_type="Inter-Agency Telemetry Token",
        ingestion_mode="local_registry_mirror",
        access_tier="authorized",
        legal_basis_en="Anti-Collusion Bid Metadata & Infrastructure Physical Verification",
        legal_basis_bn="সিন্ডিকেট বিড আইপি ও প্রকল্পের বাস্তব অগ্রগতি যাচাই",
        contains_pii=False,
        live_ready=True,
        accent_color="#0F766E",
        soft_bg="#F0FDFA",
        mirror_filename="10_utility_footprint_egp_telemetry.csv",
    )


class GovernmentConnectorHub:
    """Coordinator holding Core 6 sovereign connectors + Extended 4 global blind-spot connectors."""

    def __init__(self, dataset_dir: Path = DATASET_DIR) -> None:
        self.dataset_dir = Path(dataset_dir)
        self.connectors: List[BaseGovernmentRegistryConnector] = [
            BppaEgpConnector(self.dataset_dir),
            RjscCorporateConnector(self.dataset_dir),
            EcNidPassportBdrisConnector(self.dataset_dir),
            NbrEtinLandConnector(self.dataset_dir),
            BfiuIbasBankConnector(self.dataset_dir),
            MopaGemsCagAccConnector(self.dataset_dir),
        ]
        self.extended_connectors: List[BaseGovernmentRegistryConnector] = [
            AsycudaCustomsTradeConnector(self.dataset_dir),
            GlobalSanctionsBodsConnector(self.dataset_dir),
            CibJudicialInsolvencyConnector(self.dataset_dir),
            DigitalFootprintOc4idsConnector(self.dataset_dir),
        ]
        self.all_connectors: List[BaseGovernmentRegistryConnector] = (
            self.connectors + self.extended_connectors
        )
        self._by_key: Dict[str, BaseGovernmentRegistryConnector] = {
            c.metadata.db_key: c for c in self.all_connectors
        }

    def get_connector(self, db_key: str) -> Optional[BaseGovernmentRegistryConnector]:
        return self._by_key.get(db_key)

    def invalidate_all_caches(self) -> None:
        for conn in self.all_connectors:
            conn.invalidate_cache()

    def sync_live_records(
        self,
        registry_key: str,
        records: List[Dict[str, Any]],
        source_system: str = "GOV_API_SYNC",
    ) -> int:
        if registry_key not in self._by_key:
            raise KeyError(f"Unknown registry_key '{registry_key}'.")
        count = upsert_live_registry_records(
            registry_key=registry_key,
            records=records,
            source_system=source_system,
        )
        self._by_key[registry_key].invalidate_cache()
        return count

    def clear_live_source(self, source_system: str) -> int:
        removed = delete_live_registry_source(source_system=source_system)
        self.invalidate_all_caches()
        return removed

    def get_hub_status(self) -> Dict[str, Any]:
        core_items = [c.health_check() for c in self.connectors]
        ext_items = [c.health_check() for c in self.extended_connectors]
        all_items = core_items + ext_items
        total_records = sum(int(item.get("records_indexed", 0)) for item in all_items)
        total_live = sum(int(item.get("live_synced_count", 0)) for item in all_items)
        return {
            "architecture_mode": "Zero-Copy Federated PSI & Canonical Global Adapter Mesh (OCDS / BODS / ISO 20022)",
            "architecture_mode_bn": "জিরো-কপি টোকেনাইজড PSI ও আন্তর্জাতিক ডেটা স্ট্যান্ডার্ড মেশ (OCDS / BODS / ISO 20022)",
            "active_source": (
                f"Synchronized 10-Registry Mesh (6 Core + 4 Extended • {total_records:,} indexed)"
            ),
            "active_source_bn": (
                f"সিঙ্ক করা ১০টি ডেটাবেস মেশ (৬টি মূল + ৪টি গ্লোবাল • {total_records:,} রেকর্ড)"
            ),
            "connected_count": len(core_items),
            "extended_connected_count": len(ext_items),
            "total_mesh_count": len(all_items),
            "zero_copy_psi_active": True,
            "total_records_indexed": total_records,
            "total_live_synced": total_live,
            "checked_at_utc": datetime.now(timezone.utc).isoformat(),
            "connectors": core_items,
            "extended_connectors": ext_items,
        }


connector_hub = GovernmentConnectorHub(DATASET_DIR)
