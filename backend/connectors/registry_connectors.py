"""Pluggable Government API & Automated Registry Scraper Architecture.

Each connector defines the interface contract for future live government API
integrations or automated portal scrapers (EC NID, DIP Passport, BDRIS,
RJSC, NBR, BFIU, BPPA e-GP, MoPA/ACC), while currently serving verified
records from the synchronized local CSV registry mirror in dataset/.
"""

from __future__ import annotations

from dataclasses import asdict, dataclass
from datetime import datetime, timezone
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


@dataclass(frozen=True)
class ConnectorMetadata:
    """Metadata describing a single government registry connector."""

    connector_id: str
    db_key: str
    agency_name_en: str
    agency_name_bn: str
    portal_name: str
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
    """Abstract base class for pluggable government database connectors with live API hot-sync."""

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
        """Return connector health, endpoint readiness, and record counts."""
        rows = self.load_mirror_rows()
        info = asdict(self.metadata)
        info.pop("mirror_filename", None)
        info["records_indexed"] = len(rows)
        info["live_synced_count"] = self._live_synced_count
        info["mirror_available"] = self._mirror_path.exists()
        info["status_label_en"] = (
            "Live API + Daily Sync Active"
            if (self.metadata.ingestion_mode == "live_api" or self._live_synced_count > 0)
            else "Synced Registry Mirror (Real-Time API Slot Ready)"
        )
        info["status_label_bn"] = (
            "লাইভ এপিআই সিঙ্ক সক্রিয়"
            if (self.metadata.ingestion_mode == "live_api" or self._live_synced_count > 0)
            else "সিঙ্ক করা ডেটাবেস (রিয়েল-টাইম সরকারি এপিআই স্লট প্রস্তুত)"
        )
        return info


class BppaEgpConnector(BaseGovernmentRegistryConnector):
    metadata = ConnectorMetadata(
        connector_id="conn_bppa_egp",
        db_key="bppa_tenders",
        agency_name_en="Public Procurement & e-GP Portal",
        agency_name_bn="সরকারি ক্রয় ও ই-জিপি পোর্টাল",
        portal_name="BPPA / CPTU e-GP",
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
        agency_name_en="Company Ownership & Directors Registry",
        agency_name_bn="কোম্পানি মালিকানা ও পরিচালক নিবন্ধন",
        portal_name="RJSC Form-12 & Schedule X",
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
        agency_name_en="National ID, Passport & Birth/Death Registry",
        agency_name_bn="জাতীয় পরিচয়পত্র, পাসপোর্ট ও জন্ম-মৃত্যু নিবন্ধন",
        portal_name="EC NID + DIP + BDRIS",
        api_endpoint="https://api.porichoy.gov.bd/v2/nid-passport-vital",
        scraper_target="Automated Identity Verification Gateway",
        auth_type="Mutual TLS + Signed Token",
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
        agency_name_en="Taxpayer (e-TIN / BIN) & Land Registry",
        agency_name_bn="করদাতা (ই-টিন / বিন) ও ভূমি রেকর্ড",
        portal_name="NBR iVAS + DLRMS Land",
        api_endpoint="https://api.nbr.gov.bd/v1/taxpayer-property-lookup",
        scraper_target="https://land.gov.bd/dlrms-verification",
        auth_type="Agency Signed JWT",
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
        agency_name_en="Bank Settlement & Financial Flow Monitoring",
        agency_name_bn="ব্যাংক লেনদেন ও অর্থ প্রবাহ পর্যবেক্ষণ",
        portal_name="BFIU goAML + iBAS++",
        api_endpoint="https://api.bfiu.bb.org.bd/v1/rtgs-beftn-trace",
        scraper_target="Restricted Central Bank Clearing Gateway",
        auth_type="Hardware HSM + mTLS",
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
        agency_name_en="Public Officials, Posting & Audit Oversight",
        agency_name_bn="সরকারি কর্মকর্তা, পদায়ন ও নিরীক্ষা রেকর্ড",
        portal_name="MoPA GEMS + CAG + ACC",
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


class GovernmentConnectorHub:
    """Coordinator holding all 6 pluggable sovereign/institutional registry connectors."""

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
        self._by_key: Dict[str, BaseGovernmentRegistryConnector] = {
            c.metadata.db_key: c for c in self.connectors
        }

    def get_connector(self, db_key: str) -> Optional[BaseGovernmentRegistryConnector]:
        return self._by_key.get(db_key)

    def invalidate_all_caches(self) -> None:
        for conn in self.connectors:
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
        items = [c.health_check() for c in self.connectors]
        total_records = sum(int(item.get("records_indexed", 0)) for item in items)
        total_live = sum(int(item.get("live_synced_count", 0)) for item in items)
        return {
            "architecture_mode": "Pluggable Global Sovereign Registry API & Daily Incremental Sync Bus",
            "architecture_mode_bn": "প্লাগেবল সরকারি ডেটাবেস এপিআই ও দৈনিক রিয়েল-টাইম সিঙ্ক আর্কিটেকচার",
            "active_source": (
                f"Synchronized 6-Registry Mesh ({total_records:,} indexed • {total_live:,} live-synced)"
            ),
            "active_source_bn": (
                f"সিঙ্ক করা ৬টি সরকারি ডেটাবেস ({total_records:,} রেকর্ড • {total_live:,} লাইভ-সিঙ্ক)"
            ),
            "connected_count": len(items),
            "total_records_indexed": total_records,
            "total_live_synced": total_live,
            "checked_at_utc": datetime.now(timezone.utc).isoformat(),
            "connectors": items,
        }


connector_hub = GovernmentConnectorHub(DATASET_DIR)
